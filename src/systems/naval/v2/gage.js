// @ts-check
// NAVAL-V2 3.1/3.3 - THE WEATHER GAGE, readable, and what heel does to the batteries and the target. The gage is
// upwind or downwind of her along the wind (the design named the cross product; that tells port or starboard of the
// line to her, which is not the gage - the dot along the wind is, with a dead band for abeam). The leeward battery
// loses the heel's degrees off its elevation, the windward gains them under it; a ship heeled toward the shooter bares
// HEEL_BAND_PER_DEG of waterline a degree more. Off: every answer the v1 number.
import { WATERLINE_BAND } from '../navalDamage.js';
import { t } from '../../textManager.js';

export const GAGE = Object.freeze({ weather: 'weather', lee: 'lee', even: 'even' });
/** Abeam within this (cosine) is neither gage. */
export const GAGE_EVEN_COS = 0.15;
export const HEEL_BAND_PER_DEG = 0.08;
export const GAGE_WORDS = Object.freeze({
  weather: () => t('naval.v2.gage.weather', 'weather gage'),
  lee: () => t('naval.v2.gage.lee', 'lee gage'),
  even: () => t('naval.v2.gage.even', 'abeam of the wind'),
  heeled: () => t('naval.v2.gage.heeled', 'heeled - cannot elevate'),
});
const flat = (v) => [v[0], v.length === 3 ? v[2] : v[1]];
/**
 * My gage on her: `wind` the flat vector the wind blows TO ([x, z] or [x, y, z]); 'weather' when she lies downwind
 * of me, 'lee' upwind, 'even' abeam or with no wind.
 */
export function weatherGage(myPos, herPos, wind) {
  const w = flat(wind), me = flat(myPos), her = flat(herPos);
  const dx = her[0] - me[0], dz = her[1] - me[1];
  const d = Math.hypot(dx, dz), wl = Math.hypot(w[0], w[1]);
  if (!(d > 1e-9) || !(wl > 1e-9)) return GAGE.even;
  const c = (dx * w[0] + dz * w[1]) / (d * wl);
  return c > GAGE_EVEN_COS ? GAGE.weather : c < -GAGE_EVEN_COS ? GAGE.lee : GAGE.even;
}
/**
 * A battery's elevation room as she lies: `heel` degrees, positive with her starboard rail down (the leeward side
 * then starboard). The leeward battery's maxEl falls by the heel, the windward's minEl rises by it; bow and stern
 * keep the row; nothing past the carriage's own row. Off: the row.
 */
export function elevationRoom(side, heel, gun, on = true) {
  const room = { minEl: gun.minEl, maxEl: gun.maxEl };
  if (!on || !(side === 'starboard' || side === 'port')) return room;
  const h = Math.abs(Number(heel) || 0);
  const lee = (heel > 0) === (side === 'starboard');
  if (lee) room.maxEl = Math.max(gun.minEl, gun.maxEl - h);
  else room.minEl = Math.min(gun.maxEl, gun.minEl + h);
  return room;
}
/** Whether a solution's elevation wants more than the room gives (the aim read's red word). */
export const cannotElevate = (need, room) => need > room.maxEl + 1e-9 || need < room.minEl - 1e-9;
/** The waterline band on a target heeled `towardShooter` degrees toward the shooter (negative: away - nothing bared). */
export const heelBand = (towardShooter, on = true) => (on ? WATERLINE_BAND + HEEL_BAND_PER_DEG * Math.max(0, Number(towardShooter) || 0) : WATERLINE_BAND);
/** Her heel as the shooter sees it: `heel` hers (starboard rail down positive), `herYaw` her heading, the shooter's bearing from her. */
export function heelTowardShooter(heel, herYaw, shooterPos, herPos) {
  const dx = shooterPos[0] - herPos[0], dz = (shooterPos[2] ?? shooterPos[1]) - (herPos[2] ?? herPos[1]);
  const right = Math.cos(herYaw) * dx - Math.sin(herYaw) * dz;
  return right >= 0 ? heel : -heel;
}
/** AI: the windward berth side scores this much more when both are open. */
export const WINDWARD_TERM = 0.15;
export const windwardTerm = (gage, on = true) => (on && gage === GAGE.weather ? WINDWARD_TERM : 0);
