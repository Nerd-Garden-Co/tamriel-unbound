// @ts-check
// every number of the construction law, G class -
// a piece's tier, its rank, its materials and its gold are the room's facts, the ruleset's offline and online. The
// Rust twin declares the same keys as netlaw.housing.construction.* in order. HOUSE-BAY's keys (placing, caps,
// upkeep, access) live in ../housingTunables.js; nothing is declared twice.
export const CONSTRUCTION_TUNABLES = Object.freeze({
  'housing.construction.enabled': 1,       // the construction law's switch (live behind the ruleset's own switch, no held id)
  'housing.tier.max': 3,                   // shell tiers T1..T3 (5.1 d)
  'housing.tier.rank.0': 0,                // the `building` rank a piece tier needs (5.3): 0 plain, 1 oak-grade, 2 fine, 3 stone/ornate, 4 the master's set
  'housing.tier.rank.1': 25,
  'housing.tier.rank.2': 50,
  'housing.tier.rank.3': 75,
  'housing.tier.rank.4': 100,
  'housing.buy.tierMult.1': 1,             // the gold path: the decor price x this by shell tier (5.4)
  'housing.buy.tierMult.2': 2,
  'housing.buy.tierMult.3': 4,
  'housing.buy.pieceMult.0': 1,            // ... and by piece tier
  'housing.buy.pieceMult.1': 1,
  'housing.buy.pieceMult.2': 2,
  'housing.buy.pieceMult.3': 4,
  'housing.buy.pieceMult.4': 8,
  'housing.servant.fee': 25000,            // the servant station's licence (Q11)
  'housing.servant.wage': 50,              // gold a fetch
  'housing.build.noGuests': 1,             // building mode refused while a guest is inside (RuneScape)
  'housing.remove.refundPct': 50,          // materials given back on a removal (the decor refund rule)
  'housing.hotspot.unlockTier': 3,         // the shell tier at which a type's upper-quartile hotspot set is open; below it the median, between them in step
  'housing.materials.plank.small': 2,      // planks a piece of the band takes
  'housing.materials.plank.medium': 4,
  'housing.materials.plank.large': 8,
  'housing.materials.nails.small': 2,
  'housing.materials.nails.medium': 4,
  'housing.materials.nails.large': 8,
  'housing.materials.cloth.bed': 2,        // bolts of cloth a bed takes besides its wood
  'housing.materials.stone.display': 4,    // stone blocks a stand, a pedestal or a hook takes (masonry)
  'housing.xp.perTier': 20,                // recipeLaw's CRAFT_XP_PER_TIER: a built piece raises `building` by this x (tier + 1)
});

let _over = null;
/** A number by its key; a test's overlay first. */
export function tune(key) {
  const v = _over?.[key] ?? CONSTRUCTION_TUNABLES[key];
  if (v === undefined) throw new Error(`housing.construction: no tunable ${key}`);
  return v;
}
/** Run `fn` with some keys overridden. */
export function withTune(overrides, fn) {
  const prev = _over;
  _over = { ...(prev ?? {}), ...overrides };
  try { return fn(); } finally { _over = prev; }
}
export const constructionOn = () => tune('housing.construction.enabled') === 1;
/** The `building` rank a piece tier needs. */
export const tierRank = (tier) => tune(`housing.tier.rank.${tier}`);
/** The highest piece tier a rank opens (0..4). */
export function topPieceTier(rank) {
  let top = -1;
  for (let t = 0; t <= 4; t++) if (rank >= tierRank(t)) top = t;
  return top;
}
