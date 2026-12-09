// @ts-check
// Renown's own readout: the box every name wears, then a bar to the next level under the three vitals.
// The bar is the service's credited total; this page's unanswered kills show as a faint ghost after the fill, since a report goes once a minute.
import { RENOWN_MAX, renownForXp, renownProgress, groupedXp } from '../../net/renown.js';

/** @typedef {{ level: number|null, xp: number|null, pending?: number }} RenownHudSource */

/** UI3: what the bar says at the cap. */
export const RENOWN_HUD_TOP = 'Highest';

/** @type {(() => RenownHudSource|null)|null} */
let _source = null;

/** The page's hand: a getter answering `{ level, xp, pending }` (null offline) - null to take it away. */
export function setHudRenown(fn) { _source = typeof fn === 'function' ? fn : null; }

/**
 * What the row draws, or null for no row. `level` the page's Renown, `xp` the track's total (null until the service
 * has said it), `pending` the XP earned and not yet answered (0 in an hour the bound has spent). Answers:
 *   `level`  the number in the box;
 *   `bar`    whether the bar draws - only for a total that IS that level's (a total a level behind the level is one
 *            the service has since moved on from, and a bar drawn from it would say the level's start);
 *   `frac`   the level's share credited, 0..1 (1 at the cap);
 *   `ghost`  the share earned and not yet answered, drawn after the fill - never past the level's end;
 *   `text`   the numbers IN the bar: the level's XP credited and the level's span ("5,420 / 13,800 XP"), "Highest" at
 *            the cap, nothing while there is no bar. UI3 (Nerd-Garden-Co: the effects to a widget of their own, "which then gives
 *            more space for the XP bar and being able to fit the XP amounts inside") - RENOWN-BAR had taken them off
 *            ("remove the xp. Just have it visible in the player profile") while the status row stood under the bar;
 *            the credit alone, as the fill: what is earned and not yet answered is the ghost's to say.
 * @param {number|null} level
 * @param {number|null} xp
 * @param {number} [pending]
 */
export function renownHudView(level, xp, pending = 0) {
  if (!Number.isSafeInteger(level) || level < 1 || level > RENOWN_MAX) return null;
  if (!Number.isSafeInteger(xp) || xp < 0 || renownForXp(xp) !== level) return { level, bar: false, frac: 0, ghost: 0, text: '' };
  const p = renownProgress(xp);
  if (p.need <= 0) return { level, bar: true, frac: 1, ghost: 0, text: RENOWN_HUD_TOP };
  const more = Number.isFinite(pending) && pending > 0 ? Math.trunc(pending) : 0;
  return { level, bar: true, frac: p.frac, ghost: Math.min(1 - p.frac, more / p.need), text: `${groupedXp(p.into)} / ${groupedXp(p.need)} Renown` };
}

/** This frame's row, from the page's getter - null with none, offline, or when the getter throws (a readout that
 *  breaks costs its row, never the frame). */
export function hudRenown() {
  if (!_source) return null;
  try {
    const s = _source();
    return s ? renownHudView(s.level, s.xp, s.pending ?? 0) : null;
  } catch { return null; }
}
