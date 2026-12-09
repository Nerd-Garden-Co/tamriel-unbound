// @ts-check
// ER-4 (design "Legendary wild horses"): named, server-wide spawns, one per biome at a time, each carrying a legendary
// trait and a unique lineage marker; sightings are announced, taming one is a public event, its foals start a founder
// line, and it ages and dies like any horse. The spawn roll is the server's (the law is seeded so the server's draw
// replays here); the client only reads the record.
import { tune } from './wildTunables.js';
import { stream } from './seedStream.js';
import { rollWildHorse, WILD_BIOMES } from './wildHerds.js';

/** The trait each biome's legend carries and the name its line takes (data, not tunables). */
export const LEGEND_OF_BIOME = Object.freeze({
  steppe: Object.freeze({ trait: 'tireless', name: 'Windrunner' }),
  desert: Object.freeze({ trait: 'sun-coat', name: 'Sunstrider' }),
  mountain: Object.freeze({ trait: 'frost-step', name: 'Stonehoof' }),
  forest: Object.freeze({ trait: 'ghost', name: 'Greenshade' }),
  marsh: Object.freeze({ trait: 'leaper', name: 'Mirewalker' }),
  river: Object.freeze({ trait: 'bearer', name: 'Ironhide' }),
  other: Object.freeze({ trait: 'lion-heart', name: 'Wanderer' }),
});
const ROMAN = Object.freeze(['', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']);
const biomeKey = (b) => (WILD_BIOMES.includes(b) ? b : 'other');

/** The legend's name by generation: the first bare, the rest numbered. */
export function legendName(biome, generation) {
  const base = LEGEND_OF_BIOME[biomeKey(biome)].name;
  const g = Math.max(0, Math.floor(generation ?? 0));
  const n = g < ROMAN.length ? ROMAN[g] : String(g + 1);
  return n ? `${base} ${n}` : base;
}

/** The legend's unique lineage marker. */
export const legendMarker = (biome, generation) => `legend-${biomeKey(biome)}-${Math.max(0, Math.floor(generation ?? 0))}`;

/**
 * The spawn record: a wild roll at the legend's own centre and spread (wildlegend.POTENTIAL_MEAN / SPREAD), aged
 * AGE_MIN..AGE_MAX, a stallion or a mare by a coin, the trait on it by the row (not through grantLegendary's spec
 * gate: a legend is a server row, never a breeding) and both markers. @param {{ biome: string, generation: number, seedKey: string }} f
 */
export function legendaryWildSpawn(f) {
  const biome = biomeKey(f.biome);
  const draw = stream(f.seedKey, 'legend');
  const age = tune('endurance.wildlegend.AGE_MIN') + draw() * (tune('endurance.wildlegend.AGE_MAX') - tune('endurance.wildlegend.AGE_MIN'));
  const sex = draw() < 0.5 ? 'stallion' : 'mare';
  const id = `legend:${biome}:${Math.max(0, Math.floor(f.generation ?? 0))}`;
  const marker = legendMarker(biome, f.generation);
  const rolled = rollWildHorse({ id, biome, sex, ageYears: age, mean: tune('endurance.wildlegend.POTENTIAL_MEAN'), spread: tune('endurance.wildlegend.POTENTIAL_SPREAD'), markers: [marker] });
  return Object.freeze({
    ...rolled,
    id, biome, name: legendName(biome, f.generation), legendary: true,
    trait: LEGEND_OF_BIOME[biome].trait, traits: Object.freeze([LEGEND_OF_BIOME[biome].trait]),
    marker,
  });
}

/** When the next legend of a biome rises after one is tamed or dies: RESPAWN_DAYS_MIN..MAX later, seeded. */
export function respawnDay(biome, generation, seedKey, fromDay) {
  const draw = stream(seedKey, 'legend-respawn', biomeKey(biome), String(generation ?? 0));
  return fromDay + tune('endurance.wildlegend.RESPAWN_DAYS_MIN') + draw() * (tune('endurance.wildlegend.RESPAWN_DAYS_MAX') - tune('endurance.wildlegend.RESPAWN_DAYS_MIN'));
}

/** May another legend rise in this biome? PER_BIOME at a time among the living. @param {readonly { biome: string, alive: boolean }[]} living */
export const legendSlotOpen = (living, biome) => living.filter((l) => l.alive && biomeKey(l.biome) === biomeKey(biome)).length < tune('endurance.wildlegend.PER_BIOME');

/** A sighting names the place to SIGHTING_RADIUS_KM: the cell, never the exact feet. */
export function sightingWord(legend, x, z) {
  const cell = tune('endurance.wildlegend.SIGHTING_RADIUS_KM') * 1000;
  const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
  return { name: legend.name, biome: legend.biome, cellX: cx, cellZ: cz, text: `${legend.name} was sighted in the ${legend.biome} country` };
}

/** A legend is tamed only after SESSIONS_MIN join-up sessions with its fear solved. */
export const legendTamed = (sessions, fearSolved) => sessions >= tune('endurance.wildlegend.SESSIONS_MIN') && !!fearSolved;

/** The founder line a tamed legend's foals trace to: the line's name, the marker they test for, who founded it. */
export const founderLine = (legend, tamerId) => Object.freeze({ line: `${legend.name}'s line`, marker: legend.marker, founder: legend.id, by: tamerId ?? null });
