// MB-L4c phase 3 - the two effects' registration with the port's broker: HealHealthAreaMU and EnemyMageLightMU are
// keyed effects (no classic pair), so applySpell lands them through the keyed door and the cost table prices them off
// their own rows; a saved entry restores only while the pack is on (registerModEffectKind). The light's point light is
// composed here for the lamps channel from each caster's live entry - the colour is seeded by the caster's LoadID, so
// it is derived, never stored, and cached per caster.
import { registerKeyedEffect, registerModEffectKind, rollDuration } from '../../../systems/effects.js';
import { registerKeyedEffectCost } from '../../../systems/spellcost.js';
import { adoptLight } from '../../../render/lightId.js';
import { muOn } from './spawnHook.js';
import { muStream } from './rolls.js';
import { HEAL_AREA_PROPERTIES, MAGE_LIGHT_PROPERTIES, healAreaMagnitude, mageLightColor, mageLight, mageLightAddState } from './muEffects.js';

export const HEAL_HEALTH_AREA_MU_KIND = 'healHealthAreaMU';
export const ENEMY_MAGE_LIGHT_MU_KIND = 'enemyMageLightMU';
/** StartLight stands the light `Vector3.up` over the caster's transform (its centre). [IL_4ed3] */
export const MAGE_LIGHT_ABOVE_CENTRE = 1.0;

/** HealHealthAreaMU::MagicRound - one IncreaseHealth of its own roll, no saving throw (the mod's MagicRound bypasses GetMagnitude). [IL_4cec] */
export function healHealthAreaArm({ e, casterLevel, sinks, rolls, out, markInstant }) {
  const n = healAreaMagnitude(rolls, { magnitudeBaseMin: e.magnitudeBaseLow, magnitudeBaseMax: e.magnitudeBaseHigh, magnitudePlusMin: e.magnitudeLevelBase, magnitudePlusMax: e.magnitudeLevelHigh, magnitudePerLevel: Math.max(1, e.magnitudePerLevel ?? 1) }, casterLevel);
  if (n > 0) sinks.heal?.(n);
  markInstant(HEAL_HEALTH_AREA_MU_KIND);
  out.healed = (out.healed ?? 0) + Math.max(0, n);
  return n;
}

/** EnemyMageLightMU - a duration effect whose Start/Resume stand the light and End drops it; a second cast stacks its
 *  rounds onto the one burning (AddState), the mod's own merge rather than STACK-CAP's renew. [IL_4e65] */
export function enemyMageLightArm({ e, casterLevel, findInc, pushActive, out }) {
  const rounds = rollDuration(e, casterLevel);
  if (!(rounds > 0)) return 0;
  const inc = findInc((a) => a.kind === ENEMY_MAGE_LIGHT_MU_KIND);
  if (inc) inc.roundsRemaining = mageLightAddState(inc.roundsRemaining, rounds);
  else pushActive({ kind: ENEMY_MAGE_LIGHT_MU_KIND, effect: e, casterLevel, roundsRemaining: rounds });
  out.continuous++;
  return rounds;
}

/** The live light entry on an entity, if its rounds still burn. */
export const mageLightEntryOf = (entity) => (entity?.activeEffects ?? []).find((a) => a.kind === ENEMY_MAGE_LIGHT_MU_KIND && !a.ended && a.roundsRemaining > 0) ?? null;

/**
 * The lamps-channel lights of every caster whose light burns: one point light a metre over the caster's centre, the
 * mod's range, its seeded colour. `foes` = [{ id, entity, feet, centreOffset, loadId }]; `spellShadows` is the DFU
 * setting (EnableSpellShadows), carried as the light's `shadows` word for a renderer that casts them.
 */
export class MuMageLights {
  constructor() { this.colors = new Map(); }
  colorOf(id, loadId) {
    let c = this.colors.get(id);
    if (!c) { c = new Float32Array(mageLightColor(loadId, muStream)); this.colors.set(id, c); }
    return c;
  }
  forget(id) { this.colors.delete(id); }
  lights(foes, { spellShadows = false } = {}) {
    const out = [];
    for (const f of foes) {
      const entry = mageLightEntryOf(f.entity);
      if (!entry) continue;
      const light = mageLight(this.colorOf(f.id, f.loadId ?? null), spellShadows);
      const y = f.feet[1] + (f.centreOffset ?? 0) + light.offset[1];
      out.push(adoptLight({ x: f.feet[0] + light.offset[0], y, z: f.feet[2] + light.offset[2], range: light.range, color: light.color, shadows: light.shadows }, entry));
    }
    return out;
  }
}

/** The broker's dictionary: the two effects by key, their cost rows, and the "only while loaded" restore gate. */
export function registerMuEffects() {
  registerModEffectKind(HEAL_HEALTH_AREA_MU_KIND, muOn);
  registerModEffectKind(ENEMY_MAGE_LIGHT_MU_KIND, muOn);
  registerKeyedEffect(HEAL_HEALTH_AREA_MU_KIND, healHealthAreaArm);
  registerKeyedEffect(ENEMY_MAGE_LIGHT_MU_KIND, enemyMageLightArm);
  registerKeyedEffectCost(HEAL_HEALTH_AREA_MU_KIND, { skill: HEAL_AREA_PROPERTIES.magicSkill, magnitude: HEAL_AREA_PROPERTIES.magnitudeCosts });
  registerKeyedEffectCost(ENEMY_MAGE_LIGHT_MU_KIND, { skill: MAGE_LIGHT_PROPERTIES.magicSkill, duration: MAGE_LIGHT_PROPERTIES.durationCosts });
}
registerMuEffects();
