// @ts-check
// M2-8b: the trample (HorseRidingCollision, AttemptTrample IL_3c4c-IL_403a): a running horse that meets a creature
// strikes it with a blunt-weapon roll at half the skill plus the mod's trample skill, for a hand-to-hand roll of the
// same, and knocks it aside; a miss shoves a light creature anyway. The hit roll and the damage roll are the port's
// formulas (combat/formulas.js) - this law hands them their numbers and reads their answers.

import { TRAMPLING } from './settings.js';
import { rotateY, dot, normalized, sign } from './vec.js';

export const TRAMPLE_SKILL = 32;   // DFCareer.Skills.BluntWeapon, as the assembly tallies it
export const HIT_COOLDOWN = 1.0;
export const HIT_DISTANCE = 0.1;
export const KNOCKBACK_PER_DAMAGE = 500;
export const MISS_KNOCKBACK = 500;
export const MISS_WEIGHT_LIMIT = 500;

/** UpdateHitGameObject: the creatures struck within the cooldown, the stale let go. */
export function expireHits(st, time) {
  st.hits = (st.hits ?? []).filter((h) => !(time - h.time > HIT_COOLDOWN));
}

/** OnControllerColliderHit: whether this touch is a trample attempt (a new creature, a real step, astride and running). */
export function trampleGate(st, s, { id, moveLength, isEntity, riding, running, time }) {
  if (s.trample < TRAMPLING.EnemiesOnly) return false;
  st.hits = st.hits ?? [];
  if (st.lastHit === id || st.hits.some((h) => h.id === id) || !(moveLength > HIT_DISTANCE)) return false;
  if (riding && running && isEntity) { st.hits.push({ id, time }); return true; }
  st.lastHit = id;
  return false;
}

/** The skills the two rolls read (IL_3ca2, IL_3d25): half the rider's Blunt Weapon plus the trample skill scaled. */
export function trampleSkills(st, s, bluntWeapon) {
  const half = Math.trunc(bluntWeapon / 2);
  return { accuracy: half + Math.round(s.trampleSkill * st.modTrampleAccuracy), damage: half + Math.round(s.trampleSkill * st.modTrampleDamage) };
}

/** The knockback off the move: the creature's side decides which way, 60 degrees off a hit, 90 off a miss. */
function knockbackYaw(moveDir, toEnemy, deg) {
  const side = rotateY(moveDir, 90);
  const d = dot(normalized(side), normalized(toEnemy));
  return rotateY(moveDir, sign(d) * deg);
}

/**
 * AttemptTrample's outcome once the host has rolled: `hit` and `damage` from the formulas, `hostile` the creature's
 * motor word, `weight` its classic weight, `toEnemy` the vector from the rider. Answers null when the mod would not
 * strike (enemies-only and a peaceful creature); else the damage dealt, the knockback and the words the host does.
 */
export function trampleOutcome(s, { hit, damage, hostile, weight, moveDir, toEnemy, isEnemy }) {
  if (!isEnemy) return null;
  if (s.trample === TRAMPLING.EnemiesOnly && !hostile) return null;
  if (hit) {
    return { damage, knockback: { speed: KNOCKBACK_PER_DAMAGE * damage, dir: knockbackYaw(moveDir, toEnemy, 60) }, tally: TRAMPLE_SKILL, voice: true, collisionClip: false };
  }
  const shove = weight < MISS_WEIGHT_LIMIT ? { speed: MISS_KNOCKBACK, dir: knockbackYaw(moveDir, toEnemy, 90) } : null;
  return { damage: 0, knockback: shove, tally: null, voice: false, collisionClip: true };
}

/** The combat voice the hit plays (IL_3cf5): a silent voice for the unspecified gender or enemy 146, else the first. */
export const trampleVoice = (gender, enemyId) => ((gender === 2 || enemyId === 146) ? 0 : 1);
