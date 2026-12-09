// Monster University 1.0.0 - MonsterUniversityMod::GetPaperDollAverageColor and its clock, off the IL. The player's
// own colour for the vision law is the paperdoll texture averaged over a hundred random pixels, the background's
// colour left out; the port reads the same composite the classic window draws (ui/paperDoll.js paperDollPixels).
import { rangeI } from './rolls.js';

/** Update: not while paused; every frame the count divides by 199. [IL_04cd-IL_04ee] */
export const PAPERDOLL_CHECK_EVERY_FRAMES = 199;
export const paperDollCheckDue = (frameCount, paused = false) => !paused && frameCount % PAPERDOLL_CHECK_EVERY_FRAMES === 0;
export const PAPERDOLL_SAMPLES = 100;
/** Color.gray. */
export const GRAY = Object.freeze([0.5, 0.5, 0.5, 1]);
/** PaperDollRenderer.Refresh(PaperDollRenderer.LayerFlags.All = 7) before the read - the host's refresh. [IL_0506] */
export const PAPERDOLL_REFRESH_LAYERS = 7;

/** Texture2D.GetPixel(x, y) over a top-down RGBA buffer: Unity's y counts from the bottom row. */
export function pixelAt(pixels, x, y) {
  const { width, height, rgba } = pixels;
  const row = height - 1 - y;
  const o = (row * width + x) * 4;
  return [rgba[o] / 255, rgba[o + 1] / 255, rgba[o + 2] / 255, rgba[o + 3] / 255];
}
const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];

/**
 * The average of a hundred random pixels that are not the background's colour (pixel (0, 0)); gray x 0.5 when every
 * sample was background; gray when the texture cannot be read (the mod's catch). `next` is the draw. [IL_04fc]
 */
export function paperDollAverageColor(pixels, next) {
  if (!pixels || !(pixels.width > 0) || !(pixels.height > 0) || !pixels.rgba) return [...GRAY];
  const bg = pixelAt(pixels, 0, 0);
  const sum = [0, 0, 0, 0];
  let count = 0;
  for (let i = 0; i < PAPERDOLL_SAMPLES; i++) {
    const x = rangeI(next, 0, pixels.width);
    const y = rangeI(next, 0, pixels.height);
    const c = pixelAt(pixels, x, y);
    if (same(c, bg)) continue;
    for (let k = 0; k < 4; k++) sum[k] += c[k];
    count++;
  }
  if (count > 0) return sum.map((v) => v / count);
  return GRAY.map((v) => v * 0.5);
}
