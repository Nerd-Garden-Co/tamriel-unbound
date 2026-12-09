// SETT/MENU: the VIEW settings, in ONE place because FIVE hosts draw a
// projection (world, exterior, dungeon, interior, worldModes) and each
// carried its own `Math.PI / 3`. That is the same latent duplication
// AUDIT 24 found in the mouse-look constants a few hours earlier, so
// this module exists before the fifth copy does.
//
// DFU's Video/FieldOfView is a real law: SettingsManager.cs:418 reads
// it as GetInt(sectionVideo, "FieldOfView", 60, 120) - clamped 60..120
// - and defaults.ini ships 65. The port's five hosts were all at
// Math.PI/3, which is exactly 60: DFU's MINIMUM, not its default. So
// wiring the setting also corrects the shipped view, which had been
// five degrees narrower than Daggerfall Unity's own.
import { getInt, getString } from '../systems/settings/settings.js';

/** DFU's clamp, verbatim (SettingsManager.cs:418). */
export const FOV_MIN = 60;
export const FOV_MAX = 120;

/** The vertical field of view in RADIANS, ready for perspective().
 *  Read at the point of use - every frame - so a change in the
 *  settings screen lands on the next frame rather than the next
 *  reload, the same law the look settings follow. */
export const fieldOfView = () => (getInt('Video', 'FieldOfView', FOV_MIN, FOV_MAX) * Math.PI) / 180;

const viewSwitch = (key) => {
  const raw = getString('View', key).trim().toLowerCase();
  return raw === '' ? true : raw === 'true';
};
/** View/SprintFov and View/DeckPitch (on until the rows are set). */
export const viewSprintFov = () => viewSwitch('SprintFov');
export const viewDeckPitch = () => viewSwitch('DeckPitch');

// THE SPRINT KICK (FEEL-GUIDE 7): running widens the view a little - speed felt at the screen's edge - and gives it back
// at the same rate, so a sprint's start and end both read without a snap.
export const SPRINT_FOV_DEG = 3;
export const SPRINT_FOV_S = 0.3;
/** The kick `dt` on, degrees: toward SPRINT_FOV_DEG while `sprinting`, toward 0 otherwise, at the rate that crosses the
 *  whole kick in SPRINT_FOV_S. `on` false (the row off, or the motion gate) takes it home at the same rate. */
export function sprintFovStep(cur, dt, sprinting, on = true) {
  const want = sprinting && on ? SPRINT_FOV_DEG : 0;
  const step = (SPRINT_FOV_DEG / SPRINT_FOV_S) * Math.max(0, Number(dt) || 0);
  const c = Number.isFinite(cur) ? cur : 0;
  return c < want ? Math.min(want, c + step) : Math.max(want, c - step);
}

// THE DECK'S PITCH (FEEL-GUIDE 3.8): the deck carries the body; the view takes part of its pitch - enough to feel the sea,
// never its roll (the sky does not roll), eased so a sea's chop arrives as a swell, and held to a few degrees.
export const DECK_PITCH_SHARE = 0.4;
export const DECK_PITCH_TAU_S = 0.3;
export const DECK_PITCH_MAX_RAD = (4 * Math.PI) / 180;
/** The view's share of the deck's pitch `deck` (radians) `dt` on, from `cur`; `on` false eases it home. */
export function deckPitchStep(cur, dt, deck, on = true) {
  const d = Number.isFinite(deck) ? deck : 0;
  const want = on ? Math.min(Math.max(d * DECK_PITCH_SHARE, -DECK_PITCH_MAX_RAD), DECK_PITCH_MAX_RAD) : 0;
  const c = Number.isFinite(cur) ? cur : 0;
  const t = Math.max(0, Number(dt) || 0);
  return c + (want - c) * (1 - Math.exp(-t / DECK_PITCH_TAU_S));
}
