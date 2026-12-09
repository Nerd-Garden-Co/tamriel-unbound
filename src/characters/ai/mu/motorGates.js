// Monster University 1.0.0 - EnemyMotorEnhancement.cs off the IL, the acting half: when a caster falls back on a
// levitate, shrugs off paralysis, surrenders, wards itself before a fight, lights its own way, heals its wounded
// friends or itself, floats up to a target it cannot walk to, and when it tells its friends where the player is. Each
// gate is a predicate over a view the host fills; the casting itself is TryCast's, a host act.
import { rangeF } from './rolls.js';
import { isSpellActive, pickEscapeSpell } from './motorSpells.js';

/** Update's two cadences and the ally-alert radius. [IL_2715, IL_272d, IL_2766] */
export const FALLING_CHECK_EVERY_FRAMES = 47;
export const ALERT_ALLIES_EVERY_FRAMES = 99;
export const ALERT_ALLIES_RADIUS = 18.0;
export const LIGHT_CHECK_EVERY_FRAMES = 20;
/** A fall this deep calls for a levitate or a slowfall. [IL_2ce7] */
export const FALLING_DEPTH = 5.0;
/** Random.Range(0, these) against smoothDeltaTime: the once-a-second-or-so draws. [IL_2d66, IL_2e26, IL_2fee] */
export const FREE_ACTION_WINDOW = 1.5;
export const SURRENDER_WINDOW = 1.5;
export const COMBAT_PREP_WINDOW = 1.6;
/** Surrenders under a fifth of max health, unless a heal and more than 15 magicka remain. [IL_2dc8, IL_2de6] */
export const SURRENDER_HEALTH_DIVISOR = 5;
export const SURRENDER_MAGICKA_FLOOR = 15;
/** A target lit over this greyscale needs no light. [IL_30da] */
export const LIGHT_SPELL_DARKNESS = 0.2;
/** Heal self under a third; heal the area when a friend is under 0.6 and no enemy stands inside 4.2. [IL_3189, IL_321b, IL_31ee] */
export const HEAL_SELF_HEALTH_DIVISOR = 3;
export const HEAL_AREA_INJURED_FRACTION = 0.6;
export const HEAL_AREA_RADIUS = 4.2;
export const HEAL_SELF_RECHECK = Object.freeze([2.1, 4.8]);
export const HEAL_AREA_RECHECK = Object.freeze([2.1, 5.2]);
/** Levitate when the target stands 5 or more above or below with no walking path. [IL_3381] */
export const LEVITATE_HEIGHT = 5.0;
/** The walking-path probe: the target under 3 off the ground, each metre's altitude within 1.5 of the last, rays of 20. [IL_33f7, IL_3455, IL_3488] */
export const PATH_TARGET_ALTITUDE_MAX = 3.0;
export const PATH_ALTITUDE_STEP_MAX = 1.5;
export const ALTITUDE_RAY = 20.0;
/** Monsters that surrender, besides every class but Knight and Barbarian. [IL_3978] */
export const MONSTERS_THAT_SURRENDER = Object.freeze([8, 34, 41, 22, 4, 13, 1, 42, 10, 7, 12, 21, 2]);
export const KNIGHT_ID = 145;
export const BARBARIAN_ID = 143;
export const SURRENDER_EXPANSION_ID = 256;
export const TEAM_PLAYER_ALLY = 1;

/** TakeAction: surrender first, then DFU's own, then prep, light, heal, levitate - the first that casts ends it. [IL_282d] */
export const TAKE_ACTION_ORDER = Object.freeze(['surrenders', 'original', 'combatPrep', 'light', 'heal', 'levitate']);

const canAct = (v) => v.canAct && !v.playingOneShot;

/** TryCastFallingSpell: a deep fall with neither slowfall nor paralysis - levitate first, slowfall after. [IL_2ca4] */
export function fallingSpell(book, v) {
  if (!v.falls || v.isSlowFalling || v.isParalyzed) return null;
  if (v.lastGroundedY - v.y < FALLING_DEPTH) return null;
  return book.levitateSpell ?? book.slowfallSpell ?? null;
}
/** TryCastFreeAction: paralysed, between one-shots, holding the spell, on a roll under the frame's length. [IL_2d34] */
export function freeActionSpell(next, book, v) {
  if (!v.isParalyzed || v.playingOneShot || !book.freeActionSpell) return null;
  if (rangeF(next, 0, FREE_ACTION_WINDOW) > v.smoothDeltaTime) return null;
  return book.freeActionSpell;
}
/** Who may surrender: a class enemy but Knight and Barbarian, the listed monsters, and expansion id 256. [IL_2e39] */
export function maySurrender({ entityType, id }) {
  const classOne = ((entityType === 5) !== (id === KNIGHT_ID)) !== (id === BARBARIAN_ID);
  return classOne || MONSTERS_THAT_SURRENDER.includes(id) || id === SURRENDER_EXPANSION_ID;
}
/**
 * Surrenders - near death, no heal worth casting, no quest on it, an odd LoadID, the roll, the kind - then it stops
 * being hostile (an ally stays an ally) and tries an escape spell. Answers { surrendered, hostile, escape }. [IL_2d94]
 */
export function surrenders(next, book, v) {
  const no = { surrendered: false, hostile: null, escape: null };
  if (!canAct(v)) return no;
  if (v.health > Math.trunc(v.maxHealth / SURRENDER_HEALTH_DIVISOR)) return no;
  if (book.healSpell && v.magicka > SURRENDER_MAGICKA_FLOOR) return no;
  if (v.questBehaviour) return no;
  if (v.loadId != null && v.loadId % 2 === 0) return no;
  if (rangeF(next, 0, SURRENDER_WINDOW) > v.smoothDeltaTime) return no;
  if (!maySurrender(v)) return no;
  return { surrendered: true, hostile: v.team === TEAM_PLAYER_ALLY ? null : false, escape: pickEscapeSpell(book, v) };
}
/** TryCastCombatPrepSpell: a detected target, not an ally, the roll, the ward not up, a path to the target. [IL_2f8c] */
export function combatPrepSpell(next, book, v) {
  if (!canAct(v) || !book.combatPrepSpell) return null;
  if (!v.hasTarget || !v.detectedTarget) return null;
  if (v.team === TEAM_PLAYER_ALLY) return null;
  if (rangeF(next, 0, COMBAT_PREP_WINDOW) > v.smoothDeltaTime) return null;
  if (isSpellActive(v.activeWords, book.combatPrepSpell)) return null;
  return v.hasPathToTarget ? book.combatPrepSpell : null;
}
/** TryCastLightSpell: every 20th frame, a detected target in the dark, a path to it. [IL_3054] */
export function lightSpell(book, v) {
  if (!book.lightSpell || v.frameCount % LIGHT_CHECK_EVERY_FRAMES !== 0) return null;
  if (!v.hasTarget || !v.detectedTarget || !canAct(v)) return null;
  if (isSpellActive(v.activeWords, book.lightSpell)) return null;
  if (v.targetLightingGrayscale > LIGHT_SPELL_DARKNESS) return null;
  return v.hasPathToTarget ? book.lightSpell : null;
}
/** TryCastHealArea's count: friends under 0.6 (the player too for an ally) against anyone else inside 4.2. [IL_31d4] */
export function healAreaCount(caster, bodies) {
  let allies = 0, enemies = 0;
  for (const b of bodies) {
    if (b.isSelf) continue;
    const injured = b.health < HEAL_AREA_INJURED_FRACTION * b.maxHealth;
    if (b.team === caster.team && injured) { allies++; continue; }
    if (caster.team === TEAM_PLAYER_ALLY && b.entityType === 1 && injured) { allies++; continue; }
    enemies++;
  }
  return { allies, enemies };
}
/**
 * TryCastHealSpell: on the recheck clock, able to act - the area heal first, then self. The recheck is stamped before
 * the cast is asked for, so a refused cast (no magicka, silenced) still moves the clock and falls through to the self
 * heal, which stamps it again. Answers { spell, nextCheck } - spell null when nothing casts. [IL_311a]
 */
export function healSpell(next, book, v) {
  if (v.time < v.nextHealCheck) return null;
  if (!canAct(v)) return null;
  let nextCheck = v.nextHealCheck;
  if (book.healAreaSpell) {
    const { allies, enemies } = healAreaCount(v.caster, v.aroundCaster);
    if (allies > 0 && enemies === 0) {
      nextCheck = v.time + rangeF(next, HEAL_AREA_RECHECK[0], HEAL_AREA_RECHECK[1]);
      if (!v.castRefused) return { spell: book.healAreaSpell, nextCheck };
    }
  }
  if (!book.healSpell) return { spell: null, nextCheck };
  if (v.health > Math.trunc(v.maxHealth / HEAL_SELF_HEALTH_DIVISOR)) return { spell: null, nextCheck };
  if (isSpellActive(v.activeWords, book.healSpell)) return { spell: null, nextCheck };
  nextCheck = v.time + rangeF(next, HEAL_SELF_RECHECK[0], HEAL_SELF_RECHECK[1]);
  return { spell: v.castRefused ? null : book.healSpell, nextCheck };
}
/** HasPossibleWalkingPathToTarget over an `altitude(point)` probe: a metre at a time along the line, from a metre up. [IL_33bc] */
export function hasPossibleWalkingPathToTarget({ playerSubmerged, from, target, altitude }) {
  if (playerSubmerged) return false;
  if (altitude(target) > PATH_TARGET_ALTITUDE_MAX) return false;
  const pos = [from[0], from[1] + 1, from[2]];
  const d = [target[0] - pos[0], target[1] - pos[1], target[2] - pos[2]];
  const dist = Math.hypot(d[0], d[1], d[2]);
  const dir = dist === 0 ? [0, 0, 0] : [d[0] / dist, d[1] / dist, d[2] / dist];
  let prev = altitude(pos);
  for (let t = 0; t <= dist; t += 1) {
    const alt = altitude([pos[0] + dir[0] * t, pos[1] + dir[1] * t, pos[2] + dir[2] * t]);
    if (Math.abs(alt - prev) > PATH_ALTITUDE_STEP_MAX) return false;
    prev = alt;
  }
  return true;
}
/** GetAltitude: the ray down, 20 when it finds nothing. [IL_3480] */
export const altitudeOf = (hitDistance) => (Number.isFinite(hitDistance) && hitDistance != null ? hitDistance : ALTITUDE_RAY);
/** TryCastLevitateSpell: a target in sight, a known position, not already afloat, 5 apart in height, no walking path. [IL_32f4] */
export function levitateSpell(book, v) {
  if (!canAct(v)) return null;
  if (!v.hasTarget || !v.targetInSight || v.lastKnownIsReset) return null;
  if (v.isLevitating) return null;
  if (Math.abs(v.lastKnownY - v.y) < LEVITATE_HEIGHT) return null;
  if (v.hasWalkingPath) return null;
  return book.levitateSpell ?? null;
}
/** TryCast's own refusals before the effect manager is asked. [IL_34b0] */
export const tryCastRefused = (spell, v) => !spell || v.magicka <= 0 || v.playingOneShot || v.isSilenced;
/** Update's ally alert: every 99th frame a detected target is handed to each same-team friend within 18 that has none and a path. [IL_2728] */
export function alertAllies(v, friends) {
  if (v.frameCount % ALERT_ALLIES_EVERY_FRAMES !== 0) return [];
  if (!v.hasTarget || !v.detectedTarget) return [];
  const out = [];
  for (const f of friends) {
    if (f.team !== v.team) continue;
    if (f.hasTarget && f.detectedTarget) continue;
    if (!f.hasPath) continue;
    out.push(f.ref);
  }
  return out;
}

/**
 * TakeAction's tail after DFU's own: prep, light, heal, levitate in that order, the first cast that is not refused
 * ends it (a refused one spends its rolls and lets the next gate run, as the IL's `if (TryCast...) return` does).
 * Answers { cast, nextHealCheck }. [IL_2841]
 */
export function takeActionCasts(next, book, v) {
  let nextHealCheck = v.nextHealCheck;
  const refused = v.castRefused === true;
  const prep = combatPrepSpell(next, book, v);
  if (prep && !refused) return { cast: prep, nextHealCheck };
  const light = lightSpell(book, v);
  if (light && !refused) return { cast: light, nextHealCheck };
  const heal = healSpell(next, book, v);
  if (heal) {
    nextHealCheck = heal.nextCheck;
    if (heal.spell) return { cast: heal.spell, nextHealCheck };
  }
  const lev = levitateSpell(book, v);
  if (lev && !refused) return { cast: lev, nextHealCheck };
  return { cast: null, nextHealCheck };
}
