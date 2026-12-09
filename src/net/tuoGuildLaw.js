// @ts-check
// Ported under the MIT licence, Copyright (c) 2026 Nerd-Garden-Co.
// TUO-GUILDS (Phase 0c): TUO-GUILDS'S GUILDS AS BOTH ENDS READ THEM - their factions, their names and what their halls
// ask for. Pure, with no import from the client's world, so the account service reads it as the client does
// (net/npcChapterLaw.js takes them onto the Roll and into the Chapters).
//
// The client's own module (systems/guild/tuoGuilds.js) adds the rest: the names in the player's language, the ranks'
// titles and the halls in the towns.

/** Each guild: its key, its faction (past every FACTION.TXT id), its English name, and the material families its
 *  chapters' hall writs ask for (nodeLaw.js; none asks for the region's whole table). In the order a town gives out
 *  its houses. */
export const TUO_GUILD_LAW = Object.freeze([
  Object.freeze({ key: 'adventurers', factionId: 2001, name: 'Adventurers Guild', families: Object.freeze(['metals', 'wood']) }),
  Object.freeze({ key: 'bards', factionId: 2002, name: "Bards' College", families: Object.freeze([]) }),
  Object.freeze({ key: 'cartographers', factionId: 2003, name: "Cartographers' Society", families: Object.freeze(['wood', 'stone']) }),
  Object.freeze({ key: 'merchants', factionId: 2004, name: "Merchants' League", families: Object.freeze(['metals', 'herbs', 'wood', 'stone']) }),
  Object.freeze({ key: 'hunters', factionId: 2005, name: "Hunters' Lodge", families: Object.freeze(['wood', 'herbs']) }),
  Object.freeze({ key: 'apothecaries', factionId: 2006, name: "Apothecaries' Guild", families: Object.freeze(['herbs']) }),
  Object.freeze({ key: 'artisans', factionId: 2007, name: "Artisans' Guild", families: Object.freeze(['metals', 'wood', 'stone']) }),
]);

/** Their factions, ascending. */
export const TUO_FACTIONS = Object.freeze(TUO_GUILD_LAW.map((g) => g.factionId).sort((a, b) => a - b));
/** @type {Map<number, (typeof TUO_GUILD_LAW)[number]>} */
const BY_FACTION = new Map(TUO_GUILD_LAW.map((g) => [g.factionId, g]));

/** Whether a faction id is one of the TUO guilds. */
export const isTuoFaction = (/** @type {unknown} */ id) => typeof id === 'number' && BY_FACTION.has(id);
/** A guild's law by its faction, or null. */
export const tuoLawOf = (/** @type {unknown} */ id) => (typeof id === 'number' ? BY_FACTION.get(id) ?? null : null);

/** Phase 1: the Adventurers Guild's faction, and its rank perk on a Company's costs - RENAME_RANK_OFF off a Company's
 *  new name for each rank its Captain holds in the guild (the Roll's rank, read by the service). */
export const ADVENTURERS_FACTION = 2001;
export const RENAME_RANK_OFF = 0.05;
export const companyRenameCost = (/** @type {number} */ full, /** @type {number} */ rank) =>
  Math.round(full * (1 - RENAME_RANK_OFF * Math.max(0, Math.min(9, Math.trunc(rank) || 0))));
