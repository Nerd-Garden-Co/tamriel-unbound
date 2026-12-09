// @ts-check
// BUNDLE-B2-7 (design bundle World Boss System: lifecycle, spawning; REGION-BOSSES-DESIGN.md section 15 rows 1, 2,
// 11; owner Q11 2026-11-29: LAYER the 7 h clock, existing art): WORLD BOSS v2 PART 1 - the PRESSURE LEDGER per
// (region, slot), a durable integer fed by the eight world-state inputs each tick (idempotent per tick id, the
// downtime catch-up capped, lowered by the players who tend the region) that SHORTENS or LENGTHENS the built 7 h
// return (rbLaw.js RESPAWN_MS x f(pressure) in [MIN_X, MAX_X] plus a seeded offset nobody can compute; f = 1 and no
// offset with V2_CLOCK off, so B0-B4 keep their byte); the eleven-state LIFECYCLE as a fenced versioned machine over
// the hub record; the NO-BROADCAST layer (V2_QUIET hides the Timers row and the map ring, the record still says
// `stands`); the Ledger's delayed approximate TRACKING circle with real false positives; a Dispersed boss returning
// a tier higher ("they say it has grown"). Steps 1-2 of BUILD-PLAN section 4; the hosts are CONTESTS-2's. Pure.
import { tune } from './bundleTunables.js';
import { RB_RESPAWN_MS } from '../regionBoss/rbLaw.js';

/** The eight inputs (Spawning) and the archetypes each feeds. */
export const INPUTS = Object.freeze(['harvest_ratio', 'road_traffic', 'stability', 'cult_activity', 'political', 'calendar', 'weather', 'memory']);
export const FEEDS = Object.freeze({
  apex: Object.freeze(['harvest_ratio', 'road_traffic']), warband_chief: Object.freeze(['road_traffic', 'political']), incursion_lord: Object.freeze(['stability']),
  lair_tyrant: Object.freeze(['cult_activity']), siege_horror: Object.freeze(['political']), calendar_beast: Object.freeze(['calendar']),
  environmental_titan: Object.freeze(['weather']), nemesis: Object.freeze(['memory']),
});
export const ARCHETYPES = Object.freeze(Object.keys(FEEDS));
export const v2ClockOn = () => tune('contests.rboss.V2_CLOCK') > 0;
export const v2Quiet = () => tune('contests.rboss.V2_QUIET') > 0;

/** @typedef {{ region: number, slot: string, archetype: string, pressure: number, version: number, lastTick: number|null }} Pressure */
/** @returns {Pressure} */
export const newPressure = (region, slot, archetype) => ({ region, slot, archetype, pressure: 0, version: 0, lastTick: null });
/**
 * A TICK (Spawning): the archetype's own inputs summed in whole units, once per tick id; a gap of ticks is caught up
 * at most V2_CATCHUP_CAP times; a tick already seen changes nothing. Answers the units added.
 * @param {Pressure} p @param {number} tickId @param {Record<string, number>} inputs
 */
export function tickPressure(p, tickId, inputs) {
  if (!Number.isSafeInteger(tickId) || (p.lastTick != null && tickId <= p.lastTick)) return 0;
  const feeds = FEEDS[p.archetype] ?? [];
  const per = feeds.reduce((s, k) => s + Math.max(0, Math.floor(inputs[k] ?? 0)), 0);
  const missed = p.lastTick == null ? 1 : Math.min(tune('contests.rboss.V2_CATCHUP_CAP'), tickId - p.lastTick);
  const add = per * missed;
  p.pressure += add;
  p.lastTick = tickId;
  p.version += 1;
  return add;
}
/** The players LOWER pressure (a herd culled, a caravan escorted, a crypt consecrated, a ward repaired); never below zero. */
export function lowerPressure(p, units) {
  const d = Math.min(p.pressure, Math.max(0, Math.floor(units)));
  if (d <= 0) return 0;
  p.pressure -= d;
  p.version += 1;
  return d;
}
/** Crossed: at or past the threshold. */
export const crossed = (p) => p.pressure >= tune('contests.rboss.V2_THRESHOLD');
/** After a manifestation the ledger starts again from what remains above the threshold (a region cannot ignore its monsters forever). */
export function spend(p) {
  const t = tune('contests.rboss.V2_THRESHOLD');
  const spent = Math.min(p.pressure, t);
  p.pressure -= spent;
  p.version += 1;
  return spent;
}

// ── the clock, layered (section 15 row 1) ──
/** f(pressure): MAX_X at no pressure down to MIN_X at the threshold, linear; 1 with v2 off. */
export function returnFactor(pressure) {
  if (!v2ClockOn()) return 1;
  const lo = tune('contests.rboss.V2_PRESSURE_MIN_X');
  const hi = tune('contests.rboss.V2_PRESSURE_MAX_X');
  const r = Math.min(1, Math.max(0, pressure / tune('contests.rboss.V2_THRESHOLD')));
  return hi - (hi - lo) * r;
}
/** A seeded offset in [0, OFFSET_MS) nobody can compute from the fall alone (the hub's seed); 0 with v2 off. */
export const returnOffsetMs = (u) => (v2ClockOn() ? Math.floor(Math.min(0.999999, Math.max(0, u)) * tune('contests.rboss.V2_OFFSET_MS')) : 0);
/** nextAt = fellAt + RESPAWN_MS x f(pressure) + offset - rbLaw.js's 7 h with v2 off. */
export const nextAtOf = (fellAt, pressure, u) => Math.round(fellAt + RB_RESPAWN_MS * returnFactor(pressure) + returnOffsetMs(u));

// ── the lifecycle (the eleven states) ──
export const STATES = Object.freeze(['dormant', 'rumour', 'omen', 'manifest', 'engaged', 'fled', 'dispersed', 'slain', 'harvest', 'aftermath', 'memory']);
/** The edges: from -> the states it may go to. */
export const EDGES = Object.freeze({
  dormant: Object.freeze(['rumour']), rumour: Object.freeze(['omen']), omen: Object.freeze(['manifest']), manifest: Object.freeze(['engaged', 'dispersed']),
  engaged: Object.freeze(['slain', 'fled']), fled: Object.freeze(['manifest']), dispersed: Object.freeze(['dormant']), slain: Object.freeze(['harvest']),
  harvest: Object.freeze(['aftermath']), aftermath: Object.freeze(['memory']), memory: Object.freeze(['dormant']),
});
export const REFUSED = Object.freeze({ STALE_FENCE: 'stale_fence', STALE_VERSION: 'stale_version', NO_EDGE: 'no_edge', FLIGHTS: 'flights', NOT_DUE: 'not_due' });
/** @typedef {{ region: number, slot: string, state: string, version: number, generation: number, tierBump: number, flights: number, enteredAt: number, grown: boolean }} Instance */
/** @returns {Instance} */
export const newInstance = (region, slot, nowMs) => ({ region, slot, state: 'dormant', version: 0, generation: 0, tierBump: 0, flights: 0, enteredAt: nowMs, grown: false });
/** The fence, the campaign's way: a strictly greater generation claims. */
export function claimBossOwner(i, generation) {
  if (!Number.isSafeInteger(generation) || generation <= i.generation) return false;
  i.generation = generation;
  return true;
}
/**
 * A TRANSITION by fenced CAS along the edges: the rumour's timer (V2_RUMOUR_H) and the manifest window (V2_MANIFEST_MS)
 * gate their exits by the clock unless the cause is a tracking success or an engagement; a flight past
 * V2_FLIGHTS_MAX (B3-7's key, 2) is refused; a dispersal bumps the tier and the rumour says it has grown; a return
 * to dormant resets the flights.
 * @param {Instance} i @param {{ to: string, generation: number, expectVersion: number, nowMs: number, cause?: string }} o
 */
export function transition(i, { to, generation, expectVersion, nowMs, cause = 'clock' }) {
  if (generation !== i.generation) return { ok: false, refused: REFUSED.STALE_FENCE };
  if (expectVersion !== i.version) return { ok: false, refused: REFUSED.STALE_VERSION };
  if (!(EDGES[i.state] ?? []).includes(to)) return { ok: false, refused: REFUSED.NO_EDGE };
  if (i.state === 'rumour' && to === 'omen' && cause !== 'tracked' && nowMs - i.enteredAt < tune('contests.rboss.V2_RUMOUR_H') * 3_600_000) return { ok: false, refused: REFUSED.NOT_DUE };
  if (i.state === 'manifest' && to === 'dispersed' && nowMs - i.enteredAt < tune('contests.rboss.V2_MANIFEST_MS')) return { ok: false, refused: REFUSED.NOT_DUE };
  if (to === 'fled' && i.flights >= tune('contests.rboss.V2_FLIGHTS_MAX')) return { ok: false, refused: REFUSED.FLIGHTS };
  if (to === 'fled') i.flights += 1;
  if (to === 'dispersed') { i.tierBump += 1; i.grown = true; }
  if (to === 'dormant') { i.flights = 0; i.grown = false; }
  i.state = to;
  i.version += 1;
  i.enteredAt = nowMs;
  return { ok: true, state: to };
}
/** The rumour line's tail when the region ignored it. */
export const rumourSuffix = (i) => (i.grown ? 'they say it has grown' : null);

// ── no broadcast (row 2) ──
/** What the client may publish of a record: with V2_QUIET the Timers row and the map ring hide; the record's word stays. */
export const published = (recordWord) => ({ word: recordWord, timers: !v2Quiet(), ring: !v2Quiet(), herald: !v2Quiet() });
/** The states the world may show a tell for (environmental, never a position). */
export const tellsVisible = (state) => state === 'omen' || state === 'manifest' || state === 'engaged' || state === 'fled';

// ── tracking (row 2): the Ledger's delayed approximate circle ──
const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
function stream(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/**
 * The circle a tracking action answers: the manifest point moved a seeded way inside V2_OMEN_R, or - at V2_FALSE_POS
 * - a decoy V2_DECOY_X radii off; the `decoy` word is the server's alone (never on the wire). Metres about the ring.
 */
export function trackingCircle({ seed, attempt, manifest }) {
  const rng = stream((seed ^ fnv(`track:${attempt}`)) >>> 0);
  const r = tune('contests.rboss.V2_OMEN_R');
  const decoy = rng() < tune('contests.rboss.V2_FALSE_POS');
  const ang = rng() * 2 * Math.PI;
  const d = decoy ? r * tune('contests.rboss.V2_DECOY_X') : rng() * r;
  const round = (x) => Math.round(x * 1000) / 1000;
  return { cx: round(manifest[0] + Math.cos(ang) * d), cz: round(manifest[1] + Math.sin(ang) * d), r, decoy };
}
/** The wire's copy of a circle: the decoy flag stripped. */
export const circleOnWire = (c) => ({ cx: c.cx, cz: c.cz, r: c.r });
