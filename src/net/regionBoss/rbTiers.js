// @ts-check
// REGION BOSSES B0: the tier table. Rust declares the same names as contests.rboss.* tunables (region_boss/tiers.rs);
// this tree has no tunables reader, so the JS carries the defaults as constants the roster rows are written from.

/** The two tiers: the base foe's level band picks the tier, the tier makes the body. Flyers grow less (their billboard
 *  already rides Meaner Monsters' xml scale). */
export const RB_TIERS = Object.freeze({
  T1: Object.freeze({ baseLevelMax: 13, levelAdd: 8, levelFloor: 16, size: 2.4, sizeFlyer: 2.0, hpX: 12, dmgX: 3.0, armourAdd: -4, speed: 3.2, ttkS: 150, sharesMax: 64 }),
  T2: Object.freeze({ baseLevelMax: 99, levelAdd: 6, levelFloor: 22, size: 3.0, sizeFlyer: 2.4, hpX: 15, dmgX: 3.5, armourAdd: -6, speed: 3.4, ttkS: 180, sharesMax: 96 }),
});
export const RB_TIER_NAMES = Object.freeze(['T1', 'T2']);

/** The tier a base level belongs to. */
export const rbTierOfLevel = (level) => (level <= RB_TIERS.T1.baseLevelMax ? 'T1' : 'T2');
/** Bases the design lifts out of their level band: the Giant Scorpion's 15-25 bite is a lord's at level 12; a class foe
 *  has no table level and takes the floor's tier. */
export const RB_TIER_OVERRIDES = Object.freeze({ 20: 'T2', 145: 'T2' });
/** The tier a base takes: its override, else its level's band. */
export const rbTierOf = (base, level) => RB_TIER_OVERRIDES[base] ?? rbTierOfLevel(level ?? 0);

/** The boss's level from its base's: raised, never under the tier's floor. */
export const rbBossLevel = (tier, baseLevel) => Math.max(RB_TIERS[tier].levelFloor, (baseLevel ?? 0) + RB_TIERS[tier].levelAdd);

/** The size factor the body grows by (one more factor in exteriorFoes' billboard product). */
export const rbSizeOf = (tier, flyer) => (flyer ? RB_TIERS[tier].sizeFlyer : RB_TIERS[tier].size);
