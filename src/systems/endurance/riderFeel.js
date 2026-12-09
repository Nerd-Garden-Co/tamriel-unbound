// @ts-check
// ER-0 (design "What the rider feels"): without Rate the Horse the gauges are reported as the horse's body. Each cue is a
// gauge crossing a line, in the order a rider would notice them, so an attentive rider reads the horse without the skill.
import { tune } from './enduranceTunables.js';

export const CUES = Object.freeze(['breathing-hard', 'lathered', 'ears-back', 'stumbling', 'head-low', 'refuses-water', 'not-settling']);

/** The cues a gauge record shows. @param {{ energy: number, hr: number, hydration: number, morale: number, damage: number }} g */
export function cues(g) {
  const out = [];
  if (g.energy < tune('endurance.feel.BREATHING_ENERGY')) out.push('breathing-hard');
  if (g.hydration < tune('endurance.feel.LATHER_HYDRATION')) out.push('lathered');
  if (g.morale < tune('endurance.feel.EARS_BACK_MORALE')) out.push('ears-back');
  if (g.damage >= tune('endurance.feel.STUMBLING_DAMAGE')) out.push('stumbling');
  if (g.energy < tune('endurance.feel.HEAD_LOW_ENERGY')) out.push('head-low');
  if (g.hydration < tune('endurance.feel.REFUSES_WATER_HYDRATION')) out.push('refuses-water');
  if (g.hr > tune('endurance.feel.NOT_SETTLING_HR')) out.push('not-settling');
  return out;
}
