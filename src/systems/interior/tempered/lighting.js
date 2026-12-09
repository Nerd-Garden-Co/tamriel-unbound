// Tempered Interiors 0.81 - Lighting.cs off the IL: the cellar's gloom (ambient scaled by depth under the entry
// door), the archive-210 lamp swaps by quality and building type, the swapped lamp's own light and its hanger
// (a cord or a chain to the ceiling).
import { ALIGN, DOWN, UP, add, dist, findCeiling, findGround, getHeight, scale, sub, len } from './utility.js';
import { TEX, modTexture } from './textures.js';

export const LIGHTS_ARCHIVE = 210;
const GUILDHALL = 11;
const TAVERN = 15;

/** Lighting::SetGroundLevel [IL_1200]: one unit under the lowest outer interior door, or under the player's feet. */
export const groundLevel = (lowestOuterDoor, playerPos) => add(lowestOuterDoor ?? playerPos, DOWN);

/**
 * Lighting::AdjustAmbientLight [IL_1244], every unpaused frame inside a building: depth = clamp(playerY - groundY
 * + 0.2, -10, 0); the ambient is the day's or night's default times 1 / (1 - depth / 3).
 */
export function ambientScale(playerY, groundY) {
  const depth = Math.max(-10, Math.min(0, playerY - groundY + 0.2));
  return 1 / (1 + depth / -3);
}
export const adjustedAmbient = (base, playerY, groundY) => { const s = ambientScale(playerY, groundY); return [base[0] * s, base[1] * s, base[2] * s]; };

/**
 * Lighting::Swap(billboard, quality) [IL_1348]: which archive-210 record replaces this one and how it is aligned
 * against the old flat. `env` = { buildingType, tavernVisibleAndTall } - the last is the tavern lantern's own test
 * (IsVisibleToProprietor and more than 3 units of drop under it, IL_14f2-IL_1547). null = the flat stays.
 */
export function swapLightRecord(record, quality, env = {}) {
  const q = quality;
  const type = env.buildingType ?? -1;
  const light = (r, alignment) => ({ record: r, alignment });
  switch (record) {
    case 3:
      if (q > 16) return light(5, ALIGN.Ground);
      if (q <= 7) return null;
      return light(q < 16 ? 4 : 5, ALIGN.Bottom);
    case 4:
      if (q < 8) return light(3, ALIGN.Ground);
      if (q > 16) return light(5, ALIGN.Bottom);
      return null;
    case 5:
      if (q < 7) return light(3, ALIGN.Ground);
      if (q < 14) return light(4, ALIGN.Ground);
      return null;
    case 8:
      if (type === GUILDHALL) return null;
      if (q < 8) return light(25, ALIGN.Top);
      if (q < 14) return light(23, ALIGN.Bottom);
      return null;
    case 9:
      if (q < 9) return light(25, ALIGN.Top);
      if (q < 14) return light(23, ALIGN.Top);
      return null;
    case 11:
      if (q > 15) return light(13, ALIGN.Top);
      if (q > 11) return light(22, ALIGN.Top);
      if (q > 7) return light(26, ALIGN.Top);
      return null;
    case 13:
      if (type === GUILDHALL) return null;
      if (q < 7) return light(11, ALIGN.Top);
      if (q < 12) return light(27, ALIGN.Top);
      if (q < 16) return light(22, ALIGN.Top);
      return null;
    case 22:
      if (q < 7) return light(11, ALIGN.Top);
      if (q < 12) return light(26, ALIGN.Top);
      if (q > 15) return light(13, ALIGN.Top);
      return null;
    case 24: case 25: case 26:
      if (q > 10 && type === TAVERN && env.tavernVisible) {
        if (env.tavernDrop > 3) return light(q >= 18 ? 9 : 23, ALIGN.Bottom);
        return null;
      }
      if (q > 14) return light(13, ALIGN.Top);
      if (q < 6) return light(11, ALIGN.Bottom);
      return null;
    default:
      return null;
  }
}

/** Lighting::Swap's tavern-lantern inputs [IL_14fc-IL_152e]: the drop from the flat's bottom to the floor under it. */
export const lanternDrop = (pos, sizeH, probe) => {
  const bottom = [pos[0], pos[1] - sizeH / 2, pos[2]];
  return len(sub(bottom, findGround(pos, probe)));
};

/** Lighting::SwapLight [IL_15c0]: a round lantern (22) hung under a low ceiling (less than 2.8 to the floor) draws at 3/4. */
export const swapLightScale = (record, pos, probe) => (record === 22 && getHeight(pos, probe) < 2.8 ? 0.75 : 1);

const OFFSETS = new Map([[0, -0.1], [2, 0.1], [3, 0.1], [5, 0.15], [6, 0.6], [9, 0.4], [11, -0.4], [13, -0.35], [17, 0.2], [20, 0.6], [22, -0.5], [24, -1.85], [25, -1.0], [27, -0.02]]);
/** Lighting::AddLight's first table [IL_179f]: the light's rise over the flat's centre, by record (size.y in world units). */
export function lightOffset(record, sizeY) {
  if (record === 14 || record === 15) return sizeY / 2;
  if (record === 21) return sizeY / 2.4;
  return OFFSETS.get(record) ?? 0;
}

const PREFAB = Object.freeze({ range: 15, intensity: 1, color: Object.freeze([1, 1, 1]) });
const p = (range, intensity, color) => Object.freeze({ range, intensity, color: Object.freeze(color ?? [1, 1, 1]) });
const LANTERN = p(10, 1.2, [1, 0.98, 0.64]);
const PROPS = new Map([
  [0, p(20, 1.1, [0.95, 0.91, 0.63])], [1, p(20, 1, [1, 0.91, 0.63])], [2, p(15 / 3, 1, [1, 0.99, 0.82])],
  [3, p(15 / 3, 1, null)], [4, p(15 / 3, 1, null)], [5, p(7.5, 1, [1, 0.89, 0.61])], [6, p(15, 0.75, [1, 0.93, 0.62])],
  [7, p(0, 1, null)], [8, p(15, 1, [0.68, 1, 0.94])], [9, p(15, 1, [1, 0.92, 0.6])], [10, p(0, 1, null)],
  [11, p(5, 0.8, null)], [12, p(0, 1, null)], [13, p(15 * 1.2, 1.1, [0.93, 0.84, 0.49])], [17, p(15, 0.8, [1, 0.97, 0.87])],
  [20, p(12, 0.75, [1, 0.92, 0.72])], [21, p(15 / 3, 0.5, [1, 0.95, 0.67])], [22, p(15, 1.4, [1, 0.95, 0.78])],
  [23, p(15, 1, [1, 0.92, 0.6])], [24, LANTERN], [25, LANTERN], [26, LANTERN], [27, LANTERN],
]);
/** Lighting::AddLight's second table [IL_1b52] over the interior light prefab (range 15, intensity 1, white). */
export const lightProps = (record) => PROPS.get(record) ?? PREFAB;

/**
 * Lighting::AddSupport [IL_162c]: a cord (record 11) or a chain (9, 23) from the lamp's crown to the ceiling when the
 * gap is 0.1 or more - a static quad of width 0.1 (cord) or 0.5 (chain), as tall as the gap, its picture tiled
 * gap*10 times, standing gap/2 + extentsY over the lamp.
 */
export function supportFor(record, pos, extentsY, probe) {
  if (record !== 11 && record !== 9 && record !== 23) return null;
  const ceiling = findCeiling(pos, probe);
  const gap = dist(pos, ceiling) - extentsY;
  if (gap < 0.1) return null;
  const cord = record === 11;
  return {
    texture: modTexture(cord ? TEX.Cord : TEX.Chain),
    size: [cord ? 0.1 : 0.5, gap],
    tiles: [1, gap * 10],
    at: add(pos, scale(UP, gap / 2 + extentsY)),
  };
}
