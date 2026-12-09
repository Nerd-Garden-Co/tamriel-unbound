// @ts-check
// HOW MANY CHARACTERS AN ACCOUNT MAY HOLD -
// the law both ends read. ONLINE characters count against the account's cap, read off the ruleset (the Workers'
// realm.js, the Go service's internal/auth, the client's Online door); OFFLINE characters count against nothing
// unless the ruleset says otherwise (default unlimited). Both rows are G: the ruleset's, never a
// player's. The Rust twin is crates/tuo-net-law/src/realm/characters.rs, the same keys as netlaw.realm.characters.*.
//
// The words: a NEW online character past the cap is `too-many-characters` (the realm's own word, kept); PLAYING one
// that stands past the cap - an account that held six when the cap became five - is `characters-over-cap`: the
// oldest `max` living characters (by the day they were made, then by id) stay playable, the rest wait until one is
// deleted or the cap rises. Nothing is ever deleted to make room.
import { tunableOf } from '../rulesetTunables.js';

/** 0 on either row = no cap. */
export const CHARACTERS_UNLIMITED = 0;
export const ONLINE_CHARACTERS_KEY = 'netlaw.realm.characters.ONLINE_MAX';
export const OFFLINE_CHARACTERS_KEY = 'netlaw.realm.characters.OFFLINE_MAX';
export const CHARACTER_CAP_TUNABLES = Object.freeze({
  [ONLINE_CHARACTERS_KEY]: 5,                    // the owner's five online characters an account
  [OFFLINE_CHARACTERS_KEY]: CHARACTERS_UNLIMITED, // and unlimited offline ones
});

export const CAP_WORD_TOO_MANY = 'too-many-characters';
export const CAP_WORD_OVER_CAP = 'characters-over-cap';
export const CAP_WORD_OFFLINE = 'too-many-offline-characters';
export const CHARACTER_CAP_WORDS = Object.freeze([CAP_WORD_TOO_MANY, CAP_WORD_OVER_CAP, CAP_WORD_OFFLINE]);

/** A cap row as a whole number at least 0; anything else the default. */
const capOf = (tunables, key) => {
  const v = tunableOf(tunables, key, CHARACTER_CAP_TUNABLES[key]);
  return Number.isFinite(v) && v >= 0 ? Math.floor(v) : CHARACTER_CAP_TUNABLES[key];
};
/** @param {Readonly<Record<string, number>>|null} [tunables] the ruleset's rows (net/rulesetTunables.js) */
export const onlineCharactersMax = (tunables = null) => capOf(tunables, ONLINE_CHARACTERS_KEY);
/** @param {Readonly<Record<string, number>>|null} [tunables] */
export const offlineCharactersMax = (tunables = null) => capOf(tunables, OFFLINE_CHARACTERS_KEY);

/** Whether a cap of `max` lets one more stand beside `count`. */
export const capAllows = (count, max) => max === CHARACTERS_UNLIMITED || count < max;

/** A new ONLINE character beside `living` of them under `max`: the refusal, or null. */
export const onlineCreateRefusal = (living, max) => (capAllows(living, max) ? null : CAP_WORD_TOO_MANY);

/** A new OFFLINE character beside `count` of them under `max`: the refusal, or null. */
export const offlineCreateRefusal = (count, max) => (capAllows(count, max) ? null : CAP_WORD_OFFLINE);

/** The living characters in cap order: the day made first, the id second (a stable order both ends share). */
export function capOrder(rows) {
  return [...rows].sort((a, b) => (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0) || (String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0));
}

/** The ids past the cap - every living character but the oldest `max`. @returns {Set<string>} */
export function overCapIds(rows, max) {
  const ids = new Set();
  if (max === CHARACTERS_UNLIMITED) return ids;
  capOrder(rows).forEach((r, i) => { if (i >= max) ids.add(String(r.id)); });
  return ids;
}

/** PLAYING `id` among `rows`: refused `characters-over-cap` past the cap, else null (an id not listed is not judged here). */
export const onlineJoinRefusal = (rows, id, max) => (overCapIds(rows, max).has(String(id)) ? CAP_WORD_OVER_CAP : null);

/** The rank a SQL count needs: a cap of 0 binds a bound no roster reaches. */
export const SQL_UNLIMITED = 2_147_483_647;
export const capBind = (max) => (max === CHARACTERS_UNLIMITED ? SQL_UNLIMITED : max);
