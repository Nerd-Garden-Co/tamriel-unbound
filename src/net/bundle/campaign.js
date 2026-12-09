// @ts-check
// The ritual campaign machine: eight phases on UTC deadlines, with a config hash fixed for the run.
// One fenced owner advances it by versioned compare-and-set, so a stale owner or a stale version commits nothing.
// Pure over the record it is handed; the server is the one that holds it.
import { tune } from './bundleTunables.js';

/** The phases, the spec's order (2); the two exceptional states apart. */
export const PHASES = Object.freeze(['dormant', 'omen', 'fracture', 'bloodletting', 'reckoning', 'judgment', 'aftermath']);
export const EXCEPTIONAL = Object.freeze(['paused', 'aborted']);
export const REFUSED = Object.freeze({ STALE_FENCE: 'stale_fence', STALE_VERSION: 'stale_version', CONFIG_CHANGED: 'config_changed', NOT_DUE: 'not_due', NO_NEXT: 'no_next' });
const MIN_MS = 60_000;
const H_MS = 3_600_000;

/** A timed phase's minutes; null where the phase waits on the schedule (dormant) or the aftermath's own hours. @param {string} p */
export function phaseMinutes(p) {
  switch (p) {
    case 'omen': return tune('contests.bundle.campaign.OMEN_MIN');
    case 'fracture': return tune('contests.bundle.campaign.FRACTURE_MIN');
    case 'bloodletting': return tune('contests.bundle.campaign.BLOODLETTING_MIN');
    case 'reckoning': return tune('contests.bundle.campaign.RECKONING_MIN');
    case 'judgment': return 0;
    default: return null;
  }
}
/** @param {string} p */
export const nextOf = (p) => { const i = PHASES.indexOf(p); return i < 0 ? null : PHASES[(i + 1) % PHASES.length]; };
/** Registration (a late entrant) stands until the Bloodletting cutoff. @param {string} p */
export const mayRegister = (p) => p === 'dormant' || p === 'omen' || p === 'fracture';
export const mayMint = (p) => p === 'bloodletting';
export const scoresOpen = (p) => p === 'fracture' || p === 'bloodletting';
/** Banking stands through the Reckoning; combat risk stays with it (2). */
export const mayBank = (p) => p === 'bloodletting' || p === 'reckoning';
export const combatRisk = (p) => p === 'bloodletting' || p === 'reckoning';

/** The fields the config hash covers, in order - both ends hash the same string. */
export const CONFIG_FIELDS = Object.freeze(['region', 'sides', 'forecast', 'policyVersion']);
/** FNV-1a over `field=value;...` - a change to any covered field refuses every further transition. @param {Record<string, unknown>} config */
export function configHash(config) {
  const s = CONFIG_FIELDS.map((f) => `${f}=${String(config[f] ?? '')};`).join('');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

/**
 * @typedef {{ id: string, region: number, sides: number, forecast: number, configHash: string, phase: string, version: number,
 *   generation: number, deadlineAt: number|null, phaseStartedAt: number|null, remainingAtPause: number|null, resumedFrom: string|null,
 *   quota: number|null, published: boolean, bloodlettingAt: number|null }} Campaign
 */
/** A campaign at rest, nobody's yet (generation 0: the first owner claims 1). @param {{ id: string, region: number, sides?: number, forecast?: number, policyVersion?: number }} c @returns {Campaign} */
export function newCampaign({ id, region, sides = tune('contests.bundle.hostility.SIDES_PER_CAMPAIGN'), forecast = 0, policyVersion = 1 }) {
  return { id, region, sides, forecast, configHash: configHash({ region, sides, forecast, policyVersion }), phase: 'dormant', version: 0, generation: 0, deadlineAt: null, phaseStartedAt: null, remainingAtPause: null, resumedFrom: null, quota: null, published: false, bloodlettingAt: null };
}

/** THE FENCE: an owner claims with a generation strictly above the last; a stale claimant (an old owner waking) claims nothing. */
export function claimOwner(c, generation) {
  if (!Number.isSafeInteger(generation) || generation <= c.generation) return false;
  c.generation = generation;
  return true;
}

/** Q = max(QUOTA_MIN, QUOTA_PER_FORECAST x forecast) (3). @param {number} forecast */
export function quota(forecast) {
  return Math.max(tune('contests.bundle.campaign.QUOTA_MIN'), tune('contests.bundle.campaign.QUOTA_PER_FORECAST') * Math.max(0, Math.floor(forecast)));
}

/**
 * ADVANCE by fenced CAS: the owner's generation, the version it read, the config hash it holds and the clock must all
 * agree; the next phase's deadline is laid from `nowMs`; Omen's end locks the quota from the forecast; Judgment
 * publishes once; Aftermath waits its minimum hours before the campaign goes dormant.
 * @param {Campaign} c @param {{ generation: number, expectVersion: number, configHash: string, nowMs: number }} o
 * @returns {{ ok: true, phase: string }|{ ok: false, refused: string }}
 */
export function advance(c, { generation, expectVersion, configHash: hash, nowMs }) {
  if (generation !== c.generation) return { ok: false, refused: REFUSED.STALE_FENCE };
  if (expectVersion !== c.version) return { ok: false, refused: REFUSED.STALE_VERSION };
  if (hash !== c.configHash) return { ok: false, refused: REFUSED.CONFIG_CHANGED };
  if (c.deadlineAt != null && nowMs < c.deadlineAt) return { ok: false, refused: REFUSED.NOT_DUE };
  const next = nextOf(c.phase);
  if (!next) return { ok: false, refused: REFUSED.NO_NEXT };
  if (c.phase === 'omen' && c.quota == null) c.quota = quota(c.forecast);
  c.phase = next;
  c.version += 1;
  c.phaseStartedAt = nowMs;
  const m = phaseMinutes(next);
  c.deadlineAt = next === 'aftermath' ? nowMs + tune('contests.bundle.campaign.AFTERMATH_MIN_H') * H_MS : m == null ? null : nowMs + m * MIN_MS;
  if (next === 'bloodletting') c.bloodlettingAt = nowMs;
  if (next === 'judgment') c.published = true;
  if (next === 'dormant') { c.quota = null; c.published = false; c.bloodlettingAt = null; }
  return { ok: true, phase: next };
}

/** PAUSE: the remaining time is kept and nothing contestable moves; only a timed phase pauses. */
export function pause(c, nowMs) {
  if (!PHASES.includes(c.phase)) return false;
  c.remainingAtPause = c.deadlineAt == null ? null : Math.max(0, c.deadlineAt - nowMs);
  c.resumedFrom = c.phase;
  c.phase = 'paused';
  c.version += 1;
  return true;
}
/** RESUME where it stood, the remaining time laid from now. */
export function resume(c, nowMs) {
  if (c.phase !== 'paused' || !c.resumedFrom) return false;
  c.phase = c.resumedFrom;
  c.deadlineAt = c.remainingAtPause == null ? null : nowMs + c.remainingAtPause;
  c.resumedFrom = null;
  c.remainingAtPause = null;
  c.version += 1;
  return true;
}
/** ABORT: neutral - no administrative winner, nothing published. */
export function abort(c) {
  c.phase = 'aborted';
  c.version += 1;
  c.published = false;
  return true;
}

/** The informational countdown a client shows: ms to the deadline, 0 past it, null where none. @param {Campaign} c @param {number} nowMs */
export const countdownMs = (c, nowMs) => (c.deadlineAt == null ? null : Math.max(0, c.deadlineAt - nowMs));

/**
 * ROTATING WINDOWS (2): a campaign may open every WINDOW_EVERY_H hours, each region's slot turned WINDOW_ROTATE_H
 * hours round the day by its index so no region is bound to one time zone - the next opening at or after `nowMs`.
 */
export function nextWindowAt(nowMs, regionIndex) {
  const every = tune('contests.bundle.campaign.WINDOW_EVERY_H') * H_MS;
  const turn = ((Math.max(0, regionIndex | 0) * tune('contests.bundle.campaign.WINDOW_ROTATE_H') * H_MS) % every + every) % every;
  const base = Math.floor((nowMs - turn) / every) * every + turn;
  return base >= nowMs ? base : base + every;
}

/** S = max(0, B + A - D) (3). */
export const stability = (b, a, d) => Math.max(0, b + a - d);
/** The S/Q tier (3): sealed, unstable, minor incursion, major incursion; PV-010: A alone seals. */
export function stabilityTier(s, q) {
  const r = q > 0 ? s / q : 0;
  if (r >= tune('contests.bundle.campaign.S_SEALED')) return 'sealed';
  if (r >= tune('contests.bundle.campaign.S_UNSTABLE')) return 'unstable';
  if (r >= tune('contests.bundle.campaign.S_MINOR')) return 'minor';
  return 'major';
}

/** GUILD-BALANCED SIDES (2): guilds by historical active hours, largest first, each to the lightest side, ties to the lower side; a guild is never split. @param {number} sides @param {readonly (readonly [string, number])[]} guildHours */
export function balanceSides(sides, guildHours) {
  const rows = [...guildHours].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const out = Array.from({ length: sides }, () => /** @type {string[]} */ ([]));
  const load = new Array(sides).fill(0);
  for (const [g, h] of rows) {
    let best = 0;
    for (let i = 1; i < sides; i++) if (load[i] < load[best]) best = i;
    out[best].push(g);
    load[best] += h;
  }
  return out;
}

/** THE INCURSION (10.3): the boss at minute INCURSION_AT_MIN of Bloodletting after INCURSION_WARN_MIN of warning. @param {Campaign} c @param {number} nowMs */
export function incursionState(c, nowMs) {
  if (c.bloodlettingAt == null) return 'none';
  const at = c.bloodlettingAt + tune('contests.bundle.campaign.INCURSION_AT_MIN') * MIN_MS;
  if (nowMs >= at) return 'spawned';
  return nowMs >= at - tune('contests.bundle.campaign.INCURSION_WARN_MIN') * MIN_MS ? 'warned' : 'none';
}

/** The public projection (8): phase, deadline, quota, version - never a location, never a private ledger. @param {Campaign} c */
export const projection = (c) => ({ id: c.id, region: c.region, phase: c.phase, deadlineAt: c.deadlineAt, quota: c.quota, sides: c.sides, version: c.version, configHash: c.configHash, published: c.published });
