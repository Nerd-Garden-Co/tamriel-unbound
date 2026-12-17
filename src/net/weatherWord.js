// @ts-check
// WEATHER-COORD: the server's sky word (backend internal/weather wire.go), read for one place. The welcome's `wx` and
// the `{"t":"wx"}` frame carry the same object: d the event day, s the calendar's season now, z the six classic
// climate zones' [now, next, nextAt] (WEATHER_TYPES enums, nextAt an event-clock minute) in slot order, o the live
// region overrides (r the MAPS.BSA region index, w a weather, s a season, u an until-ms on the relay's clock - a half
// absent is the game's own). A leaf: nothing here reaches the relay's bundle.

const TYPES = 8, SEASONS = 4, ZONES = 6, REGIONS = 62;
const ZONE_OF_CLIMATE = Object.freeze([0, 0, 0, 1, 2, 3, 4, 5, 5, 5]);   // TravelTimeCalculator.climateIndices over CLIMATE.PAK 223..232 (travel.js CLIMATE_INDICES)

/** The zone slot a climate reads; -1 for a climate off the land. @param {number} climate */
export const zoneOfClimate = (climate) => ZONE_OF_CLIMATE[climate - 223] ?? -1;

const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

/** The word, shape-checked (the ranges the law allows), or null. @param {any} m */
export function validWeatherWord(m) {
  if (!m || typeof m !== 'object' || !int(m.d, -1e7, 1e7) || !int(m.s, 0, SEASONS - 1) || !Array.isArray(m.z) || m.z.length !== ZONES) return null;
  const z = [];
  for (const row of m.z) {
    if (!Array.isArray(row) || row.length !== 3 || !int(row[0], 0, TYPES - 1) || !int(row[1], 0, TYPES - 1) || !int(row[2], 0, 1e9)) return null;
    z.push([row[0], row[1], row[2]]);
  }
  const o = [];
  for (const r of Array.isArray(m.o) ? m.o : []) {
    if (!r || typeof r !== 'object' || !int(r.r, 0, REGIONS - 1)) return null;
    if (r.w != null && !int(r.w, 0, TYPES - 1)) return null;
    if (r.s != null && !int(r.s, 0, SEASONS - 1)) return null;
    if (r.u != null && !int(r.u, 0, 1e15)) return null;
    if (r.w == null && r.s == null) continue;
    o.push({ r: r.r, w: r.w ?? null, s: r.s ?? null, u: r.u ?? 0 });
  }
  return { d: m.d, s: m.s, z, o };
}

/**
 * The word read for one place (wire.go Resolve): the zone's schedule - the next word already worn once the event clock
 * reaches its minute - then the region's live override over it.
 * @param {ReturnType<typeof validWeatherWord>} word  @param {number} zone  @param {number} region
 * @param {number} nowMs the relay's clock  @param {number} [eventMinutes] the event clock now
 */
export function resolveWeather(word, zone, region, nowMs, eventMinutes = -Infinity) {
  if (!word) return null;
  const out = { weather: 0, next: 0, nextAt: 0, season: word.s, overridden: false };
  const row = word.z[zone];
  if (row) {
    [out.weather, out.next, out.nextAt] = row;
    if (out.nextAt > 0 && eventMinutes >= out.nextAt) out.weather = out.next;
  }
  for (const o of word.o) {
    if (o.r !== region || (o.u > 0 && o.u <= nowMs)) continue;
    if (o.w != null) { out.weather = o.w; out.next = o.w; out.nextAt = 0; out.overridden = true; }
    if (o.s != null) { out.season = o.s; out.overridden = true; }
  }
  return out;
}
