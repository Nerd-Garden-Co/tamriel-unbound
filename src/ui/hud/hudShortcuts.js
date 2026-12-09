// The HUD's own shortcut arms: the binding table named these keys but nothing consumed them, so they did nothing.
// It imports only systems leaves so ui/input.js can take it without a cycle (ui/hud/hudLarge.js imports ui/input.js).

import { getBool, setValue } from '../../systems/settings/settings.js';
import { hotkeyHit } from '../../systems/dialogShortcuts.js';
import { toggleRetroPostprocessing } from '../../systems/retroMode.js';   // RETRO1: a systems leaf, as the rule above asks

// DaggerfallHUD.cs:47 `bool renderHUD = true;`
let _renderHud = true;

/** The Draw override's predicate (:349). */
export const hudRenderEnabled = () => _renderHud;

/** :317 `renderHUD = !renderHUD` - the one writer, exported so a host
 *  seam and the tests reach the same flag. */
export function toggleHudRender() {
  _renderHud = !_renderHud;
  return _renderHud;
}

/** Tests only: put the flag back where a fresh HUD starts (:47). */
export function _resetHudRender() { _renderHud = true; }

/**
 * The three shortcut arms of DaggerfallHUD.Update, for one keydown.
 * Returns true when the key was consumed.
 *
 * `IsDownWith` is Unity's GetKeyDown - ONE edge per press - so a
 * browser's autorepeat is dropped (`e.repeat`), or holding F10 would
 * flip the setting every repeat.
 *
 * The caller owns the window gate: DaggerfallUI.cs:429-433 updates
 * only `uiManager.TopWindow`, so DaggerfallHUD.Update - and with it
 * both arms - is dead while any window is open.
 */
export function hudShortcutKey(e, keys = null) {
  if (!e || e.repeat) return false;
  // :309-311 - the LargeHUD setting, written in memory only.
  if (hotkeyHit('LargeHUDToggle', e.code, e, keys)) {
    setValue('GUI', 'LargeHUD', !getBool('GUI', 'LargeHUD'));
    return true;
  }
  // :315-317 - renderHUD. CheckSetModifiers (dialogShortcuts.js:"export function checkSetModifiers")
  // is what keeps Shift-F10 off F10 and F10 off Shift-F10, so the two
  // arms cannot both answer one press.
  if (hotkeyHit('HUDToggle', e.code, e, keys)) {
    toggleHudRender();
    return true;
  }
  // :321-326 - RetroRenderer.TogglePostprocessing (Shift-F11). DFU flips
  // the field whether or not retro mode is on; so does this. AUDIT RETRO1
  // H1: in DFU the same press ALSO quick-loads - F11 is QuickLoad's, a
  // DialogShortcut chord is no InputManager combo to suppress it
  // (InputManager.cs:1683-1685), and GameManager's Update prompts after
  // the HUD's (GameManager.cs:577-584), loading without asking unless
  // mods conflict. The toggle here consumes the key (Ledger A, RETRO1).
  if (hotkeyHit('ToggleRetroPP', e.code, e, keys)) {
    toggleRetroPostprocessing();
    return true;
  }
  return false;
}

/** AUDIT RETRO1 C1: the ToggleRetroPP chord itself, toggling nothing. F11
 *  is QuickLoad's key as well, and the two arms that let QuickLoad through
 *  an open window (ui/input.js routeKey, world.js's exterior ladder) read
 *  the key alone - so Shift-F11 under the settings screen loaded the
 *  quicksave with no prompt. Under a window DFU does neither: the HUD's
 *  Update is dead and QuickLoad answers only the death screen. */
export const retroToggleKey = (e, keys = null) => !!e && hotkeyHit('ToggleRetroPP', e.code, e, keys);
