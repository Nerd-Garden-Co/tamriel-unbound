// @ts-check
// RARITY-TABLE — THE FULL LADDER IN ONE LEAF. No import of the ladder, so any system
// that colours, grades or picks a tint can read this without pulling every loot rule
// behind it. The one home: systems/loot/lootRarity.js RARITIES.
//
// DAY 1 — built and wired. The eleven tiers span drops, crafts and harvests:
//
//   common       #e9e4d9  paper-white          a dead rat's, plain stone
//   fine         #82c882  sage green           a well-made piece
//   magic        #6f9ee8  steel blue           a DFU magic item
//   superior     #40b0a0  teal                 a superior hand
//   rare         #e4c34f  gold                 a rare drop
//   masterwork   #e8a840  amber gold           a master's mark
//   legendary    #e07a2e  burnt orange         a legendary drop
//   exquisite    #d878e0  rich magenta         perfection
//   aetheric     #bfe8ff  pale blue-white      a boss's sigil set
//   artifact     #b57bee  violet               DFU's artifacts
// gilded #ff3b4a crimson red alone

export const TIER_LABELS = Object.freeze({
  common: 'Common', fine: 'Fine', magic: 'Magic', superior: 'Superior',
  rare: 'Rare', masterwork: 'Masterwork', legendary: 'Legendary',
  exquisite: 'Exquisite', aetheric: 'Aetheric', artifact: 'Artifact', gilded: 'Gilded',
});

/** The hex colour a tier wears on the enhanced sheet and in the tooltip. */
export const TIER_COLOURS = Object.freeze({
  common: '#e9e4d9', fine: '#82c882', magic: '#6f9ee8', superior: '#40b0a0',
  rare: '#e4c34f', masterwork: '#e8a840', legendary: '#e07a2e',
  exquisite: '#d878e0', aetheric: '#bfe8ff', artifact: '#b57bee', gilded: '#ff3b4a',
});

/** RGBA 0..1 cell tints for the native scroller (common has none). */
export const TIER_TINTS = Object.freeze({
  fine:       [0.40, 0.60, 0.42, 0.40],
  magic:      [0.22, 0.40, 0.80, 0.45],
  superior:   [0.18, 0.55, 0.50, 0.40],
  rare:       [0.80, 0.68, 0.18, 0.45],
  masterwork: [0.80, 0.55, 0.18, 0.45],
  legendary:  [0.85, 0.42, 0.10, 0.50],
  exquisite:  [0.72, 0.35, 0.78, 0.45],
  aetheric:   [0.62, 0.86, 1.00, 0.55],
  artifact:   [0.60, 0.35, 0.85, 0.50],
  gilded:     [1.00, 0.23, 0.29, 0.60],
});

/**
 * What rarity a material's harvest tier earns.
 * A Rough Stone (tier 1) is Common; a Gold Ore (tier 5) is Masterwork.
 * Called from profItems.js mintMaterialItem — the one seam where every
 * chopped log, mined vein and plucked herb becomes an inventory item.
 * @param {number} tier
 * @returns {keyof typeof TIER_LABELS}
 */
export function harvestTierToRarity(tier) {
  if (!Number.isFinite(tier) || tier < 3) return 'common';
  if (tier === 3) return 'fine';
  if (tier === 4) return 'superior';
  if (tier === 5) return 'masterwork';
  return 'exquisite';  // tier 6+
}

/** The ordered list every "for each rarity" loop walks. */
export const ALL_TIERS = Object.keys(TIER_LABELS);

/** The four rungs the drop ladder never rolls — a smith's, a harvest's. */
export const CRAFTED_TIERS = Object.freeze(['fine', 'superior', 'masterwork', 'exquisite']);
/** True when the rarity is one of the crafted-only four. */
export const isCraftedTier = (/** @type {string} */ t) => CRAFTED_TIERS.includes(t);