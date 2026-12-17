// @ts-check
// The guild trade book's law: the warehouse's who-may-put-in and who-may-take-out, the sea powers a rank holds, and the dues.
// Pure: nothing here moves gold or goods, and every number is a tunable.
import { GUILD_STORES_MAX, guildMoveOk, WRIT_PAY_PCT } from '../writLaw.js';
import { GUILD_RANK_MASTER, GUILD_RANK_OFFICER, guildRankOk } from '../guild/guildLaw.js';
import { WILD_INSURE_DIVISOR, WILD_INSURE_SETTLE_S, WILD_INSURE_ASK_MAX } from '../../systems/wild/wildInsureLaw.js';
import { SEA_CONTRACT_TUNABLES, seaHolderOk } from './seaContractLaw.js';
import { seaGoodById, GOOD_CLASS } from '../../systems/sea/seaGoods.js';
import { seaCutoverText } from './seaCutover.js';
import { t } from '../../systems/textManager.js';

export const SEA_BOOK_TUNABLES = Object.freeze({
  'seaBook.warehouse.max': GUILD_STORES_MAX,          // a good at a port: the guild Stores' own ceiling
  'seaBook.warehouse.portsMax': 12,                   // the ports one guild keeps a factor's house at
  'seaBook.run.payMaxPct': WRIT_PAY_PCT,              // a run's pay at most this share of the manifest's worth (writPayMax's rule)
  'seaBook.run.unitsMax': 5000,
  'seaBook.charter.daysMax': 7,
  'seaBook.charter.wageMax': 2000,                    // a hull and her crew a day
  'seaBook.harbourDue.pct': 2,                        // of the manifest's worth, per docking
  'seaBook.harbourDue.least': 10,
  'seaBook.policy.divisor': WILD_INSURE_DIVISOR,      // the premium: a fifth of the worth (the Wild's own law)
  'seaBook.policy.settleS': WILD_INSURE_SETTLE_S,
  'seaBook.policy.max': WILD_INSURE_ASK_MAX,          // policies one character holds in force
  'seaBook.policy.daysMax': 7,
  'seaBook.ledger.shown': 50,
  'seaBook.dues.maxPct': SEA_CONTRACT_TUNABLES['seaContract.dues.maxPct'],
  'seaBook.war.declareGold': SEA_CONTRACT_TUNABLES['seaContract.war.declareGold'],
});
const T = SEA_BOOK_TUNABLES;
const int = (n) => Number.isSafeInteger(n) && n >= 0;

/** The sea powers by rank (GUILD_POWERS is relay-bundled and never edited - writLaw's precedent): 0 the Guildmaster, 1 an Officer. */
export const SEA_POWERS = Object.freeze({
  postRun: Object.freeze([GUILD_RANK_MASTER, GUILD_RANK_OFFICER]),
  charter: Object.freeze([GUILD_RANK_MASTER, GUILD_RANK_OFFICER]),
  warehouseTake: Object.freeze([GUILD_RANK_MASTER, GUILD_RANK_OFFICER]),
  dues: Object.freeze([GUILD_RANK_MASTER]),
  declareWar: Object.freeze([GUILD_RANK_MASTER]),
  underwrite: Object.freeze([GUILD_RANK_MASTER]),
});
/** The powers a Guildmaster may grant a member (never dues, war or underwriting - the Guildmaster's own). */
export const SEA_GRANTABLE = Object.freeze(['postRun', 'charter', 'warehouseTake']);
/** Whether a rank holds a sea power, or a Guildmaster's grant names it for the member (the vault-grant pattern). */
export const seaMay = (rank, power, grant = null) => (Object.hasOwn(SEA_POWERS, power) ? SEA_POWERS[power] : []).includes(rank) || (SEA_GRANTABLE.includes(power) && grant?.[power] === true);
/** A grant as the row keeps it: the grantable powers alone. */
export function seaGrantOf(raw) {
  const r = raw && typeof raw === 'object' ? /** @type {any} */ (raw) : {};
  const out = {};
  for (const p of SEA_GRANTABLE) if (r[p] === true) out[p] = true;
  return out;
}

/** What the warehouse keeps: a cask of cargo, a Stores unit, a provision - never a shop's ware family. */
export const seaWarehouseGoodOk = (id) => { const g = seaGoodById(id); return !!g && g.lawful && g.cls !== GOOD_CLASS.ware; };

/** PUT IN (any member, from their own hold): the move, or `{ error }`. `held` the house's units of the good. */
/** @param {any} [o] */
export function seaWarehousePutOk({ rank, good, units, held = 0, ports = 0, newPort = false, on = true } = {}) {
  if (!on) return { error: 'sea-off' };
  if (!guildRankOk(rank)) return { error: 'sea-guild' };
  if (!seaWarehouseGoodOk(good)) return { error: 'sea-good' };
  if (!guildMoveOk(units)) return { error: 'sea-units' };
  if (held + units > T['seaBook.warehouse.max']) return { error: 'sea-warehouse-full' };
  if (newPort && ports >= T['seaBook.warehouse.portsMax']) return { error: 'sea-warehouse-ports' };
  return { good, units, held: held + units };
}
/** TAKE OUT: an Officer or the Guildmaster any of it, a granted member too, any member back what they put in of their own. */
/** @param {any} [o] */
export function seaWarehouseTakeOk({ rank, good, units, held = 0, ownDeposit = 0, grant = null, on = true } = {}) {
  if (!on) return { error: 'sea-off' };
  if (!guildRankOk(rank)) return { error: 'sea-guild' };
  if (!seaWarehouseGoodOk(good)) return { error: 'sea-good' };
  if (!guildMoveOk(units)) return { error: 'sea-units' };
  if (units > held) return { error: 'sea-warehouse-short' };
  if (!seaMay(rank, 'warehouseTake', grant) && units > ownDeposit) return { error: 'sea-rank' };
  return { good, units, held: held - units, ownDeposit: Math.max(0, ownDeposit - Math.min(units, ownDeposit)) };
}

/** THE DUES (2.6): whole percents, 0 to the cap, the Guildmaster's alone. */
export const seaDuesOk = (pct) => int(pct) && pct <= T['seaBook.dues.maxPct'];
/** @param {any} [o] */
export function seaDuesSetOk({ rank, pct, on = true } = {}) {
  if (!on) return { error: 'sea-off' };
  if (!seaMay(rank, 'dues')) return { error: 'sea-rank' };
  if (!seaDuesOk(pct)) return { error: 'sea-dues' };
  return { pct };
}

/** THE HARBOUR DUE a convoy pays per docking: a share of the manifest's worth, a least; half the port's seat, half the crown's burn. */
export function seaHarbourDue(manifestWorth, { seat = null } = {}) {
  const due = Math.max(T['seaBook.harbourDue.least'], Math.floor((Math.max(0, manifestWorth) * T['seaBook.harbourDue.pct']) / 100));
  const half = Math.floor(due / 2);
  return { due, rows: seat ? [{ to_kind: 'place', to_id: seat, amount: half, kind: 'tithe' }, { to_kind: 'burn', to_id: null, amount: due - half, kind: 'tax' }] : [{ to_kind: 'burn', to_id: null, amount: due, kind: 'tax' }] };
}

/** THE CARGO POLICY (2.7): the premium a fifth of the worth, in force after the settle, a bounded term. */
export const seaPremiumOf = (worth) => Math.max(1, Math.ceil(Math.max(0, worth) / T['seaBook.policy.divisor']));
/** @param {any} [o] */
export function seaPolicyOk({ holder, convoyId = null, worth, days = T['seaBook.policy.daysMax'], nowS, open = 0, gold = Infinity, on = true } = {}) {
  if (!on) return { error: 'sea-off' };
  if (!seaHolderOk(holder)) return { error: 'sea-holder' };
  if (!int(worth) || worth < 1) return { error: 'sea-worth' };
  if (open >= T['seaBook.policy.max']) return { error: 'sea-policies-max' };
  const term = int(days) && days >= 1 ? Math.min(days, T['seaBook.policy.daysMax']) : T['seaBook.policy.daysMax'];
  const premium = seaPremiumOf(worth);
  if (gold < premium) return { error: 'sea-short' };
  return { holder, convoy_id: convoyId, worth, premium, written_at: nowS, in_force_at: nowS + T['seaBook.policy.settleS'], expires: nowS + term * 86_400, state: 'open' };
}
export const seaPolicyInForce = (p, atS) => !!p && p.state === 'open' && Number.isFinite(atS) && atS >= p.in_force_at && atS <= p.expires;
/** THE CLAIM: a loss to the sea or to AI pirates pays the worth; a player-caused loss pays nothing (war policies are phase D's). */
/** @param {any} policy @param {any} [o] */
export function seaPolicyClaim(policy, { cause, atS, lostWorth = policy?.worth ?? 0 } = {}) {
  if (!seaPolicyInForce(policy, atS)) return { ok: false, why: 'sea-policy-lapsed', paid: 0 };
  if (cause !== 'sea' && cause !== 'ai_pirates') return { ok: false, why: 'sea-policy-cause', paid: 0 };
  const paid = Math.max(0, Math.min(policy.worth, Math.floor(lostWorth)));
  return { ok: true, paid, rows: paid > 0 ? [{ to_kind: 'character', to_id: policy.holder, amount: paid, kind: 'pay' }] : [] };
}

/** THE BOOKS (2.3): the guild's trade stats off its ledger lines (`{ kind, amount, to_kind, to_id, lane?, units? }`). */
export function seaBookStats(lines = []) {
  const s = { runs: 0, units: 0, earned: 0, paid: 0, lanes: /** @type {Record<string, number>} */ ({}) };
  for (const l of lines) {
    if (!l || typeof l !== 'object') continue;
    const amount = int(l.amount) ? l.amount : 0;
    if (l.kind === 'run') { s.runs += 1; s.units += int(l.units) ? l.units : 0; if (typeof l.lane === 'string' && l.lane) s.lanes[l.lane] = (s.lanes[l.lane] ?? 0) + 1; }
    if (l.to_kind === 'guild') s.earned += amount;
    if (l.from_kind === 'guild') s.paid += amount;
  }
  const best = Object.entries(s.lanes).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return { runs: s.runs, units: s.units, earned: s.earned, paid: s.paid, bestLane: best ? best[0] : null };
}

export const SEA_BOOK_TEXT = Object.freeze({
  tab: () => t('sea.book.tab', 'Trade book'),
  title: () => t('sea.book.title', 'The factor\'s house'),
  lede: (port) => t('sea.book.lede', '{port}: your guild\'s warehouse, its runs and charters, its dues.', { port }),
  warehouse: () => t('sea.book.warehouse', 'Warehouse'),
  runs: () => t('sea.book.runs', 'Cargo runs'),
  charters: () => t('sea.book.charters', 'Charters'),
  dues: (pct) => t('sea.book.dues', 'Dues: {pct}% of a member\'s contract pay', { pct }),
  stats: (s) => t('sea.book.stats', '{runs, plural, one {# run} other {# runs}}, {units} units moved, {earned} gold earned', { runs: s.runs, units: s.units, earned: s.earned }),
  policy: (p) => t('sea.book.policy', 'Cargo policy: {worth} gold insured for {premium}', { worth: p.worth, premium: p.premium }),
  none: () => t('sea.book.none', 'The house stands empty.'),
  noGuild: () => t('sea.book.noGuild', 'You are in no guild.'),
  held: (n, good) => t('sea.book.held', '{n} {good}', { n, good }),
  refusal: (why) => ({
    'sea-cutover': seaCutoverText(),
    'sea-off': t('sea.refuse.off', 'The sea trade is not open.'), 'sea-guild': t('sea.refuse.guild', 'You are in no guild.'), 'sea-good': t('sea.refuse.good', 'The house keeps no such goods.'),
    'sea-units': t('sea.refuse.units', 'Not that many.'), 'sea-warehouse-full': t('sea.refuse.warehouseFull', 'The house holds as much of that as it may.'), 'sea-warehouse-ports': t('sea.refuse.warehousePorts', 'Your guild keeps houses at as many ports as it may.'),
    'sea-warehouse-short': t('sea.refuse.warehouseShort', 'The house does not hold that much.'), 'sea-rank': t('sea.refuse.rank', 'Your rank may not.'), 'sea-dues': t('sea.refuse.dues', 'Dues are a whole share up to the cap.'),
    'sea-worth': t('sea.refuse.worth', 'Nothing of worth to insure.'), 'sea-policies-max': t('sea.refuse.policiesMax', 'You hold as many policies as the office writes.'), 'sea-policy-lapsed': t('sea.refuse.policyLapsed', 'The policy was not in force.'),
    'sea-policy-cause': t('sea.refuse.policyCause', 'The office pays for the sea and for pirates, not for that.'), 'sea-run-pay': t('sea.refuse.runPay', 'The pay is outside the articles for that cargo.'), 'sea-manifest': t('sea.refuse.manifest', 'The manifest names nothing the house keeps.'),
    'sea-own-guild': t('sea.refuse.ownGuild', 'A rank that posts may not carry its own guild\'s run.'), 'sea-ports': t('sea.refuse.ports', 'A run sails from one port to another.'), 'sea-vessel': t('sea.refuse.vessel', 'No such hull is yours to charter.'),
    'sea-charter': t('sea.refuse.charter', 'The charter is outside the articles.'), 'sea-budget': t('sea.refuse.budget', 'The week\'s budget is spent.'),
  })[why] ?? t('sea.refuse.other', 'The harbormaster will not have it.'),
});
