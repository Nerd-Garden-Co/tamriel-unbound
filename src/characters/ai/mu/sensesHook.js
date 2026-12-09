// MB-L4b phase 3 - the senses hook: EnemySensesEnhancement's three callbacks over the port's EnemyAI. The law is
// senses.js / vision.js; this file builds their views from the ai, the target and the lighting measure, and keeps the
// per-foe wariness and the light clock. The lighting is first-person-lighting's measureLight (MB-M's), consumed; the
// background point and the player-light ray are the host's raycasts (GetTargetBackground, CanSeePlayerLight).
import { measureLight, fplInputsFromRenderer } from '../../../combat/fplTint.js';
import { muFeature, tune } from './muTunables.js';
import { senseValues, noiseOf, canHearTarget, waryState, lightCheckDue } from './senses.js';
import { canSeeTarget, FALLBACK_LIGHTING, grayscale } from './vision.js';
import { ENTITY } from './tables.js';

/** GetLightingAtLocation / GetLightingOnEntity: the peer's measure at a point, flat grey without a renderer. [IL_0374, IL_03dc] */
export function muLightingAt(renderer, point) {
  const m = renderer ? fplInputsFromRenderer(renderer, point) : null;
  return m ? measureLight(point, m) : [...FALLBACK_LIGHTING];
}

/** GetTargetBackground's two ray ends: from the eye's third up to the target's, then on past it. [IL_41ec] */
export function backgroundRay(eyeFeet, eyeHeight, eyeCentre, targetFeet, targetHeight, targetCentre) {
  const from = [eyeFeet[0], eyeFeet[1] + eyeCentre + eyeHeight / 3, eyeFeet[2]];
  const to = [targetFeet[0], targetFeet[1] + targetCentre + targetHeight / 3.5, targetFeet[2]];
  const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  return { origin: to, dir: [d[0] / l, d[1] / l, d[2] / l] };
}
/** The point the background ray's hit stands at, a hundredth back toward the eye; zero when it hit nothing. */
export const backgroundPoint = (hit, dir) => (hit ? [hit[0] - dir[0] * 0.01, hit[1] - dir[1] * 0.01, hit[2] - dir[2] * 0.01] : [0, 0, 0]);

/** CanSeePlayerLight's reach: the torch's own range, the item's capacity, or 10 under a light spell; null when there is no light. [IL_42ff] */
export const PLAYER_LIGHT_MAX_DISTANCE = 20.0;
export const PLAYER_LIGHT_DEFAULT_RANGE = 10.0;
export const PLAYER_LIGHT_NO_LIGHT_COMPONENT = 2.0;
export const PLAYER_LIGHT_MARGIN = 2.0;
export function playerLightReach({ distance, torchFromItems, torchActive, torchLightRange, lightSourceCapacity, lightEffectActive, sightRadius }) {
  if (distance > PLAYER_LIGHT_MAX_DISTANCE) return null;
  let range = PLAYER_LIGHT_DEFAULT_RANGE;
  if (!torchFromItems) {
    if (!torchActive) return null;
    range = torchLightRange ?? PLAYER_LIGHT_NO_LIGHT_COMPONENT;
  } else if (lightSourceCapacity != null) range = lightSourceCapacity;
  else if (!lightEffectActive) return null;
  range -= PLAYER_LIGHT_MARGIN;
  return Math.min(sightRadius, range);
}

/** One foe's senses: its row, its wariness, the light clock. */
export class MuSenses {
  constructor(mobileId, dfuSightRadius) {
    this.values = senseValues(mobileId, dfuSightRadius);
    this.isWary = false;
    this.fieldOfView = this.values.fieldOfViewStandard;
  }
  /** Update's wariness half, each frame. [IL_3bcc] */
  update(detectedTarget, targetInSight) {
    const w = waryState({ detectedTarget, targetInSight, values: this.values });
    this.isWary = w.isWary;
    this.fieldOfView = w.fieldOfView;
    return w;
  }
  /** Update's light half: on its frame, with the player as target, the host's ray answered true re-detects the player there. [IL_3c11] */
  lightCheck(frameCount, targetIsPlayer, seesPlayerLight) {
    return lightCheckDue(frameCount) && targetIsPlayer && seesPlayerLight === true;
  }
  /** BlockedByIllusionEffect: the mod answers never - concealment is the vision law's alpha instead. [IL_3d62] */
  blockedByIllusionEffect() { return false; }
  /**
   * CanSeeTarget over the port's cone answer. `t` = { feet, velocity, entityType, isCrouching, invisible, blending,
   * shade, isCastingAnim, stealth, paperDollAverageColor, distanceToPlayer }; `light` = { onTarget, background };
   * `me` = { feet, dfuCanSee, team, lightSourceTemplate, dist }.
   */
  canSee(me, t, light, read = tune) {
    if (!muFeature('Vision', read)) return { seen: me.dfuCanSee, reason: me.dfuCanSee ? 'cone' : 'cone' };
    const d = [t.feet[0] - me.feet[0], t.feet[1] - me.feet[1], t.feet[2] - me.feet[2]];
    return canSeeTarget({
      distance: me.dist, dfuCanSee: me.dfuCanSee, sightAcuity: this.values.sightAcuity, isWary: this.isWary,
      stealth: Math.max(1, t.stealth ?? 1), entityType: t.entityType ?? ENTITY.EnemyMonster, isCrouching: t.isCrouching === true,
      directionToTarget: d, targetVelocity: t.velocity ?? [0, 0, 0],
      isAShade: t.shade === true, isInvisible: t.invisible === true, isBlending: t.blending === true, isCastingAnim: t.isCastingAnim === true,
      paperDollAverageColor: t.paperDollAverageColor ?? [...FALLBACK_LIGHTING],
      targetLighting: light.onTarget ?? [...FALLBACK_LIGHTING], backgroundLighting: light.background ?? [...FALLBACK_LIGHTING],
      team: me.team ?? 0, lightSourceTemplate: me.lightSourceTemplate ?? 0, targetDistanceToPlayer: t.distanceToPlayer ?? 99,
    });
  }
  /** CanHearTarget over the target's worn kit and gait. `t` = { equipped(slot), grounded, speed, stealth, acuteHearing, improvedAcuteHearing }. */
  canHear(dist, blockedByStaticGeometry, t, read = tune) {
    if (!muFeature('Hearing', read)) return null;
    const noise = noiseOf({ equipped: t.equipped ?? (() => null), grounded: t.grounded !== false, speed: t.speed ?? 0, stealth: t.stealth ?? 0 });
    return canHearTarget({ distanceToTarget: dist, hearingRadius: this.values.hearingRadius, blockedByStaticGeometry, noise, acuteHearing: t.acuteHearing === true, improvedAcuteHearing: t.improvedAcuteHearing === true });
  }
}

export { grayscale };
