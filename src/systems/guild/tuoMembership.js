// @ts-check
// Ported under the MIT licence, Copyright (c) 2026 Nerd-Garden-Co.
// WHO BELONGS TO TUO-GUILDS'S GUILDS, AND AT WHAT RANK.
//
// A character's own book of these guilds, kept in its save (DFU's per-mod save slot, systems/modSaveData.js, under
// TUO_GUILDS_VENDOR) beside Daggerfall's own membership books, never inside them: Daggerfall's guild code walks its
// books and knows none of these. The Roll hears them as it hears the others (net/npcRollTracker.js rollEntityDoors), so
// a member's chapter counts its Merit and its seats.
//
// THE RANK is the reputation's, as Daggerfall's guilds read it (Guild.cs's ten rows, guildFactions.js
// RANK_REQ_REPUTATION): a member rises to the highest rank the guild's reputation meets, read whenever they visit a hall,
// and never past 7 - ranks 8 and 9 are a chapter's seats, the Turning's to give (Chapters-Arc 3.5). A rank is never
// taken away by a falling reputation; leaving is the member's own choice.

import { registerModSaveData } from '../modSaveData.js';
import { discoveredLocationCount } from '../discovery.js';
import { RANK_REQ_REPUTATION } from './guildFactions.js';
import { getReputation } from '../faction/factionRep.js';
import { tuoGuildOfKey, TUO_GUILDS, tuoGuildsOn } from './tuoGuilds.js';

/** The save record's vendor. */
export const TUO_GUILDS_VENDOR = 'TuoGuilds';
/** The highest rank a visit gives: 8 and 9 are seats. */
export const TUO_RANK_CEILING = 7;
/** The reputation a guild takes a new member at (rank 0's need). */
export const TUO_JOIN_REP = RANK_REQ_REPUTATION[0];
/** The standing a guild asks to take a member: the Bards' College takes anyone (TUO-GUILDS: a carriage trip once wore a stranger's
 *  standing below zero before they could join, and a bard earns standing only by playing, which only a member may do). */
export const tuoJoinRep = (/** @type {string} */ key) => (key === 'bards' ? -Infinity : TUO_JOIN_REP);

/** @typedef {{ rank: number, joinedAt: number }} TuoMembership */
/** @type {Record<string, TuoMembership>} */
let book = {};
/** Phase 2: what the guilds' own work remembers - the taverns played (`${town}:${building}` -> the day), and how many
 *  places the character had found at its last survey sold. Kept in the same record, under `_marks`, which the book's
 *  check skips (no guild has that key). */
let marks = { performed: /** @type {Record<string, number>} */ ({}), surveyed: 0 };

/** The marks as the save keeps them, checked. */
function marksOf(/** @type {any} */ rec) {
  const m = rec?._marks;
  const performed = {};
  if (m?.performed && typeof m.performed === 'object') {
    for (const [k, d] of Object.entries(m.performed)) if (typeof k === 'string' && k.length < 40 && Number.isSafeInteger(d)) /** @type {any} */ (performed)[k] = d;
  }
  return { performed, surveyed: Number.isSafeInteger(m?.surveyed) && m.surveyed >= 0 ? m.surveyed : 0 };
}

/** The book as the save keeps it, each line checked: a known guild, a whole rank 0..9, a time. */
export function tuoBookOf(/** @type {unknown} */ rec) {
  /** @type {Record<string, TuoMembership>} */
  const out = {};
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return out;
  for (const [key, m] of Object.entries(rec)) {
    const rank = /** @type {any} */ (m)?.rank, at = /** @type {any} */ (m)?.joinedAt;
    if (!tuoGuildOfKey(key) || !Number.isSafeInteger(rank) || rank < 0 || rank > 9) continue;
    out[key] = { rank, joinedAt: Number.isSafeInteger(at) ? at : 0 };
  }
  return out;
}

/** Register the save record - once, at boot (tuoGuilds.js installTuoGuilds, online only). */
export function registerTuoMembership(search = undefined) {
  if (!tuoGuildsOn(search)) return;
  registerModSaveData(TUO_GUILDS_VENDOR, {
    newSaveData: () => ({}),
    getSaveData: () => ({ ...book, _marks: { performed: { ...marks.performed }, surveyed: marks.surveyed } }),
    restoreSaveData: (rec) => { book = tuoBookOf(rec); marks = marksOf(rec); },
  });
}

/** A guild's line of the book, or null. */
export const tuoMembershipOf = (/** @type {string} */ key) => book[key] ?? null;
/** Every guild the character belongs to, by key. */
export const tuoMemberships = () => ({ ...book });

/** The highest rank a reputation meets, up to the ceiling. */
export function tuoRankFor(/** @type {number} */ rep) {
  let rank = 0;
  for (let i = 0; i <= TUO_RANK_CEILING; i++) if (rep >= RANK_REQ_REPUTATION[i]) rank = i;
  return rank;
}

/** The character's reputation with a guild (its faction in the player's dictionary; 0 where it has none). */
export const tuoRepOf = (/** @type {any} */ entity, /** @type {string} */ key) => {
  const g = tuoGuildOfKey(key);
  return g && entity?.factionRep ? getReputation(entity.factionRep, g.factionId) : 0;
};

/** Join: answers 'joined', 'already', or 'refused' (the reputation under the guild's need). */
export function joinTuoGuild(/** @type {any} */ entity, /** @type {string} */ key, nowS = Math.floor(Date.now() / 1000)) {
  if (!tuoGuildOfKey(key)) return 'refused';
  if (book[key]) return 'already';
  if (tuoRepOf(entity, key) < tuoJoinRep(key)) return 'refused';
  book[key] = { rank: 0, joinedAt: nowS };
  if (key === 'cartographers') marks.surveyed = discoveredLocationCount();   // Phase 2b: a new member's notes begin now
  return 'joined';
}

/** Leave: true when the character was a member. */
export function leaveTuoGuild(/** @type {string} */ key) {
  if (!book[key]) return false;
  delete book[key];
  return true;
}

/** A visit's review: the member rises to what the reputation meets. Answers the new rank where it rose, else null. */
export function reviewTuoRank(/** @type {any} */ entity, /** @type {string} */ key) {
  const m = book[key];
  if (!m) return null;
  const earned = tuoRankFor(tuoRepOf(entity, key));
  if (earned <= m.rank) return null;
  m.rank = earned;
  return earned;
}

/** The memberships as the Roll hears them: `[{ f, rank }]`, by faction. */
export const tuoRollMembers = () => TUO_GUILDS.filter((g) => book[g.key]).map((g) => ({ f: g.factionId, rank: book[g.key].rank }))
  .sort((a, b) => a.f - b.f);

/** The day a tavern was last played, or null. Old entries are dropped as a new one is written. */
export const performedOn = (/** @type {string} */ where) => marks.performed[where] ?? null;
export function notePerformed(/** @type {string} */ where, /** @type {number} */ day) {
  for (const [k, d] of Object.entries(marks.performed)) if (d < day - 1) delete marks.performed[k];
  marks.performed[where] = day;
}
/** How many places were found at the last survey sold; and the next sale's count written. */
export const surveyedCount = () => marks.surveyed;
export function noteSurveyed(/** @type {number} */ n) { marks.surveyed = Math.max(0, Math.trunc(n)); }

/** For tests: set the book. */
export function _setTuoBook(/** @type {unknown} */ rec) { book = tuoBookOf(rec); marks = marksOf(rec); }
