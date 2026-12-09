// @ts-check
// ER-5 (design "The gate"): the vet gate loop over ER-0's gauges. Arrival stops nothing: the crew cools and the rider
// presents, minute by minute, until the pulse is under the line or PRESENT_MIN is gone (pulled); then the trot-out, the
// hydration, gut and attitude checks, the exhaustion exam; pass and the hold starts - its minutes the only clock that
// stops - and a horse that presented over the re-inspection line is read again before it leaves.
import { tune } from './raceTunables.js';
import { tune as tune0 } from './enduranceTunables.js';
import { rest, hold, sponge, pulseRead, trotOutFails, lamenessGrade, isSour } from './gauges.js';

/** @typedef {{ gauges: any, minutes: number, accepted: boolean, presentedAt: number, reinspect: boolean }} Presentation */

/** The presentation: sponged on arrival, then a minute at a time cooled by a crew or standing untended, until under the line. @param {any} g @param {{ recovery: number }} stats @param {{ crewed?: boolean, heatC?: number, recoveryMult?: number }} [o] @returns {Presentation} */
export function presentation(g, stats, o = {}) {
  let out = sponge(g);
  let minutes = 0;
  const limit = tune0('endurance.gauge.PRESENT_MIN');
  while (pulseRead(out.hr) !== 'under' && minutes < limit) { out = rest(out, 1, stats.recovery, { cooled: o.crewed ?? false, heatC: o.heatC, recoveryMult: o.recoveryMult }); minutes++; }
  const accepted = pulseRead(out.hr) === 'under';
  return { gauges: out, minutes, accepted, presentedAt: out.hr, reinspect: accepted && g.hr > tune0('endurance.gauge.REINSPECT_BPM') };
}

/** The inspection after an accepted pulse: lameness, hydration, gut, attitude, exhaustion. Every failure named. @param {any} g */
export function inspection(g) {
  const why = [];
  if (trotOutFails(g.damage)) why.push('lame');
  if (g.hydration < tune0('endurance.gauge.METABOLIC_HYDRATION')) why.push('dehydrated');
  if (g.gut < tune('endurance.gate.GUT_MIN')) why.push('gut');
  if (isSour(g)) why.push('attitude');
  if (g.spent || g.energy <= 0) why.push('exhausted');
  return { pass: why.length === 0, why, grade: lamenessGrade(g.damage) };
}

/** The hold: feed, water, electrolytes, the feet checked, the rest; the re-inspection at its end when asked. @param {any} g @param {{ recovery: number }} stats @param {{ holdMin: number, crewed?: boolean, refillMult?: number, hydration?: number, heatC?: number, reinspect?: boolean }} o */
export function holdLoop(g, stats, o) {
  const h = hold(g, { crewed: o.crewed, refillMult: o.refillMult, hydration: o.hydration });
  const rested = rest(h.gauges, o.holdMin, stats.recovery, { moving: false, heatC: o.heatC });
  const reinspectOk = !o.reinspect || pulseRead(rested.hr) === 'under';
  return { gauges: rested, fedDry: h.fedDry, minutes: o.holdMin, reinspectOk, outMinutesAfterIn: o.holdMin };
}

/** The whole gate: present, inspect, hold. `pulled` names why when the horse does not go on. @param {any} g @param {{ recovery: number }} stats @param {{ holdMin: number, finish?: boolean, crewed?: boolean, refillMult?: number, hydration?: number, heatC?: number, recoveryMult?: number }} o */
export function gateLoop(g, stats, o) {
  const p = presentation(g, stats, { crewed: o.crewed, heatC: o.heatC, recoveryMult: o.recoveryMult });
  if (!p.accepted) return { gauges: p.gauges, gateMin: p.minutes, holdMin: 0, pulled: 'pulse', inspection: null, reinspect: p.reinspect };
  const i = inspection(p.gauges);
  if (!i.pass) return { gauges: p.gauges, gateMin: p.minutes, holdMin: 0, pulled: i.why[0], inspection: i, reinspect: p.reinspect };
  if (o.finish) return { gauges: p.gauges, gateMin: p.minutes, holdMin: 0, pulled: null, inspection: i, reinspect: p.reinspect };
  const h = holdLoop(p.gauges, stats, { holdMin: o.holdMin, crewed: o.crewed, refillMult: o.refillMult, hydration: o.hydration, heatC: o.heatC, reinspect: p.reinspect });
  return { gauges: h.gauges, gateMin: p.minutes, holdMin: h.minutes, pulled: h.reinspectOk ? null : 'reinspect', inspection: i, reinspect: p.reinspect, fedDry: h.fedDry };
}

/** The design's rule of thumb, as a law: walking the last kilometre into a gate against trotting it, on this horse. @param {any} g @param {{ recovery: number, topSpeed: number }} stats @param {(g: any, gait: string) => { gauges: any, minutes: number }} km */
export function walkInWorth(g, stats, km) {
  const walked = km(g, 'walk'), trotted = km(g, 'trot');
  const pw = presentation(walked.gauges, stats), pt = presentation(trotted.gauges, stats);
  return { walkKmMin: walked.minutes, trotKmMin: trotted.minutes, walkGateMin: pw.minutes, trotGateMin: pt.minutes, bpmSaved: trotted.gauges.hr - walked.gauges.hr, netMin: (trotted.minutes + pt.minutes) - (walked.minutes + pw.minutes) };
}
