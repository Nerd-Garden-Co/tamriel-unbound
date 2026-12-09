// @ts-check
// HOUSE-2 (HOUSING-DESIGN.md 6.1, 7, 8, 9): THE HOUSE WINDOW'S PAGES AS ONE PURE MODEL - the sign (houseSign.js's rows),
// the coffer (what a day costs, how many are paid, who may pay), the expansion (the next one's price and counts), the
// access ladder (the level, the lists, what the reader's role may change, the log) and the leases (the offers on this
// house, the running leases and their acts). Built from `/v1/housing/list`'s rows and `/v1/housing/log`'s answer; the
// host routes every act named here; the Rust twin (tuo-net-law housing::windows) builds the same JSON.
import { t } from '../textManager.js';
import { HOUSING_TUNABLES as T, DAY_S } from './housingTunables.js';
import { HOUSING_TEXT as X } from './housingText.js';
import { HOUSE_LEVELS, HOUSE_ACTS, houseMayAct } from './accessLaw.js';
import { housingCountsOf, expandOk } from './countsLaw.js';
import { cofferDaysLeft, comfortOf, upkeepPerDay, freeholdStateAt } from './upkeepLaw.js';
import { houseSignOf } from './houseSign.js';
import { HOUSING_WINDOW_TEXT as W } from './housingWindows.js';
import { holderAccount } from '../../net/sea/seaContractLaw.js';

export const HOUSE_PAGES = Object.freeze(['sign', 'coffer', 'expand', 'access', 'lease']);
/** The days the coffer page offers at a press. */
export const COFFER_DAY_OPTIONS = Object.freeze([1, 7, 30]);
export const HOUSE_PAGE_TEXT = Object.freeze({
  page: (p) => ({ sign: t('housing.win.page.sign', 'Sign'), coffer: t('housing.win.page.coffer', 'Coffer'), expand: t('housing.win.page.expand', 'Expand'), access: t('housing.win.page.access', 'Who may enter'), lease: t('housing.win.page.lease', 'Leases') })[p] ?? p,
  cofferLine: (perDay, days, comfort) => t('housing.win.coffer.line', '{perDay} gold a day; {days} days paid ({comfort})', { perDay, days, comfort }),
  cofferOption: (days, gold) => t('housing.win.coffer.option', '{days} days for {gold}', { days, gold }),
  cofferNone: () => t('housing.win.coffer.none', 'A deed has no coffer: the owner\'s visits keep it.'),
  expandLine: (n, left) => t('housing.win.expand.line', 'Expanded {n} times; {left} more allowed', { n, left }),
  expandNext: (price, secures, lockdowns) => t('housing.win.expand.next', 'Next: {price} gold for {secures} chests and {lockdowns} pieces', { price, secures, lockdowns }),
  expandFull: () => t('housing.win.expand.full', 'The house is expanded as far as it goes.'),
  levelLine: (level) => t('housing.win.access.level', 'The door opens to: {level}', { level }),
  list: (k) => ({ coowners: t('housing.win.access.coowners', 'Co-owners'), friends: t('housing.win.access.friends', 'Friends'), bans: t('housing.win.access.bans', 'Banned') })[k] ?? k,
  listEmpty: () => t('housing.win.access.empty', 'nobody'),
  logTitle: () => t('housing.win.access.log', 'The log'),
  logRow: (act, by, what) => t('housing.win.access.logRow', '{act} by {by}{what}', { act, by, what: what ? ` - ${what}` : '' }),
  offerRow: (kind, room, term, price) => t('housing.win.lease.offer', '{kind} {room}: {term} days for {price}', { kind, room: room ?? '', term, price }),
  leaseRow: (kind, room, state, days) => t('housing.win.lease.row', '{kind} {room} - {state}, {days} days left', { kind, room: room ?? '', state, days }),
  leaseState: (s) => ({ running: t('housing.win.lease.state.running', 'running'), notice: t('housing.win.lease.state.notice', 'under notice'), ended: t('housing.win.lease.state.ended', 'ended'), lapsed: t('housing.win.lease.state.lapsed', 'lapsed'), evicted: t('housing.win.lease.state.evicted', 'evicted') })[s] ?? s,
  leaseKind: (k) => ({ room: t('housing.win.lease.kind.room', 'Room'), house: t('housing.win.lease.kind.house', 'Whole house'), inn: t('housing.win.lease.kind.inn', 'Inn room') })[k] ?? k,
  noLeases: () => t('housing.win.lease.none', 'No lease stands on this house.'),
  role: (r) => t('housing.win.role', 'You are: {role}', { role: r }),
});
const P = HOUSE_PAGE_TEXT;

/** The house key the service reads: a structure's id, or `deed:<mapId>:<buildingKey>`. */
export const houseKeyOf = (house) => (house?.tenure === 'deed' ? `deed:${house.map_id >>> 0}:${house.building_key | 0}` : house?.id ?? null);
/** A list row (a structure or a deed) as the sign reads it. */
export function signHouseOf(house, nowS) {
  if (!house) return null;
  if (house.tenure === 'deed') return { ...house, id: houseKeyOf(house), kind: house.kind ?? 'townhouse', cls: house.cls ?? 'small', refreshed_s: house.refreshed_s ?? nowS };
  return house;
}
/** The acts a lease offers each side: the tenant renews once the renew point has come, either side gives notice while it runs. */
export function leaseActsOf(lease, me, nowS) {
  if (!lease || lease.state !== 'running') return [];
  const tenant = holderAccount(lease.tenant_id ?? lease.tenant ?? '') === holderAccount(me ?? '');
  return [...(tenant && nowS >= (lease.renew_s ?? Infinity) ? ['renew'] : []), 'notice'];
}

/** A reader below co-owner gets no lists from the service (its read is the sign's): the service's `role` is written back
 *  into the one list that makes the law read it the same way, so the pages' acts agree with the service. */
export function withRole(house, who, log) {
  if (!log?.role || log.friends) return house;
  if (log.role === 'friend') return { ...house, friends: [who.handle] };
  if (log.role === 'coowner') return { ...house, coowners: [holderAccount(who.holder ?? '')] };
  if (log.role === 'banned') return { ...house, bans: [who.handle] };
  if (log.role === 'tenant') return { ...house, tenants: { house: who.holder } };
  return house;
}

/**
 * THE HOUSE WINDOW: `house` a list row; `log` the `/v1/housing/log` answer for it (its lists ride only an owner's or
 * co-owner's read); `standing` the pieces now; `offers` / `leases` the service's rows for this house; `me` the reader's
 * holder; `who` the reader as the access law sees them; `page` the page open.
 */
/** @param {any} [o] */
export function houseWindowModel({ enabled = true, house = null, log = null, standing = null, offers = [], leases = [], me = '', who = null, nowS = 0, page = 'sign', place = '' } = {}) {
  const h = signHouseOf(house, nowS);
  if (!enabled || !h) return { title: '', enabled, key: null, role: 'anyone', roleWord: X.role('anyone'), pages: [], page: 'sign', sign: [], coffer: null, expand: null, access: null, lease: null, empty: enabled ? W.steadNone() : W.steadOff() };
  const key = houseKeyOf(h);
  const askWho = who ?? { holder: me, handle: '' };
  const lawHouse = withRole({ ...h, owner: h.owner ?? h.owner_id, owner_kind: h.owner_kind, level: log?.level ?? h.level, coowners: log?.coowners ?? [], friends: log?.friends ?? [], bans: log?.bans ?? [], tenants: log?.tenants ?? {} }, askWho, log);
  const may = (act) => houseMayAct(lawHouse, askWho, act).ok;
  const role = log?.role ?? houseMayAct(lawHouse, askWho, 'read_log').role ?? 'anyone';
  const deed = h.tenure === 'deed';
  const pages = HOUSE_PAGES.filter((p) => (p === 'coffer' ? !deed && h.tenure !== 'camp' : true));
  const pg = pages.includes(page) ? page : 'sign';
  const sign = houseSignOf({ ...h, level: lawHouse.level, leases: leases.filter((l) => ['running', 'notice'].includes(l.state)) }, nowS, { standing, place });
  const perDay = upkeepPerDay(h.cls);
  const coffer = deed || h.tenure === 'camp' ? null : (() => {
    const days = cofferDaysLeft(h.paid_through_s, nowS), state = freeholdStateAt(h.paid_through_s, nowS).state;
    return { perDay, days, comfort: comfortOf(h.paid_through_s, nowS), state, stateWord: X.state(state), line: P.cofferLine(perDay, days, X.comfort(comfortOf(h.paid_through_s, nowS))), may: may('pay_coffer'), options: COFFER_DAY_OPTIONS.map((d) => ({ days: d, gold: d * perDay, word: P.cofferOption(d, d * perDay) })), salvage: state === 'salvage' && may('demolish'), demolish: ['active', 'delinquent', 'grace'].includes(state) && may('demolish') };
  })();
  const ex = expandOk(h.cls, h.expansions ?? 0);
  const counts = housingCountsOf(h.cls, h.expansions ?? 0, { deed });
  const expand = { n: h.expansions ?? 0, left: counts.expansionsLeft, counts, line: P.expandLine(h.expansions ?? 0, counts.expansionsLeft), next: 'error' in ex ? P.expandFull() : P.expandNext(ex.price, ex.counts.secures, ex.counts.lockdowns), price: 'error' in ex ? 0 : ex.price, may: !('error' in ex) && may('expand') };
  const access = {
    level: lawHouse.level ?? 'private', line: P.levelLine(X.level(lawHouse.level ?? 'private')), levels: HOUSE_LEVELS.map((l) => ({ level: l, word: X.level(l), on: l === (lawHouse.level ?? 'private') })),
    lists: ['coowners', 'friends', 'bans'].map((k) => ({ kind: k, word: P.list(k), entries: lawHouse[k], may: may(k === 'coowners' ? 'set_coowners' : k === 'friends' ? 'set_friends' : 'ban'), max: k === 'coowners' ? T['housing.coownersMax'] : k === 'friends' ? T['housing.friendsMax'] : T['housing.bansMax'] })),
    may: { level: may('set_level'), log: may('read_log') }, log: (log?.log ?? []).map((r) => ({ at: r.at, act: r.act, by: r.by, what: r.what ?? null, word: P.logRow(r.act, r.by, r.what) })),
  };
  const lease = {
    may: may('sell'), offers: offers.map((o) => ({ house: o.house, room: o.room ?? 0, kind: o.kind, term: o.term_days, price: o.price, word: P.offerRow(P.leaseKind(o.kind), o.kind === 'room' ? o.room : null, o.term_days, o.price), take: holderAccount(o.lessor ?? '') !== holderAccount(me) })),
    leases: leases.map((l) => ({ id: l.id, kind: l.kind, room: l.room ?? null, state: l.state, days: Math.max(0, Math.ceil(((l.state === 'notice' ? l.ends_s : l.until_s) - nowS) / DAY_S)), word: P.leaseRow(P.leaseKind(l.kind), l.kind === 'room' ? l.room : null, P.leaseState(l.state), Math.max(0, Math.ceil(((l.state === 'notice' ? l.ends_s : l.until_s) - nowS) / DAY_S))), acts: leaseActsOf(l, me, nowS) })),
    empty: offers.length || leases.length ? '' : P.noLeases(),
  };
  return { title: sign[0]?.[1] ?? '', enabled: true, key, role, roleWord: P.role(X.role(role)), pages: pages.map((p) => ({ page: p, word: P.page(p), on: p === pg })), page: pg, sign, coffer, expand, access, lease, empty: '', acts: Object.keys(HOUSE_ACTS).filter((a) => may(a)) };
}
