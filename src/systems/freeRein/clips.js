// @ts-check
// M2-8b: Free Rein's clip tables (Awake, IL_0720-IL_0c29) by the names the bundle ships them under (vendor/free-rein/
// Sound/<name>.ogg), the hoof-beat patterns the riding loop walks, and the random picks as the mod makes them. The
// classic clips it falls back on without custom audio are the port's SOUND ids.

import { SOUND } from '../soundClips.js';

export const WALK_STEPS = Object.freeze([1, 2, 3, 4, 5, 6].flatMap((i) => [`npc_horse_foot_walk_front_0${i}`, `npc_horse_foot_walk_back_0${i}`]));
export const SPRINT_STEPS = Object.freeze([1, 2, 3, 4, 5, 6].flatMap((i) => [`fst_horse_sprint_front_0${i}`, `fst_horse_sprint_back_0${i}`]));
export const HORSE_NOISE = Object.freeze([...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => `Horse Snort ${i}`), ...[1, 2, 3, 4, 5].map((i) => `horse_snort_${i}`)]);
export const HORSE_MOUNT = Object.freeze(['Horse Mount 1', 'Horse Mount 2']);
export const HORSE_DISMOUNT = Object.freeze(['Horse Dismount 1', 'Horse Dismount 2']);
export const HORSE_COLLISION = Object.freeze(['Horse Rearup 1', 'Horse Rearup 2', 'Horse Rearup 3']);
export const HORSE_WINDED = Object.freeze([...[1, 2, 3, 4, 5].map((i) => `horse_exterior_whinny_0${i}`), 'horse_whinny', 'horse_whinny-1', 'horse_whinny-2']);
export const CAMEL_NOISE = Object.freeze(['CamelDromedary_Adult_GrowlA', 'CamelDromedary_Adult_GruntA', 'CamelDromedary_Adult_SnortA', 'CamelDromedary_Adult_SpitA', 'CamelDromedary_Adult_Yawn']);
export const CAMEL_COLLISION = Object.freeze(['CamelDromedary_Adult_BellowA']);
export const CAMEL_WINDED = Object.freeze(['CamelDromedary_Adult_ContactCallA']);
/** Shipped, never named by the assembly: carried as it ships, played by nothing. */
export const UNPLAYED = Object.freeze(['Horse Paw']);

/** The hoof patterns (the ctor's bool arrays): a slot a tick, a true slot a beat. */
export const GAITS = Object.freeze({
  gait1: Object.freeze([false, false, false, false, true]),
  gait2: Object.freeze([false, false, false, true]),
  gait3: Object.freeze([false, false, true]),
  gait4: Object.freeze([false, false, false, true, true, true]),
  gait5: Object.freeze([false, false, true, true, true, true]),
  gaitLand: Object.freeze([true, true]),
});
/** The riding loop's tick (StartRidingAudio(gait, 0.1)) and the landing's (PlayRidingAudioOneShot(gaitLand, 0.1)). */
export const STEP_INTERVAL = 0.1;

/** The classic riding loops: HorseClop under six tenths, HorseClop2 at speed, HorseAndCart for the cart; AnimalHorse's neigh. */
export const CLASSIC = Object.freeze({ clop: SOUND.HorseClop, clop2: SOUND.HorseClop2, cart: SOUND.HorseAndCart, neigh: SOUND.AnimalHorse });

/** Random.Range(0, n) off a unit roll. */
export const pick = (table, roll) => table[Math.min(table.length - 1, Math.floor(roll * table.length))];

/** The camel question as the mod asks it: a ride variant another mod set wins over the setting. */
export const isCamel = (rideIndex, rideIndexMod = -1) => (rideIndexMod >= 0 ? rideIndexMod : rideIndex) === 4;
