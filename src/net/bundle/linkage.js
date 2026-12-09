// @ts-check
// Linked owners: the holdings one person answers upkeep for are one holder's, whether or not an alliance was declared.
// The linkage is the account service's word, carried on the welcome; never an IP heuristic. This law only reads it.
import { upkeepDaily } from './charters.js';

/**
 * @typedef {{
 *   characters: Record<string, string>,
 *   guilds: Record<string, { officers: readonly string[] }>,
 *   holdings: Record<string, readonly number[]>,
 * }} Linkage
 * characters: character -> its account; guilds: guild -> its officer characters; holdings: holder (a character or a
 * guild) -> the weights of what it holds.
 */

/** @returns {Linkage} */
export const emptyLinkage = () => ({ characters: {}, guilds: {}, holdings: {} });

/** The owner a body answers to: a character's account; an account (or a stranger to the linkage) is its own. */
export const ownerOf = (l, who) => l.characters[who] ?? who;

/** An account's characters, sorted. */
export const charactersOf = (l, account) => Object.keys(l.characters).filter((c) => l.characters[c] === account).sort();

/** The accounts behind a holder: a character's one, a guild's officers' (each once, sorted); an unknown holder none. */
export function ownersOf(l, holder) {
  if (holder in l.characters) return [l.characters[holder]];
  const g = l.guilds[holder];
  if (!g) return [];
  return [...new Set(g.officers.map((c) => l.characters[c]).filter((a) => typeof a === 'string'))].sort();
}

/** Every holder linked to an account: its characters, then the guilds any of them officers; sorted within each. */
export function linkedHolders(l, account) {
  const guilds = Object.keys(l.guilds).filter((g) => l.guilds[g].officers.some((c) => l.characters[c] === account)).sort();
  return [...charactersOf(l, account), ...guilds];
}

/** The holders an account's upkeep is aggregated over: the linked ones and the declared allies, each ONCE. */
export function upkeepHolders(l, account, declared = []) {
  const seen = new Set();
  return [...linkedHolders(l, account), ...declared].filter((h) => !seen.has(h) && seen.add(h));
}

/** The weights those holders hold, holder by holder. */
export const upkeepWeights = (l, account, declared = []) => upkeepHolders(l, account, declared).flatMap((h) => [...(l.holdings[h] ?? [])]);

/** The day's upkeep an account answers for over its linked and declared holdings. */
export const upkeepLinked = (base, l, account, declared = []) => upkeepDaily(base, upkeepWeights(l, account, declared));
