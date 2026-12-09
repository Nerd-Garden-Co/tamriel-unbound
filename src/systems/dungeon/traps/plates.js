// Dungeon Traps 1.2.1 (GoatBoy-11) - Trap.cs's pressure plate: the poll (every 0.1 s, anyone newly on the trigger
// sets it off, whoever stood there when it appeared must step off first), Run (busy, fired, revealed, the click),
// and the plate family's fires as timelines: SpikeTrap, BearTrap, AlarmTrap, GasVentTrap, GlyphTrap.
import { KIND } from './rules.js';
import { findLiving, hurt, hold, newGasCloud, setsOff, GASES } from './hurt.js';
import { add } from './vec.js';
import { PLATE_SIZE } from './floor.js';

export const POLL_INTERVAL = 0.1;
export const SPIKE_HEIGHT = 0.75, SPIKE_WARNING = 0.4;
export const BEAR_HOLD_SECONDS = 3, BEAR_SIZE = 0.75;
export const ALARM_RADIUS = 40;
export const GAS_VENT_SIZE = 1.2;
export const GLYPH_ELEMENTS = Object.freeze(['fire', 'frost', 'shock', 'paralysis', 'silence', 'curse', 'blindness', 'teleport']);
export const GLYPH_FIRST_OPTIONAL = 4, GLYPH_BLINDNESS = 6, GLYPH_TELEPORT = 7, GLYPH_BLIND_SECONDS = 8;
/** The classic spells each glyph casts, first found by name (0-199 of SPELLS.STD); blindness and teleport are the mod's own. */
export const GLYPH_SPELL_NAMES = Object.freeze([['Fireball', 'Fire Storm', "God's Fire"], ['Ice Bolt', 'Ice Storm', 'Frostbite'], ['Shock', 'Lightning', 'Wildfire'], ['Paralysis', 'Hold Humanoid'], ['Silence', 'Far Silence'], ['Strength Leech', 'Magicka Leech', 'Spell Drain'], [], []]);
export const GLYPH_SOUNDS = Object.freeze(['SpellImpactFire', 'SpellImpactCold', 'SpellImpactShock', 'SpellImpactMagic', 'SpellImpactMagic', 'SpellImpactPoison', 'SpellImpactMagic', 'SpellImpactShock']);

/** The plate's trigger box: up to 0.7 m above the plate (walkers and low flyers, not levitators). */
export const triggerBox = (trap) => ({ center: add(trap.at, [0, 0.35, 0]), half: [trap.size / 2, 0.35, trap.size / 2] });

/**
 * Trap.Update's poll: whether this poll sets the trap off. `items` = a free Physical Items item lies on it.
 * Mutates trap.occupied / trap.polled; returns true when Run should start.
 */
export function pollPlate(trap, world, items = false) {
  if (trap.disarmed || world.time < trap.nextPoll) return false;
  trap.nextPoll = world.time + POLL_INTERVAL;
  const { center, half } = triggerBox(trap);
  const on = findLiving(world.living, center, half, trap.frame3 ?? null);
  const now = on.length > 0 || items;
  const fire = now && !trap.occupied && !trap.busy && trap.polled && (items || setsOff(on, trap.at, world.playerPos, world.settings));
  trap.occupied = now;
  trap.polled = true;
  return fire;
}

/** Run's start: busy, fired, revealed (a sprung trap is no secret), the click. False when still busy (FireNow). */
export function runStart(trap) {
  if (trap.busy) return false;
  trap.busy = true;
  trap.fired++;
  reveal(trap);
  return true;
}
export const runEnd = (trap) => { trap.busy = false; };
export function reveal(trap) { if (!trap.detected) { trap.detected = true; return true; } return false; }
export function disarmTrap(trap) { trap.disarmed = true; }

/** SpikeTrap.Fire as a timeline; `hit` is applied by the host at its time with hitSpikes. */
export const spikeTimeline = () => [
  { t: SPIKE_WARNING, show: 'spikes', sound: 'Parry1' }, { t: SPIKE_WARNING, move: ['spikes', -SPIKE_HEIGHT, 0, 0.08] },
  { t: SPIKE_WARNING + 0.08, hit: 'spikes' }, { t: SPIKE_WARNING + 0.08 + 1.2, sound: 'ActivateRatchet', pitch: 0.6 },
  { t: SPIKE_WARNING + 1.28, move: ['spikes', 0, -SPIKE_HEIGHT, 0.5] }, { t: SPIKE_WARNING + 1.78, hide: 'spikes' }, { t: SPIKE_WARNING + 3.28, end: true },
];
export const hitSpikes = (trap, world) => findLiving(world.living, add(trap.at, [0, 0.6, 0]), [PLATE_SIZE / 2, 0.6, PLATE_SIZE / 2]).map((e) => hurt(trap, e, e.pos, world)).filter(Boolean);

/** BearTrap.Fire: jaws shut over 0.08 s, a bite and a hold for everyone in the box, then the jaws stay shut. */
export const bearTimeline = () => [{ t: 0, sound: 'Parry1', pitch: 1.2 }, { t: 0, move: ['jaws', 0, 1, 0.08] }, { t: 0.08, sound: 'Hit2' }, { t: 0.08, hit: 'bear' }, { t: 0.08, end: true, disarm: true }];
export function hitBear(trap, world) {
  const out = [];
  for (const e of findLiving(world.living, add(trap.at, [0, 0.4, 0]), [trap.size / 2, 0.4, trap.size / 2])) {
    const h = hurt(trap, e, e.pos, world);
    const held = hold(world.holds, e, BEAR_HOLD_SECONDS, world.time, world.settings);
    out.push({ id: e.id, hit: h, held, text: e.player && h ? 'The jaws of a bear trap clamp onto your leg!' : null });
  }
  trap.shut = true;
  return out;
}

/** AlarmTrap.Fire: the bell, the line if the player is within earshot, every hostile within 40 m called. */
export const alarmTimeline = () => [{ t: 0, sound: 'Bells' }, { t: 0, alert: ALARM_RADIUS }, { t: 4, end: true }];
/** Hostile monsters within radius (not followers, not the dead) head for the point as if they heard the player there. */
export function alert(point, radius, living) {
  const called = [];
  for (const e of living) {
    if (e.player || !(e.health > 0) || !e.hostile || e.follower) continue;
    if (Math.hypot(e.pos[0] - point[0], e.pos[1] - point[1], e.pos[2] - point[2]) > radius) continue;
    called.push({ id: e.id, retarget: !e.targetInSight, lastKnown: point, giveUp: 200 });
  }
  return called;
}
export const alarmText = (trap, playerPos) => (playerPos && Math.hypot(playerPos[0] - trap.at[0], playerPos[1] - trap.at[1], playerPos[2] - trap.at[2]) < ALARM_RADIUS ? 'A bell clangs somewhere in the dark...' : null);

/** GasVentTrap: the gas drawn off the seed (0 poison, 1 sleeping); Fire = the sound, the cloud, two seconds more. */
export const gasVentTimeline = (trap) => [{ t: 0, sound: 'SpellImpactPoison' }, { t: 0, cloud: newGasCloud(trap.at, trap.gas) }, { t: 'cloud+2', end: true }];
export const gasOf = (rng) => rng.next(GASES.length);

/** GlyphTrap.Setup: the spell off the seed, from the four originals plus the optional four switched on. */
export function glyphSpell(rng, glyphSpells) {
  const allowed = [];
  for (let k = 0; k < GLYPH_ELEMENTS.length; k++) if (k < GLYPH_FIRST_OPTIONAL || glyphSpells[k - GLYPH_FIRST_OPTIONAL]) allowed.push(k);
  return allowed[rng.next(allowed.length)];
}
export const glyphTimeline = (trap) => [{ t: 0, texture: ['glyph', 1], sound: GLYPH_SOUNDS[trap.spell], puff: trap.spell }, { t: 0, hit: 'glyph' }, { t: 0.6, texture: ['glyph', 'rest'] }, { t: 4, end: true }];
/**
 * GlyphTrap.Cast on everyone in the plate's box: blindness blinds the player (8 s) or holds a monster 2 s; teleport
 * sends them away through `world.teleportAway`; a classic spell is assigned (the player as caster, so their saving
 * throws and absorption apply) with a blow felt for 0-2 only; a missing spell deals plain damage for 0-2.
 */
export function hitGlyph(trap, world) {
  const out = [];
  for (const e of findLiving(world.living, add(trap.at, [0, 1, 0]), [PLATE_SIZE / 2, 1, PLATE_SIZE / 2])) {
    if (!world.settings.enemiesHurt && !e.player && !e.follower) { out.push({ id: e.id, spared: true }); continue; }
    if (e.follower && !world.settings.followersHurt) { out.push({ id: e.id, spared: true }); continue; }
    const s = trap.spell;
    if (s === GLYPH_BLINDNESS || s === GLYPH_TELEPORT) {
      trap.hits++; trap.lastHit = `${e.name ?? e.id} ${GLYPH_ELEMENTS[s]}`;
      let moved = false;
      if (s === GLYPH_TELEPORT) moved = !!world.teleportAway?.(e, trap.at);
      else if (e.player) world.blind = world.time + GLYPH_BLIND_SECONDS;
      else hold(world.holds, e, 2, world.time, world.settings);
      out.push({ id: e.id, spell: GLYPH_ELEMENTS[s], moved, text: e.player ? (s !== GLYPH_TELEPORT ? 'A black flash: you are blinded!' : moved ? 'The glyph flares and the world lurches around you!' : 'The glyph flares, then fizzles.') : null });
      continue;
    }
    const spell = world.classicSpell?.(GLYPH_SPELL_NAMES[s]) ?? null;
    if (spell) {
      trap.hits++; trap.lastHit = `${e.name ?? e.id} ${GLYPH_ELEMENTS[s]}`;
      const r = { id: e.id, spell: GLYPH_ELEMENTS[s], cast: spell, caster: e.player ? e.id : null };
      if (s < 3) r.felt = e.player ? { grunt: { hard: true }, flash: 0.25 } : { react: { thud: true, hard: true } };
      out.push(r);
    } else if (s < 3) out.push({ id: e.id, spell: GLYPH_ELEMENTS[s], plain: hurt(trap, e, add(e.pos, [0, 1, 0]), world) });
    else out.push({ id: e.id, spell: GLYPH_ELEMENTS[s], nothing: true });
  }
  return out;
}

export const PLATE_KINDS = Object.freeze([KIND.Spikes, KIND.BearTrap, KIND.Alarm, KIND.Gas, KIND.Glyph]);
