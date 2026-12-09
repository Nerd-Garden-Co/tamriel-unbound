// Tail of Argonia 1.5.3 - the view-distance and fog rows, off the IL (vendor/tail-of-argonia/il/
// Tail_of_Argonia.il.txt): ApplyViewDistance / SetCustomViewDistance set the camera's far clip by where the player stands
// and the streaming world's terrain distance; ApplyFog rebuilds WeatherManager's seven fog settings around the far clip
// and colours a building's or dungeon's background. The shaders (the dithered fade) are read as reference only. Pure:
// the hosts read the rows (world.js's fog table, the land view, the camera) - the tuo-settings lines are WIRE-6's.
import { FOG_SETTINGS } from './weather.js';

export const TAIL_OF_ARGONIA_VENDOR = 'tail-of-argonia';
export const VIEW_DISTANCES = Object.freeze([32, 64, 128, 256, 512, 1024, 2048, 4096]);
export const TERRAIN_DISTANCES = Object.freeze([1, 1, 2, 2, 3, 3, 4, 4]);
export const FOG_DENSITIES = Object.freeze([0.1, 0.05, 0.025, 0.0125, 0.00625, 0.003125, 0.0015625, 0.00078125]);
export const FRAME_RATES = Object.freeze([12, 24, 30, 60, -1]);
export const DFU_FAR_CLIP = 2600;
export const TERRAIN_OVERRIDE_BASE = 4;
export const TERRAIN_OVERRIDE_UNIT = 819.2;
export const FOG_STEP_UNIT = 64;
export const FOG_FALLBACK_DENSITY = 0.001;
export const FOG_MODES = Object.freeze({ 1: 'linear', 2: 'exp', 3: 'exp2' });
/** The seven settings in WeatherManager's order, each with its linear step (sixty-fourths of the far clip) and its density multipliers (the view module on / off). */
export const FOG_ROWS = Object.freeze([
  Object.freeze({ key: 'sunny', step: 2, density: 1, fallback: 1 }), Object.freeze({ key: 'overcast', step: 4, density: 2, fallback: 2 }),
  Object.freeze({ key: 'rainy', step: 8, density: 3, fallback: 3 }), Object.freeze({ key: 'snowy', step: 16, density: 3, fallback: 3 }),
  Object.freeze({ key: 'heavy', step: 32, density: 4, fallback: 4 }), Object.freeze({ key: 'interior', step: 4, density: 1, fallback: 2 }),
  Object.freeze({ key: 'dungeon', step: 8, density: 2, fallback: 4 }),
]);
/** GetDungeonFogColor's switch, in DFRegion.DungeonTypes order (Crypt 0 .. Cemetery 18). */
export const DUNGEON_FOG_COLOUR_KEYS = Object.freeze(['Crypt', 'OrcStronghold', 'HumanStronghold', 'Prison', 'DesecratedTemple', 'Mine', 'NaturalCave', 'Coven', 'VampireHaunt', 'Laboratory', 'HarpyNest', 'RuinedCastle', 'SpiderNest', 'GiantStronghold', 'DragonDen', 'BarbarianStronghold', 'VolcanicCaves', 'ScorpionNest', 'Cemetery']);
/** The shipped LightColors, as modsettings.json carries them (0-255). */
export const LIGHT_COLOURS = Object.freeze({
  Building: Object.freeze([255, 255, 255]), BuildingNight: Object.freeze([1, 1, 255]),
  VolcanicCaves: Object.freeze([255, 0, 0]), DragonDen: Object.freeze([255, 0, 0]), Coven: Object.freeze([255, 0, 0]), DesecratedTemple: Object.freeze([255, 0, 0]), ScorpionNest: Object.freeze([255, 0, 0]),
  SpiderNest: Object.freeze([0, 255, 0]), Laboratory: Object.freeze([0, 255, 0]), Prison: Object.freeze([0, 255, 0]),
  BarbarianStronghold: Object.freeze([255, 128, 0]), GiantStronghold: Object.freeze([255, 128, 0]), HumanStronghold: Object.freeze([255, 128, 0]), OrcStronghold: Object.freeze([255, 128, 0]),
  Cemetery: Object.freeze([0, 0, 255]), Crypt: Object.freeze([0, 0, 255]), VampireHaunt: Object.freeze([0, 0, 255]), RuinedCastle: Object.freeze([0, 0, 255]),
  Mine: Object.freeze([255, 255, 255]), NaturalCave: Object.freeze([255, 255, 255]), HarpyNest: Object.freeze([255, 255, 255]),
});

const idx = (v, d, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : d);
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const bool = (v, d) => (typeof v === 'boolean' ? v : d);
/** The shipped keys the rows read; `Fog.Type` is Unity's FogMode less one. */
export function readToaSettings(read) {
  return Object.freeze({
    view: bool(read('Modules.ViewDistance'), true), fog: bool(read('Modules.Fog'), true), frameRate: idx(read('FrameRate.Target'), 4, 5),
    viewDistance: idx(read('ViewDistance.Maximum'), 1, 8), viewDistanceInterior: idx(read('ViewDistance.InteriorMaximum'), 1, 4), viewDistanceDungeon: idx(read('ViewDistance.DungeonMaximum'), 1, 4),
    terrainDistanceOverride: idx(read('ViewDistance.TerrainDistanceOverride'), 0, 13),
    fogMode: idx(read('Fog.Type'), 0, 3) + 1, fogStartMult: num(read('Fog.LinearStartDistance'), 33) * 0.01, fogEndMult: num(read('Fog.LinearEndDistance'), 67) * 0.01,
    fogDensityModifier: num(read('Fog.ExponentialDensityOffset'), 1.0),
    fogInteriorColored: bool(read('Fog.InteriorFogColor'), true), fogInteriorColorScale: num(read('Fog.InteriorFogColorScale'), 1.0), fogInteriorBrightness: num(read('Fog.InteriorFogBrightness'), 0.1),
    fogDungeonColored: bool(read('Fog.DungeonFogColor'), true), fogDungeonColorScale: num(read('Fog.DungeonFogColorScale'), 1.0), fogDungeonBrightness: num(read('Fog.DungeonFogBrightness'), 0.1),
  });
}

/** The camera's far clip where the player stands ('exterior' | 'building' | 'dungeon'); the view module off keeps DFU's 2600. */
export function farClip(settings, place) {
  if (!settings.view) return DFU_FAR_CLIP;
  if (place === 'dungeon') return VIEW_DISTANCES[settings.viewDistanceDungeon];
  if (place === 'building') return VIEW_DISTANCES[settings.viewDistanceInterior];
  if (settings.terrainDistanceOverride) return (TERRAIN_OVERRIDE_BASE + settings.terrainDistanceOverride) * TERRAIN_OVERRIDE_UNIT;
  return VIEW_DISTANCES[settings.viewDistance];
}
/** The streaming world's TerrainDistance the module asks for, or null with the module off (DFU's own stands). */
export function terrainDistance(settings) {
  if (!settings.view) return null;
  return settings.terrainDistanceOverride ? TERRAIN_OVERRIDE_BASE + settings.terrainDistanceOverride : TERRAIN_DISTANCES[settings.viewDistance];
}
/** Whether the frame rate row asks for a cap (12/24/30/60) or leaves it to the application (-1). */
export const frameRateCap = (settings) => FRAME_RATES[settings.frameRate];

/**
 * ApplyFog(mode) over the far clip the camera wears: the seven rows as world/weather.js's FOG_SETTINGS shape (mode, start,
 * end, density; excludeSky from DFU's own row). Linear rows start and end at the clip's fractions less the row's step
 * of sixty-fourths; exponential rows take the view index's density (the top one under an override; the sunny row's
 * every weather's base) times the offset and the row's multiplier, or 0.001 x offset with the view module off.
 */
export function fogRows(settings, clip) {
  if (!settings.fog) return null;
  const mode = FOG_MODES[settings.fogMode] ?? 'linear';
  const start = clip * settings.fogStartMult, end = clip * settings.fogEndMult, unit = clip / FOG_STEP_UNIT;
  const out = {};
  for (const row of FOG_ROWS) {
    const base = FOG_SETTINGS[row.key] ?? FOG_SETTINGS.sunny;
    let density = 0;
    if (mode !== 'linear') {
      if (settings.view) {
        const vi = row.key === 'interior' ? settings.viewDistanceInterior : row.key === 'dungeon' ? settings.viewDistanceDungeon : settings.terrainDistanceOverride ? VIEW_DISTANCES.length - 1 : settings.viewDistance;
        density = FOG_DENSITIES[vi] * settings.fogDensityModifier * row.density;
      } else density = FOG_FALLBACK_DENSITY * settings.fogDensityModifier * row.fallback;
    }
    out[row.key] = Object.freeze({ mode, density, start: mode === 'linear' ? start - row.step * unit : 0, end: mode === 'linear' ? end - row.step * unit : 0, excludeSky: base.excludeSky });
  }
  return Object.freeze(out);
}

const scaled = (rgb, k) => [rgb[0] / 255 * k, rgb[1] / 255 * k, rgb[2] / 255 * k];
/** GetDungeonFogColor / GetBuildingFogColor: the place's colour, white for a type the table lacks. */
export function placeFogColour(place, colours = LIGHT_COLOURS) {
  if (place.kind === 'dungeon') { const k = DUNGEON_FOG_COLOUR_KEYS[place.dungeonType]; return k && colours[k] ? [...colours[k]] : [255, 255, 255]; }
  if (place.kind === 'building') return [...(place.night ? colours.BuildingNight : colours.Building)];
  return null;
}
/**
 * The background (and fog) colour inside: the place's colour at the brightness when coloured, black otherwise; outside
 * the camera clears to the sky (null). `place`: { kind: 'dungeon'|'building'|'exterior', dungeonType, night }.
 */
export function fogColour(settings, place, colours = LIGHT_COLOURS) {
  if (!settings.fog || place.kind === 'exterior') return null;
  const coloured = place.kind === 'dungeon' ? settings.fogDungeonColored : settings.fogInteriorColored;
  const brightness = place.kind === 'dungeon' ? settings.fogDungeonBrightness : settings.fogInteriorBrightness;
  const rgb = coloured ? scaled(placeFogColour(place, colours), brightness) : [0, 0, 0];
  return Object.freeze({ background: Object.freeze(rgb), fog: Object.freeze([...rgb]) });
}
