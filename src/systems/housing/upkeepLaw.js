// @ts-check
// HOUSE-BAY (HOUSING-DESIGN.md 8, 11): UPKEEP AND DECAY - a deed's refresh clock (no gold: the owner's touch resets it;
// untouched 35 days it walks six 7-day stages to its release, a letter each; an account away altogether waits 90 days);
// a freehold's coffer (Wurm): paid forward by the owning account alone to 60 days, drawn a real day at a time, the comfort
// line at 30; unpaid it walks delinquent 7 d -> grace 14 d -> a 24 h fall draining hp -> released with a 12 h salvage
// window, a notice at every step, then the site held a random while; a plot's shell follows its plot's ring (MARCH-1).
// Offline the ring never falls: a lapsed freehold locks until paid. Pure over seconds handed in.
import { HOUSING_TUNABLES as T, DAY_S } from './housingTunables.js';
import { houseClassOk, houseHpOf } from './housingKinds.js';
import { holderAccount } from '../../net/sea/seaContractLaw.js';

export const DEED_STAGES = Object.freeze(['like_new', 'slightly_worn', 'somewhat_worn', 'fairly_worn', 'greatly_worn', 'collapsing', 'released']);
/** What each stage does beyond its sign (8.1): the rentals end, the yard comes down, the stations close, the house is released. */
export const DEED_STAGE_EFFECTS = Object.freeze({ like_new: [], slightly_worn: ['notice'], somewhat_worn: ['notice', 'leases_end'], fairly_worn: ['notice', 'yard_down'], greatly_worn: ['notice', 'stations_shut'], collapsing: ['notice'], released: ['release'] });
export const FREEHOLD_STATES = Object.freeze(['active', 'delinquent', 'grace', 'falling', 'released', 'salvage', 'gone']);
const int = (n) => Number.isSafeInteger(n) && n >= 0;
/** A deterministic jitter in [0, stageJitterMaxS] off the house's id (the sweep and the client agree without a roll). */
export function stageJitterOf(id) {
  let h = 2166136261;
  for (const ch of String(id ?? '')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return 3600 + (h % Math.max(1, T['housing.decay.stageJitterMaxS'] - 3600));
}
/** When a deed's stages START: the refresh clock from the owner's last touch - or the inactive grace when the account has not been seen since. */
/** @param {any} [o] */
export function deedClockStart({ refreshedS, lastSeenS = null } = {}) {
  const from = int(refreshedS) ? refreshedS : 0;
  const away = int(lastSeenS) ? lastSeenS <= from : false;
  return from + (away ? Math.max(T['housing.refreshS'], T['housing.inactiveGraceS']) : T['housing.refreshS']);
}
/**
 * A DEED'S STAGE at `nowS`: index into DEED_STAGES, the stage's word and effects, when the next stage comes, when it is
 * released (five 7-day stages, then In Danger of Collapsing for the id's 1..24 h). Touched inside the clock: like_new
 * with the clock's start as `next`.
 */
/** @param {any} [o] */
export function deedStageAt({ id = '', refreshedS, lastSeenS = null, nowS } = {}) {
  const start = deedClockStart({ refreshedS, lastSeenS });
  const stageS = T['housing.decay.stageS'];
  const danger = start + 5 * stageS;
  const releaseS = danger + stageJitterOf(id);
  if (!int(nowS) || nowS < start) return { stage: 0, name: DEED_STAGES[0], effects: DEED_STAGE_EFFECTS.like_new, next: start, releaseS, condemned: false };
  if (nowS >= releaseS) return { stage: 6, name: DEED_STAGES[6], effects: DEED_STAGE_EFFECTS.released, next: null, releaseS, condemned: true };
  if (nowS >= danger) return { stage: 5, name: DEED_STAGES[5], effects: DEED_STAGE_EFFECTS.collapsing, next: releaseS, releaseS, condemned: true };
  const i = Math.floor((nowS - start) / stageS);
  const name = DEED_STAGES[i];
  return { stage: i, name, effects: DEED_STAGE_EFFECTS[name], next: start + (i + 1) * stageS, releaseS, condemned: true };
}
/** THE STEP a sweep writes: the stage reached past the one recorded, with its letter's word (null while nothing moved). */
export function deedStep(house, nowS) {
  const at = deedStageAt({ id: house?.id, refreshedS: house?.refreshed_s, lastSeenS: house?.last_seen_s ?? null, nowS });
  const was = Number.isSafeInteger(house?.stage) ? house.stage : 0;
  return at.stage > was ? { stage: at.stage, name: at.name, notice: at.name, effects: at.effects } : { stage: was, name: DEED_STAGES[was], notice: null, effects: [] };
}
/** A TOUCH: the owner's account entered or logged in - like_new again, the lists kept (a condemned house's lists were cleared when it was condemned). */
export const deedRefresh = (nowS) => ({ refreshed_s: nowS, stage: 0 });
/** The property tax on a deed a day (0 - off - unless the owner sets the row; then the freehold ring applies to the deed). */
export const deedTaxPerDay = () => T['housing.deed.taxPerDay'];

/** A FREEHOLD'S upkeep a real day, by class. */
export const upkeepPerDay = (cls) => (houseClassOk(cls) ? T[`housing.upkeep.perDay.${cls}`] : 0);
/** Whole days of coffer left (rounded down); 0 once lapsed. */
export const cofferDaysLeft = (paidThroughS, nowS) => (int(paidThroughS) && int(nowS) && paidThroughS > nowS ? Math.floor((paidThroughS - nowS) / DAY_S) : 0);
/** The sign's colour: green above the comfort line, amber below, red once owed. */
export const comfortOf = (paidThroughS, nowS) => { const d = cofferDaysLeft(paidThroughS, nowS); return d >= T['housing.upkeep.comfortDays'] ? 'green' : d > 0 ? 'amber' : 'red'; };
/** Whether `by` may pay a freehold's coffer: the owning account's characters alone (MO2 Sarducaa), a guild's hand at the rank; anyone when the row is off. */
export function cofferPayerOk(structure, by, rank = null) {
  if (!structure || typeof by !== 'string' || !by) return false;
  if (T['housing.upkeep.ownerOnly'] !== 1) return true;
  if (structure.owner_kind === 'guild') return Number.isSafeInteger(rank) && rank <= T['housing.guild.buildRank'];
  return holderAccount(structure.owner_id) === holderAccount(by);
}
/** A PAYMENT judged: whole days forward from the later of now and the day paid through, under the prepay cap; the gold by class. */
/** @param {any} [a] */
export function cofferPayOk({ structure, by, days, nowS, rank = null } = {}) {
  if (!structure || !['active', 'delinquent', 'grace', 'falling'].includes(structure.state)) return { error: 'house-state' };
  if (structure.tenure === 'camp') return { error: 'house-camp' };
  if (!cofferPayerOk(structure, by, rank)) return { error: 'house-owner' };
  if (!int(days) || days < 1) return { error: 'house-days' };
  if (!int(nowS)) return { error: 'house-clock' };
  const from = Math.max(nowS, structure.paid_through_s ?? 0);
  if (from + days * DAY_S - nowS > T['housing.upkeep.prepayMaxDays'] * DAY_S) return { error: 'house-prepay' };
  return { ok: true, gold: days * upkeepPerDay(structure.cls), paid_through_s: from + days * DAY_S, state: 'active' };
}
/**
 * THE FREEHOLD RING at `nowS` from the second paid through: active; delinquent (the door works, a notice); grace (owner-only
 * entry, the yard down); falling (hp drains over fall_s); released (Back to pack; the owner's salvage window); gone (the
 * site held). `hpPct` the hp left while falling. Offline (`offline`): nothing past `grace` - a lapsed freehold locks.
 */
export function freeholdStateAt(paidThroughS, nowS, { offline = false } = {}) {
  if (!int(nowS) || !int(paidThroughS) || nowS <= paidThroughS) return { state: 'active', lateS: 0, hpPct: 100, next: paidThroughS };
  const late = nowS - paidThroughS;
  const d = T['housing.upkeep.delinquentS'], g = T['housing.upkeep.graceS'], f = T['housing.decay.fallS'], s = T['housing.decay.salvageS'];
  if (late <= d) return { state: 'delinquent', lateS: late, hpPct: 100, next: paidThroughS + d };
  if (late <= d + g || (offline && T['housing.offline.decay'] !== 1)) return { state: 'grace', lateS: late, hpPct: 100, next: paidThroughS + d + g };
  if (late <= d + g + f) return { state: 'falling', lateS: late, hpPct: Math.max(0, Math.round(100 * (1 - (late - d - g) / f))), next: paidThroughS + d + g + f };
  if (late <= d + g + f + s) return { state: 'salvage', lateS: late, hpPct: 0, next: paidThroughS + d + g + f + s };
  return { state: 'gone', lateS: late, hpPct: 0, next: null };
}
/** THE STEP a sweep writes for a freehold: the state reached past the one recorded, the notice word (null while nothing moved). A camp past its life is `gone`. */
export function freeholdStep(structure, nowS) {
  if (!structure) return { state: null, notice: null };
  if (structure.tenure === 'camp') return int(nowS) && nowS >= (structure.paid_through_s ?? 0) && structure.state !== 'gone' ? { state: 'gone', notice: 'camp_gone' } : { state: structure.state, notice: null };
  const at = freeholdStateAt(structure.paid_through_s, nowS);
  if (at.state === structure.state) return { state: at.state, notice: null };
  const order = FREEHOLD_STATES.indexOf(at.state) > FREEHOLD_STATES.indexOf(structure.state);
  return order ? { state: at.state, notice: at.state === 'salvage' ? 'released' : at.state } : { state: at.state, notice: null };
}
/** Hp at the state: the class's tier hp scaled by the fall's percent. */
export const freeholdHpAt = (structure, nowS) => Math.round(houseHpOf(structure?.cls, structure?.tier ?? 1) * freeholdStateAt(structure?.paid_through_s, nowS).hpPct / 100);
/** SALVAGE judged: the owner alone, inside the window, half the build materials back. */
/** @param {any} [a] */
export function salvageOk({ structure, by, nowS, rank = null } = {}) {
  if (!structure) return { error: 'house-state' };
  const at = freeholdStateAt(structure.paid_through_s, nowS);
  if (at.state !== 'salvage') return { error: 'house-state' };
  if (!cofferPayerOk({ ...structure, owner_kind: structure.owner_kind }, by, rank)) return { error: 'house-owner' };
  return { ok: true, materialsPct: 50, until: at.next };
}
/** A DEMOLITION judged: the owner, while the structure stands; the re-place hold is the caller's to write. */
/** @param {any} [a] */
export function demolishOk({ structure, by, rank = null } = {}) {
  if (!structure || !['active', 'delinquent', 'grace'].includes(structure.state)) return { error: 'house-state' };
  if (structure.owner_kind === 'guild' ? !(Number.isSafeInteger(rank) && rank === 0) : holderAccount(structure.owner_id) !== holderAccount(by ?? '')) return { error: 'house-owner' };
  return { ok: true, materialsPct: 50 };
}
