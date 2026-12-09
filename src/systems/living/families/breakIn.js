// @ts-check
// LIGHTS OUT, AND THE BREAK-IN (Families of Daggerfall, LightsOutScript::TurnOutTheLights [IL_2220..IL_2a9c]
// and PeriodicStealthCheckCoroutine [IL_c9f0..IL_ccd6]). Inside a building outside its trade's hours the mod puts
// the lamps out (TEXTURE.210's billboards swapped and hidden, every emissive window dark), stops the music, loops the
// crickets and hides the residents' bodies; in a Residence that belongs to no faction it then watches the intruder:
// every seven seconds a stealth roll, a failed one "You've been caught!" - Trespassing, then Breaking and Entering -
// and the city guard at the way in. Pure over the clock, the stats and the rolls handed in.
import { tune, familiesBreakInOn } from './familiesTunables.js';
import { HOUSE_TYPES } from './windowLights.js';

/** The hours a trade's lights STAY ON, `[from, to)`: outside them the lights go out. A house for sale is dark always; a
 *  type absent (Town4, temples, taverns, palaces, Town23) never darkens. The six houses share [6, 18). */
export const LIGHTS_ON_HOURS = Object.freeze({
  0: [7, 22], 2: [9, 19], 3: [8, 15], 5: [9, 21], 6: [10, 19], 7: [9, 20], 8: [9, 18], 9: [6, 23], 10: [9, 23], 11: [11, 23],
  12: [9, 20], 13: [9, 20], 17: [6, 18], 18: [6, 18], 19: [6, 18], 20: [6, 18], 21: [6, 18], 22: [6, 18],
});
export const ALWAYS_DARK_TYPES = Object.freeze([1]);
/** The building factions the mod leaves alone whatever the hour [IL_22e0..IL_22fd]. */
export const EXEMPT_FACTIONS = Object.freeze([42, 108, 77]);
/** The lamp billboards: archive 210; a lamp of record 13 is drawn as record 12 [IL_24b5..IL_24c9], every other lamp
 *  of the archive is hidden [IL_24ad], and every light billboard named `Light` is hidden with it [IL_2529..IL_2546]. */
export const LAMP_ARCHIVE = 210;
export const LAMP_SWAP = Object.freeze({ 13: 12 });
/** The crickets: Daggerfall's SoundClips 6 (AmbientCrickets), looped flat. */
export const CRICKETS_CLIP = 6;
/** The guard dogs that sharpen the check: TEXTURE.201 records 9 and 10, DET's 10010 records 73-78 (the .cctor table). */
export const GUARD_DOG_FLATS = Object.freeze([[201, 9], [201, 10], [10010, 73], [10010, 74], [10010, 75], [10010, 76], [10010, 77], [10010, 78]]);
/** DFU's Crimes the mod sets, in order: Trespassing (2), then Breaking_And_Entering (3) - the second stands. */
export const CAUGHT_CRIMES = Object.freeze([2, 3]);
export const CAUGHT_LINE = "You've been caught!";
/** The enter marker the guards spawn at (TEXTURE.199 record 8); none standing, three at the player. */
export const ENTER_MARKER = 8;
export const STEALTH_SKILL = 16;
export const LUCK_STAT = 7;

/** Whether the lights go out at `hour` in a building of `buildingType` and `factionId`. */
export function lightsOutNow(buildingType, factionId, hour) {
  if (EXEMPT_FACTIONS.includes(factionId)) return false;
  if (ALWAYS_DARK_TYPES.includes(buildingType)) return true;
  const on = LIGHTS_ON_HOURS[buildingType];
  if (!Array.isArray(on)) return false;
  const h = Math.floor(Number(hour)) % 24;
  return !(h >= on[0] && h < on[1]);
}
/** Whether the watch runs: a Residence (its discovered name) that belongs to no faction [IL_2888..IL_28c3]. */
export const watched = ({ factionId = 0, displayName = '' } = {}) => factionId === 0 && displayName === 'Residence';
/** What a lamp billboard becomes while the lights are out: `{ record }` for the one the mod repaints, `hidden` for
 *  the rest of the archive, `null` for a flat of any other archive. */
export function lampOut(archive, record) {
  if (archive !== LAMP_ARCHIVE) return null;
  return Object.hasOwn(LAMP_SWAP, record) ? { record: LAMP_SWAP[record] } : { hidden: true };
}

/**
 * One stealth check [IL_cacc..IL_cb55]: the chance the intruder is caught, and the verdict for the roll handed in.
 * `ranTicks` is how many tenth-second ticks the player ran while waiting; `jitter` the U(-0.1, 0.1) draw; `roll` the
 * Random.value compared against the chance (caught when roll < chance).
 */
export function stealthCheck({ stealth, luck, ranTicks = 0, dog = false, jitter = 0, roll = 1 }) {
  const luckPart = luck / tune('families.stealth.luckDivisor') + jitter;
  const base = tune('families.stealth.base') - stealth / tune('families.stealth.skillDivisor') + luckPart;
  let chance = Math.min(1, Math.max(0, base)) + ranTicks * tune('families.stealth.runPerTick');
  if (dog) chance = chance * tune('families.stealth.dogMult') + tune('families.stealth.dogAdd');
  return { chance, caught: roll < chance };
}
/** What a caught intruder gets: the line, the two crimes, the guards (at the enter marker when one stands, else
 *  `families.caught.guards` at the player). */
export function caughtVerdict({ enterMarker = false } = {}) {
  return { line: CAUGHT_LINE, crimes: [...CAUGHT_CRIMES], crime: CAUGHT_CRIMES[CAUGHT_CRIMES.length - 1], guards: enterMarker ? 1 : tune('families.caught.guards'), at: enterMarker ? 'marker' : 'player' };
}
/** A passed check: Stealth tallied by `families.stealth.tallyXp`, the wait and the run count reset. */
export const passedCheck = () => ({ tallySkill: STEALTH_SKILL, tallyBy: tune('families.stealth.tallyXp'), waited: 0, ranTicks: 0 });
/** The number of ticks a check waits (7 s at 0.1 s a tick). */
export const ticksPerCheck = () => Math.round(tune('families.stealth.checkSeconds') / tune('families.stealth.tickSeconds'));
/** The host's one ask on entering: lights out? the watch? - both off with the switch. */
export function breakInPlan({ buildingType, factionId = 0, displayName = '', hour }) {
  if (!familiesBreakInOn() || !lightsOutNow(buildingType, factionId, hour)) return { lightsOut: false, watch: false };
  return { lightsOut: true, watch: watched({ factionId, displayName }), crickets: { clip: CRICKETS_CLIP, volume: tune('families.crickets.volume') }, lamps: { archive: LAMP_ARCHIVE, swap: { ...LAMP_SWAP } } };
}
