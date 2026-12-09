// @ts-check
// GUILD-SEA-D (GUILD-SEA-PLAN 4, 7 "the sea layer files"): THE WAR BOOK's client state over its door - the guild's banner,
// the wars it stands in (declared, defended, allied), the offers standing (surrender, peace, a call to the banner), its
// infamy, the captures made on it and the ransoms open. Every act judged by the law BEFORE the service is asked (the
// GuildBook's rule); held (`pvp` or the `sea-war` child) every hostile press answers `withheld` and the rows show the
// banner alone; off or in no guild the rows are nothing. Composes BESIDE C's protection book: `wars()` is the list the
// protection laws read (seaEnemyOk at an escort's accept, seaRaidOk at a raid).
//
// deps = { client (seaWarClient.js door), on(), pvpOpen(), held() (the `sea-war` child: isFeatureHeld('sea-war')),
//          holder(), guild() -> { id, rank } | null, rid(), nowS(), treasury()?, gold()?, say(text)?, nameOf(guildId)? }
import { SEA_WAR_TUNABLES as T } from './seaWarTunables.js';
import { SEA_WAR_STATE, SEA_WAR_OFFER, seaWarHeldWhy, seaBannerOk, seaDeclareOk, seaMutualOk, seaRenewOk, seaAllyCallOk, seaAllyAcceptOk, seaEndOfferOk, seaEndAcceptOk, seaRetractOk, warsOfGuild, warZoneKeyRows } from './seaWarLaw.js';
import { seaRansomOk, seaRansomOf, seaInfamyDecayed, seaInfamyHunted, seaCaptureOk } from './seaWarPrizeLaw.js';
import { SEA_WAR_TEXT } from './seaWarText.js';

export const SEA_WAR_ROW = Object.freeze({ banner: 'sea:warBanner', mutual: 'sea:warMutual', renew: 'sea:warRenew', acceptAlly: 'sea:warAcceptAlly', acceptEnd: 'sea:warAcceptEnd', retract: 'sea:warRetract', ransom: 'sea:warRansom' });

export function createSeaWarBook(deps) {
  const on = () => !!deps.on?.();
  const heldWhy = () => seaWarHeldWhy({ pvpOpen: !!deps.pvpOpen?.(), held: !!deps.held?.() });
  const inGuild = () => on() && !!deps.guild?.();
  /** @type {any} */ let book = null;
  let version = 0;
  /** @type {any} */ let rowsAt = null;   // the rows built once a version: the panel reads them for the tab and again for the page
  let rowsVersion = -1;
  const refuse = (why) => { deps.say?.(SEA_WAR_TEXT.refusal(why)); return { ok: false, error: why }; };
  const ask = (res) => { if (res?.ok) version += 1; else deps.say?.(SEA_WAR_TEXT.refusal(res?.error)); return res ?? { ok: false, error: 'offline' }; };
  const me = () => ({ character: deps.holder?.(), rid: deps.rid?.() });
  const g = () => deps.guild?.() ?? null;
  const law = () => ({ pvpOpen: !!deps.pvpOpen?.(), held: !!deps.held?.(), on: on() });
  const warOf = (id) => (book?.wars ?? []).find((w) => w.id === id) ?? null;
  const offerOf = (id) => (book?.offers ?? []).find((o) => o.id === id) ?? null;
  const captureOf = (id) => (book?.captures ?? []).find((c) => c.id === id) ?? null;
  const politics = () => ({ pacts: book?.politics?.pacts ?? [], liege: book?.politics?.liege ?? null, vassals: book?.politics?.vassals ?? [] });

  /** The book read: my guild's banner, its wars, the offers, its infamy, the captures on me and the ransoms open. */
  async function refresh() {
    if (!inGuild()) { book = null; return null; }
    const res = await deps.client.list({ ...me(), guild: g()?.id ?? null });
    if (res?.ok) { book = res.data ?? res; version += 1; }
    return book;
  }
  /** The wars this guild stands in, as the protection laws read them (notice and active; [] off, in no guild, or unread). */
  const wars = () => (inGuild() && book ? warsOfGuild(book.wars, g().id) : []);
  const banner = () => !!book?.banner;

  async function toggleBanner() {
    if (!inGuild()) return refuse('sea-guild');
    const v = seaBannerOk({ on: on(), rank: g().rank, raised: banner(), guildId: g().id });
    if ('error' in v) return refuse(v.error);
    return ask(await deps.client.banner({ ...me(), raised: v.raised }));
  }
  async function declare(defender, zones) {
    if (!inGuild()) return refuse('sea-guild');
    const p = politics();
    const v = seaDeclareOk({ ...law(), rank: g().rank, attacker: g().id, defender, banners: { attacker: banner(), defender: !!(book?.banners ?? {})[defender] }, treasury: deps.treasury?.() ?? book?.treasury ?? 0, wars: book?.wars ?? [], nowS: deps.nowS?.(), zones, ...p, cooldownUntil: (book?.cooldowns ?? {})[defender] ?? 0 });
    if ('error' in v) return refuse(v.error);
    return ask(await deps.client.declare({ ...me(), defender, zones: v.zones }));
  }
  async function mutual(warId) {
    if (!inGuild()) return refuse('sea-guild');
    const v = seaMutualOk({ ...law(), war: warOf(warId), guild: g().id, rank: g().rank, nowS: deps.nowS?.() });
    if ('error' in v) return refuse(v.error);
    return ask(await deps.client.mutual({ ...me(), war: warId }));
  }
  async function renew(warId) {
    if (!inGuild()) return refuse('sea-guild');
    const v = seaRenewOk({ ...law(), war: warOf(warId), guild: g().id, rank: g().rank, treasury: deps.treasury?.() ?? book?.treasury ?? 0, nowS: deps.nowS?.() });
    if ('error' in v) return refuse(v.error);
    return ask(await deps.client.renew({ ...me(), war: warId }));
  }
  async function callAlly(warId, ally) {
    if (!inGuild()) return refuse('sea-guild');
    const v = seaAllyCallOk({ ...law(), war: warOf(warId), guild: g().id, rank: g().rank, ally, nowS: deps.nowS?.() });
    if ('error' in v) return refuse(v.error);
    return ask(await deps.client.ally({ ...me(), war: warId, ally }));
  }
  async function acceptAlly(offerId) {
    if (!inGuild()) return refuse('sea-guild');
    const call = offerOf(offerId);
    const v = seaAllyAcceptOk({ ...law(), war: warOf(call?.war), call, guild: g().id, rank: g().rank, banner: banner(), ...politics() });
    if ('error' in v) return refuse(v.error);
    return ask(await deps.client.ally({ ...me(), war: call.war, offer: offerId, accept: true }));
  }
  async function offerEnd(warId, kind, gold = 0) {
    if (!inGuild()) return refuse('sea-guild');
    const v = seaEndOfferOk({ ...law(), war: warOf(warId), guild: g().id, rank: g().rank, kind, gold, treasury: deps.treasury?.() ?? book?.treasury ?? 0, nowS: deps.nowS?.() });
    if ('error' in v) return refuse(v.error);
    return ask(await deps.client[kind === SEA_WAR_OFFER.peace ? 'peace' : 'surrender']({ ...me(), war: warId, gold }));
  }
  async function acceptEnd(offerId) {
    if (!inGuild()) return refuse('sea-guild');
    const offer = offerOf(offerId);
    const v = seaEndAcceptOk({ ...law(), war: warOf(offer?.war), offer, guild: g().id, rank: g().rank, nowS: deps.nowS?.() });
    if ('error' in v) return refuse(v.error);
    return ask(await deps.client[offer.kind === SEA_WAR_OFFER.peace ? 'peace' : 'surrender']({ ...me(), war: offer.war, offer: offerId, accept: true }));
  }
  async function retract(warId) {
    if (!inGuild()) return refuse('sea-guild');
    const v = seaRetractOk({ ...law(), war: warOf(warId), guild: g().id, rank: g().rank, nowS: deps.nowS?.() });
    if ('error' in v) return refuse(v.error);
    return ask(await deps.client.retract({ ...me(), war: warId }));
  }
  /** SEA-H3 (GUILD-SEA-PLAN 4.3; GUILD-SEA-D's queued call site): THE CAPTURE - a boarding won on a PLAYER's hull inside a war
   *  zone takes her cargo up to my hold's room (never her hull): judged by seaCaptureOk before the door, the service the
   *  witness today (the relay's receipt is a server row - S74's shape). `target` her holder, `targetGuild` her plaque's guild.
   *  @param {{ target?: string, targetGuild?: string|null, lane?: string|null, won?: boolean, hold?: Record<string, number>, room?: number, stores?: number, worth?: number }} [o] */
  async function capture({ target, targetGuild = null, lane = null, won = false, hold = {}, room = 0, stores = 0, worth = 0 } = {}) {
    if (!inGuild()) return refuse('sea-guild');
    const v = seaCaptureOk({ pvpOpen: !!deps.pvpOpen?.(), held: !!deps.held?.(), wars: book?.wars ?? [], boarderGuild: g().id, targetGuild, lane, nowS: deps.nowS?.(), won, targetIsPlayer: true, hold, room, stores });
    if (!v.ok) return refuse(v.why);
    return ask(await deps.client.capture({ ...me(), target, targetGuild, lane, won, hold, room, stores, worth }));
  }
  /** The struck captain buys his cargo back - the capture's id from the boarder's word in the room. */
  async function ransom(captureId) {
    if (!on()) return refuse('sea-off');
    const v = seaRansomOk({ pvpOpen: !!deps.pvpOpen?.(), held: !!deps.held?.(), capture: captureOf(captureId), captain: deps.holder?.(), gold: deps.gold?.() ?? 0, nowS: deps.nowS?.() });
    if (!v.ok) return refuse(v.why);
    return ask(await deps.client.ransom({ ...me(), capture: captureId }));
  }

  /** The Guild tab's rows once the book is read: the banner (always), the wars with their presses, the offers, the infamy, the captures. */
  function rows() {
    if (!inGuild() || !book) return null;
    if (rowsAt && rowsVersion === version) return rowsAt;
    rowsAt = buildRows(); rowsVersion = version;
    return rowsAt;
  }
  function buildRows() {
    const why = heldWhy(), my = g(), name = (id) => deps.nameOf?.(id) ?? id, nowS = deps.nowS?.() ?? 0;
    /** @type {{ id: string, text: string, press: string|null, label: string|null, zones?: string|null, allies?: string|null }[]} */
    const out = [{ id: 'banner', text: banner() ? SEA_WAR_TEXT.bannerUp() : SEA_WAR_TEXT.bannerDown(), press: my.rank === 0 ? SEA_WAR_ROW.banner : null, label: SEA_WAR_TEXT.pressBanner(banner()) }];
    if (why) return { open: false, why, rows: out, press, version: () => version };   // the rows are rebuilt when a press moves the version (ask) - the hold's change rides the next refresh
    const ws = wars();
    for (const w of ws) {
      const row = { id: w.id, text: SEA_WAR_TEXT.war({ ...w, attacker_name: name(w.attacker), defender_name: name(w.defender) }), zones: SEA_WAR_TEXT.zones(w), allies: (w.allies ?? []).length ? SEA_WAR_TEXT.allies({ allies: w.allies.map((a) => ({ ...a, guild_name: name(a.guild) })) }) : null, press: null, label: null };
      if (my.rank === 0 && w.defender === my.id && !w.mutual) { row.press = SEA_WAR_ROW.mutual; row.label = SEA_WAR_TEXT.pressMutual(); }
      else if (my.rank === 0 && w.attacker === my.id && !w.mutual && w.state === SEA_WAR_STATE.active) { row.press = SEA_WAR_ROW.renew; row.label = SEA_WAR_TEXT.pressRenew(); }
      else if (my.rank === 0 && w.attacker === my.id && w.mutual && !w.retracted_at) { row.press = SEA_WAR_ROW.retract; row.label = SEA_WAR_TEXT.pressRetract(); }
      out.push(row);
    }
    if (!ws.length) out.push({ id: 'none', text: SEA_WAR_TEXT.none(), press: null, label: null });
    for (const o of book?.offers ?? []) if (o.to === my.id) out.push({ id: o.id, text: SEA_WAR_TEXT.offer({ ...o, by_name: name(o.by) }), press: my.rank === 0 ? (o.kind === SEA_WAR_OFFER.ally ? SEA_WAR_ROW.acceptAlly : SEA_WAR_ROW.acceptEnd) : null, label: SEA_WAR_TEXT.pressAccept() });
    const inf = seaInfamyDecayed(book?.infamy, nowS);
    if (inf.captures || inf.sinks || inf.points) out.push({ id: 'infamy', text: SEA_WAR_TEXT.infamy({ ...inf, hunted: seaInfamyHunted(inf, nowS) }), press: null, label: null });
    for (const c of book?.captures ?? []) if (c.captain === deps.holder?.() && !c.ransomed_at) out.push({ id: c.id, text: SEA_WAR_TEXT.capture({ ...c, units: Object.values(c.take?.goods ?? {}).reduce((n, u) => n + (u | 0), 0) + (c.take?.stores | 0), ransom: seaRansomOf(c.worth) }), press: SEA_WAR_ROW.ransom, label: SEA_WAR_TEXT.pressRansom() });
    return { open: true, why: null, rows: out, press, version: () => version };
  }
  /** A press from the rows, by its id. */
  function press(id, target) {
    switch (id) {
      case SEA_WAR_ROW.banner: return toggleBanner();
      case SEA_WAR_ROW.mutual: return mutual(target);
      case SEA_WAR_ROW.renew: return renew(target);
      case SEA_WAR_ROW.retract: return retract(target);
      case SEA_WAR_ROW.acceptAlly: return acceptAlly(target);
      case SEA_WAR_ROW.acceptEnd: return acceptEnd(target);
      case SEA_WAR_ROW.ransom: return ransom(target);
      default: return Promise.resolve(refuse('sea-war-offer'));
    }
  }
  /** The map key's war-zone rows (4.2) - nothing while held. */
  const zoneKeyRows = () => warZoneKeyRows({ pvpOpen: !!deps.pvpOpen?.(), held: !!deps.held?.(), wars: book?.wars ?? [], nowS: deps.nowS?.() ?? 0, nameOf: (id) => deps.nameOf?.(id) ?? id });
  /** The character page's Sea record line (no new visibility group): the guild's war record. */
  const record = () => (book ? { wars: wars().length, captures: book.infamy?.captures ?? 0, sinks: book.infamy?.sinks ?? 0, events: (book.events ?? []).slice(-T['seaWar.events.max']).length } : null);

  return { refresh, rows, press, wars, banner, zoneKeyRows, record, toggleBanner, declare, mutual, renew, callAlly, acceptAlly, offerEnd, acceptEnd, retract, ransom, capture, version: () => version, clear: () => { book = null; rowsAt = null; version += 1; } };
}
