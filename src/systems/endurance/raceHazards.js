// @ts-check
// ER-5 (design "Hazards"): the dangers a course carries - PvE bandits by tier (ENDURANCE-PLAN default 3: scaled per
// tier, worse at night and alone; player bandits are the PvP hold's), predators, night, rivers in spate, snow and
// heat and fever by biome, water points on desert legs, the kit and water a tier lets a rider carry.
import { tune } from './raceTunables.js';
import { stream } from './seedStream.js';
import { nightEffects } from './quirks.js';

/** Night by the Nirn hour (the dark wraps midnight). */
export const isNight = (hour) => { const h = ((hour % 24) + 24) % 24; const from = tune('endurance.hazard.NIGHT_FROM_H'), to = tune('endurance.hazard.NIGHT_TO_H'); return from > to ? h >= from || h < to : h >= from && h < to; };

/** The bandits a leg rolls: the tier's rate, x night, x alone, a seeded count and the tier's level. @param {string} tier @param {{ night?: boolean, alone?: boolean, party?: number }} r @param {string} seedKey */
export function banditsFor(tier, r, seedKey) {
  const rate = tune(`endurance.hazard.BANDITS_PER_LEG.${tier}`);
  if (!(rate > 0)) return { count: 0, level: 0, rate: 0 };
  let p = rate;
  if (r.night) p *= tune('endurance.hazard.BANDIT_NIGHT_MULT');
  if (r.alone || (r.party ?? 1) <= 1) p *= tune('endurance.hazard.BANDIT_ALONE_MULT');
  const s = stream('bandits', seedKey, tier);
  let count = 0;
  for (let i = 0; i < tune('endurance.hazard.BANDIT_PARTY_MAX'); i++) if (s() < p / tune('endurance.hazard.BANDIT_PARTY_MAX')) count++;
  return { count, level: count ? tune(`endurance.hazard.BANDIT_LEVEL.${tier}`) : 0, rate: p };
}

/** A predator met on a kilometre. */
export const predatorRoll = (seedKey, km) => stream('predator', seedKey, String(km))() < tune('endurance.hazard.PREDATOR_PER_KM');

/** The dark's cost over a night kilometre: everyone slows but Night eyes (ER-1's law); NIGHT_EYES_KM is what the design says the quirk is worth over a Hundred's night. @param {readonly string[]} quirks */
export function nightLeg(quirks, night) {
  const n = nightEffects(quirks, night);
  return { speedMult: n.speedMult, spookPerKm: n.spookPerKm, nightEyesWorthKm: night && quirks.includes('night-eyes') ? tune('endurance.hazard.NIGHT_EYES_KM') : 0 };
}

/** The biome's own banes by season. @param {{ biome?: string, season?: string, spate?: boolean }} r */
export function weatherBanes(r = {}) {
  const snow = r.biome === 'mountain' || (r.biome === 'forest' && r.season === 'winter');
  return {
    costBane: snow && r.season === 'winter' ? tune('endurance.hazard.SNOW_BANE') : 0,
    feverPerKm: r.biome === 'marsh' ? tune('endurance.hazard.SWAMP_FEVER_PER_KM') : 0,
    fordTierUp: r.spate ? tune('endurance.hazard.SPATE_TIER_UP') : 0,
    heatBiome: r.biome === 'desert',
  };
}

/** Water points along a course: the points flagged, plus the interval the tier's ground demands on a dry stretch. @param {{ points: {x:number,y:number,water?:boolean}[], desert?: boolean }} c @param {number[]} pointKms the km of each point along the course */
export function waterPointsOf(c, pointKms) {
  const flagged = c.points.map((p, i) => (p.water ? pointKms[i] : -1)).filter((k) => k >= 0);
  const every = tune(`endurance.hazard.WATER_EVERY_KM.${c.desert ? 'desert' : 'other'}`);
  const total = pointKms[pointKms.length - 1] ?? 0;
  const out = [...flagged];
  for (let at = every; at < total; at += every) if (!out.some((k) => Math.abs(k - at) < every / 2)) out.push(at);
  return out.sort((a, b) => a - b);
}

/** The kit a tier allows on the saddle, and the water. */
export const kitCap = (tier) => ({ kitKg: tune(`endurance.hazard.KIT_KG.${tier}`), waterL: tune(`endurance.hazard.CARRY_WATER_L.${tier}`), drinksCarried: Math.floor(tune(`endurance.hazard.CARRY_WATER_L.${tier}`) / tune('endurance.hazard.WATER_L_PER_DRINK')) });
