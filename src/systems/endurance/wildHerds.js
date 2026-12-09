// @ts-check
// ER-4 (design "Wild horses and taming" - "Herds and biomes"): a herd is one band stallion, 4-12 mares and their
// foals led by a lead mare; young stallions form bachelor bands. Herd genetics are seeded by biome; wild horses roll
// Potential with a wider spread than bred horses, carry more quirks and low Wit, and every one carries the wild
// marker and one hidden fear. Every draw comes off ER-0's seeded stream so both trees roll the same herd.
import { tune } from './wildTunables.js';
import { stream } from './seedStream.js';
import { STATS, newHorse } from './horseStats.js';
import { CORES } from './temperament.js';
import { QUIRKS, addQuirk } from './quirks.js';

/** The lineage marker every wild horse carries (design "Genetics": hybrid vigour into an inbred line). */
export const WILD_MARKER = 'wild';
export const SEASONS = Object.freeze(['winter', 'spring', 'summer', 'autumn']);
/** The hidden fears a wild horse may carry, one each (design "The quirk"); `shadow` is the Bucephalus quirk. */
export const FEARS = Object.freeze(['shadow', 'cloth', 'water', 'dogs', 'left-side']);
export const HERD_KINDS = Object.freeze(['band', 'bachelor']);

/** What a biome seeds (design's table): the stats lifted, the tolerance, the frame, the signature quirks. */
export const BIOME_PROFILE = Object.freeze({
  steppe: Object.freeze({ bias: Object.freeze(['stamina', 'hardiness']), tolerance: 'cold', frame: null, quirks: Object.freeze([]) }),
  desert: Object.freeze({ bias: Object.freeze(['recovery']), tolerance: 'heat', frame: 'light', quirks: Object.freeze([]) }),
  mountain: Object.freeze({ bias: Object.freeze(['handling', 'soundness', 'courage']), tolerance: 'altitude', frame: null, quirks: Object.freeze([]) }),
  forest: Object.freeze({ bias: Object.freeze([]), tolerance: null, frame: null, quirks: Object.freeze(['sure-footed', 'drinks-anywhere']) }),
  marsh: Object.freeze({ bias: Object.freeze([]), tolerance: null, frame: null, quirks: Object.freeze(['sure-footed', 'drinks-anywhere']) }),
  river: Object.freeze({ bias: Object.freeze(['power']), tolerance: null, frame: 'heavy', quirks: Object.freeze([]) }),
  other: Object.freeze({ bias: Object.freeze([]), tolerance: null, frame: null, quirks: Object.freeze([]) }),
});
export const WILD_BIOMES = Object.freeze(Object.keys(BIOME_PROFILE));
const profileOf = (biome) => BIOME_PROFILE[biome] ?? BIOME_PROFILE.other;

/** The port's climate family names to the design's biomes; a pixel beside a river reads `river` over a plain or wood. @param {{ climate?: string, nearRiver?: boolean }} [o] */
export function biomeOf(o = {}) {
  const c = String(o.climate ?? '');
  const nearRiver = !!o.nearRiver;
  const base = c === 'Desert' || c === 'Desert2' ? 'desert'
    : c === 'Mountain' || c === 'MountainWoods' ? 'mountain'
      : c === 'Rainforest' || c === 'Woodlands' || c === 'HauntedWoodlands' ? 'forest'
        : c === 'Swamp' ? 'marsh'
          : c === 'Subtropical' ? 'steppe' : 'other';
  return nearRiver && (base === 'steppe' || base === 'forest' || base === 'other') ? 'river' : base;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const between = (draw, lo, hi) => lo + draw() * (hi - lo);
const countBetween = (draw, lo, hi) => Math.floor(lo + draw() * (hi - lo + 1));

/** A wild temperament: the cores by their weights. @param {() => number} draw */
export function wildCore(draw) {
  const w = CORES.map((c) => Math.max(0, tune(`endurance.herd.CORE_W.${c}`)));
  const total = w.reduce((a, b) => a + b, 0);
  if (!(total > 0)) return CORES[0];
  let r = draw() * total;
  for (let i = 0; i < CORES.length; i++) { r -= w[i]; if (r < 0) return CORES[i]; }
  return CORES[CORES.length - 1];
}

/** The wild Potential draw: triangular round POTENTIAL_MEAN with POTENTIAL_SPREAD (a legend passes its own), the biome's stats lifted BIAS_POINTS, Wit capped. @param {() => number} draw @param {{ mean?: number, spread?: number }} [o] */
export function rollWildPotential(biome, draw, o = {}) {
  const mean = o.mean ?? tune('endurance.herd.POTENTIAL_MEAN'), spread = o.spread ?? tune('endurance.herd.POTENTIAL_SPREAD');
  const p = profileOf(biome);
  const out = {};
  for (const k of STATS) out[k] = clamp(mean + (draw() + draw() - 1) * spread, 0, 100);
  for (const k of p.bias) out[k] = clamp(out[k] + tune('endurance.herd.BIAS_POINTS'), 0, 100);
  out.wit = Math.min(out.wit, tune('endurance.herd.WIT_MAX'));
  return out;
}

/** The wild quirks: QUIRK_MIN..QUIRK_MAX, the fear's own first (a `shadow` fear is Shadow-shy), the biome's signature ones at BIOME_QUIRK_CHANCE, the rest random; Soured never. @param {() => number} draw */
export function rollWildQuirks(biome, draw, fear = null) {
  const want = countBetween(draw, tune('endurance.herd.QUIRK_MIN'), tune('endurance.herd.QUIRK_MAX'));
  let quirks = fear === 'shadow' ? ['shadow-shy'] : /** @type {string[]} */ ([]);
  for (const q of profileOf(biome).quirks) if (draw() < tune('endurance.herd.BIOME_QUIRK_CHANCE')) quirks = addQuirk(quirks, q);
  const pool = QUIRKS.filter((q) => q !== 'soured');
  for (let tries = 0; quirks.length < want && tries < 12; tries++) quirks = addQuirk(quirks, pool[Math.min(pool.length - 1, Math.floor(draw() * pool.length))]);
  return quirks;
}

/**
 * One wild horse, whole: ER-0's record (the wild marker on it, the biome's frame and adaptation), its core and streak,
 * the hidden fear and quirks - a `shadow` fear is the Shadow-shy quirk too. Draw order fixed: potential, core, streak,
 * fear, quirks. @param {{ id: string, biome: string, sex: string, ageYears: number, mean?: number, spread?: number, markers?: readonly string[] }} f
 */
export function rollWildHorse(f) {
  const draw = stream(f.id, 'wild');
  const potential = rollWildPotential(f.biome, draw, { mean: f.mean, spread: f.spread });
  const core = wildCore(draw);
  const streakDraw = wildCore(draw);
  const streak = draw() < tune('endurance.herd.STREAK_CHANCE') && streakDraw !== core ? streakDraw : null;
  const fear = FEARS[Math.min(FEARS.length - 1, Math.floor(draw() * FEARS.length))];
  const quirks = rollWildQuirks(f.biome, draw, fear);
  const p = profileOf(f.biome);
  const horse = newHorse({ id: f.id, potential, frame: p.frame ?? 'medium', sex: f.sex, biome: f.biome, ageYears: f.ageYears, markers: [WILD_MARKER, ...(f.markers ?? [])] });
  return Object.freeze({ horse, core, streak, quirks: Object.freeze(quirks), fear, wild: true });
}

/** A herd off its key: a band (stallion, mares with foals at foot, the lead mare the oldest) or a bachelor band. */
export function rollHerd(biome, seedKey) {
  const draw = stream(seedKey, 'herd');
  const bachelor = draw() < tune('endurance.herd.BACHELOR_SHARE');
  if (bachelor) {
    const n = countBetween(draw, tune('endurance.herd.BACHELOR_MIN'), tune('endurance.herd.BACHELOR_MAX'));
    const ages = Array.from({ length: n }, () => between(draw, tune('endurance.herd.BACHELOR_AGE_MIN'), tune('endurance.herd.BACHELOR_AGE_MAX')));
    const members = ages.map((a, i) => rollWildHorse({ id: `${seedKey}:b${i}`, biome, sex: 'stallion', ageYears: a }));
    return Object.freeze({ id: seedKey, biome, kind: 'bachelor', stallion: null, leadMare: null, mares: Object.freeze([]), foals: Object.freeze([]), bachelors: Object.freeze(members), size: members.length });
  }
  const stallionAge = between(draw, tune('endurance.herd.STALLION_AGE_MIN'), tune('endurance.herd.STALLION_AGE_MAX'));
  const n = countBetween(draw, tune('endurance.herd.MARES_MIN'), tune('endurance.herd.MARES_MAX'));
  const mareAges = Array.from({ length: n }, () => between(draw, tune('endurance.herd.MARE_AGE_MIN'), tune('endurance.herd.MARE_AGE_MAX')));
  const foalRows = mareAges.map((_, i) => (draw() < tune('endurance.herd.FOAL_CHANCE') ? { dam: i, age: draw() * tune('endurance.herd.FOAL_AGE_MAX'), sex: draw() < 0.5 ? 'stallion' : 'mare' } : null));
  const stallion = rollWildHorse({ id: `${seedKey}:s`, biome, sex: 'stallion', ageYears: stallionAge });
  const mares = mareAges.map((a, i) => rollWildHorse({ id: `${seedKey}:m${i}`, biome, sex: 'mare', ageYears: a }));
  const foals = foalRows.flatMap((r, i) => (r ? [Object.freeze({ ...rollWildHorse({ id: `${seedKey}:f${i}`, biome, sex: r.sex, ageYears: r.age }), dam: `${seedKey}:m${r.dam}` })] : []));
  let lead = 0;
  for (let i = 1; i < mares.length; i++) if (mares[i].horse.ageYears > mares[lead].horse.ageYears) lead = i;
  return Object.freeze({ id: seedKey, biome, kind: 'band', stallion, leadMare: mares[lead]?.horse.id ?? null, mares: Object.freeze(mares), foals: Object.freeze(foals), bachelors: Object.freeze([]), size: 1 + mares.length + foals.length });
}

/** Every horse of a herd, the lead first. */
export const herdMembers = (h) => (h.kind === 'bachelor' ? [...h.bachelors] : [h.stallion, ...h.mares, ...h.foals]).filter(Boolean);

/** How many herds an area holds: DENSITY per 100 square km, the fraction a seeded coin. */
export function herdsInArea(biome, areaKm2, seedKey) {
  const expected = Math.max(0, areaKm2) * tune(`endurance.herd.DENSITY.${WILD_BIOMES.includes(biome) ? biome : 'other'}`) / 100;
  const whole = Math.floor(expected);
  return whole + (stream(seedKey, 'herds')() < expected - whole ? 1 : 0);
}

/** Where a herd first stands relative to the rider: SPAWN_MIN_M..SPAWN_MAX_M out, any heading, as x/z metres. */
export function herdSpawnOffset(seedKey) {
  const draw = stream(seedKey, 'stand');
  const d = between(draw, tune('endurance.herd.SPAWN_MIN_M'), tune('endurance.herd.SPAWN_MAX_M'));
  const a = draw() * Math.PI * 2;
  return { dx: Math.sin(a) * d, dz: Math.cos(a) * d, distanceM: d };
}
