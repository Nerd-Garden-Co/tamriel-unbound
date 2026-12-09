// WORLD-HOIST: pure helpers hoisted verbatim out of src/scenes/world.js's bootWorld - keys (tools/world-hoist.mjs, WORLD.JS TIDY 2).
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { controllerLook } from '../../player/lookFilter.js';
import { getBinding } from '../../systems/inputActions.js';
import { bindings } from '../../ui/input.js';
import { padFamily } from '../../ui/padGlyphs.js';
import { hdGlyphName } from '../../ui/padGlyphsHD.js';
import { plusDpadMap } from '../../ui/plus/plusPad.js';
import { quickslotTag, tagText } from '../../ui/quickslotTags.js';
import { isTouchDevice } from '../../ui/touch/touchDevice.js';

  /**
   * An action's key as the professions' prompts and lines name it: with a pad in hand the pad button it is on (B, LT,
   * Circle), as the sea's readout names its own; else the key; null for none. The prompt said "[E]" to a hand holding
   * no keyboard. (Interact button + knife Use.)
   */
  const actKeyWord = (action) => {
    const padHeld = controllerLook() ? padFamily() : null;   // the pad's family, while it is the hand on the game
    const pad = padHeld ? getBinding(bindings(), action, false) : null;
    if (pad && /^Joystick/.test(pad)) return hdGlyphName(padHeld, pad);
    const c = getBinding(bindings(), action);
    return c ? tagText(c) : null;
  };

  /** AUDIT CAPTAIN'S SEA S3: the d-pad presses the player gave the glass, for the helm's prompts ([{ dir, kind }]). */
  const glassDpad = () => Object.entries(plusDpadMap()).flatMap(([dir, m]) => ['tap', 'hold'].filter((k) => m[k] === 'Spyglass').map((kind) => ({ dir, kind })));

  /** AUDIT 28 F6: a quest box the save can keep - its words alone (a prompt's answer is a closure, and stays this page's). */
  const keptBox = (box) => {
    if (!box || Object.values(box).some((v) => typeof v === 'function')) return null;
    try { return { box: JSON.parse(JSON.stringify(box)) }; } catch { return null; }
  };

  /** How a reader turns to a writer to read their page, in the notice: the F-menu's own key, named off the live bindings
   *  (a rebound key is the key the line names), or the phone's own F (ui/touch/touch.js's social button) where a finger points;
   *  null for an unbound key, which the line says as "turn to them". */
  const pageReadHow = () => {
    if (isTouchDevice()) return 'face them and press \u263a';
    const tag = quickslotTag('SocialInteract', { bindings: bindings() });
    return tag?.kind === 'key' ? `press ${tag.text} on them` : null;
  };

export { actKeyWord, glassDpad, keptBox, pageReadHow };
