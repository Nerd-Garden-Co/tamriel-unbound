// @ts-check
// ER-5 (ENDURANCE-PLAN row ER-5): every number of the race - the course ladder, the marking and
// Wayfinding, route books, shortcuts, hazards, the controls, the clock, the vet gate, the crew, penalties and Best
// Condition, death and welfare, the sea legs - a table beside ER-0's enduranceTunables.js (never edited), the same
// `tune` / `withTune` shape, keys `endurance.<family>.<CONST>`. The owner's design values stand as defaults; a number
// the design never gives is marked. : every key is G (a rule of the race), a ruleset row, never a player's.
export const RACE_TUNABLES = Object.freeze({
  // ── the course ladder (design "The ladder") ──
  'endurance.course.PIXEL_KM': 0.8192,                     // the Daggerfall grid: 819.2 m a map pixel (MARCH-0's frame spreads it through this one row)
  'endurance.course.TIER_KM.street.0': 1,
  'endurance.course.TIER_KM.street.1': 3,
  'endurance.course.TIER_KM.ld.0': 25,
  'endurance.course.TIER_KM.ld.1': 40,
  'endurance.course.TIER_KM.classic.0': 80,
  'endurance.course.TIER_KM.classic.1': 100,
  'endurance.course.TIER_KM.hundred.0': 140,               // no design value: the Hundred is 160 km; a band so a course laid on real pixels lands
  'endurance.course.TIER_KM.hundred.1': 180,               // no design value
  'endurance.course.TIER_KM.staged.0': 250,
  'endurance.course.TIER_KM.staged.1': 1000,
  'endurance.course.TIER_KM.grand.0': 1000,
  'endurance.course.TIER_KM.grand.1': 3000,
  'endurance.course.TIER_SLACK': 0.1,                      // no design value: a declared tier within a tenth of its band stands
  'endurance.course.ENTRY_AGE.street': 3,
  'endurance.course.ENTRY_AGE.ld': 4,
  'endurance.course.ENTRY_AGE.classic': 5,
  'endurance.course.ENTRY_AGE.hundred': 6,
  'endurance.course.ENTRY_AGE.staged': 7,
  'endurance.course.ENTRY_AGE.grand': 8,
  'endurance.course.ENTRY_LD_COMPLETIONS': 2,
  'endurance.course.ENTRY_CLASSIC_KM': 300,
  'endurance.course.ENTRY_HUNDREDS.staged': 1,
  'endurance.course.ENTRY_HUNDREDS.grand': 2,
  'endurance.course.RIDER_HUNDREDS.grand': 2,              // the rider's own qualification for grand races and the Great Race
  'endurance.course.RIDER_WAYFINDING.grand': 30,           // no design value ("a Wayfinding threshold")
  'endurance.course.GATES.ld': 1,
  'endurance.course.GATES.classic': 2,
  'endurance.course.GATES.hundred': 5,
  'endurance.course.HOLD_MIN.classic': 40,
  'endurance.course.HOLD_MIN.hundred': 40,
  'endurance.course.HOLD_LONG_MIN.hundred': 50,
  'endurance.course.HOLD_LONG_COUNT.hundred': 2,
  'endurance.course.STAGED_KM_PER_DAY': 70,
  'endurance.course.RIDING_FROM_H': 7,
  'endurance.course.RIDING_TO_H': 19,
  'endurance.course.GRAND_REST_EVERY_DAYS': 5,
  'endurance.course.GRAND_STRING': 2,
  'endurance.course.CAMP_REFILL_MULT': 6,                  // no design value: a night's camp feeds like six holds (the gate at each night's camp)
  'endurance.course.JUNCTION_TURN_DEG': 25,                // no design value: the turn that makes a junction
  'endurance.course.SIGN_EVERY_M.street': 200,
  'endurance.course.SIGN_EVERY_M.ld': 200,
  'endurance.course.SIGN_EVERY_M.classic': 1000,           // no design value (: dense below, junctions only above)
  'endurance.course.SIGN_EVERY_M.hundred': 1000,           // no design value
  'endurance.course.SIGN_EVERY_M.staged': 0,
  'endurance.course.SIGN_EVERY_M.grand': 0,
  'endurance.course.SIGN_SIGHT_KM': 0.5,                   // no design value: a signpost read at, before Wayfinding
  'endurance.course.SIGHT_WAYFINDING_MULT': 1,             // no design value: x2 at Wayfinding 100
  'endurance.course.OFF_COURSE_KM.street': 0.1,            // no design value
  'endurance.course.OFF_COURSE_KM.ld': 0.5,                // no design value
  'endurance.course.OFF_COURSE_KM.classic': 1,             // no design value
  'endurance.course.OFF_COURSE_KM.hundred': 1,             // no design value
  'endurance.course.OFF_COURSE_KM.staged': 0,              // unmarked: never "off", only kilometres
  'endurance.course.OFF_COURSE_KM.grand': 0,
  'endurance.course.WRONG_TURN_MULT': 2,                   // no design value: there and back
  // ── marking and Wayfinding (design "Navigation") ──
  'endurance.mark.RIBBON_M.street': 200,
  'endurance.mark.RIBBON_M.ld': 200,
  'endurance.mark.RIBBON_M.classic': 200,
  'endurance.mark.RIBBON_M.hundred': 200,
  'endurance.mark.RIBBON_M.staged': 0,
  'endurance.mark.RIBBON_M.grand': 0,
  'endurance.mark.SIGHT_KM': 0.3,                          // no design value: a ribbon seen at
  'endurance.mark.SIGHT_WAYFINDING_MULT': 1,               // no design value
  'endurance.mark.RIBBON_SIGHT_MULT': 1.5,                 // no design value (Ribbon Sight: "ribbons at longer range")
  'endurance.mark.NIGHT_SIGHT_MULT': 0.5,                  // no design value
  'endurance.mark.REMEMBER_RIDES': 3,                      // no design value: rides before a leg is known without the skill
  'endurance.mark.REMEMBER_RIDES_MEMORY': 1,               // no design value (Route Memory)
  'endurance.mark.TERRAIN_READ_BOON': 0.05,                // no design value ("reads terrain for the quickest line")
  'endurance.mark.WEATHER_SENSE_LEAD_MIN': 30,             // no design value
  // ── route books (design "Route books") ──
  'endurance.book.MIN_LEGS': 1,                            // no design value
  'endurance.book.AUTHOR_WAYFINDING': 30,                  // no design value (Map Making)
  'endurance.book.PRICE_PER_LEG': 10,                      // no design value (ER-7 prices)
  'endurance.book.PRICE_PER_SHORTCUT': 50,                 // no design value
  // ── shortcuts by risk tier (design "Shortcuts by risk tier") ──
  'endurance.cut.FORD_HARDINESS': 40,
  'endurance.cut.FORD_HYDRATION_SWING': 10,
  'endurance.cut.FORD_COLD_BPM': 10,                       // no design value ("wet, cold")
  'endurance.cut.SCREE_HANDLING': 50,                      // no design value ("Handling check")
  'endurance.cut.SCREE_FAIL_DAMAGE': 15,                   // no design value
  'endurance.cut.CLIFF_COURAGE': 70,
  'endurance.cut.CLIFF_FALL_DAMAGE': 40,                   // no design value
  'endurance.cut.CLIFF_FALL_DEATH': 0.2,                   // no design value ("horse injury or death")
  'endurance.cut.CLIFF_RIDER_INJURY_DAYS': 14,             // no design value
  'endurance.cut.SWIM_HARDINESS': 60,
  'endurance.cut.SWIM_MAX_KM': 1,
  'endurance.cut.SWIM_DROWN': 0.5,                         // no design value
  'endurance.cut.DUNGEON_FOES': 3,                         // no design value ("everything that lives there")
  'endurance.cut.DISCOVER_CHANCE': 0.25,                   // no design value: a pass by an unknown mouth with Wayfinding
  'endurance.cut.SAVES_KM.1': 2,
  'endurance.cut.SAVES_MIN.1': 8,
  'endurance.cut.SAVES_KM.2': 3,                           // no design value
  'endurance.cut.SAVES_MIN.2': 12,                         // no design value
  'endurance.cut.SAVES_KM.3': 5,                           // no design value
  'endurance.cut.SAVES_MIN.3': 20,                         // no design value
  'endurance.cut.SAVES_KM.4': 6,                           // no design value
  'endurance.cut.SAVES_MIN.4': 25,                         // no design value
  'endurance.cut.SAVES_KM.5': 10,                          // no design value
  'endurance.cut.SAVES_MIN.5': 40,                         // no design value
  // ── hazards and night (design "Hazards") ──
  'endurance.hazard.BANDITS_PER_LEG.street': 0,
  'endurance.hazard.BANDITS_PER_LEG.ld': 0,
  'endurance.hazard.BANDITS_PER_LEG.classic': 0.1,         // no design value (ENDURANCE-PLAN default 3: PvE bandits scale per tier)
  'endurance.hazard.BANDITS_PER_LEG.hundred': 0.2,         // no design value
  'endurance.hazard.BANDITS_PER_LEG.staged': 0.5,          // no design value
  'endurance.hazard.BANDITS_PER_LEG.grand': 1,             // no design value
  'endurance.hazard.BANDIT_LEVEL.classic': 3,              // no design value
  'endurance.hazard.BANDIT_LEVEL.hundred': 5,              // no design value
  'endurance.hazard.BANDIT_LEVEL.staged': 8,               // no design value
  'endurance.hazard.BANDIT_LEVEL.grand': 12,               // no design value
  'endurance.hazard.BANDIT_NIGHT_MULT': 1.5,               // no design value ("worse at night and alone")
  'endurance.hazard.BANDIT_ALONE_MULT': 1.5,               // no design value
  'endurance.hazard.BANDIT_PARTY_MAX': 4,                  // no design value
  'endurance.hazard.PREDATOR_PER_KM': 0.01,                // no design value
  'endurance.hazard.NIGHT_FROM_H': 20,                     // no design value (Nirn hours)
  'endurance.hazard.NIGHT_TO_H': 5,                        // no design value
  'endurance.hazard.NIGHT_EYES_KM': 5,
  'endurance.hazard.SPATE_TIER_UP': 1,                     // no design value: a ford in spate reads one tier up
  'endurance.hazard.SNOW_BANE': 0.2,                       // no design value (Frostfall snow in High Rock)
  'endurance.hazard.SWAMP_FEVER_PER_KM': 0.02,             // no design value (Black Marsh - an atlas row)
  'endurance.hazard.WATER_EVERY_KM.desert': 10,            // no design value ("water points are the resource on desert legs")
  'endurance.hazard.WATER_EVERY_KM.other': 20,             // no design value
  'endurance.hazard.CARRY_WATER_L.street': 0,
  'endurance.hazard.CARRY_WATER_L.ld': 5,                  // no design value ("kit is capped per tier")
  'endurance.hazard.CARRY_WATER_L.classic': 10,            // no design value
  'endurance.hazard.CARRY_WATER_L.hundred': 10,            // no design value
  'endurance.hazard.CARRY_WATER_L.staged': 20,             // no design value
  'endurance.hazard.CARRY_WATER_L.grand': 20,              // no design value
  'endurance.hazard.KIT_KG.street': 2,                     // no design value
  'endurance.hazard.KIT_KG.ld': 5,                         // no design value
  'endurance.hazard.KIT_KG.classic': 8,                    // no design value
  'endurance.hazard.KIT_KG.hundred': 8,                    // no design value
  'endurance.hazard.KIT_KG.staged': 15,                    // no design value
  'endurance.hazard.KIT_KG.grand': 25,                     // no design value
  'endurance.hazard.WATER_L_PER_DRINK': 10,                // no design value
  // ── the controls (design "Controls"; ENDURANCE-PLAN default 11: on the pad through CTRL-2's layer) ──
  'endurance.ctrl.SETTLE_RECOVERY': 1.25,                  // no design value ("heart rate falls faster")
  'endurance.ctrl.SETTLE_SPEED': 0.9,                      // no design value
  'endurance.ctrl.LEAD_COST': 0.5,                         // no design value ("saves horse Energy")
  'endurance.ctrl.LEAD_SOUND': 0.5,                        // no design value ("and Soundness")
  'endurance.ctrl.TAIL_COST': 0.6,                         // no design value
  'endurance.ctrl.RIDER_STAMINA_MAX': 100,                 // no design value
  'endurance.ctrl.RIDER_STAMINA_RIDE_PER_KM': 1,           // no design value ("posting the trot")
  'endurance.ctrl.RIDER_STAMINA_LEAD_PER_KM': 4,           // no design value
  'endurance.ctrl.RIDER_STAMINA_TAIL_PER_KM': 6,           // no design value
  'endurance.ctrl.RIDER_ENDURANCE_SAVES': 0.5,             // no design value: Endurance 100 halves the rider's spend
  'endurance.ctrl.RIDER_LAG_UNDER': 15,
  'endurance.ctrl.RIDER_LAG_S': 1,                         // no design value ("inputs lag")
  'endurance.ctrl.DRAFT_M': 2,
  'endurance.ctrl.DRAFT_SHAKE_S': 5,                       // no design value ("the leader can shake you")
  'endurance.ctrl.DRINK_MIN': 1,
  'endurance.ctrl.SPONGE_MIN': 1,                          // no design value
  'endurance.ctrl.PUSH_BURST_S': 30,                       // the worked race-off's 30-second Push
  'endurance.ctrl.WHIP_PER_PRESS': 1,                      // no design value
  // ── the clock (ENDURANCE-PLAN default 1: real minutes; Nirn days for the riding hours) ──
  'endurance.clock.LIMIT_MIN.street': 30,                  // no design value ("minutes")
  'endurance.clock.LIMIT_MIN.ld': 360,
  'endurance.clock.LIMIT_MIN.classic': 720,
  'endurance.clock.LIMIT_MIN.hundred': 1440,
  'endurance.clock.LIMIT_MIN.staged': 0,                   // a staged race is bounded by its riding hours, not a limit
  'endurance.clock.LIMIT_MIN.grand': 0,
  'endurance.clock.OVERTIME_MULT': 2,
  'endurance.clock.NIRN_MIN_PER_REAL_MIN': 12,             // the Daggerfall clock, 12x
  // ── the vet gate (design "The gate") ──
  'endurance.gate.GUT_MIN': 10,                            // no design value ("gut checks")
  'endurance.gate.WALK_IN_KM': 1,
  'endurance.gate.FEET_CHECK_MIN': 5,                      // no design value ("have the feet checked")
  'endurance.gate.FINISH_HOLD_MIN': 0,                     // the finish's gate has no hold
  // ── the crew (design "Crew") ──
  'endurance.crew.ROLES_MAX': 4,
  'endurance.crew.COOL_BEAT_MIN_S': 6,                     // no design value ("too fast and the water insulates")
  'endurance.crew.COOL_BEAT_MAX_S': 15,                    // no design value
  'endurance.crew.CREW_POINT_MIN_KM': 5,
  'endurance.crew.BUCKETS_PER_POINT': 4,                   // no design value
  'endurance.crew.BUCKET_L': 10,                           // no design value
  'endurance.crew.THROWN_SHOE_PER_ROCK_KM': 0.02,          // no design value
  'endurance.crew.BAD_NAIL_CHANCE': 0.1,                   // no design value ("a bad nail is a lame horse")
  'endurance.crew.BAD_NAIL_DAMAGE': 20,                    // no design value
  'endurance.crew.SHOE_REPLACE_MIN': 10,                   // no design value
  'endurance.crew.MASH_PREP_MIN': 15,                      // no design value ("prep before arrival")
  'endurance.crew.SHARE': 0.2,                             // no design value ("a share of winnings")
  'endurance.crew.REP_PER_PASS': 1,                        // no design value
  'endurance.crew.REP_PER_PULL': -2,                       // no design value
  // ── penalties and Best Condition (design "Penalties", "Best Condition") ──
  'endurance.penalty.OUTSIDE_ASSIST_MIN': 120,
  'endurance.penalty.WHIP_NO_AIDS_MIN': 60,
  'endurance.penalty.RELAY_VET.0': 120,
  'endurance.penalty.RELAY_VET.1': 180,
  'endurance.penalty.RELAY_VET.2': 240,
  'endurance.penalty.RELAY_PULSE_LINE': 56,
  'endurance.penalty.RELAY_PRESENT_MIN': 30,
  'endurance.penalty.BC_TOP': 10,
  'endurance.penalty.BC_TIME_PER_MIN': 0.5,                // no design value (the AERC award's time points)
  'endurance.penalty.BC_PER_KG': 0.5,                      // no design value (its weight points)
  'endurance.penalty.BC_LINE_INDEX_MULT': 2,
  // ── death and welfare (design "Death, injury and welfare"; ENDURANCE-PLAN default 2: per event) ──
  // ER-8: the collapse window, the breakdown line, the offence points and the ban lines are ER-6's rows
  // (riderTunables.js endurance.welfare.* / injury.STAMINA_MULT) - one number each, read there by raceWelfare.js.
  'endurance.welfare.BREAKDOWN_PER_KM': 0.1,               // no design value: galloping over the line, a chance a kilometre
  'endurance.welfare.RIDER_INJURY_DAYS': 7,                // no design value ("for days")
  // ── sea legs (design "Sea legs"; ENDURANCE-PLAN default 5: a timed passage, the horse simulated) ──
  'endurance.sea.FIT_HYDRATION': 50,
  'endurance.sea.CUTTER_KM_DAY': 250,
  'endurance.sea.BARGE_KM_DAY': 150,
  'endurance.sea.FERRY_KM_DAY': 200,                       // no design value
  'endurance.sea.STIFFEN_PER_H': 1,                        // no design value ("Soundness stiffens by the hour")
  'endurance.sea.RATION_FULL_PER_H': 0.5,                  // no design value
  'endurance.sea.RATION_HALF_PER_H': 1.5,                  // no design value
  'endurance.sea.RATION_NONE_PER_H': 3,                    // no design value
  'endurance.sea.MORALE_PER_H': 1,                         // no design value
  'endurance.sea.SEA_SICK_MULT': 2,
  'endurance.sea.SEA_LEGS_MULT': 0.5,
  'endurance.sea.SEA_LEGS_VOYAGES': 3,
  'endurance.sea.STORM_FALL_CHANCE': 0.2,                  // no design value
  'endurance.sea.STORM_FALL_DAMAGE': 20,                   // no design value
  'endurance.sea.LANDING_WALK_OUT_MIN': 60,
  'endurance.sea.TIDE_WAIT_H': 12,
  'endurance.sea.LOAD_HORSEMANSHIP': 40,                   // no design value
  'endurance.sea.LOAD_FAIL_HARBOUR': 0.6,                  // no design value: the failures that drop the horse in the harbour
  'endurance.sea.LOAD_LEG_DAMAGE': 25,                     // no design value
  'endurance.sea.HARBOUR_HYDRATION': 5,                    // no design value
  'endurance.sea.HAY_CARGO_PER_DAY': 1,                    // no design value ("hay takes cargo space")
});

let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** The number in force for `key`: the overlay's where one is open, else the default here. */
export function tune(key) {
  const v = overlay && key in overlay ? overlay[key] : RACE_TUNABLES[key];
  if (v === undefined) throw new Error(`race tunable ${key} is not declared`);
  return v;
}
/** Run `fn` with `overrides` in force; the overlay closes after, even on a throw. @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in RACE_TUNABLES)) throw new Error(`race tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}
