// The HUD's second text surface: one centred line that replaces itself on every write, beside the popup queue.
// The port had only the popup queue, so every mid-screen caller (the mode line, the too-far refusals, the lockpick ladder) had no surface.
import { drawText, measureText } from './text.js';
import { nativeMetrics, NATIVE_W, DEFAULT_TEXT_COLOR } from './native/nativePanel.js';
import { drawEnhancedMidText, midTextTopPx } from './enhanced/enhancedHudText.js';
import { timeScale } from '../systems/timeScale.js';   // CSA-G: the timer adds Time.deltaTime, which the time scale scales

/** DaggerfallHUD.cs:25 `const int midScreenTextDefaultY = 146`, the
 *  label's Position.y on the 320x200 NativePanel (:176). */
export const MID_SCREEN_TEXT_DEFAULT_Y = 146;
/** DaggerfallHUD.cs:51 `midScreenTextDelay = 1.5f`, which is also
 *  SetMidScreenText's own parameter default (:353). */
export const MID_SCREEN_TEXT_DEFAULT_DELAY = 1.5;
/** DaggerfallHUD.cs:360 - the large-HUD lift's `- 7` native rows. */
export const MID_SCREEN_TEXT_LARGE_HUD_MARGIN = 7;

export class MidScreenText {
  constructor() {
    this.text = '';
    // :50 `float midScreenTextTimer = -1` - the SENTINEL. A label at
    // rest does not accumulate dt; only a set() arms it.
    this.timer = -1;
    // :51 - a FIELD, not a constant: SetMidScreenText's `delay`
    // parameter overwrites it per message.
    this.delay = MID_SCREEN_TEXT_DEFAULT_DELAY;
    // :176 - Position (0, midScreenTextDefaultY), recomputed inside
    // set() when the large HUD is on (:355-365) and NOT per frame.
    this.y = MID_SCREEN_TEXT_DEFAULT_Y;
    // :371 `GameManager.Instance.PlayerEntity.Notebook.AddMessage
    // (message)` - the same notebook tail PopupText.AddText carries
    // (PopupText.cs:123), which the port wires as HudText.onMessage.
    // The host hands this one the same sink.
    this.onMessage = null;
    // What SetMidScreenText reads off the live screen at set time:
    // `Screen.height`, `midScreenTextLabel.LocalScale.y` and
    // `LargeHUD.ScreenHeight`. drawHud feeds them every frame through
    // observe(); a null bar height means the LargeHUD SETTING is off,
    // which is the guard at :357 - the setting, not whether a bar
    // happens to be drawn.
    this._screenHeight = 0;
    this._scale = 1;
    this._largeHudHeight = null;
  }

  /** The live screen state SetMidScreenText reads (:357-359). */
  observe(screenHeight, scale, largeHudHeight = null) {
    this._screenHeight = screenHeight;
    this._scale = scale || 1;
    this._largeHudHeight = largeHudHeight;
  }

  /**
   * SetMidScreenText verbatim (DaggerfallHUD.cs:353-372).
   *
   * The large-HUD lift (:356-365) is CLAMPED and TRUNCATED:
   * `localY = (offset / LocalScale.y) - 7; if (localY <
   * midScreenTextDefaultY) Position = (0, (int)localY); else Position
   * = (0, midScreenTextDefaultY)`. Both halves are load-bearing - a
   * SHORT bar leaves localY above 146 and the label must stay at 146
   * rather than drop with the bar - and the whole block is guarded by
   * `DaggerfallUnity.Settings.LargeHUD`.
   *
   * Then :367-370: the text REPLACES, the timer re-arms at 0 and the
   * delay is overwritten. Nothing stacks and nothing queues.
   */
  set(message, delayInSeconds = MID_SCREEN_TEXT_DEFAULT_DELAY) {
    if (this._largeHudHeight !== null) {
      const offset = this._screenHeight - this._largeHudHeight;
      const localY = (offset / this._scale) - MID_SCREEN_TEXT_LARGE_HUD_MARGIN;
      this.y = localY < MID_SCREEN_TEXT_DEFAULT_Y ? Math.trunc(localY) : MID_SCREEN_TEXT_DEFAULT_Y;
    }
    this.text = message;
    this.timer = 0;
    this.delay = delayInSeconds;
    this.onMessage?.(message);
  }

  /** The Update tail (:259-267): the sentinel gates the tick, and a
   *  crossing blanks the label and re-arms the sentinel. CSA-G: `+=
   *  Time.deltaTime` (:262) is GAME time - the time scale scales it - so
   *  the frame's real dt is taken at `Time.timeScale` here: at a Travel
   *  Options journey's scale or the boat's helm's, a message holds for
   *  its delay of game seconds (Come Sail Away's "Time scale set to 30."
   *  asks 3 x 30 of them: three real seconds), as DFU holds it. */
  tick(dt) {
    if (this.timer === -1) return;
    this.timer += dt * timeScale();
    if (this.timer > this.delay) {
      this.timer = -1;
      this.text = '';
    }
  }

  /** HorizontalAlignment.Center over the 320-wide NativePanel (:175),
   *  at Position.y (:176) - a NativePanel child, so it rides the
   *  centred native fit exactly as the popup column does. */
  draw(renderer, canvas, font) {
    if (typeof document !== 'undefined') {
      // AUDIT FONT F11: the DOM label lands on the CLASSIC label's own
      // line, computed from the same floored native fit off the same
      // canvas (and `this.y`, which the large-HUD lift moves) rather
      // than on a proportion that is only right at 16:10.
      drawEnhancedMidText({ text: this.text, visible: true, top: midTextTopPx(canvas, this.y) });
      return;
    }
    if (!font || !this.text) return;
    const m = nativeMetrics(canvas);
    const x = (NATIVE_W - measureText(font.fnt, this.text)) / 2;
    drawText(renderer, font, this.text, m.ox + x * m.s, m.oy + this.y * m.s, m.s, DEFAULT_TEXT_COLOR);
  }

  /** FONT1: the hide door - the enhanced skin's label is DOM and stays
   *  painted until it is told otherwise. Nothing at all on the classic
   *  skin, which is what not calling `draw` always meant there. */
  hide() {
    if (typeof document !== 'undefined') drawEnhancedMidText({ text: '', visible: false });
  }

  /** The tests' reset. */
  _reset() {
    this.text = '';
    this.timer = -1;
    this.delay = MID_SCREEN_TEXT_DEFAULT_DELAY;
    this.y = MID_SCREEN_TEXT_DEFAULT_Y;
    this._screenHeight = 0;
    this._scale = 1;
    this._largeHudHeight = null;
  }
}

/** One label per game (DaggerfallHUD.cs:33 - a field of the one HUD). */
export const midScreenText = new MidScreenText();

/** DaggerfallUI.cs:783-789's static funnel, which is how every caller
 *  in the reference reaches the label. */
export function setMidScreenText(message, delayInSeconds = MID_SCREEN_TEXT_DEFAULT_DELAY) {
  midScreenText.set(message, delayInSeconds);
}
