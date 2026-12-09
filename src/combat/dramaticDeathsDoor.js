// M2-2: Dramatic Deaths' door - the switch and the one setting off the ruleset rows
// (dramaticDeathsTunables.js: both G), read when a death begins (the mod reads its settings through LoadSettings, live).
import { tune } from './dramaticDeathsTunables.js';
import { readDeathSettings, DRAMATIC_DEATHS_VENDOR } from './dramaticDeaths.js';
import { isModHeld } from '../systems/modSettings.js';

export const dramaticDeathsOn = (read = tune) => !isModHeld(DRAMATIC_DEATHS_VENDOR) && read('dramatic_deaths.enabled') === 1;
export const dramaticDeathSettings = (read = tune) => readDeathSettings((k) => read(`dramatic_deaths.${k}`));
/** DFU's MobileGender as the mod's int: Unspecified 0, Male 1, Female 2 - the port's words to the mod's columns. */
export const mobileGenderCode = (word) => (word === 'female' ? 2 : word === 'male' ? 1 : 0);
