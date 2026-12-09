// @ts-check
// ER-4 (ENDURANCE-PLAN row ER-4): every number of the wild herds, their migration and tracking, the
// legendary wild horses, catching, the join-up mini-game and the other roads to a tame horse - a table beside ER-0's
// enduranceTunables.js, ER-1's husbandryTunables.js and ER-2's geneticsTunables.js (none edited), the same `tune` /
// `withTune` shape, keys `endurance.<family>.<CONST>`. All G. The owner's design values stand as
// defaults; a number the design never gives is marked.
export const WILD_TUNABLES = Object.freeze({
  // ── herds (design "Herds and biomes") ──
  'endurance.herd.MARES_MIN': 4,
  'endurance.herd.MARES_MAX': 12,
  'endurance.herd.FOAL_CHANCE': 0.5,                        // no design value: a mare with a foal at foot
  'endurance.herd.FOAL_AGE_MAX': 1,                         // a foal at foot is under a year
  'endurance.herd.BACHELOR_SHARE': 0.25,                    // no design value: a band rolled is young stallions this often
  'endurance.herd.BACHELOR_MIN': 2,                         // no design value
  'endurance.herd.BACHELOR_MAX': 6,                         // no design value
  'endurance.herd.POTENTIAL_MEAN': 50,                      // no design value: the wild draw's centre
  'endurance.herd.POTENTIAL_SPREAD': 25,                    // no design value: "a wider spread than bred horses"
  'endurance.herd.BIAS_POINTS': 15,                         // no design value: the biome's stats lifted this much
  'endurance.herd.WIT_MAX': 40,                             // no design value: "low Wit"
  'endurance.herd.QUIRK_MIN': 1,                            // no design value: "carry more quirks"
  'endurance.herd.QUIRK_MAX': 3,
  'endurance.herd.BIOME_QUIRK_CHANCE': 0.6,                 // no design value: the biome's signature quirk
  'endurance.herd.STREAK_CHANCE': 0.3,                      // no design value: a wild horse with a streak (no parent to pass one)
  'endurance.herd.STALLION_AGE_MIN': 5,                     // no design value
  'endurance.herd.STALLION_AGE_MAX': 15,                    // no design value
  'endurance.herd.MARE_AGE_MIN': 4,
  'endurance.herd.MARE_AGE_MAX': 16,                        // no design value
  'endurance.herd.BACHELOR_AGE_MIN': 2,                     // no design value
  'endurance.herd.BACHELOR_AGE_MAX': 5,                     // no design value
  'endurance.herd.CORE_W.willing': 1,                       // no design value: the wild temperament draw's weights
  'endurance.herd.CORE_W.lazy': 1,
  'endurance.herd.CORE_W.happy': 1,
  'endurance.herd.CORE_W.brave': 2,
  'endurance.herd.CORE_W.crazy': 1,
  'endurance.herd.CORE_W.fighter': 1,
  'endurance.herd.CORE_W.steady': 1,
  'endurance.herd.CORE_W.nervous': 3,
  'endurance.herd.CORE_W.stubborn': 2,
  'endurance.herd.DENSITY.steppe': 3,                       // no design value: herds per 100 square km
  'endurance.herd.DENSITY.desert': 1,
  'endurance.herd.DENSITY.mountain': 1.5,
  'endurance.herd.DENSITY.forest': 1,
  'endurance.herd.DENSITY.marsh': 1,
  'endurance.herd.DENSITY.river': 2,
  'endurance.herd.DENSITY.other': 0.5,
  'endurance.herd.HOME_RANGE_KM': 12,                       // no design value: a herd's range round its home
  'endurance.herd.SPAWN_MIN_M': 150,                        // no design value: a herd stands no nearer than this when it first shows
  'endurance.herd.SPAWN_MAX_M': 600,                        // no design value
  // ── migration and tracking (design "Herds migrate with the seasons and can be tracked with Wayfinding") ──
  'endurance.migrate.SHIFT_KM.steppe': 30,                  // no design value: how far a herd's range moves between summer and winter
  'endurance.migrate.SHIFT_KM.desert': 10,
  'endurance.migrate.SHIFT_KM.mountain': 8,
  'endurance.migrate.SHIFT_KM.forest': 6,
  'endurance.migrate.SHIFT_KM.marsh': 4,
  'endurance.migrate.SHIFT_KM.river': 5,
  'endurance.migrate.SHIFT_KM.other': 5,
  'endurance.migrate.WINTER_HEADING_DEG': 180,              // no design value: south in winter, north in summer
  'endurance.migrate.SHOULDER_SHARE': 0.5,                  // no design value: spring and autumn stand half way
  'endurance.migrate.MOUNTAIN_SUMMER_UP_M': 400,            // no design value: a mountain herd summers high and winters low
  'endurance.migrate.TRACK_BASE': 0.2,                      // no design value: reading a trail with no Wayfinding
  'endurance.migrate.TRACK_PER_WAYFINDING': 0.006,          // no design value
  'endurance.migrate.TRACK_DECAY_PER_DAY': 0.15,            // no design value: a trail a day old reads worse
  'endurance.migrate.TRACK_MAX_DAYS': 5,                    // no design value: past it no trail
  'endurance.migrate.TRACK_RAIN_MULT': 0.5,                 // no design value
  'endurance.migrate.TRACK_SNOW_MULT': 1.5,                 // no design value
  'endurance.migrate.TRACK_SIGHT_M': 400,                   // no design value: a herd in the open is seen from this far
  'endurance.migrate.HERD_TRACKING_SKILL': 20,              // no design value: the Herd Tracking technique's Wayfinding floor
  // ── legendary wild horses (design "Legendary wild horses") ──
  'endurance.wildlegend.PER_BIOME': 1,
  'endurance.wildlegend.RESPAWN_DAYS_MIN': 20,              // no design value: after one is tamed or dies
  'endurance.wildlegend.RESPAWN_DAYS_MAX': 40,              // no design value
  'endurance.wildlegend.POTENTIAL_MEAN': 70,                // no design value
  'endurance.wildlegend.POTENTIAL_SPREAD': 15,              // no design value
  'endurance.wildlegend.AGE_MIN': 4,                        // no design value
  'endurance.wildlegend.AGE_MAX': 8,                        // no design value
  'endurance.wildlegend.SIGHTING_RADIUS_KM': 5,             // no design value: a sighting names the place this coarsely
  'endurance.wildlegend.SESSIONS_MIN': 3,                   // no design value: "several sessions"
  // ── catching (design "Catching") ──
  'endurance.catch.ROPE_RANGE_M': 8,                        // no design value
  'endurance.catch.ROPE_BASE': 0.3,                         // no design value
  'endurance.catch.ROPE_PER_HORSEMANSHIP': 0.005,           // no design value
  'endurance.catch.ROPE_PER_TARGET_HANDLING': 0.004,        // no design value: the target's Handling against the throw
  'endurance.catch.ROPE_PER_KMH_GAP': 0.03,                 // no design value: my horse's speed over the target's
  'endurance.catch.ROPE_HOLD_BASE': 0.5,                    // no design value: holding a roped horse
  'endurance.catch.ROPE_HOLD_PER_STRENGTH': 0.004,          // no design value
  'endurance.catch.ROPE_BOLT_CHANCE': 0.25,                 // no design value: "the roped horse bolting with your rope"
  'endurance.catch.KICK_CHANCE': 0.15,                      // no design value
  'endurance.catch.BITE_CHANCE': 0.1,                       // no design value
  'endurance.catch.KICK_INJURY_DAYS': 7,                    // no design value: a kick in the pen
  'endurance.catch.BITE_INJURY_DAYS': 2,                    // no design value
  'endurance.catch.STALLION_RIDERS': 3,                     // no design value: "needs several riders"
  'endurance.catch.STALLION_FIGHT_CHANCE': 0.3,             // no design value
  'endurance.catch.PREDATOR_CHANCE': 0.1,                   // no design value: the noise draws predators
  'endurance.catch.CORRAL_BASE': 0.1,                       // no design value: a baited corral's chance per night
  'endurance.catch.CORRAL_SALT_MULT': 2.5,                  // no design value
  'endurance.catch.CORRAL_TIER_MULT': 0.5,                  // no design value: per corral tier over the first
  'endurance.catch.CORRAL_NIGHTS_MAX': 7,                   // no design value: the bait is spent after
  'endurance.catch.CANYON_BASE': 0.4,                       // no design value
  'endurance.catch.CANYON_PER_RIDER': 0.15,                 // no design value
  'endurance.catch.CANYON_RIDERS_MAX': 6,                   // no design value
  'endurance.catch.CANYON_PER_HORSE': 0.02,                 // no design value: a bigger herd is harder to turn
  'endurance.catch.PEN_RAID_PER_NIGHT': 0.05,               // no design value: "other players raiding your pen"
  'endurance.catch.PEN_GUARDED_MULT': 0.3,                  // no design value
  // ── the join-up (design "The taming mini-game: join-up") ──
  'endurance.joinup.TRUST_MAX': 100,
  'endurance.joinup.TRUST_WIN': 70,                         // no design value: the Trust that ends the pen work
  'endurance.joinup.SIGNAL_S.willing': 8,                   // no design value: "Willing signals early and often"
  'endurance.joinup.SIGNAL_S.lazy': 14,
  'endurance.joinup.SIGNAL_S.happy': 10,
  'endurance.joinup.SIGNAL_S.brave': 12,
  'endurance.joinup.SIGNAL_S.crazy': 9,
  'endurance.joinup.SIGNAL_S.fighter': 14,
  'endurance.joinup.SIGNAL_S.steady': 12,
  'endurance.joinup.SIGNAL_S.nervous': 11,
  'endurance.joinup.SIGNAL_S.stubborn': 25,                 // "Stubborn rarely"
  'endurance.joinup.SIGNAL_JITTER': 0.25,                   // no design value: the beat's seeded wobble, a share
  'endurance.joinup.RELEASE_WINDOW_S': 2,                   // no design value
  'endurance.joinup.TRUST_ON_RELEASE': 10,                  // no design value
  'endurance.joinup.TRUST_EARLY': 5,                        // no design value: released before the signal
  'endurance.joinup.TRUST_LATE': 5,                         // no design value: released after the window
  'endurance.joinup.CRAZY_EXPLODE_CHANCE': 0.3,             // no design value: "Crazy signals then explodes"
  'endurance.joinup.EXPLODE_TRUST': 15,                     // no design value
  'endurance.joinup.APPROACH_STEP': 10,                     // no design value: the meter per second advanced
  'endurance.joinup.EAR_FLICK_CHANCE': 0.2,                 // no design value: per step
  'endurance.joinup.EAR_MISS_TRUST': 8,                     // no design value: advancing through a flick
  'endurance.joinup.EAR_WAIT_S': 3,                         // no design value: how long the horse takes to soften
  'endurance.joinup.TOUCH_TRUST': 15,                       // no design value: reaching the shoulder
  'endurance.joinup.FEAR_TRUST': 25,                        // "a large Trust jump"
  'endurance.joinup.FEAR_BOND_CAP': 5,
  'endurance.joinup.FEAR_IGNORED_BOND_CAP': 3,
  'endurance.joinup.WRONG_FIX_TRUST': 10,                   // no design value
  'endurance.joinup.HORSE_SENSE_SKILL': 20,                 // no design value: Husbandry at which Horse Sense surfaces clues
  'endurance.joinup.BUCK_BASE': 10,                         // no design value
  'endurance.joinup.BUCK_CRAZY': 40,                        // no design value
  'endurance.joinup.BUCK_NERVOUS': 25,                      // no design value
  'endurance.joinup.BUCK_STREAK_MULT': 0.5,                 // no design value: a streak counts half
  'endurance.joinup.BUCK_PER_HORSEMANSHIP': 0.005,          // no design value: damping per point
  'endurance.joinup.BUCK_PER_TRUST': 0.005,                 // no design value
  'endurance.joinup.FALL_AT': 30,                           // no design value: buck past it and the rider falls
  'endurance.joinup.FALL_TRUST_KEEP': 0.667,                // "resets Trust by a third"
  'endurance.joinup.FALL_INJURY_DAYS': 5,                   // no design value
  'endurance.joinup.GREEN_BOND': 1,
  'endurance.joinup.SESSION_MIN': 20,
  'endurance.joinup.SESSION_MAX': 40,
  // ── the other roads (design "Other roads") ──
  'endurance.tame.GENTLE_DAYS_MIN': 5,
  'endurance.tame.GENTLE_DAYS_MAX': 7,
  'endurance.tame.GENTLE_TRUST_PER_DAY': 15,                // no design value
  'endurance.tame.BRONC_SOURED': 0.5,
  'endurance.tame.BRONC_BUCK_MULT': 1.5,                    // no design value: no Trust under the rider
  'endurance.tame.BRONC_INJURY_MULT': 2,                    // no design value: "injurious"
  'endurance.tame.REBOND_DAYS': 14,
  'endurance.tame.REBOND_TRUST_PER_DAY': 7,                 // no design value
  'endurance.tame.CRAZY_SECOND_RIDER': 0.5,                 // no design value: the share of the horse a Crazy gives a second rider
});

/** @type {Readonly<Record<string, number>>|null} */
let overlay = null;
/** The number in force for `key`: the overlay's where one is open, else the default here. */
export function tune(key) {
  const v = overlay && key in overlay ? overlay[key] : WILD_TUNABLES[key];
  if (v === undefined) throw new Error(`wild tunable ${key} is not declared`);
  return v;
}
/** Run `fn` with `overrides` in force; the overlay closes after, even on a throw. @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in WILD_TUNABLES)) throw new Error(`wild tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}
