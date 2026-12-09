// @ts-check
// ER-5 (design "Penalties", "Best Condition"): the offences and what they cost by event, the derby relay's own vet
// penalties and its 56-line pulse, and Best Condition among the first ten - the breeder's prize, judged on recovery,
// soundness, hydration and attitude, weighted by the rider's weight and the ride time as the real award is; it feeds
// the line index at double weight (ER-3's consumer).
import { tune } from './raceTunables.js';

export const OFFENCES = Object.freeze(['outside-assistance', 'outside-hours', 'skipped-gate', 'off-course', 'whip-no-aids', 'doping']);

/** The penalty for an offence under the event's rules: minutes, or disqualification. @param {string} offence @param {{ sanctioned?: boolean, noAids?: boolean, priorWhips?: number, overtimeMin?: number }} [ev] */
export function penaltyFor(offence, ev = {}) {
  switch (offence) {
    case 'outside-assistance': return ev.sanctioned ? { dq: true, minutes: 0 } : { dq: false, minutes: tune('endurance.penalty.OUTSIDE_ASSIST_MIN') };
    case 'outside-hours': return { dq: false, minutes: Math.max(0, ev.overtimeMin ?? 0) * tune('endurance.clock.OVERTIME_MULT') };
    case 'skipped-gate': case 'off-course': case 'doping': return { dq: true, minutes: 0 };
    case 'whip-no-aids': return !ev.noAids ? { dq: false, minutes: 0 } : (ev.priorWhips ?? 0) >= 1 ? { dq: true, minutes: 0 } : { dq: false, minutes: tune('endurance.penalty.WHIP_NO_AIDS_MIN') };
    default: return { dq: false, minutes: 0 };
  }
}

/** The relay's vet penalties: 2 hours, 3, 4, then out. */
export function relayVetPenalty(nth) {
  if (nth <= 0) return { dq: false, minutes: 0 };
  if (nth > 3) return { dq: true, minutes: 0 };
  return { dq: false, minutes: tune(`endurance.penalty.RELAY_VET.${nth - 1}`) };
}

/** The relay's own gate: the pulse under 56 within 30 minutes. */
export const relayPulseOk = (hr, minutes) => hr <= tune('endurance.penalty.RELAY_PULSE_LINE') && minutes <= tune('endurance.penalty.RELAY_PRESENT_MIN');

/** @typedef {{ id: string, place: number, rideMin: number, riderKg: number, gauges: { hr: number, damage: number, hydration: number, morale: number } }} BcEntry */

/** The vet score of a presentation the morning after: recovery, soundness, hydration, attitude, each 0-25. @param {BcEntry['gauges']} g */
export function bcVetScore(g) {
  const recovery = 25 * Math.max(0, Math.min(1, (100 - g.hr) / 64));
  const soundness = 25 * Math.max(0, 1 - g.damage / 100);
  const hydration = 25 * Math.max(0, Math.min(1, g.hydration / 100));
  const attitude = 25 * Math.max(0, Math.min(1, g.morale / 100));
  return { recovery, soundness, hydration, attitude, total: recovery + soundness + hydration + attitude };
}

/** Best Condition: among the first BC_TOP, the vet score less the minutes behind the winner, plus the kilos under the heaviest rider; ties to the better placing. @param {readonly BcEntry[]} entries */
export function bestCondition(entries) {
  const top = [...entries].filter((e) => e.place >= 1 && e.place <= tune('endurance.penalty.BC_TOP')).sort((a, b) => a.place - b.place);
  if (!top.length) return { winner: null, scored: [] };
  const fastest = Math.min(...top.map((e) => e.rideMin)), heaviest = Math.max(...top.map((e) => e.riderKg));
  const scored = top.map((e) => {
    const vet = bcVetScore(e.gauges).total;
    const time = -(e.rideMin - fastest) * tune('endurance.penalty.BC_TIME_PER_MIN');
    const weight = -(heaviest - e.riderKg) * tune('endurance.penalty.BC_PER_KG');
    return { id: e.id, place: e.place, vet, time, weight, score: vet + time + weight };
  });
  const winner = [...scored].sort((a, b) => b.score - a.score || a.place - b.place)[0];
  return { winner: winner.id, scored, lineIndexMult: tune('endurance.penalty.BC_LINE_INDEX_MULT') };
}
