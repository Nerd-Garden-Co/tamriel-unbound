// MB-F: VARIED ENEMY APPEARANCES 1.3.1 (GoatBoy-11, Nexus 1449) - the law, 1:1 off the
// shipped sources (vendor/varied-enemy-appearances/src/VariationRules.cs + VariedAppearance.cs). Every enemy, and when
// switched on every townsperson and static NPC flat, is given a size, a height, a width, a multiply tint and a
// darkening of its own, rolled once from a seed so a reloaded enemy looks the same; the selective hue is rolled with
// them. The draw is the host's: the foe's billboard size times the scale and `batch.tint` the colour (render/renderer.js
// uBatchTint); the port's quads stand on their base, so the mod's pivot lift (FeetLift) is arithmetic it never needs.
// System.Random is not carried - the port's own seeded stream (mulberry32 over the mod's SplitMix64 seed) draws the
// same NUMBER of rolls in the mod's order, so a switch flipped re-rolls nothing, as the mod promises.
import { mulberry32 } from '../combat/blood/bloodArt.js';

export const VARIED_VENDOR = 'varied-enemy-appearances';
/** Vanilla class enemies (mage .. knight, guards) start at this id. */
export const FIRST_CLASS_ID = 128;
export const MAX_SCALE_PERCENT = 75;
export const TARGET_HUE_DEGREES = Object.freeze([0, 30, 60, 120, 180, 240, 280]);
/** Tint hues run from red (0) to blue-violet (260): violet, magenta and pink read wrong as gentle multiply tints. */
export const LAST_HUE_DEGREES = 260;
export const HUMANOID_IDS = Object.freeze([1, 2, 7, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 35, 36, 37, 38]);
/** DEE 1.3.4 humanoid sprites, including undead, daedra and golems whose affinity is not Human. */
export const DEE_HUMANOID_TEXTURES = Object.freeze([1600, 1602, 1601, 1607, 1611, 1606, 1605, 1604, 1628, 1629, 1618, 1622, 1623, 1609, 1627, 1626, 1621, 1619, 1625, 1708, 1631, 1630, 1703, 1640]);
export const TINT_GROUPS = Object.freeze(['Animals', 'Beasts', 'HumanoidEnemies', 'HumanEnemies', 'Townspeople', 'NpcFlats']);

const U64 = (1n << 64n) - 1n;
/** SplitMix64's mix, as VariationRules.Seed carries it (unchecked ulong arithmetic). */
export function splitMix64(x) {
  let z = (BigInt(x) + 0x9E3779B97F4A7C15n) & U64;
  z = ((z ^ (z >> 30n)) * 0xBF58476D1CE4E5B9n) & U64;
  z = ((z ^ (z >> 27n)) * 0x94D049BB133111EBn) & U64;
  return z ^ (z >> 31n);
}
/** VariationRules.Seed: the int System.Random is seeded with, `(int)(z ^ (z >> 32))` - here the same 32 bits, unsigned. */
export function seedOf(loadId) {
  const z = splitMix64(loadId);
  return Number((z ^ (z >> 32n)) & 0xFFFFFFFFn);
}
export const targetHue = (colour) => TARGET_HUE_DEGREES[Math.max(0, Math.min(colour, TARGET_HUE_DEGREES.length - 1))] / 360;
export const hueShift = (roll, degrees) => ((roll * 2 - 1) * degrees) / 360;
/** A factor between 1 - percent/100 and 1 + percent/100 for a roll in [0, 1). */
export const factor = (roll, percent) => 1 + ((roll * 2 - 1) * percent) / 100;
/** How far a billboard of this height lifts when scaled about its centre so its feet stay (the mod's pivot; unused by a base-anchored quad). */
export const feetLift = (height, scale) => (scale - 1) * height * 0.5;
export const hue = (roll) => (roll * LAST_HUE_DEGREES) / 360;
/** Channel (0 red, 1 green, 2 blue) of the fully saturated colour of a hue in [0, 1). */
export function hueChannel(h, channel) {
  const k = ((channel === 0 ? 5 : channel === 1 ? 3 : 1) + h * 6) % 6;
  return 1 - Math.max(0, Math.min(Math.min(k, 4 - k), 1));
}
/** Multiply-only tint at 30-100% of tintPercent strength, with an independent darkening; three draws, in this order. */
export function tint(draw, tintPercent, brightnessPercent) {
  const h = hue(draw());
  const amount = (tintPercent / 100) * (0.3 + 0.7 * draw());
  const brightness = 1 - (draw() * brightnessPercent) / 100;
  return [0, 1, 2].map((i) => brightness * (1 - amount + amount * hueChannel(h, i)));
}
/** Class enemies, upright humanoid monsters, and mod-added enemies with human affinity. */
export const isHumanoid = (enemyId, humanAffinity) => humanAffinity || (enemyId >= FIRST_CLASS_ID && enemyId <= 146) || HUMANOID_IDS.includes(enemyId);
/** Tint groups are independent of the height/size classification. */
export function tintGroup(enemyId, humanAffinity, animalAffinity, maleTexture) {
  if (humanAffinity || (enemyId >= FIRST_CLASS_ID && enemyId <= 146)) return 'HumanEnemies';
  if (isHumanoid(enemyId, false) || (enemyId >= 256 && enemyId <= 290 && DEE_HUMANOID_TEXTURES.includes(maleTexture))) return 'HumanoidEnemies';
  if (animalAffinity || enemyId === 11) return 'Animals';   // the Slaughterfish has Water affinity
  return 'Beasts';
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const bool = (v, d) => (typeof v === 'boolean' ? v : d);
const int = (v, d, lo, hi) => clamp(Number.isFinite(v) ? Math.trunc(v) : d, lo, hi);
/** ApplySettings: every key on its own with the mod's fallback and clamp (`Section.Key` as modSettings keys them). */
export function readVariedSettings(read) {
  return Object.freeze({
    monsterSize: bool(read('Enemies.MonsterSize'), true),
    monsterSizePercent: int(read('Enemies.MonsterSizePercent'), 30, 0, MAX_SCALE_PERCENT),
    humanHeight: bool(read('Enemies.HumanHeight'), true),
    humanHeightPercent: int(read('Enemies.HumanHeightPercent'), 15, 0, MAX_SCALE_PERCENT),
    width: bool(read('Enemies.Width'), true),
    widthPercent: int(read('Enemies.WidthPercent'), 10, 0, MAX_SCALE_PERCENT),
    colours: bool(read('Enemies.Colours'), true),
    tintPercent: int(read('Enemies.TintPercent'), 25, 0, 40),
    tintAnimals: bool(read('TintGroups.Animals'), true),
    tintBeasts: bool(read('TintGroups.Beasts'), true),
    tintHumanoidEnemies: bool(read('TintGroups.HumanoidEnemies'), true),
    tintHumanEnemies: bool(read('TintGroups.HumanEnemies'), true),
    tintTownspeople: bool(read('TintGroups.Townspeople'), false),
    tintNpcFlats: bool(read('TintGroups.NpcFlats'), true),
    brightness: bool(read('Enemies.Brightness'), true),
    brightnessPercent: int(read('Enemies.BrightnessPercent'), 30, 0, 100),
    townspeople: bool(read('Townspeople.Townspeople'), false),
    npcFlats: bool(read('NpcFlats.Enabled'), false),
    hueVariation: bool(read('SelectiveHue.Enabled'), false),
    hueColour: int(read('SelectiveHue.Colour'), 5, 0, 6),
    hueRangeDegrees: int(read('SelectiveHue.RangeDegrees'), 30, 1, 90),
    hueShiftDegrees: int(read('SelectiveHue.ShiftDegrees'), 180, 0, 180),
  });
}
/** TintEnabled: Colours, then the group's own switch (NpcFlats needs its main switch too). */
export function tintEnabled(s, group) {
  if (!s.colours) return false;
  switch (group) {
    case 'Animals': return s.tintAnimals;
    case 'Beasts': return s.tintBeasts;
    case 'HumanoidEnemies': return s.tintHumanoidEnemies;
    case 'HumanEnemies': return s.tintHumanEnemies;
    case 'Townspeople': return s.tintTownspeople;
    case 'NpcFlats': return s.npcFlats && s.tintNpcFlats;
    default: return false;
  }
}
/** OnEnemySpawn's condition: any effect on gives an enemy a VariedAppearance. */
export const variesEnemies = (s) => s.monsterSize || s.humanHeight || s.width || s.colours || s.brightness || s.hueVariation;

/** SetHue's vector: the target hue, the range, this one's shift, and whether it applies (w). */
const selectiveHue = (s, draw, apply) => Object.freeze({
  target: targetHue(s.hueColour), range: s.hueRangeDegrees / 360, shift: hueShift(draw(), s.hueShiftDegrees), on: apply && s.hueShiftDegrees > 0,
});
const white = () => [1, 1, 1];

/**
 * VariedAppearance.Start for an enemy: the rolls in the mod's order (size, the tint's three, width, hue) from one
 * stream, each effect taken only where its switch is on. `foe` = { enemyId, affinity, maleTexture }.
 * @returns {{ scale: [number, number, number], tint: number[], hue: object, humanoid: boolean, group: string, tinted: boolean, resized: boolean }}
 */
export function enemyVariation(seed32, foe, s, draw = mulberry32(seed32)) {
  const humanAffinity = foe.affinity === 'Human';
  const humanoid = isHumanoid(foe.enemyId, humanAffinity);
  const group = tintGroup(foe.enemyId, humanAffinity, foe.affinity === 'Animal', foe.maleTexture);
  const tinted = tintEnabled(s, group);
  const sizeRoll = draw();
  const rgb = tint(draw, tinted ? s.tintPercent : 0, s.brightness ? s.brightnessPercent : 0);
  const size = !humanoid && s.monsterSize ? factor(sizeRoll, s.monsterSizePercent) : 1;
  const height = humanoid && s.humanHeight ? factor(sizeRoll, s.humanHeightPercent) : size;
  const width = factor(draw(), s.width ? s.widthPercent : 0) * size;
  const resized = (humanoid ? s.humanHeight : s.monsterSize) || s.width;
  return Object.freeze({
    scale: resized ? [width, height, width] : [1, 1, 1],
    tint: tinted || s.brightness ? rgb : white(),
    hue: selectiveHue(s, draw, s.hueVariation),
    humanoid, group, tinted, resized,
  });
}
/** SetupFlat: a static NPC flat - height by HumanHeight, the NpcFlats tint group, width; only under NpcFlats.Enabled. */
export function flatVariation(seed32, s, draw = mulberry32(seed32)) {
  const height = factor(draw(), s.humanHeight ? s.humanHeightPercent : 0);
  const rgb = tint(draw, tintEnabled(s, 'NpcFlats') ? s.tintPercent : 0, s.brightness ? s.brightnessPercent : 0);
  const width = factor(draw(), s.width ? s.widthPercent : 0);
  return Object.freeze({ scale: [width, height, width], tint: rgb, hue: selectiveHue(s, draw, s.hueVariation), applies: s.npcFlats });
}
/** OnEnable for a townsperson (re-rolled each time the street pool reuses it): every arm behind the Townspeople switch. */
export function townspersonVariation(seed32, s, draw = mulberry32(seed32)) {
  const on = s.townspeople;
  const height = factor(draw(), on && s.humanHeight ? s.humanHeightPercent : 0);
  const rgb = tint(draw, on && tintEnabled(s, 'Townspeople') ? s.tintPercent : 0, on && s.brightness ? s.brightnessPercent : 0);
  const width = factor(draw(), on && s.width ? s.widthPercent : 0);
  return Object.freeze({ scale: [width, height, width], tint: rgb, hue: selectiveHue(s, draw, on && s.hueVariation), applies: on });
}

/**
 * a hand-placed foe record carries its own look. One law, two placers: a table-placed foe
 * rolls (`enemyVariation`); an `rw`-placed record names `scale` ([w, h, w]) and `tint` ([r, g, b]) outright, or
 * `seed` to roll from, or nothing (rolled from the foe's number as the table's are). A named part is clamped to the
 * mod's own range (25%-175% of size, a multiply tint no brighter than white).
 */
export const PLACER_TABLE = 'table';
export const PLACER_RW = 'rw';
const clampScale = (v) => clamp(Number(v) || 1, 1 - MAX_SCALE_PERCENT / 100, 1 + MAX_SCALE_PERCENT / 100);
const clampTint = (v) => clamp(Number(v) || 1, 0, 1);
export function placedVariation(record, foe, s, seed32) {
  const placedBy = record?.placed_by === PLACER_RW ? PLACER_RW : PLACER_TABLE;
  const seed = placedBy === PLACER_RW && Number.isInteger(record.seed) ? record.seed >>> 0 : seed32;
  const rolled = enemyVariation(seed, foe, s);
  if (placedBy !== PLACER_RW) return Object.freeze({ ...rolled, placedBy });
  const scale = Array.isArray(record.scale) && record.scale.length >= 2 ? [clampScale(record.scale[0]), clampScale(record.scale[1]), clampScale(record.scale[2] ?? record.scale[0])] : rolled.scale;
  const tint = Array.isArray(record.tint) && record.tint.length === 3 ? record.tint.map(clampTint) : rolled.tint;
  return Object.freeze({ ...rolled, scale, tint, resized: scale.some((v) => v !== 1), placedBy });
}
