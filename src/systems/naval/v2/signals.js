// @ts-check
// NAVAL-V2 5 - FLEET SIGNALS: a hoist on my mast my other crewed boats near me read - Follow, Engage, Disengage,
// Scatter - and the escort's station-keeping the captains' brain runs under `owner` = me. Online the signal is a nibble
// on `s`. seam: an escort's `holder` may be an account (a hired player) as well as an AI; a convoy's
// `owner` a player id or a guild id. The CONVOY law (convoy.js) shares these stations.
import { wrapAngle } from '../../../world/mat4.js';

export const SIGNALS = Object.freeze(['follow', 'engage', 'disengage', 'scatter']);
export const SIGNAL_CODES = Object.freeze({ none: 0, follow: 1, engage: 2, disengage: 3, scatter: 4 });
export const SIGNAL_HOLD_S = 90;
/** Where an escort keeps station on her leader (her frame, m): astern and to the quarter; scatter's bearings (deg). */
export const STATION = Object.freeze({ astern: 60, quarter: 35, close: 12, reach: 180 });
export const SCATTER_DEG = Object.freeze([60, -60, 120, -120]);
export const ESCORT_SAILS = Object.freeze({ follow: 0.6, engage: 0.6, disengage: 1, scatter: 1 });
export const signalCode = (signal) => SIGNAL_CODES[signal] ?? 0;
export const signalOf = (code) => SIGNALS[(code | 0) - 1] ?? null;
export function createHoist() {
  const s = { signal: null, at: -Infinity };
  return {
    get signal() { return s.signal; },
    hoist(signal, now) { if (!SIGNALS.includes(signal)) return false; s.signal = signal; s.at = now; return true; },
    /** The signal standing at `now` (one lapses after SIGNAL_HOLD_S). */
    standing(now) { return s.signal && now - s.at <= SIGNAL_HOLD_S ? s.signal : null; },
    strike() { s.signal = null; s.at = -Infinity; },
    wire: (now) => signalCode(s.signal && now - s.at <= SIGNAL_HOLD_S ? s.signal : null),
  };
}
/** The station's world point for escort `i` of `n` on a leader at `pos`/`yaw` (+z her bow). */
export function stationOf(i, n, pos, yaw) {
  const side = i % 2 === 0 ? 1 : -1, row = Math.floor(i / 2) + 1;
  const dx = side * STATION.quarter * Math.min(2, row), dz = -STATION.astern * row;
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  return [pos[0] + c * dx + sn * dz, pos[1], pos[2] - sn * dx + c * dz];
}
/**
 * An escort's orders this frame: `{ mode, want: [x, z], yaw, sails, target }`. `escort.i`/`escort.n` her place;
 * `leader` { pos, yaw, speed, target }; `enemy` the nearest hostile contact or null; `signal` the hoist standing.
 */
export function escortOrders(escort, leader, { signal = null, enemy = null } = {}) {
  const st = stationOf(escort.i | 0, escort.n | 0, leader.pos, leader.yaw);
  const dx = st[0] - escort.pos[0], dz = st[2] - escort.pos[2];
  const far = Math.hypot(dx, dz);
  const toStation = wrapAngle(Math.atan2(dx, dz));
  const sig = signal ?? 'follow';
  if (sig === 'scatter') {
    const bearing = wrapAngle(leader.yaw + (SCATTER_DEG[(escort.i | 0) % SCATTER_DEG.length] * Math.PI) / 180);
    return { mode: 'scatter', want: [escort.pos[0] + Math.sin(bearing) * STATION.reach, escort.pos[2] + Math.cos(bearing) * STATION.reach], yaw: bearing, sails: ESCORT_SAILS.scatter, target: null };
  }
  if (sig === 'engage' && enemy) return { mode: 'engage', want: [enemy.pos[0], enemy.pos[2]], yaw: wrapAngle(Math.atan2(enemy.pos[0] - escort.pos[0], enemy.pos[2] - escort.pos[2])), sails: ESCORT_SAILS.engage, target: enemy.id };
  if (sig === 'disengage' || far > STATION.reach) return { mode: 'rejoin', want: [st[0], st[2]], yaw: toStation, sails: ESCORT_SAILS.disengage, target: null };
  if (far <= STATION.close) return { mode: 'station', want: [st[0], st[2]], yaw: leader.yaw, sails: Math.min(1, leader.speed > 0 ? (leader.sails ?? ESCORT_SAILS.follow) : 0), target: null };
  return { mode: 'follow', want: [st[0], st[2]], yaw: toStation, sails: ESCORT_SAILS.follow, target: null };
}
/** The Fleet host's Summon with `escort`: the ledger ship stands under the captains' brain with `owner` = me. */
export const escortSummon = (rec, owner, { holder = { kind: 'ai', id: null } } = {}) => ({ uid: rec.uid, hull: rec.hull, variant: rec.variant | 0, owner, errand: 'escort', holder, temper: 'dutiful' });
