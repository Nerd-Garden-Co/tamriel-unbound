// @ts-check
// ER-0: THE ONE SWITCH of the endurance racing mode. The held id `endurance-racing` wins over every door
// (the mode parks byte-silent); under it a Features row's pref `enduranceRacing` (default off, the row proposed in
// ER-0-report.md) and the dev doors `?endurance=on` / `?TUO_ENDURANCE=1`; `?endurance=off` kills it. Every endurance
// law takes `on` from here once a frame through its host; the laws themselves are pure.
import { isFeatureHeld } from '../heldFeatures.js';
import { getPref } from '../uiPrefs.js';
import { pageParam } from '../pageQuery.js';

export const ENDURANCE_PREF = 'enduranceRacing';
/** The held id at all four ends (JS heldFeatures.js, Rust held.rs, Go TUO_RULESET_HELD, Workers RULESET_HELD) - the exact lines are ER-0-report.md's, applied by the coordinator. */
export const ENDURANCE_HELD_ID = 'endurance-racing';

/** The pure law: held wins, then the kill door, then the open doors, then the pref. @param {{ held: boolean, door: string|null, env: boolean, pref: boolean }} r */
export function enduranceSwitch(r) {
  if (r.held) return false;
  if (r.door === 'off') return false;
  if (r.door === 'on' || r.env) return true;
  return r.pref === true;
}

/** @param {string} [search] */
export function enduranceRacingOn(search) {
  return enduranceSwitch({
    held: isFeatureHeld(ENDURANCE_HELD_ID),
    door: pageParam('endurance', search),
    env: pageParam('TUO_ENDURANCE', search) === '1',
    pref: getPref(ENDURANCE_PREF) === true,
  });
}
