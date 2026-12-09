// @ts-check
// HOUSE-BAY (HOUSING-DESIGN.md 7.1, 8.3): THE SIGN at the door - what the plaque says to anyone (UO's sign): the kind and
// the class, the tenure, the owner, the stage or the coffer with its colour, the counts, the level, the leases. A pure
// model the door plaque and the decor panel's Sign tab draw (the host lines are WIRE-7's); the words are housingText.js's.
import { HOUSING_TEXT as X } from './housingText.js';
import { deedStageAt, cofferDaysLeft, comfortOf, freeholdStateAt } from './upkeepLaw.js';
import { housingCountsOf } from './countsLaw.js';
import { DAY_S } from './housingTunables.js';

/** The sign's rows `[key, text]` for a house record at `nowS`; `standing` the pieces now. */
/** @param {any} house @param {number} nowS @param {any} [o] */
export function houseSignOf(house, nowS, { standing = null, place = '' } = {}) {
  if (!house) return [];
  const rows = [['what', `${X.kind(house.kind)} (${X.cls(house.cls)}) - ${X.tenure(house.tenure)}`]];
  if (house.owner_handle) rows.push(['owner', house.owner_handle]);
  if (house.tenure === 'deed' || house.tenure === 'plot') {
    const s = deedStageAt({ id: house.id, refreshedS: house.refreshed_s, lastSeenS: house.last_seen_s ?? null, nowS });
    rows.push(['stage', s.condemned ? `${X.stage(s.name)} - ${Math.max(0, Math.ceil((s.releaseS - nowS) / DAY_S))}d` : X.stage(s.name)]);
  } else if (house.tenure === 'freehold') {
    const f = freeholdStateAt(house.paid_through_s, nowS);
    rows.push(['coffer', f.state === 'active' ? `${cofferDaysLeft(house.paid_through_s, nowS)}d (${X.comfort(comfortOf(house.paid_through_s, nowS))})` : X.state(f.state)]);
    if (f.state === 'falling') rows.push(['hp', `${f.hpPct}%`]);
  } else if (house.tenure === 'camp') {
    rows.push(['camp', `${cofferDaysLeft(house.paid_through_s, nowS)}d`]);
  }
  const c = housingCountsOf(house.cls, house.expansions ?? 0, { deed: house.tenure === 'deed' });
  rows.push(['counts', `${standing?.lockdowns ?? 0}/${c.lockdowns} - ${standing?.secures ?? 0}/${c.secures}`]);
  rows.push(['level', X.level(house.level ?? 'private')]);
  if (house.leases?.length) rows.push(['leases', String(house.leases.length)]);
  if (place) rows.push(['place', place]);
  return rows;
}
