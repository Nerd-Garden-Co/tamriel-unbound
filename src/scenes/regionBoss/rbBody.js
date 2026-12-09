// @ts-check
// REGION BOSSES B3: THE BODY - a roster row stood as one enlarged foe of its base MobileType, through the enlarging path
// the elite, the wild zone's foe and the Greater Giant already take (systems/eliteFoes.js promoteEliteFoe, systems/wild/
// wildZone.js applyWildFoe): the entity's health, damage scale and armour moved, a flag the billboard product reads one
// more size factor off (scenes/exteriorFoes.js batches). The adds are the row's kin at their own entry size. Pure but
// for applyRegionBossFoe, which writes the entity it is handed.
import { ENEMY_BASICS } from '../../characters/enemy/enemyBasics.js';
import { RB_TIERS } from '../../net/regionBoss/rbTiers.js';
import { RB_BODY } from '../../net/regionBoss/rbLaw.js';
import { RB_ADD_KIND_KEYS } from '../../net/regionBoss/rbWaves.js';

/**
 * The foe record a row makes - the pure half of the stand (the pins carry it for every row): what is multiplied, by
 * how much, and the body the brain measures from (RB_BODY, its tier's - the drawn size is the row's own).
 * @param {import('../../net/regionBoss/rbRoster.js').RbRow} row
 */
export function rbFoeRecordOf(row) {
  const T = RB_TIERS[row.tier] ?? RB_TIERS.T1;
  const basics = ENEMY_BASICS[row.base];
  const flyer = basics?.behaviour === 'Flying';
  const baseArmour = basics?.armorValue ?? 0;
  return {
    region: row.region, slot: row.slot, base: row.base, baseName: row.baseName, tier: row.tier, title: row.title, level: row.level,
    size: row.size, flyer, hpX: row.hpX, dmgX: row.dmgX, armourAdd: row.armourAdd, armour: baseArmour + row.armourAdd,
    hpRange: basics ? [basics.minHealth * row.hpX, basics.maxHealth * row.hpX] : [0, 0],
    speed: T.speed, body: { r: RB_BODY[row.tier]?.r ?? RB_BODY.T1.r, h: RB_BODY[row.tier]?.h ?? RB_BODY.T1.h },
    el: row.el ?? null, team: basics?.team ?? '',
    adds: row.kin.map((k) => ({ t: k.t, k: RB_ADD_KIND_KEYS.indexOf(k.k), size: k.size, level: ENEMY_BASICS[k.t]?.level ?? 0 })),
  };
}

/** One more factor in the billboard product (scenes/exteriorFoes.js batches): the boss's row size, an add's entry size. */
export const regionBossSize = (entity) => (entity?.regionBoss ? entity.regionBoss.size : entity?.regionBossAdd ? entity.regionBossAdd.size : 1);

export function applyRegionBossFoe(entity, row) {
  if (!entity || !row) return false;
  if (entity.regionBoss) return true;
  const rec = rbFoeRecordOf(row);
  entity.regionBoss = { region: rec.region, slot: rec.slot, tier: rec.tier, size: rec.size, title: rec.title, level: rec.level, el: rec.el };
  entity.maxHealth = Math.max(1, Math.round((entity.maxHealth || 1) * rec.hpX));
  entity.health = entity.maxHealth;
  entity.healthMult = (entity.healthMult ?? 1) * rec.hpX;
  const prior = Number.isFinite(entity.damageScale) && entity.damageScale > 0 ? entity.damageScale : 1;
  entity.damageScale = prior * rec.dmgX;
  if (Array.isArray(entity.armorValues)) entity.armorValues = entity.armorValues.map((v) => v + rec.armourAdd);
  entity.name = rec.title;
  return true;
}

/** An add stood from a wave row ([i, k, h, m, x, z, t, sz] - net/regionBoss/rbWaves.js): its kind, its size, its number. */
export function applyRegionBossAdd(entity, add) {
  if (!entity || !add) return false;
  if (entity.regionBossAdd) return true;
  entity.regionBossAdd = { i: add.i, k: add.k, size: add.sz > 0 ? add.sz : 1 };
  return true;
}
