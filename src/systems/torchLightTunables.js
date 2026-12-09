// @ts-check
// The carried torch's colour and strength are the server's ruleset rows, so the owner's call on its look is a value change.
import { rulesetRows } from './rulesetRows.js';
import { tunableOf } from '../net/rulesetTunables.js';

export const TORCH_LIGHT_TUNABLES = Object.freeze({
  'player.torch.light.R': 1,
  'player.torch.light.G': 0.72,
  'player.torch.light.B': 0.42,
  'player.torch.light.INTENSITY': 1.9,
});

let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** The number in force for `key`: an overlay's where one is open, else the server ruleset's row on an online page, else the default.
 *  @param {keyof typeof TORCH_LIGHT_TUNABLES} key @param {Readonly<Record<string, number>>|null} [tunables] */
export function tune(key, tunables = rulesetRows()) {
  if (overlay && key in overlay) return overlay[key];
  const d = TORCH_LIGHT_TUNABLES[key];
  if (d === undefined) throw new Error(`torch light tunable ${key} is not declared`);
  return tunableOf(tunables, key, d);
}
/** Run `fn` with `overrides` in force (every key must be declared); the overlay closes after, even on a throw.
 *  @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in TORCH_LIGHT_TUNABLES)) throw new Error(`torch light tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}

/** The colour the renderer takes for the torch: each channel's row held to 0..1, times the intensity row held to 0..4.
 *  @returns {[number, number, number]} */
export function torchLightColor() {
  const k = Math.max(0, Math.min(4, tune('player.torch.light.INTENSITY')));
  const c = (key) => Math.max(0, Math.min(1, tune(key))) * k;
  return [c('player.torch.light.R'), c('player.torch.light.G'), c('player.torch.light.B')];
}
