// @ts-check
// NAVAL-V2 3.6 - RAKING: a volley that enters through her bow or stern face runs the length of her deck - the hull
// harm times RAKE_HULL, the men times RAKE_MEN; her bow's stoutest timbers take RAKE_BOW of that, her stern the whole.
// The face is the box face of segmentBoxEntry's `local` (navalBallistics.js: +z her bow, x her sides, y her deck).
// Off: every multiplier 1. The AI's rakeCourse is `bold` tempers' alone, on a struck or stalled target.
import { TEMPERS } from '../navalAI.js';

export const RAKE_HULL = 1.5;
export const RAKE_MEN = 2;
export const RAKE_BOW = 0.6;
export const RAKE_TARGET_WAY = 2;
export const FACES = Object.freeze({ bow: 'bow', stern: 'stern', side: 'side', deck: 'deck' });
/** The face a ball entered by: the axis it is deepest against, as a share of the half size. */
export function entryFace(local, h, radius = 0) {
  const share = (i) => Math.abs(local[i]) / Math.max(1e-9, h[i] + radius);
  const sx = share(0), sy = share(1), sz = share(2);
  if (sz >= sx && sz >= sy) return local[2] >= 0 ? FACES.bow : FACES.stern;
  return sy > sx ? FACES.deck : FACES.side;
}
/** The rake's multipliers for a face: `{ hull, men, raked }`. */
export function rakeOf(face, on = true) {
  if (!on || !(face === FACES.bow || face === FACES.stern)) return { hull: 1, men: 1, raked: false };
  const k = face === FACES.bow ? RAKE_BOW : 1;
  return { hull: Math.round((1 + (RAKE_HULL - 1) * k) * 10000) / 10000, men: Math.round((1 + (RAKE_MEN - 1) * k) * 10000) / 10000, raked: true };
}
/** A rake laid on a blow: the hull and the men scaled, the rest as it was. */
export const rakeDamage = (hurt, rake) => ({ ...hurt, hull: Math.round(hurt.hull * rake.hull), crew: Math.round(hurt.crew * rake.men) });
/** Whether a captain tries for her stern: a bold temper, odds his, her way under RAKE_TARGET_WAY. */
export const rakeCourseWanted = (temper, odds, targetWay, on = true) => on && temper === TEMPERS.bold && odds > 1 && Math.abs(targetWay) < RAKE_TARGET_WAY;
