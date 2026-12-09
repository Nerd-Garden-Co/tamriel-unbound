// @ts-check
// ER-1 (ENDURANCE-PLAN row ER-1): every number of temperament, quirks, legendary traits, synergies,
// inheritance, conditioning, the weekly load, the activities, feeding and the horse's skills - a second table beside
// ER-0's enduranceTunables.js (never edited), the same `tune` / `withTune` shape, keys `endurance.<family>.<CONST>`.
// The owner's design values stand as defaults; a number the design never gives is marked.
export const HUSBANDRY_TUNABLES = Object.freeze({
  // ── temperament (design "Core temperaments") ──
  'endurance.temper.STREAK_STRENGTH': 0.5,
  'endurance.temper.PUSH_DELAY_S.default': 1,              // no design value: Push "after a beat" for everyone but Willing and Lazy
  'endurance.temper.PUSH_DELAY_S.willing': 0,
  'endurance.temper.PUSH_DELAY_S.lazy': 3,                 // no design value ("slow to Push")
  'endurance.temper.LAZY_DRIFT_S': 120,                    // no design value ("drifts down a gait if unattended")
  'endurance.temper.LAZY_ACCEL': -0.1,
  'endurance.temper.LAZY_HOLD_REFILL': 1.1,                // no design value ("recovers faster at holds")
  'endurance.temper.HAPPY_ENERGY_BOON': 0.02,              // no design value ("small steady Energy bonus")
  'endurance.temper.HAPPY_MORALE_FLOOR': 50,               // no design value ("Morale stays high")
  'endurance.temper.HAPPY_SOUR_RESIST': 2,                 // no design value ("rarely sours")
  'endurance.temper.WILLING_BOND_GAIN': 1.25,              // no design value ("+Bond gain")
  'endurance.temper.WILLING_SOUR_RESIST': 1.5,             // no design value ("takes longer to sour")
  'endurance.temper.BRAVE_COURAGE_FLOOR': 60,              // no design value ("high Courage floor")
  'endurance.temper.CRAZY_SPEED': 0.1,                     // no design value ("+Top Speed")
  'endurance.temper.CRAZY_ACCEL': 0.1,                     // no design value ("+Acceleration")
  'endurance.temper.CRAZY_SPOOK_PER_KM': 0.05,             // no design value ("spooks, bolts and refuses at random for anyone but its bonded rider")
  'endurance.temper.FIGHTER_SURGE': 0.1,                   // no design value ("a surge when neck-and-neck")
  'endurance.temper.FIGHTER_NECK_M': 20,                   // no design value
  'endurance.temper.FIGHTER_SULK_M': 200,                  // no design value ("far ahead or far behind")
  'endurance.temper.FIGHTER_SULK': 0.05,                   // no design value
  'endurance.temper.STEADY_HR_SWING': 0.5,                 // no design value ("narrow heart-rate swings")
  'endurance.temper.STEADY_LEARN': 0.5,                    // no design value ("slow to learn new skills")
  'endurance.temper.NERVOUS_HR_SWING': 1.5,                // no design value
  'endurance.temper.NERVOUS_LEARN': 1.5,                   // no design value ("learns skills and routes fast")
  'endurance.temper.NERVOUS_CROWD_RECOVERY': 0.7,          // no design value ("slow pulse recovery in crowds")
  'endurance.temper.NERVOUS_SPOOK_PER_KM': 0.03,           // no design value
  'endurance.temper.STUBBORN_HORSEMANSHIP': 40,            // no design value ("below a Horsemanship threshold")
  'endurance.temper.SPOOK_COURAGE_DAMP': 0.5,              // no design value: Courage damps a spook's chance
  // ── quirks (design "Quirks") ──
  'endurance.quirk.MAX': 3,
  'endurance.quirk.DRINK_STRANGE_WATER': 0.7,              // no design value: a plain horse at a stranger's water
  'endurance.quirk.PICKY_DRINK': 0.3,                      // no design value
  'endurance.quirk.SURE_FOOTED_HANDLING': 10,              // no design value (points on technical ground)
  'endurance.quirk.CLUMSY_HANDLING': -10,                  // no design value
  'endurance.quirk.FIRST_MILE_KM': 1.6,
  'endurance.quirk.COLD_BACKED_SPEED': 0.7,                // no design value ("slow first mile")
  'endurance.quirk.HOT_START_COST': 0.5,                   // no design value (extra Energy per km in the first mile unless held)
  'endurance.quirk.NIGHT_SPEED': 0.7,                      // no design value: every horse's pace in the dark; Night eyes reads 1
  'endurance.quirk.NIGHT_SHY_SPOOK_PER_KM': 0.1,           // no design value
  'endurance.quirk.SHADOW_SHY_SPOOK_PER_KM': 0.08,         // no design value ("until a rider finds the fix")
  'endurance.quirk.HERD_PACK_MORALE_PER_H': 5,             // no design value
  'endurance.quirk.HERD_PACK_BOON': 0.05,                  // no design value ("calmer and faster in a pack")
  'endurance.quirk.HERD_ALONE_MORALE_PER_H': -5,           // no design value ("miserable alone")
  'endurance.quirk.EASY_KEEPER_FEED': 0.75,                // no design value ("holds condition on less feed")
  'endurance.quirk.EASY_KEEPER_RETENTION': 0.75,           // no design value (idle decay x)
  'endurance.quirk.HARD_KEEPER_FEED': 2,
  'endurance.quirk.HARD_KEEPER_RETENTION': 1.25,           // no design value
  'endurance.quirk.CREW_NUISANCE_REFILL': 0.9,             // no design value (Mouthy / Kicker / Biter at the hold)
  'endurance.quirk.KICKER_WAR': 1.25,                      // no design value ("a Kicker is an asset in war")
  'endurance.quirk.SOURED_GATE_MULT': 1.25,                // no design value ("hates gates": the presentation takes longer)
  'endurance.quirk.SOURED_ABUSE_WHIPS': 10,                // no design value: whips in a week that count as abuse
  'endurance.quirk.SOURED_ABUSE_CHANCE': 0.5,              // no design value
  'endurance.quirk.SOURED_REMOVE_WEEKS': 3,                // no design value ("weeks of light work and bond")
  'endurance.quirk.SOURED_REMOVE_BOND': 3,                 // no design value
  'endurance.quirk.SOURED_LIGHT_LOAD': 4,                  // no design value: a week's load that still counts as light
  'endurance.quirk.DESENSITISE_SESSIONS': 5,               // no design value
  // ── legendary traits (design "Legendary traits") ──
  'endurance.legend.TIRELESS_FLOOR': 15,
  'endurance.legend.BEARER_CARRY': 2,
  'endurance.legend.GHOST_AGGRO_RANGE_M': 5,               // no design value ("do not aggro at range")
  // ── synergies (design "Synergies the game checks for") ──
  'endurance.synergy.BISCUIT_SURGE_MULT': 2,
  'endurance.synergy.BERSERKER_CHARGE': 0.25,
  'endurance.synergy.BERSERKER_BOLT': 0.1,                 // no design value ("can bolt into combat on its own")
  'endurance.synergy.SCHOOLMASTER_SKILL_FLOOR': 30,        // no design value ("ridden well by a low-skill rider")
  // ── inheritance (design "Inheritance rules") ──
  'endurance.inherit.CORE_FROM_DAM': 0.35,
  'endurance.inherit.CORE_FROM_SIRE': 0.35,
  'endurance.inherit.STREAK_CHANCE': 0.6,
  'endurance.inherit.QUIRK_PASS': 0.5,
  'endurance.inherit.QUIRK_PASS_BOTH': 0.9,
  'endurance.inherit.SKILL_PASS': 0.25,                    // no design value (the fifth slot's egg move)
  'endurance.inherit.FOAL_HANDLED_DAYS': 30,               // no design value ("handled daily")
  'endurance.inherit.YEARLING_WILD_DAYS': 90,              // no design value ("left wild")
  // ── conditioning (design "Condition rules") ──
  'endurance.train.GAIN_POINTS': 1.5,                      // no design value: points per effort unit at an empty Condition
  'endurance.train.GAIN_CURVE': 0.48,                      // the last 10 % takes as long as the first 50 % (ER-1's reading)
  'endurance.train.IDLE_DAYS': 3,
  'endurance.train.IDLE_DECAY.endurance': 1,
  'endurance.train.IDLE_DECAY.speed': 0.5,                 // no design value
  'endurance.train.IDLE_DECAY.soundness': 0.1,             // no design value ("far slower")
  'endurance.train.IDLE_DECAY.other': 0,                   // no design value
  'endurance.train.IDLE_FLOOR_SHARE': 0.2,                 // no design value: decay stops at the untrained adult's share
  'endurance.train.REST_KM_LOW': 40,
  'endurance.train.REST_DAYS_LOW': 5,
  'endurance.train.REST_KM_HIGH': 160,
  'endurance.train.REST_DAYS_HIGH': 33,
  'endurance.train.REST_MIN_DAYS': 1,                      // no design value
  'endurance.train.REST_COLLAPSE_DAYS': 60,
  'endurance.train.REST_INJURY_DAYS': 180,
  'endurance.train.HEAL_PER_DAY': 2,                       // no design value ("grades 1-2 heal with rest days")
  'endurance.train.HEAL_MAX_GRADE': 2,
  'endurance.train.PERMANENT_SHARE_GRADE4': 0.25,          // no design value ("4-5 are permanent in part")
  'endurance.train.PERMANENT_SHARE_GRADE5': 0.5,           // no design value
  // ── the weekly load (design "Weekly load") ──
  'endurance.load.WEEK_DAYS': 7,
  'endurance.load.THRESHOLD_BASE': 8,                      // no design value
  'endurance.load.THRESHOLD_PER_HARDINESS': 0.08,          // no design value ("set by Hardiness")
  'endurance.load.THRESHOLD_BASE_DONE': 2,                 // no design value ("and base")
  'endurance.load.TIE_UP_PER_OVER': 0.1,                   // no design value
  'endurance.load.SOUR_PER_OVER': 0.05,                    // no design value
  'endurance.load.INJURY_PER_OVER': 0.03,                  // no design value
  'endurance.load.SWEET_SLOW': 3,
  'endurance.load.SWEET_HARD': 2,
  'endurance.load.SWEET_REST': 2,
  'endurance.load.LAYOFF_DAYS': 7,
  'endurance.load.LAYOFF_HARD_KM': 8,
  'endurance.load.TIE_UP_LAYOFF': 0.2,                     // no design value
  'endurance.load.AFTER_HOLD_KM': 3,
  'endurance.load.TIE_UP_AFTER_HOLD': 0.15,                // no design value
  'endurance.load.RECOVER_PER_DAY': 2,                     // no design value ("turnout recovers weekly load")
  // ── the activities table (design "Activities") ──
  'endurance.activity.LSD.EFFORT_PER_H': 1,                // no design value
  'endurance.activity.LSD.KMH': 10,                        // no design value (walk and trot)
  'endurance.activity.LSD.HOURS_MIN': 1,
  'endurance.activity.LSD.HOURS_MAX': 3,
  'endurance.activity.LSD.GAIN.stamina': 1,                // no design value
  'endurance.activity.LSD.GAIN.recovery': 1,
  'endurance.activity.LSD.BOND_PER_H': 0.1,                // no design value
  'endurance.activity.HILL.EFFORT_PER_H': 2,
  'endurance.activity.HILL.KMH': 8,
  'endurance.activity.HILL.GAIN.stamina': 0.8,
  'endurance.activity.HILL.GAIN.power': 1,
  'endurance.activity.SPRINT.EFFORT_PER_H': 2.5,
  'endurance.activity.SPRINT.KMH': 20,
  'endurance.activity.SPRINT.GAIN.topSpeed': 1,
  'endurance.activity.SPRINT.GAIN.acceleration': 1,
  'endurance.activity.SPRINT.DAMAGE_PER_H': 3,             // no design value ("Soundness damage")
  'endurance.activity.SWIM.EFFORT_PER_H': 1,
  'endurance.activity.SWIM.GAIN.recovery': 1,
  'endurance.activity.SWIM.GAIN.hardiness': 0.5,
  'endurance.activity.SWIM.HOT_HR': 100,                   // no design value ("cold-water risk if the horse is hot")
  'endurance.activity.SWIM.CHILL_RISK': 0.2,               // no design value
  'endurance.activity.DESENS.EFFORT_PER_H': 0.5,
  'endurance.activity.DESENS.GAIN.courage': 1,
  'endurance.activity.DESENS.RUSHED_MORALE': 10,           // no design value ("Morale if rushed")
  'endurance.activity.OBSTACLE.EFFORT_PER_H': 1.5,
  'endurance.activity.OBSTACLE.GAIN.handling': 1,
  'endurance.activity.OBSTACLE.GAIN.wit': 0.5,
  'endurance.activity.OBSTACLE.FALL_PER_H': 0.05,          // no design value ("Falls")
  'endurance.activity.OBSTACLE.FALL_HANDLING_DAMP': 0.5,   // no design value
  'endurance.activity.CAVALRY.EFFORT_PER_H': 2,
  'endurance.activity.CAVALRY.GAIN.power': 0.5,
  'endurance.activity.CAVALRY.GAIN.courage': 0.7,
  'endurance.activity.CAVALRY.GAIN.handling': 0.5,
  'endurance.activity.BIOME.EFFORT_PER_H': 1,
  'endurance.activity.BIOME.KMH': 10,
  'endurance.activity.BIOME.GAIN.wit': 0.3,
  'endurance.activity.GROUND.EFFORT_PER_H': 0.3,
  'endurance.activity.GROUND.BOND_PER_H': 0.2,
  'endurance.activity.GROUND.MORALE_PER_H': 5,
  // ── feeding (design "Feeding") ──
  'endurance.feed.GRAIN_ENERGY': 5,                        // no design value ("grain and oats add Energy")
  'endurance.feed.GRAIN_ACCEL': 0.03,                      // no design value
  'endurance.feed.GRAIN_NERVOUS_WEEKS': 4,                 // no design value ("push temperament toward Nervous")
  'endurance.feed.GRAIN_TIE_UP_MULT': 2,                   // no design value ("raise the tying-up roll after a layoff")
  'endurance.feed.SALT_SWEAT': 0.9,                        // no design value ("keep Hydration retention")
  'endurance.feed.BCS_MIN': 1,
  'endurance.feed.BCS_MAX': 9,
  'endurance.feed.BCS_RACE_LOW': 4,
  'endurance.feed.BCS_RACE_HIGH': 5,
  'endurance.feed.BCS_THIN_LAST_KM': 30,
  'endurance.feed.BCS_THIN_RESERVE': 0,                    // no design value ("no reserve")
  'endurance.feed.BCS_THIN_COST_PER_PT': 0.05,             // no design value
  'endurance.feed.BCS_FAT_HEAT_PER_PT': 0.02,              // no design value ("overheats")
  'endurance.feed.BCS_FAT_SOUND_PER_PT': 0.1,              // no design value ("loads the legs")
  'endurance.feed.BCS_MAINTENANCE': 1,                     // no design value (feed units a week that hold a score)
  'endurance.feed.BCS_PER_UNIT': 0.25,                     // no design value
  'endurance.feed.WORK_PER_EFFORT': 0.1,                   // no design value (feed units a week's effort burns)
  'endurance.feed.BILL_BASE': 1,                           // no design value (gold per feed unit; ER-7 prices it)
  // ── horse skills (design "Horse skills") ──
  'endurance.skill.SLOTS': 4,
  'endurance.skill.ROLL_BASE': 0.1,                        // no design value ("a chance set by Wit")
  'endurance.skill.ROLL_PER_WIT': 0.004,                   // no design value
  'endurance.skill.MILESTONE_KM.0': 100,                   // no design value ("a training milestone")
  'endurance.skill.MILESTONE_KM.1': 500,
  'endurance.skill.MILESTONE_KM.2': 1000,
  'endurance.skill.MILESTONE_KM.3': 2000,
  'endurance.skill.TEACH_DAYS': 7,                         // no design value
  'endurance.skill.TEACH_TRAINER_MIN': 20,                 // no design value (the Trainer line's level)
  'endurance.skill.SECOND_WIND_REFILL': 25,                // no design value
  'endurance.skill.LONG_STRIDE_TROT': 0.05,                // no design value ("lower trot cost")
  'endurance.skill.DRAFT_AUTO_M': 2,
  'endurance.skill.SKID_STOP_BRAKE': 1.5,                  // no design value
  'endurance.skill.CHARGE_IMPACT': 1.25,                   // no design value
  'endurance.skill.HIND_KICK': 1.5,                        // no design value
  'endurance.skill.SELF_RATING_HORSEMANSHIP': 50,          // no design value ("holds pace when the rider is exhausted")
});

let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** The number in force for `key`: the overlay's where one is open, else the default here. */
export function tune(key) {
  const v = overlay && key in overlay ? overlay[key] : HUSBANDRY_TUNABLES[key];
  if (v === undefined) throw new Error(`husbandry tunable ${key} is not declared`);
  return v;
}
/** Run `fn` with `overrides` in force; the overlay closes after, even on a throw. @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in HUSBANDRY_TUNABLES)) throw new Error(`husbandry tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}
