// Climbing Overhaul 1.0.0-rc1 (demifiend000), ClimbingGripHud off the IL: the 51x12 frame (Textures/meter.png) at four
// times its size, the 48x8 fill inset (1, 2) by the grip, red / amber / green, the percentage beside it. The HUD
// draws what this answers (the hud.js line is the coordinator's).
import { roundToInt } from './climbOverhaulBalance.js';
import { EPISODE } from './climbOverhaulGrip.js';

const F = Math.fround;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/** Mathf.Round: half to even, in float. */
const roundHalfEven = (v) => roundToInt(F(v));

export const METER_DISPLAY_SCALE = 4;
export const METER_EDGE_INSET_FRACTION = F(0.1);
export const METER_FRAME = Object.freeze({ width: 51, height: 12 });
export const METER_FILL = Object.freeze({ left: 1, top: 2, width: 48, height: 8 });
export const METER_LABEL_DX = 4;
export const METER_LABEL_HEIGHT = 8;
export const METER_PICTURE = 'vendor/climbing-overhaul/Textures/meter.png';
export const PLACEMENT = Object.freeze({ TopCenter: 0, BottomCenter: 1 });
export const DEFAULT_PLACEMENT = PLACEMENT.BottomCenter;
export const GRIP_COLORS = Object.freeze({ high: Object.freeze([72, 200, 96, 255]), medium: Object.freeze([232, 190, 52, 255]), low: Object.freeze([196, 48, 36, 255]) });
export const FRAME_FALLBACK_COLOR = Object.freeze([48, 48, 48, 255]);
export const LOW_GRIP = F(0.33);
export const MEDIUM_GRIP = F(0.66);
export const scaled = (v) => v * METER_DISPLAY_SCALE;

/** The fill's width in frame pixels: nothing at 0, all 48 at 1, between them rounded and held 1..47. */
export function meterFillWidth(grip) {
  const g = clamp01(F(grip));
  if (!(g > 0)) return 0;
  if (!(g < 1)) return METER_FILL.width;
  return clamp(roundToInt(F(F(METER_FILL.width) * g)), 1, METER_FILL.width - 1);
}

export function meterColor(grip) {
  const g = clamp01(F(grip));
  if (!(g > LOW_GRIP)) return GRIP_COLORS.low;
  if (!(g > MEDIUM_GRIP)) return GRIP_COLORS.medium;
  return GRIP_COLORS.high;
}

export const meterLabel = (grip) => `${roundToInt(F(clamp01(F(grip)) * 100))}%`;

/** SetParentHeight: a tenth of the parent inset, from the top or above the bottom. */
export function meterY(parentHeight, placement = DEFAULT_PLACEMENT, sizeY = scaled(METER_FRAME.height)) {
  const h = Math.max(0, parentHeight);
  const inset = roundHalfEven(F(F(h) * METER_EDGE_INSET_FRACTION));
  return placement === PLACEMENT.TopCenter ? inset : Math.max(0, h - inset - sizeY);
}

/** UpdateHud's visibility: the meter while a finite-grip episode holds the wall, under its switch. */
export const meterVisible = (finiteGrip, showGripMeter, state) => !!finiteGrip && showGripMeter !== false && (state === EPISODE.Attached || state === EPISODE.Recoverable);

/** The meter as drawn: null when hidden; else the frame rect (x centred by the HUD), the fill rect and colour, the label. */
export function climbMeter(episode, settings, { parentWidth = 320, parentHeight = 200, placement = DEFAULT_PLACEMENT } = {}) {
  if (!episode || !meterVisible(episode.finiteGrip, settings?.showGripMeter, episode.state)) return null;
  const w = scaled(METER_FRAME.width);
  const h = scaled(METER_FRAME.height);
  const x = Math.trunc((parentWidth - w) / 2);
  const y = meterY(parentHeight, placement, h);
  const fillWidth = meterFillWidth(episode.grip);
  return {
    grip: clamp01(F(episode.grip)),
    frame: { x, y, w, h },
    fill: fillWidth > 0 ? { x: x + scaled(METER_FILL.left), y: y + scaled(METER_FILL.top), w: scaled(fillWidth), h: scaled(METER_FILL.height) } : null,
    color: meterColor(episode.grip),
    label: settings?.showGripPercentage === true ? meterLabel(episode.grip) : null,
    labelAt: { x: x + w + METER_LABEL_DX, y: y + roundHalfEven(F(F(h - METER_LABEL_HEIGHT) * F(0.5))) },
  };
}
