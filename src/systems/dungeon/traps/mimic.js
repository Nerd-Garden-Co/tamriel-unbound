// Dungeon Traps 1.2.1 (GoatBoy-11) - Mimic.cs: the mimic as a foe row (ID 2848, the two Mimic/ csv tables restated),
// where it stands when a chest wakes, its voice (its own three cries, or DFU's bear sounds) and the treasure it
// leaves. The foe row itself is MB-F's table line; this is the mod's data and the trap's side of it.
import { mimicArchive, MIMIC_CORPSE_RECORD, MIMIC_SOUNDS } from './textures.js';
import { shrinkTreasure } from './containers.js';
import { randomOf } from './random.js';

export const MIMIC_ID = 2848;
export const MIMIC_HURT_EVERY = 0.6;

/** Mimic.Enemy(): DungeonTrapsMimic.mdb.csv as the mod registers it when DEX is not on. */
export const mimicEnemy = (mimicTextures = 1) => Object.freeze({
  id: MIMIC_ID, name: 'Mimic', behaviour: 'General', affinity: 'Darkness', team: 'Magic', group: 'Animals',
  maleTexture: mimicArchive(mimicTextures), femaleTexture: mimicArchive(mimicTextures), corpseTexture: { archive: mimicArchive(mimicTextures), record: MIMIC_CORPSE_RECORD },
  hasIdle: true, canOpenDoors: false, moveSound: 133, barkSound: MIMIC_SOUNDS.main, attackSound: 129, parrySounds: false, minMetalToHit: 'None',
  minDamage: 6, maxDamage: 18, minHealth: 40, maxHealth: 90, level: 8, armorValue: 4, mapChance: 0, lootTableKey: '', weight: 400, soulPts: 3000,
  primaryAttackAnimFrames: [0, 1, 2, -1, 3, 4],
});
/** Mimic.Career(): DungeonTrapsMimic.cdb.csv. */
export const MIMIC_CAREER = Object.freeze({ name: 'Mimic', hitPointsPerLevel: 10, strength: 75, intelligence: 20, willpower: 60, agility: 35, endurance: 80, personality: 10, speed: 45, luck: 50, paralysis: 'Immune', poison: 'Resistant' });

/** Mimic.Spawn: a hostile mimic stood on the chest's floor, its feet 0.05 m up. */
export const mimicStand = (floor, halfHeight = 0.8) => [floor[0], floor[1] + halfHeight + 0.05, floor[2]];

/** MimicVoice: the cries by health (its own voice) or DFU's bear bark alone (vanilla). */
export function mimicVoiceStart(mimic, vanilla) {
  mimic.vanilla = vanilla; mimic.lastHealth = mimic.health; mimic.nextHurt = 0; mimic.dead = false;
  return { sound: vanilla ? 'EnemyBearBark' : MIMIC_SOUNDS.main, bark: vanilla ? 'EnemyBearBark' : MIMIC_SOUNDS.main };
}
export function mimicVoiceStep(mimic, now) {
  if (mimic.dead || mimic.vanilla) return null;
  if (mimic.health <= 0) { mimic.dead = true; return { sound: MIMIC_SOUNDS.death, atPoint: true }; }
  let out = null;
  if (mimic.health < mimic.lastHealth && now >= mimic.nextHurt) { out = { sound: MIMIC_SOUNDS.hurt }; mimic.nextHurt = now + MIMIC_HURT_EVERY; }
  mimic.lastHealth = mimic.health;
  return out;
}

/** When the mimic dies, the treasure it sat on shows, a little less than an untouched chest holds. */
export const mimicTreasure = (items, seed) => shrinkTreasure(items, randomOf(seed));
