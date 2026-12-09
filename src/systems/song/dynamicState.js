// the music director's context (scenes/shared.js createMusicDirector's merged base + overlay)
// read as Dynamic Music's condition state - the words numidium3rd's mod reads off PlayerGPS/PlayerEnterExit/
// WeatherManager, so DIAAMM's rules hold here exactly where they hold there.
import { WEATHER_TYPES } from '../../world/weather.js';
import { LOCATION_TYPES } from '../../formats/mapsFile.js';

/** WeatherManager's WeatherType for the port's word; the port's own eighth word (sandstorm) reads as its cloudy day. */
export function weatherTypeOf(word) {
  if (word === 'sandstorm') return 1;
  const i = WEATHER_TYPES.indexOf(word);
  return i >= 0 && i < 7 ? i : null;
}

/**
 * The state: every yes/no condition as a boolean, every list condition present only where the scene has a value
 * for it (a rule asking for one the scene lacks fails, as conditionHolds reads an absent key).
 */
export function dynamicState(ctx = {}) {
  const inDungeon = ctx.insideDungeon === true;
  const inBuilding = ctx.inside === true && !inDungeon;
  const s = {
    StartMenu: ctx.startMenu === true,
    Interior: inBuilding,
    BuildingIsOpen: inBuilding && ctx.buildingOpen === true,
    Night: ctx.night === true,
    Dungeon: inDungeon,
    DungeonCastle: inDungeon && ctx.insideDungeonCastle === true,
    Submerged: ctx.submerged === true,
    Combat: ctx.combat === true,
  };
  const int = (v) => (Number.isInteger(v) ? v : null);
  if (inBuilding && int(ctx.buildingType) !== null && ctx.buildingType >= 0) s.BuildingType = ctx.buildingType;
  if (inBuilding && int(ctx.factionId) !== null) s.FactionId = ctx.factionId;
  if (inDungeon && int(ctx.dungeonType) !== null && ctx.dungeonType !== 255) s.DungeonType = ctx.dungeonType;
  if (int(ctx.climate) !== null) s.ClimateIndex = ctx.climate;
  if (int(ctx.locationType) !== null && ctx.locationType !== LOCATION_TYPES.None) s.LocationType = ctx.locationType;
  const w = weatherTypeOf(ctx.weather);
  if (w !== null) s.WeatherType = w;
  if (int(ctx.regionIndex) !== null && ctx.regionIndex >= 0) s.RegionIndex = ctx.regionIndex;
  return s;
}
