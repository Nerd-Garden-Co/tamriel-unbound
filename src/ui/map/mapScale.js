// @ts-check
// The held map's scale: on a high-resolution screen the sheet is inked at the size it was drawn for, so the map is the 1080p map, sharper.
// The chrome is zoomed by the same factor, so the same names sit at the same zoom and the wheel reaches the same.
//
// AUTO is the screen's height over 1080 CSS pixels (the viewport's own, so a desktop already scaled by its system
// stays as the system put it), never under 1 - a phone and a 1080p screen are as they were - nor over MAP_SCALE_MAX.
// The player's own choice (the Interface tab's Maps row, prefs `mapScale`) stands instead: MAP_SCALE_CHOICES.

/** The height the map's interface was drawn for, CSS pixels. */
export const MAP_SCALE_BASE_H = 1080;
export const MAP_SCALE_MIN = 0.75;
export const MAP_SCALE_MAX = 2;
/** The Maps row's steps, in order: auto, then the fixed scales. */
export const MAP_SCALE_CHOICES = Object.freeze(['auto', 0.75, 1, 1.25, 1.5, 1.75, 2]);

/** The held map's interface scale at a viewport `height` (CSS px) under the player's `pref` ('auto' or a number):
 *  auto the height over MAP_SCALE_BASE_H to the nearest twentieth, 1 to MAP_SCALE_MAX; a number its own, clamped. */
export function mapUiScale(height, pref = 'auto') {
  const n = typeof pref === 'number' ? pref : pref === 'auto' || pref == null ? NaN : Number(pref);
  if (Number.isFinite(n) && n > 0) return Math.max(MAP_SCALE_MIN, Math.min(MAP_SCALE_MAX, n));
  const h = Number(height);
  if (!Number.isFinite(h) || h <= MAP_SCALE_BASE_H) return 1;
  return Math.min(MAP_SCALE_MAX, Math.round((h / MAP_SCALE_BASE_H) * 20) / 20);
}

/** The Maps row's word for a choice, the scale auto resolves to beside it. */
export const mapScaleLabel = (pref, height) => (pref === 'auto' || pref == null
  ? `Auto (${mapUiScale(height).toFixed(2)}×)`
  : `${mapUiScale(height, pref).toFixed(2)}×`);

/** The next choice from `pref` by `dir` (+1, -1), held at the ends (a range, not a ring). */
export function nextMapScale(pref, dir) {
  const i = Math.max(0, MAP_SCALE_CHOICES.indexOf(MAP_SCALE_CHOICES.includes(pref) ? pref : 'auto'));
  return MAP_SCALE_CHOICES[Math.max(0, Math.min(MAP_SCALE_CHOICES.length - 1, i + Math.sign(dir)))];
}
