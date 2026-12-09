// Monster University 1.0.0 - EnemySensesEnhancement::CanSeeTarget off the IL: the mod's "advanced vision logic".
// DFU asks only whether a target is inside the cone with a clear line; this asks whether there is anything to SEE -
// how bright the target is, how far away, how fast it is crossing the eye, how well it blends into what is behind it.
// The lighting itself is first-person-lighting's measure (MonsterUniversityMod asks that mod for "entityLighting" and
// "locationLighting" and falls back to Color.gray when it is absent) - here that is MB-M's fplTint measureLight,
// consumed, never changed. [IL_3d70]
import { SIGHT_PERFECT, ENTITY, SKILL } from './tables.js';

/** MonsterUniversityMod's fallback when first-person-lighting is not loaded or not ready. [IL_037b] */
export const FALLBACK_LIGHTING = Object.freeze([0.5, 0.5, 0.5, 1]);
/** Anything this close is seen whatever the light. [IL_3d9d, IL_3e2c] */
export const ALWAYS_SEEN_DISTANCE = 1.0;
export const NEAR_SEEN_DISTANCE = 2.1;
/** A target crossing the eye is easier to catch than one coming straight on; ten degrees is the floor. [IL_3e4f] */
export const MIN_MOTION_ANGLE = 10.0;
export const MOTION_DIVISOR = 2.5;
/** A wary enemy looks harder: its threshold is divided by this. [IL_3e8d] */
export const WARY_ACUITY_GAIN = 1.5;
export const DISTANCE_DIVISOR = 35.0;
export const STEALTH_NUMERATOR = 1.5;
export const CROUCH_FACTOR = 0.8;
/** The shade's own near-black, and the flat grey every non-player entity is drawn as. [IL_3f07, IL_3f3b] */
export const SHADE_COLOR = Object.freeze([0, 0, 0, 0.12]);
export const ENTITY_COLOR = Object.freeze([0.3, 0.3, 0.3, 1.0]);
export const INVISIBLE_DIVISOR = 25.0;
export const BLENDING_DIVISOR = 10.0;
/** What is behind the target counts for a fifth of its own light. [IL_405a] */
export const BACKGROUND_SCALE = 0.2;
export const CONTRAST_DIVISOR = 4.0;
/** The lantern the player may carry; an ally within this range of one is not seen. [IL_3df1, IL_3e13] */
export const LANTERN_TEMPLATE = 269;
export const LANTERN_BLIND_RANGE = 4.5;
/** The team the lantern rule applies to. [IL_3dcc] */
export const LANTERN_BLIND_TEAM = 13;

const DEG2RAD = 0.01745329238474369;
/** UnityEngine.Color::grayscale. */
export const grayscale = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
const mulC = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2], (a[3] ?? 1) * (b[3] ?? 1)];
const scaleC = (c, k) => [c[0] * k, c[1] * k, c[2] * k, c[3] ?? 1];

/** Vector3.Angle in degrees, as Unity computes it (zero vectors give zero). */
export function angleBetween(a, b) {
  const la = Math.hypot(a[0], a[1], a[2]), lb = Math.hypot(b[0], b[1], b[2]);
  if (la === 0 || lb === 0) return 0;
  const d = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (la * lb);
  return Math.acos(Math.max(-1, Math.min(1, d))) * (180 / Math.PI);
}

/** The target's own colour before the light is laid on it. [IL_3ef8] */
export function targetBaseColor({ isAShade, entityType, paperDollAverageColor }) {
  if (isAShade) return [...SHADE_COLOR];
  if (entityType === ENTITY.Player) return [...(paperDollAverageColor ?? FALLBACK_LIGHTING)];
  return [...ENTITY_COLOR];
}

/** The lit colour: invisible and blending set their own alpha off the light, everything else is multiplied. [IL_3f61] */
export function litTargetColor(base, lighting, { isInvisible, isBlending, isAShade, isCastingAnim }) {
  let c = [...base];
  if (isInvisible) c[3] = (1 - grayscale(lighting)) / INVISIBLE_DIVISOR;
  else if (isBlending) c[3] = (1 - grayscale(lighting)) / BLENDING_DIVISOR;
  else if (!isAShade) c = mulC(c, lighting);
  if (isCastingAnim) c = [0.5, 0.5, 0.5, 1];
  return c;
}

/** The bar a target has to clear to be seen: farther is harder, a wary or sharp-eyed enemy lowers it. [IL_3e94] */
export function sightThreshold({ distance, isWary, sightAcuity }) {
  return Math.log10(distance) / DISTANCE_DIVISOR / (isWary ? WARY_ACUITY_GAIN : 1.0) / sightAcuity;
}

/** 1 + sin(angle) * speed / 2.5 - a target crossing the eye is louder to it than one walking in. [IL_3e42] */
export function motionFactor(directionToTarget, targetVelocity) {
  const speed = Math.hypot(targetVelocity[0], targetVelocity[1], targetVelocity[2]);
  const angle = Math.max(angleBetween(directionToTarget, normalize(targetVelocity)), MIN_MOTION_ANGLE);
  return 1 + (Math.sin(angle * DEG2RAD) * speed) / MOTION_DIVISOR;
}

function normalize(v) {
  const l = Math.hypot(v[0], v[1], v[2]);
  return l === 0 ? [0, 0, 0] : [v[0] / l, v[1] / l, v[2] / l];
}

/** 1.5 / log10(stealth) - the skill's own curve. [IL_3ec1] */
export const stealthFactor = (stealth) => STEALTH_NUMERATOR / Math.log10(stealth);

/** The lantern refusal: an ally of team 13 does not see what stands in the player's own lantern light. [IL_3dc1] */
export function lanternBlinds({ team, lightSourceTemplate, targetDistanceToPlayer }) {
  return team === LANTERN_BLIND_TEAM
    && lightSourceTemplate === LANTERN_TEMPLATE
    && targetDistanceToPlayer < LANTERN_BLIND_RANGE;
}

/**
 * CanSeeTarget. `view` carries what the host measures: the geometry, the target's flags and skill, the light on the
 * target and on whatever is behind it. Returns `{ seen, reason }` so a host and a pin can both read why. [IL_3d70]
 */
export function canSeeTarget(view) {
  const {
    distance, directionToTarget, targetVelocity, sightAcuity, isWary,
    stealth, entityType, isCrouching, dfuCanSee, backgroundLighting, targetLighting,
  } = view;
  if (distance < ALWAYS_SEEN_DISTANCE) return { seen: true, reason: 'touching' };
  if (!dfuCanSee) return { seen: false, reason: 'cone' };
  if (lanternBlinds(view)) return { seen: false, reason: 'lantern' };
  if (sightAcuity === SIGHT_PERFECT) return { seen: true, reason: 'perfect' };
  if (distance < NEAR_SEEN_DISTANCE) return { seen: true, reason: 'near' };

  const motion = motionFactor(directionToTarget, targetVelocity);
  const threshold = sightThreshold({ distance, isWary, sightAcuity });
  const stealthF = stealthFactor(stealth);
  const crouch = entityType === ENTITY.Player && isCrouching ? CROUCH_FACTOR : 1.0;
  const color = litTargetColor(targetBaseColor(view), targetLighting, view);

  if (grayscale(color) * color[3] * stealthF * motion * crouch > threshold) return { seen: true, reason: 'brightness' };

  const bg = scaleC(backgroundLighting, BACKGROUND_SCALE);
  const a = color[3];
  const blended = [color[0] * a + bg[0] * (1 - a), color[1] * a + bg[1] * (1 - a), color[2] * a + bg[2] * (1 - a)];
  const contrast = Math.abs(blended[0] - bg[0]) + Math.abs(blended[1] - bg[1]) + Math.abs(blended[2] - bg[2]);
  const seen = (contrast * stealthF * motion) / CONTRAST_DIVISOR > threshold;
  return { seen, reason: seen ? 'contrast' : 'unseen' };
}

export { SIGHT_PERFECT, SKILL };
