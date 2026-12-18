// @ts-check
// The Go lane learns no place from an input (ClientInput says intents only), so every relocation the client makes - a
// fast travel, a Recall, a respawn, a load, a door out, a walked journey's end - left the server's copy of the player
// behind, and a re-dial stood it again at the saved feet, never at the destination. Every one of them ends the same
// way, with my pose far from my own row, so one detector catches them all: it sends one travel word (ClientAction 14),
// the server re-stands my row where I am, and the inputs wait for its receipt so none is integrated at the old place.
import { PIXEL_UNITS, nativePoseRoom, isWorldRoom } from './wire.js';
import { standableScene, SCENE_MOVE, OPEN_SCENE } from './goGateway.js';
import { ActionReason } from './goGatewaySchema.js';
import { PIXEL_M } from './gate/gateLaw.js';
import { MAX_MAP_PIXEL_X, MAX_MAP_PIXEL_Y } from '../formats/mapsTables.js';
import { tunableOf } from './rulesetTunables.js';
import { rulesetRows } from '../systems/rulesetRows.js';
import { t } from '../systems/textManager.js';
import { flushExplored } from './exploredBook.js';
import { TRAVEL_KIND, takeTravelHint, riseHinted, riseAnswered, journeyRunning } from './travelHint.js';
import { freeFlight } from '../characters/playerEntity.js';

export const GO_TRAVEL_TUNABLES = Object.freeze({ 'net.travel_resync_m': 300 });
export const GO_HELD_RESYNC_M = 30;   // a held input with my feet this far from my row is a relocation the row will never follow: the travel word re-stands it
export const TRAVEL_REASON = Object.freeze({ UNEXPLORED: 21, TOO_FAR: 22, OUT_OF_BOUNDS: 23, NO_SCENE: 17, NOT_HERE: 14, WITHHELD: 5, ENEMIES_NEAR: ActionReason.ENEMIES_NEAR });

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

/** The server's word on a refused scene move: the dungeon stays this client's own, as it was before the move word. @param {number} reason */
function sceneRefusalLine(reason) {
  if (reason === TRAVEL_REASON.NO_SCENE) return t('net.go.scene.noScene', 'The realm does not lay this place yet: its foes are yours alone.');
  if (reason === TRAVEL_REASON.TOO_FAR) return t('net.go.scene.tooFar', 'The realm did not follow you inside: it last saw you away from this door.');
  if (reason === TRAVEL_REASON.WITHHELD) return t('net.go.scene.withheld', 'The realm did not follow you inside: that copy of the place is not yours.');
  return t('net.go.scene.refused', 'The realm did not follow you inside yet.');
}
/** @param {number} reason */
function refusalLine(reason) {
  if (reason === TRAVEL_REASON.UNEXPLORED) return t('net.go.travel.unexplored', 'The realm did not follow you there: that place is not on your explored map yet.');
  if (reason === TRAVEL_REASON.TOO_FAR) return t('net.go.travel.tooFar', 'The realm did not follow you there: it is too far from where the realm last saw you.');
  if (reason === TRAVEL_REASON.OUT_OF_BOUNDS) return t('net.go.travel.outOfBounds', 'The realm did not follow you there: that place is off the map.');
  if (reason === TRAVEL_REASON.ENEMIES_NEAR) return t('net.go.travel.enemiesNear', 'The realm did not follow you there: a foe hunts you here.');
  return t('net.go.travel.refused', 'The realm did not follow you there yet.');
}

/** @param {any} s the GoSession  @param {{ ackMs: number, fallback: () => void }} o */
export function createGoTravel(s, { ackMs, fallback }) {
  /** @type {{ holdUntil: number, kind: number, gap: { dx: number, dz: number } | null } | null} */
  let pending = null;
  let parked = false;   // my row is the server's hidden park while I sit indoors, near the door or not: the first pose outside stands it again
  let journey = false;
  /** @type {any} the last pose I stood at in a native-frame room: the door a scene move names, in the wire's units */
  let lastOutside = null;
  /** @type {{ holdUntil: number, kind: number, scene: string } | null} the scene move in flight: inputs wait for its receipt */
  let moving = null;
  /** @type {Set<string>} the scenes the server refused this socket: asked once, then the dungeon is this client's own */
  const refusedScenes = new Set();
  /** @type {{ dx: number, dz: number } | null} */
  let refused = null;   // the gap a refusal left: a pose that keeps it is the same refused place, asked again only after a new jump
  /** @type {{ dx: number, dz: number } | null} */
  let heldRefused = null;   // the same latch for a word a held input asked: the realm kept the row, so the body is stood back on it
  const resyncM = () => tunableOf(rulesetRows(), 'net.travel_resync_m', GO_TRAVEL_TUNABLES['net.travel_resync_m']);
  const gapOf = (pose) => {
    const own = s._goEntities.get(s._ownEntity);
    if (!own || !onMap(pose)) return null;
    const [x, , z] = levelFromWire(pose.x, pose.y, pose.z);
    return { dx: x - own.x, dz: z - own.z };
  };

  /** My own row's place as a pose in the wire's units (the row the server keeps standing while a travel is refused), or
   *  null before the first own row. */
  function rowPose() {
    const own = s._goEntities.get(s._ownEntity), a = s._anchor;
    if (!own || !a) return null;
    return { x: a.x + own.x * UNITS_PER_M, y: a.y + own.y, z: a.z + own.z * UNITS_PER_M, yaw: Number.isFinite(own.yaw) ? own.yaw : 0, pitch: 0, mv: 0, wd: own.wd ?? 0 };
  }

  function verdict(v, kind, gap, stuck = false) {
    if (s._closedByUs || s.terminal) return;
    if (kind === TRAVEL_KIND.RESPAWN && (v.status === 'APPLIED' || v.status === 'REJECTED')) riseAnswered();   // served or refused, the server revives the dead row (partdrouter travel.go reviveHeld)
    if (v.status === 'APPLIED' || (v.status === 'REJECTED' && v.reason)) {
      const kept = v.status === 'APPLIED' ? null : gapOf(s._pose) ?? gap;
      if (stuck) heldRefused = kept; else refused = kept;
      s._goPrev = null;   // no stride across the jump: the next input starts where I stand
      const line = v.status === 'REJECTED' ? refusalLine(v.reason) : null;
      // the realm did not follow: the row stands where it was, so the player is re-stood there (the world's hook moves
      // the body), never left playing a place the server never admitted
      const restand = v.status === 'REJECTED' ? rowPose() : null;
      s._deliver('travel', () => s.onTravel?.({ status: v.status, kind, reason: v.reason ?? 0, line, restand }));
      return;
    }
    if (v.status === 'REJECTED' && !v.requestId) return;   // refused before it left: no gateway answered it
    if (v.status !== 'UNKNOWN') s.travelEnabled = false;   // NOT_ENABLED, or a router that answers it with no reason: it has no travel arm
    s._deliver('travel', () => s.onTravel?.({ status: v.status, kind, reason: 0, line: null }));
    fallback();
  }

  function send(forced, ended, now, stuck = false) {
    s._goRowHeld = false;   // one held input asks once: the next one that still holds asks again
    pending = { holdUntil: now + ackMs, kind: TRAVEL_KIND.RESYNC, gap: null };
    const p = pending;
    const ws = s._ws;
    flushExplored(ackMs)
      .then(() => {
        if (pending !== p || ws !== s._ws || s._closedByUs) return null;   // the socket moved while the pixels went up: the new row is judged afresh
        // the place I stand on now, not the one that tripped the word: a jump that failed and landed back never leaves
        const pose = s._pose, gap = nativePoseRoom(s.room) ? gapOf(pose) : null;
        const pixel = pose ? pixelOfWire(pose.x, pose.z) : null;
        const rise = !!gap && riseHinted(pixel);   // a rise within the bound still owes the server its word: only a served RESPAWN revives a dead row
        if (!gap || (!forced && !rise && !stuck && Math.hypot(gap.dx, gap.dz) <= resyncM())) { if (forced) parked = true; return null; }
        p.kind = takeTravelHint(pixel) ?? (ended ? TRAVEL_KIND.JOURNEY : TRAVEL_KIND.RESYNC);
        p.gap = gap;
        p.holdUntil = s._now() + ackMs;
        return s.sendTravel({ kind: p.kind, pixelX: pixel.x, pixelY: pixel.y, x: pose.x, y: pose.y, z: pose.z, yaw: Number.isFinite(pose.yaw) ? pose.yaw : 0 });
      })
      .then((v) => { if (pending === p) pending = null; if (v) verdict(v, p.kind, p.gap, stuck); })
      .catch((e) => { if (pending === p) pending = null; console.warn('[go] the travel word failed', e); });
  }

  /** The server's answer to a scene move: APPLIED stands my row in the scene it names (or the open world again); a refusal with
   *  a reason leaves the scene the client's own and says why; no answer at all means a router with no scene arm. */
  function sceneVerdict(v, kind, scene) {
    if (s._closedByUs || s.terminal) return;
    if (v.status === 'APPLIED') {
      s.sceneKey = kind === SCENE_MOVE.ENTER ? (v.sceneKey || scene) : OPEN_SCENE;
      s._goPrev = null;   // no stride across the door: the next input starts where I stand, in the new frame
      s._deliver('sceneMove', () => s.onSceneMove?.({ status: v.status, kind, sceneKey: s.sceneKey, copy: v.copy ?? 1, reason: 0, line: null }));
      return;
    }
    if (v.status === 'REJECTED' && v.reason) {
      if (kind === SCENE_MOVE.ENTER) refusedScenes.add(scene);
      else { s.sceneKey = OPEN_SCENE; parked = true; }   // the way out refused: the row is wherever the server left it; the travel word re-stands it outside
      s._goPrev = null;
      s._deliver('sceneMove', () => s.onSceneMove?.({ status: v.status, kind, sceneKey: s.sceneKey, copy: 0, reason: v.reason, line: sceneRefusalLine(v.reason) }));
      return;
    }
    if (v.status === 'REJECTED' && !v.requestId) return;
    if (v.status !== 'UNKNOWN') s.sceneEnabled = false;   // NOT_ENABLED, or a router that answers it with no reason: it has no scene arm
    if (kind === SCENE_MOVE.LEAVE) { s.sceneKey = OPEN_SCENE; parked = true; }
    s._deliver('sceneMove', () => s.onSceneMove?.({ status: v.status, kind, sceneKey: s.sceneKey, copy: 0, reason: 0, line: null }));
  }

  /** The door word: ENTER the scene the room names, at the pose I stand at inside and the door I stood at outside;
   *  LEAVE at the pose outside, named as a travel is. Inputs wait for the receipt so none is integrated in the wrong frame. */
  function move(kind, scene, pose, now) {
    const p = { holdUntil: now + ackMs, kind, scene };
    moving = p;
    const word = kind === SCENE_MOVE.ENTER
      ? { kind, sceneKey: scene, copy: s.copy ?? 1, x: pose.x, y: pose.y, z: pose.z, yaw: Number.isFinite(pose.yaw) ? pose.yaw : 0,
        doorX: lastOutside?.x ?? 0, doorZ: lastOutside?.z ?? 0 }
      : (() => { const px = pixelOfWire(pose.x, pose.z); return { kind, sceneKey: OPEN_SCENE, copy: 0, x: pose.x, y: pose.y, z: pose.z, yaw: Number.isFinite(pose.yaw) ? pose.yaw : 0, pixelX: px.x, pixelY: px.y }; })();
    const ws = s._ws;
    Promise.resolve(s.sendSceneMove(word))
      .then((v) => { if (moving === p) moving = null; if (ws === s._ws && !s._closedByUs) sceneVerdict(v, kind, scene); })
      .catch((e) => { if (moving === p) moving = null; console.warn('[go] the scene move failed', e); });
  }

  return {
    resyncM,
    /** @param {any} pose @param {number} now */
    held(pose, now) {
      if (freeFlight()) return true;   // a spectator's free camera is no body: the camera's pose never reaches the server (sendPose stands the row for it), and the return to the camp finds the row where it stood
      if (moving) return now < moving.holdUntil;
      if (pending) return now < pending.holdUntil;
      // the door: a room the server stands as a scene of its own asks it to follow me in, and the first native pose after it asks it to follow me out
      if (s.sceneEnabled !== false && standableScene(s.room) && !refusedScenes.has(s.room)) {
        if (s.sceneKey !== s.room && onMap(lastOutside)) { journey = false; parked = false; move(SCENE_MOVE.ENTER, s.room, pose, now); return true; }
        if (s.sceneKey === s.room) { journey = false; return false; }   // inside, the server's: the inputs carry the scene's metres
      }
      if (s.sceneEnabled !== false && s.sceneKey !== OPEN_SCENE && nativePoseRoom(s.room) && onMap(pose)) { journey = false; move(SCENE_MOVE.LEAVE, s.room, pose, now); return true; }
      if (s.travelEnabled === false) return false;
      if (!nativePoseRoom(s.room)) { if (isWorldRoom(s.room)) parked = true; journey = false; return false; }
      if (onMap(pose)) lastOutside = { x: pose.x, y: pose.y, z: pose.z };
      const gap = gapOf(pose);
      if (!gap) return false;
      if (journeyRunning()) { journey = true; return false; }   // its lag is no relocation until it ends
      const ended = journey;
      journey = false;
      const m = resyncM(), d = Math.hypot(gap.dx, gap.dz);
      if (refused && d <= m) refused = null;
      const jumped = d > m && !(refused && Math.hypot(gap.dx - refused.dx, gap.dz - refused.dz) <= m);
      const rising = riseHinted(pixelOfWire(pose.x, pose.z));   // the player's own rise, hinted for the pixel they stand on now
      if (heldRefused && d <= GO_HELD_RESYNC_M) heldRefused = null;
      const stuck = !jumped && s._goRowHeld === true && d > GO_HELD_RESYNC_M && !(heldRefused && Math.hypot(gap.dx - heldRefused.dx, gap.dz - heldRefused.dz) <= GO_HELD_RESYNC_M);
      if (!parked && !jumped && !rising && !stuck) return false;
      const forced = parked;
      parked = false;
      send(forced, ended, now, stuck);
      return true;
    },
    /** A new socket: the gateway joined my row visible at the saved feet, whatever this one knew; the hello says the scene. */
    rejoined() { parked = false; journey = false; refused = null; heldRefused = null; s._goRowHeld = false; moving = null; refusedScenes.clear(); },
    /** My row is the server's hidden park (I sit indoors): an input owes it no feet and no stride, it stands where it was parked. */
    parked() { return parked; },
    /** My own row's place as a pose, standing, while a spectator's camera is free; null otherwise. The daemon drops a socket that hears no input for 30 s, and the camera's own pose is no place to stand. */
    spectatorRow() { return freeFlight() ? rowPose() : null; },
    rowPose,
  };
}
