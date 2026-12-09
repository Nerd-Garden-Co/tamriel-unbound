// Dungeon Traps 1.2.1 (GoatBoy-11) - Trap.cs's harm: who sets a trap off and who it may harm (SetsOff, IsFollower,
// Harms), a hit's amount (Hurt, Burn through the fire saving throw), the poison gate (Poison), the holds that
// paralyse (Hold/IsHeld/Release) and the gas cloud's breaths (GasCloud/Breathe). The entity rows the law reads:
// { id, player, follower, health, maxHealth, pos, radius, height }; the hosts' seams are passed in as `world`.
import { damage, enemySetsOff } from './rules.js';
import { add } from './vec.js';

export const CLOUD_RADIUS = 2.2, CLOUD_SECONDS = 6, PUFF_EVERY = 0.35, BREATH_EVERY = 0.3;
export const GASES = Object.freeze(['Nux_Vomica', 'Somnalius']);
export const GAS_NAMES = Object.freeze(['poison gas', 'sleeping gas']);
export const VENOMS = Object.freeze(['Arsenic', 'Moonseed', 'Drothweed', 'Nux_Vomica']);

/** On the player's side: DFU's ally team (summons, charm, follower mods). */
export const isFollower = (e) => !e.player && !!e.follower;

/** Whether these, newly on the trigger, set it off: the player always; followers and monsters per the settings. */
export function setsOff(on, trapPos, playerPos, settings) {
  for (const e of on) {
    if (e.player) return true;
    if (isFollower(e)) { if (settings.followersTrigger) return true; continue; }
    if (playerPos && enemySetsOff(settings.enemyTriggers, Math.hypot(trapPos[0] - playerPos[0], trapPos[1] - playerPos[1], trapPos[2] - playerPos[2]))) return true;
  }
  return false;
}

/** Whether traps may harm this one: the player always; followers and monsters per their settings. */
export const harms = (e, settings) => (e.player ? true : isFollower(e) ? settings.followersHurt : settings.enemiesHurt);

/** Living entities whose capsule (a box of radius x half height) touches the box; the player and foes alike. */
export function findLiving(living, center, half, frame = null) {
  const out = [];
  for (const e of living) {
    if (!(e.health > 0)) continue;
    const r = e.radius ?? 0.3, hh = (e.height ?? 1.8) / 2;
    const d = [e.pos[0] - center[0], e.pos[1] - center[1], e.pos[2] - center[2]];
    const l = frame ? [d[0] * frame.right[0] + d[1] * frame.right[1] + d[2] * frame.right[2], d[0] * frame.up[0] + d[1] * frame.up[1] + d[2] * frame.up[2], d[0] * frame.forward[0] + d[1] * frame.forward[1] + d[2] * frame.forward[2]] : d;
    if (Math.abs(l[0]) <= half[0] + r && Math.abs(l[1]) <= half[1] + hh && Math.abs(l[2]) <= half[2] + r) out.push(e);
  }
  return out;
}

/**
 * Health damage to a player or enemy (no attacker: nobody turns hostile): the kind's roll off the trap's own
 * stream, scaled by `percent`, at least 1. Returns the hit record { id, amount, at, player, grunt, flash } or null
 * when the trap may not harm this one; `hits`/`lastHit` on the trap are kept as the mod keeps them.
 */
export function hurt(trap, target, at, world, percent = 100) {
  if (!harms(target, world.settings)) return null;
  const amount = Math.max(1, Math.trunc(damage(trap.kind, world.playerLevel ?? 1, world.settings.damagePercent, trap.rng) * percent / 100));
  const before = target.health;
  target.health = Math.max(0, target.health - amount);
  trap.hits++;
  trap.lastHit = `${target.name ?? target.id} -${amount}`;
  const harmed = target.health < before;
  const hit = { id: target.id, amount, at, player: !!target.player, harmed };
  if (harmed) {
    if (target.player) { hit.grunt = painVoice(amount, target.maxHealth); hit.flash = flashAlpha(amount / Math.max(1, target.maxHealth)); }
    else hit.react = enemyReacts(target, amount);
  }
  return hit;
}

/** Fire: the hit scaled by the target's saving throw against fire (0 = resisted, logged as such). */
export function burn(trap, target, at, world) {
  if (!harms(target, world.settings)) return null;
  const percent = world.savingThrow ? world.savingThrow('Fire', 'Fire', target) : 100;
  if (percent <= 0) { trap.hits++; trap.lastHit = `${target.name ?? target.id} resisted fire`; return { id: target.id, amount: 0, resisted: true }; }
  return hurt(trap, target, at, world, percent);
}

/** The red flash's alpha for a hit of this share of max health: 0.3-0.6. */
export const flashAlpha = (share) => Math.max(0.3, Math.min(0.6, 0.3 + share));
/** The player's pain grunt: the hard one at a quarter of max health or more (DFU's own gender/race clip). */
export const painVoice = (amount, maxHealth) => ({ hard: amount >= Math.trunc(maxHealth / 4) });
/** An enemy's reaction: a thud, then a combat voice (people; the hard one at a quarter) or the creature's own bark. */
export const enemyReacts = (target, amount) => (target.classEnemy ? { thud: true, voice: true, hard: amount >= Math.trunc((target.maxHealth ?? 1) / 4) } : { thud: true, bark: true });

/**
 * DFU's poisoning without its level-1 quirk: a Poison-immune career, a racial immunity, then the saving throw
 * (unless skipped), then the poison itself. True if it took. `world.poison(target, name)` assigns it.
 */
export function poison(target, name, world, skipSave = false) {
  if (!harms(target, world.settings)) return false;
  if (target.poisonImmune) return false;
  if (target.racialPoisonImmune) return false;
  if (!skipSave && world.savingThrow && world.savingThrow('DiseaseOrPoison', 'Poison', target) === 0) return false;
  world.poison?.(target, name);
  target.poisoned = (target.poisoned ?? 0) + 1;
  return true;
}

/** Holds someone for a few seconds (DFU's paralysis flag); a longer hold already running stands. */
export function hold(holds, target, seconds, now, settings) {
  if (!target || !harms(target, settings)) return false;
  const until = now + seconds;
  const old = holds.get(target.id);
  if (old != null && old >= until) return false;
  holds.set(target.id, until);
  target.paralyzed = true;
  return true;
}
export const isHeld = (holds, target) => !!target && holds.has(target.id);
/** Each frame after the entities' effect updates: the flag set again while the hold runs, cleared when it ends. */
export function releaseHolds(holds, living, now) {
  const released = [];
  for (const [id, until] of [...holds]) {
    const e = living.find((x) => x.id === id);
    if (e && now < until) { e.paralyzed = true; continue; }
    holds.delete(id);
    if (e && !e.paralyzeEffect) { e.paralyzed = false; released.push(id); }
  }
  return released;
}

/**
 * A cloud of gas round `center` for CloudSeconds: puffs every 0.35 s until the last 1.5 s, a breath pass every
 * 0.3 s over everyone in the 2.2 x 1 x 2.2 box, each breathed once. Stepped by the host; returns the breaths.
 */
export function gasCloudStep(cloud, trap, world, dt) {
  const events = [];
  cloud.t += dt;
  if (cloud.t >= cloud.nextPuff && cloud.t < CLOUD_SECONDS - 1.5) { events.push({ puff: cloud.gas }); cloud.nextPuff = cloud.t + PUFF_EVERY; }
  if (cloud.t >= cloud.nextBreath) {
    cloud.nextBreath = cloud.t + BREATH_EVERY;
    for (const e of findLiving(world.living, add(cloud.center, [0, 1, 0]), [CLOUD_RADIUS, 1, CLOUD_RADIUS])) {
      if (cloud.breathed.has(e.id)) continue;
      cloud.breathed.add(e.id);
      events.push(breathe(trap, e, cloud.gas, world));
    }
  }
  cloud.done = cloud.t >= CLOUD_SECONDS;
  return events;
}
export const newGasCloud = (center, gas) => ({ center, gas, t: 0, nextPuff: 0, nextBreath: 0, breathed: new Set(), done: false });

function breathe(trap, target, gas, world) {
  if (!harms(target, world.settings)) return { breath: target.id, spared: true };
  trap.breaths = (trap.breaths ?? 0) + 1;
  const took = poison(target, GASES[gas], world, world.testNoSave);
  const out = { breath: target.id, gas: GAS_NAMES[gas], took, player: !!target.player };
  if (!took) return out;
  trap.poisoned = (trap.poisoned ?? 0) + 1;
  trap.hits++;
  trap.lastHit = `${target.name ?? target.id} ${GAS_NAMES[gas]}`;
  out.react = target.player ? painVoice(1, target.maxHealth) : enemyReacts(target, 1);
  return out;
}
