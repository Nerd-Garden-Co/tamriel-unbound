// THE DRUGS' THREE LOOT HOOKS (DrugsLoot_*, off the IL) - Harbinger451's own procedure, Foraging's twin
// (systems/foraging/foragingLaw.js): PickOneOf a table decides only whether the item is an illegal or a legal drug,
// then RollDrugUsed over that side's codes - weights by POSITION in the rarity list (20, 25, 20, 25, 15, 20, 5, 10),
// so the legal pair weighs as Indulcet and Sursum do - and DetermineDrug names the template; each item
// AddItem(Back) into the shelf, the house container, the pile or the corpse.
import { pickOneOf } from '../foraging/foragingCore.js';
import { foragingItemCount } from '../foraging/foragingLaw.js';
import { dice100 } from '../../combat/formulas.js';
import { LOOT_CONTAINER_TYPES } from '../sceneCache.js';
import { BUILDING_TYPES } from '../../world/buildingNames.js';
import { DUNGEON_TYPES } from '../../formats/mapsFile.js';
import { isIllegalDrug } from './drugRows.js';

/** The <PrivateImplementationDetails> tables, by the first eight of their hash. */
export const DRUG_LOOT_TABLES = Object.freeze({
  pawn: Object.freeze([566, 567, 566, 566]),                                        // 895BB72E: the pawn shop's shelf
  alchemist: Object.freeze([566, 566, 567, 566, 567]),                              // 48BFD0F2: the alchemist's shelf
  eight: Object.freeze([560, 561, 562, 563, 564, 565, 566, 567]),                   // D02B0147: the palace, Crypt/Ruined Castle/Cemetery, the nightblade's corpse
  ten: Object.freeze([560, 561, 562, 563, 564, 565, 566, 566, 566, 567]),           // 4E1A3126: a house, the warrior's corpse
  nine: Object.freeze([560, 561, 562, 563, 564, 565, 566, 566, 566]),               // 5761595F: the strongholds
  fourteen: Object.freeze([560, 560, 561, 561, 562, 562, 563, 563, 564, 564, 565, 566, 567, 567]),   // BF2FF07D: the temple and coven, the mage's and orc shaman's corpse
  haunt: Object.freeze([560, 561, 562, 563, 564, 565, 566, 567, 567, 567]),         // 3F467BEC: the vampire haunt and laboratory
  orc: Object.freeze([560, 561, 562, 563, 564, 565, 566, 566, 567]),                // 622858D6: the orc's corpse
  vampire: Object.freeze([560, 561, 562, 563, 564, 565, 566, 567, 567]),            // C28AF7C0: the vampire's and lich's corpse
});
export const DRUG_CODES = Object.freeze({ illegal: Object.freeze([1, 2, 3, 4, 5, 6]), legal: Object.freeze([7, 8]) });   // C4E70AB3 and the inline pair
export const DRUG_RARITIES = Object.freeze([20, 25, 20, 25, 15, 20, 5, 10]);   // C9DB4B3C

/** DetermineDrug (IL_35ac): code 1-8 -> 560-567; anything else 0. */
export const determineDrug = (code) => (code >= 1 && code <= 8 ? 559 + code : 0);

/** RollDrugUsed (IL_3614): each code's INDEX weighed by the rarity at that index (Foraging's count law), one index
 *  drawn, its code answered; -1 from an empty list. */
export function rollDrugUsed(codes, luck, quality, rng) {
  const list = [];
  for (let i = 0; i < codes.length; i++) {
    const n = foragingItemCount(DRUG_RARITIES[i], luck, quality);
    for (let k = 0; k < n; k++) list.push(i);
  }
  if (list.length === 0) return -1;
  return codes[pickOneOf(list, rng)];
}

/** One item of a hook's loop: the table's pick names the side, the side's roll names the drug (and its group). */
export function drugLootItem(table, luck, quality, rng) {
  const picked = pickOneOf(table, rng);
  const illegal = isIllegalDrug(picked);
  if (!illegal && !((picked - 566) >>> 0 <= 1)) return null;
  const code = rollDrugUsed(illegal ? DRUG_CODES.illegal : DRUG_CODES.legal, luck, quality, rng);
  const templateIndex = determineDrug(code);
  return templateIndex ? { templateIndex, group: illegal ? 'Drugs' : 'UselessItems2' } : null;
}

/** DrugsLoot_OnLootSpawned (IL_2ca8): a shelf - the pawn shop's 0-1, the alchemist's 0-3 - or a house container:
 *  the palace 30% for 0-3, any other house 15% for 0-1. The table and the count; `quality` is the building's. */
export function drugContainerDraw({ containerType, buildingType }, rng) {
  const none = { table: DRUG_LOOT_TABLES.eight, count: 0 };
  if (containerType === LOOT_CONTAINER_TYPES.ShopShelves) {
    if (buildingType === BUILDING_TYPES.PawnShop) return { table: DRUG_LOOT_TABLES.pawn, count: Math.floor(rng() * 2) };
    if (buildingType === BUILDING_TYPES.Alchemist) return { table: DRUG_LOOT_TABLES.alchemist, count: Math.floor(rng() * 4) };
    return none;
  }
  if (containerType === LOOT_CONTAINER_TYPES.HouseContainers) {
    if (buildingType === BUILDING_TYPES.Palace) {
      if (!dice100(30, rng())) return none;
      return { table: DRUG_LOOT_TABLES.eight, count: Math.floor(rng() * 4) };
    }
    if (!dice100(15, rng())) return { table: DRUG_LOOT_TABLES.ten, count: 0 };
    return { table: DRUG_LOOT_TABLES.ten, count: Math.floor(rng() * 2) };
  }
  return none;
}

/** DrugsLoot_OnDungeonLootSpawned's switch over the location index (IL_3087). */
export const DRUG_DUNGEON_ARMS = Object.freeze(Object.fromEntries(/** @type {Array<[number[], { chance: number, max: number, table: readonly number[] }]>} */ ([
  [[DUNGEON_TYPES.Crypt, DUNGEON_TYPES.RuinedCastle, DUNGEON_TYPES.Cemetery], { chance: 10, max: 2, table: DRUG_LOOT_TABLES.eight }],
  [[DUNGEON_TYPES.OrcStronghold, DUNGEON_TYPES.HumanStronghold, DUNGEON_TYPES.BarbarianStronghold], { chance: 15, max: 3, table: DRUG_LOOT_TABLES.nine }],
  [[DUNGEON_TYPES.DesecratedTemple, DUNGEON_TYPES.Coven], { chance: 20, max: 4, table: DRUG_LOOT_TABLES.fourteen }],
  [[DUNGEON_TYPES.VampireHaunt, DUNGEON_TYPES.Laboratory], { chance: 25, max: 5, table: DRUG_LOOT_TABLES.haunt }],
]).flatMap(([types, arm]) => types.map((t) => [t, Object.freeze(arm)]))));

export function drugDungeonDraw(locationIndex, rng) {
  const arm = DRUG_DUNGEON_ARMS[locationIndex];
  if (!arm) return { table: [], count: 0 };
  if (!dice100(arm.chance, rng())) return { table: arm.table, count: 0 };
  return { table: arm.table, count: Math.floor(rng() * arm.max) };
}

/** DrugsLoot_OnEnemyDeath's two switches: a class by its career, a monster by its mobile id - the table and the
 *  counts list its count is PickOneOf'd from; null for a foe that carries none. */
export const CORPSE_ARMS = Object.freeze({
  class: Object.freeze({
    0: 'mage', 1: 'mage', 3: 'mage',                 // Mage, Spellsword, Sorcerer
    5: 'nightblade', 6: 'nightblade', 11: 'nightblade',   // Nightblade, Bard, Assassin
    7: 'thief', 8: 'thief', 10: 'thief',             // Burglar, Rogue, Thief
    13: 'warrior', 15: 'warrior', 16: 'warrior',     // Archer, Barbarian, Warrior
  }),
  monster: Object.freeze({ 7: 'orc', 12: 'orc', 21: 'shaman', 24: 'shaman', 28: 'vampire', 30: 'vampire', 32: 'vampire', 33: 'vampire' }),   // Orc, OrcSergeant, OrcShaman, OrcWarlord, Vampire, VampireAncient, Lich, AncientLich
});
export const CORPSE_TABLES = Object.freeze({
  mage: Object.freeze({ table: DRUG_LOOT_TABLES.fourteen, counts: Object.freeze([1, 1, 1, 1, 1, 1, 2, 2, 2, 3]) }),       // 05EB7C78
  nightblade: Object.freeze({ table: DRUG_LOOT_TABLES.eight, counts: Object.freeze([1, 1, 2, 2, 3]) }),                // 4AB512D8
  thief: Object.freeze({ table: DRUG_LOOT_TABLES.eight, counts: Object.freeze([2, 2, 2, 2, 3, 3, 3, 3, 3, 4]) }),      // 20F1931A
  warrior: Object.freeze({ table: DRUG_LOOT_TABLES.ten, counts: Object.freeze([1, 1, 1, 1, 2]) }),                    // 136224A6
  orc: Object.freeze({ table: DRUG_LOOT_TABLES.orc, counts: Object.freeze([1, 1, 1, 2]) }),                           // 3918F387
  shaman: Object.freeze({ table: DRUG_LOOT_TABLES.fourteen, counts: Object.freeze([1, 2, 2, 3]) }),                  // 4BF6AF29
  vampire: Object.freeze({ table: DRUG_LOOT_TABLES.vampire, counts: Object.freeze([1, 2, 2, 2, 3, 3]) }),             // 156A5D06
});
/** The corpse's chance: floor(5 x 1.0) for a class, floor(5 x 1.5) for a monster. */
export function drugCorpseDraw({ isClass, careerIndex }, rng) {
  const arm = isClass ? CORPSE_ARMS.class[careerIndex] : CORPSE_ARMS.monster[careerIndex];
  if (!arm) return null;
  const { table, counts } = CORPSE_TABLES[arm];
  const count = pickOneOf(counts, rng);
  const chance = Math.floor(5 * (isClass ? 1.0 : 1.5));
  return { table, count: dice100(chance, rng()) ? count : 0 };
}
