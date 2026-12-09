// @ts-check
// RECIPE-MED-ALCHEMY — the two disciplines the ladder could not name before: MEDICAL
// (by-hand, non-magical healing) and ALCHEMY (retort, potions and poisons).
//
// The recipe shape mirrors net/recipeLaw.js's own (id, product, name, kind, family,
// profession, templateIndex, metal/wood, material, tier, rank, inputs, pattern, madeOf)
// so a profession window lists them beside the smith's and the carpenter's with no new
// reader. inputs is [key, n] of the gathering pipeline's own keys (p1:N herbs, plank:oak,
// leather:cured, food:*, metal:*/ingot:*), the same keys the Stores already hold.
//
// KNOWN vs DISCOVERED (the owner's direction: 99% of items craftable, but plenty
// hidden out of the gate): a recipe carries `discovered: false` when it must be FOUND
// (a schematic, a book, a guild's private note) before the station will show it. Every
// recipe without that field is KNOWN from the start. The field rides the record so a
// save persists which recipes a player has unlocked; recipeLaw.js recipeOpen gates on it.
//
// THE FINISHERS follow UO Outlands: a Greater heal is the SAME herbs as a Lesser, just
// more of them and a narrower mini-game band. The quality is the craft's, not the recipe's
// — every potion can roll Fine through Exquisite on the assembly ladder.

/** @param {number} n */
const herb = (n) => ({ p1: `p1:${n}`, p2: `p2:${n}` });

/** The plant-index set TUO seasons as herbs (net/nodeLaw HERB_TABLES) — a name, not a
 *  law: the real keys are p1:N / p2:N. See the raw table for the full map. */

/**
 * @typedef {{ id: string, name: string, kind: string, family: string, profession: string,
 *   templateIndex: number, ingredientir: string, tier: number, rank: number, inputs: {key:string,n:number}[],
 *   discovered?: false, pattern: string, madeOf: string }} Recipe
 */

/** The two by-hand disciplines. `station: 'hand'` caps the result at Fine and runs the
 *  simple hold-to-apply press, not the heat mini-game. `alchemy` needs a retort.
 * @param {{ id: string, name: string, templateIndex: number, inputs: ReadonlyArray<ReadonlyArray<string|number>>, tier?: number, rank?: number, discovered?: boolean, madeOf?: string }} cfg */
const med = ({ id, name, templateIndex, inputs, tier = 1, rank = 1, discovered, madeOf = '' }) => Object.freeze({
  id, product: id, name, kind: 'medical', family: 'medical', profession: 'medical',
  templateIndex, metal: null, wood: null, material: 0, tier, rank,
  ...(discovered === false ? { discovered: false } : {}),
  pattern: name, madeOf,
  inputs: Object.freeze(inputs.map(([key, n]) => Object.freeze({ key, n }))),
});
/** @param {{ id: string, name: string, base: string, agent: string, flux: string, templateIndex: number, tier?: number, rank?: number, discovered?: boolean, madeOf?: string }} cfg */
const alc = ({ id, name, base, agent, flux, templateIndex, tier = 1, rank = 1, discovered, madeOf = '' }) => Object.freeze({
  id, product: id, name, kind: 'potion', family: 'alchemy', profession: 'alchemy',
  templateIndex, metal: null, wood: null, material: 0, tier, rank,
  ...(discovered === false ? { discovered: false } : {}),
  pattern: name, madeOf,
  inputs: Object.freeze([[base, 1], [agent, 1], [flux, 1]].map(([key, n]) => Object.freeze({ key, n }))),
});

// Herb keys — DFU's PlantIngredients templates, the numbers the Stores already hold.
// (The table below is the DESIGNATION; the real template index per herb lives in nodeLaw
// HERB_TABLES. These are the p1/p2 indices the game already mints.)
const HERB = Object.freeze({
  antiseptic: 'p1:9',      // the clean herb that stops a wound festering
  comfrey: 'p1:10',        // the mend-herb for bones and bruises
  wake: 'p1:12',           // the stimulant herb
  nightshade: 'p1:14',     // the poison herb
  lavender: 'p1:16',       // the calm-gland herb
});

/** THE MEDICAL RECIPES — by hand, two ingredients, timed application. */
export const MEDICAL_RECIPES = Object.freeze([
  med({ id: 'bandage-field', name: 'Field Bandage', templateIndex: 760, tier: 1, rank: 1,
        madeOf: 'cloth and a clean herb', inputs: [['cloth:linen', 1], [HERB.antiseptic, 1]] }),
  med({ id: 'bandage-clean', name: 'Clean Bandage', templateIndex: 761, tier: 2, rank: 3,
        madeOf: 'bleached cloth and comfrey', inputs: [['cloth:linen', 2], [HERB.comfrey, 1]] }),
  med({ id: 'splint', name: 'Splint', templateIndex: 762, tier: 2, rank: 5,
        madeOf: 'a plank and a wrap', inputs: [['plank:pine', 1], ['cloth:linen', 1]] }),
  med({ id: 'salve-heal', name: 'Healing Salve', templateIndex: 763, tier: 2, rank: 5,
        madeOf: 'comfrey in tallow', inputs: [['fat:tallow', 1], [HERB.comfrey, 1]] }),
  med({ id: 'stimulant', name: 'Stimulant', templateIndex: 764, tier: 3, rank: 7,
        madeOf: 'the wake-herb in a draught', inputs: [['food:meat', 1], [HERB.wake, 1]] }),
  med({ id: 'poison-antidote', name: 'Antidote', templateIndex: 765, tier: 3, rank: 9,
        madeOf: 'lavender and a clean herb', inputs: [['herb:lavender', 1], [HERB.antiseptic, 1]] }),
]);

/** THE ALCHEMY RECIPES — retort, three wells (base + agent + flux). Poisons use oil as
 *  the base (weapon-applied); potions use water. */
export const ALCHEMY_RECIPES = Object.freeze([
  // UO Outlands: the same reagents, more of them, tighter band.
  alc({ id: 'potion-heal-lesser', name: 'Lesser Heal Potion', base: 'water:clean', agent: HERB.comfrey, flux: 'essence:mana', templateIndex: 770, tier: 1, rank: 1, madeOf: 'comfrey' }),
  alc({ id: 'potion-heal', name: 'Heal Potion', base: 'water:clean', agent: HERB.comfrey, flux: 'essence:mana', templateIndex: 771, tier: 2, rank: 4, madeOf: 'comfrey' }),
  alc({ id: 'potion-heal-greater', name: 'Greater Heal Potion', base: 'water:clean', agent: HERB.comfrey, flux: 'essence:mana', templateIndex: 772, tier: 4, rank: 8, madeOf: 'comfrey' }),
  alc({ id: 'potion-stamina', name: 'Stamina Draught', base: 'water:clean', agent: HERB.wake, flux: 'essence:mana', templateIndex: 773, tier: 2, rank: 3, madeOf: 'the wake-herb' }),
  alc({ id: 'potion-poison', name: 'Poison', base: 'oil:potent', agent: HERB.nightshade, flux: 'essence:mana', templateIndex: 774, tier: 3, rank: 6, madeOf: 'nightshade' }),
  alc({ id: 'potion-poison-greater', name: 'Greater Poison', base: 'oil:potent', agent: HERB.nightshade, flux: 'essence:mana', templateIndex: 775, tier: 5, rank: 9, madeOf: 'nightshade' }),
  alc({ id: 'potion-calm', name: 'Calm Balm', base: 'water:clean', agent: HERB.lavender, flux: 'essence:mana', templateIndex: 776, tier: 2, rank: 5, madeOf: 'lavender' }),
  // DISCOVERED — hidden until a schematic is found.
  alc({ id: 'potion-frenzy', name: 'Frenzy Draught', base: 'water:clean', agent: HERB.wake, flux: 'essence:blood', templateIndex: 777, tier: 6, rank: 10, discovered: false, madeOf: 'the wake-herb and blood' }),
  alc({ id: 'poison-paralytic', name: 'Paralytic', base: 'oil:potent', agent: HERB.nightshade, flux: 'essence:blood', templateIndex: 778, tier: 6, rank: 10, discovered: false, madeOf: 'nightshade and blood' }),
]);

/** Both disciplines together. */
export const MEDICAL_ALCHEMY_RECIPES = Object.freeze([...MEDICAL_RECIPES, ...ALCHEMY_RECIPES]);

/** A recipe that must be found before it will craft. */
export const recipeDiscovered = (r) => r?.discovered === false;
/** A recipe the station shows from the start (its rank notwithstanding). */
export const recipeKnown = (r) => !!r && !recipeDiscovered(r) && !r.later;