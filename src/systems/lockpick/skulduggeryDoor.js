// @ts-check
// M2-9 (MODS2-PLAN row M2-9): SKULDUGGERY - A THIEF OVERHAUL 1.1.1 (Ralzar, vendor/skulduggery) and
// TRESPASSER 1.2.1 (RedRoryOTheGlen, vendor/trespasser) - THE DOOR. Both laws stand beside the lockpick law
// (its id thieving-lockpick, shipped 2026-12-13) and read this one switch: the pack's own
// ruleset row (: skulduggery.enabled / trespasser.enabled, never a player row) AND the hold's
// lockpickOn(). Held, neither runs - DFU's own formulas, doors and crimes stand.
import { tune as tuneS } from './skulduggery/skulduggeryTunables.js';
import { tune as tuneT } from './trespasser/trespasserTunables.js';
import { lockpickOn } from './lockpickAttempt.js';
import { isModHeld } from '../modSettings.js';

export const SKULDUGGERY_VENDOR = 'skulduggery';
export const TRESPASSER_VENDOR = 'trespasser';
let _forcedS = null;
let _forcedT = null;
export const skulduggeryOn = () => !isModHeld(SKULDUGGERY_VENDOR) && lockpickOn() && (_forcedS ?? (tuneS('skulduggery.enabled') === 1));
export const trespasserOn = () => !isModHeld(TRESPASSER_VENDOR) && lockpickOn() && (_forcedT ?? (tuneT('trespasser.enabled') === 1));
export function _setSkulduggeryForTests(on) { _forcedS = on == null ? null : !!on; }
export function _setTrespasserForTests(on) { _forcedT = on == null ? null : !!on; }
