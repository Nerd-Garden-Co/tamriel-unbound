// @ts-check
// ER-6 (ENDURANCE-PLAN row ER-6): every number of the rider's side of the mode - the weight divisions and
// the attributes, the race build rows, magic as doping, the five skill lines, welfare, rider injury and retirement - a
// fifth table beside ER-0's enduranceTunables.js (never edited), the same `tune` / `withTune` shape, keys
// `endurance.<family>.<CONST>`. The owner's design values stand as defaults; a number the design never gives is marked.
// Every key is G under : a ruleset row, never a player setting.
export const RIDER_TUNABLES = Object.freeze({
  // ── the rider's attributes (design "Attributes that matter") ──
  'endurance.rider.DIVISION_KG.feather': 73,
  'endurance.rider.DIVISION_KG.light': 84,                 // no design value (the AERC lightweight / middleweight line)
  'endurance.rider.DIVISION_KG.middle': 96,
  'endurance.rider.TACK_KG': 7,                            // no design value ("with tack")
  'endurance.rider.END_PIVOT': 50,                         // no design value: the rider's Endurance scales the drain as the horse's Stamina does
  'endurance.rider.END_SPAN': 150,                         // no design value
  'endurance.rider.STAMINA_MAX': 100,                      // no design value
  'endurance.rider.SADDLE_DRAIN_PER_H.walk': 2,            // no design value ("20 hours in the saddle")
  'endurance.rider.SADDLE_DRAIN_PER_H.trot': 5,            // no design value ("posting the trot")
  'endurance.rider.SADDLE_DRAIN_PER_H.amble': 3,           // no design value
  'endurance.rider.SADDLE_DRAIN_PER_H.canter': 6,          // no design value
  'endurance.rider.SADDLE_DRAIN_PER_H.gallop': 9,          // no design value
  'endurance.rider.TAIL_DRAIN_PER_KM': 6,                  // no design value ("tailing on climbs")
  'endurance.rider.LEAD_DRAIN_PER_KM': 3,                  // no design value ("dismount and lead")
  'endurance.rider.RECOVER_PER_H_REST': 20,                // no design value (a hold rests the rider too)
  'endurance.rider.TIRED_AT': 40,                          // no design value ("a spent rider misses cues and inputs lag")
  'endurance.rider.CUE_MISS_MAX': 0.5,                     // no design value
  'endurance.rider.INPUT_LAG_MAX_S': 1.5,                  // no design value
  'endurance.rider.DESCENT_FROM_DEG': 10,                  // no design value ("falls on descents")
  'endurance.rider.FALL_PER_DEG': 0.01,                    // no design value
  'endurance.rider.FALL_PER_AGILITY': 0.004,               // no design value
  'endurance.rider.STAY_PER_AGILITY': 0.005,               // no design value ("staying on a bucking green horse")
  'endurance.rider.URGE_BASE': 0.3,                        // no design value ("the urge to Push when a rival passes")
  'endurance.rider.URGE_PER_WILL': 0.003,                  // no design value
  'endurance.rider.HOLD_CRAZY_WILL': 60,                   // no design value ("holding a Crazy horse")
  'endurance.rider.LOAD_BASE': 0.4,                        // no design value ("loading a horse that refuses")
  'endurance.rider.LOAD_PER_STRENGTH': 0.005,              // no design value
  'endurance.rider.HAGGLE_PIVOT': 50,                      // no design value ("crew hiring, stud negotiations, buying passage")
  'endurance.rider.HAGGLE_PER_POINT': 0.002,               // no design value
  'endurance.rider.HAGGLE_MIN': 0.8,                       // no design value
  'endurance.rider.HAGGLE_MAX': 1.2,                       // no design value
  'endurance.rider.PEDIGREE_PER_GEN': 20,                  // no design value ("pedigree reading")
  'endurance.rider.PEDIGREE_MAX_GENS': 6,
  'endurance.rider.REACTION_BASE_S': 1,                    // no design value ("reaction time to spooks and stumbles")
  'endurance.rider.REACTION_PER_SPEED': 0.006,             // no design value
  'endurance.rider.REACTION_MIN_S': 0.3,                   // no design value
  // ── the race build (design "Race and build matter"; the stat deltas are M2-10's rows) ──
  'endurance.build.Breton.BODY_KG': 74,                    // no design value
  'endurance.build.Redguard.BODY_KG': 80,                  // no design value
  'endurance.build.Nord.BODY_KG': 90,                      // no design value ("Nords ... carry weight the horse pays for")
  'endurance.build.DarkElf.BODY_KG': 70,                   // no design value
  'endurance.build.HighElf.BODY_KG': 72,                   // no design value
  'endurance.build.WoodElf.BODY_KG': 60,                   // no design value ("natural featherweights")
  'endurance.build.Khajiit.BODY_KG': 62,                   // no design value ("natural featherweights")
  'endurance.build.Argonian.BODY_KG': 70,                  // no design value
  'endurance.build.Breton.HORSEMANSHIP': 0,
  'endurance.build.Redguard.HORSEMANSHIP': 10,             // no design value ("a Horsemanship bonus from Yokudan horse culture")
  'endurance.build.Nord.HORSEMANSHIP': 0,
  'endurance.build.DarkElf.HORSEMANSHIP': 0,
  'endurance.build.HighElf.HORSEMANSHIP': 0,
  'endurance.build.WoodElf.HORSEMANSHIP': 0,
  'endurance.build.Khajiit.HORSEMANSHIP': 0,
  'endurance.build.Argonian.HORSEMANSHIP': 0,
  'endurance.build.Breton.SWIM_TIER': 0,
  'endurance.build.Redguard.SWIM_TIER': 0,
  'endurance.build.Nord.SWIM_TIER': 0,
  'endurance.build.DarkElf.SWIM_TIER': 0,
  'endurance.build.HighElf.SWIM_TIER': 0,
  'endurance.build.WoodElf.SWIM_TIER': 0,
  'endurance.build.Khajiit.SWIM_TIER': 0,
  'endurance.build.Argonian.SWIM_TIER': 4,
  'endurance.build.ARMOUR_KG.none': 0,
  'endurance.build.ARMOUR_KG.leather': 8,                  // no design value
  'endurance.build.ARMOUR_KG.chain': 18,                   // no design value
  'endurance.build.ARMOUR_KG.plate': 30,                   // no design value ("heavy armour is ... an endurance mistake")
  'endurance.build.KIT_KG': 3,                             // no design value ("body plus armour plus kit")
  // ── magic is doping (design "Magic is doping") ──
  'endurance.doping.CALM_HR_SWING': 0.7,                   // no design value (a Calm narrows the pulse's swing)
  'endurance.doping.CALM_COURAGE': 20,                     // no design value
  'endurance.doping.FORTIFY_POINTS': 10,                   // no design value (a Fortify on one stat)
  'endurance.doping.REGEN_DAMAGE_PER_H': 5,                // no design value (a Regenerate heals Soundness damage)
  'endurance.doping.FEATHER_RIDER_MULT': 0.5,              // no design value (a Feather lightens the rider's load)
  'endurance.doping.DETECT_BASE': 0.6,                     // no design value: Detect Magic at the gate finds a lapsed effect
  'endurance.doping.DETECT_PER_VET': 0.004,                // no design value
  'endurance.doping.TRACE_MIN': 30,                        // no design value (minutes a lapsed effect still shows)
  'endurance.doping.TRACE_CHANCE': 0.5,                    // no design value
  'endurance.doping.POSITIVE_DISQUALIFIES': 1,
  'endurance.doping.REGISTRY_MARK_POINTS': 6,              // no design value ("a registry mark")
  // ── the five skill lines (design "The five skill lines", "Skill books") ──
  'endurance.line.MASTER_AT': 100,
  'endurance.line.HALF_AT': 50,
  'endurance.line.DABBLE_CAP': 20,                         // no design value (the fourth and fifth lines)
  'endurance.line.MASTERED_MAX': 2,
  'endurance.line.HALF_MAX': 1,
  'endurance.line.LEVEL_PER_TECH': 10,                     // no design value: the line level a technique's book needs
  'endurance.line.PRACTICE_USES': 10,
  'endurance.line.GRIND_MIN_BASE': 360,                    // no design value (classic minutes a line point costs by use)
  'endurance.line.GRIND_PER_LEVEL': 0.02,                  // no design value
  'endurance.line.USE_POINTS': 0.1,                        // no design value (line points a use is worth)
  'endurance.line.USE_CURVE': 1,                           // no design value
  'endurance.line.TAILING_HORSE_SAVE': 0.5,                // no design value ("saves horse Energy")
  'endurance.line.LEAD_SOUND_SAVE': 1,                     // no design value ("saves ... Soundness")
  'endurance.line.RACE_OFF_HEART': 10,                     // no design value ("Heart decides it")
  'endurance.line.SNOWY_RIVER_DEG': 15,                    // no design value (the descent the seat makes safe)
  // ── death, injury and welfare (design "Death, injury and welfare") ──
  'endurance.welfare.BREAKDOWN_DAMAGE': 80,
  'endurance.welfare.DESCENT_DEG': 25,                     // no design value ("cliff descents")
  'endurance.welfare.DESCENT_COURAGE': 40,                 // no design value ("without Courage or skill")
  'endurance.welfare.SWIM_HARDINESS': 40,                  // no design value ("swimming on low Hardiness")
  'endurance.welfare.NIGHT_ALONE_RISK': 0.1,               // no design value ("worse at night and alone")
  'endurance.welfare.NEGLECT_BCS': 2,                      // no design value ("body condition falls")
  'endurance.welfare.NEGLECT_DAYS': 14,                    // no design value ("untreated illness")
  'endurance.welfare.TREAT_WINDOW_MIN': 10,
  'endurance.welfare.PERMANENT_LOSS_CHANCE': 0.5,
  'endurance.welfare.PERMANENT_HARDINESS_LOSS': 10,
  'endurance.welfare.TREATER_VET_SKILL': 50,               // no design value ("a player Vet")
  'endurance.welfare.VET_TREAT_SKILL': 50,                 // no design value ("3 needs a Vet")
  'endurance.welfare.VET_HEAL_PER_DAY': 3,                 // no design value
  'endurance.welfare.VET_NEEDED_GRADE': 3,
  'endurance.welfare.POINTS.collapse': 3,                  // no design value ("in the spirit of the FEI's penalty-point system")
  'endurance.welfare.POINTS.lameness-pull': 2,             // no design value
  'endurance.welfare.POINTS.whip': 1,                      // no design value
  'endurance.welfare.POINTS.neglect': 4,                   // no design value
  'endurance.welfare.POINTS.doping': 6,                    // no design value
  'endurance.welfare.BAN_AT': 10,                          // no design value ("a ride ban")
  'endurance.welfare.BAN_DAYS': 60,                        // no design value
  'endurance.welfare.LOSS_AT': 20,                         // no design value ("then loss of sanctioned-race entry")
  'endurance.welfare.LOSS_DAYS': 365,                      // no design value
  'endurance.welfare.POINTS_STAND_DAYS': 365,              // no design value (the FEI's twelve months)
  // ── rider death and injury (design "Rider death and injury") ──
  'endurance.injury.DAYS.kick': 7,
  'endurance.injury.DAYS.fall': 5,
  'endurance.injury.DAYS.shortcut-fall': 10,               // no design value ("falls from a Tier-3 shortcut")
  'endurance.injury.DAYS.drowning': 14,                    // no design value
  'endurance.injury.DAYS.exposure': 7,                     // no design value ("exposure on a Frost Run")
  'endurance.injury.DAYS.bandits': 5,                      // no design value
  'endurance.injury.SHORTCUT_FALL_DEATH': 0.1,             // no design value
  'endurance.injury.DROWN_DEATH': 0.2,                     // no design value
  'endurance.injury.EXPOSURE_DEATH': 0.05,                 // no design value
  'endurance.injury.STAMINA_MULT': 0.5,
  // ── recovery and retirement (design "Recovery and retirement") ──
  'endurance.retire.SCHOOLMASTER_AGE': 15,                 // no design value ("an old schoolmaster")
  'endurance.retire.SCHOOLMASTER_WIT_PER_WEEK': 1,         // no design value
  'endurance.retire.SCHOOLMASTER_SHARE': 0.5,              // no design value (the young horse's Wit climbs toward this share of the old one's)
});

let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** The number in force for `key`: the overlay's where one is open, else the default here. */
export function tune(key) {
  const v = overlay && key in overlay ? overlay[key] : RIDER_TUNABLES[key];
  if (v === undefined) throw new Error(`rider tunable ${key} is not declared`);
  return v;
}
/** Run `fn` with `overrides` in force; the overlay closes after, even on a throw. @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in RIDER_TUNABLES)) throw new Error(`rider tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}
