// @ts-check
// REGION BOSSES B0: where a boss stands - the pixel pinned from the gate scanner's suitable list, and why a pixel is
// level enough. The roll is the gate's hash so the client, the relay and the Rust twin agree with no word between them.
import { gateHash } from '../gate/gateLaw.js';
import { GATE_REGION_MIN_PIXELS } from '../../systems/gate/gateSite.js';
import { WILD_REGION } from '../../systems/wild/wildZone.js';
import { RB_SALT } from './rbLaw.js';
import { MAX_MAP_PIXEL_X as MAP_W, MAX_MAP_PIXEL_Y as MAP_H } from '../../formats/mapsTables.js';

export { RB_SALT, MAP_W, MAP_H };
/** A ring 28 m across on an 819 m pixel wants no cliff under it: the height bytes about a suitable pixel may differ by this much. */
export const RB_SLOPE_MAX = 6;
/** A region holds bosses when its level, suitable pixels number at least the gate's minimum. */
export const RB_REGION_MIN_PIXELS = GATE_REGION_MIN_PIXELS;
/** No world event in the open zone (the gate's law, PVPDUNGEONS). */
export const RB_NO_EVENT_REGIONS = Object.freeze([WILD_REGION]);
export const RB_SLOTS = Object.freeze(['a', 'b']);

/** Is a pixel level enough: no neighbour's height byte further than RB_SLOPE_MAX from its own. */
export function rbSlopeOk(x, y, heightAt, slopeMax = RB_SLOPE_MAX) {
  const h = heightAt(x, y);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) return false;
    if (Math.abs(heightAt(nx, ny) - h) > slopeMax) return false;
  }
  return true;
}

/** The gate scanner's list narrowed to the level pixels, ascending as the scanner keeps it. */
export const rbLevelPixels = (pixels, heightAt, slopeMax = RB_SLOPE_MAX) => Array.from(pixels).filter((p) => rbSlopeOk(p % MAP_W, Math.floor(p / MAP_W), heightAt, slopeMax));

/** The index a (region, slot) draws over `n` level pixels; slot b steps past slot a's draw so no two bosses share a pixel. */
export function rbPickIndex(region, slot, n, taken = -1) {
  if (!(n > 0)) return -1;
  const i = gateHash(RB_SALT, region, slot === 'a' ? 0 : 1) % n;
  return i === taken ? (i + 1) % n : i;
}

export const rbPixelXY = (p) => ({ x: p % MAP_W, y: Math.floor(p / MAP_W) });
