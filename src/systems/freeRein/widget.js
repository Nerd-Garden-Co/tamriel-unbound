// @ts-check
// M2-8b: HorseRidingWidget (IL_43a2-IL_4fa7): the speed dial, the heading rose and the sprint bar over the mod's 62
// pictures (archive 112389: record 0 the six speeds, 1 the heading frames, 2 the token bar, 3 the stamina bar), each
// a frame picked off the rider's state and a rect by the widget's scaling and offsets.

import { GALLOPING, THROTTLE, SCALING } from './settings.js';
import { TRANSPORT } from './state.js';
import { showCharges } from './gallop.js';
import { roundToInt, clamp } from './vec.js';

export const WIDGET_ARCHIVE = 112389;
export const SPEED_RECORD = 0;
export const HEADING_RECORD = 1;
export const TOKEN_RECORD = 2;
export const STAMINA_RECORD = 3;

/** get_isEnabled: any of the three on, initialised and not paused. */
export const widgetEnabled = (s, paused = false) => (s.widgetSpeed || s.widgetHeading || s.widgetSprint) && !paused;
/** get_headingFrameCount: 360 over the interval, whole. */
export const headingFrameCount = (s) => Math.trunc(360 / s.headingInterval);
/** The sprint bar's record: the token bar under Token galloping, the stamina bar otherwise (Initialize, IL_44c2). */
export const sprintRecord = (s) => (s.galloping === GALLOPING.Token ? TOKEN_RECORD : STAMINA_RECORD);

/** The speed frame under custom audio (IL_4551-IL_465e): stopped is 0, else the gait's own number; null keeps the last. */
function speedFrameCustom(st) {
  if (st.throttle === THROTTLE.Hold && st.currentThrottle === 0) return 0;
  if (st.throttle === THROTTLE.Press && st.speedIndex === 1) return 0;
  switch (st.currentGait) {
    case 'gait5': return 5;
    case 'gait4': return 4;
    case 'gait3': return 3;
    case 'gait2': return 2;
    case 'gait1': return 1;
    default: return null;
  }
}

/* The classic trees (IL_4671-IL_4a62), transcribed branch for branch - the dead arms and the odd ones are the mod's. */
function speedFrameCartHold(t, sneak) {
  if (t >= 1 && !sneak) return 3;
  if (t >= 1 && sneak) { if (t >= 0.5 && sneak) return 1; return t === 0 ? 0 : null; }
  if (t >= 0.5 && !sneak) return 2;
  if (t >= 0.5 && sneak) return 1;
  return t === 0 ? 0 : null;
}
function speedFrameHorseHold(t, sneak, run) {
  if (t >= 1 && run) return 5;
  if (t >= 1 && !sneak && !run) return 4;
  if (t >= 0.5 && run) return 4;
  if (t >= 1 && sneak) return 3;
  if (t >= 0.5 && !sneak && !run) return 3;
  if (t < 0 && run) return 3;
  if (t >= 0.5 && sneak) return 2;
  if (t < 0 && !sneak && !run) return 2;
  if (t < 0 && sneak) return 1;
  return 0;
}
function speedFrameCartPress(si, sneak) {
  if (si === 3 && !sneak) return 3;
  if (si === 3 && sneak) return null;
  if (si === 2 && !sneak) return 2;
  if (si === 2 && sneak) return 1;
  return si === 1 ? 0 : null;
}
function speedFrameHorsePress(si, sneak, run) {
  if (si === 3 && run) return 5;
  if (si === 3 && !sneak && !run) return 4;
  if (si === 2 && run) return 4;
  if (si === 3 && sneak) return 3;
  if (si === 2 && !sneak && !run) return 3;
  if (si === 0 && run) return 3;
  if (si === 2 && sneak) return 2;
  if (si === 0 && !sneak) return 2;
  if (si === 0 && sneak) return 1;
  return si === 1 ? 0 : null;
}

/** The speed dial's frame (Update, IL_4537-IL_4a62): null leaves the last frame standing. */
export function speedFrame(st, s, { mode, sneaking, running }) {
  if (s.customAudio) return speedFrameCustom(st);
  const cart = mode === TRANSPORT.Cart;
  if (st.throttle === THROTTLE.Hold) return cart ? speedFrameCartHold(st.currentThrottle, sneaking) : speedFrameHorseHold(st.currentThrottle, sneaking, running);
  return cart ? speedFrameCartPress(st.speedIndex, sneaking) : speedFrameHorsePress(st.speedIndex, sneaking, running);
}

/** The heading rose's frame (IL_4a62-IL_4afc): the horse's angle to the view in interval steps, counted down from the
 *  frame count, a zero standing for the full turn. */
export function headingFrame(st, s) {
  const n = headingFrameCount(s);
  const i = s.headingInterval;
  let f = Math.trunc((360 - st.angleYaw / i * i) / i);
  if (st.angleYaw < 0) f = Math.trunc((-st.angleYaw / i * i) / i);
  f = clamp(f, 0, n);
  if (f === 0) f = n;
  return n - f;
}

/** The sprint bar's frame (IL_4afc-IL_4b81): the token count, or the stamina's share of the bar rounded to even. */
export function sprintFrame(st, s) {
  if (s.galloping === GALLOPING.Token) return st.tokenCurrent;
  if (s.galloping === GALLOPING.Stamina) {
    const last = s.sprintFrameCount;
    return clamp(roundToInt(last * (st.staminaCurrent / st.staminaMax)), 0, last);
  }
  return null;
}

/** The widget's screen scale by the Scaling choice (OnGUI, IL_4bdb-IL_4c74). */
export function widgetScale(s, screen) {
  if (s.scaling === SCALING.ScaleToScreen) return { x: screen.width / 320, y: screen.height / 200 };
  if (s.scaling === SCALING.MaintainAspect) { const y = screen.height / 200; return { x: y, y }; }
  return { x: 1, y: 1 };
}

/** One widget rect: centred at the screen's offset, lifted by the large HUD, sized by the picture, the scale and the slider. */
export function widgetRect(screen, scale, offset, tex, sliderScale, hudOffset) {
  const cx = screen.x + screen.width * offset[0];
  const cy = screen.y + screen.height * offset[1] - hudOffset;
  const w = tex.width * scale.x * sliderScale;
  const h = tex.height * scale.y * sliderScale;
  return { x: cx - w * 0.5, y: cy - h * 0.5, width: w, height: h };
}

/**
 * OnGUI: the three rects that draw this frame, or none (paused, loading, afoot, travelling). `texes` are the three
 * pictures' sizes; the sprint bar draws only astride a horse while ShowCharges says so.
 */
export function widgetDraw(st, s, { screen, hudOffset, mode, paused, loading, riding, texes }) {
  if (!widgetEnabled(s, paused) || loading || !riding || st.isTravelling) return [];
  const scale = widgetScale(s, screen);
  const out = [];
  if (s.widgetHeading) out.push({ kind: 'heading', rect: widgetRect(screen, scale, s.headingOffset, texes.heading, s.headingScale, hudOffset), color: s.headingColor });
  if (s.widgetSpeed) out.push({ kind: 'speed', rect: widgetRect(screen, scale, s.speedOffset, texes.speed, s.speedScale, hudOffset), color: s.speedColor });
  if (s.widgetSprint && mode === TRANSPORT.Horse && showCharges(st, s)) out.push({ kind: 'sprint', rect: widgetRect(screen, scale, s.sprintOffset, texes.sprint, s.sprintScale, hudOffset), color: s.sprintColor });
  return out;
}
