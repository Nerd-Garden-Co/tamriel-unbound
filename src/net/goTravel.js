// @ts-check
// The Go lane learns no place from an input (ClientInput says intents only), so every relocation the client makes - a
// fast travel, a Recall, a respawn, a load, a door out, a walked journey's end - left the server's copy of the player
// behind, and a re-dial stood it again at the saved feet, never at the destination. Every one of them ends the same
// way, with my pose far from my own row, so one detector catches them all: it sends one travel word (ClientAction 14),
// the server re-stands my row where I am, and the inputs wait for its receipt so none is integrated at the old place.
import { PIXEL_UNITS, nativePoseRoom, isWorldRoom } from './wire.js';
import { PIXEL_M } from './gate/gateLaw.js';
import { MAX_MAP_PIXEL_X, MAX_MAP_PIXEL_Y } from '../formats/mapsTables.js';
import { tunableOf } from './rulesetTunables.js';
import { rulesetRows } from '../systems/rulesetRows.js';
import { t } from '../systems/textManager.js';
import { flushExplored } from './exploredBook.js';
import { TRAVEL_KIND, takeTravelHint, journeyRunning } from './travelHint.js';
import { freeFlight } from '../characters/playerEntity.js';

export const GO_TRAVEL_TUNABLES = Object.freeze({ 'net.travel_resync_m': 300 });
export const TRAVEL_REASON = Object.freeze({ UNEXPLORED: 21, TOO_FAR: 22, OUT_OF_BOUNDS: 23 });

const UNITS_PER_M = PIXEL_UNITS / PIXEL_M;
const CORNER_Z = (MAX_MAP_PIXEL_Y - 1) * PIXEL_UNITS;   // the wire z of map pixel (0, 0): the map counts its rows from the top
/** backend levelframe.LevelFromWire: the frame the server's rows stand in.  @param {number} x @param {number} y @param {number} z */
export const levelFromWire = (x, y, z) => [x / UNITS_PER_M, y, (z - CORNER_Z) / UNITS_PER_M];
/** That frame's origin in the wire's native units (levelframe.WireFromLevel of the level's 0, 0, 0). */
export const LEVEL_ORIGIN = Object.freeze({ x: 0, y: 0, z: CORNER_Z });
/** @param {number} x @param {number} z */
export const pixelOfWire = (x, z) => ({ x: Math.trunc(x / PIXEL_UNITS), y: MAX_MAP_PIXEL_Y - 1 - Math.trunc(z / PIXEL_UNITS) });
/** @param {any} pose */
const onMap = (pose) => {
  if (!Number.isFinite(pose?.x) || !Number.isFinite(pose?.y) || !Number.isFinite(pose?.z)) return false;
  const p = pixelOfWire(pose.x, pose.z);
  return pose.x >= 0 && pose.z >= 0 && p.x < MAX_MAP_PIXEL_X && p.y >= 0 && p.y < MAX_MAP_PIXEL_Y;
};

/** @param {number} reason */
function refusalLine(reason) {
  if (reason === TRAVEL_REASON.UNEXPLORED) return t('net.go.travel.unexplored', 'The realm did not follow you there: that place is not on your explored map yet.');
  if (reason === TRAVEL_REASON.TOO_FAR) return t('net.go.travel.tooFar', 'The realm did not follow you there: it is too far from where the realm last saw you.');
  if (reason === TRAVEL_REASON.OUT_OF_BOUNDS) return t('net.go.travel.outOfBounds', 'The realm did not follow you there: that place is off the map.');
  return t('net.go.travel.refused', 'The realm did not follow you there yet.');
}

/** @param {any} s the GoSession  @param {{ ackMs: number, fallback: () => void }} o */
export function createGoTravel(s, { ackMs, fallback }) {
  /** @type {{ holdUntil: number, kind: number, gap: { dx: number, dz: number } | null } | null} */
  let pending = null;
  let parked = false;   // my row is the server's hidden park while I sit indoors, near the door or not: the first pose outside stands it again
  let journey = false;
  /** @type {{ dx: number, dz: number } | null} */
  let refused = null;   // the gap a refusal left: a pose that keeps it is the same refused place, asked again only after a new jump
  const resyncM = () => tunableOf(rulesetRows(), 'net.travel_resync_m', GO_TRAVEL_TUNABLES['net.travel_resync_m']);
  const gapOf = (pose) => {
    const own = s._goEntities.get(s._ownEntity);
    if (!own || !onMap(pose)) return null;
    const [x, , z] = levelFromWire(pose.x, pose.y, pose.z);
    return { dx: x - own.x, dz: z - own.z };
  };

  function verdict(v, kind, gap) {
    if (s._closedByUs || s.terminal) return;
    if (v.status === 'APPLIED' || (v.status === 'REJECTED' && v.reason)) {
      refused = v.status === 'APPLIED' ? null : gapOf(s._pose) ?? gap;
      s._goPrev = null;   // no stride across the jump: the next input starts where I stand
      const line = v.status === 'REJECTED' ? refusalLine(v.reason) : null;
      s._deliver('travel', () => s.onTravel?.({ status: v.status, kind, reason: v.reason ?? 0, line }));
      return;
    }
    if (v.status === 'REJECTED' && !v.requestId) return;   // refused before it left: no gateway answered it
    if (v.status !== 'UNKNOWN') s.travelEnabled = false;   // NOT_ENABLED, or a router that answers it with no reason: it has no travel arm
    s._deliver('travel', () => s.onTravel?.({ status: v.status, kind, reason: 0, line: null }));
    fallback();
  }

  function send(forced, ended, now) {
    pending = { holdUntil: now + ackMs, kind: TRAVEL_KIND.RESYNC, gap: null };
    const p = pending;
    const ws = s._ws;
    flushExplored(ackMs)
      .then(() => {
        if (pending !== p || ws !== s._ws || s._closedByUs) return null;   // the socket moved while the pixels went up: the new row is judged afresh
        // the place I stand on now, not the one that tripped the word: a jump that failed and landed back never leaves
        const pose = s._pose, gap = nativePoseRoom(s.room) ? gapOf(pose) : null;
        if (!gap || (!forced && Math.hypot(gap.dx, gap.dz) <= resyncM())) { if (forced) parked = true; return null; }
        const pixel = pixelOfWire(pose.x, pose.z);
        p.kind = takeTravelHint(pixel) ?? (ended ? TRAVEL_KIND.JOURNEY : TRAVEL_KIND.RESYNC);
        p.gap = gap;
        p.holdUntil = s._now() + ackMs;
        return s.sendTravel({ kind: p.kind, pixelX: pixel.x, pixelY: pixel.y, x: pose.x, y: pose.y, z: pose.z, yaw: Number.isFinite(pose.yaw) ? pose.yaw : 0 });
      })
      .then((v) => { if (pending === p) pending = null; if (v) verdict(v, p.kind, p.gap); })
      .catch((e) => { if (pending === p) pending = null; console.warn('[go] the travel word failed', e); });
  }

  return {
    resyncM,
    /** @param {any} pose @param {number} now */
    held(pose, now) {
      if (freeFlight()) return true;   // a spectator's free camera is no body: the camera's pose never reaches the server (sendPose stands the row for it), and the return to the camp finds the row where it stood
      if (pending) return now < pending.holdUntil;
      if (s.travelEnabled === false) return false;
      if (!nativePoseRoom(s.room)) { if (isWorldRoom(s.room)) parked = true; journey = false; return false; }
      const gap = gapOf(pose);
      if (!gap) return false;
      if (journeyRunning()) { journey = true; return false; }   // its lag is no relocation until it ends
      const ended = journey;
      journey = false;
      const m = resyncM(), d = Math.hypot(gap.dx, gap.dz);
      if (refused && d <= m) refused = null;
      const jumped = d > m && !(refused && Math.hypot(gap.dx - refused.dx, gap.dz - refused.dz) <= m);
      if (!parked && !jumped) return false;
      const forced = parked;
      parked = false;
      send(forced, ended, now);
      return true;
    },
    /** A new socket: the gateway joined my row visible at the saved feet, whatever this one knew. */
    rejoined() { parked = false; journey = false; refused = null; },
    /** My own row's place as a pose, standing, while a spectator's camera is free; null otherwise. The daemon drops a socket that hears no input for 30 s, and the camera's own pose is no place to stand. */
    spectatorRow() {
      const own = s._goEntities.get(s._ownEntity), a = s._anchor;
      if (!freeFlight() || !own || !a) return null;
      return { x: a.x + own.x * UNITS_PER_M, y: a.y + own.y, z: a.z + own.z * UNITS_PER_M, yaw: own.yaw, pitch: 0, mv: 0, wd: own.wd };
    },
  };
}
