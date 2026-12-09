// @ts-check
// Capture, ransom and prize law: a boarding yields the hold's cargo and stores, never the hull, so a captured ship sails on.
// The prize claim on a player's hull is refused by law in every environment; captures and sinks are infamy the navy hunts.
import { SEA_WAR_TUNABLES as T } from './seaWarTunables.js';
import { seaWarLawful } from './seaWarLaw.js';
import { captureOf, prizeClaimOk } from './seaWarRules.js';
import { seaPaySplit, seaHolderOk } from './seaContractLaw.js';

export { prizeClaimOk };
export const SEA_WAR_EVENT = Object.freeze({ capture: 'capture', ransom: 'ransom', sink_struck: 'sink_struck', surrender_offer: 'surrender_offer', peace_offer: 'peace_offer' });
const int = (n) => Number.isSafeInteger(n) && n >= 0;
const DAY_S = 86_400;

/**
 * 4.3: A CAPTURE - the boarding won (the game's own navalBoarding verdict handed in), the raid lawful (the war, its lane),
 * what she yields up to the boarder's room. `{ ok: false, why }` else `{ ok, war, take, struck: true, hull: false }`.
 * @param {any} [o]
 */
export function seaCaptureOk({ pvpOpen = false, held = false, wars = [], boarderGuild = null, targetGuild = null, lane = null, nowS = 0, won = false, targetIsPlayer = true, hold = {}, room = 0, stores = 0, liegeOf } = {}) {
  const law = seaWarLawful({ pvpOpen, held, wars, attackerGuild: boarderGuild, targetGuild, lane, nowS, targetIsPlayer, liegeOf });
  if (!law.ok) return { ok: false, why: law.why };
  if (!targetIsPlayer) return { ok: false, why: 'sea-ai-hull' };   // an AI hull's prize is navalPlunder's, not the war's
  if (!won) return { ok: false, why: 'sea-boarding-lost' };
  const take = captureOf(hold, room, stores);
  return { ok: true, war: law.war ?? null, take, struck: true, hull: false };
}

/** 4.3: the ransom of a capture's worth - the share, rounded up, a gold at least when anything was taken. */
export const seaRansomOf = (worth) => (int(worth) && worth > 0 ? Math.max(1, Math.ceil(worth * T['seaWar.ransom.share'])) : 0);
/** The capture's window for a ransom "on the spot". */
export const seaRansomOpen = (capture, nowS) => !!capture && !capture.ransomed_at && int(capture.at) && Number.isFinite(nowS) && nowS <= capture.at + T['seaWar.ransom.s'];
/** 4.3: THE RANSOM - the struck captain, inside the window, the gold on his record; the goods stay aboard, the gold moves. */
/** @param {any} [o] */
export function seaRansomOk({ pvpOpen = false, held = false, capture, captain, gold = 0, nowS } = {}) {
  if (!pvpOpen || held) return { ok: false, why: 'withheld' };
  if (!seaHolderOk(captain)) return { ok: false, why: 'sea-holder' };
  if (!capture || capture.captain !== captain) return { ok: false, why: 'sea-not-yours' };
  if (!seaRansomOpen(capture, nowS)) return { ok: false, why: 'sea-ransom-late' };
  const ransom = seaRansomOf(capture.worth);
  if (!ransom) return { ok: false, why: 'sea-ransom-none' };
  if (!int(gold) || gold < ransom) return { ok: false, why: 'realm-gold' };
  return { ok: true, gold: ransom, keeps: capture.take, to: capture.boarder };
}
/** The ransom's statements: the gold to the boarder's purse, record to record, nothing minted, no tax (4.3). */
export const seaRansomRows = (capture, ransom) => (int(ransom) && ransom > 0 && seaHolderOk(capture?.boarder) ? [{ to_kind: 'character', to_id: capture.boarder, amount: ransom, kind: 'pay' }] : []);

/** 4.3: PRIZE LAW - a capture's worth when sold: the boarder's guild the Admiralty's share, the crew theirs by the
 *  Quartermaster's book, the tax and the tithe as always, the captain the rest. Every line `{ to_kind, to_id, amount, kind }`. */
/** @param {any} [o] */
export function seaPrizeSplit({ worth = 0, boarderGuild = null, captain, tithePct = 0, port = null } = {}) {
  const rows = [];
  if (!int(worth) || worth < 1 || !seaHolderOk(captain)) return rows;
  const split = seaPaySplit({ escrow: worth, tithePct, duesPct: 0 });
  const line = (to_kind, to_id, amount, kind) => { if (amount > 0) rows.push({ to_kind, to_id, amount, kind }); };
  const net = split.pay;
  const guild = boarderGuild ? Math.floor(net * T['seaWar.prize.guildShare']) : 0;
  const crew = Math.floor(net * T['seaWar.prize.crewShare']);
  line('guild', boarderGuild, guild, 'share');
  line('crew', captain, crew, 'share');
  line('character', captain, net - guild - crew, 'pay');
  line('burn', null, split.tax, 'tax');
  line('place', port, split.tithe, 'tithe');
  return rows;
}

/** 4.3: INFAMY - a guild's points, decaying a day; the navy hunts its members' ships past the mark. */
export const seaInfamyEmpty = () => ({ points: 0, captures: 0, sinks: 0, last_at: 0 });
export function seaInfamyDecayed(infamy, nowS) {
  const i = { ...seaInfamyEmpty(), ...(infamy && typeof infamy === 'object' ? infamy : {}) };
  if (!int(i.last_at) || !Number.isFinite(nowS) || nowS <= i.last_at) return i;
  const days = Math.floor((nowS - i.last_at) / DAY_S);
  return days > 0 ? { ...i, points: Math.max(0, i.points - days * T['seaWar.infamy.decayPerDay']), last_at: i.last_at + days * DAY_S } : i;
}
export function seaInfamyApply(infamy, kind, nowS) {
  const i = seaInfamyDecayed(infamy, nowS);
  if (kind === SEA_WAR_EVENT.capture) return { ...i, points: i.points + T['seaWar.infamy.capture'], captures: i.captures + 1, last_at: nowS };
  if (kind === SEA_WAR_EVENT.sink_struck) return { ...i, points: i.points + T['seaWar.infamy.sink'], sinks: i.sinks + 1, last_at: nowS };
  return i;
}
export const seaInfamyHunted = (infamy, nowS) => seaInfamyDecayed(infamy, nowS).points >= T['seaWar.infamy.hunted'];

/** 4.3: a WAR policy's premium - the office's or an underwriter's rate, doubled; the ordinary policy pays nothing for a war loss. */
export const seaWarPolicyPremium = (worth, ratePct) => (int(worth) && int(ratePct) ? Math.max(1, Math.ceil((worth * ratePct * T['seaWar.policy.warPremiumX']) / 100)) : 0);

/** The war's record row (S67's shape; pvp_events kind sea_war on ptr), the detail bounded. */
/** @param {any} [o] */
export function seaWarEventOf({ war, kind, actor, target = null, detail = {} } = {}) {
  if (!Object.values(SEA_WAR_EVENT).includes(kind) || typeof actor !== 'string' || !actor) return null;
  const d = JSON.stringify(detail && typeof detail === 'object' ? detail : {});
  return { war: typeof war === 'string' ? war : null, kind, actor, target: typeof target === 'string' ? target : null, detail: d.length > 2000 ? '{}' : d };
}
