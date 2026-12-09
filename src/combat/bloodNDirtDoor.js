// MB-F: Blood N' Dirt's door - the switch and the settings off the mod-settings store, once per boot (the
// mod applies a change through its callback; the port's overlay reads them when the game next loads), and the mask the
// pack ships (vendor/blood-n-dirt/Textures/BloodMask_Generic.png, 1024x1536: eight facing columns, twelve pattern rows).
import { modSetting } from '../systems/modSettings.js';
import { BLOOD_N_DIRT_VENDOR, readBloodSettings, maskRows } from './bloodNDirt.js';

export const GENERIC_MASK = Object.freeze({ name: 'BloodMask_Generic', width: 1024, height: 1536, rows: maskRows(1024, 1536), custom: false });
export const maskUrl = () => new URL('../../vendor/blood-n-dirt/Textures/BloodMask_Generic.png', import.meta.url).href;

export const bloodNDirtOn = (read = (k) => modSetting(BLOOD_N_DIRT_VENDOR, k)) => read('Enabled') === true;
let _settings = null;
export function bloodSettings() { return _settings ?? (_settings = readBloodSettings((k) => modSetting(BLOOD_N_DIRT_VENDOR, k))); }
export function _resetBloodSettingsForTests() { _settings = null; }
