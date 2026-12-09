// M2-2: Basic Boot's door - the switch off the ruleset row (basicBoot.js's tune: G), the
// sprite/control keys off the mod-settings store (P; the mod re-reads them through LoadSettings when a section changes,
// here each press reads the store as it stands).
import { modSetting } from '../../systems/modSettings.js';
import { BASIC_BOOT_VENDOR, readBootSettings, tune } from './basicBoot.js';

export const basicBootOn = (read = tune) => read('basic_boot.enabled') === 1;
export const bootSettings = (read = (k) => modSetting(BASIC_BOOT_VENDOR, k)) => readBootSettings(read);
