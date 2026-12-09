// MB-F: BLOOD N' DIRT 1.0.1 (GoatBoy-11, Nexus 1447) - the law, 1:1 off the shipped
// sources (vendor/blood-n-dirt/src/BloodRules.cs + BloodOverlay.cs). Every enemy wears blood by the health it has lost
// and dirt by the time it has spent fighting, as an overlay the mod's mask cuts (eight facing columns of 1:2 cells, a
// pattern row and a turn picked per enemy from its save id) that turns with the billboard and bobs with its walk. The
// numbers are here; render/bloodOverlay.js draws the mask over the sprite under a blend mode, and combat/bloodNDirtHost.js
// carries each foe's state through this law.

export const BLOOD_N_DIRT_VENDOR = 'blood-n-dirt';
export const FACINGS = 8;
/** Damage never reaches mask white (1.0), so white pixels never bleed. */
export const MAX_DAMAGE = 0.99;
/** Bloodless enemies whose blood splash is still red: Gargoyle, Fire/Iron/Ice Atronach; DEE's golems and the wisp. */
export const NO_BLOOD = Object.freeze([22, 35, 36, 38, 270, 283, 284, 286]);
/** Seconds of fighting that take an enemy from its starting dirt to fully dirty. */
export const COMBAT_SECONDS_TO_FULL = 90;
/** Game seconds out of battle before an ally starts getting cleaner (2 game minutes). */
export const CLEAN_AFTER_GAME_SECONDS = 120;
/** Game seconds out of battle that take an ally from filthy to clean (2 game hours). */
export const CLEAN_GAME_SECONDS_TO_FULL = 7200;
export const CHECK_EVERY_FRAMES = 20;
/** Walking speed (m/s) above which the overlay bobs with the walk animation, and how long a step is held. */
export const MOVING_SPEED = 0.5;
export const MOVING_HOLD_SECONDS = 0.3;
/** Shader _Mode values, in modsettings.json order. */
export const MODES = Object.freeze(['tint', 'normal', 'multiply', 'overlay', 'softlight', 'hardlight', 'colour']);

/** System.Math.Round's default: to even on a half. */
export const roundToEven = (x) => {
  const f = Math.floor(x);
  const d = x - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
};

/**
 * DFU's facing index (DaggerfallMobileUnit.UpdateOrientation): 0 = the enemy faces the camera, 2 = camera on its left,
 * 4 = its back, 6 = camera on its right. dir = camera minus billboard, forward the billboard parent's.
 */
export function facing(dirX, dirZ, forwardX, forwardZ) {
  const dirLength = Math.sqrt(dirX * dirX + dirZ * dirZ);
  const forwardLength = Math.sqrt(forwardX * forwardX + forwardZ * forwardZ);
  if (dirLength < 1e-6 || forwardLength < 1e-6) return 0;
  const cos = (dirX * forwardX + dirZ * forwardZ) / (dirLength * forwardLength);
  const angle = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
  const crossY = dirZ * forwardX - dirX * forwardZ;
  const facingAngle = angle * -(crossY >= 0 ? 1 : -1);   // Mathf.Sign(0) is 1
  const f = -Math.trunc(roundToEven(facingAngle / (360 / FACINGS)));
  return ((f % FACINGS) + FACINGS) % FACINGS;
}
/** Mask column: generic masks are also turned by the enemy's own random offset. */
export const cell = (facingIndex, turn) => (facingIndex + turn) % FACINGS;
export function damage(currentHealth, maxHealth) {
  if (maxHealth <= 0) return 0;
  return Math.max(0, Math.min(MAX_DAMAGE, 1 - currentHealth / maxHealth));
}
/** Blood splash 2 means dust or ectoplasm (skeletons, ghosts, mummies, liches); stone, fire, ice, iron and light do not bleed. */
export const bleeds = (enemyId, bloodIndex) => bloodIndex !== 2 && !NO_BLOOD.includes(enemyId);
/** Class enemies (people) start cleaner than monsters. */
export const isHuman = (enemyId, humanAffinity) => enemyId >= 128 || humanAffinity;

const U64 = (1n << 64n) - 1n;
/** SplitMix64: neighbouring save ids give unrelated patterns. */
export function mix(x) {
  let z = (BigInt(x) + 0x9E3779B97F4A7C15n) & U64;
  z = ((z ^ (z >> 30n)) * 0xBF58476D1CE4E5B9n) & U64;
  z = ((z ^ (z >> 27n)) * 0x94D049BB133111EBn) & U64;
  return z ^ (z >> 31n);
}
/** Dirt an enemy already has when met: people 0-0.25, monsters 0.1-0.5, 0.2 more in dungeons; never over 0.7. */
export function startDirt(seed, human, inDungeon) {
  const roll = Number(mix(BigInt(seed) ^ 0xD1B54A32D192ED03n) >> 11n) / 2 ** 53;
  const dirt = human ? roll * 0.25 : 0.1 + roll * 0.4;
  return Math.min(0.7, dirt + (inDungeon ? 0.2 : 0));
}
/** An ally's fighting seconds after cleaning for that many game seconds; negative below its starting dirt, down to spotless. */
export function clean(combatSeconds, startDirtValue, gameSeconds) {
  const cleaned = combatSeconds - (Math.max(0, gameSeconds) * COMBAT_SECONDS_TO_FULL) / CLEAN_GAME_SECONDS_TO_FULL;
  return Math.max(-startDirtValue * COMBAT_SECONDS_TO_FULL, Math.min(combatSeconds, cleaned));
}
/** Starting dirt plus fighting time, in steps of 1/50 so the shader is updated only now and then. */
export function dirt(startDirtValue, combatSeconds) {
  const d = Math.max(0, Math.min(1, startDirtValue + combatSeconds / COMBAT_SECONDS_TO_FULL));
  return roundToEven(d * 50) / 50;
}
/** Bob step in sprite pixels for an animation-frame count: 0, up, 0, down, repeating. */
export const bob = (phase) => [0, 1, 0, -1][((phase % 4) + 4) % 4];
/** Pattern rows in a mask: 8 columns, each cell twice as tall as wide; 0 = the wrong size. */
export function maskRows(width, height) {
  const cellWidth = Math.trunc(width / FACINGS);
  if (cellWidth <= 0 || width % FACINGS !== 0 || height <= 0 || height % (cellWidth * 2) !== 0) return 0;
  return Math.trunc(height / (cellWidth * 2));
}
/** The pattern row and the turn an enemy gets from its seed; a custom (per-enemy) mask is drawn for each facing, so it is never turned. */
export function pick(seed, rows, turnable) {
  const mixed = mix(seed);
  return { row: rows > 0 ? Number(mixed % BigInt(rows)) : 0, turn: turnable ? Number((mixed >> 32n) % BigInt(FACINGS)) : 0 };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const bool = (v, d) => (typeof v === 'boolean' ? v : d);
const int = (v, d) => (Number.isFinite(v) ? Math.trunc(v) : d);
/** ApplySettings: each key on its own with the mod's fallback; Detail is the stored step plus one, 1..6; opacities 0..1. */
export function readBloodSettings(read) {
  return Object.freeze({
    blood: bool(read('Blood.Blood'), true),
    dirt: bool(read('Dirt.Dirt'), true),
    bloodMode: clamp(int(read('Blood.BlendMode'), 3), 0, MODES.length - 1),
    dirtMode: clamp(int(read('Dirt.BlendMode'), 4), 0, MODES.length - 1),
    detail: clamp(int(read('Pixels.Detail'), 3) + 1, 1, 6),
    bloodOpacity: clamp(int(read('Blood.Opacity'), 85), 0, 100) / 100,
    dirtOpacity: clamp(int(read('Dirt.Opacity'), 50), 0, 100) / 100,
  });
}

/**
 * BloodOverlay.Start: one enemy's overlay state. `foe` = { enemyId, bloodIndex, affinity }, `mask` = { rows, custom }
 * (the generic mask's rows, or the enemy's own), `seed` its save id (a random one where it has none), `inDungeon` where it
 * is met; `savedCombat` the fighting seconds a save kept for it.
 */
export function startOverlay(seed, foe, mask, { inDungeon = false, savedCombat = 0 } = {}) {
  const s = BigInt(seed);
  const { row, turn } = pick(s, mask.rows, !mask.custom);
  return {
    row, turn, rows: mask.rows, custom: !!mask.custom,
    bleeds: bleeds(foe.enemyId, foe.bloodIndex ?? 0),
    startDirt: startDirt(s, isHuman(foe.enemyId, foe.affinity === 'Human'), inDungeon),
    combatSeconds: savedCombat, checkOffset: Number(s % BigInt(CHECK_EVERY_FRAMES)),
    lastCheck: -1, lastCheckGame: 0, lastFightGame: 0, movingUntil: 0, bobPhase: 0,
  };
}
/** The check that runs every 20th frame, staggered per enemy. */
export const checkDue = (frame, state) => (frame + state.checkOffset) % CHECK_EVERY_FRAMES === 0;
/**
 * LateUpdate's fighting check: the time since the last check counts when the enemy is fighting at the check; an ally
 * out of battle for two game minutes gets cleaner by game time. `now` real seconds, `gameNow` game seconds.
 */
export function combatCheck(state, { now, gameNow, fighting, ally }) {
  if (fighting || state.lastCheck < 0) state.lastFightGame = gameNow;
  if (state.lastCheck >= 0 && fighting) state.combatSeconds += now - state.lastCheck;
  else if (state.lastCheck >= 0 && ally && gameNow - state.lastFightGame > CLEAN_AFTER_GAME_SECONDS) state.combatSeconds = clean(state.combatSeconds, state.startDirt, gameNow - state.lastCheckGame);
  state.lastCheck = now;
  state.lastCheckGame = gameNow;
  return state;
}
/** Moving is held a moment so frame-rate jitter does not stop and start the bob. */
export function moved(state, distanceSq, dt, now) {
  const step = MOVING_SPEED * dt;
  if (step > 0 && distanceSq > step * step) state.movingUntil = now + MOVING_HOLD_SECONDS;
  return now < state.movingUntil;
}
/** The frame's blood and dirt: 0 where the half is off (or the enemy does not bleed), a console value where forced. */
export function overlayValues(settings, state, { health, maxHealth, forcedDamage = -1, forcedDirt = -1 } = {}) {
  const dmg = !settings.blood || !state.bleeds ? 0 : forcedDamage >= 0 ? Math.min(forcedDamage, MAX_DAMAGE) : damage(health ?? 0, maxHealth ?? 0);
  const drt = !settings.dirt ? 0 : forcedDirt >= 0 ? Math.min(forcedDirt, MAX_DAMAGE) : dirt(state.startDirt, state.combatSeconds);
  return { damage: dmg, dirt: drt, show: dmg > 0 || drt > 0 };
}
/** The frame's bob: a sprite pixel up and down, a step per animation frame, while walking and always when flying. */
export function bobStep(state, { flying, moving, frameChanged }) {
  if (!flying && !moving) state.bobPhase = 0;
  else if (frameChanged) state.bobPhase++;
  return state.bobPhase;
}
/** The overlay's shift in quad heights: Bob(phase) * Detail / max(1, the quad's sprite pixels tall * Detail). */
export const bobShift = (phase, detail, spritePixelsY) => (bob(phase) * detail) / Math.max(1, detail * Math.max(1, Math.round(spritePixelsY)));
/** What the shader reads: the mask cell for this facing, the row, the values. */
export function overlayUniforms(settings, state, values, facingIndex) {
  return { cell: cell(facingIndex, state.turn), row: state.row, rows: state.rows, damage: values.damage, dirt: values.dirt, bloodMode: settings.bloodMode, dirtMode: settings.dirtMode, bloodOpacity: settings.bloodOpacity, dirtOpacity: settings.dirtOpacity };
}

/**
 * a hand-placed foe record may name the overlay it starts with - `maskRow`, `turn`,
 * `startDirt` (0..0.7 as the roll gives), `combatSeconds` - each clamped to the law's own range; what it does not name
 * is rolled from its `seed` (or the foe's number). One law, two placers (`placed_by: table | rw`).
 */
export function startOverlayPlaced(record, seed, foe, mask, opts = {}) {
  const rw = record?.placed_by === 'rw';
  const s = rw && Number.isInteger(record.seed) ? BigInt(record.seed >>> 0) : BigInt(seed);
  const state = startOverlay(s, foe, mask, { ...opts, savedCombat: rw && Number.isFinite(record.combatSeconds) ? Math.max(0, record.combatSeconds) : (opts.savedCombat ?? 0) });
  if (!rw) return state;
  if (Number.isInteger(record.maskRow) && mask.rows > 0) state.row = ((record.maskRow % mask.rows) + mask.rows) % mask.rows;
  if (Number.isInteger(record.turn) && !mask.custom) state.turn = ((record.turn % FACINGS) + FACINGS) % FACINGS;
  if (Number.isFinite(record.startDirt)) state.startDirt = Math.max(0, Math.min(0.7, record.startDirt));
  state.placedBy = 'rw';
  return state;
}
