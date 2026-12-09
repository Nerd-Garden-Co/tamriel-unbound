// @ts-check
// A tavern lets its beds one tenant each, the very beds the night's room is drawn from (the rest markers), so a leased
// bed is one nobody else sleeps in and a busy town's taverns fill while the next town's have room. The census of every
// tavern's beds is vendor/housing/tavern-beds.json. What keeps it a place and not a squat: the last beds of every tavern
// stay for the night's travellers (a one-bed tavern lets none), an account holds one bed a town whatever its characters,
// a bed nobody sleeps in goes back to the town, and a lease made in one layout of its town names no bed in another.
// Pure, and light enough for the account service to carry: the counter's haggle on a week is tavern.js's.
import { HOUSING_TUNABLES as T, DAY_S } from './housingTunables.js';
import { leaseCountsOf } from './countsLaw.js';
import { holderAccount } from '../../net/sea/seaContractLaw.js';
import { layoutsMatch, CLASSIC_LAYOUT } from '../layoutPins.js';
import { bumpedPrice, PRICE_BUMP_KEY } from '../onlinePrices.js';
import { rulesetRows } from '../rulesetRows.js';   // a week is bought online: the ruleset's price row by default
import CENSUS from '../../../vendor/housing/tavern-beds.json' with { type: 'json' };

export const INN_BEDS_KEY = 'housing.inn.beds';
const HELD = Object.freeze(['running', 'notice']);
const int = (n) => Number.isSafeInteger(n) && n >= 0;
const held = (l) => !!l && HELD.includes(l.state);

/** The staff close the board on the ruleset; a lease already running stands. */
export const innBedsOn = (row = T[INN_BEDS_KEY]) => row === 1;

const blockKey = (block) => {
  const b = String(block ?? '').toUpperCase();
  return b.endsWith('.RMB') ? b : `${b}.RMB`;
};
const TAVERNS = new Map(CENSUS.taverns.map((t) => [`${t.block}#${t.sub}`, t]));
/** A tavern interior as the census has it, `{ block, sub, beds, markers }` (a bed is its marker's index), or null. */
export const tavernBedsOf = (block, sub) => TAVERNS.get(`${blockKey(block)}#${sub}`) ?? null;

export const INN_BED_HOUSE_RE = /^inn:(\d{1,10})\.(\d{1,10})$/;
export const innBedHouseOf = (mapId, buildingKey) => `inn:${Number(mapId) >>> 0}.${Number(buildingKey) >>> 0}`;
export const isInnBedHouse = (house) => typeof house === 'string' && INN_BED_HOUSE_RE.test(house);
/** @param {unknown} house */
export function innBedPlaceOf(house) {
  const m = typeof house === 'string' ? INN_BED_HOUSE_RE.exec(house) : null;
  return m ? { mapId: Number(m[1]) >>> 0, buildingKey: Number(m[2]) >>> 0 } : null;
}

/** The beds a tavern may let: the kept-free ones are its last, so the night's roll always has a bed left. */
export const leasableBedsOf = (beds) => (int(beds) ? Math.max(0, beds - T['housing.inn.keep_free']) : 0);
export const innBedLeasable = (bed, beds) => int(bed) && bed < leasableBedsOf(beds);
/** The beds of a house held by a lease (running or on notice), lowest first. */
export const innLetBedsOf = (leases, house) => [...new Set((leases ?? []).filter((l) => held(l) && l.house === house && int(l.room)).map((l) => l.room))].sort((a, b) => a - b);

/** A week at a bed is the week row: its cost before a counter haggles it (tavern.js innBedWeekPrice haggles it). */
export const innBedWeekCost = () => T['housing.inn.week_price'];
/** The week unhaggled at the price row: what a door that knows no tavern and no buyer asks. */
export const innBedWeekListPrice = (tunables = rulesetRows()) => bumpedPrice(innBedWeekCost(), tunables, PRICE_BUMP_KEY);

/** A tavern's beds to let, one offer row a bed as the service seeds them; none while the board is closed. */
/** @param {any} [a] */
export function innBedOffers({ mapId, buildingKey, beds, quality = 0, on = innBedsOn() } = {}) {
  if (!on) return [];
  const house = innBedHouseOf(mapId, buildingKey);
  const counts = leaseCountsOf('inn');
  return Array.from({ length: leasableBedsOf(beds) }, (_, bed) => ({ house, room: bed, kind: 'inn', term_days: T['housing.lease.termMinDays'], lessor: null, beds, quality, counts }));
}

/** The board one character reads at the tavern: every bed it lets, whether it is let and whether it is theirs, how many
 *  are free. Nobody's name: a let bed is only let. */
/** @param {any} [a] */
export function innBedBoardOf({ mapId, buildingKey, beds, quality = 0, on = innBedsOn() } = {}, leases = [], me = null) {
  const house = innBedHouseOf(mapId, buildingKey);
  const rows = innBedOffers({ mapId, buildingKey, beds, quality, on }).map((o) => {
    const l = (leases ?? []).find((x) => held(x) && x.house === house && x.room === o.room) ?? null;
    return { ...o, let: !!l, mine: l && me && l.tenant === me ? l : null };
  });
  const free = rows.filter((r) => !r.let).length;
  return { house, beds: rows, free, full: rows.length > 0 && free === 0 };
}

/** The beds an account holds in a town (running or on notice), over all its characters. */
export function innTownBedsOf(leases, mapId, tenant) {
  const acct = typeof tenant === 'string' && tenant.includes(':') ? holderAccount(tenant) : '';
  if (!acct) return 0;
  const town = Number(mapId) >>> 0;
  return (leases ?? []).filter((l) => held(l) && innBedPlaceOf(l.house)?.mapId === town && typeof l.tenant === 'string' && holderAccount(l.tenant) === acct).length;
}

/** A bed's take judged on top of the lease law: the board open, a bed the tavern lets, nobody holding it, the account's
 *  one bed in this town not yet taken. `leases` the tavern's rows and the account's. */
/** @param {any} [a] */
export function innBedTakeOk({ offer, tenant, leases = [], on = innBedsOn() } = {}) {
  if (!on) return { error: 'inn-off' };
  const place = innBedPlaceOf(offer?.house);
  if (!place || !innBedLeasable(offer.room, offer.beds)) return { error: 'inn-bed' };
  if (innLetBedsOf(leases, offer.house).includes(offer.room)) return { error: 'inn-bed-let' };
  if (innTownBedsOf(leases, place.mapId, tenant) >= T['housing.inn.per_account_town']) return { error: 'inn-town' };
  return { ok: true };
}

/** A party's beds side by side: the `n` free beds a tavern lets that lie closest together - the group round each free
 *  bed with the smallest span, the lowest bed first on a tie - or null when fewer are free. Each member takes their own. */
/** @param {any} [a] */
export function innPartyBedsOf({ beds, markers = null } = {}, letBeds = [], n = 0) {
  if (!int(n) || n < 1) return null;
  const free = [];
  for (let b = 0; b < leasableBedsOf(beds); b++) if (!letBeds.includes(b)) free.push(b);
  if (free.length < n) return null;
  const at = (b) => (Array.isArray(markers?.[b]) ? markers[b] : [b, 0, 0]);
  const d = (a, b) => Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1], at(a)[2] - at(b)[2]);
  let best = null;
  for (const seed of free) {
    const group = [...free].sort((a, b) => d(seed, a) - d(seed, b) || a - b).slice(0, n);
    const span = Math.max(0, ...group.flatMap((a) => group.map((b) => d(a, b))));
    if (!best || span < best.span) best = { span, group };
  }
  return best ? [...best.group].sort((a, b) => a - b) : null;
}

/** Whether a tenant's piece stands near enough their bed to be theirs (metres, the bed's spot and the piece's). */
export const innBedReachOk = (bedM, pieceM) => Array.isArray(bedM) && Array.isArray(pieceM) && Math.hypot(bedM[0] - pieceM[0], bedM[1] - pieceM[1], bedM[2] - pieceM[2]) <= T['housing.inn.bed_r_m'];

/** A rest at the bed, the one thing that keeps it: the tenant at their own bed while the lease holds. */
/** @param {any} [a] */
export function innBedSleptOk({ lease, tenant, house, bed, nowS } = {}) {
  if (!held(lease) || !isInnBedHouse(lease.house)) return { error: 'lease-state' };
  if (lease.tenant !== tenant) return { error: 'lease-party' };
  if (lease.house !== house || lease.room !== bed) return { error: 'inn-bed' };
  if (!int(nowS)) return { error: 'lease-clock' };
  return { ok: true, slept_s: Math.max(lease.slept_s ?? 0, nowS) };
}

/** How long a bed has gone unslept: a week writes the letter once, two weeks end it (`'warn' | 'lapse' | null`). */
export function innIdleOf(lease, nowS) {
  if (!held(lease) || !isInnBedHouse(lease.house) || !int(nowS)) return null;
  const since = lease.slept_s ?? lease.started_s ?? nowS;
  if (nowS - since >= T['housing.inn.idle_days'] * DAY_S) return 'lapse';
  if (nowS - since >= T['housing.inn.warn_days'] * DAY_S && !((lease.warned_s ?? -1) >= since)) return 'warn';
  return null;
}

/** The layout a lease is stamped with: the town's now, or the classic one. */
export const innLayoutStampOf = (layout) => (typeof layout === 'string' && layout ? layout : CLASSIC_LAYOUT);
/** Whether a lease's bed is still the bed it names: a town laid out anew since names another bed, or none. */
export const innLayoutStands = (lease, layoutNow) => layoutsMatch(innLayoutStampOf(lease?.layout), innLayoutStampOf(layoutNow));
