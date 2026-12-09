// MB-L3c: the Illusory Decoy off the IL [IllusoryDecoy::SetProperties, ::Start, ::MagicRound, ::ConstantEffect, ::End,
// ::ReapplyDecoyConstantEffects, ::VerifyDecoyTarget, ::AgitateNearbyFoes, ::PlayAttractSound, ::CheckCasterProximity,
// ::CheckForMissiles, ::SetIgnoreMissileCollisions, ::Dodge, ::OnNewReadySpellEventHandler, ::TryGetSpawnLocation,
// ::CanMoveTo, ::GetDecoyFinalDestination, ::CreateDecoy, ::AdjustDecoy, <RunDecoy>d__41]: a harmless double of a creature
// the caster knows the tongue of, drawing foes while it runs to where the caster looked. The rays, capsules, the enemy
// prefab, the sounds and the sparkles are the host's; the catalogue is decoyCatalog.js.
import { PENWICK_TUNABLES } from './penwickTunables.js';
import { normalized, distance, rangeFloat, dice100 } from './minion.js';

const T = PENWICK_TUNABLES;
const toRad = Math.PI / 180;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export const DECOY_KEY = 'IllusoryDecoy';
export const DECOY_PREFIX = 'Penwick Decoy';
export const DECOY_TARGET_NAME = 'George, the decoy target bat';
/** [::SetProperties]: CasterOnly, Magic, the spell maker, Illusion, duration (15, 75, 90), magnitude (6, 30, 0). */
export const DECOY_PROPERTIES = Object.freeze({ key: DECOY_KEY, showSpellIcon: true, allowedTargets: 1, allowedElements: 16, allowedCraftingStations: 1, magicSkill: 24, supportDuration: true, durationCosts: Object.freeze([15, 75, 90]), supportMagnitude: true, magnitudeCosts: Object.freeze([6, 30, 0]) });
export const DECOY_TEXT = Object.freeze({ DisturbanceInFabricOfReality: 'DisturbanceInFabricOfReality', LackSkillToMaintain: 'LackSkillToMaintain', LostConcentration: 'LostConcentration' });
export const UNDEAD_TEAM = 13;
export const PLAYER_ENTITY_TYPE = 1;
export const CLASS_ENTITY_TYPE = 5;
export const MONSTER_ENTITY_TYPE = 4;
export const ATTRACT_SOUND = Object.freeze({ male: 17, female: 18 });
/** [::.cctor]: the reaches by the look, the nine turns, the three pitches. */
export const SCAN_NORMAL = Object.freeze([Math.fround(1.8), Math.fround(2.8)]);
export const SCAN_LOOKING_DOWN = Object.freeze([3, 4]);
export const SCAN_LEFT_RIGHT = Object.freeze([0, 5, -5, 15, -15, 30, -30, 45, -45]);
export const SCAN_DOWN_UP = Object.freeze([25, 0, -25]);

/** [::Start]: the magnitude clamped 1..100. */
export const decoyMagnitude = (raw) => Math.min(Math.max(raw, T['penwick.decoy.magnitudeMin']), T['penwick.decoy.magnitudeMax']);
/** [::Start]: the first agitation's clock, Random.Range(-0.4, 0.4) off now. */
export const initialAgitate = (time, roll) => Math.fround(time - rangeFloat(roll, -T['penwick.decoy.agitateJitter'], T['penwick.decoy.agitateJitter']));
/** [::Start]: no spot -> the cost back and the effect ended; the exception path says DisturbanceInFabricOfReality. */
export const startOutcome = (hasSpot) => (hasSpot ? { summon: true, refund: false, end: false } : { summon: false, refund: true, end: true });

/** [::MagicRound]: after the first round, Dice100(the decoy's language skill + Willpower / 3 + Personality / 3) or LackSkillToMaintain. */
export function maintainRoll({ firstRound, skillValue, willpower, personality, roll }) {
  if (firstRound) return { rolled: false, kept: true, chance: null, text: null };
  const d = T['penwick.decoy.maintainStatDivisor'];
  const chance = skillValue + Math.trunc(willpower / d) + Math.trunc(personality / d);
  const kept = dice100(roll, chance);
  return { rolled: true, kept, chance, text: kept ? null : DECOY_TEXT.LackSkillToMaintain };
}

/** [::ReapplyDecoyConstantEffects]: immune to disease and paralysis, never paralyzed, -200 to be hit. */
export const reapplyEffects = () => ({ immuneToDisease: true, immuneToParalysis: true, paralyzed: false, chanceToHitModifier: T['penwick.decoy.chanceToHitModifier'] });

/** [::VerifyDecoyTarget]: a decoy still running is kept on its target; its team the player's allies or the caster's. */
export function verifyDecoyTarget({ atTargetDestination, targetIsDecoyTarget, casterIsPlayer, decoyTeam, casterTeam }) {
  const retarget = !atTargetDestination && !targetIsDecoyTarget;
  const want = casterIsPlayer ? 1 : casterTeam;
  return { retarget, team: decoyTeam !== want ? want : null };
}

/** [::PlayAttractSound]: a class decoy cries MaleOi or FemaleLaugh by its gender (Genders: 0 male), a creature barks. */
export function attractSound({ decoyEntityType, gender }) {
  if (decoyEntityType === CLASS_ENTITY_TYPE) return { asset: gender === 0 ? ATTRACT_SOUND.male : ATTRACT_SOUND.female, bark: false };
  return { asset: null, bark: true };
}

/**
 * [::AgitateNearbyFoes]: every 1.5 s, skipped on Dice100.FailedRoll(Personality / 2); within Personality / 7 + 2 of the
 * decoy every hostile with a motor that is not the decoy, the caster, an ally (the caster's side), or undead is turned
 * on the decoy - one aimed at the caster losing that target first on Dice100(Personality). entities: [{ hasMotor,
 * isDecoy, isCaster, team, motorHostile, targetIsCaster }]. rolls: the gate, then one per turned foe.
 */
export function agitate({ time, lastAgitate, personality, casterIsPlayer, casterTeam, entities }, rolls) {
  if (!(Math.fround(time - lastAgitate) >= T['penwick.decoy.agitateInterval'])) return { due: false, lastAgitate, gated: false, radius: null, sound: false, foes: [] };
  const gate = Math.trunc(personality / T['penwick.decoy.agitatePersonalityDivisor']);
  if (!dice100(rolls(), gate)) return { due: true, lastAgitate: time, gated: true, radius: null, sound: false, foes: [] };
  const radius = Math.fround(Math.fround(personality / T['penwick.decoy.agitateRadiusDivisor']) + T['penwick.decoy.agitateRadiusBase']);
  const foes = [];
  entities.forEach((e, i) => {
    if (!e.hasMotor || e.isDecoy || e.isCaster) return;
    if (casterIsPlayer ? e.team === 1 : e.team === casterTeam) return;
    if (e.team === UNDEAD_TEAM || !e.motorHostile) return;
    const clearTarget = dice100(rolls(), personality) && e.targetIsCaster;
    foes.push({ index: i, clearTarget });
  });
  return { due: true, lastAgitate: time, gated: false, radius, sound: true, foes };
}

/** [::CheckCasterProximity]: an unconcealed caster within 1 - magnitude / 250 of the decoy ends it. */
export function casterProximity({ concealed, distance: d, magnitude }) {
  const threshold = Math.fround(1 - Math.fround(magnitude / T['penwick.decoy.proximityMagnitudeDivisor']));
  return { threshold, end: !concealed && d < threshold };
}

/**
 * [::Dodge]: a missile whose caster (if it has senses) aims at the decoy, within 5: a sidestep across the line, left or
 * right on Dice100(50), magnitude x 0.008 long. null when no dodge.
 */
export function dodgePlan({ decoyPos, hasCaster, casterSensesTargetIsDecoy, casterPos, magnitude }, roll) {
  if (!hasCaster) return null;
  if (casterSensesTargetIsDecoy === false) return null;
  if (!(distance(casterPos, decoyPos) < T['penwick.decoy.dodgeCasterReach'])) return null;
  const side = normalized(cross(sub(decoyPos, casterPos), [0, 1, 0]));
  const dir = scale(side, dice100(roll, T['penwick.decoy.dodgeSideChance']) ? 1 : -1);
  return { dir, dist: Math.fround(magnitude * T['penwick.decoy.dodgeMagnitudeScale']) };
}

/** [::Dodge]'s move: the sidestep where it fits, else the other way, else nowhere. canMove(dir) -> spot | null. */
export function dodgeMove(decoyPos, plan, canMove) {
  const a = canMove(plan.dir);
  if (a) return a;
  const b = canMove(scale(plan.dir, -1));
  return b || null;
}

/**
 * [::CheckForMissiles]: every spell missile within 5 of the decoy: its collisions ignored once (the dodge only then), the
 * decoy ended by one within 0.4. missiles: [{ alreadyIgnored, distance }]. The acts in order.
 */
export function missileSweep(missiles) {
  const acts = [];
  let end = false;
  missiles.forEach((m, i) => {
    const dodge = !m.alreadyIgnored;
    const hit = m.distance < T['penwick.decoy.missileHit'];
    acts.push({ index: i, ignore: dodge, dodge, end: hit });
    if (hit) end = true;
  });
  return { scan: T['penwick.decoy.missileScan'], acts, end };
}

/** [::OnNewReadySpellEventHandler]: readying another spell loses the decoy. */
export const onNewReadySpell = (hasDecoy) => ({ end: hasDecoy, text: hasDecoy ? DECOY_TEXT.LostConcentration : null });

/**
 * [::TryGetSpawnLocation]: the reaches (the far pair for a camera pitched past 45), the nine turns, the three pitches,
 * each spot the rotation x Euler(downUp, leftRight, 0) x forward out by the reach. basis: { right, up, forward } of the
 * caster (the camera for the player); cameraPitch: the camera's euler x, or null.
 */
export function spawnCandidates(position, basis, cameraPitch) {
  const down = cameraPitch !== null && cameraPitch > T['penwick.decoy.lookingDownPitchMin'] && !(cameraPitch > T['penwick.decoy.lookingDownPitchMax']);
  const reaches = down ? SCAN_LOOKING_DOWN : SCAN_NORMAL;
  const out = [];
  for (const reach of reaches) for (const yaw of SCAN_LEFT_RIGHT) for (const pitch of SCAN_DOWN_UP) {
    const p = pitch * toRad, y = yaw * toRad;
    const local = [Math.cos(p) * Math.sin(y), -Math.sin(p), Math.cos(p) * Math.cos(y)];
    const direction = [0, 1, 2].map((i) => basis.right[i] * local[0] + basis.up[i] * local[1] + basis.forward[i] * local[2]);
    out.push({ reach, yaw, pitch, direction, spot: add(position, scale(direction, reach)) });
  }
  return { lookingDown: down, candidates: out };
}

/** [::CanMoveTo]: a clear ray to the spot and a clear capsule (0.3 up and down, radius 0.4) there. probe -> { blocked, occupied }. */
export function chooseSpawn(candidates, probe) {
  for (let i = 0; i < candidates.length; i++) {
    const r = probe(candidates[i], i);
    if (r.blocked || r.occupied) continue;
    return i;
  }
  return null;
}
export const MOVE_CAPSULE = () => ({ halfHeight: T['penwick.decoy.capsuleHalf'], radius: T['penwick.decoy.capsuleRadius'] });

/** [::GetDecoyFinalDestination]: where the caster (the camera for the player) looks within 50, a hair short; else 50 out. */
export function finalDestination({ position, forward, hitPoint }) {
  if (hitPoint) return sub(hitPoint, scale(forward, T['penwick.decoy.destinationBack']));
  return add(position, scale(forward, T['penwick.decoy.destinationReach']));
}

/** [::CreateDecoy]: female on Dice100(50) else male (MobileGender 1 / 2); the player's own gender over 30 with faction 29. */
export function decoyGender({ roll, reputation, playerGender }) {
  let gender = dice100(roll, T['penwick.decoy.genderChance']) ? 2 : 1;
  if (reputation > T['penwick.decoy.genderReputation']) gender = playerGender === 0 ? 1 : 2;
  return gender;
}
export const decoyName = (mobileType) => `${DECOY_PREFIX} [${mobileType}]`;

/**
 * [::AdjustDecoy]: the harmless double - no damage, one health, no ranged, no magic, no doors, weightless, the caster's
 * team; the entity's gender the flip of the mobile's (as the IL has it), every resistance and tolerance 0 / 4, Willpower
 * 10, Strength 20, Agility 100, Dodging clamp(magnitude x 4, 1, 1000) + 160 for a monster, Stealth 0, Hand-to-Hand 1,
 * Streetwise 500, no magicka, no items, armour 60 all over; a yellow light in the dark; set on the ground under 2.4
 * (a flyer lifted 1.5); the caster's facing.
 */
export function adjustDecoy({ magnitude, decoyEntityType, casterIsPlayer, casterTeam, mobileGender, inDarkness, altitude, flying }) {
  const team = casterIsPlayer ? 1 : casterTeam;
  const dodging = Math.min(Math.max(magnitude * T['penwick.decoy.dodgingScale'], 1), T['penwick.decoy.dodgingMax']) + (decoyEntityType === MONSTER_ENTITY_TYPE ? T['penwick.decoy.monsterDodging'] : 0);
  const ground = altitude < T['penwick.decoy.groundAltitude'];
  return {
    mobile: { minDamage: 0, maxDamage: 0, minHealth: 1, maxHealth: 1, hasRangedAttack1: false, hasRangedAttack2: false, prefersRanged: false, parrySounds: false, minMetalToHit: -1, canOpenDoors: false, castsMagic: false, bloodIndex: 3, weight: 0, team },
    gender: mobileGender === 1 ? 1 : 0,
    resistances: { fire: 0, frost: 0, shock: 0, magic: 0 },
    career: { spellAbsorption: 0, fire: 4, frost: 4, magic: 4, poison: 4, shock: 4 },
    stats: { willpower: T['penwick.decoy.willpower'], strength: T['penwick.decoy.strength'], agility: T['penwick.decoy.agility'] },
    skills: { dodging, stealth: T['penwick.decoy.stealth'], handToHand: T['penwick.decoy.handToHand'], streetwise: T['penwick.decoy.streetwise'] },
    magicka: 0, maxMagicka: 0, health: 1, clearEquipment: true, clearItems: true, armor: T['penwick.decoy.armor'], team,
    light: inDarkness ? { local: [0, T['penwick.decoy.lightY'], T['penwick.decoy.lightZ']], color: 'yellow' } : null,
    ground: ground ? { align: T['penwick.decoy.groundAlign'], lift: flying ? T['penwick.decoy.flyingLift'] : 0 } : null,
    facing: 'caster',
  };
}

/** [<RunDecoy>d__41]: the arrival blink - shown and hidden by turns, the wait shrinking from 0.1 by 0.01. */
export function blinkSchedule() {
  const out = [];
  let delay = Math.fround(T['penwick.decoy.blinkDelay']);
  let shown = true;
  while (delay > T['penwick.decoy.blinkStep']) {
    delay = Math.fround(delay - T['penwick.decoy.blinkStep']);
    out.push({ shown, wait: delay });
    shown = !shown;
  }
  return out;
}

/** [<RunDecoy>d__41]: the decoy has arrived within 1.5 of its target, or stalled under 0.05 a poll. */
export const arrived = (toTarget, moved) => toTarget < T['penwick.decoy.arriveDistance'] || moved < T['penwick.decoy.arriveStill'];
export const ARRIVAL = () => ({ poll: T['penwick.decoy.arrivePoll'], sight: T['penwick.decoy.restSight'], hearing: T['penwick.decoy.restHearing'] });
