// @ts-check
// HOUSE-BAY (HOUSING-DESIGN.md 12): THE CAPS as the owner set them - 3 houses a character (deeds + plots + freeholds;
// never a guild's hall or keep, never a lease, a camp or a ship), 1 long lease, 1 camp, 1 tower inside the houses; a guild's
// keep, towers and compound (a guild may raise any wilderness kind into its compound; a hall or a keep is a guild's alone). One judge every acquiring act asks before its own law (a deed's claim, a plot's claim, a
// placing, a lease) - the service counts, this answers.
import { HOUSING_TUNABLES as T } from './housingTunables.js';
import { HOUSE_KINDS, houseKindOk, kindCountsAsHouse } from './housingKinds.js';

/** What a character holds now, as the service counts it. */
export const EMPTY_HOLDINGS = Object.freeze({ houses: 0, leases: 0, camps: 0, towers: 0, guildKeeps: 0, guildTowers: 0, compound: 0 });

/**
 * AN ACQUISITION judged: `what` = 'house' (a deed, a plot's shell, a freehold of the kind), 'lease', 'camp'; `kind` the
 * house's kind; `guild` whether a guild acquires (its own counts). Answers the cap's word or ok with the count after.
 */
/** @param {any} [a] */
export function houseCapOk({ what = 'house', kind = 'cottage', guild = false, counts = EMPTY_HOLDINGS } = {}) {
  const c = { ...EMPTY_HOLDINGS, ...counts };
  if (what === 'lease') return c.leases >= T['housing.cap.leases'] ? { error: 'house-cap-lease' } : { ok: true, leases: c.leases + 1 };
  if (what === 'camp' || kind === 'camp') return c.camps >= T['housing.cap.camps'] ? { error: 'house-cap-camp' } : { ok: true, camps: c.camps + 1 };
  if (!houseKindOk(kind)) return { error: 'house-kind' };
  const row = HOUSE_KINDS[kind];
  if (row.guild && !guild) return { error: 'house-owner' };
  if (guild) {
    if (kind === 'keep' && c.guildKeeps >= T['housing.cap.keepsPerGuild']) return { error: 'house-cap-keep' };
    if (kind === 'tower' && c.guildTowers >= T['housing.cap.guildTowers']) return { error: 'house-cap-tower' };
    if (kind !== 'hall' && c.compound >= T['housing.guild.compoundMax']) return { error: 'house-cap-compound' };
    return { ok: true, compound: c.compound + (kind === 'hall' ? 0 : 1) };
  }
  if (kind === 'tower' && c.towers >= T['housing.cap.towers']) return { error: 'house-cap-tower' };
  if (kindCountsAsHouse(kind) && c.houses >= T['housing.cap.houses']) return { error: 'house-cap' };
  return { ok: true, houses: c.houses + (kindCountsAsHouse(kind) ? 1 : 0), towers: c.towers + (kind === 'tower' ? 1 : 0) };
}
/** The houses one account may hold at most: the per-character cap times its online characters (ACCOUNT-1's row; 5 by default). */
export const accountHousesMax = (onlineCharacters = 5) => T['housing.cap.houses'] * (Number.isSafeInteger(onlineCharacters) && onlineCharacters > 0 ? onlineCharacters : 5);
