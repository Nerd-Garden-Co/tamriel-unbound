// @ts-check
// MB-U: AffiliationsPlus 2.1.0fork (ClonedPuffin, after Rith Essa), from its IL (vendor/affiliations-plus/il):
// the Affiliations screen grows five tabs - your guilds with the region's people, court and law, the gods and temples,
// the knightly orders, the covens and clans, the notable people - every row a faction the game already tracks, its
// reputation read as a rank word (or the raw number). The id lists and the rank ladders are the mod's, verbatim.

import { modSetting } from './modSettings.js';
import { affiliations } from './affiliations.js';
import { getReputation } from './faction/factionRep.js';
import { localizedText, formatText } from './textManager.js';

export const VENDOR = 'affiliations-plus';
export const affiliationsPlusOn = () => modSetting(VENDOR, 'Enabled') === true;
export const useRawNumbers = () => modSetting(VENDOR, 'ReputationDisplay.useRawNumbers') === true;

const ladder = (steps, zero, below, unknown = 'Unknown Rank') => (rep) => {
  const r = Number(rep);
  if (!Number.isFinite(r)) return unknown;
  for (const [min, word, inclusive] of steps) if (inclusive ? r >= min : r > min) return word;
  if (r === 0) return zero;
  for (const [max, word] of below) if (r < max) return word;
  return unknown;
};
/** GetReputationRankString (IL_2980). */
export const reputationRank = ladder(
  [[100, 'Kindred', true], [80, 'Revered'], [60, 'Esteemed'], [40, 'Honored'], [20, 'Admired'], [10, 'Respected'], [0, 'Dependable']],
  'Common Citizen', [[-80, 'Hated'], [-60, 'Pond Scum'], [-40, 'Villain'], [-20, 'Criminal'], [-10, 'Scoundrel'], [0, 'Undependable']]);
/** GetLegalReputationRankString (IL_2a28). */
export const legalRank = ladder(
  [[80, 'Revered'], [60, 'Esteemed'], [40, 'Honored'], [20, 'Admired'], [10, 'Respected'], [0, 'Dependable']],
  'Unremarkable', [[-100, 'Public Enemy No. 1'], [-80, 'Hated'], [-60, 'Pond Scum'], [-40, 'Villain'], [-20, 'Criminal'], [-10, 'Scoundrel'], [0, 'Sketchy']]);
/** GetKnightlyReputationRankString (IL_2ad0). */
export const knightlyRank = ladder(
  [[100, 'Honorary Knight', true], [80, 'Revered'], [60, 'Honored'], [40, 'Admired'], [20, 'Respected'], [10, 'Dependable'], [0, 'Unremarkable']],
  'Civilian', [[-100, 'Sworn Enemy'], [-80, 'Hated'], [-60, 'Pond Scum'], [-40, 'Villain'], [-20, 'Criminal'], [-10, 'Scoundrel'], [0, 'Trifling']]);
/** GetReligiousReputationRankString (IL_2b84). */
export const religiousRank = ladder(
  [[100, 'Messiah', true], [80, 'Exalted'], [60, 'Revered'], [40, 'Honored'], [20, 'Accepted'], [10, 'Respected'], [0, 'Acknowledged']],
  'Ambivalent', [[-100, 'Fatwah Issued'], [-80, 'Pariah'], [-60, 'Condemned'], [-40, 'Disgusted'], [-20, 'Sinful'], [-10, 'Displeased'], [0, 'Ignored']]);
/** GetCovenAndClanReputationRankString (IL_2c38). */
export const covenClanRank = ladder(
  [[100, 'Blood Relative', true], [80, 'Clankin'], [60, 'Wise One'], [40, 'Trusted Agent'], [20, 'Accepted'], [10, 'Acknowledged'], [0, 'Unremarkable']],
  'Outsider', [[-100, 'Anathema'], [-80, 'Kinkiller'], [-60, 'Loathed'], [-40, 'Despised'], [-20, 'Fresh Meat'], [-10, 'Displeased'], [0, 'Ignored']]);

export const TABS = Object.freeze(['guilds', 'religious', 'knights', 'covens', 'notable']);
const RANK_OF = Object.freeze({ guilds: reputationRank, notable: reputationRank, knights: knightlyRank, covens: covenClanRank, religious: religiousRank });

/** GetLocalReputation (IL_0824): the regions whose people and court FACTION.TXT names apart from the region. */
export const SPECIAL_REGIONS = Object.freeze({
  "Alik'r Desert": [590, 509], 'Dragontail Mountains': [507, 506], 'Wrothgarian Mountains': [504, 503],
  'Orsinium Area': [599, 598], 'Isle of Balfiera': [198, 244],
});
export const CLASS_IDS = Object.freeze([510, 60, 61, 802, 512, 511, 514]);
export const AEDRA_IDS = Object.freeze([21, 22, 24, 25, 26, 27, 29, 33, 35]);
export const DAEDRA_IDS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
export const TEMPLE_ORDER_IDS = Object.freeze([82, 83, 84, 85, 88, 89, 90, 91, 92, 93, 94, 95, 98, 99, 106, 107]);
export const EIGHT_GROUPS = Object.freeze([
  ['Akatosh', [473, 474, 475, 247]], ['Arkay', [453, 454, 455, 456, 241]], ['Dibella', [485, 487, 488, 250]],
  ['Julianos', [480, 481, 482, 249]], ['Kynareth', [496, 497, 498, 254]], ['Mara', [468, 469, 470, 245]],
  ['Stendarr', [490, 491, 492, 252]], ['Zenithar', [462, 463, 464, 243]],
]);
export const KNIGHT_ORDER_IDS = Object.freeze([408, 409, 410, 411, 412, 413, 414, 415, 416, 417, 418]);
export const KNIGHT_GROUP_IDS = Object.freeze([845, 846, 847, 848]);
export const VAMPIRE_CLAN_IDS = Object.freeze([150, 151, 152, 153, 154, 155, 156, 157, 158]);
export const WITCH_COVEN_IDS = Object.freeze([419, 420, 421, 422, 423, 424, 425, 426, 427, 428, 429, 430, 431, 432]);
export const NOTABLE_GROUPS = Object.freeze([
  ['High Rock', [364, 365, 367, 377, 501, 360, 366, 303, 500, 363, 371, 361, 362, 401, 400, 402, 404, 359, 403, 390, 391, 392, 393, 394, 395, 397, 398, 396, 375, 378, 357]],
  ['Hammerfell', [380, 381, 382, 383, 386, 387, 301, 302, 385, 379, 405, 406, 407, 355]],
  ['Mages Guild', [40, 68, 369, 376]],
  ['Thieves Guild', [42, 373, 399, 374, 388, 389]],
  ['The Blades', [129, 352, 351]],
  ['Mysterious Forces', [305, 306, 353, 354, 356, 108]],
]);

const NO_GUILDS_TEXT = 'You do not belong to any guilds or groups.';
const FOUR = Object.freeze(['Reputation', 'Allied To:', 'Enemy Of:']);

const title = (text) => ({ kind: 'title', cells: [text] });
const header = (...cells) => ({ kind: 'header', cells });
const row = (...cells) => ({ kind: 'row', cells });

/**
 * @typedef {{ dict: Map<number, { name?: string, ally1?: number, enemy1?: number }>, rep: (id: number) => number,
 *   regionName?: string|null, legalRep?: number|null, raw?: boolean, lookupId?: (name: string) => number }} Facts
 */

/** PopulateTokens (IL_2668): a row per id the dictionary holds - the name, its rank or raw number, and in four columns
 *  the first ally's and the first enemy's names. */
export function populateRows(ids, tab, f, fourColumns) {
  const rank = RANK_OF[tab] ?? reputationRank;
  const out = [];
  for (const id of ids) {
    const fac = f.dict.get(id);
    if (!fac) continue;
    const rep = f.rep(id);
    const word = f.raw ? String(rep) : rank(rep);
    if (!fourColumns) { out.push(row(fac.name ?? '', word)); continue; }
    const ally = f.dict.get(fac.ally1 ?? -1)?.name ?? '';
    const enemy = f.dict.get(fac.enemy1 ?? -1)?.name ?? '';
    out.push(row(fac.name ?? '', word, ally, enemy));
  }
  return out;
}

/** GetGuildMemberships (IL_0668) + GetLocalReputation + GetClassReputations: the first tab. `book` is the port's
 *  affiliations rows (systems/affiliations.js) - the mod reads the same GuildManager memberships. */
export function guildsTab(f, book) {
  const out = [header(localizedText('affiliation', 'Affiliation'), localizedText('rank', 'Rank'))];
  if (!book.length) out.push(row(NO_GUILDS_TEXT));
  for (const a of book) out.push(row(a.affiliation, formatText(localizedText('affiliationFormatString', '{0} (rep:{1})'), a.title, a.rep)));
  out.push(header('Local Reputation', 'Reputation'));
  const region = f.regionName ?? null;
  if (region != null) {
    const special = SPECIAL_REGIONS[region];
    const ids = special ?? [f.lookupId?.(`People of ${region}`) ?? -1, f.lookupId?.(`Court of ${region}`) ?? -1];
    for (const id of ids) {
      const fac = id > 0 ? f.dict.get(id) : null;
      if (!fac) continue;
      const rep = f.rep(id);
      out.push(row(fac.name ?? '', f.raw ? String(rep) : reputationRank(rep)));
    }
    if (f.legalRep != null) out.push(row('Legal Standing', f.raw ? String(f.legalRep) : legalRank(f.legalRep)));
  }
  out.push(header('Class Reputation', 'Reputation'));
  out.push(...populateRows(CLASS_IDS, 'guilds', f, false));
  return out;
}

/** GetReligiousReputations (IL_0ce8). */
export function religiousTab(f) {
  const out = [title('The Gods'), header('Aedra', 'Opinion of You'), ...populateRows(AEDRA_IDS, 'religious', f, false),
    header('Daedra', 'Opinion of You'), ...populateRows(DAEDRA_IDS, 'religious', f, false),
    title('Temple Orders'), header('Order', ...FOUR), ...populateRows(TEMPLE_ORDER_IDS, 'religious', f, true),
    title('Groups of the Eight')];
  for (const [god, ids] of EIGHT_GROUPS) out.push(header(god, 'Reputation'), ...populateRows(ids, 'religious', f, false));
  return out;
}

/** GetKnightsTokens (IL_41fc). */
export const knightsTab = (f) => [header('Knightly Order', ...FOUR), ...populateRows(KNIGHT_ORDER_IDS, 'knights', f, true),
  header('Knight Order Groups', 'Reputation'), ...populateRows(KNIGHT_GROUP_IDS, 'knights', f, true)];

/** GetCovensAndClansReputations (IL_3528). */
export const covensTab = (f) => [header('Vampire Clans', ...FOUR), ...populateRows(VAMPIRE_CLAN_IDS, 'covens', f, true),
  header('Witch Covens', ...FOUR), ...populateRows(WITCH_COVEN_IDS, 'covens', f, true)];

/** GetNotablePeopleTokens (IL_37c0). */
export function notableTab(f) {
  const out = [];
  for (const [group, ids] of NOTABLE_GROUPS) out.push(title(group), header('Person', ...FOUR), ...populateRows(ids, 'notable', f, true));
  return out;
}

/** The five tabs, in the window's order, over the player's own faction store. */
export function affiliationsPlusTabs(entity, { regionName = null, legalRep = null, raw = useRawNumbers(), lookupId = null, now = null, online = false } = {}) {
  const store = entity?.factionRep;
  const dict = store?.dict ?? new Map();
  const f = { dict, rep: (id) => (store ? getReputation(store, id) : 0), regionName, legalRep, raw, lookupId: lookupId ?? ((name) => [...dict.values()].find((x) => x.name === name)?.id ?? -1) };
  const book = affiliations(entity, { now, online });
  return [
    { id: 'guilds', title: 'Guilds', rows: guildsTab(f, book) },
    { id: 'religious', title: 'Religious', rows: religiousTab(f) },
    { id: 'knights', title: 'Knights', rows: knightsTab(f) },
    { id: 'covens', title: 'Covens & Clans', rows: covensTab(f) },
    { id: 'notable', title: 'Notable People', rows: notableTab(f) },
  ];
}
