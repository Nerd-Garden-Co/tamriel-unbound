// MB-L3c: the decoy catalogue off the IL [IllusoryDecoyCatalog::.cctor, ::GetDecoyType, ::GetDecoyTypes, ::GetFlyingDecoyType,
// ::GetBestishSkill, ::GetBestSkills, ::NeedsFlyingDecoy, ::GetAltitude]: which creature the illusion wears, by the caster's
// best language (or courtly / street) skill, a flyer over a drop, a sea thing under water. The altitude rays are the host's.
import { PENWICK_TUNABLES } from './penwickTunables.js';

const T = PENWICK_TUNABLES;

export const MOBILE_NONE = 65535;
/** DFU's Skills the catalogue reads. */
export const SKILL = Object.freeze({ etiquette: 1, streetwise: 2, orcish: 4, harpy: 5, giantish: 6, dragonish: 7, nymph: 8, daedric: 9, spriggan: 10, centaurian: 11, impish: 12 });
/** [::.cctor] DecoyTypes in the dictionary's order: skill -> the creatures it can wear. */
export const DECOY_TYPES = Object.freeze([
  Object.freeze({ skill: SKILL.centaurian, types: Object.freeze([8]) }),
  Object.freeze({ skill: SKILL.daedric, types: Object.freeze([27, 26, 31, 29, 25]) }),
  Object.freeze({ skill: SKILL.dragonish, types: Object.freeze([34]) }),
  Object.freeze({ skill: SKILL.etiquette, types: Object.freeze([134, 141, 130, 145, 128, 129, 131]) }),
  Object.freeze({ skill: SKILL.giantish, types: Object.freeze([16, 22]) }),
  Object.freeze({ skill: SKILL.harpy, types: Object.freeze([13]) }),
  Object.freeze({ skill: SKILL.impish, types: Object.freeze([1]) }),
  Object.freeze({ skill: SKILL.nymph, types: Object.freeze([10]) }),
  Object.freeze({ skill: SKILL.orcish, types: Object.freeze([7, 12, 21, 24]) }),
  Object.freeze({ skill: SKILL.spriggan, types: Object.freeze([2]) }),
  Object.freeze({ skill: SKILL.streetwise, types: Object.freeze([138, 139, 136, 135]) }),
]);
/** [::.cctor] Flyers: the skills of the three flyers. */
export const FLYERS = Object.freeze([SKILL.dragonish, SKILL.impish, SKILL.harpy]);
export const FLYER_TYPES = Object.freeze({ [SKILL.harpy]: 13, [SKILL.dragonish]: 34 });
export const FLYER_DEFAULT = 1;
export const SEA_TYPES = Object.freeze({ dreugh: 41, lamia: 42 });

/** [::GetBestSkills]: the candidates with a live value within 6 of the best, in the best-first stable order. skills: skill -> value. */
export function bestSkills(skills, candidates) {
  if (candidates.length === 0) return [];
  const ordered = candidates.map((s, i) => ({ s, i, v: skills[s] ?? 0 })).sort((a, b) => b.v - a.v || a.i - b.i);
  const highest = ordered[0].v;
  return ordered.filter((e) => e.v >= highest - T['penwick.decoy.bestSkillBand']).map((e) => e.s);
}

/** [::GetBestishSkill]: one of the best at random; -1 for no candidate. */
export function bestishSkill(skills, candidates, roll) {
  if (candidates.length === 0) return -1;
  const best = bestSkills(skills, candidates);
  return best[Math.trunc(roll * best.length)];
}

/** [::GetDecoyTypes]: the creatures of the bestish skill. */
export function decoyTypes(skills, roll) {
  const skill = bestishSkill(skills, DECOY_TYPES.map((e) => e.skill), roll);
  const row = DECOY_TYPES.find((e) => e.skill === skill);
  return row ? row.types : [];
}

/** [::GetFlyingDecoyType]: a harpy, a dragonling, else an imp. */
export function flyingDecoyType(skills, roll) {
  const skill = bestishSkill(skills, FLYERS, roll);
  return FLYER_TYPES[skill] ?? FLYER_DEFAULT;
}

/** [::GetAltitude]: the ray's hit distance, or the probe when it finds nothing. hitDistance: number | null. */
export const altitude = (hitDistance) => (hitDistance === null ? T['penwick.decoy.altitudeProbe'] : hitDistance);

/** [::NeedsFlyingDecoy]: the points along the path the altitudes are read at (from the spot lifted one, by 2.5). */
export function flyingPathSamples(loc, dest) {
  const from = [loc[0], loc[1] + 1, loc[2]];
  const d = [dest[0] - from[0], dest[1] - from[1], dest[2] - from[2]];
  const len = Math.fround(Math.hypot(d[0], d[1], d[2]));
  const dir = len > 1e-5 ? d.map((x) => x / Math.hypot(d[0], d[1], d[2])) : [0, 0, 0];
  const out = [];
  for (let t = 0; t <= len; t = Math.fround(t + T['penwick.decoy.flyingPathStep'])) out.push([from[0] + dir[0] * t, from[1] + dir[1] * t, from[2] + dir[2] * t]);
  return { distance: len, points: out };
}

/** [::NeedsFlyingDecoy]: never under water; a spot over 2.3, a destination over 3.3, or a path step over 4 wants a flyer. */
export function needsFlyingDecoy({ submerged, locAltitude, destAltitude, pathAltitudes }) {
  if (submerged) return false;
  if (locAltitude > T['penwick.decoy.flyingAltitudeFrom']) return true;
  if (destAltitude > T['penwick.decoy.flyingAltitudeTo']) return true;
  return pathAltitudes.some((a) => a > T['penwick.decoy.flyingAltitudePath']);
}

/**
 * [::GetDecoyType]: a flyer when the drop asks; else one of the bestish skill's creatures (None for a caster with no
 * skill), a sea thing for the submerged player - the dreugh unless Nymph is the better tongue, then the lamia.
 * rolls: the flyer's skill pick, else the skill pick then the creature pick.
 */
export function decoyType({ needsFlying, skills, casterIsPlayer, submerged }, rolls) {
  if (needsFlying) return flyingDecoyType(skills, rolls());
  const types = decoyTypes(skills, rolls());
  if (types.length === 0) return MOBILE_NONE;
  let type = types[Math.trunc(rolls() * types.length)];
  if (casterIsPlayer && submerged) type = (skills[SKILL.nymph] ?? 0) >= (skills[SKILL.impish] ?? 0) ? SEA_TYPES.lamia : SEA_TYPES.dreugh;
  return type;
}
