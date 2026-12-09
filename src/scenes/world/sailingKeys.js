// WORLD-HOIST: pure helpers hoisted verbatim out of src/scenes/world.js's bootWorld - sailingKeys (tools/world-hoist.mjs, WORLD.JS TIDY 2).
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { buttonText } from '../../systems/controlsConfig.js';
import { codeForAction, getBinding, getJoystickUIBinding } from '../../systems/inputActions.js';
import { bindings } from '../../ui/input.js';

  /** Unity's KeyCode names as the DOM codes them (the number row's Alpha1-8, Left Shift). */
  const csaKeyCode = (k) => (/^Alpha\d$/.test(k) ? `Digit${k.slice(5)}` : k === 'LeftShift' ? 'ShiftLeft' : k);

  /**
   * An action's bound key, as the HUD's hint names it: the player's own binding (primary, then secondary), in the
   * words the Controls page shows it (the travel view's hint); a pad's button is no key to print, so the hint names
   * the action instead (the helm panel's csaKeyLabel law).
   */
  const navalKeyName = (action) => { const c = codeForAction(bindings(), action); return c && !/^Joystick/.test(c) ? buttonText(c, true) : null; };

  /** AUDIT NAV1 (the presentation): the pad's own buttons for the readout's three - the attack's (its pad binding, else
   *  the swing's right-click button), Activate's (the click's A) and the brace's - by code. */
  const navalPadCodes = () => {
    const b = bindings();
    return { aim: getBinding(b, 'SwingWeapon', false, 'pad') ?? getJoystickUIBinding(b, 'RightClick'), board: getJoystickUIBinding(b, 'LeftClick'), brace: getBinding(b, 'Crouch', false, 'pad') };
  };

  /** CSA-L: the key the Controls page names for an action (the primary, else the secondary dict's), '' for none or a
   *  pad's button - the helm panel's hints. */
  const csaKeyLabel = (action) => { const b = bindings(); const c = getBinding(b, action) ?? getBinding(b, action, false); return c && !/^Joystick/.test(c) ? buttonText(c) : ''; };

export { csaKeyCode, navalKeyName, navalPadCodes, csaKeyLabel };
