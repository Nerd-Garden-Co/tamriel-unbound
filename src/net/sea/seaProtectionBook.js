// @ts-check
// GUILD-SEA-C (GUILD-SEA-PLAN 3, 7 "the sea layer files"): THE PROTECTION BOOK's client state over its door - the
// guild's underwriting reserve, rate and standing, the policies it underwrote, its bounties, its patrols and
// protections, the captain's cut; a captain's side too (the underwriters at this port, a policy bought from one, a
// claim, a patrol or protection taken, a bounty claimed). Every act judged by the law BEFORE the service is asked (the
// GuildBook's rule); off (the switch) or in no guild the guild rows are nothing. Composes BESIDE B3's trade book.
//
// deps = { client (seaProtectClient.js door), on(), holder(), guild() -> { id, rank, grant? } | null, rid(), nowS(),
//          port() -> { key, name, region? } | null, worth(manifest), hold() -> { good: units }, gold(), wars()?, say(text)? }
import { SEA_STATE, SEA_CONTRACT_TEXT } from './seaContractLaw.js';
import { seaGrantOf } from './seaGuildBookLaw.js';
import { SEA_PROTECT_TUNABLES as T } from './seaProtectTunables.js';
import { seaReservePutOk, seaReserveTakeOk, seaUnderwriterOk, seaUnderwrittenPolicyOk, seaUnderwritersFor, seaUnderwriteStandingEmpty } from './seaUnderwriteLaw.js';
import { seaBountyOk, seaBountyClaimOk } from './seaBountyLaw.js';
import { seaPatrolOk, seaPatrolAcceptOk, PATROL_KIND } from './seaPatrolLaw.js';
import { seaProtectionOk, seaProtectionAcceptOk, seaGuildProtectionAcceptOk, seaGuildCutOk, seaProtectionLegsDone, PROTECTION_KIND } from './seaProtectionLaw.js';
import { SEA_PROTECT_TEXT } from './seaProtectText.js';

export const SEA_PROTECT_ROW = Object.freeze({ acceptPatrol: 'sea:acceptPatrol', claimPatrol: 'sea:claimPatrol', acceptProtection: 'sea:acceptProtection', doneProtection: 'sea:doneProtection', claimBounty: 'sea:claimBounty', withdrawBounty: 'sea:withdrawBounty' });

export function createSeaProtectionBook(deps) {
  const on = () => !!deps.on?.();
  const inGuild = () => on() && !!deps.guild?.();
  /** @type {any} */ let book = null;
  let version = 0;
  const refuse = (why) => { deps.say?.(SEA_PROTECT_TEXT.refusal(why)); return { ok: false, error: why }; };
  const ask = (res) => { if (res?.ok) version += 1; else deps.say?.(SEA_PROTECT_TEXT.refusal(res?.error)); return res ?? { ok: false, error: 'offline' }; };
  const me = () => ({ character: deps.holder?.(), rid: deps.rid?.() });
  const grant = () => seaGrantOf(deps.guild?.()?.grant);
  const guildRow = () => book?.guild ?? null;
  const openWorth = () => (book?.underwritten ?? []).filter((p) => p.state === 'open').reduce((n, p) => n + (p.worth | 0), 0);
  const openOf = (list, kind) => (list ?? []).filter((c) => c.kind === kind && c.state === SEA_STATE.posted).length;

  /** The book read: my guild's protection rows and, at this port, the underwriters and the writs on offer. */
  async function refresh() {
    if (!on()) { book = null; return null; }
    const res = await deps.client.list({ ...me(), guild: deps.guild?.()?.id ?? null, port: deps.port?.()?.key ?? null });
    if (res?.ok) { book = res.data ?? res; version += 1; }
    return book;
  }
  // ── the guild's underwriting
  async function reservePut(gold) {
    if (!inGuild()) return refuse(on() ? 'sea-guild' : 'sea-off');
    const g = deps.guild();
    const j = seaReservePutOk({ rank: g.rank, gold, reserve: guildRow()?.reserve ?? 0, treasury: book?.budget ?? 0 });
    if ('error' in j) return refuse(j.error);
    return ask(await deps.client.reservePut({ ...me(), guild: g.id, gold }));
  }
  async function reserveTake(gold) {
    if (!inGuild()) return refuse(on() ? 'sea-guild' : 'sea-off');
    const g = deps.guild();
    const j = seaReserveTakeOk({ rank: g.rank, gold, reserve: guildRow()?.reserve ?? 0, openWorth: openWorth() });
    if ('error' in j) return refuse(j.error);
    return ask(await deps.client.reserveTake({ ...me(), guild: g.id, gold }));
  }
  async function list(ratePct) {
    if (!inGuild()) return refuse(on() ? 'sea-guild' : 'sea-off');
    const g = deps.guild();
    const j = seaUnderwriterOk({ rank: g.rank, ratePct, reserve: guildRow()?.reserve ?? 0, openWorth: openWorth(), standing: guildRow()?.standing ?? seaUnderwriteStandingEmpty() });
    if ('error' in j) return refuse(j.error);
    return ask(await deps.client.underwrite({ ...me(), guild: g.id, rate: ratePct, listed: true }));
  }
  const unlist = async () => (inGuild() ? ask(await deps.client.underwrite({ ...me(), guild: deps.guild().id, listed: false })) : refuse(on() ? 'sea-guild' : 'sea-off'));
  async function setCut(pct) {
    if (!inGuild()) return refuse(on() ? 'sea-guild' : 'sea-off');
    if (deps.guild().rank !== 0 || !seaGuildCutOk(pct)) return refuse('sea-rank');
    return ask(await deps.client.cut({ ...me(), guild: deps.guild().id, pct }));
  }
  // ── the captain's side: a policy from a guild, a claim
  const underwriters = () => seaUnderwritersFor(book?.underwriters ?? [], deps.worth?.(deps.hold?.() ?? {}) ?? 0);
  async function insureWith(guildId, convoyId = null, days = undefined) {
    if (!on()) return refuse('sea-off');
    const manifest = deps.hold?.() ?? {};
    const u = (book?.underwriters ?? []).find((x) => x.guild_id === guildId) ?? null;
    const j = seaUnderwrittenPolicyOk({ holder: deps.holder?.(), convoyId, worth: deps.worth?.(manifest) ?? 0, days, nowS: deps.nowS(), open: (book?.policies ?? []).filter((p) => p.state === 'open').length, gold: deps.gold?.() ?? Infinity, underwriter: u });
    if ('error' in j) return refuse(j.error);
    return ask(await deps.client.policy({ ...me(), underwriter: guildId, convoy: convoyId, worth: j.worth, days: days ?? null, manifest }));
  }
  const claim = async (policyId, cause) => (on() ? ask(await deps.client.claim({ ...me(), policy: policyId, cause })) : refuse('sea-off'));
  const dispute = async (policyId) => (on() ? ask(await deps.client.dispute({ ...me(), policy: policyId })) : refuse('sea-off'));
  // ── bounties
  async function postBounty(pirate, gold) {
    if (!inGuild()) return refuse(on() ? 'sea-guild' : 'sea-off');
    const g = deps.guild();
    const j = seaBountyOk({ guildId: g.id, rank: g.rank, grant: grant(), pirate, gold, nowS: deps.nowS(), open: (book?.bounties ?? []).filter((b) => b.state === 'posted').length, budget: book?.budget ?? Infinity });
    if ('error' in j) return refuse(j.error);
    return ask(await deps.client.bountyPost({ ...me(), guild: g.id, pirate: { seed: j.pirate_seed, name: j.pirate_name, classId: j.pirate_class }, gold }));
  }
  async function claimBounty(id, receipt) {
    if (!on()) return refuse('sea-off');
    const b = (book?.bounties ?? []).concat(book?.bountiesHere ?? []).find((x) => x.id === id);
    const j = seaBountyClaimOk({ bounty: b, receipt, holder: deps.holder?.(), nowS: deps.nowS() });
    if (!j.ok) return refuse(j.why);
    return ask(await deps.client.bountyClaim({ ...me(), bounty: id, receipt }));
  }
  const withdrawBounty = async (id) => (inGuild() ? ask(await deps.client.bountyWithdraw({ ...me(), guild: deps.guild().id, bounty: id })) : refuse(on() ? 'sea-guild' : 'sea-off'));
  // ── patrols
  async function postPatrol(lane, minutes, encounters, pay = null) {
    if (!inGuild()) return refuse(on() ? 'sea-guild' : 'sea-off');
    const g = deps.guild();
    const j = seaPatrolOk({ guildId: g.id, rank: g.rank, grant: grant(), lane, minutes, encounters, pay, nowS: deps.nowS(), open: openOf(book?.contracts, PATROL_KIND), budget: book?.budget ?? Infinity });
    if ('error' in j) return refuse(j.error);
    return ask(await deps.client.patrolPost({ ...me(), guild: g.id, lane, minutes, encounters, pay: j.terms.pay_flat }));
  }
  async function acceptPatrol(id) {
    if (!on()) return refuse('sea-off');
    const c = (book?.writs ?? []).concat(book?.contracts ?? []).find((x) => x.id === id);
    const j = seaPatrolAcceptOk({ contract: c, holder: deps.holder?.(), nowS: deps.nowS(), holds: (book?.held ?? []).length });
    if ('error' in j) return refuse(j.error);
    return ask(await deps.client.patrolAccept({ ...me(), contract: id, writ: c?.writ ?? null }));
  }
  const claimPatrol = async (id) => (on() ? ask(await deps.client.patrolClaim({ ...me(), contract: id })) : refuse('sea-off'));
  // ── protections
  async function postProtection(convoyId, lane, legs, payPerLeg, { bonusPerDeed = 0, deedsMax = 0, order = null } = {}) {
    if (!on()) return refuse('sea-off');
    const g = deps.guild?.();
    const asGuild = !!g;
    const j = seaProtectionOk({ posterKind: asGuild ? 'guild' : 'character', posterId: asGuild ? g.id : deps.holder?.(), rank: g?.rank ?? null, grant: grant(), convoyId, lane, legs, payPerLeg, bonusPerDeed, deedsMax, order, manifestWorth: deps.worth?.(deps.hold?.() ?? {}) ?? 0, nowS: deps.nowS(), open: openOf(book?.contracts, PROTECTION_KIND), budget: asGuild ? (book?.budget ?? Infinity) : (deps.gold?.() ?? Infinity) });
    if ('error' in j) return refuse(j.error);
    return ask(await deps.client.protectionPost({ ...me(), guild: asGuild ? g.id : null, convoy: convoyId, lane, legs, payPerLeg: order ? null : payPerLeg, bonusPerDeed, deedsMax, order, worth: j.terms.pay_flat }));
  }
  async function acceptProtection(id, { asGuild = false, captain = null } = {}) {
    if (!on()) return refuse('sea-off');
    const c = (book?.offers ?? []).concat(book?.contracts ?? []).find((x) => x.id === id);
    const g = deps.guild?.();
    const j = asGuild && g ? seaGuildProtectionAcceptOk({ contract: c, guildId: g.id, rank: g.rank, grant: grant(), captain: captain ?? deps.holder?.(), nowS: deps.nowS(), wars: deps.wars?.() ?? [] })
      : seaProtectionAcceptOk({ contract: c, holder: deps.holder?.(), holderGuild: g?.id ?? null, nowS: deps.nowS(), holds: (book?.held ?? []).length, wars: deps.wars?.() ?? [] });
    if ('error' in j) return refuse(j.error);
    return ask(await deps.client.protectionAccept({ ...me(), contract: id, guild: asGuild && g ? g.id : null, captain: asGuild ? (captain ?? deps.holder?.()) : null }));
  }
  async function doneProtection(id, arrivals = 0, receipts = []) {
    if (!on()) return refuse('sea-off');
    const c = (book?.held ?? []).concat(book?.contracts ?? []).find((x) => x.id === id);
    if (!seaProtectionLegsDone(c, arrivals)) return refuse('sea-state');
    return ask(await deps.client.protectionDone({ ...me(), contract: id, arrivals, receipts }));
  }
  const escortBonus = async (contractId, receipts) => (on() ? ask(await deps.client.escortBonus({ ...me(), contract: contractId, receipts })) : refuse('sea-off'));

  /** The rows the yard window's Trade book tab and the guild page draw under "Protection": null off; a captain's side alone out of a guild. */
  function rows() {
    if (!on() || !book) return null;
    const g = deps.guild?.() ?? null, gr = guildRow();
    const h = deps.holder?.();
    const contractRow = (c) => ({
      id: c.id, kind: c.kind, title: c.kind === PATROL_KIND ? SEA_PROTECT_TEXT.patrol(c) : SEA_PROTECT_TEXT.protection(c), words: SEA_CONTRACT_TEXT.pay(c.terms), state: SEA_CONTRACT_TEXT.state(c.state),
      press: c.state === SEA_STATE.posted && c.holder_id !== h && c.poster_id !== g?.id ? (c.kind === PATROL_KIND ? SEA_PROTECT_ROW.acceptPatrol : SEA_PROTECT_ROW.acceptProtection)
        : c.holder_id === h && (c.state === SEA_STATE.accepted || c.state === SEA_STATE.underway) ? (c.kind === PATROL_KIND ? SEA_PROTECT_ROW.claimPatrol : SEA_PROTECT_ROW.doneProtection) : null,
    });
    const bountyRow = (b) => ({ id: b.id, title: SEA_PROTECT_TEXT.bounty(b), words: b.pirate_seed, state: b.state, press: b.state === 'posted' ? (b.guild_id === g?.id && (g.rank === 0 || g.rank === 1) ? SEA_PROTECT_ROW.withdrawBounty : SEA_PROTECT_ROW.claimBounty) : null });
    return {
      section: SEA_PROTECT_TEXT.section(), none: SEA_PROTECT_TEXT.none(),
      guild: g && gr ? { reserve: SEA_PROTECT_TEXT.reserve(gr.reserve ?? 0), listed: gr.listed ? SEA_PROTECT_TEXT.listed(gr.rate) : SEA_PROTECT_TEXT.unlisted(), standing: SEA_PROTECT_TEXT.standing(gr.standing), cut: SEA_PROTECT_TEXT.cut(gr.cut ?? T['seaProtect.guildCut.default']), mayUnderwrite: g.rank === 0 } : null,
      underwritten: (book.underwritten ?? []).map((p) => ({ id: p.id, words: SEA_PROTECT_TEXT.policy(p), state: p.state })),
      policies: (book.policies ?? []).map((p) => ({ id: p.id, words: SEA_PROTECT_TEXT.policy(p), state: p.state })),
      underwriters: underwriters(),
      bounties: (book.bounties ?? []).concat(book.bountiesHere ?? []).map(bountyRow),
      contracts: (book.contracts ?? []).concat(book.writs ?? [], book.offers ?? [], book.held ?? []).map(contractRow),
      press: (row, id, extra = {}) => (row === SEA_PROTECT_ROW.acceptPatrol ? acceptPatrol(id) : row === SEA_PROTECT_ROW.claimPatrol ? claimPatrol(id) : row === SEA_PROTECT_ROW.acceptProtection ? acceptProtection(id, extra) : row === SEA_PROTECT_ROW.doneProtection ? doneProtection(id, extra.arrivals ?? 0, extra.receipts ?? [])
        : row === SEA_PROTECT_ROW.claimBounty ? claimBounty(id, extra.receipt ?? null) : row === SEA_PROTECT_ROW.withdrawBounty ? withdrawBounty(id) : Promise.resolve({ ok: false, error: 'sea-state' })),
    };
  }
  /** The character page's Record group entry: policies honoured by my guild as underwriter (the service's standing). */
  const record = () => (inGuild() && guildRow()?.standing ? { honoured: guildRow().standing.honoured | 0, defaulted: guildRow().standing.defaulted | 0 } : null);

  return { on, refresh, reservePut, reserveTake, list, unlist, setCut, underwriters, insureWith, claim, dispute, postBounty, claimBounty, withdrawBounty, postPatrol, acceptPatrol, claimPatrol, postProtection, acceptProtection, doneProtection, escortBonus, rows, record, book: () => book, version: () => version, clear() { book = null; version += 1; } };
}
