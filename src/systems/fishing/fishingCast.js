// @ts-check
// M2-6: the cast [IL_15e8 CastRod] and the hold-and-release animation the rod plays around it [IL_1f98].
import { tune } from './fishingTunables.js';
import { waterTileAt } from './fishingWater.js';

/** The throw: hold seconds x the rod's speed, capped. */
export function castDistance(holdSeconds, premium) {
  const speed = premium ? tune('fishing.cast.premiumSpeed') : tune('fishing.cast.oldSpeed');
  const max = premium ? tune('fishing.cast.premiumMax') : tune('fishing.cast.oldMax');
  return Math.min(holdSeconds * speed, max);
}

const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return l > 0 ? [v[0] / l, v[1] / l, v[2] / l] : [0, 0, 0]; };
export const lerp3 = (a, b, t) => { const k = t < 0 ? 0 : t > 1 ? 1 : t; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };

/**
 * Where the hook lands: the throw's end walked back toward the feet in steps, the first point on water taken; none
 * on water and the cast is refused ("You must cast into the water!"). A zero throw walks nowhere (0 / 0) and is refused too.
 * @param {number[]} pos @param {number[]} forward @param {number} distance @param {readonly import('./fishingWater.js').Terrain[]} terrains
 */
export function castPoint(pos, forward, distance, terrains) {
  const f = norm(forward);
  const end = [pos[0] + f[0] * distance, pos[1] + f[1] * distance, pos[2] + f[2] * distance];
  const count = Math.ceil(distance / tune('fishing.cast.step'));
  for (let i = count; i >= 0; i--) {
    const t = i / count;
    if (!Number.isFinite(t)) continue;
    const p = lerp3(pos, end, t);
    if (waterTileAt(p, terrains)) return p;
  }
  return null;
}

/** CastRod's refusals before the throw, in its order: indoors, then no water near. */
export function castRefusal({ indoors = false, nearWater = true } = {}) {
  if (indoors) return 'indoors';
  if (!nearWater) return 'farDistance';
  return null;
}

/** The rod's pictures by name under vendor/fishing-framework/Textures/. */
export function rodPicture(premium, kind) {
  if (kind === 'hook') return premium ? 'hookPremiumTexture' : 'hookRodTexture';
  if (kind === 'cast') return premium ? 'PremiumRodTexture' : 'FishingRodTexture';
  return `Animations/${premium ? 3 : 1}-${kind}`;
}

/**
 * The frames the hold-and-release plays, in order: frame 0 while the button settles, nothing while it is held, then
 * the swing with the throw after frame 1 [IL_2447 / IL_21d2]; the rod's final picture is the cast one when the hook
 * went out, the idle one when the cast was refused.
 */
export function castSchedule(premium) {
  const pre = tune('fishing.cast.preFrames'), swing = tune('fishing.cast.swingFrames'), back = tune('fishing.cast.returnFrames');
  return Object.freeze({
    idle: Object.freeze({ picture: rodPicture(premium, 0), frames: tune('fishing.cast.idleFrames') }),
    held: null,
    release: Object.freeze([Object.freeze({ picture: rodPicture(premium, 0), frames: pre }), Object.freeze({ picture: rodPicture(premium, 1), frames: pre })]),
    swing: Object.freeze([
      Object.freeze({ picture: rodPicture(premium, 2), frames: pre }), Object.freeze({ picture: rodPicture(premium, 3), frames: pre }),
      Object.freeze({ picture: rodPicture(premium, 4), frames: swing }), Object.freeze({ picture: rodPicture(premium, 3), frames: back }),
      Object.freeze({ picture: rodPicture(premium, 2), frames: back }), Object.freeze({ picture: rodPicture(premium, 1), frames: pre }),
    ]),
    after: Object.freeze({ cast: rodPicture(premium, 'cast'), refused: rodPicture(premium, 'hook') }),
  });
}

/** The schedule flattened to one picture a frame (null = nothing drawn), the throw at `castAt`. */
export function castFrames(premium, heldFrames, casted) {
  const s = castSchedule(premium);
  const out = [];
  for (let i = 0; i < s.idle.frames; i++) out.push(s.idle.picture);
  for (let i = 0; i < heldFrames; i++) out.push(null);
  for (const step of s.release) for (let i = 0; i < step.frames; i++) out.push(step.picture);
  const castAt = out.length;
  for (const step of s.swing) for (let i = 0; i < step.frames; i++) out.push(step.picture);
  out.push(casted ? s.after.cast : s.after.refused);
  return { frames: out, castAt };
}

/** OnGUI's rectangle for the rod's picture: scaled to the 320x200 frame, centred, pushed right [IL_1484]. */
export function rodDrawRect(screenW, screenH, texW, texH) {
  const scale = Math.min(screenW / tune('fishing.gui.refWidth'), screenH / tune('fishing.gui.refHeight'));
  const w = texW * scale, h = texH * scale;
  return { x: (screenW - w) / 2 + tune('fishing.gui.rightOffset'), y: (screenH - h) / 2, w, h };
}
