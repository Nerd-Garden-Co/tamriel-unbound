// @ts-check
// GUILD-SEA-A (GUILD-SEA-PLAN 1.4-1.6, 11.2): THE SEA CONVOY HOST SEAM - one client's both ends of the sea contracts
// over the world host's bag, composed BESIDE the land travel group host (scenes/world/travelGroup.js), never over it:
// it reads a second time the calls world.js makes to the land host (announce, arrived, a peer's `tg` heard) and says
// its own word `sv` beside `tg`. The world.js one-liners that bind it are listed in GUILD-SEA-A-report.md. Off (the
// switch, or ashore with no convoy) every answer is the land's: no rows, no word, the roster's hands untouched.
//
// deps = { selfId(), holder() ('<account>:<character>'), name(id), now() (ms), shared() (the relay's clock), say(text),
//          dirty() (my word moved), on() (the sea trade switch AND at the helm or a quay), client (net/sea/seaClient.js
//          door), convoy() (my roster when I am its master, else null), near() -> [{ id, distance }], aboard() -> [peer
//          ids seated on my ship], skills() (my skills map), port() -> { key, name, px: { x, y } } | null, peers() ->
//          the session's peer records, rid() (a fresh request id), id() (a fresh offer id) }
import { SEA_STATE, SEA_CONTRACT_TEXT, SEA_CONTRACT_TUNABLES, seaPostOk, seaAcceptOk, seaWitnessOk, seaVerdictOf, seaDisputeOk, seaRepEmpty } from '../../net/sea/seaContractLaw.js';
import { seaPostRow, seaPostOffers, seaPlayerTier, seaHandsOf } from '../../net/sea/seaPosts.js';
import { validSeaVoyageWord, seaVoyageWordOf, seaVoyageWordKey } from '../../net/sea/seaVoyageFrames.js';
import { validTravelGroupWord } from '../../net/travelGroupFrames.js';
import { TRAVEL_GROUP_TUNABLES } from '../../net/travelGroup.js';
import { RIDE_ASK_REACH } from '../../systems/wagon/wagonSeats.js';
import { t } from '../../systems/textManager.js';

export const SEA_ACT = Object.freeze({ post: 'sea.post', sign: 'sea.sign' });
export const SEA_OFFICE_ROW = Object.freeze({ withdraw: 'sea:withdraw', abandon: 'sea:abandon', dispute: 'sea:dispute' });
export const SEA_HOST_TEXT = Object.freeze({
  offer: () => t('sea.menu.offer', 'Offer a post'),
  sign: (who) => t('sea.menu.sign', 'Sign on with {who}', { who }),
  notMaster: () => t('sea.menu.notMaster', 'You master no convoy here.'),
  notNear: () => t('sea.menu.notNear', 'They are not aboard or at the quay.'),
  noOffer: () => t('sea.menu.noOffer', 'They offer you no post.'),
  offered: (who, post) => t('sea.said.offered', 'You offer {who} the post of {post}.', { who, post }),
  heard: (who, post) => t('sea.said.heard', '{who} offers you the post of {post}.', { who, post }),
  signed: (who, post) => t('sea.said.signed', '{who} signs on as {post}.', { who, post }),
  underway: () => t('sea.said.underway', 'The convoy is under way: the articles stand.'),
  done: (post) => t('sea.said.done', 'Arrival witnessed: the {post}\'s pay is settled.', { post }),
  abandoned: (who) => t('sea.said.abandoned', '{who} abandoned the voyage.', { who }),
  disputed: () => t('sea.said.disputed', 'The contract goes to a moderator.'),
  lede: (port) => t('sea.office.lede', '{port}\'s crew office: the posts offered, the articles you hold.', { port }),
  none: () => t('sea.office.none', 'No post is offered at this quay today.'),
});
const T = SEA_CONTRACT_TUNABLES;

export function createSeaConvoyHost(deps) {
  const me = () => deps.selfId?.() ?? null;
  const name = (id) => deps.name?.(id) || 'Someone';
  const on = () => !!deps.on?.();
  /** @type {Map<string, any>} */ const contracts = new Map();   // id -> the row as I know it (mine posted, or held)
  /** @type {Map<string, { id: string, post: string, terms: any, at: number }>} */ const offers = new Map();   // peer -> my standing offer
  /** @type {Map<string, { id: string, post: string, at: number }>} */ const heardOffers = new Map();   // master -> the offer to me
  /** @type {Map<string, number>} */ const signed = new Map();   // contracts I signed and my rank at them, said until the master's word carries them
  /** @type {Map<string, Map<string, { at: number }>>} */ const arrivals = new Map();   // plan id -> peer -> arr heard
  /** @type {Map<string, number>} */ const lastSeen = new Map();
  /** @type {{ id: number, at: number } | null} */ let go = null;
  let rep = seaRepEmpty();
  let lastKey = seaVoyageWordKey(null);
  const changed = () => { const k = seaVoyageWordKey(word()); if (k !== lastKey) { lastKey = k; deps.dirty?.(); } };
  const roster = () => (on() ? deps.convoy?.() ?? null : null);
  const held = () => [...contracts.values()].filter((c) => (c.state === SEA_STATE.accepted || c.state === SEA_STATE.underway) && c.holder_peer);
  const inReach = (peer) => (deps.aboard?.() ?? []).includes(peer) || (deps.near?.() ?? []).some((p) => p.id === peer && p.distance <= RIDE_ASK_REACH);

  // ── THE PEER MENU: "Offer a post" on my convoy's hands-to-be, "Sign on with <name>" on a master offering me one
  function actionsFor(peer) {
    if (!on()) return {};
    const r = roster();
    const offer = heardOffers.get(peer);
    return {
      canOfferPost: !!r && inReach(peer), whyNotOfferPost: !r ? SEA_HOST_TEXT.notMaster() : !inReach(peer) ? SEA_HOST_TEXT.notNear() : null,
      canSignOn: !!offer, whyNotSignOn: offer ? null : SEA_HOST_TEXT.noOffer(), signOnName: offer ? name(peer) : null,
    };
  }
  /** The chooser's rows for `peer`: the posts and their pay forms (the rank is theirs to stand - their sign-on says it). */
  const offersFor = (peer) => (roster() && inReach(peer) ? seaPostOffers({}, { aboard: true, atHelm: true }) : []);
  /** A press on a menu act of mine: false when it is not one. */
  function act(a) {
    if (!a || typeof a.k !== 'string' || !a.k.startsWith('sea.')) return false;
    if (a.k === SEA_ACT.sign) { signOn(a.peer); return true; }
    if (a.k === SEA_ACT.post && a.post) { offerPost(a.peer, a.post, a.terms ?? null); return true; }
    return true;
  }
  /** I offer `peer` the post: the law judges it, the service keeps it, my word carries it until they sign or it lapses. */
  async function offerPost(peer, post, terms) {
    const r = roster();
    const row = seaPostRow(post);
    if (!r || !row || !inReach(peer)) return { ok: false, error: 'sea-convoy' };
    const judged = seaPostOk({ kind: row.kind, posterKind: r.owner_kind, posterId: r.owner_kind === 'guild' ? r.owner_id : deps.holder?.(), terms: { ...(terms ?? {}), post: row.kind === 'crew_post' ? post : undefined }, now: Math.round(deps.shared?.() ?? deps.now()), open: offers.size + held().length, convoyId: r.id, manifestWorth: r.manifest_worth ?? 0 });
    if ('error' in judged) { deps.say?.(SEA_CONTRACT_TEXT.refusal(judged.error)); return { ok: false, error: judged.error }; }
    const res = await deps.client.post({ character: deps.holder?.(), rid: deps.rid?.(), ...judged, offered_to: peer, post });
    if (!res?.ok) { deps.say?.(SEA_CONTRACT_TEXT.refusal(res?.error)); return res ?? { ok: false, error: 'offline' }; }
    const row2 = { ...judged, ...(res.data?.contract ?? {}), id: res.data?.contract?.id ?? res.data?.id, post, holder_peer: null };
    contracts.set(row2.id, row2);
    offers.set(peer, { id: row2.id, post, terms: judged.terms, at: deps.now() });
    deps.say?.(SEA_HOST_TEXT.offered(name(peer), row.label));
    changed();
    return { ok: true, id: row2.id };
  }
  /** I sign on with `master`: my rank from my own skills rides the accept; the service keeps it; my word says it. */
  async function signOn(master) {
    const offer = heardOffers.get(master);
    if (!offer) return { ok: false, error: 'sea-state' };
    const rank = seaPlayerTier(offer.post, deps.skills?.() ?? {});
    const holder = deps.holder?.();
    const judged = seaAcceptOk({ contract: { state: SEA_STATE.posted, accept_by: offer.at + T['seaContract.accept.s'] * 1000, poster_kind: 'guild', poster_id: master }, holder, now: deps.now(), holds: held().length, master: null });
    if ('error' in judged) { deps.say?.(SEA_CONTRACT_TEXT.refusal(judged.error)); return judged; }
    const res = await deps.client.accept({ character: holder, rid: deps.rid?.(), contract: offer.id, tier: rank.tier, skill: rank.skill });
    if (!res?.ok) { deps.say?.(SEA_CONTRACT_TEXT.refusal(res?.error)); return res ?? { ok: false, error: 'offline' }; }
    contracts.set(offer.id, { ...(res.data?.contract ?? {}), id: offer.id, post: offer.post, state: SEA_STATE.accepted, holder_peer: me(), master_peer: master, holder_id: holder, holder_tier: rank.tier });
    heardOffers.delete(master);
    signed.set(offer.id, rank.tier);
    changed();
    return { ok: true, id: offer.id };
  }
  const nowS = () => Math.round(deps.shared?.() ?? deps.now()) / 1000;
  const closeLocal = (id, state) => { const c = contracts.get(id); if (c) { c.state = state; c.closed_at = nowS(); for (const [p, o] of [...offers]) if (o.id === id) offers.delete(p); signed.delete(id); changed(); } };
  async function withdraw(id) { const c = contracts.get(id); if (!c) return { ok: false }; const res = await deps.client.withdraw({ character: deps.holder?.(), rid: deps.rid?.(), contract: id }); if (res?.ok) closeLocal(id, SEA_STATE.withdrawn); return res; }
  async function abandon(id, why = 'left') { const c = contracts.get(id); if (!c) return { ok: false }; const res = await deps.client.abandon({ character: deps.holder?.(), rid: deps.rid?.(), contract: id, why }); if (res?.ok) { closeLocal(id, SEA_STATE.abandoned); deps.say?.(SEA_HOST_TEXT.abandoned(name(c.holder_peer ?? me()))); } return res; }
  async function dispute(id) { const c = contracts.get(id); if (!c || !seaDisputeOk(c, nowS())) return { ok: false, error: 'sea-state' }; const res = await deps.client.dispute({ character: deps.holder?.(), rid: deps.rid?.(), contract: id }); if (res?.ok) { c.state = SEA_STATE.disputed; deps.say?.(SEA_HOST_TEXT.disputed()); changed(); } return res; }

  // ── THE WORDS IN: a peer's `sv` and, read a second time, their land `tg`
  function hear(from, raw) {
    lastSeen.set(from, deps.now());
    const w = raw == null ? null : validSeaVoyageWord(raw);
    const my = me();
    const mine = w?.of?.find((e) => e[1] === my) ?? null;
    if (mine) { if (heardOffers.get(from)?.id !== mine[0]) { heardOffers.set(from, { id: mine[0], post: mine[2], at: deps.now() }); deps.say?.(SEA_HOST_TEXT.heard(name(from), seaPostRow(mine[2])?.label ?? mine[2])); } }
    else if (heardOffers.has(from)) heardOffers.delete(from);
    if (w?.ct?.some((e) => signed.has(e[0]) && e[1] === my)) { for (const e of w.ct) if (e[1] === my) signed.delete(e[0]); changed(); }
    if (w?.sg) for (const [id, tier] of w.sg) { const o = [...offers.entries()].find(([p, x]) => p === from && x.id === id); const c = contracts.get(id); if (o && c && c.state === SEA_STATE.posted) { c.state = SEA_STATE.accepted; c.holder_peer = from; c.holder_tier = tier; offers.delete(from); deps.say?.(SEA_HOST_TEXT.signed(name(from), seaPostRow(c.post)?.label ?? c.post)); changed(); } }
  }
  function hearTg(from, raw) {
    if (!on()) return;
    const w = raw == null ? null : validTravelGroupWord(raw);
    if (!w) return;
    if (w.go) for (const c of contracts.values()) if (c.master_peer === from && c.state === SEA_STATE.accepted) { c.state = SEA_STATE.underway; deps.say?.(SEA_HOST_TEXT.underway()); changed(); }
    if (w.arr) { const plan = String(w.arr.id); if (!arrivals.has(plan)) arrivals.set(plan, new Map()); arrivals.get(plan).set(from, { at: Math.round(deps.shared?.() ?? deps.now()) / 1000 }); judge(); }
    if (w.lv === me()) for (const c of contracts.values()) if (c.holder_peer === from && c.state === SEA_STATE.underway) abandon(c.id, 'left');
  }
  // ── MY OWN JOURNEY AS MASTER, read a second time after the land host's
  function announce(kind, id) { if (!roster() || kind !== 'wagon') return; go = { id, at: Math.round(deps.shared?.() ?? deps.now()) }; for (const c of contracts.values()) if (!c.master_peer && c.state === SEA_STATE.accepted) c.state = SEA_STATE.underway; deps.client.go?.({ character: deps.holder?.(), rid: deps.rid?.(), convoy: roster()?.id, plan: id }); changed(); }
  function arrived() { if (!go) return; const plan = String(go.id); if (!arrivals.has(plan)) arrivals.set(plan, new Map()); arrivals.get(plan).set(me(), { at: Math.round(deps.shared?.() ?? deps.now()) / 1000 }); judge(); }
  /** The witness (1.3): the master's `arr` with enough members' for one plan -> the service's done claim, once a contract. */
  function judge() {
    if (!go) return;
    const heard = arrivals.get(String(go.id));
    if (!heard) return;
    const port = deps.port?.();
    const positions = Object.fromEntries([...heard.keys()].map((id) => [id, port?.px ?? { x: -1, y: -1 }]));
    for (const c of contracts.values()) {
      if (c.state !== SEA_STATE.underway || !c.holder_peer || c.master_peer) continue;
      const w = seaWitnessOk({ arr: [...heard].map(([id, a]) => ({ id, at: a.at })), master: me(), holder: c.holder_peer, portPx: port?.px ?? { x: -1, y: -1 }, positions, at: heard.get(me())?.at ?? 0 });
      if (!w.ok) continue;
      c.state = SEA_STATE.done;
      c.closed_at = nowS();
      deps.client.done({ character: deps.holder?.(), rid: deps.rid?.(), contract: c.id, witness: { arr: w.members, port: port?.key ?? null, plan: go.id } }).then((r) => { if (r?.ok) deps.say?.(SEA_HOST_TEXT.done(seaPostRow(c.post)?.label ?? c.post)); });
      changed();
    }
  }

  // ── EACH FRAME
  function frame() {
    const now = deps.now();
    for (const [p, o] of [...offers]) if (now - o.at > TRAVEL_GROUP_TUNABLES['travelGroup.invite.ttlMs']) { offers.delete(p); changed(); }
    for (const [m, o] of [...heardOffers]) if (now - o.at > TRAVEL_GROUP_TUNABLES['travelGroup.invite.ttlMs']) heardOffers.delete(m);
    const here = new Set((deps.peers?.() ?? []).map((p) => p?.id).filter(Boolean));
    for (const id of here) lastSeen.set(id, now);
    for (const c of contracts.values()) {
      if (c.state !== SEA_STATE.underway || !c.holder_peer || c.master_peer) continue;
      const gone = now - (lastSeen.get(c.holder_peer) ?? now);
      const v = seaVerdictOf({ holderGoneMs: gone - TRAVEL_GROUP_TUNABLES['travelGroup.plan.holdMs'], now: now / 1000, completeBy: c.complete_by });
      if (v === 'abandon') abandon(c.id, 'gone');
    }
    changed();
  }
  /** My `sv`, for my foes frame - null off or with nothing standing (the field is then omitted). */
  function word() {
    if (!on()) return null;
    const r = roster();
    return seaVoyageWordOf({
      convoy: r?.id ?? null,
      offers: [...offers.entries()].map(([peer, o]) => [o.id, peer, o.post]),
      contracts: held().filter((c) => !c.master_peer).map((c) => [c.id, c.holder_peer]),
      posts: held().filter((c) => !c.master_peer && seaPostRow(c.post)?.kind === 'crew_post').map((c) => [c.holder_peer, c.post]),
      signed: [...signed.entries()],
    });
  }
  /** The hands NAVAL-B reads for my ship: the roster with the signed players stood in (the identity when none holds). */
  const hands = (list) => seaHandsOf(list, held().filter((c) => !c.master_peer && seaPostRow(c.post)?.kind === 'crew_post').map((c) => ({ post: c.post, holder: c.holder_id ?? c.holder_peer, name: name(c.holder_peer), tier: c.holder_tier ?? 0 })), { on: on() });
  /** The harbour office's "Crew & Charters" tab: the posts I offer and hold, with their presses. Null off or ashore. */
  function officeModel() {
    const port = deps.port?.();
    if (!on() || !port) return null;
    const rows = [...contracts.values()].filter((c) => c.state !== SEA_STATE.withdrawn && c.state !== SEA_STATE.expired).map((c) => ({
      id: c.id, title: `${SEA_CONTRACT_TEXT.kind(seaPostRow(c.post)?.kind ?? c.kind)} - ${seaPostRow(c.post)?.label ?? c.post}`, words: `${name(c.holder_peer ?? c.master_peer ?? me())} - ${SEA_CONTRACT_TEXT.pay(c.terms)}`, state: SEA_CONTRACT_TEXT.state(c.state),
      press: c.state === SEA_STATE.posted && !c.master_peer ? SEA_OFFICE_ROW.withdraw : c.state === SEA_STATE.underway || c.state === SEA_STATE.accepted ? SEA_OFFICE_ROW.abandon : seaDisputeOk(c, nowS()) ? SEA_OFFICE_ROW.dispute : null,
    }));
    return { lede: SEA_HOST_TEXT.lede(port.name), rows, none: SEA_HOST_TEXT.none(), rep, press: (row, id) => (row === SEA_OFFICE_ROW.withdraw ? withdraw(id) : row === SEA_OFFICE_ROW.abandon ? abandon(id) : row === SEA_OFFICE_ROW.dispute ? dispute(id) : Promise.resolve({ ok: false })) };
  }
  /** The character page's Sea record: my reputation as the service last said it. */
  async function refreshRecord() { const r = await deps.client.reputation?.({ character: deps.holder?.() }); if (r?.ok && r.data?.reputation) rep = { ...seaRepEmpty(), ...r.data.reputation }; return rep; }

  return {
    actionsFor, offersFor, act, offerPost, signOn, withdraw, abandon, dispute, hear, hearTg, announce, arrived, frame, word, hands, officeModel, refreshRecord,
    on, record: () => rep, contracts: () => [...contracts.values()], _offers: () => [...offers], _signed: () => [...signed.keys()],
    clear() { contracts.clear(); offers.clear(); heardOffers.clear(); signed.clear(); arrivals.clear(); lastSeen.clear(); go = null; changed(); },
  };
}
