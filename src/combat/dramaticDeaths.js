// M2-2: Dramatic Deaths 1.1.5 - a slain foe finishes its knockback before it is a corpse, off the IL
// (vendor/dramatic-deaths/il/Dramatic_Deaths.il.txt). The mod disables DFU's EnemyDeath and runs PerformDeath as a
// coroutine; here it is a pure step over a snapshot the host takes each frame, so the pools and the Rust twin replay
// one law. The host owns the sprite, the paralysis flag, the sounds and the corpse mint the outputs name.
import { SOUND } from '../systems/soundClips.js';

export const DRAMATIC_DEATHS_VENDOR = 'dramatic-deaths';
export const KNOCKBACK_BASE = 100;
export const QUEST_WAIT_TRIES = 100;
export const UNEQUIP_SLOT_FIRST = 12;
export const UNEQUIP_SLOT_LAST = 26;
export const DEATH_HIT_SOUND_COUNT = 5;
export const CORPSE_MIRROR_CYCLE = 12;
export const GROUNDER_RAY = 32;
export const GENDER_SECOND_COLUMN = 2;
export const MOBILE_FLYING = 'Flying';
export const ENTITY_TYPE_ENEMY_CLASS = 5;
export const KNIGHT_CITY_WATCH_ID = 146;

// GetHumanoidDeathSound: by RaceForSounds (1 Breton .. 8 Argonian) - the first column for every gender but 2, the second
// for 2; the city watch always asks with 2. The mod's own columns, pinned as it has them.
export const HUMANOID_DEATH_SOUNDS = Object.freeze({
  1: Object.freeze([45, 392]), 2: Object.freeze([48, 395]), 3: Object.freeze([51, 398]), 4: Object.freeze([54, 401]),
  5: Object.freeze([57, 404]), 6: Object.freeze([60, 407]), 7: Object.freeze([424, 410]), 8: Object.freeze([427, 42]),
});
export function humanoidDeathSound(race, gender) {
  const row = HUMANOID_DEATH_SOUNDS[race];
  if (!row) return -1;
  return gender === GENDER_SECOND_COLUMN ? row[1] : row[0];
}

export const readDeathSettings = (read) => Object.freeze({ minimumKnockbackScale: num(read('Main.MinimumKnockbackScale'), 1.0) });
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export const knockbackFloor = (scale) => KNOCKBACK_BASE * scale;

/** The death cry: a class foe's PAIN3 by race and gender (the watch as 2), anyone else's attack sound. */
export function deathCry({ entityType, mobileId, race, gender, attackSound }) {
  if (entityType !== ENTITY_TYPE_ENEMY_CLASS) return attackSound;
  return humanoidDeathSound(race, mobileId === KNIGHT_CITY_WATCH_ID ? GENDER_SECOND_COLUMN : gender);
}

/** The Hit clip at the fall: Hit1 + Range(0, 5). `roll` is the host's 0..1 stream. */
export const deathHitSound = (roll) => SOUND.Hit1 + Math.min(DEATH_HIT_SOUND_COUNT - 1, Math.floor(roll * DEATH_HIT_SOUND_COUNT));

/** The slots the mod unequips on the way down (ItemEquipTable 12..26). */
export const unequipSlots = () => { const out = []; for (let s = UNEQUIP_SLOT_FIRST; s <= UNEQUIP_SLOT_LAST; s++) out.push(s); return out; };

export const startDeath = (questFoe) => ({ phase: 'start', tries: 0, questFoe: !!questFoe });

/**
 * One frame of PerformDeath. `snap` is what the host sees now: the motor's knockbackSpeed, whether the controller is
 * grounded, whether the foe flies (MobileEnemy.Behaviour), the quest resource's IsFoeDead (null without one), and the
 * roll for the Hit clip. Answers the next state and the frame's orders; `complete` is CompleteDeath(true), `abort` the
 * quest foe that never agreed to die (the mod drops the death and mints nothing).
 */
export function deathStep(state, snap, settings) {
  const floor = knockbackFloor(settings.minimumKnockbackScale);
  const lift = (kb) => (kb < floor ? floor : kb);
  const out = { state, knockbackSpeed: snap.knockbackSpeed, hurt: false, paralyze: false, prepare: null, complete: false, abort: false };
  let phase = state.phase;
  let tries = state.tries;
  if (phase === 'start') {
    out.knockbackSpeed = lift(snap.knockbackSpeed); out.hurt = true;
    if (state.questFoe) { phase = 'questWait'; out.state = { ...state, phase, tries: 0 }; return out; }
    phase = 'prepare';
  } else if (phase === 'questWait') {
    if (snap.questFoeDead !== true) {
      if (tries >= QUEST_WAIT_TRIES) { out.abort = true; out.state = { ...state, phase: 'aborted' }; return out; }
      out.knockbackSpeed = lift(snap.knockbackSpeed); out.hurt = true; tries += 1;
      out.state = { ...state, tries };
      return out;
    }
    phase = 'prepare';
  }
  if (phase === 'prepare') {
    out.prepare = Object.freeze({
      unequip: unequipSlots(), hitSound: deathHitSound(snap.roll ?? 0), stopVoice: true, deathSound: deathCry(snap),
      clearSpellBundles: true, layer: 'Player',
    });
    out.hurt = true; out.paralyze = true;
    out.state = { ...state, phase: 'hold', tries };
    return out;
  }
  if (phase === 'hold') {
    if (snap.knockbackSpeed > 0 || !(snap.grounded || snap.flying)) { out.hurt = true; out.paralyze = true; return out; }
    out.complete = true; out.state = { ...state, phase: 'done' };
    return out;
  }
  return out;
}

/**
 * CompleteDeath(alert): the corpse as DFU mints it - the texture by gender (the female one where the row has it), the
 * kill notice unless the setting silences it, BodyFall at the body, every second body mirrored, the counter 0..11.
 * `alert` false is OnDisable's silent completion: the foe is deactivated and no corpse is made (pinned as the mod has it).
 */
export function completeDeath({ alert, deaths, gender, corpseTexture, femaleCorpseTexture, disableDeathAlert, targetingPlayer }) {
  const out = { clearAlert: !!targetingPlayer, corpse: null, notice: false, mirror: false, deaths };
  if (!alert) return out;
  out.notice = !disableDeathAlert;
  out.corpse = gender === GENDER_SECOND_COLUMN && femaleCorpseTexture ? femaleCorpseTexture : corpseTexture;
  out.mirror = deaths % 2 === 0;
  out.deaths = deaths < CORPSE_MIRROR_CYCLE - 1 ? deaths + 1 : 0;
  return out;
}

/** DramaticDeathsCorpseGrounder: the body dropped to the floor under it plus half its height; no floor keeps it. */
export function groundCorpse(pos, floorBelow, halfHeight) {
  if (floorBelow == null) return [pos[0], pos[1], pos[2]];
  return [pos[0], floorBelow + halfHeight, pos[2]];
}
