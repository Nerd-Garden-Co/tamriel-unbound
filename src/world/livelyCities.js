// @ts-check
// LIVELY CITIES 1.3.4 (Cliffworms, Nexus 239) - its whole law, read off
// the shipped assembly's IL (vendor/lively-cities/il/Lively_Cities.il.txt; the DLL is read, never run).
//
// The mod is a world-data pack with ONE behaviour: the street people it stands carry a schedule in the flat
// record's own `flags` byte, and the mod turns each of them on or off as the clock and the weather move
// (`UpdateExteriorNPCs`, hooked to OnEnterLocationRect, OnWeatherChange, OnDawn and OnDusk - IL_0290). The port
// has no GameObjects to switch, so the law answers SHOWN or HIDDEN for a flat and the exterior host drops the
// hidden ones from its batch, which is the same picture a frame later and no cheaper way round.
//
// Its other half is two lines of registration: 1200 and 10015 join RDBLayout.NPCFlatArchives (IL_02de-IL_0308),
// which is what makes its own people clickable at all.
const HIDE_BY_DAY = 1;
const HIDE_BY_NIGHT = 2;
const HIDE_IN_WEATHER = 4;
export const LIVELY_CITIES_VENDOR = 'lively-cities';
/** The archives InitMod adds to the NPC flat list, in the IL's order (10015 only when it is not already there). */
export const LIVELY_CITIES_NPC_ARCHIVES = Object.freeze([1200, 10015]);
export const LIVELY_CITIES_FLAGS = Object.freeze({ hideByDay: HIDE_BY_DAY, hideByNight: HIDE_BY_NIGHT, hideInWeather: HIDE_IN_WEATHER });

/**
 * Whether one of the mod's street people is standing right now.
 *
 * The IL in order: a flat with `factionID` 0 is not one of its people and is never touched; `hideWeather` is
 * `(flags & 4) != 0 && raining`; a `hide by day` person is OFF by day and by night stands unless the weather
 * hides them; a `hide by night` person is the mirror of that; anyone else stands unless the weather hides them.
 * The day/night word is the game clock's own `IsDay`, and the weather word is "it is raining" - the mod asks
 * `WeatherManager.IsRaining`, which a thunderstorm answers as well as rain.
 *
 * @param {{factionID?:number, flags?:number}} flat - a collected RMB flat (world/rmbFlats.js carries both fields)
 * @param {{day:boolean, raining:boolean}} clock
 */
export function livelyCityPersonShown(flat, { day, raining }) {
  const faction = flat?.factionID ?? 0;
  if (!faction) return true;   // not one of the mod's people: the mod leaves it alone
  const flags = flat?.flags ?? 0;
  const hiddenByWeather = (flags & HIDE_IN_WEATHER) !== 0 && !!raining;
  if ((flags & HIDE_BY_DAY) !== 0) return day ? false : !hiddenByWeather;
  if ((flags & HIDE_BY_NIGHT) !== 0) return day ? !hiddenByWeather : false;
  return !hiddenByWeather;
}

/**
 * The mod's pass over a location's flats: the ones that stand. `inTown` is `PlayerGPS.IsPlayerInTown(false, true)`
 * as the IL calls it (IL_0366-IL_036d) - outside a town the mod does nothing at all and every flat stands.
 */
export function livelyCityFlats(flats, { day, raining, inTown = true } = { day: true, raining: false }) {
  if (!inTown) return flats ?? [];
  return (flats ?? []).filter((f) => livelyCityPersonShown(f, { day, raining }));
}
