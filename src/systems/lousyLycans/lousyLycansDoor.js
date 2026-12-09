// M2-9 (MODS2-PLAN row M2-9): LOUSY LYCANS 1.0.0 (Ralzar, vendor/lousy-lycans; the law off the DLL's IL,
// il/) - THE SWITCH. Off by default: the mod rebalances the port's own lycanthropy (systems/lycanthropy.js); on, its
// laws (lousyLycansBuffs.js, lousyLycansMoon.js, lousyLycansDrop.js) answer the hosts that ask.
import { tune } from './lousyLycansTunables.js';
import { isModHeld } from '../modSettings.js';

export const LOUSY_LYCANS_VENDOR = 'lousy-lycans';
let _forced = null;
/** The switch: the ruleset's lousyLycans.enabled row, a test's override first. */
export const lousyLycansOn = () => !isModHeld(LOUSY_LYCANS_VENDOR) && (_forced ?? (tune('lousyLycans.enabled') === 1));
export function _setLousyLycansForTests(on) { _forced = on == null ? null : !!on; }
