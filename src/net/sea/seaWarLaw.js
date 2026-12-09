// @ts-check
// GUILD-VS-GUILD NAVAL WAR - the banner, the declaration, mutual war, allies, the zones on the sea
// lanes, renewal and the four ends - composed OVER phase C's seaWarRules.js (the active-war reads, the raid verdict),
// never restating it. Every hostile act is BEHIND THE PVP HOLD: `pvpOpen` and the `sea-war` child's `held` are handed
// in (never read here); held, every act answers `withheld` whatever else stands. The banner alone runs everywhere (a
// guild may raise it on prod - it does nothing there but is ready for the PTR snapshot's data). Pure: the service
// moves gold and writes rows by these answers; the client judges before it asks.
import { PVP_HELD_WORD } from '../pvpHold.js';
import { GUILD_RANK_MASTER } from '../guild/guildLaw.js';
import { SEA_WAR_TUNABLES as T } from './seaWarTunables.js';
import { SEA_WAR_STATE, warActive, warBetween } from './seaWarRules.js';
import { laneKeyOk } from './seaPatrolLaw.js';

export { SEA_WAR_STATE };
export const SEA_WAR_ENDED = Object.freeze({ expiry: 'expiry', surrender: 'surrender', peace: 'peace', retracted: 'retracted' });
export const SEA_WAR_SIDE = Object.freeze({ attacker: 'attacker', defender: 'defender' });
export const SEA_WAR_OFFER = Object.freeze({ surrender: 'surrender', peace: 'peace', ally: 'ally' });
const gid = (g) => typeof g === 'string' && g.length > 0 && g.length <= 64;
const int = (n) => Number.isSafeInteger(n) && n >= 0;
const master = (rank) => rank === GUILD_RANK_MASTER;

/** 4.5: the hold's word while `pvp` is held or the `sea-war` child is - null when the war is open on this realm. */
export const seaWarHeldWhy = ({ pvpOpen = false, held = false } = {}) => (pvpOpen && !held ? null : PVP_HELD_WORD);

/** 4.2: the zones a war names - one to SEA_WAR_ZONES distinct lane keys (laneNetwork's `<a>-<b>`), or null. */
export function seaWarZonesOk(zones) {
  if (!Array.isArray(zones) || zones.length < 1 || zones.length > T['seaWar.zones.max']) return null;
  const out = [];
  for (const z of zones) { if (!laneKeyOk(z) || out.includes(z)) return null; out.push(z); }
  return out;
}

/** 4.1: THE SEA BANNER - "this guild answers war on the sea" - raised or struck by the Guildmaster; not behind the hold. */
/** @param {any} [o] */
export function seaBannerOk({ on = true, rank, raised = false, guildId } = {}) {
  if (!on) return { error: 'sea-off' };
  if (!gid(guildId)) return { error: 'sea-guild' };
  if (!master(rank)) return { error: 'sea-rank' };
  return { guild_id: guildId, raised: !raised };
}

/** A war in notice or active between the two, either way round (warBetween reads active alone). */
export const warStanding = (wars, a, b) => (Array.isArray(wars) ? wars : []).find((w) => w && (w.state === SEA_WAR_STATE.notice || w.state === SEA_WAR_STATE.active) && ((w.attacker === a && w.defender === b) || (w.attacker === b && w.defender === a))) ?? null;
/** The wars a guild stands in (a principal or an ally), notice or active. */
export const warsOfGuild = (wars, g) => (Array.isArray(wars) ? wars : []).filter((w) => w && (w.state === SEA_WAR_STATE.notice || w.state === SEA_WAR_STATE.active) && warSideOf(w, g) != null);

/** 4.1: the two sides with their allies, and each principal's liege where fealty stands (the liege's banner on the vassal's zones). */
export function warSidesOf(war, liegeOf = (/** @type {string} */ _g) => null) {
  const side = (principal, name) => {
    const out = [principal];
    for (const a of Array.isArray(war?.allies) ? war.allies : []) if (a && a.side === name && gid(a.guild) && !out.includes(a.guild)) out.push(a.guild);
    const liege = liegeOf(principal);
    if (gid(liege) && !out.includes(liege)) out.push(liege);
    return out;
  };
  return war ? { attacker: side(war.attacker, SEA_WAR_SIDE.attacker), defender: side(war.defender, SEA_WAR_SIDE.defender) } : { attacker: [], defender: [] };
}
/** Which side a guild stands on in a war, or null (a third guild - untouchable, 4.2). */
export function warSideOf(war, g, liegeOf) {
  if (!war || !gid(g)) return null;
  const s = warSidesOf(war, liegeOf);
  return s.attacker.includes(g) ? SEA_WAR_SIDE.attacker : s.defender.includes(g) ? SEA_WAR_SIDE.defender : null;
}

/**
 * 4.1: A DECLARATION - the attacker's Guildmaster, both banners raised, the price from the treasury, no war standing
 * between the two, neither a Pact partner, liege or vassal of the other, no cool-down from a war just ended, the
 * guild's wars under the cap, the zones named. The row the service keeps (`state notice`; active after the notice).
 * @param {any} [o]
 */
export function seaDeclareOk({ pvpOpen = false, held = false, on = true, rank, attacker, defender, banners = {}, treasury = 0, wars = [], nowS, zones, pacts = [], liege = null, vassals = [], cooldownUntil = 0 } = {}) {
  const why = seaWarHeldWhy({ pvpOpen, held });
  if (why) return { error: why };
  if (!on) return { error: 'sea-off' };
  if (!gid(attacker) || !gid(defender)) return { error: 'sea-guild' };
  if (attacker === defender) return { error: 'sea-war-self' };
  if (!master(rank)) return { error: 'sea-rank' };
  if (!banners?.attacker || !banners?.defender) return { error: 'sea-banner' };
  const z = seaWarZonesOk(zones);
  if (!z) return { error: 'sea-war-zones' };
  if ((Array.isArray(pacts) && pacts.includes(defender)) || liege === defender || (Array.isArray(vassals) && vassals.includes(defender))) return { error: 'sea-war-pact' };
  if (warStanding(wars, attacker, defender)) return { error: 'sea-war-exists' };
  if (!Number.isFinite(nowS)) return { error: 'sea-clock' };
  if (int(cooldownUntil) && cooldownUntil > nowS) return { error: 'sea-war-cooldown' };
  if (warsOfGuild(wars, attacker).length >= T['seaWar.open.max']) return { error: 'sea-wars-full' };
  const fee = T['seaWar.declare.gold'];
  if (!int(treasury) || treasury < fee) return { error: 'sea-budget' };
  const active_at = nowS + T['seaWar.notice.s'], ends_at = active_at + T['seaWar.term.s'];
  return { attacker, defender, declared_at: nowS, active_at, ends_at, mutual: false, zones: z, state: SEA_WAR_STATE.notice, ended_why: null, fee_paid_until: ends_at, allies: [], fee };
}

/** The notice over: a `notice` war becomes `active` at its hour (the sweep's read). */
export const seaWarNoticeOver = (war, nowS) => !!war && war.state === SEA_WAR_STATE.notice && Number.isFinite(nowS) && nowS >= war.active_at;
/** 4.4: how a standing war ends on the clock - the paid week out (`expiry`), or a retraction's day out (`retracted`) - else null. */
export function seaWarEndOf(war, nowS) {
  if (!war || war.state !== SEA_WAR_STATE.active || !Number.isFinite(nowS)) return null;
  if (int(war.retracted_at) && nowS >= war.retracted_at + T['seaWar.retract.s']) return SEA_WAR_ENDED.retracted;
  if (!war.mutual && Number.isFinite(war.ends_at) && nowS >= war.ends_at) return SEA_WAR_ENDED.expiry;
  return null;
}
/** The end's patch: the state, the why, the hour, and the cool-down both ways (14 days; a retraction's day). */
export const seaWarEndRow = (why, nowS) => ({ state: SEA_WAR_STATE.ended, ended_why: why, ended_at: nowS, cooldown_until: nowS + (why === SEA_WAR_ENDED.retracted ? T['seaWar.retract.s'] : T['seaWar.cooldown.s']) });

/** 4.1: the DEFENDER makes the war MUTUAL - no fee, no expiry until retracted. */
/** @param {any} [o] */
export function seaMutualOk({ pvpOpen = false, held = false, war, guild, rank, nowS } = {}) {
  const why = seaWarHeldWhy({ pvpOpen, held });
  if (why) return { error: why };
  if (!war || (war.state !== SEA_WAR_STATE.notice && war.state !== SEA_WAR_STATE.active)) return { error: 'sea-war-state' };
  if (guild !== war.defender) return { error: 'sea-not-yours' };
  if (!master(rank)) return { error: 'sea-rank' };
  if (war.mutual) return { error: 'sea-war-mutual' };
  return { mutual: true, mutual_at: nowS, ends_at: null, fee_paid_until: null };
}

/** 4.1: the ATTACKER RENEWS before the week ends, paying again. */
/** @param {any} [o] */
export function seaRenewOk({ pvpOpen = false, held = false, war, guild, rank, treasury = 0, nowS } = {}) {
  const why = seaWarHeldWhy({ pvpOpen, held });
  if (why) return { error: why };
  if (!war || war.state !== SEA_WAR_STATE.active) return { error: 'sea-war-state' };
  if (guild !== war.attacker) return { error: 'sea-not-yours' };
  if (!master(rank)) return { error: 'sea-rank' };
  if (war.mutual) return { error: 'sea-war-mutual' };
  if (!Number.isFinite(nowS) || !Number.isFinite(war.ends_at) || nowS >= war.ends_at) return { error: 'sea-war-state' };
  const fee = T['seaWar.declare.gold'];
  if (!int(treasury) || treasury < fee) return { error: 'sea-budget' };
  const ends_at = war.ends_at + T['seaWar.term.s'];
  return { ends_at, fee_paid_until: ends_at, fee };
}

/** 4.1: the defender's Guildmaster CALLS an ally (a separate acceptance follows); under the cap, not a party already. */
/** @param {any} [o] */
export function seaAllyCallOk({ pvpOpen = false, held = false, war, guild, rank, ally, nowS } = {}) {
  const why = seaWarHeldWhy({ pvpOpen, held });
  if (why) return { error: why };
  if (!war || (war.state !== SEA_WAR_STATE.notice && war.state !== SEA_WAR_STATE.active)) return { error: 'sea-war-state' };
  if (guild !== war.defender) return { error: 'sea-not-yours' };
  if (!master(rank)) return { error: 'sea-rank' };
  if (!gid(ally)) return { error: 'sea-guild' };
  if (warSideOf(war, ally) != null) return { error: 'sea-war-party' };
  if ((Array.isArray(war.allies) ? war.allies : []).length >= T['seaWar.allies.max']) return { error: 'sea-allies-full' };
  return { kind: SEA_WAR_OFFER.ally, war: war.id ?? null, by: guild, to: ally, side: SEA_WAR_SIDE.defender, at: nowS };
}
/** 4.1: the called guild's Guildmaster ACCEPTS: its banner raised; a Pact partner, liege or vassal of the other side is barred (pledgeBarred's spirit). */
/** @param {any} [o] */
export function seaAllyAcceptOk({ pvpOpen = false, held = false, war, call, guild, rank, banner = false, pacts = [], liege = null, vassals = [] } = {}) {
  const why = seaWarHeldWhy({ pvpOpen, held });
  if (why) return { error: why };
  if (!war || (war.state !== SEA_WAR_STATE.notice && war.state !== SEA_WAR_STATE.active)) return { error: 'sea-war-state' };
  if (!call || call.kind !== SEA_WAR_OFFER.ally || call.to !== guild) return { error: 'sea-not-yours' };
  if (!master(rank)) return { error: 'sea-rank' };
  if (!banner) return { error: 'sea-banner' };
  if (warSideOf(war, guild) != null) return { error: 'sea-war-party' };
  const other = warSidesOf(war)[call.side === SEA_WAR_SIDE.defender ? SEA_WAR_SIDE.attacker : SEA_WAR_SIDE.defender];
  if (other.some((g) => (Array.isArray(pacts) && pacts.includes(g)) || liege === g || (Array.isArray(vassals) && vassals.includes(g)))) return { error: 'sea-war-pact' };
  if ((Array.isArray(war.allies) ? war.allies : []).length >= T['seaWar.allies.max']) return { error: 'sea-allies-full' };
  return { guild, side: call.side };
}

/** 4.4: a principal's Guildmaster OFFERS a surrender (with or without gold from its treasury) or a peace; the other principal's accepts. */
/** @param {any} [o] */
export function seaEndOfferOk({ pvpOpen = false, held = false, war, guild, rank, kind, gold = 0, treasury = 0, nowS } = {}) {
  const why = seaWarHeldWhy({ pvpOpen, held });
  if (why) return { error: why };
  if (!war || (war.state !== SEA_WAR_STATE.notice && war.state !== SEA_WAR_STATE.active)) return { error: 'sea-war-state' };
  if (kind !== SEA_WAR_OFFER.surrender && kind !== SEA_WAR_OFFER.peace) return { error: 'sea-war-offer' };
  if (guild !== war.attacker && guild !== war.defender) return { error: 'sea-not-yours' };
  if (!master(rank)) return { error: 'sea-rank' };
  if (kind === SEA_WAR_OFFER.peace && gold !== 0) return { error: 'sea-gold' };
  if (!int(gold)) return { error: 'sea-gold' };
  if (gold > 0 && (!int(treasury) || treasury < gold)) return { error: 'sea-budget' };
  return { kind, war: war.id ?? null, by: guild, to: guild === war.attacker ? war.defender : war.attacker, gold, at: nowS };
}
/** @param {any} [o] */
export function seaEndAcceptOk({ pvpOpen = false, held = false, war, offer, guild, rank, nowS } = {}) {
  const why = seaWarHeldWhy({ pvpOpen, held });
  if (why) return { error: why };
  if (!war || (war.state !== SEA_WAR_STATE.notice && war.state !== SEA_WAR_STATE.active)) return { error: 'sea-war-state' };
  if (!offer || (offer.kind !== SEA_WAR_OFFER.surrender && offer.kind !== SEA_WAR_OFFER.peace) || offer.to !== guild) return { error: 'sea-not-yours' };
  if (!master(rank)) return { error: 'sea-rank' };
  if (!Number.isFinite(nowS)) return { error: 'sea-clock' };
  return { ...seaWarEndRow(offer.kind === SEA_WAR_OFFER.surrender ? SEA_WAR_ENDED.surrender : SEA_WAR_ENDED.peace, nowS), gold: offer.gold | 0, from: offer.by, to: guild };
}
/** 4.4: a MUTUAL war's original aggressor RETRACTS - the war ends when the day's cool-down is out (seaWarEndOf). */
/** @param {any} [o] */
export function seaRetractOk({ pvpOpen = false, held = false, war, guild, rank, nowS } = {}) {
  const why = seaWarHeldWhy({ pvpOpen, held });
  if (why) return { error: why };
  if (!war || war.state !== SEA_WAR_STATE.active) return { error: 'sea-war-state' };
  if (!war.mutual) return { error: 'sea-war-mutual' };
  if (guild !== war.attacker) return { error: 'sea-not-yours' };
  if (!master(rank)) return { error: 'sea-rank' };
  if (int(war.retracted_at)) return { error: 'sea-war-state' };
  if (!Number.isFinite(nowS)) return { error: 'sea-clock' };
  return { retracted_at: nowS, ends_at: nowS + T['seaWar.retract.s'] };
}

/**
 * 4.2 / 4.5: the LAWFUL door every hostile act reads - a war ACTIVE where the two stand on opposite sides (allies and
 * lieges counted) and the lane is one of its zones; held, `withheld`; an AI hull the sea's own law. The shape of phase
 * C's seaRaidOk, its answer naming the war.
 * @param {any} [o]
 */
export function seaWarLawful({ pvpOpen = false, held = false, wars = [], attackerGuild = null, targetGuild = null, lane = null, nowS = 0, targetIsPlayer = true, liegeOf } = {}) {
  if (!targetIsPlayer) return { ok: true, why: null };
  const why = seaWarHeldWhy({ pvpOpen, held });
  if (why) return { ok: false, why };
  if (!gid(attackerGuild) || !gid(targetGuild) || attackerGuild === targetGuild) return { ok: false, why: 'sea-no-war' };
  const direct = warBetween(wars, attackerGuild, targetGuild, nowS);
  const war = direct ?? (Array.isArray(wars) ? wars : []).find((w) => { if (!warActive(w, nowS)) return false; const a = warSideOf(w, attackerGuild, liegeOf), t = warSideOf(w, targetGuild, liegeOf); return a != null && t != null && a !== t; }) ?? null;
  if (!war) return { ok: false, why: 'sea-no-war' };
  if (!Array.isArray(war.zones) || !lane || !war.zones.includes(lane)) return { ok: false, why: 'sea-not-war-zone' };
  return { ok: true, why: null, war: war.id ?? null };
}

/** 4.2: the map key's war-zone rows - crossed swords on each active war's lanes with the war's names; nothing while held. */
/** @param {any} [o] */
export function warZoneKeyRows({ pvpOpen = false, held = false, wars = [], nowS = 0, nameOf = (/** @type {string} */ g) => g } = {}) {
  if (seaWarHeldWhy({ pvpOpen, held })) return [];
  const out = [];
  for (const w of Array.isArray(wars) ? wars : []) {
    if (!warActive(w, nowS)) continue;
    for (const lane of Array.isArray(w.zones) ? w.zones : []) if (laneKeyOk(lane)) out.push({ lane, war: w.id ?? null, attacker: nameOf(w.attacker), defender: nameOf(w.defender) });
  }
  return out;
}

/** The red lines the whole server reads (town_seat_red; townSeatLaw's pactBrokenText shape) - the crowns' word is war, never piracy. */
export function seaWarRedLine(kind, attacker, defender, why = null) {
  const cap = (w) => `${String(w)[0]?.toUpperCase() ?? ''}${String(w).slice(1)}`;
  if (kind === 'declared') return `${cap(attacker)} has declared war on the sea against ${defender}.`;
  if (kind === 'mutual') return `${cap(defender)} answers ${attacker}: the sea war is mutual.`;
  return `The sea war of ${attacker} against ${defender} has ended${{ expiry: ' - the week unpaid', surrender: ' - a surrender', peace: ' - a peace', retracted: ' - retracted' }[why] ?? ''}.`;
}
