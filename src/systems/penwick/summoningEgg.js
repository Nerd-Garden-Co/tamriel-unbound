// MB-L3c: the summoning egg off the IL [SummoningEgg::.ctor, ::CreatePlaceholder, ::CreateOuterEgg, ::CreateInnerEgg,
// <Hatch>d__9]: the two shells and the glow around a creature not yet shown, the placeholder capsule, the hatch's growth
// from a sliver to the creature's mid height with the glow pulsing and the shell spinning, then the creature let out and
// made a minion. The spheres, the materials, the light and the sound are the host's.
import { PENWICK_TUNABLES } from './penwickTunables.js';

const T = PENWICK_TUNABLES;

/** Unity's PrimitiveType.Sphere. */
export const SPHERE = 2;
export const OUTER_MATERIAL = Object.freeze({ renderType: 'Transparent', srcBlend: 5, dstBlend: 10, zWrite: 0, keyword: '_ALPHABLEND_ON', renderQueue: 3000, shadows: false });
export const INNER_MATERIAL = Object.freeze({ color: [0, 0, 0], emission: true, globalIllumination: 1 });
export const GLOW_NAME = 'Egg Glow';

/** [::.ctor]: the shells' make-up around the creature. */
export function eggShells(eggColor) {
  return { outer: { primitive: SPHERE, material: OUTER_MATERIAL }, inner: { primitive: SPHERE, scale: T['penwick.egg.innerScale'], material: INNER_MATERIAL, emissionColor: eggColor }, light: { name: GLOW_NAME, range: T['penwick.egg.lightRange'], intensity: T['penwick.egg.lightIntensity'] }, audio: { spatialize: true, spatialBlend: 1 } };
}

/** [::CreatePlaceholder]: a capsule the creature's size holds its place while the egg grows. size: [width, height]. */
export const placeholder = (size) => ({ height: size[1], radius: Math.fround(size[0] / 2), wait: T['penwick.egg.placeholderWait'] });

/** [<Hatch>d__9]: the hatch's numbers from the creature's size. */
export function hatchPlan(size) {
  const midHeight = Math.fround(size[1] * T['penwick.egg.midHeightScale']);
  const xzScale = Math.fround(size[0] - T['penwick.egg.xzShrink']);
  const scaleAdjustment = Math.fround(midHeight * T['penwick.egg.growFraction']);
  return { midHeight, xzScale, yScaleStart: T['penwick.egg.yScaleStart'], scaleAdjustment, dropBelow: midHeight, spin: T['penwick.egg.spin'], stepWait: T['penwick.egg.stepWait'] };
}

/** The hatch's steps: the shell's y scale and the lift each step until the mid height. */
export function hatchSteps(size) {
  const p = hatchPlan(size);
  const out = [];
  let y = Math.fround(p.yScaleStart);
  while (y < p.midHeight) {
    y = Math.fround(y + p.scaleAdjustment);
    out.push({ yScale: y, lift: p.scaleAdjustment });
  }
  return out;
}

/** The glow a step: the egg's colour x |cos(time x 8)|, on the inner shell's emission and the light. */
export function glow(eggColor, time) {
  const k = Math.fround(Math.abs(Math.cos(Math.fround(time * T['penwick.egg.glowRate']))));
  return eggColor.map((c) => Math.fround(c * k));
}

/** The hatch's end: the egg gone, the creature shown, the spawn raised, a minion added (a follower if the cap allows). */
export const hatched = () => ({ destroyEgg: true, showCreature: true, raiseSpawn: true, addMinion: true });
