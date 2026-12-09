// MB-L3b: The Penwick Papers' pebbles, diversion and boot, the law off the IL [DirtyTricks::RefillPebblesOfSkulduggery,
// ::AttemptDiversion, <DoDiversion>d__23, ::AttemptBoot, <BootCoroutine>d__25, ::CheckKnockAttempt]: the pebbles'
// refill, the throw and its lure, the kick's contest and shove. The sphere cast, the sounds, the boot sprite and the
// knockback are the host's.
import { PENWICK_TUNABLES } from './penwickTunables.js';

const T = PENWICK_TUNABLES;
// The mod's floats are single: every step rounds as C# would.
const f = Math.fround;

export const PEBBLES_TEMPLATE = 545;
export const LUCK_STAT = 7;
export const CRITICAL_STRIKE_SKILL = 34;
export const DODGING_SKILL = 20;
export const ENTITY_ENEMY_CLASS = 5;
export const DIVERSION_SOUND = Object.freeze({ throw: 106, pitch: 0.3, clatter: 376, boot: 347, kick: 109 });
export const DIVERSION_TARGET_KIND = 3;
export const BOOT_TEXT = Object.freeze({ OutOfPebbles: 'OutOfPebbles' });

/** The pebbles' refill [::RefillPebblesOfSkulduggery]: every 20 seconds, a worn but not spent stone gains 9 on Dice100(Luck). */
export function refillPebbles({ enabled, time, last, pebbles, luck, roll }) {
  if (!enabled) return { tried: false, condition: pebbles ? pebbles.condition : null };
  if (time < f(last + T['penwick.diversion.refillCooldown'])) return { tried: false, condition: pebbles ? pebbles.condition : null };
  if (!pebbles) return { tried: true, condition: null };
  if (pebbles.condition <= 0 || pebbles.condition > pebbles.max) return { tried: true, condition: pebbles.condition };
  if (!(Math.trunc(roll * 100) < luck)) return { tried: true, condition: pebbles.condition };
  return { tried: true, condition: Math.min(pebbles.condition + T['penwick.diversion.refill'], pebbles.max) };
}

/**
 * The throw [::AttemptDiversion]. p: {submerged, luck, pebbles: null | {condition}, time, last, foeAhead: null | {blind},
 * hit: {point, normal, distance}}. Returns {thrown, why, cooldown, messages, pebblesCost, target, delay}.
 */
export function attemptDiversion(p) {
  const no = (why, messages = []) => ({ thrown: false, why, cooldown: null, messages, pebblesCost: 0, target: null, delay: null, stampTime: false });
  if (p.submerged) return no('submerged');
  const cooldown = f(T['penwick.diversion.cooldownBase'] - Math.trunc(p.luck / T['penwick.diversion.cooldownLuckDivisor']));
  if (!p.pebbles && p.last > f(p.time - cooldown)) return { ...no('cooldown'), cooldown };
  if (p.foeAhead && !p.foeAhead.blind) return { ...no('foe-ahead'), cooldown };
  let pebblesCost = 0;
  let stampTime = false;
  if (p.pebbles) {
    if (p.pebbles.condition - T['penwick.diversion.pebbleCost'] < 1) return { ...no('out-of-pebbles', [BOOT_TEXT.OutOfPebbles]), cooldown };
    pebblesCost = T['penwick.diversion.pebbleCost'];
  } else {
    stampTime = true;
  }
  const lift = T['penwick.diversion.lift'];
  const target = [f(p.hit.point[0] + f(p.hit.normal[0] * lift)), f(p.hit.point[1] + f(p.hit.normal[1] * lift)), f(p.hit.point[2] + f(p.hit.normal[2] * lift))];
  return { thrown: true, why: null, cooldown, messages: [], pebblesCost, target, delay: f(p.hit.distance * T['penwick.diversion.delayPerDistance']), stampTime, handWave: true, sound: DIVERSION_SOUND.throw, kind: DIVERSION_TARGET_KIND };
}

/**
 * The lure [<DoDiversion>d__23]: the clatter, then every foe within 14 with senses, no sighted target, not a decoy, not
 * an ally, within its own hearing of the clatter turns on the target. entities: [{id, isEnemy, hasSenses, hasTarget,
 * targetInSight, decoy, team, distance, hearingRadius}].
 */
export function diversionLured(entities) {
  const lured = [];
  for (const e of entities) {
    if (!e.isEnemy || !e.hasSenses) continue;
    if (e.hasTarget && e.targetInSight) continue;
    if (e.decoy || e.team === 1) continue;
    if (e.distance > e.hearingRadius) continue;
    lured.push(e.id);
  }
  return { sound: DIVERSION_SOUND.clatter, lured, linger: T['penwick.diversion.linger'] };
}

/** The boot's start [::AttemptBoot]: nothing while the boot is already swinging. */
export const attemptBoot = (bootEnabled) => (bootEnabled ? { kick: false, sound: null } : { kick: true, sound: DIVERSION_SOUND.boot, attackDirection: 2 });

/**
 * The kick landing [::CheckKnockAttempt]. player: {athleticism, improvedAthleticism, criticalStrike, agility, strength,
 * swimming, concealed}; victim: {isEnemy, entityType, level, dodging, agility, attacking, facing, blind, paralyzed,
 * weight}; lineHit: 'victim' | 'other' | null; runToward the player's speed along the victim; the roll a [0,1).
 */
export function knockAttempt({ player, victim, monsterUniversity, lineHit, runToward, roll }) {
  const factor = player.athleticism ? (player.improvedAthleticism ? T['penwick.boot.improvedAthleticism'] : T['penwick.boot.athleticism']) : 1;
  const fatigue = Math.trunc(f(T['penwick.boot.fatigue'] * f(factor)));
  const no = (why, chance = null) => ({ landed: false, why, fatigue, hostileAct: victim.isEnemy, chance, speed: null, tally: [], breakConcealment: false });
  if (!victim.isEnemy) return no('not-a-foe');
  if (lineHit === null) return no('nothing-ahead');
  if (lineHit !== 'victim') return no('blocked');
  const a = player.criticalStrike + Math.trunc(player.agility / 2);
  let b = victim.dodging;
  if (monsterUniversity && victim.entityType !== ENTITY_ENEMY_CLASS) b -= Math.trunc(f(victim.level * T['penwick.boot.universityLevelScale']));
  b += Math.trunc(victim.agility / 2);
  if (victim.attacking) b -= T['penwick.boot.attackingPenalty'];
  if (!victim.facing) b -= T['penwick.boot.unfacingPenalty'];
  if (victim.blind) b -= T['penwick.boot.blindPenalty'];
  if (victim.paralyzed) b -= T['penwick.boot.paralyzedPenalty'];
  const chance = T['penwick.boot.chanceBase'] + a - b;
  const clamped = Math.min(Math.max(chance, T['penwick.boot.chanceMin']), T['penwick.boot.chanceMax']);
  if (1 + Math.trunc(roll * 100) > clamped) return no('missed', chance);
  let speed = f(runToward + f(player.strength / T['penwick.boot.strengthDivisor']));
  if (chance > 100) speed = f(speed * T['penwick.boot.sureBonus']);
  if (victim.weight === 0) return no('weightless', chance);
  speed = f(speed * f(T['penwick.boot.massReference'] / victim.weight));
  speed = Math.min(Math.max(speed, 0), T['penwick.boot.speedMax']);
  if (player.swimming) speed = f(speed / T['penwick.boot.swimmingDivisor']);
  return { landed: true, why: null, fatigue, hostileAct: true, chance, speed, sound: DIVERSION_SOUND.kick, tally: [{ skill: CRITICAL_STRIKE_SKILL, amount: T['penwick.boot.tally'] }], breakConcealment: !!player.concealed };
}
