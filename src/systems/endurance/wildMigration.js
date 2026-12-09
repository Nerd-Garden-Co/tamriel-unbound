// @ts-check
// ER-4 (design "Herds migrate with the seasons and can be tracked with Wayfinding"): a herd keeps a home and a range;
// the range moves SHIFT_KM between summer and winter along the winter heading (mountain herds climb instead),
// spring and autumn standing half way. A trail is read by Wayfinding, fading by the day and with the weather; the
// Herd Tracking technique reads the herd's season home as well.
import { tune } from './wildTunables.js';
import { SEASONS, WILD_BIOMES } from './wildHerds.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const biomeKey = (b) => (WILD_BIOMES.includes(b) ? b : 'other');

/** The season's share of the winter shift: winter 1, summer 0, the shoulders SHOULDER_SHARE. */
export function seasonShare(season) {
  if (season === 'winter') return 1;
  if (season === 'summer') return 0;
  return SEASONS.includes(season) ? tune('endurance.migrate.SHOULDER_SHARE') : 0;
}

/**
 * Where the herd's range sits this season: the home moved along the winter heading by the season's share of the
 * biome's shift (km as metres), a mountain herd moved up or down instead. @param {{ biome: string, homeX: number, homeZ: number, homeY?: number }} herd
 */
export function herdRangeAt(herd, season) {
  const share = seasonShare(season);
  const km = tune(`endurance.migrate.SHIFT_KM.${biomeKey(herd.biome)}`);
  if (herd.biome === 'mountain') {
    const up = tune('endurance.migrate.MOUNTAIN_SUMMER_UP_M');
    return { x: herd.homeX, z: herd.homeZ, y: (herd.homeY ?? 0) + up * (1 - share), radiusM: tune('endurance.herd.HOME_RANGE_KM') * 1000 };
  }
  const a = tune('endurance.migrate.WINTER_HEADING_DEG') * Math.PI / 180;
  const m = share * km * 1000;
  return { x: herd.homeX + Math.sin(a) * m, z: herd.homeZ + Math.cos(a) * m, y: herd.homeY ?? 0, radiusM: tune('endurance.herd.HOME_RANGE_KM') * 1000 };
}

/** Is a point inside the herd's range this season? */
export function inHerdRange(herd, season, x, z) {
  const r = herdRangeAt(herd, season);
  return Math.hypot(x - r.x, z - r.z) <= r.radiusM;
}

/**
 * Reading a trail: TRACK_BASE + Wayfinding x TRACK_PER_WAYFINDING, fading TRACK_DECAY_PER_DAY a day to nothing past
 * TRACK_MAX_DAYS, halved in rain, clearer in snow. @param {{ wayfinding?: number, trailDays?: number, rain?: boolean, snow?: boolean }} r
 */
export function trackChance(r = {}) {
  const days = Math.max(0, r.trailDays ?? 0);
  if (days > tune('endurance.migrate.TRACK_MAX_DAYS')) return 0;
  let c = tune('endurance.migrate.TRACK_BASE') + Math.min(100, Math.max(0, r.wayfinding ?? 0)) * tune('endurance.migrate.TRACK_PER_WAYFINDING');
  c -= days * tune('endurance.migrate.TRACK_DECAY_PER_DAY');
  if (r.rain) c *= tune('endurance.migrate.TRACK_RAIN_MULT');
  if (r.snow) c *= tune('endurance.migrate.TRACK_SNOW_MULT');
  return clamp01(c);
}

/** What a tracker learns: a herd in sight within TRACK_SIGHT_M; else the trail's chance; the technique names the season's range too. @param {{ wayfinding?: number, distanceM?: number, trailDays?: number, rain?: boolean, snow?: boolean, herdTracking?: boolean }} r */
export function trackHerd(herd, season, r = {}) {
  const seen = (r.distanceM ?? Infinity) <= tune('endurance.migrate.TRACK_SIGHT_M');
  const chance = seen ? 1 : trackChance(r);
  const technique = !!r.herdTracking && (r.wayfinding ?? 0) >= tune('endurance.migrate.HERD_TRACKING_SKILL');
  const range = technique ? herdRangeAt(herd, season) : null;
  return { seen, chance, range: range ? { x: range.x, z: range.z, radiusM: range.radiusM } : null };
}
