// @ts-check
// ROAD MERCHANTS - the world's seam (S37, WIRE-5): Wanderfall Merchants' four host calls over scenes/world.js's own
// clock. The towns are the index's town-typed places (TownCity, TownHamlet, TownVillage) under their map ids; the
// hours are the game clock's minutes since the last frame (a clock that went back - a load - restarts the count);
// the meets roll once a game day and are kept by the law (roadMeets) for the drawer that does not stand yet.
import * as roadMerchants from '../../systems/mods/wanderfall-merchants/index.js';

const TOWN_TYPES = [0, 1, 2];
let _lastMinutes = null;
let _lastDay = null;

/** @param {Map<string, { mapTableData?: { locationType?: number, mapId?: number } }>} locationIndex */
export function mountRoadMerchants(locationIndex) {
  roadMerchants.setRoadMerchantsEnabled(true);
  const towns = [...locationIndex.entries()].filter(([, l]) => TOWN_TYPES.includes(l?.mapTableData?.locationType ?? -1)).map(([key, l]) => ({ id: l?.mapTableData?.mapId ?? key }));
  _lastMinutes = null;
  _lastDay = null;
  return roadMerchants.seedRoadCaravans(towns);
}

/** @param {number} minutes the game clock, classic minutes; @param {number} [roadsShare] the roads' traffic share */
export function roadMerchantsFrame(minutes, roadsShare = undefined) {
  if (!Number.isFinite(minutes)) return [];
  if (_lastMinutes != null && minutes > _lastMinutes) roadMerchants.tickRoadCaravans((minutes - _lastMinutes) / 60);
  _lastMinutes = minutes;
  const day = Math.floor(minutes / 1440);
  if (day === _lastDay) return [];
  _lastDay = day;
  return roadMerchants.rollRoadMeets(day, roadsShare);
}

export const _resetRoadMerchantsSeamForTests = () => { _lastMinutes = null; _lastDay = null; };
