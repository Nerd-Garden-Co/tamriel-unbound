// MB-L3b: The Penwick Papers' blinding, the law off the IL [DirtyTricks::CheckEnemyBlindAttempt, ::IsFacingTrickster,
// ::AttemptBlindByPlayer, ::AttemptBlind, ::BlindVictim, ::CreateBundle, Blind]: the sneaky foes' tries, the player's
// try, the contest, the knock and the blood, the Blind effect's senses. The senses, the HUD black, the sounds and the
// bundle are the host's.
import { PENWICK_TUNABLES } from './penwickTunables.js';
import { SNEAKY_TYPES, BLIND_RESISTANT } from './dirtyTricks.js';

const T = PENWICK_TUNABLES;
// The mod's floats are single: every step rounds as C# would.
const f = Math.fround;

export const PICKPOCKET_SKILL = 15;
export const STREETWISE_SKILL = 2;
export const STEALTH_SKILL = 16;
export const ENTITY_PLAYER = 1;
export const ENTITY_ENEMY_CLASS = 5;
/** The kinds no blinding touches [Blind::.cctor]. */
export const BLIND_IMMUNE = Object.freeze([33, 18, 3, 32, 19, 15, 23]);
export const BLIND_KEY = 'Blind';
export const BLIND_ICON = Object.freeze([37, 126]);
export const BLIND_SOUND = 106;
export const BLOOD_INDEX = 2;
export const ARMOR_GROUP = 2;
/** The equip slots the loudness weighs, as the IL numbers them. */
export const SLOT = Object.freeze({ feet: 26, legs: 23, chest: 12 });
export const BLIND_TEXT = Object.freeze({ Blinded: 'Blinded', BlindGroupName: 'BlindGroupName' });
export { SNEAKY_TYPES, BLIND_RESISTANT };

const toDeg = 180 / Math.PI;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const angle = (a, b) => {
  const d = Math.sqrt(dot(a, a) * dot(b, b));
  if (d < 1e-15) return 0;
  return Math.acos(Math.min(1, Math.max(-1, dot(a, b) / d))) * toDeg;
};

/** Forwards within 45 degrees of opposite [::IsFacingTrickster]: the sign around up drops under the abs. */
export const isFacingTrickster = (victimForward, tricksterForward) => 180 - Math.abs(angle(victimForward, tricksterForward)) < T['penwick.blind.facing'];

/** The sneaky foes' frame [::CheckEnemyBlindAttempt]: the 1% frame, the five-minute cooldown. */
export function enemyBlindTick({ enabled, roll, time, last }) {
  if (!enabled) return { proceed: false, why: 'off' };
  if (1 + Math.trunc(roll * 100) > T['penwick.blind.enemyFrameChance']) return { proceed: false, why: 'frame' };
  if (time < f(last + T['penwick.blind.enemyCooldown'])) return { proceed: false, why: 'cooldown' };
  return { proceed: true, why: null };
}

/**
 * The first foe that may try [::CheckEnemyBlindAttempt]: a class foe of a sneaky kind with a sighted target in reach,
 * not paralyzed, not a decoy, facing it, with a clear line. Returns {index, tallyStreetwise} or null.
 */
export function enemyBlindPick(entities) {
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (!e.hasSenses || !e.hasTarget || !e.targetInSight) continue;
    if (e.sightRadius < T['penwick.blind.enemyReach']) continue;
    if (e.entityType !== ENTITY_ENEMY_CLASS || !SNEAKY_TYPES.includes(e.mobileId)) continue;
    if (e.paralyzed || e.decoy) continue;
    if (e.targetDistance > T['penwick.blind.enemyReach']) continue;
    if (!isFacingTrickster(e.targetForward, e.forward)) continue;
    if (!e.clearLine) continue;
    return { index: i, tallyStreetwise: e.targetIsPlayer ? 1 : 0 };
  }
  return null;
}

/** The player's try [::AttemptBlindByPlayer]: not submerged, paralyzed or blind; the Luck cooldown; a Pickpocket tally and the hostile act. */
export function playerBlindTry({ submerged, paralyzed, blind, luck, time, last }) {
  const no = (why) => ({ proceed: false, why, cooldown: null, tally: [] });
  if (submerged) return no('submerged');
  if (paralyzed) return no('paralyzed');
  if (blind) return no('blind');
  const cooldown = f((T['penwick.blind.playerCooldownBase'] - luck) / T['penwick.blind.playerCooldownDivisor']);
  if (time < f(last + cooldown)) return { proceed: false, why: 'cooldown', cooldown, tally: [] };
  return { proceed: true, why: null, cooldown, tally: [{ skill: PICKPOCKET_SKILL, amount: 1 }], handWave: true, hostileAct: true };
}

/**
 * The contest [::AttemptBlind]. trickster: {isPlayer, pickpocket, level, agility}; victim: {isPlayer, streetwise,
 * level, agility, mobileId, entityType}; rolls [0,1) read in the IL's order (the resistant save, then the chance).
 */
export function attemptBlind({ trickster, victim, monsterUniversity, rolls }) {
  let used = 0;
  const dice = (chance) => Math.trunc(rolls[used++] * 100) < chance;
  const no = (why) => ({ blinded: false, why, chance: null, rollsUsed: used, sound: BLIND_SOUND });
  let skill = trickster.pickpocket;
  let vSkill = victim.streetwise;
  if (!victim.isPlayer) {
    if (BLIND_IMMUNE.includes(victim.mobileId)) return no('immune');
    if (BLIND_RESISTANT.includes(victim.mobileId) && dice(T['penwick.blind.resistantSave'])) return no('resisted');
    if (!(monsterUniversity && victim.entityType === ENTITY_ENEMY_CLASS)) {
      vSkill -= victim.level * (SNEAKY_TYPES.includes(victim.mobileId) ? T['penwick.blind.sneakyLevelScale'] : T['penwick.blind.levelScale']);
    }
  }
  if (!trickster.isPlayer && !monsterUniversity) skill -= trickster.level * T['penwick.blind.levelScale'];
  const a = skill + Math.trunc(trickster.agility / 2);
  const b = vSkill + Math.trunc(victim.agility / 2);
  const chance = Math.min(Math.max(T['penwick.blind.chanceBase'] + a - b, T['penwick.blind.chanceMin']), T['penwick.blind.chanceMax']);
  if (!dice(chance)) return { blinded: false, why: 'missed', chance, rollsUsed: used, sound: BLIND_SOUND };
  return { blinded: true, why: null, chance, rollsUsed: used, sound: BLIND_SOUND };
}

/**
 * The blinding landed [::BlindVictim, ::CreateBundle]. victim: {entityType, weight, knockbackSpeed, position, forward,
 * height}. The player only takes the bundle; a class foe or a weighted monster slower than 5 is pushed back and bleeds.
 */
export function blindVictim(victim, tricksterIsPlayer) {
  const bundle = { key: BLIND_KEY, element: 0, bundleType: 0, durationBase: T['penwick.blind.rounds'], durationPlus: 0, durationPerLevel: 1, caster: tricksterIsPlayer ? 'player' : 'trickster', flags: 10 };
  if (victim.entityType === ENTITY_PLAYER) return { knockback: null, blood: null, bundle };
  const pushable = victim.entityType === ENTITY_ENEMY_CLASS || victim.weight > 0;
  let knockback = null;
  if (pushable && victim.knockbackSpeed < T['penwick.blind.knockUnder']) knockback = { speed: T['penwick.blind.knockSpeed'], direction: victim.forward.map((v) => -v) };
  const p = victim.position;
  const y = f(f(p[1] + f(victim.height / 2)) - T['penwick.blind.splashDrop']);
  const blood = { index: BLOOD_INDEX, at: [f(p[0] + f(victim.forward[0] * T['penwick.blind.splashForward'])), f(y + f(victim.forward[1] * T['penwick.blind.splashForward'])), f(p[2] + f(victim.forward[2] * T['penwick.blind.splashForward']))] };
  return { knockback, blood, bundle };
}

/** The effect taking hold [Blind::ApplyBlindStatus]: the icon once, the player's black and word, an immune foe's zero rounds, a foe's sight cut to 1.7. */
export function applyBlindStatus({ hasIcon, entityType, hasSenses, mobileId, sightRadius, hearingRadius }) {
  const icon = hasIcon ? null : BLIND_ICON;
  if (entityType === ENTITY_PLAYER) return { icon, hudBlack: true, messages: [BLIND_TEXT.Blinded], roundsRemaining: null, senses: null };
  if (!hasSenses) return { icon, hudBlack: false, messages: [], roundsRemaining: null, senses: null };
  if (BLIND_IMMUNE.includes(mobileId)) return { icon, hudBlack: false, messages: [], roundsRemaining: 0, senses: null };
  return { icon, hudBlack: false, messages: [], roundsRemaining: null, senses: { originalSight: sightRadius, originalHearing: hearingRadius, sightRadius: T['penwick.blind.sightRadius'] } };
}

/** How loud a body is [Blind::GetBaseLoudness]: the armor by material and slot, Luck, then Stealth, in single floats. */
export function baseLoudness({ grounded, armor, luck, stealth }) {
  let loud = f(1);
  for (const piece of armor) {
    if (piece.group !== ARMOR_GROUP) continue;
    let v = f(piece.material !== 0 ? T['penwick.blind.armorMetal'] : T['penwick.blind.armorSoft']);
    if (piece.slot === SLOT.feet) v = f(v * (grounded ? T['penwick.blind.feetGrounded'] : 1));
    else if (piece.slot === SLOT.legs) v = f(v * (grounded ? T['penwick.blind.legsGrounded'] : 1));
    else if (piece.slot === SLOT.chest) v = f(v * T['penwick.blind.chestScale']);
    loud = f(loud + v);
  }
  loud = f(loud - f(f(luck - T['penwick.blind.luckPivot']) / 100));
  const st = Math.min(Math.max(stealth, 0), 100);
  return f(loud * f(f(100 - st) / 100));
}

/**
 * A blinded foe's frame [Blind::ConstantEffect]: hearing from the target's speed and loudness, the ear's gifts, the
 * target lost on a roll past earshot. Returns {hearingRadius, lost}.
 */
export function blindSensesFrame({ hasTarget, targetSpeed, targetLoudness, originalHearing, acuteHearing, improvedAcuteHearing, distance, roll, deltaTime }) {
  if (!hasTarget) return { hearingRadius: null, lost: false };
  let hearing = f(f(targetSpeed * targetLoudness) / T['penwick.blind.loudnessDivisor']);
  hearing = Math.min(Math.max(hearing, f(T['penwick.blind.hearingFloor'])), originalHearing);
  if (acuteHearing) hearing = f(hearing * (improvedAcuteHearing ? T['penwick.blind.improvedAcuteHearing'] : T['penwick.blind.acuteHearing']));
  if (distance > hearing && f(roll * T['penwick.blind.loseTargetSpan']) < deltaTime) return { hearingRadius: originalHearing, lost: true };
  return { hearingRadius: hearing, lost: false };
}

/** The effect ending [Blind::End]: the player fades back over 3 seconds; a foe's senses are restored when they were saved. */
export function blindEnd({ entityType, hasSenses, originalSight, originalHearing }) {
  if (entityType === ENTITY_PLAYER) return { fadeFromBlack: T['penwick.blind.fadeIn'], senses: null };
  if (!hasSenses || originalSight === -1) return { fadeFromBlack: null, senses: null };
  return { fadeFromBlack: null, senses: { sightRadius: originalSight, hearingRadius: originalHearing } };
}

/** A second blinding stacks its rounds [Blind::AddState]. */
export const blindStack = (incomingRounds, ownRounds) => incomingRounds + ownRounds;
