// @ts-check
// ER-6 (design "Magic is doping"): a Calm, Fortify, Regenerate or Feather on a horse is a boon in open play and a banned
// substance on a sanctioned course. The ride vet casts Detect Magic at the gate: an effect still running is found; one
// that lapsed inside TRACE_MIN shows TRACE_CHANCE of the time, raised by the vet's Veterinary. A positive test is a
// disqualification and a welfare-record mark (welfareRecord.js carries the points).
import { tune } from './riderTunables.js';
import { STATS } from './horseStats.js';

export const DOPING_KINDS = Object.freeze(['calm', 'fortify', 'regenerate', 'feather']);

/** @typedef {{ kind: string, stat?: string, castMin?: number, durationMin?: number }} HorseEffect */

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const known = (e) => DOPING_KINDS.includes(e?.kind);

/** Is an effect still running at `nowMin`? Without a cast time it is read as running. @param {HorseEffect} e */
export const effectActive = (e, nowMin) => !Number.isFinite(e.castMin) || !Number.isFinite(e.durationMin) || nowMin < /** @type {number} */ (e.castMin) + /** @type {number} */ (e.durationMin);

/** What the running effects do in open play: the boon side. @param {readonly HorseEffect[]} effects */
export function openPlayBoon(effects, nowMin = 0) {
  const out = { hrSwingMult: 1, courage: 0, fortify: /** @type {Record<string, number>} */ ({}), damagePerH: 0, riderKgMult: 1 };
  for (const e of effects) {
    if (!known(e) || !effectActive(e, nowMin)) continue;
    if (e.kind === 'calm') { out.hrSwingMult *= tune('endurance.doping.CALM_HR_SWING'); out.courage += tune('endurance.doping.CALM_COURAGE'); }
    if (e.kind === 'fortify' && STATS.includes(e.stat ?? '')) out.fortify[/** @type {string} */ (e.stat)] = (out.fortify[/** @type {string} */ (e.stat)] ?? 0) + tune('endurance.doping.FORTIFY_POINTS');
    if (e.kind === 'regenerate') out.damagePerH -= tune('endurance.doping.REGEN_DAMAGE_PER_H');
    if (e.kind === 'feather') out.riderKgMult *= tune('endurance.doping.FEATHER_RIDER_MULT');
  }
  return out;
}

/** On a sanctioned course every known effect on the horse is doping, running or lapsed. @param {readonly HorseEffect[]} effects */
export const isDoped = (effects, sanctioned = true) => sanctioned && effects.some(known);

/**
 * Detect Magic at the gate: a running effect is found outright; a lapsed one inside TRACE_MIN at the trace chance
 * lifted by the vet's skill, the draw the caller's (seeded in the pins, the server's online).
 * @param {readonly HorseEffect[]} effects @param {{ vetLevel?: number, nowMin?: number, sanctioned?: boolean }} g @param {() => number} draw
 */
export function detectMagicTest(effects, g, draw) {
  if (g.sanctioned === false) return { tested: false, positive: false, found: [], disqualified: false, registryMark: false, points: 0 };
  const now = Number.isFinite(g.nowMin) ? /** @type {number} */ (g.nowMin) : 0;
  const chance = clamp(tune('endurance.doping.DETECT_BASE') + clamp(g.vetLevel ?? 0, 0, 100) * tune('endurance.doping.DETECT_PER_VET'), 0, 1) * tune('endurance.doping.TRACE_CHANCE');
  const found = [];
  for (const e of effects) {
    if (!known(e)) continue;
    if (effectActive(e, now)) { found.push(e.kind); continue; }
    const lapsedMin = now - (/** @type {number} */ (e.castMin) + /** @type {number} */ (e.durationMin));
    if (lapsedMin <= tune('endurance.doping.TRACE_MIN') && draw() < chance) found.push(e.kind);
  }
  const positive = found.length > 0;
  const dq = positive && tune('endurance.doping.POSITIVE_DISQUALIFIES') >= 1;
  return { tested: true, positive, found, disqualified: dq, registryMark: positive, points: positive ? tune('endurance.doping.REGISTRY_MARK_POINTS') : 0 };
}
