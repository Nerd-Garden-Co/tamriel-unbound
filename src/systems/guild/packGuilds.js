// @ts-check
// MB-G: A VENDOR PACK'S OWN GUILD - Harbinger451's Bards Guild (faction 1310,
// GGroup12) and Red Lantern (faction 1300, GGroup8), read off their shipped DLLs' IL (`vendor/<pack>/il/*.il.txt`)
// and carried as the pack's own row (`vendor/<pack>/Factions/<Guild>.json`), so the law here is ONE law and the two
// guilds are two rows.
//
// Both are DFU `Guild` subclasses: the base rank law stands whole (reputation and the high/low skill count), and the
// subclass adds ONE thing - A PERSONALITY CEILING. `CalculateNewRank` runs the base, then walks the rank DOWN while
// the character's PERMANENT Personality is under that rank's bar, and `IsEligibleToJoin` adds the rank-0 bar to the
// base test. Everything else the subclasses override - who may rest, who may be served - is a rank number a row.
//
// DIVERGENCE, pinned: both mods index `perReqs[newRank]` without testing newRank >= 0, so a character the BASE law
// expels (reputation below zero gives -1) throws IndexOutOfRangeException inside the mod. The port stops the walk at
// -1, as every other guild answers -1 for expulsion; a throw here would take the hall's scene down over a visit.

import { permanentSkillValue } from '../skills.js';

/** DFCareer.Stats - the index `GetPermanentStatValue` is called with; the two guilds both ask 5. */
export const PERSONALITY = 'personality';

/** The permanent value, as `permanentSkillValue` reads a skill: the base the save carries, never a worn fortify. */
export const permanentPersonality = (entity) => entity?.statOverrides?.[PERSONALITY] ?? entity?.stats?.[PERSONALITY] ?? 0;

/**
 * `CalculateNewRank`: the base rank walked down while Personality is under the rank's bar.
 * `baseRank` is what `guilds.js calculateNewRank` answered; -1 is expulsion and is answered as it comes.
 */
export function packRankByPersonality(minPersonality, baseRank, personality) {
  let rank = baseRank;
  while (rank >= 0 && personality < (minPersonality[rank] ?? 0)) rank--;
  return rank;
}

/** `IsEligibleToJoin`: the base test AND the rank-0 Personality bar. */
export const packJoinable = (minPersonality, baseEligible, personality) =>
  !!baseEligible && personality >= (minPersonality[0] ?? 0);

/** `TokensIneligible`: low skill by default, bad reputation under it, and a low Personality over both. */
export function packIneligibleReason(minPersonality, reputation, personality) {
  if (personality < (minPersonality[0] ?? 0)) return 'ineligibleLowPersonality';
  return reputation < 0 ? 'ineligibleBadRep' : 'ineligibleLowSkill';
}

/**
 * `CanAccessService`: a service the row names under `memberServices` is any member's, one under `serviceRanks` is
 * that rank and up, and anything else is refused - the subclasses' `default: return false`.
 */
export function packCanAccessService(guild, rank, service) {
  if (!(rank >= 0)) return false;
  if ((guild?.memberServices ?? []).includes(service)) return true;
  const need = guild?.serviceRanks?.[service];
  return Number.isInteger(need) && rank >= need;
}

/** A benefit the row gates on a rank (`canRest`, `hallAccessAnytime`, ...): null is "this guild never offers it". */
export function packBenefitAt(guild, rank, benefit) {
  const need = guild?.benefits?.[benefit];
  return Number.isInteger(need) && rank >= need;
}

/** `ReducedCureCost` / `ReducedIdentifyCost`: the price falls to 0 at the row's rank, and stands under it. */
export function packReducedCost(guild, rank, benefit, price) {
  return packBenefitAt(guild, rank, benefit) ? 0 : price;
}

/** The guild's skills as `guilds.js` reads them, and its training list, which the two mods keep equal. */
export const packGuildSkills = (guild) => Object.freeze([...(guild?.skills ?? [])]);

/** `CalculateNumHighLowSkills`' input, so a caller can count without the record - the pins read it. */
export const packPermanentSkills = (entity, guild) => packGuildSkills(guild).map((s) => permanentSkillValue(entity, s));
