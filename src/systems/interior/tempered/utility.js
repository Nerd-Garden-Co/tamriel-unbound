// Tempered Interiors 0.81 (DunnyOfPenwick) - Utility.cs off the IL (vendor/tempered-interiors/il): the per-building
// random stream, the position hash, the material-name regex, the ground/ceiling probes and the flat swap's alignment.
import { hash32 } from '../../../world/spawnedDungeons.js';
import { seededRng } from '../../wind/wind.js';

// The mod seeds System.Random with name.GetHashCode() + DayOfYear (AdjustInterior IL_03e8-IL_0402); a .NET string hash
// is not portable, so the port's seed is its own mix of the same two facts - one building, one day, one dressing.
export const TEMPERED_SALT = 0x7465;
export const temperedSeed = (buildingKey, dayOfYear) => hash32(TEMPERED_SALT, buildingKey >>> 0, dayOfYear >>> 0);
export const temperedRng = (buildingKey, dayOfYear) => seededRng(temperedSeed(buildingKey, dayOfYear));

/** Utility::Random(float lo, float hi) [IL_1f48]: lo when the span is not positive, else lo + span * NextDouble. */
export function randF(rng, lo, hi) {
  const span = hi - lo;
  if (!(span > 0)) return lo;
  return lo + span * rng();
}
/** Utility::Random(int lo, int hi) [IL_1f6b] = System.Random.Next(lo, hi): an integer in [lo, hi). */
export function randI(rng, lo, hi) {
  if (hi <= lo) return lo;
  return lo + Math.floor(rng() * (hi - lo));
}
// Dice100.SuccessRoll draws UnityEngine.Random (Range(1, 101) <= chance); the port draws the same seeded stream so a
// dressing replays - the one place the mod's own randomness is not the seeded stream's.
export const dice100 = (rng, chance) => randI(rng, 1, 101) <= chance;

const u32 = (v) => (Math.trunc(v) >>> 0);
/** Utility::GenerateHashValue [IL_1f79]: the object's name hash plus each coordinate times ten, as uint32. */
export const hashValue = (nameHash, [x, y, z]) => ((nameHash >>> 0) + u32(x * 10) + u32(y * 10) + u32(z * 10)) >>> 0;

/** Utility::rgxTextureName `(\d+)\D+(\d+)` over a material's name [IL_2575]: (archive, record), or (0, 0) with no match. */
export const TEXTURE_NAME_RX = /(\d+)\D+(\d+)/;
export function extractMainTextureValue(materialName) {
  const m = TEXTURE_NAME_RX.exec(String(materialName ?? ''));
  return m ? [Number(m[1]), Number(m[2])] : [0, 0];
}

export const UP = Object.freeze([0, 1, 0]);
export const DOWN = Object.freeze([0, -1, 0]);
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a); return l > 0 ? scale(a, 1 / l) : [0, 0, 0]; };
export const dist = (a, b) => len(sub(a, b));
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Vector3.Angle in degrees. */
export const angleDeg = (a, b) => { const d = len(a) * len(b); if (!(d > 0)) return 0; return Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / d))) * 180 / Math.PI; };

/** Utility::FindGround [IL_2068]: the point hit below, or the point itself. */
export function findGround(pos, probe) {
  const d = probe.ray(pos, DOWN, Infinity);
  return d == null ? [...pos] : [pos[0], pos[1] - d, pos[2]];
}
/** Utility::FindCeiling [IL_2090]: the point hit above, or the point itself. */
export function findCeiling(pos, probe) {
  const d = probe.ray(pos, UP, Infinity);
  return d == null ? [...pos] : [pos[0], pos[1] + d, pos[2]];
}
/** Utility::GetHeight [IL_2038]: the distance to the floor, 999 over nothing. */
export const getHeight = (pos, probe) => probe.ray(pos, DOWN, Infinity) ?? 999;

export const ALIGN = Object.freeze({ Top: 0, Bottom: 1, Middle: 2, Ground: 3 });
/**
 * Utility::SwapFlat(old, new, alignment) [IL_2104]: where the replacement stands. diff = (oldH - newH*scaleY)/2 -
 * Bottom keeps the feet, Top the crown, Ground stands on the floor under the old one, Middle keeps the centre.
 */
export function swapFlatPosition(oldPos, oldH, newH, newScaleY, alignment, probe) {
  const h = newH * newScaleY;
  const diff = (oldH - h) / 2;
  if (alignment === ALIGN.Bottom) return [oldPos[0], oldPos[1] - diff, oldPos[2]];
  if (alignment === ALIGN.Top) return [oldPos[0], oldPos[1] + diff, oldPos[2]];
  if (alignment === ALIGN.Ground) return add(findGround(oldPos, probe), scale(UP, h / 2));
  return [...oldPos];
}

/**
 * Utility::SwapModelTexture(go, from, texture) [IL_23b8]: the FIRST material whose name reads `from` takes the
 * picture (its normal, parallax and occlusion maps dropped); later matches are left (the `found` latch). The index
 * of that material, -1 when none.
 */
export function swapModelTexture(materialNames, from) {
  for (let i = 0; i < materialNames.length; i++) {
    const [a, r] = extractMainTextureValue(materialNames[i]);
    if (a === from[0] && r === from[1]) return i;
  }
  return -1;
}
