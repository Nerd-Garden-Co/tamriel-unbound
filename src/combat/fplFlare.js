// First-Person-Lighting 1.0.1 (DunnyOfPenwick): the Alchemical Flare - AlchemicalFlare (the item) and LitFlare (the
// thrown light), off the IL. The row is the bundle's ItemTemplates.json, verbatim.
import FLARE_ROWS from '../../vendor/first-person-lighting/ItemTemplates.json' with { type: 'json' };

export const FLARE_TEMPLATE_INDEX = 1773;
export const FLARE_ROW = Object.freeze({ ...FLARE_ROWS[0] });
export const FLARE_GROUP = 'MiscellaneousIngredients2';
export const FLARE_NEW_VALUE = 6;
export const FLARE_NEW_STACK = 8;
export const FLARE_NAME = 'Alchemical Flare';
export const FLARE_RUN_TIME_BASE = 35;
export const FLARE_RUN_TIME_EXTRA = 9;
export const FLARE_THROW_SPEED = 12;
export const FLARE_MASS = 0.1;
export const FLARE_LIGHT_RANGE = 8;
export const FLARE_FLAME_OFFSET_Y = 0.06;
export const FLARE_BILLBOARD_SIZE = 0.1;
export const FLARE_COLLIDER_SIZE = 0.1;
export const FLARE_BOUNCINESS = 0.05;
export const FLARE_FRICTION = 0.9;
export const FLARE_COLOR_MIN = 0.3;
export const FLARE_FLICKER_MIN = 0.8;
export const FLARE_FADE_SECONDS = 3;
export const FLARE_HISS_AFTER_SECONDS = 1;
export const FLARE_VOLUME_DECAY = 0.98;
export const FLARE_TEXTURES = Object.freeze({ lit: 'LitAlchemicalFlare', flare: 'AlchemicalFlare', item: '210_1773-0' });
export const FLARE_SOUNDS = Object.freeze({ strike: 'FlareStrike', hiss: 'FlareHiss' });

const f32 = Math.fround;
const range = (r, lo, hi) => f32(lo + r * (hi - lo));

/** AlchemicalFlare(): a new flare is worth 6 and comes eight to the stack. */
export const newFlare = () => ({ templateIndex: FLARE_TEMPLATE_INDEX, group: FLARE_GROUP, value: FLARE_NEW_VALUE, stackCount: FLARE_NEW_STACK, stackable: true });

/** UseItem: one flare leaves the stack and is lit; the window pops to the HUD; the use is spent (true). */
export function useFlare(item, collection, { splitStack, removeItem, lightFlare, popToHud }) {
  const one = (item.stackCount ?? 1) > 1 ? splitStack(item, 1) : item;
  removeItem(collection, one);
  lightFlare();
  popToHud?.();
  return true;
}

/** LitFlare.Start: the burn's length and the flame's colour, each from the engine's own rolls. */
export const flareRunTime = (roll) => f32(FLARE_RUN_TIME_BASE + range(roll, 0, FLARE_RUN_TIME_EXTRA));
export const flareColor = (r1, r2, r3) => [range(r1, FLARE_COLOR_MIN, 1), range(r2, FLARE_COLOR_MIN, 1), range(r3, FLARE_COLOR_MIN, 1)];
export const flareVelocity = (forward) => [f32(forward[0] * FLARE_THROW_SPEED), f32(forward[1] * FLARE_THROW_SPEED), f32(forward[2] * FLARE_THROW_SPEED)];

/** LitFlare.Update's brightness: a flicker roll in 0.8..1, ramped up over the first three seconds and down over the last. */
export function flareBrightness(remaining, runTime, roll) {
  let b = range(roll, FLARE_FLICKER_MIN, 1);
  if (remaining > runTime - FLARE_FADE_SECONDS) b = f32(b * f32((runTime - remaining) / FLARE_FADE_SECONDS));
  else if (remaining < FLARE_FADE_SECONDS) b = f32(b * f32(remaining / FLARE_FADE_SECONDS));
  return b;
}

/** One LitFlare frame: spent when its time is up; the hiss starts a second in and loops; the volume decays. */
export function flareFrame(state, now, roll) {
  const remaining = f32(state.startTime + state.runTime - now);
  if (remaining <= 0) return { done: true };
  const out = { done: false, hissStarts: false, brightness: 0, volume: state.volume };
  if (!state.hissing && remaining < state.runTime - FLARE_HISS_AFTER_SECONDS) { state.hissing = true; out.hissStarts = true; }
  out.brightness = flareBrightness(remaining, state.runTime, roll);
  state.volume = f32(state.volume * FLARE_VOLUME_DECAY);
  out.volume = state.volume;
  return out;
}
