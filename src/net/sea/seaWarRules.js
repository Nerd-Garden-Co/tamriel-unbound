// @ts-check
// GUILD-SEA-C (GUILD-SEA-PLAN 4.5, 5.1, 5.7; owner Q0/Q7): THE GUILD-VS-GUILD RULES the protection layer reads now and
// phase D's war law composes over - every hostile act between players BEHIND THE PVP HOLD (held on prod/qa, open on
// PTR; `pvpOpen` handed in, never read here), and the two rules that hold in EVERY environment: a player's hull is never
// a prize, and an escort of a guild at war with the convoy's guild is refused at the accept. Pure.
import { PVP_HELD_WORD } from '../pvpHold.js';

export const SEA_WAR_STATE = Object.freeze({ notice: 'notice', active: 'active', ended: 'ended' });

/** A war row as phase D will keep it (`{ attacker, defender, state, active_at, ends_at, mutual, zones: [lane keys] }`), read here. */
export const warActive = (war, nowS) => !!war && war.state === SEA_WAR_STATE.active && Number.isFinite(nowS) && (!Number.isFinite(war.active_at) || nowS >= war.active_at) && (!Number.isFinite(war.ends_at) || nowS < war.ends_at);
/** The active war between two guilds, either way round, or null. */
export const warBetween = (wars, a, b, nowS) => (Array.isArray(wars) ? wars : []).find((w) => warActive(w, nowS) && ((w.attacker === a && w.defender === b) || (w.attacker === b && w.defender === a))) ?? null;
/** 5.7: an escort of guild A on a convoy of guild B that is at war with A is refused at the accept (`sea-enemy`). */
export const seaEnemyOk = (holderGuild, posterGuild, wars, nowS) => !holderGuild || !posterGuild || holderGuild === posterGuild || !warBetween(wars, holderGuild, posterGuild, nowS);

/** 5.1: the prize claim on a hull is lawful for an AI hull alone - in every environment, war or no war. */
export const prizeClaimOk = (target) => !!target && target.ai === true && target.player !== true;

/**
 * 4.3 / 4.5: a RAID on a player's convoy. Held: `withheld`, whatever else stands. Open (PTR): lawful only inside an
 * active war between the two guilds AND on one of its lanes; a convoy with no member of either guild is untouchable.
 */
/** @param {any} [o] */
export function seaRaidOk({ pvpOpen = false, wars = [], attackerGuild = null, targetGuild = null, lane = null, nowS = 0, targetIsPlayer = true } = {}) {
  if (!targetIsPlayer) return { ok: true, why: null };
  if (!pvpOpen) return { ok: false, why: PVP_HELD_WORD };
  if (!attackerGuild || !targetGuild) return { ok: false, why: 'sea-no-war' };
  const war = warBetween(wars, attackerGuild, targetGuild, nowS);
  if (!war) return { ok: false, why: 'sea-no-war' };
  if (!Array.isArray(war.zones) || !lane || !war.zones.includes(lane)) return { ok: false, why: 'sea-not-war-zone' };
  return { ok: true, why: null, war: war.id ?? null };
}

/** 4.5 / 5.7: a grapple or hit frame to a PLAYER hull is dropped at the sender unless a raid is lawful; an AI hull as today. */
export const grappleFrameOk = (o) => seaRaidOk(o).ok;

/** Capture is of CARGO, never the hull (4.3): what a lawful raid may take of her - the hold's goods and her stores, up to the room. */
export function captureOf(hold, room, stores = 0) {
  const out = {};
  let left = Number.isSafeInteger(room) && room > 0 ? room : 0;
  for (const [id, n] of Object.entries(hold && typeof hold === 'object' ? hold : {})) {
    if (!Number.isSafeInteger(n) || n < 1 || !left) continue;
    const take = Math.min(n, left);
    out[id] = take; left -= take;
  }
  return { goods: out, stores: Math.max(0, Math.min(Number.isSafeInteger(stores) ? stores : 0, left)), hull: false };
}
