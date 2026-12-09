// Monster University 1.0.0 (DunnyOfPenwick, MODS-PLAN row 41) - the mod's three constant tables, restated from the
// numbers its DLL carries. The bundle ships no sources, so each table was read out of the image's FieldRVA data by
// tools/monsterUniversityTables.py into vendor/monster-university/tables.json; this file is that JSON as frozen law
// and test/characters/ai/mu/muTables.test.js holds the two against each other so neither can drift.

/** Stats::CalculateStat reads float.MaxValue acuity as "always sees" - the bat's echolocation. [IL_3e22] */
export const SIGHT_PERFECT = 3.4028234663852886e38;

/** DaggerfallStats order: strength, intelligence, willpower, agility, endurance, personality, speed, luck. */
export const STAT_COUNT = 8;
/** Skills the mod walks for a monster, 0..34 inclusive. [IL_0fe7] */
export const SKILL_COUNT = 35;

/** Skills enum members the law names. */
export const SKILL = Object.freeze({ Stealth: 16, ShortBlade: 28, LongBlade: 29, HandToHand: 30, Axe: 31, BluntWeapon: 32, Archery: 33 });
/** EquipSlots members the law names. */
export const SLOT = Object.freeze({ Head: 12, RightArm: 13, LeftArm: 15, ChestArmor: 18, RightHand: 19, Gloves: 20, LeftHand: 21, LegsArmor: 23, Feet: 26 });
/** ItemGroups members the law names. */
export const GROUP = Object.freeze({ Armor: 2, Weapons: 3 });
/** EntityTypes members the law names. */
export const ENTITY = Object.freeze({ Player: 1, EnemyMonster: 4, EnemyClass: 5 });

/** Stats::classStats - MobileEnemy.ID 128..145 (Mage..Knight) to the eight base stats. [IL_20ac] */
export const CLASS_STATS = Object.freeze(new Map([
  [128, [42, 60, 65, 45, 45, 50, 43, 50]],
  [129, [60, 50, 55, 50, 50, 40, 45, 50]],
  [130, [50, 60, 55, 50, 45, 40, 50, 50]],
  [131, [45, 60, 65, 45, 40, 50, 45, 50]],
  [132, [42, 60, 62, 45, 45, 50, 46, 50]],
  [133, [45, 55, 60, 65, 40, 40, 50, 45]],
  [134, [45, 55, 50, 55, 40, 60, 50, 45]],
  [135, [44, 44, 46, 62, 46, 50, 58, 50]],
  [136, [58, 40, 48, 62, 50, 48, 50, 44]],
  [137, [40, 39, 45, 65, 47, 50, 63, 51]],
  [138, [45, 47, 45, 58, 50, 47, 58, 50]],
  [139, [55, 45, 45, 60, 52, 45, 50, 48]],
  [140, [50, 45, 45, 62, 48, 42, 58, 50]],
  [141, [55, 43, 45, 60, 50, 44, 53, 50]],
  [142, [60, 45, 48, 55, 50, 45, 47, 50]],
  [143, [65, 40, 45, 50, 58, 42, 50, 50]],
  [144, [60, 44, 47, 57, 50, 45, 47, 50]],
  [145, [60, 45, 48, 50, 49, 58, 45, 45]],
].map(([k, v]) => [k, Object.freeze(v)])));

/** EnemySensesEnhancement::enemySenseValues - MobileEnemy.ID to
 *  [sightAcuity, fieldOfViewStandard, fieldOfViewWary, hearingRadius, sightRadius]. [IL_4408] */
export const SENSE_VALUES = Object.freeze(new Map([
  [0, [0.8, 270.0, 270.0, 24.0, 20.0]],
  [1, [2.7, 190.0, 220.0, 20.0, 30.0]],
  [2, [0.65, 160.0, 160.0, 30.0, 25.0]],
  [3, [SIGHT_PERFECT, 100.0, 100.0, 19.0, 16.0]],
  [4, [1.1, 190.0, 190.0, 26.0, 50.0]],
  [5, [1.45, 180.0, 180.0, 23.0, 75.0]],
  [6, [0.8, 210.0, 210.0, 26.0, 24.0]],
  [7, [1.1, 190.0, 220.0, 17.0, 50.0]],
  [8, [1.1, 190.0, 220.0, 16.0, 60.0]],
  [9, [1.2, 190.0, 220.0, 25.0, 80.0]],
  [10, [1.0, 190.0, 220.0, 16.0, 18.0]],
  [11, [0.6, 220.0, 220.0, 34.0, 40.0]],
  [12, [1.1, 190.0, 230.0, 17.0, 70.0]],
  [13, [1.0, 190.0, 220.0, 16.0, 50.0]],
  [14, [0.85, 260.0, 300.0, 27.0, 60.0]],
  [15, [SIGHT_PERFECT, 360.0, 360.0, 12.0, 12.0]],
  [16, [0.9, 190.0, 220.0, 14.0, 75.0]],
  [17, [0.65, 160.0, 260.0, 12.0, 25.0]],
  [18, [SIGHT_PERFECT, 190.0, 190.0, 15.0, 28.0]],
  [19, [SIGHT_PERFECT, 360.0, 360.0, 12.0, 14.0]],
  [20, [0.8, 220.0, 220.0, 27.0, 35.0]],
  [21, [1.1, 190.0, 220.0, 19.0, 45.0]],
  [22, [1.8, 190.0, 240.0, 25.0, 45.0]],
  [23, [SIGHT_PERFECT, 170.0, 170.0, 18.0, 33.0]],
  [24, [1.2, 190.0, 230.0, 20.0, 70.0]],
  [25, [3.8, 200.0, 210.0, 34.0, 75.0]],
  [26, [4.1, 200.0, 225.0, 32.0, 80.0]],
  [27, [2.8, 220.0, 240.0, 26.0, 60.0]],
  [28, [1.95, 190.0, 220.0, 27.0, 70.0]],
  [29, [4.8, 190.0, 220.0, 40.0, 70.0]],
  [30, [3.3, 190.0, 220.0, 38.0, 80.0]],
  [31, [6.2, 190.0, 220.0, 49.0, 90.0]],
  [32, [SIGHT_PERFECT, 360.0, 360.0, 15.0, 19.0]],
  [33, [SIGHT_PERFECT, 360.0, 360.0, 23.0, 26.0]],
  [34, [2.85, 200.0, 240.0, 32.0, 80.0]],
  [35, [0.85, 180.0, 200.0, 14.0, 35.0]],
  [36, [0.85, 180.0, 200.0, 14.0, 35.0]],
  [37, [0.85, 180.0, 200.0, 15.0, 35.0]],
  [38, [0.85, 180.0, 200.0, 14.0, 35.0]],
  [40, [3.15, 200.0, 240.0, 36.0, 90.0]],
  [41, [0.75, 190.0, 220.0, 28.0, 45.0]],
  [42, [0.8, 190.0, 220.0, 29.0, 40.0]],
  [256, [1.2, 190.0, 240.0, 18.0, 30.0]],
  [257, [1.7, 190.0, 220.0, 20.0, 25.0]],
  [258, [0.9, 220.0, 260.0, 17.0, 40.0]],
  [259, [0.95, 220.0, 260.0, 19.0, 55.0]],
  [260, [SIGHT_PERFECT, 100.0, 120.0, 20.0, 12.0]],
  [261, [1.2, 190.0, 220.0, 24.0, 70.0]],
  [262, [1.4, 190.0, 190.0, 29.0, 70.0]],
  [263, [1.35, 190.0, 210.0, 28.0, 70.0]],
  [264, [1.65, 180.0, 220.0, 28.0, 80.0]],
  [265, [1.65, 190.0, 220.0, 25.0, 40.0]],
  [266, [SIGHT_PERFECT, 360.0, 360.0, 11.0, 13.0]],
  [267, [1.2, 190.0, 190.0, 25.0, 45.0]],
  [268, [1.0, 190.0, 220.0, 16.0, 18.0]],
  [269, [0.9, 250.0, 280.0, 24.0, 50.0]],
  [270, [0.7, 180.0, 180.0, 14.0, 25.0]],
  [271, [1.3, 240.0, 240.0, 27.0, 35.0]],
  [272, [1.15, 180.0, 220.0, 23.0, 70.0]],
  [273, [SIGHT_PERFECT, 180.0, 180.0, 16.0, 25.0]],
  [274, [SIGHT_PERFECT, 140.0, 160.0, 13.0, 16.0]],
  [275, [SIGHT_PERFECT, 190.0, 210.0, 16.0, 60.0]],
  [276, [2.25, 180.0, 220.0, 30.0, 80.0]],
  [277, [1.5, 190.0, 220.0, 22.0, 65.0]],
  [278, [0.85, 260.0, 260.0, 26.0, 25.0]],
  [279, [0.9, 180.0, 210.0, 25.0, 55.0]],
  [280, [1.35, 190.0, 190.0, 27.0, 70.0]],
  [281, [0.5, 300.0, 300.0, 13.0, 11.0]],
  [282, [1.15, 180.0, 210.0, 18.0, 65.0]],
  [283, [2.8, 360.0, 360.0, 12.0, 28.0]],
  [284, [0.75, 170.0, 170.0, 14.0, 23.0]],
  [285, [1.5, 190.0, 230.0, 21.0, 50.0]],
  [286, [0.65, 170.0, 170.0, 17.0, 25.0]],
  [287, [1.7, 190.0, 230.0, 27.0, 70.0]],
  [288, [1.55, 190.0, 240.0, 23.0, 14.0]],
  [289, [0.95, 180.0, 180.0, 14.0, 15.0]],
  [290, [0.95, 180.0, 180.0, 14.0, 35.0]],
].map(([k, v]) => [k, Object.freeze(v)])));

/** EnemySensesEnhancement::armorSlots - the slots the noise law walks, in the mod's own order. [IL_4c02] */
export const ARMOR_SLOTS = Object.freeze([18, 26, 20, 12, 15, 23, 13]);
