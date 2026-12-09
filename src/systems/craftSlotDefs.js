// @ts-check
// CRAFT-SLOT-DEFS — the slot definitions ONLY. A leaf: no import of lootRarity,
// craftSlots, professionLaw or anything with a cycle risk. Every module that names
// a slot or a product kind can import this with no dependency consequences.
//
// The module IS the definitions — slot arrays per product family and the kind→slots
// map. For the assembly engine (weighted tier, rarity roll), see craftSlots.js.

/** Material families the gather pipeline owns. */
export const MF = Object.freeze({
  METAL: 'metal', WOOD: 'wood', LEATHER: 'leather', CLOTH: 'cloth',
  GEM: 'gem', HERB: 'herb', FOOD: 'food', BONE: 'bone', STONE: 'stone',
});

/**
 * ONE SLOT: its id, the material family that fills it, a UI label and the
 * weight share in the assembly tier roll.
 * @typedef {{ id: string, family: string, label: string, weight: number }} SlotDef
 */

/** Blade weapons: dagger, shortsword, broadsword, sabre, longsword, katana, claymore, daikatana */
export const BLADE_SLOTS = /** @type {SlotDef[]} */ (Object.freeze([
  { id: 'blade', family: MF.METAL, label: 'Blade', weight: 0.35 },
  { id: 'guard', family: MF.METAL, label: 'Guard', weight: 0.15 },
  { id: 'hilt', family: MF.WOOD, label: 'Hilt', weight: 0.20 },
  { id: 'wrap', family: MF.LEATHER, label: 'Wrap', weight: 0.10 },
  { id: 'pommel', family: MF.METAL, label: 'Pommel', weight: 0.20 },
]));

/** Axe family: battleaxe, waraxe, hatchet */
export const AXE_SLOTS = /** @type {SlotDef[]} */ (Object.freeze([
  { id: 'head', family: MF.METAL, label: 'Head', weight: 0.40 },
  { id: 'haft', family: MF.WOOD, label: 'Haft', weight: 0.40 },
  { id: 'binding', family: MF.LEATHER, label: 'Binding', weight: 0.20 },
]));

/** Hammer/mace family */
export const HAMMER_SLOTS = /** @type {SlotDef[]} */ (Object.freeze([
  { id: 'head', family: MF.METAL, label: 'Head', weight: 0.45 },
  { id: 'haft', family: MF.WOOD, label: 'Haft', weight: 0.35 },
  { id: 'grip', family: MF.LEATHER, label: 'Grip', weight: 0.20 },
]));

/** Spear/pole family */
export const POLE_SLOTS = /** @type {SlotDef[]} */ (Object.freeze([
  { id: 'tip', family: MF.METAL, label: 'Tip', weight: 0.30 },
  { id: 'shaft', family: MF.WOOD, label: 'Shaft', weight: 0.35 },
  { id: 'binding', family: MF.LEATHER, label: 'Binding', weight: 0.15 },
  { id: 'butt', family: MF.METAL, label: 'Butt', weight: 0.20 },
]));

/** Bow */
export const BOW_SLOTS = /** @type {SlotDef[]} */ (Object.freeze([
  { id: 'stave', family: MF.WOOD, label: 'Stave', weight: 0.50 },
  { id: 'string', family: MF.CLOTH, label: 'String', weight: 0.30 },
  { id: 'grip', family: MF.LEATHER, label: 'Grip', weight: 0.20 },
]));

/** Plate armour */
export const PLATE_SLOTS = /** @type {SlotDef[]} */ (Object.freeze([
  { id: 'plate', family: MF.METAL, label: 'Plate', weight: 0.50 },
  { id: 'liner', family: MF.CLOTH, label: 'Liner', weight: 0.25 },
  { id: 'fittings', family: MF.METAL, label: 'Fittings', weight: 0.25 },
]));

/** Chain armour */
export const CHAIN_SLOTS = /** @type {SlotDef[]} */ (Object.freeze([
  { id: 'mesh', family: MF.METAL, label: 'Mesh', weight: 0.50 },
  { id: 'backing', family: MF.CLOTH, label: 'Backing', weight: 0.25 },
  { id: 'fasteners', family: MF.LEATHER, label: 'Fasteners', weight: 0.25 },
]));

/** Leather armour */
export const LEATHER_SLOTS = /** @type {SlotDef[]} */ (Object.freeze([
  { id: 'hide', family: MF.LEATHER, label: 'Hide', weight: 0.50 },
  { id: 'straps', family: MF.LEATHER, label: 'Straps', weight: 0.25 },
  { id: 'lining', family: MF.CLOTH, label: 'Lining', weight: 0.25 },
]));

/** Shields */
export const SHIELD_SLOTS = /** @type {SlotDef[]} */ (Object.freeze([
  { id: 'face', family: MF.METAL, label: 'Face', weight: 0.40 },
  { id: 'core', family: MF.WOOD, label: 'Core', weight: 0.35 },
  { id: 'grip', family: MF.LEATHER, label: 'Grip', weight: 0.25 },
]));

/** Tools: axe, pickaxe, sickle, spade, knife */
export const TOOL_SLOTS = /** @type {SlotDef[]} */ (Object.freeze([
  { id: 'head', family: MF.METAL, label: 'Head', weight: 0.50 },
  { id: 'haft', family: MF.WOOD, label: 'Haft', weight: 0.30 },
  { id: 'binding', family: MF.LEATHER, label: 'Binding', weight: 0.20 },
]));

/** Armour by kind. */
export const ARMOR_SLOTS = Object.freeze({
  plate: PLATE_SLOTS, chain: CHAIN_SLOTS, leather: LEATHER_SLOTS,
});

/** Product kind → slots. A forge window reads this to know how many slots to show. */
export const KIND_SLOTS = Object.freeze({
  weapon: BLADE_SLOTS, plate: PLATE_SLOTS, chain: CHAIN_SLOTS,
  leather: LEATHER_SLOTS, shield: SHIELD_SLOTS, tool: TOOL_SLOTS,
  axe: AXE_SLOTS, hammer: HAMMER_SLOTS, pole: POLE_SLOTS, bow: BOW_SLOTS,
});

/** The 4 crafted-tier names, in ascending order. */
export const CRAFT_TIERS_ASC = Object.freeze(['common', 'fine', 'superior', 'masterwork', 'exquisite']);