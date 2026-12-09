// Dungeon Traps 1.2.1 (GoatBoy-11) - DungeonTrapsMod's per-frame law beside the traps: noticing hidden triggers
// (twice a second, within 6 m, in sight, one roll per approach), the walked floor points, the reachable floors and
// the teleport glyph's landing, the camera shake, the red flash and the blindness veil.
import { add, dist } from './vec.js';
import { DETECT_RANGE, detectChance } from './rules.js';
import { d100 } from './random.js';

export const DETECT_EVERY = 0.5, WALKED_SPACING = 4, WALKED_SIGHT = 12;
export const FLASH_SECONDS = 0.4, SHAKE_SECONDS = 0.6, SHAKE_MAX_DEGREES = 2.5;
export const TELEPORT_MIN = 15, TELEPORT_TRAP_CLEAR = 3, TELEPORT_ATTEMPTS = 30;

/**
 * The detection pass (Update): for each hidden trap within DetectRange of the player, not yet rolled on this
 * approach and in line of sight from the camera to a point 0.2 m over it, one d100 against DetectChance; a success
 * reveals it, tallies Stealth once and says so. `draw` gives the unit roll (a fixed test roll overrides it).
 */
export function detectPass(traps, world, draw) {
  if (!world.settings.hiddenTraps || world.time < (world.nextDetect ?? 0) || traps.length === 0) return [];
  world.nextDetect = world.time + DETECT_EVERY;
  const out = [];
  for (const t of traps) {
    if (t.detected) continue;
    if (dist(world.playerPos, t.at) > DETECT_RANGE) { t.rolledNear = false; continue; }
    if (t.rolledNear || world.probe.linecast(world.cameraPos, add(t.at, [0, 0.2, 0]))) continue;
    t.rolledNear = true;
    const chance = detectChance(world.stealth, world.luck, !!world.sneaking);
    const roll = world.testDetectRoll > 0 ? world.testDetectRoll : d100(draw());
    if (roll > chance) { out.push({ trap: t, chance, roll, noticed: false }); continue; }
    t.detected = true;
    out.push({ trap: t, chance, roll, noticed: true, tally: 'Stealth', text: `You notice a ${t.triggerName}.` });
  }
  return out;
}

/** RecordWalked: the floor under a grounded, not swimming player, 4 m from every point already kept. */
export function recordWalked(walked, floor, grounded, swimming) {
  if (!grounded || swimming) return false;
  if (walked.length > 0 && dist(walked[walked.length - 1], floor) < WALKED_SPACING) return false;
  for (const w of walked) if (dist(w, floor) < WALKED_SPACING) return false;
  walked.push(floor);
  return true;
}

/** Trap spots in clear sight (12 m, a metre up) of a walked point, and the walked points: where a teleport may land. */
export function reachableFloors(walked, spotFloors, probe) {
  const result = [...walked];
  for (const p of spotFloors) for (const w of walked) if (dist(p, w) < WALKED_SIGHT && !probe.linecast(add(w, [0, 1, 0]), add(p, [0, 1, 0]))) { result.push(p); break; }
  return result;
}

/** TeleportAway: one of the reachable floors at least 15 m from here and 3 m from every trap, thirty tries; null if none. */
export function teleportAway(floors, from, traps, draw, halfHeight = 0.9) {
  if (floors.length === 0) return null;
  for (let attempt = 0; attempt < TELEPORT_ATTEMPTS; attempt++) {
    const p = floors[Math.floor(draw() * floors.length)];
    if (dist(p, from) < TELEPORT_MIN) continue;
    if (traps.some((t) => dist(t.at, p) < TELEPORT_TRAP_CLEAR)) continue;
    return add(p, [0, halfHeight + 0.05, 0]);
  }
  return null;
}

/** Shake: full within 5 m of the player, nothing beyond 20 m; the strength or 0. */
export const shakeStrength = (playerPos, at) => Math.max(0, Math.min(1, 1 - (dist(playerPos, at) - 5) / 15));
/** The shake's amplitude in degrees at time t after it started (random per axis up to it). */
export const shakeAmplitude = (strength, t) => (t >= SHAKE_SECONDS ? 0 : strength * (1 - t / SHAKE_SECONDS) * SHAKE_MAX_DEGREES);
/** The flash's alpha at time t after it started: the hit's alpha fading over 0.4 s; 0 when done. */
export const flashAt = (alpha, t) => (t >= FLASH_SECONDS ? 0 : alpha * (1 - t / FLASH_SECONDS));
/** The blindness veil's alpha: 0.95 for most of it, clearing over the last second. */
export const blindAlpha = (blindUntil, now) => (now < blindUntil ? 0.95 * Math.max(0, Math.min(1, blindUntil - now)) : 0);
