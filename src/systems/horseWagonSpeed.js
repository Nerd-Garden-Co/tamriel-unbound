// @ts-check
// MB-U: Configurable Horse and Wagon Speed 1.0.1 (demifiend000) as dials only - its two sliders
// (10 = 1.00x, each step 0.10x) scale the ride bases through rideBaseFor's multiplier. Its near-enemy normalisation and
// its messages are not carried (vendor/horse-wagon-speed/README.md says why).

import { TRANSPORT_MODES } from './transport.js';
import { modSetting } from './modSettings.js';

export const VENDOR = 'horse-wagon-speed';
export const VANILLA_SETTING = 10;
export const MIN_SETTING = 1;
export const MAX_SETTING = 50;

/** ReadMultiplier (IL_07df-IL_0896): a value outside 1..50 is vanilla; the multiplier is the setting over ten. */
export function multiplierOf(setting) {
  const v = Number(setting);
  if (!Number.isInteger(v) || v < MIN_SETTING || v > MAX_SETTING) return 1;
  return v / VANILLA_SETTING;
}

// the Go lane's speed law caps a steed and a wagon near the game's own pace, so a slider moved off 10 there would be clamped and rubber-banded
let _held = () => false;
export function holdRideSpeedWhen(held) { _held = held; }

/** The ride base's multiplier for a mode: the mod's slider while it is on, DFU's one otherwise. */
export function rideSpeedMultiplier(mode, read = modSetting) {
  if (_held() || read(VENDOR, 'Enabled') !== true) return 1;
  if (mode === TRANSPORT_MODES.Cart) return multiplierOf(read(VENDOR, 'MovementSpeed.WagonSpeedMultiplier'));
  if (mode === TRANSPORT_MODES.Horse) return multiplierOf(read(VENDOR, 'MovementSpeed.HorseSpeedMultiplier'));
  return 1;
}
