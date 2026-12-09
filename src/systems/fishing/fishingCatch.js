// @ts-check
// M2-6: what comes up on the hook [IL_2f15] - the mod's Raw Fish (Climates & Calories' 535) and, by luck, a pearl
// (MiscellaneousIngredients2 77) - and the port's join to Iliac Puddle No More's fish rows: the water's own species,
// drawn as the passive fish law draws one for the climate, comes up beside it (or instead; fishing.puddle.join).
import { tune } from './fishingTunables.js';
import { PASSIVE_FISH_SPECIES, pickSpecies } from '../../world/passiveFish.js';

export const CATCH_FISH_TEMPLATE = 535;
export const PEARL = Object.freeze({ group: 'MiscellaneousIngredients2', templateIndex: 77 });

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * clamp01(t);

/** 1 / lerp(25, 10, (luck - 1) / 99): a pearl at luck 1 one cast in 25, at luck 100 one in 10. */
export function pearlChance(luck) {
  return 1 / lerp(tune('fishing.pearl.denomSlow'), tune('fishing.pearl.denomFast'), (luck - 1) / 99);
}

/**
 * The catch: the fish always, the pearl on Random.value < its chance, the puddle's species when that mod is on and
 * the join says so (one Random.value more, the species law's own draw).
 * @param {{luck: number, puddleOn?: boolean, climateIndex?: number, depthFraction?: number}} ctx
 * @param {() => number} rolls
 */
export function catchResult(ctx, rolls) {
  const pearl = rolls() < pearlChance(ctx.luck);
  const join = tune('fishing.puddle.join');
  let species = null;
  if (ctx.puddleOn && join !== 'off') {
    const s = pickSpecies(PASSIVE_FISH_SPECIES, ctx.climateIndex ?? 223, ctx.depthFraction ?? 0, rolls);
    species = s ? s.templateIndex : null;
  }
  const items = [];
  if (!(species != null && join === 'replace')) items.push(CATCH_FISH_TEMPLATE);
  if (species != null) items.push(species);
  if (pearl) items.push(PEARL.templateIndex);
  return { items, pearl, species };
}
