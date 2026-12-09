// @ts-check
// Timed treatment: a bandage restores only on completion, and an interrupt restores nothing.
// Battle exhaustion lowers the vitality cap on every revive and is cleared only by a social act, never by medicine.
import { tune } from './bundleTunables.js';

/** The amount a completed bandage restores: BANDAGE_HEAL x (1 + Medical / 100), whole points. @param {number} medical */
export const bandageAmount = (medical) => Math.trunc(tune('contests.bundle.medicine.BANDAGE_HEAL') * (1 + Math.max(0, Number(medical) || 0) / 100));

/** @typedef {{ startedAt: number, channelS: number, medical: number, done: boolean, interrupted: boolean, restored: number }} Treatment */
/** A treatment begun at `now` by a healer of `medical` skill (the healer's, not the patient's: anyone may bandage). */
export function beginTreatment(now, medical, channelS = tune('contests.bundle.medicine.BANDAGE_CHANNEL_S')) {
  return { startedAt: now, channelS, medical, done: false, interrupted: false, restored: 0 };
}
/** The channel's clock: at its end the amount is restored, once; a treatment interrupted or done moves no further. */
export function treatmentTick(tr, now) {
  if (tr.done || tr.interrupted) return tr;
  if (now - tr.startedAt >= tr.channelS) { tr.done = true; tr.restored = bandageAmount(tr.medical); }
  return tr;
}
/** A blow, a move or a cast breaks the channel: nothing is restored, the bandage is spent. */
export function treatmentInterrupt(tr) {
  if (!tr.done) tr.interrupted = true;
  return tr;
}
/** The channel's bar: 0..1 of the way through, 1 once done, frozen where interrupted. */
export const treatmentProgress = (tr, now) => (tr.done ? 1 : Math.max(0, Math.min(1, (now - tr.startedAt) / tr.channelS)));

// ── Battle Exhaustion ──
/** The vitality cap after `revives`: 1 - EXHAUST_PER_REVIVE x revives, never below EXHAUST_FLOOR. */
export function exhaustionCap(revives) {
  const per = tune('contests.bundle.medicine.EXHAUST_PER_REVIVE');
  const floor = tune('contests.bundle.medicine.EXHAUST_FLOOR');
  return Math.max(floor, 1 - per * Math.max(0, revives | 0));
}
/** @typedef {{ revives: number }} Exhaustion */
/** @returns {Exhaustion} */
export const newExhaustion = () => ({ revives: 0 });
/** A revive after a fall counts. */
export function exhaustionRevive(ex) { ex.revives += 1; return ex; }
/** Medicine mends wounds, not exhaustion. */
export function exhaustionMedicalHeal(ex) { return ex; }
/** A SOCIAL act clears it - only once its channel (SOCIAL_CLEAR_S) completed, and only where there was exhaustion to
 *  clear (no credit for clearing nothing). Answers whether anything was cleared. */
export function exhaustionSocialClear(ex, channelDone) {
  if (!channelDone || ex.revives === 0) return false;
  ex.revives = 0;
  return true;
}
export const socialClearS = () => tune('contests.bundle.medicine.SOCIAL_CLEAR_S');
