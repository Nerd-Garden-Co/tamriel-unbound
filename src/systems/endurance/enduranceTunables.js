// @ts-check
// ER-0: every number of the endurance mode's foundation, by the key the Rust registry
// declares (tuo-endurance, `endurance.*`). The owner's design values stand as defaults; a number the design never gives
// is marked. The clock default is the design's own recommendation (ENDURANCE-PLAN default 1): limits in real minutes.
export const ENDURANCE_TUNABLES = Object.freeze({
  // ── the stat block (design "The horse: stat block") ──
  'endurance.stats.POTENTIAL_MAX': 100,
  'endurance.stats.POTENTIAL_BUDGET_MAX': 715,              // no design value: 11 x 65 - "90 Stamina and 90 Power exists only through a secret spec"
  'endurance.stats.CONDITION_START_MIN': 0.2,
  'endurance.stats.CONDITION_START_MAX': 0.4,
  'endurance.stats.FRAME_WEIGHT_KG.light': 380,             // no design value (Ember: 440 kg light-medium)
  'endurance.stats.FRAME_WEIGHT_KG.medium': 450,
  'endurance.stats.FRAME_WEIGHT_KG.heavy': 560,
  'endurance.stats.FRAME_TRADE_PER_KG': 0.08,               // no design value: points of Power/Hardiness up and Stamina/Recovery down per kg over medium
  'endurance.stats.RIDER_LOAD_FREE': 0.2,
  'endurance.stats.RIDER_LOAD_PER_PCT': 0.03,
  'endurance.stats.RIDER_LOAD_HARD': 0.25,
  'endurance.stats.RIDER_LOAD_HARD_PER_PCT': 0.05,          // no design value: the "growing" penalty past 25 %
  'endurance.stats.GELDING_WILLING_BONUS': 5,               // no design value ("a small Willingness bonus")
  'endurance.stats.SPEED_SCALE': 0.2,                       // gallop 30-45 km/h: 37.5 x (1 -+ 0.2) at Top Speed 0 / 100
  'endurance.stats.GAIT_KMH.walk': 6,
  'endurance.stats.GAIT_KMH.trot': 14,
  'endurance.stats.GAIT_KMH.amble': 14,
  'endurance.stats.GAIT_KMH.canter': 22,
  'endurance.stats.GAIT_KMH.gallop': 37.5,
  'endurance.stats.ADAPTATION_TRAIN_CAP': 30,               // no design value ("trainable within limits")
  'endurance.stats.ADAPTATION_WEEK_GAIN': 5,                // no design value
  // ── age (design "Age") ──
  'endurance.age.HORSE_YEAR_REAL_DAYS': 10,
  'endurance.age.LIFE_MIN': 20,
  'endurance.age.LIFE_MAX': 28,
  'endurance.age.BACKED_AT': 3,
  'endurance.age.RISE_YEARS': 4,                            // no design value: the climb from RISE_FLOOR to the peak's start
  'endurance.age.RISE_FLOOR': 0.6,                          // no design value
  'endurance.age.UNBACKED': 0.4,                            // no design value: what a horse under BACKED_AT reads as
  'endurance.age.DECLINE_PER_YEAR': 0.04,                   // no design value
  'endurance.age.DECLINE_FLOOR': 0.4,                       // no design value
  'endurance.age.PEAK_ENDURANCE.0': 8,
  'endurance.age.PEAK_ENDURANCE.1': 12,
  'endurance.age.PEAK_SPEED.0': 5,
  'endurance.age.PEAK_SPEED.1': 9,
  'endurance.age.PEAK_SOUNDNESS.0': 5,
  'endurance.age.PEAK_SOUNDNESS.1': 15,
  'endurance.age.PEAK_OTHER.0': 6,                          // no design value
  'endurance.age.PEAK_OTHER.1': 13,                         // no design value
  'endurance.age.SOUND_RISE_FLOOR': 0.5,                    // no design value ("fragile before 5")
  'endurance.age.SOUND_DECLINE_PER_YEAR': 0.06,             // no design value ("fragile after 15")
  'endurance.age.BLOOMER_SHIFT_YEARS': 2,
  'endurance.age.MILEAGE_BUDGET_KM': 8000,                  // no design value
  'endurance.age.LEGS_UP_KM': 500,
  'endurance.age.LEGS_UP_BONUS_KM': 2000,                   // no design value
  'endurance.age.YOUNG_SPEND_MULT': 2,                      // no design value ("campaigned too young ages early")
  'endurance.age.YOUNG_UNTIL': 5,
  'endurance.age.MILEAGE_SPENT_FROM': 0.5,                  // no design value: the budget share past which Soundness ages early
  'endurance.age.MILEAGE_AGE_YEARS': 8,                     // no design value: years added to the Soundness curve at a budget fully spent
  'endurance.age.MARE_FERTILE.0': 4,
  'endurance.age.MARE_FERTILE.1': 18,
  'endurance.age.STALLION_FERTILE.0': 3,
  'endurance.age.STALLION_FERTILE.1': 22,
  'endurance.age.FERTILITY_EDGE_YEARS': 2,                  // no design value ("falling at the edges")
  // ── what the player sees (design "What the player sees") ──
  'endurance.seen.OWNER_DAYS': 7,
  'endurance.seen.OWNER_RANGE': 15,
  'endurance.seen.OWNER_RANGE_FLOOR': 5,                    // no design value: the range narrows to the vet's
  'endurance.seen.OWNER_NARROW_KM': 1000,                   // no design value
  'endurance.seen.VET_SKILL': 50,
  'endurance.seen.VET_RANGE': 5,
  'endurance.seen.BAND_LOW': 40,                            // no design value
  'endurance.seen.BAND_HIGH': 70,                           // no design value
  // ── the gauges (design "Endurance model") ──
  'endurance.gauge.ENERGY_MAX': 100,
  'endurance.gauge.BASE_COST.walk': 0.3,
  'endurance.gauge.BASE_COST.trot': 0.8,
  'endurance.gauge.BASE_COST.amble': 0.8,
  'endurance.gauge.BASE_COST.canter': 1.6,
  'endurance.gauge.BASE_COST.gallop': 3.5,
  'endurance.gauge.PUSH_COST_PER_10S': 1,
  'endurance.gauge.STAMINA_PIVOT': 50,
  'endurance.gauge.STAMINA_SPAN': 150,
  'endurance.gauge.HOLD_REFILL': 8,
  'endurance.gauge.HOLD_REFILL_CREW': 10,
  'endurance.gauge.GRAZE_REFILL': 2,
  'endurance.gauge.RED_RESERVE_PER_HEART': 0.1,             // no design value ("a red reserve that costs Hardiness")
  'endurance.gauge.RED_HARDINESS_PER_PT': 0.5,              // no design value
  'endurance.gauge.HR_REST': 36,                            // no design value (the gauge reads 30-240)
  'endurance.gauge.HR_MIN': 30,
  'endurance.gauge.HR_MAX': 240,
  'endurance.gauge.HR_TARGET.walk': 60,
  'endurance.gauge.HR_TARGET.trot': 110,
  'endurance.gauge.HR_TARGET.amble': 110,                   // no design value: the amble costs trot energy
  'endurance.gauge.HR_TARGET.canter': 150,
  'endurance.gauge.HR_TARGET.gallop': 200,
  'endurance.gauge.HR_HEAT_PER_C': 2,                       // no design value
  'endurance.gauge.HR_FEAR': 30,                            // no design value
  'endurance.gauge.HR_DRY_FROM': 50,                        // no design value: below this Hydration the pulse climbs
  'endurance.gauge.HR_DRY_PER_PT': 1,                       // no design value
  'endurance.gauge.HR_DROP_MINUTES_AT_0': 16,
  'endurance.gauge.HR_DROP_HALVES_PER': 50,
  'endurance.gauge.HR_DROP_FROM': 150,
  'endurance.gauge.HR_DROP_TO': 64,
  'endurance.gauge.HR_RISE_S': 60,                          // no design value
  'endurance.gauge.STILL_HOT_MULT': 0.5,                    // no design value ("standing a hot horse still does not" speed the drop)
  'endurance.gauge.SPONGE_BPM': 15,
  'endurance.gauge.GIRTH_BPM': 5,                           // no design value
  'endurance.gauge.PULSE_LINE': 64,
  'endurance.gauge.REINSPECT_BPM': 68,
  'endurance.gauge.PRESENT_MIN': 20,
  'endurance.gauge.SWEAT_PER_KM.walk': 0.15,                 // no design value ("sweat: effort x heat")
  'endurance.gauge.SWEAT_PER_KM.trot': 0.5,
  'endurance.gauge.SWEAT_PER_KM.amble': 0.5,
  'endurance.gauge.SWEAT_PER_KM.canter': 1,
  'endurance.gauge.SWEAT_PER_KM.gallop': 2,
  'endurance.gauge.SWEAT_HEAT_PER_C': 0.15,                 // the design's "double sweat" read as doubled near 27 C (ER-0 default)
  'endurance.gauge.DRINK_HYDRATION': 15,                    // no design value
  'endurance.gauge.ELECTROLYTE_MIN': 60,
  'endurance.gauge.METABOLIC_HYDRATION': 25,
  'endurance.gauge.METABOLIC_HR': 150,
  'endurance.gauge.METABOLIC_MINUTES': 3,
  'endurance.gauge.GUT_PER_HOUR': 8,                        // no design value
  'endurance.gauge.GUT_BLOCK_HYDRATION': 40,
  'endurance.gauge.GUT_FLOOR': 10,                          // no design value
  'endurance.gauge.HOLD_GUT': 40,                           // no design value
  'endurance.gauge.GRAZE_GUT': 10,                          // no design value
  'endurance.gauge.SOUND_GROUND.turf': 0,                   // no design value ("speed on rock and road")
  'endurance.gauge.SOUND_GROUND.road': 0.3,
  'endurance.gauge.SOUND_GROUND.rock': 0.4,
  'endurance.gauge.SOUND_GROUND.scree': 0.5,
  'endurance.gauge.SOUND_GROUND.sand': 0,
  'endurance.gauge.SOUND_GROUND.mud': 0.1,
  'endurance.gauge.SOUND_GROUND.snow': 0.1,
  'endurance.gauge.SOUND_GAIT.walk': 0,
  'endurance.gauge.SOUND_GAIT.trot': 0.5,
  'endurance.gauge.SOUND_GAIT.amble': 0.5,
  'endurance.gauge.SOUND_GAIT.canter': 1,
  'endurance.gauge.SOUND_GAIT.gallop': 2,
  'endurance.gauge.SOUND_JUMP': 1,                          // no design value
  'endurance.gauge.SOUND_STUMBLE': 0.5,                     // no design value
  'endurance.gauge.SOUND_DOWNHILL_PER_KM': 0.2,             // no design value
  'endurance.gauge.SOUND_SPEED_BEFORE_BASE_MULT': 2,
  'endurance.gauge.LAME_GRADE.0': 10,                       // no design value: the five grades' damage lines
  'endurance.gauge.LAME_GRADE.1': 25,
  'endurance.gauge.LAME_GRADE.2': 45,
  'endurance.gauge.LAME_GRADE.3': 65,
  'endurance.gauge.LAME_GRADE.4': 85,
  'endurance.gauge.TROT_OUT_FAILS': 3,
  'endurance.gauge.WHIP_MORALE': 2,                         // no design value
  'endurance.gauge.RED_PUSH_MORALE_PER_10S': 1,             // no design value
  'endurance.gauge.SOUR_MORALE': 20,                        // no design value
  'endurance.gauge.SOUR_COST': 0.15,
  // ── boons and banes (design table) ──
  'endurance.boon.BOND_COST_PER_LEVEL': 0.02,
  'endurance.boon.BOND_RECOVERY_PER_LEVEL': 0.04,
  'endurance.boon.LAZY_COST': 0.1,
  'endurance.boon.STEADY_RECOVERY': 0.1,                    // no design value ("+Recovery")
  'endurance.boon.SOURED_COST': 0.15,
  'endurance.boon.LIGHT_SEAT_TROT': 0.05,
  'endurance.boon.DRAFTING_CANTER': 0.1,
  'endurance.boon.BARDING_COST': 0.3,
  'endurance.boon.LIGHT_SADDLE_KG': 3,
  'endurance.boon.HOOF_BOOTS_ROCK': 0.5,
  'endurance.boon.TERRAIN.turf': 1,
  'endurance.boon.TERRAIN.road': 1,                         // no design value
  'endurance.boon.TERRAIN.rock': 1,                         // no design value (its cost is Soundness)
  'endurance.boon.TERRAIN.sand': 1.4,
  'endurance.boon.TERRAIN.mud': 1.5,
  'endurance.boon.TERRAIN.scree': 1.3,
  'endurance.boon.TERRAIN.snow': 1.4,
  'endurance.boon.UPHILL_PER_DEGREE': 0.02,
  'endurance.boon.HEAT_FROM_C': 20,
  'endurance.boon.HEAT_COST_PER_C': 0.02,
  'endurance.boon.ALTITUDE': 1.15,
  'endurance.boon.COOL_OVERCAST': 0.95,
  'endurance.boon.ACCLIMATISED_HALVES': 0.5,
  'endurance.boon.CREW_REFILL': 1.25,
  'endurance.boon.RACE_MASH': 10,
  'endurance.boon.FRESH_LAYOFF': 5,
  'endurance.boon.ELECTROLYTES_SWEAT': 0.5,
  'endurance.boon.SHRINE_RECOVERY': 0.05,
  'endurance.boon.STAFFED_HOLD_REFILL': 1.25,
  // ── what the rider feels (design "What the rider feels") ──
  'endurance.feel.BREATHING_ENERGY': 30,                    // no design value: every cue is a gauge crossing a line
  'endurance.feel.HEAD_LOW_ENERGY': 15,
  'endurance.feel.LATHER_HYDRATION': 50,
  'endurance.feel.REFUSES_WATER_HYDRATION': 25,
  'endurance.feel.EARS_BACK_MORALE': 30,
  'endurance.feel.STUMBLING_DAMAGE': 25,
  'endurance.feel.NOT_SETTLING_HR': 150,
  // ── the tuning simulator (design next step 1; the worked Hundred) ──
  'endurance.sim.PAIRS': 20,
  'endurance.sim.LOOP_KM.0': 40,
  'endurance.sim.LOOP_KM.1': 35,
  'endurance.sim.LOOP_KM.2': 30,
  'endurance.sim.LOOP_KM.3': 30,
  'endurance.sim.LOOP_KM.4': 25,
  'endurance.sim.HOLD_MIN.0': 40,
  'endurance.sim.HOLD_MIN.1': 50,
  'endurance.sim.HOLD_MIN.2': 40,
  'endurance.sim.HOLD_MIN.3': 50,
  'endurance.sim.HEAT_C.0': 18,
  'endurance.sim.HEAT_C.1': 23,
  'endurance.sim.HEAT_C.2': 26,
  'endurance.sim.HEAT_C.3': 24,
  'endurance.sim.HEAT_C.4': 19,
  'endurance.sim.TERRAIN_X.0': 1,
  'endurance.sim.TERRAIN_X.1': 1.25,
  'endurance.sim.TERRAIN_X.2': 1.15,
  'endurance.sim.TERRAIN_X.3': 1.1,
  'endurance.sim.TERRAIN_X.4': 1,
  'endurance.sim.WATER_EVERY_KM': 10,                       // no design value
  'endurance.sim.HOLD_HYDRATION': 10,                       // no design value
  'endurance.sim.PUSH_LAST_KM': 3,                          // no design value: the race-off's reach
});

/** A scoped overlay (the tests and the pins open a layer the way a server ruleset's override does on the Rust registry). */
let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** The number in force for `key`: the overlay's where one is open, else the default here (the JS keeps the defaults). */
export function tune(key) {
  const v = overlay && key in overlay ? overlay[key] : ENDURANCE_TUNABLES[key];
  if (v === undefined) throw new Error(`endurance tunable ${key} is not declared`);
  return v;
}
/** Run `fn` with `overrides` in force (every key must be declared); the overlay closes after, even on a throw. @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in ENDURANCE_TUNABLES)) throw new Error(`endurance tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}
