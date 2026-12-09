// Monster University 1.0.0 - the two effects the DLL registers, off the IL: HealHealthAreaMU (the Healer's aura) and
// EnemyMageLightMU (a caster's own light). Their properties are what the effect broker is told; their rounds are law.
import { rangeF, rangeI } from './rolls.js';

/** DFU TargetTypes flags: ByTouch | SingleTargetAtRange | AreaAroundCaster | AreaAtRange. [IL_4c86] */
export const HEAL_AREA_PROPERTIES = Object.freeze({ key: 'Heal-Health-Area-MU', supportMagnitude: true, allowedTargets: 30, allowedElements: 16, magicSkill: 23, magnitudeCosts: Object.freeze([30, 42, 0]) });
/** CasterOnly, Magic, Illusion, a duration cost. [IL_4dc6-IL_4e18] */
export const MAGE_LIGHT_PROPERTIES = Object.freeze({ key: 'Enemy-MageLight-MU', supportDuration: true, allowedTargets: 1, allowedElements: 16, magicSkill: 24, durationCosts: Object.freeze([8, 40, 0]) });
export const MAGE_LIGHT_RANGE = 10.0;
export const MAGE_LIGHT_SEED_MOD = 1000;
export const MAGE_LIGHT_CHANNEL = Object.freeze([0.3, 1.0]);

/** HealHealthAreaMU::MagicRound - base roll plus the per-level roll times the caster's level over the step. [IL_4cec] */
export function healAreaMagnitude(next, settings, casterLevel) {
  const base = rangeI(next, settings.magnitudeBaseMin, settings.magnitudeBaseMax + 1);
  const plus = rangeI(next, settings.magnitudePlusMin, settings.magnitudePlusMax + 1);
  const steps = Math.trunc(casterLevel / settings.magnitudePerLevel);
  return base + plus * steps;
}

/** EnemyMageLightMU::StartLight's colour: white for a caster with no LoadID, else three draws off a stream seeded by LoadID % 1000. [IL_4ef5] */
export function mageLightColor(loadId, streamOf) {
  if (loadId == null) return [1, 1, 1];
  const next = streamOf(Number(loadId) % MAGE_LIGHT_SEED_MOD);
  return [rangeF(next, MAGE_LIGHT_CHANNEL[0], MAGE_LIGHT_CHANNEL[1]), rangeF(next, MAGE_LIGHT_CHANNEL[0], MAGE_LIGHT_CHANNEL[1]), rangeF(next, MAGE_LIGHT_CHANNEL[0], MAGE_LIGHT_CHANNEL[1])];
}

/** The light the effect stands a metre over its caster: point, range 10, shadows only with spell shadows on. [IL_4ed3-IL_4f96] */
export const mageLight = (color, spellShadows) => ({ color, range: MAGE_LIGHT_RANGE, shadows: spellShadows ? 2 : 0, offset: [0, 1, 0] });

/** AddState: a second cast of the light stacks its rounds onto the one burning. [IL_4e65] */
export const mageLightAddState = (rounds, incoming) => rounds + incoming;
