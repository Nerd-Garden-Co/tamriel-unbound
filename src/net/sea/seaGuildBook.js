// @ts-check
// GUILD-SEA-B3 (GUILD-SEA-PLAN 2.3, 7 "net/sea/seaGuildBook.js"): THE GUILD TRADE BOOK's client state over its door -
// the warehouse at this port, the runs and charters the guild posted and the ones I hold, the dues, my policies, the
// books' stats - read from the service, every act judged by the law before it is asked (the GuildBook's rule: the
// service founds first, the purse pays by its answer). Off (the switch, or no guild) every answer is nothing: no rows,
// no acts, the guild tab and the yard window show no page.
//
// deps = { client (net/sea/seaBookClient.js door), on(), holder() ('<account>:<character>'), guild() -> { id, rank, grant? }
//          | null, rid(), nowS(), port() -> { key, name, seat? } | null, worth(manifest) (the port's price of it today),
//          hold() -> { good: units } aboard, say(text)? }
import { SEA_STATE, SEA_CONTRACT_TEXT } from './seaContractLaw.js';
import { seaWarehousePutOk, seaWarehouseTakeOk, seaDuesSetOk, seaPolicyOk, seaBookStats, seaGrantOf, SEA_BOOK_TEXT } from './seaGuildBookLaw.js';
import { seaRunOk, seaRunAcceptOk, seaRunDeliveredOk, seaCharterOk, RUN_KIND, CHARTER_KIND } from './seaRunLaw.js';
import { seaGoodById } from '../../systems/sea/seaGoods.js';
import { t } from '../../systems/textManager.js';

export const SEA_BOOK_ROW = Object.freeze({ take: 'sea:take', acceptRun: 'sea:acceptRun', deliverRun: 'sea:deliverRun', acceptCharter: 'sea:acceptCharter', withdraw: 'sea:withdraw' });

export function createSeaGuildBook(deps) {
  const on = () => !!deps.on?.() && !!deps.guild?.();
  /** @type {any} */ let book = null;
  let version = 0;
  const refuse = (why) => { deps.say?.(SEA_BOOK_TEXT.refusal(why)); return { ok: false, error: why }; };
  const ask = (res) => { if (res?.ok) version += 1; else deps.say?.(SEA_CONTRACT_TEXT.refusal(res?.error)); return res ?? { ok: false, error: 'offline' }; };
  const me = () => ({ character: deps.holder?.(), rid: deps.rid?.() });
  const grant = () => seaGrantOf(deps.guild?.()?.grant);
  const house = (port) => (book?.warehouse ?? []).filter((w) => w.port === port);

  /** The book read: the service's rows for my guild at this port. */
  async function refresh() {
    if (!on()) { book = null; return null; }
    const res = await deps.client.book({ ...me(), guild: deps.guild().id, port: deps.port?.()?.key ?? null });
    if (res?.ok) { book = res.data ?? res; version += 1; }
    return book;
  }
  /** PUT IN from my hold: the law first, the service's batch moves the units (hold -> house). */
  async function putIn(good, units) {
    if (!on()) return refuse('sea-off');
    const g = deps.guild(), port = deps.port?.();
    if (!port) return refuse('sea-ports');
    const row = house(port.key).find((w) => w.good === good);
    const j = seaWarehousePutOk({ rank: g.rank, good, units, held: row?.units ?? 0, ports: new Set((book?.warehouse ?? []).map((w) => w.port)).size, newPort: !house(port.key).length, on: on() });
    if ('error' in j) return refuse(j.error);
    if ((deps.hold?.()?.[good] ?? 0) < units) return refuse('sea-units');
    return ask(await deps.client.put({ ...me(), guild: g.id, port: port.key, good, units }));
  }
  /** TAKE OUT into my hold: the rank's power or my own deposit. */
  async function takeOut(good, units) {
    if (!on()) return refuse('sea-off');
    const g = deps.guild(), port = deps.port?.();
    if (!port) return refuse('sea-ports');
    const row = house(port.key).find((w) => w.good === good);
    const j = seaWarehouseTakeOk({ rank: g.rank, good, units, held: row?.units ?? 0, ownDeposit: row?.mine ?? 0, grant: grant(), on: on() });
    if ('error' in j) return refuse(j.error);
    return ask(await deps.client.take({ ...me(), guild: g.id, port: port.key, good, units }));
  }
  /** A RUN posted from this house to another port: the treasury's escrow at the service. */
  async function postRun(manifest, to, pay) {
    if (!on()) return refuse('sea-off');
    const g = deps.guild(), port = deps.port?.();
    if (!port) return refuse('sea-ports');
    const j = seaRunOk({ guildId: g.id, rank: g.rank, grant: grant(), manifest, from: port.key, to, pay, worth: deps.worth?.(manifest) ?? 0, nowS: deps.nowS(), open: (book?.runs ?? []).filter((r) => r.state === SEA_STATE.posted).length, budget: book?.budget ?? Infinity, on: on() });
    if ('error' in j) return refuse(j.error);
    return ask(await deps.client.run({ ...me(), guild: g.id, manifest: j.terms.manifest, from: j.terms.from_port, to: j.terms.to_port, pay: j.terms.pay_flat, worth: j.terms.worth }));
  }
  /** I carry a run: the collateral off my record at the service. */
  async function acceptRun(id) {
    if (!on()) return refuse('sea-off');
    const c = (book?.runs ?? []).find((r) => r.id === id);
    const g = deps.guild();
    const j = seaRunAcceptOk({ contract: c, holder: deps.holder?.(), nowS: deps.nowS(), holds: (book?.held ?? []).length, holderRank: c?.poster_id === g.id ? g.rank : null, holderGrant: grant() });
    if ('error' in j) return refuse(j.error);
    return ask(await deps.client.acceptRun({ ...me(), contract: id }));
  }
  /** The hand-over at the destination's office: what my hold carries of the manifest, judged first. */
  async function deliverRun(id, witness = null) {
    if (!on()) return refuse('sea-off');
    const c = (book?.held ?? []).find((r) => r.id === id);
    const port = deps.port?.();
    const j = seaRunDeliveredOk({ contract: c, handed: deps.hold?.() ?? {}, port: port?.key ?? null });
    if (!j.ok) return refuse(j.why);
    return ask(await deps.client.deliverRun({ ...me(), contract: id, handed: deps.hold?.() ?? {}, port: port?.key ?? null, witness }));
  }
  /** A CHARTER of a captain's hull by the day. */
  async function charter(captain, vessel, wage, days) {
    if (!on()) return refuse('sea-off');
    const g = deps.guild();
    const j = seaCharterOk({ guildId: g.id, rank: g.rank, grant: grant(), captain, vessel, wage, days, nowS: deps.nowS(), open: (book?.charters ?? []).filter((r) => r.state === SEA_STATE.posted).length, budget: book?.budget ?? Infinity, on: on() });
    if ('error' in j) return refuse(j.error);
    return ask(await deps.client.charter({ ...me(), guild: g.id, captain, vessel, wage, days }));
  }
  const acceptCharter = async (id) => (on() ? ask(await deps.client.acceptCharter({ ...me(), contract: id })) : refuse('sea-off'));
  /** THE DUES (the Guildmaster's). */
  async function setDues(pct) {
    if (!on()) return refuse('sea-off');
    const g = deps.guild();
    const j = seaDuesSetOk({ rank: g.rank, pct, on: on() });
    if ('error' in j) return refuse(j.error);
    return ask(await deps.client.dues({ ...me(), guild: g.id, pct }));
  }
  /** A CARGO POLICY on what my hold carries (the office underwrites in phase B). */
  async function insure(convoyId = null, days = undefined) {
    if (!deps.on?.()) return refuse('sea-off');
    const manifest = deps.hold?.() ?? {};
    const j = seaPolicyOk({ holder: deps.holder?.(), convoyId, worth: deps.worth?.(manifest) ?? 0, days, nowS: deps.nowS(), open: (book?.policies ?? []).filter((p) => p.state === 'open').length });
    if ('error' in j) return refuse(j.error);
    return ask(await deps.client.policy({ ...me(), convoy: convoyId, worth: j.worth, days: days ?? null, manifest }));
  }
  const claim = async (policyId, cause) => (deps.on?.() ? ask(await deps.client.claim({ ...me(), policy: policyId, cause })) : refuse('sea-off'));

  /** The rows the guild tab's page and the yard window's tab draw: null off or in no guild. */
  function rows() {
    if (!on() || !book) return null;
    const port = deps.port?.();
    const g = deps.guild();
    const name = (id) => seaGoodById(id)?.name ?? id;
    const contractRow = (c) => ({
      id: c.id, kind: c.kind, title: `${c.kind === RUN_KIND ? SEA_BOOK_TEXT.runs() : SEA_BOOK_TEXT.charters()} - ${c.kind === RUN_KIND ? `${c.terms?.units ?? 0} ${t('sea.book.units', 'units')} ${c.terms?.from_port ?? ''} > ${c.terms?.to_port ?? ''}` : t('sea.book.charterWords', '{days, plural, one {# day} other {# days}} at {wage} a day', { days: c.terms?.days ?? 0, wage: c.terms?.wage_per_day ?? 0 })}`,
      words: SEA_CONTRACT_TEXT.pay(c.terms), state: SEA_CONTRACT_TEXT.state(c.state),
      press: c.state === SEA_STATE.posted && c.holder_id !== deps.holder?.() && c.poster_id !== g.id ? (c.kind === RUN_KIND ? SEA_BOOK_ROW.acceptRun : SEA_BOOK_ROW.acceptCharter)
        : c.holder_id === deps.holder?.() && c.kind === RUN_KIND && (c.state === SEA_STATE.accepted || c.state === SEA_STATE.underway) && port?.key === c.terms?.to_port ? SEA_BOOK_ROW.deliverRun : null,
    });
    return {
      lede: SEA_BOOK_TEXT.lede(port?.name ?? ''), none: SEA_BOOK_TEXT.none(),
      warehouse: house(port?.key ?? '').map((w) => ({ good: w.good, units: w.units, mine: w.mine ?? 0, words: SEA_BOOK_TEXT.held(w.units, name(w.good)), press: w.units > 0 ? SEA_BOOK_ROW.take : null })),
      runs: (book.runs ?? []).map(contractRow), charters: (book.charters ?? []).map(contractRow), held: (book.held ?? []).map(contractRow),
      dues: SEA_BOOK_TEXT.dues(book.dues ?? 0), duesPct: book.dues ?? 0, mayDues: g.rank === 0, mayPost: g.rank === 0 || g.rank === 1 || grant().postRun === true,
      policies: (book.policies ?? []).map((p) => ({ id: p.id, words: SEA_BOOK_TEXT.policy(p), state: p.state })),
      stats: SEA_BOOK_TEXT.stats(seaBookStats(book.ledger ?? [])), ledger: (book.ledger ?? []).slice(0, 50),
      press: (row, id, extra = {}) => (row === SEA_BOOK_ROW.take ? takeOut(id, extra.units ?? 1) : row === SEA_BOOK_ROW.acceptRun ? acceptRun(id) : row === SEA_BOOK_ROW.deliverRun ? deliverRun(id, extra.witness ?? null) : row === SEA_BOOK_ROW.acceptCharter ? acceptCharter(id) : Promise.resolve({ ok: false, error: 'sea-state' })),
    };
  }
  /** The character page's Record group entry: my guild's trade at sea as the service last said it. */
  const record = () => (book ? { runs: seaBookStats(book.ledger ?? []).runs, units: seaBookStats(book.ledger ?? []).units } : null);

  return { on, refresh, putIn, takeOut, postRun, acceptRun, deliverRun, charter, acceptCharter, setDues, insure, claim, rows, record, book: () => book, version: () => version, clear() { book = null; version += 1; } };
}

/** The Record group's guild trade line (beside A's Sea record line), or null where the row carries none. */
export function profileSeaGuildLine(record) {
  const s = record?.seaGuild;
  if (!s || typeof s !== 'object') return null;
  const n = (k) => (Number.isSafeInteger(s[k]) && s[k] >= 0 ? s[k] : 0);
  if (!n('runs') && !n('units')) return null;
  return t('sea.record.guildLine', 'Guild trade: {runs, plural, one {# run} other {# runs}}, {units} units moved', { runs: n('runs'), units: n('units') });
}
export const seaGuildRecordOf = (r) => (r ? { runs: r.runs | 0, units: r.units | 0 } : null);
export { RUN_KIND, CHARTER_KIND };
