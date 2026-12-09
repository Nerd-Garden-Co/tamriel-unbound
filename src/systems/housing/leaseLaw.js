// @ts-check
// HOUSE-BAY (HOUSING-DESIGN.md 9): THE LEASE - HOME-RENT grown up: a tenant holds a room, a whole house or an inn room for a
// term of 7..90 days paid forward, renewing by itself from the tenant's bank a term ahead until either side gives seven
// days' notice; one a character on top of the houses; a lapse (no gold, notice run out) sends the tenant and their things
// Back to pack; a tavern's bed (innBeds.js) for anyone, a house or not, while it is slept in. Short rooms (HOME-RENT's
// 1..30 days) stay as they are. Pure; the gold moves on the service.
import { HOUSING_TUNABLES as T, DAY_S } from './housingTunables.js';
import { leaseCountsOf } from './countsLaw.js';
import { holderAccount } from '../../net/sea/seaContractLaw.js';
import { innBedTakeOk, innBedWeekListPrice, isInnBedHouse, innIdleOf, innLayoutStands, innLayoutStampOf } from './innBeds.js';

export const LEASE_KINDS = Object.freeze(['room', 'house', 'inn']);
export const LEASE_STATES = Object.freeze(['offered', 'running', 'notice', 'ended', 'lapsed', 'evicted']);
const int = (n) => Number.isSafeInteger(n) && n >= 0;
export const leaseTermOk = (days) => int(days) && days >= T['housing.lease.termMinDays'] && days <= T['housing.lease.termMaxDays'];
/** AN OFFER judged: the lessor names a room (1..8, HOME-RENT's) or the whole house, a term inside the bounds, a price a term (1..); an inn's beds are the town's, a week at its list price (the take haggles it). */
/** @param {any} [a] */
export function leaseOfferOk({ kind, room = null, termDays, price } = {}) {
  if (!LEASE_KINDS.includes(kind)) return { error: 'lease-kind' };
  if (kind === 'room' && !(Number.isSafeInteger(room) && room >= 1 && room <= 8)) return { error: 'lease-room' };
  if (!leaseTermOk(termDays)) return { error: 'lease-term' };
  if (kind === 'inn') return { ok: true, kind, termDays: T['housing.lease.termMinDays'], price: innBedWeekListPrice() };
  if (!int(price) || price < 1 || price > 10_000_000) return { error: 'lease-price' };
  return { ok: true, kind, room: kind === 'room' ? room : null, termDays, price };
}
/**
 * A TAKE judged: a registered tenant of another account (never the lessor's own), under the lease cap; a tavern's bed by
 * innBeds.js's guards (its offer priced at the tenant's haggle, tavern.js innBedWeekPrice), stamped with the town's
 * layout and the take as its first night; the first term paid from the bank now. Answers the running row.
 */
/** @param {any} [a] */
export function leaseTakeOk({ offer, tenant, lessor = null, counts = {}, bank = 0, nowS, guest = false, leases = [], layout = null } = {}) {
  if (guest) return { error: 'lease-account' };
  if (!offer || !LEASE_KINDS.includes(offer.kind)) return { error: 'lease-kind' };
  if (typeof tenant !== 'string' || !holderAccount(tenant)) return { error: 'lease-tenant' };
  if (lessor && holderAccount(lessor) === holderAccount(tenant)) return { error: 'lease-self' };
  if ((counts.leases ?? 0) >= T['housing.cap.leases']) return { error: 'house-cap-lease' };
  // a town row naming no bed is the held backup service's two rooms (innOffers.js): the lease law alone judges it
  const bed = offer.kind === 'inn' && isInnBedHouse(offer.house) ? innBedTakeOk({ offer, tenant, leases }) : null;
  if (bed && 'error' in bed) return bed;
  if (!int(nowS)) return { error: 'lease-clock' };
  if (!(Number.isFinite(bank) && bank >= offer.price)) return { error: 'lease-short' };
  const until = nowS + offer.termDays * DAY_S;
  return { ok: true, state: 'running', kind: offer.kind, room: offer.room ?? null, tenant, price: offer.price, term_days: offer.termDays, started_s: nowS, until_s: until, renew_s: until - offer.termDays * DAY_S / 2, auto: T['housing.lease.autoRenew'] === 1, counts: leaseCountsOf(offer.kind, { cls: offer.cls }), ...(bed ? { slept_s: nowS, layout: innLayoutStampOf(layout) } : {}) };
}
/** THE RENEWAL (the sweep): a running lease past its renew point takes the next term from the bank; short, it runs to its end and lapses. */
export function leaseRenewStep(lease, nowS, bank = 0) {
  if (!lease || lease.state !== 'running') return { state: lease?.state ?? null, charge: 0, notice: null };
  if (!int(nowS) || nowS < lease.renew_s) return { state: 'running', charge: 0, notice: null };
  if (!lease.auto || lease.renewed_s === lease.renew_s) return nowS >= lease.until_s ? { state: 'lapsed', charge: 0, notice: 'lapsed' } : { state: 'running', charge: 0, notice: null };
  if (Number.isFinite(bank) && bank >= lease.price) return { state: 'running', charge: lease.price, until_s: lease.until_s + lease.term_days * DAY_S, renew_s: lease.until_s + lease.term_days * DAY_S / 2, renewed_s: lease.renew_s, notice: null };
  return nowS >= lease.until_s ? { state: 'lapsed', charge: 0, notice: 'lapsed' } : { state: 'running', charge: 0, notice: 'short' };
}
/** NOTICE judged: either side ends the lease seven days on, never before a term already paid runs out. */
/** @param {any} [a] */
export function leaseNoticeOk({ lease, by, nowS } = {}) {
  if (!lease || lease.state !== 'running') return { error: 'lease-state' };
  const side = holderAccount(by ?? '') === holderAccount(lease.tenant) ? 'tenant' : holderAccount(by ?? '') === holderAccount(lease.lessor ?? '') ? 'lessor' : null;
  if (!side) return { error: 'lease-party' };
  if (!int(nowS)) return { error: 'lease-clock' };
  return { ok: true, state: 'notice', ends_s: Math.max(lease.until_s, nowS + T['housing.lease.noticeDays'] * DAY_S), by: side };
}
/** EVICTION for cause (a crime in the house, the house condemned): at once, the paid remainder refunded pro rata. */
export function leaseEvict(lease, nowS, cause = 'condemned') {
  if (!lease || !['running', 'notice'].includes(lease.state)) return { error: 'lease-state' };
  const left = Math.max(0, (lease.until_s ?? 0) - (int(nowS) ? nowS : 0));
  const refund = Math.floor(lease.price * Math.min(1, left / (lease.term_days * DAY_S)));
  return { ok: true, state: 'evicted', cause, refund, back_to_pack: true };
}
/** THE END (the sweep): a notice run out or a lapse - the room is the owner's again, the tenant's things Back to pack. */
export function leaseEndStep(lease, nowS) {
  if (!lease) return { state: null, back_to_pack: false };
  if (lease.state === 'notice' && int(nowS) && nowS >= lease.ends_s) return { state: 'ended', back_to_pack: true };
  if (lease.state === 'lapsed') return { state: 'lapsed', back_to_pack: true };
  return { state: lease.state, back_to_pack: false };
}
/** A tenant may friend a few into their room (never sublet). */
export const leaseFriendOk = (friends) => ((friends?.length ?? 0) < T['housing.lease.friendsMax'] ? { ok: true } : { error: 'house-list-full' });
/** A BED'S SWEEP: a town laid out anew since the take names another bed, so the lease ends for cause with the paid
 *  remainder back; so does a bed two weeks unslept, after one letter at a week. Any other lease passes untouched. */
export function innBedStep(lease, nowS, layoutNow = null) {
  if (!lease || !['running', 'notice'].includes(lease.state) || !isInnBedHouse(lease.house)) return { state: lease?.state ?? null, notice: null };
  if (!innLayoutStands(lease, layoutNow)) return { ...leaseEvict(lease, nowS, 'layout'), notice: 'inn-layout' };
  const idle = innIdleOf(lease, nowS);
  if (idle === 'lapse') return { ...leaseEvict(lease, nowS, 'idle'), notice: 'inn-idle' };
  if (idle === 'warn') return { state: lease.state, notice: 'inn-idle-warn', warned_s: nowS };
  return { state: lease.state, notice: null };
}
