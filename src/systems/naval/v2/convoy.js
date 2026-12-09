// @ts-check
// NAVAL-V2 CONVOY AI (owner addition 2026-11-29): merchantmen under escort. Model-agnostic - a class row names a
// `modelId` and the existing hull art stands in (classes.js HULL_MODELS). The merchant holds her course; her escorts
// hold screening stations by the wind gage - the weather side, her bow, her stern - matching her speed on the sail
// ladder; a threat seen, the escorts turn to intercept and the merchant turns away and adds sail (or strikes to a far
// stronger foe, by temper); the fight over, the escorts re-join. Spawn tables by sea lane and faction; the cargo the
// plunder stake. seam: `owner` is a player id or a guild id ('ai' for the sea's own); an escort's `holder`
// may be an account. The station law is signals.js's (the player's own fleet reads the same stations).
import { wrapAngle } from '../../../world/mat4.js';
import { STATION } from './signals.js';
import { shipClassesOf, classByIdV2, HULL_MODELS } from './classes.js';
import { TEMPERS } from '../navalAI.js';

export const CONVOY_STATIONS = Object.freeze(['weather', 'bow', 'stern', 'lee']);
export const SCREEN_M = Object.freeze({ weather: 55, bow: 75, stern: 70, lee: 55 });
export const DETECT_M = 750;
export const INTERCEPT_LEAD_S = 12;
export const INTERCEPT_DONE_M = 60;
export const REJOIN_DONE_M = STATION.close;
export const STRIKE_ODDS = 2.5;
export const AWAY_DEG = 50;
export const SAILS_FLEE = 1;
export const FLEE_M = 350;
export const GATHER_SAILS = 0.3;
export const SPEED_MATCH_K = 0.02;
export const SPEED_MATCH_SAILS = Object.freeze([0.2, 1]);
export const MODES = Object.freeze({ station: 'station', intercept: 'intercept', rejoin: 'rejoin', course: 'course', away: 'away', struck: 'struck', gather: 'gather' });
/** The spawn tables: a lane kind's merchant and escorts, by convoy faction. `escorts` [least, most]. */
export const CONVOY_TABLES = Object.freeze({
  coast: Object.freeze({ merchant: Object.freeze([['merchantCoaster', 3], ['merchantDhow', 2]]), escorts: Object.freeze([['navyCutter', 1]]), count: Object.freeze([0, 1]), minLevel: 1 }),
  trade: Object.freeze({ merchant: Object.freeze([['merchantGalleon', 3], ['merchantCarrack', 1]]), escorts: Object.freeze([['navyCutter', 3], ['navyGalleon', 1]]), count: Object.freeze([1, 2]), minLevel: 3 }),
  deep: Object.freeze({ merchant: Object.freeze([['merchantCarrack', 2], ['merchantGalleon', 1]]), escorts: Object.freeze([['navyCutter', 2], ['navyGalleon', 2], ['crownGalley', 1]]), count: Object.freeze([2, 3]), minLevel: 6 }),
  pirate: Object.freeze({ merchant: Object.freeze([['pirateFlagship', 1], ['pirateBrig', 2]]), escorts: Object.freeze([['pirateSloop', 3], ['pirateDhow', 2]]), count: Object.freeze([1, 2]), minLevel: 5 }),
});
export const CONVOY_LANE_KINDS = Object.freeze(Object.keys(CONVOY_TABLES));
/** The share of launching rolls that launch a convoy on a lane (beside the director's pairs). */
export const CONVOY_CHANCE = 0.2;
const pick = (r, rows) => { const total = rows.reduce((n, [, w]) => n + w, 0); let x = r() * total; for (const [k, w] of rows) { x -= w; if (x < 0) return k; } return rows[rows.length - 1][0]; };
/** A convoy drawn for a lane: the merchant's class, the escorts' classes, the stations dealt. Null under the level or off. */
export function convoySpec(laneKind, level, r, on = true) {
  const t = CONVOY_TABLES[laneKind];
  if (!on || !t || level < t.minLevel) return null;
  const have = new Set(shipClassesOf(on).map((c) => c.id));
  const merchant = pick(r, t.merchant.filter(([k]) => have.has(k)));
  const n = t.count[0] + Math.floor(r() * (t.count[1] - t.count[0] + 1));
  const escorts = [];
  for (let i = 0; i < n; i++) escorts.push({ classId: pick(r, t.escorts.filter(([k]) => have.has(k))), station: CONVOY_STATIONS[i % CONVOY_STATIONS.length], holder: { kind: 'ai', id: null } });
  const faction = laneKind === 'pirate' ? 'pirate' : 'merchant';
  return { laneKind, faction, merchant: { classId: merchant, modelId: /** @type {any} */ (classByIdV2(merchant, on))?.modelId ?? HULL_MODELS[classByIdV2(merchant, on)?.hull ?? 0] }, escorts, owner: 'ai' };
}
/** The plunder at stake: the merchant's cargo lots (the escorts carry none). */
export const convoyCargo = (spec, on = true) => (on && spec ? classByIdV2(spec.merchant.classId, on)?.cargo ?? 0 : 0);
/** A screening station's world point: the weather side upwind of her, bow and stern along her course, lee downwind. */
export function convoyStation(kind, merchant, wind) {
  const wl = Math.hypot(wind[0], wind[2] ?? wind[1]) || 1;
  const wx = wind[0] / wl, wz = (wind[2] ?? wind[1]) / wl;
  const fx = Math.sin(merchant.yaw), fz = Math.cos(merchant.yaw);
  const m = SCREEN_M[kind] ?? SCREEN_M.bow;
  switch (kind) {
    case 'weather': return [merchant.pos[0] - wx * m, merchant.pos[1], merchant.pos[2] - wz * m];
    case 'lee': return [merchant.pos[0] + wx * m, merchant.pos[1], merchant.pos[2] + wz * m];
    case 'stern': return [merchant.pos[0] - fx * m, merchant.pos[1], merchant.pos[2] - fz * m];
    default: return [merchant.pos[0] + fx * m, merchant.pos[1], merchant.pos[2] + fz * m];
  }
}
/** Station-keeping: the sail that holds her on station - the merchant's, more when astern of it, less when ahead. */
export function stationSails(escort, station, merchant) {
  const fx = Math.sin(merchant.yaw), fz = Math.cos(merchant.yaw);
  const along = (station[0] - escort.pos[0]) * fx + (station[2] - escort.pos[2]) * fz;
  const want = (merchant.sails ?? 0.6) * (1 + SPEED_MATCH_K * along);
  return Math.round(Math.max(SPEED_MATCH_SAILS[0], Math.min(SPEED_MATCH_SAILS[1], want)) * 10000) / 10000;
}
export const HOLD_K = 1.6;
/** The nearest hostile within DETECT_M of the merchant or of an escort, or the one `engaged` held to HOLD_K the ring; null. */
export function threatOf(contacts, merchant, faction, { engaged = null, escorts = [] } = {}) {
  let best = null, bd = Infinity;
  for (const c of contacts ?? []) {
    if (!c || c.faction === faction || c.struck) continue;
    const d = Math.hypot(c.pos[0] - merchant.pos[0], c.pos[2] - merchant.pos[2]);
    const seen = d < DETECT_M || (c.id === engaged && d < DETECT_M * HOLD_K) || escorts.some((e) => Math.hypot(c.pos[0] - e.pos[0], c.pos[2] - e.pos[2]) < DETECT_M);
    if (seen && d < bd) { bd = d; best = c; }
  }
  return best;
}
/** Where an escort steers to meet a threat: its place INTERCEPT_LEAD_S on. */
export const interceptPoint = (threat) => [threat.pos[0] + (threat.vel?.[0] ?? 0) * INTERCEPT_LEAD_S, threat.pos[1], threat.pos[2] + (threat.vel?.[2] ?? 0) * INTERCEPT_LEAD_S];
/** The merchant's answer to a threat by temper: strike to a far stronger foe, else turn away from it under all sail. */
export function merchantAnswer(merchant, threat, { odds = 1, temper = /** @type {string} */ (TEMPERS.wary), scattered = false } = {}) {
  if (!threat) return scattered ? { mode: MODES.gather, yaw: merchant.course ?? merchant.yaw, sails: GATHER_SAILS } : { mode: MODES.course, yaw: merchant.course ?? merchant.yaw, sails: merchant.sails ?? 0.6 };
  if (odds >= STRIKE_ODDS && temper !== TEMPERS.bold && temper !== TEMPERS.dutiful) return { mode: MODES.struck, yaw: merchant.yaw, sails: 0 };
  const dx = threat.pos[0] - merchant.pos[0], dz = threat.pos[2] - merchant.pos[2];
  const bearing = Math.atan2(dx, dz);
  const rel = wrapAngle(bearing - merchant.yaw);
  const away = wrapAngle(bearing + Math.PI + (rel >= 0 ? -1 : 1) * (AWAY_DEG * Math.PI) / 180);
  return { mode: MODES.away, yaw: away, sails: Math.hypot(dx, dz) < FLEE_M ? SAILS_FLEE : merchant.sails ?? 0.6 };
}
/**
 * One frame of the convoy's orders: `{ merchant: { mode, yaw, sails }, escorts: [{ mode, want, yaw, sails, target }] }`.
 * `convoy` { spec, merchant: { pos, yaw, speed, sails, course }, escorts: [{ pos, yaw, speed, station, mode }], engaged }.
 */
export function convoyOrders(convoy, { contacts = [], wind = [1, 0, 0], odds = 1, temper = /** @type {string} */ (TEMPERS.wary) } = {}) {
  const m = convoy.merchant;
  const threat = threatOf(contacts, m, convoy.spec.faction, { engaged: convoy.engaged ?? null, escorts: convoy.escorts });
  convoy.engaged = threat?.id ?? null;
  const scattered = convoy.escorts.some((e) => { const st = convoyStation(e.station, m, wind); return Math.hypot(st[0] - e.pos[0], st[2] - e.pos[2]) > STATION.reach; });
  const merchant = merchantAnswer(m, threat, { odds, temper, scattered });
  const escorts = convoy.escorts.map((e) => {
    const st = convoyStation(e.station, m, wind);
    const far = Math.hypot(st[0] - e.pos[0], st[2] - e.pos[2]);
    if (threat && merchant.mode !== MODES.struck) {
      const ip = interceptPoint(threat);
      return { mode: MODES.intercept, want: [ip[0], ip[2]], yaw: wrapAngle(Math.atan2(ip[0] - e.pos[0], ip[2] - e.pos[2])), sails: 1, target: threat.id };
    }
    if (far > REJOIN_DONE_M) return { mode: MODES.rejoin, want: [st[0], st[2]], yaw: wrapAngle(Math.atan2(st[0] - e.pos[0], st[2] - e.pos[2])), sails: far > STATION.reach ? 1 : stationSails(e, st, m), target: null };
    return { mode: MODES.station, want: [st[0], st[2]], yaw: m.yaw, sails: stationSails(e, st, m), target: null };
  });
  return { merchant, escorts, threat: threat?.id ?? null };
}
// ── the seeded walk (the pin): simple kinematics every tree can replay to 1e-6 ────────────────────────────────────
export const WALK = Object.freeze({ dt: 1, turnRate: (9 * Math.PI) / 180, accel: 0.5, threatAt: 60, threatFrom: [700, 0, 300], threatVel: [-4, 0, 0], threatStruckAt: 150 });
function move(s, yaw, sails, maxSpeed, dt) {
  const d = wrapAngle(yaw - s.yaw);
  s.yaw = wrapAngle(s.yaw + Math.max(-WALK.turnRate * dt, Math.min(WALK.turnRate * dt, d)));
  const want = maxSpeed * sails;
  s.speed += Math.max(-WALK.accel * dt, Math.min(WALK.accel * dt, want - s.speed));
  s.pos[0] += Math.sin(s.yaw) * s.speed * dt; s.pos[2] += Math.cos(s.yaw) * s.speed * dt;
}
/** A seeded walk of `frames` at WALK.dt: the formation error a frame, the intercept frame, the re-join frame. */
export function walkConvoy(spec, frames = 300, { wind = [1, 0, 0], on = true } = {}) {
  const mcls = classByIdV2(spec.merchant.classId, on);
  const merchant = { pos: [0, 0, 0], yaw: 0, speed: 0, sails: 0.6, course: 0 };
  const escorts = spec.escorts.map((e, i) => ({ pos: [i * 20 - 40, 0, -120], yaw: 0, speed: 0, station: e.station, cls: classByIdV2(e.classId, on) }));
  const convoy = { spec, merchant, escorts };
  const out = { error: [], intercept: null, rejoin: null, merchantMode: [], struck: null };
  let threat = null;
  for (let f = 0; f < frames; f++) {
    if (f === WALK.threatAt) threat = { id: 'raider', faction: 'pirate', pos: [...WALK.threatFrom], vel: [...WALK.threatVel], struck: false };
    if (threat && f >= WALK.threatStruckAt) threat.struck = true;
    if (threat && !threat.struck) { threat.pos[0] += threat.vel[0] * WALK.dt; threat.pos[2] += threat.vel[2] * WALK.dt; }
    const o = convoyOrders(convoy, { contacts: threat ? [threat] : [], wind });
    move(merchant, o.merchant.yaw, o.merchant.sails, mcls?.speed ?? 5, WALK.dt);
    let err = 0;
    escorts.forEach((e, i) => {
      move(e, o.escorts[i].yaw, o.escorts[i].sails, e.cls?.speed ?? 6, WALK.dt);
      const st = convoyStation(e.station, merchant, wind);
      err += Math.hypot(st[0] - e.pos[0], st[2] - e.pos[2]);
      if (threat && !threat.struck && out.intercept === null && Math.hypot(threat.pos[0] - e.pos[0], threat.pos[2] - e.pos[2]) <= INTERCEPT_DONE_M) out.intercept = f;
    });
    const mean = escorts.length ? err / escorts.length : 0;
    out.error.push(Math.round(mean * 1000) / 1000);
    out.merchantMode.push(o.merchant.mode);
    if (threat?.struck && out.rejoin === null && o.escorts.every((x) => x.mode === MODES.station)) out.rejoin = f;
  }
  return out;
}
