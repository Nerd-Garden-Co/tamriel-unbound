// Dungeon Traps 1.2.1 (GoatBoy-11) - the rigged containers: ChestTrap (a chest over one of the dungeon's treasure
// piles - plain, gas, fire, or a mimic; only the player opens it) and TrappedDoor (a dart from the frame, a puff of
// gas or a gout of flame at whoever opens the door; a fine wire glints now and then).
import { add, boundsCenter, boundsSize, norm, scale, sub } from './vec.js';
import { burn, findLiving, newGasCloud, poison, setsOff, GASES } from './hurt.js';
import { disarm as disarmRoll, DISARM } from './rules.js';
import { randomOf } from './random.js';
import { shootArrow } from './shooters.js';

export const CHEST_OUTCOMES = Object.freeze(['gas', 'fire', 'mimic', 'plain']);
export const CHEST_MIMIC = 2, CHEST_PLAIN = 3, MIMIC_TREASURE_PERCENT = 60;
export const DOOR_OUTCOMES = Object.freeze(['dart', 'gas', 'fire']);
export const GLINT_SECONDS = 0.2;

/** ChestTrap.Setup: mimics at mimicPercent; the rest half plain, half gas-or-fire; the gas kind; the loot hidden. */
export function chestSetup(trap, seed, lootId, mimicPercent) {
  const rng = randomOf(seed);
  trap.loot = lootId;
  trap.outcome = rng.next(100) < mimicPercent ? CHEST_MIMIC : rng.next(2) === 0 ? CHEST_PLAIN : rng.next(2);
  trap.gas = rng.next(GASES.length);
  trap.opened = false;
  trap.hideable = trap.outcome !== CHEST_PLAIN;
  trap.lootHidden = true;
}
export const chestTriggerName = (trap) => (trap.outcome === CHEST_MIMIC ? 'mimic' : 'trapped chest');
export function chestDescription(trap) {
  if (!trap.detected || trap.outcome === CHEST_PLAIN) return 'A sturdy chest, bound in iron.';
  return trap.outcome === CHEST_MIMIC ? "The chest's lid twitches. Something inside it is breathing." : 'A fine wire runs from the lid into the lock: the chest is trapped.';
}

/** The lid opens on the dungeon's own treasure: the chest gives way to its loot pile. */
export function chestOpen(trap) {
  if (trap.opened) return null;
  trap.opened = true; trap.lootHidden = false; trap.disarmed = true;
  return { open: true, sound: 'ActivateOpenGate', pitch: 0.6, loot: trap.loot };
}
/** The chest was a mimic: it becomes one; its treasure shows, shrunk, when it dies. */
export function chestAwaken(trap) {
  if (trap.opened) return null;
  trap.opened = true; trap.fired++; trap.detected = true; trap.disarmed = true;
  return { mimic: { at: trap.at, seed: trap.seed, loot: trap.loot } };
}

/** ChestTrap.Interact: grab/steal/info on a chest; the result carries the message and what to do. */
export function chestInteract(trap, mode, roll, skill) {
  if (trap.opened || trap.disarmed) return null;
  let r;
  if (mode === 'grab') {
    if (trap.outcome === CHEST_MIMIC) r = { text: "The chest's lid yawns open on rows of teeth!", ...chestAwaken(trap) };
    else if (trap.outcome === CHEST_PLAIN) r = { text: 'You lift the lid.', ...chestOpen(trap) };
    else r = { text: 'You lift the lid. Something clicks inside...', fire: true };
  } else if (mode === 'steal') {
    if (trap.outcome === CHEST_MIMIC) r = { text: 'As you work at the lock, the lid snaps at your fingers!', ...chestAwaken(trap) };
    else if (trap.outcome === CHEST_PLAIN) r = { text: 'You find no trap on the chest and open it.', ...chestOpen(trap) };
    else {
      const result = disarmRoll(skill, roll);
      r = { tally: 'Lockpicking', result };
      if (result === DISARM.Disarmed) Object.assign(r, { text: "You disarm the chest's trap and open it.", ...chestOpen(trap) });
      else if (result === DISARM.Triggered) Object.assign(r, { text: "You fumble and set off the chest's trap!", fire: true });
      else r.text = 'You cannot find a way to disarm the chest.';
    }
  } else r = { text: chestDescription(trap) };
  trap.lastInteraction = r.text;
  return r;
}

/** ChestTrap.Fire: a mimic wakes, a plain one opens, gas opens then clouds, fire burns the 1.8 x 1 x 1.8 box then opens. */
export function chestFire(trap, world) {
  if (trap.outcome === CHEST_MIMIC) return { ...chestAwaken(trap), end: true };
  if (trap.outcome === CHEST_PLAIN) return { ...chestOpen(trap), end: true };
  trap.detected = true;
  if (trap.outcome === 0) return { sound: 'SpellImpactPoison', ...chestOpen(trap), cloud: newGasCloud(trap.at, trap.gas) };
  const burns = findLiving(world.living, add(trap.at, [0, 1, 0]), [1.8, 1, 1.8]).map((e) => burn(trap, e, add(e.pos, [0, 0.5, 0]), world)).filter(Boolean);
  return { sound: 'SpellImpactFire', puff: 'fire', burns, ...chestOpen(trap), end: true };
}

/** Shrink: gold cut to 60 %; every other item kept at that chance while more than one remains (some always stays). */
export function shrinkTreasure(items, rng) {
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if (item.gold) item.stackCount = Math.max(1, Math.trunc(item.stackCount * MIMIC_TREASURE_PERCENT / 100));
    else if (items.length > 1 && rng.next(100) >= MIMIC_TREASURE_PERCENT) items.splice(i, 1);
  }
  return items;
}

/** TrappedDoor.Setup: the outcome and gas off the seed, the trap on the floor under the door's centre, the wires on each face. */
export function doorSetup(trap, seed, door, probe) {
  const rng = randomOf(seed);
  trap.rngGlint = rng;
  trap.door = door.id;
  trap.outcome = rng.next(DOOR_OUTCOMES.length);
  trap.gas = rng.next(GASES.length);
  const b = door.bounds ?? { min: sub(door.center, [0.5, 0.5, 0.5]), max: add(door.center, [0.5, 0.5, 0.5]) };
  trap.doorCenter = boundsCenter(b); trap.doorTop = b.max[1];
  const floor = probe.ray(trap.doorCenter, [0, -1, 0], 4);
  trap.at = floor ? floor.point : [trap.doorCenter[0], b.min[1], trap.doorCenter[2]];
  const size = boundsSize(b);
  trap.thinX = size[0] < size[2];
  const ext = scale(size, 0.5);
  trap.wires = [-1, 1].map((s) => { const off = trap.thinX ? [s * (ext[0] + 0.02), 0, 0] : [0, 0, s * (ext[2] + 0.02)]; return { at: add(add(trap.doorCenter, off), [0, -0.1, 0]), outward: norm(off), length: (trap.thinX ? size[2] : size[0]) * 0.8 }; });
  trap.handle = { center: trap.doorCenter, size: trap.thinX ? [size[0] + 0.2, size[1], size[2]] : [size[0], size[1], size[2] + 0.2] };
  trap.wasClosed = !!door.closed;
  trap.nextDoorPoll = 0; trap.glintUntil = 0;
  scheduleGlint(trap, 0);
}
const scheduleGlint = (trap, now) => { trap.nextGlint = now + 4 + trap.rngGlint.nextDouble() * 4; };

/** Update: the glint every 4-8 s for 0.2 s while closed and idle; the door opening with someone at it springs the trap. */
export function doorPoll(trap, world, doorClosed) {
  if (trap.disarmed) return null;
  const out = {};
  if (trap.glintUntil > 0 && (!doorClosed || trap.busy || world.time >= trap.glintUntil)) { trap.glintUntil = 0; out.glint = false; }
  if (doorClosed && !trap.busy && world.time >= trap.nextGlint) { trap.glintUntil = world.time + GLINT_SECONDS; out.glint = true; scheduleGlint(trap, world.time); }
  if (world.time < trap.nextDoorPoll) return out;
  trap.nextDoorPoll = world.time + 0.1;
  if (trap.wasClosed && !doorClosed && !trap.busy && setsOff(findLiving(world.living, trap.doorCenter, [1.8, 1.2, 1.8]), trap.at, world.playerPos, world.settings)) out.fire = true;
  trap.wasClosed = doorClosed;
  return out;
}

/** Whoever stands nearest the door (within 2.5 x 1.2 x 2.5), the player first if close (a metre's grace). */
export function doorVictim(trap, living) {
  let best = null, bestD = Infinity;
  for (const e of findLiving(living, trap.doorCenter, [2.5, 1.2, 2.5])) {
    const d = Math.hypot(...sub(e.pos, trap.doorCenter)) - (e.player ? 1 : 0);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}
/** Fire: the dart from the top of the frame at the victim (started on their side), the gas at them, or the flame round them; one shot. */
export function doorFire(trap, world) {
  trap.glintUntil = 0;
  const victim = doorVictim(trap, world.living);
  const out = { victim: victim?.id ?? null, end: 1, disarm: true };
  if (trap.outcome === 0) {
    let from = [trap.doorCenter[0], trap.doorTop - 0.1, trap.doorCenter[2]];
    const aim = victim ? add(victim.pos, [0, 0.3, 0]) : add(trap.doorCenter, [0, -1, 0]);
    const toward = sub(aim, from);
    from = add(from, scale(norm([toward[0], 0, toward[2]]), 0.5));
    out.sound = 'ArrowShoot'; out.arrow = shootArrow(trap, from, sub(aim, from), 0.45);
  } else if (trap.outcome === 1) { out.sound = 'SpellImpactPoison'; out.cloud = newGasCloud(victim ? victim.pos : trap.at, trap.gas); }
  else {
    const at = victim ? victim.pos : trap.doorCenter;
    out.sound = 'SpellImpactFire'; out.puff = 'fire';
    out.burns = findLiving(world.living, at, [1.6, 1.2, 1.6]).map((e) => burn(trap, e, add(e.pos, [0, 0.5, 0]), world)).filter(Boolean);
  }
  return out;
}
/** The door's dart carries arsenic. */
export function doorArrowHit(trap, target, world) {
  if (!poison(target, 'Arsenic', world, world.testNoSave)) return false;
  trap.poisoned = (trap.poisoned ?? 0) + 1;
  return true;
}
