// @ts-check
// REGION BOSSES B3: THE SPOILS OF A FALLEN REGION BOSS - NO NEW GEAR MINTED (owner Q9): existing legendary/rare pieces
// through the gate's own makers (systems/gate/gateSpoils.js spoilsBase, the Loot Rarity ladder), gold by the boss's level,
// one gem of the boss grade - rolled from the receipt's seed on the drop table's own rows (systems/loot/dropRates.json
// rbossT1/rbossT2, the 8% law: one Legendary draw a clear landing on one of the pieces, the rest Rare; a stander one
// piece at the stood odds). Online the service rolls with its CSPRNG and answers the tiers (`draws`, S33's shape); the
// seed's draws are still spent so the pieces' looks stay the seed's. Pure: the same seed, level and world answer the
// same spoils.
import { seededRng } from '../wind/wind.js';
import { contestRates, clearTiers } from '../loot/dropRates.js';
import { spoilsBase, magicOrBetter } from '../gate/gateSpoils.js';
import { applyRarity, lastPass, socketPass, weaponSocketPass, techniquePass } from '../loot/lootRarity.js';
import { rollGem, BOSS_GEM_SOURCE } from '../gems.js';
import { RB_TIERS } from '../../net/regionBoss/rbTiers.js';

/** The table's row for a tier. */
export const rbContestKey = (tier) => (tier === 'T2' ? 'rbossT2' : 'rbossT1');
/** Gold a boss level (the design's GOLD_PER_LEVEL_T1/T2 - not among rbLaw's RB_ constants, so carried here beside the
 *  table they belong with), the seed varying it a fifth either way; a stander's share of it; the gems a dealer draws. */
export const RB_GOLD_PER_LEVEL = Object.freeze({ T1: 300, T2: 400 });
export const RB_STOOD_GOLD = 0.5;
export const RB_GEMS = 1;
/** The source the second piece is laddered at: a boss, at the tier's own level (T1 16, T2 22), a player's even luck. */
export const rbSpoilsSource = (tier) => ({ boss: true, tier: RB_TIERS[tier]?.levelFloor ?? RB_TIERS.T1.levelFloor, luck: 50 });

const graded = (item, tier, rolls) => { applyRarity(item, tier, rolls); item.isIdentified = true; return { item, tier: item.rarity ?? tier }; };

/**
 * THE SPOILS of one kill for one player: `{ gold, pieces: [{ item, tier }], gems }`. A dealer (`earned` 'dealt') draws
 * the row's `pieces` at the clear's tiers (the first Legendary at `legendary`, else Rare), then one Magic-or-better at
 * the boss's source; a stander (`stood`) the row's `stoodPieces` at `stoodLegendary`. Then the sockets' and the
 * technique's passes, as every boss's. `draws` the service's tiers (online), null for the table's own roll.
 * @param {number} seed the receipt's `c` @param {number} level the player's @param {'T1'|'T2'} tier
 * @param {'dealt'|'stood'} [earned] @param {{ pieces: ReadonlyArray<string> }|null} [draws] @param {number|null} [bossLevel] the row's (the gold's), the tier's floor unsaid
 */
export function rollRbSpoils(seed, level, tier, earned = 'dealt', draws = null, bossLevel = null) {
  const rolls = seededRng(seed >>> 0);
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  const T = tier === 'T2' ? 'T2' : 'T1';
  const rates = contestRates(rbContestKey(T));
  const dealt = earned !== 'stood';
  const bl = Math.max(RB_TIERS[T].levelFloor, Math.floor(Number(bossLevel) || 0));
  const gold = Math.round(RB_GOLD_PER_LEVEL[T] * bl * (0.8 + 0.4 * rolls()) * (dealt ? 1 : RB_STOOD_GOLD));
  const row = dealt ? rates : { pieces: rates.stoodPieces ?? 1, legendary: rates.stoodLegendary ?? rates.legendary };
  const pieces = clearTiers(rolls, row, draws).map((t) => graded(spoilsBase(lv, rolls), t, rolls));
  if (dealt) pieces.push(graded(spoilsBase(lv, rolls), magicOrBetter(rolls, rbSpoilsSource(T)), rolls));
  lastPass(pieces.map((p) => p.item), rolls);
  socketPass(pieces.map((p) => p.item), rolls);
  weaponSocketPass(pieces.map((p) => p.item), rolls);
  const gems = [];
  if (dealt) for (let i = 0; i < RB_GEMS; i++) { const g = rollGem(BOSS_GEM_SOURCE, rolls); if (g) gems.push(g); }
  techniquePass(pieces.map((p) => p.item), rolls);
  return { gold, pieces, gems };
}

/** The hoard as the spoils pool throws it (scenes/spoilsPool.js spew's `roll`): each piece, the gem, the gold. Pure.
 *  @param {number} seed @param {number} level @param {'T1'|'T2'} tier @param {'dealt'|'stood'} [earned] @param {{ pieces: ReadonlyArray<string> }|null} [draws] @param {number|null} [bossLevel] */
export function rbSpoilsList(seed, level, tier, earned = 'dealt', draws = null, bossLevel = null) {
  const s = rollRbSpoils(seed, level, tier, earned, draws, bossLevel);
  return [
    ...s.pieces.map((p) => ({ kind: 'item', item: p.item, tier: p.tier })),
    ...s.gems.map((g) => ({ kind: 'item', item: g, tier: 'common' })),
    { kind: 'gold', gold: s.gold, tier: 'common' },
  ];
}
/** The spoils pool's own keys and records (scenes/spoilsPool.js), apart from the gate's and the serpent's. */
export const RB_SPOILS_KEYS = Object.freeze({ store: 'rboss.spoils', day: 'rboss.spoilsDay' });
export const RB_SPOILS_RECORDS_MAX = 16;
/** The pool's day key for a kill: one spew a kill an account (the receipt's `k`, the fall's moment). */
export const rbSpoilsDay = (g, s, fellAt) => `rboss:${g}:${s}:${fellAt}`;
