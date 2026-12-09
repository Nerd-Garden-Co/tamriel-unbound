// @ts-check
// ER-7 (design "Courier runs"): the Imperial Post as an economy - sealed mail or light cargo station to station on a
// schedule, pay per delivery, a window, the seal intact, relay allowed. A living for Palfreys and Rounceys. Jobs and
// their settlement are the server's rows; this law prices and judges them.
import { tune } from './circuitTunables.js';

/** A job as the Post posts it: the window from the distance, the pay offered, the cargo's weight within the cap. */
export function courierJob({ id, km, cargoKg = 0 }) {
  if (!(km > 0)) return { ok: false, why: 'distance', job: null };
  if (!(cargoKg >= 0) || cargoKg > tune('endurance.post.CARGO_KG_MAX')) return { ok: false, why: 'cargo', job: null };
  const pay = Math.floor(tune('endurance.post.BASE_GOLD') + km * tune('endurance.post.PER_KM_GOLD'));
  return { ok: true, why: null, job: Object.freeze({ id, km, cargoKg, windowMin: km * tune('endurance.post.WINDOW_MIN_PER_KM'), pay, sealed: true }) };
}
/**
 * The settlement: on time pays the job's gold, late pays LATE_SHARE of it, a broken seal pays SEAL_BROKEN_SHARE and
 * marks the courier; a relay splits the pay by legs when relays are allowed, else the relay is refused.
 * @param {NonNullable<ReturnType<typeof courierJob>['job']>} job @param {{ elapsedMin: number, sealIntact?: boolean, legs?: readonly { who: string, km: number }[] }} d
 */
export function courierSettle(job, d) {
  const late = d.elapsedMin > job.windowMin;
  const seal = d.sealIntact !== false;
  const share = !seal ? tune('endurance.post.SEAL_BROKEN_SHARE') : late ? tune('endurance.post.LATE_SHARE') : 1;
  const gold = Math.floor(job.pay * share);
  const legs = d.legs ?? [];
  if (legs.length > 1 && tune('endurance.post.RELAY_ALLOWED') !== 1) return Object.freeze({ ok: false, why: 'relay', late, sealIntact: seal, gold: 0, pay: Object.freeze([]), mark: null });
  const total = legs.reduce((s, l) => s + Math.max(0, l.km), 0);
  const pay = legs.length > 1 && total > 0
    ? legs.map((l) => Object.freeze({ who: l.who, gold: Math.floor(gold * (Math.max(0, l.km) / total) * tune('endurance.post.RELAY_SHARE_PER_LEG')) }))
    : [Object.freeze({ who: legs[0]?.who ?? null, gold })];
  return Object.freeze({ ok: true, why: null, late, sealIntact: seal, gold, pay: Object.freeze(pay), mark: seal ? null : 'seal-broken' });
}
