// @ts-check
// ER-7 (ENDURANCE-PLAN row ER-7): every number of the racing circuit - the nine formats, entry and
// qualification, the season, the ladders and titles, purses, the market, the sinks, the Post, passage, stables and the
// crime loop - a table beside ER-0's enduranceTunables.js (never edited), the same `tune` / `withTune` shape, keys
// `endurance.<family>.<CONST>`. The owner's design values stand as defaults; a number the design never gives is marked.
// every key is G (a rule of the circuit or a price), a ruleset row, never a player's. ENDURANCE-PLAN
// defaults taken here: 3 (the Great Race's PvP arms behind the hold), 5 (a sailing leg is a timed passage), 7 (purses =
// entry fees + city and registry funds), 8 (no tote), 9 (registry founding is ER-3's, guild-founded).
export const CIRCUIT_TUNABLES = Object.freeze({
  // ── the formats (design "Race formats and events") ──
  'endurance.format.PERMADEATH_TIER.street': 0,             // ENDURANCE-PLAN default 2: a sanctioned ladder event is a pull plus rest
  'endurance.format.PERMADEATH_TIER.ld': 0,
  'endurance.format.PERMADEATH_TIER.classic': 0,
  'endurance.format.PERMADEATH_TIER.hundred': 0,
  'endurance.format.PERMADEATH_TIER.staged': 1,
  'endurance.format.PERMADEATH_TIER.grand': 1,
  'endurance.format.PERMADEATH_FORMAT.endurance': -1,       // -1 = the tier's rule; 0 / 1 override it
  'endurance.format.PERMADEATH_FORMAT.staged': -1,
  'endurance.format.PERMADEATH_FORMAT.sail': -1,
  'endurance.format.PERMADEATH_FORMAT.relay': 0,            // no design value: a station horse is a breeder's, under vet cover at every post
  'endurance.format.PERMADEATH_FORMAT.tie': -1,
  'endurance.format.PERMADEATH_FORMAT.match': 0,            // no design value: a bell start over 1-3 km, no gate to fail
  'endurance.format.PERMADEATH_FORMAT.war': 1,
  'endurance.format.PERMADEATH_FORMAT.great': 1,
  'endurance.format.PERMADEATH_FORMAT.courier': 0,          // the open world's own rule, not an event's
  'endurance.format.STRING.endurance': 1,
  'endurance.format.STRING.staged': 1,
  'endurance.format.STRING.grand': 2,                       // "a string of two horses allowed with a crew wagon"
  'endurance.format.STRING.sail': 1,
  'endurance.format.STRING.tie': 1,
  'endurance.format.STRING.match': 1,
  'endurance.format.STRING.war': 1,
  'endurance.format.STRING.great': 2,                       // no design value: the Great Race runs as a grand race
  'endurance.format.STRING.courier': 1,
  'endurance.format.TEAM_RIDERS.tie': 2,
  'endurance.format.RELAY_STATION_KM': 35,
  'endurance.format.RELAY_KM': 1000,
  'endurance.format.MATCH_KM_MIN': 1,
  'endurance.format.MATCH_KM_MAX': 3,
  'endurance.format.MATCH_STAKES_MIN_GOLD': 10,             // no design value ("agreed stakes")
  'endurance.format.WAR_POINTS_PER_DISCIPLINE': 10,         // no design value
  'endurance.format.WAR_DISCIPLINES_TO_PLACE': 3,           // no design value: disciplines ridden before the war ladder counts the day
  'endurance.format.GREAT_RACE_MONTH': 6,                   // Sun's Height: "the Great Race departs Daggerfall"
  'endurance.format.GREAT_RACES_PER_YEAR': 1,
  'endurance.format.SAIL_BC_QUAY_MULT': 2,                  // no design value: "the Alinor Passage weights Best Condition at the quay"
  'endurance.format.SAIL_PORT_GATES': 2,                    // "port gates on each side of the water"
  // ── entry and qualification (design "Entry and qualification") ──
  'endurance.entry.FEE_GOLD.street': 5,                     // no design value
  'endurance.entry.FEE_GOLD.ld': 20,                        // no design value
  'endurance.entry.FEE_GOLD.classic': 50,                   // no design value
  'endurance.entry.FEE_GOLD.hundred': 100,                  // no design value
  'endurance.entry.FEE_GOLD.staged': 250,                   // no design value
  'endurance.entry.FEE_GOLD.grand': 500,                    // no design value
  'endurance.entry.FEE_GOLD_FORMAT.relay': 150,             // no design value: the station horses are the organiser's cost
  'endurance.entry.FEE_GOLD_FORMAT.war': 30,                // no design value
  'endurance.entry.FEE_GOLD_FORMAT.courier': 0,
  'endurance.entry.JUNIOR_LEVEL': 5,                        // no design value ("a sandbox-defined threshold"): under this level a junior
  'endurance.entry.JUNIOR_SPONSOR': 1,                      // a junior rides with a sponsor
  'endurance.entry.HUNDRED_KM': 160,                        // a Hundred's kilometres, the record's own count
  // ── the season (design "The season") ──
  'endurance.season.RANKINGS_CLOSE_MONTH': 11,              // Evening Star
  'endurance.season.BOOKINGS_OPEN_MONTH': 10,               // Sun's Dusk
  'endurance.season.FOALING_FROM_MONTH': 2,                 // First Seed
  'endurance.season.FOALING_TO_MONTH': 3,                   // Rain's Hand
  'endurance.season.CHAMPIONSHIP_MONTH': 9,                 // Frostfall: Best Condition championships
  'endurance.season.MATCH_SEASON_TO_MONTH': 1,              // Sun's Dawn: match-race season in the cities through winter
  'endurance.season.LD_OPEN_MONTH': 2,                      // First Seed: LD and Classic rides open
  'endurance.season.STANDINGS_CARRY': 0,                    // no design value: the share of a closed season's points carried into the next
  // ── the ladders and titles (design "Ladders and titles") ──
  'endurance.ladder.RANKINGS_TOP': 20,                      // no design value
  'endurance.ladder.TIER_WEIGHT.street': 1,                 // no design value ("placings weighted by tier")
  'endurance.ladder.TIER_WEIGHT.ld': 2,                     // no design value
  'endurance.ladder.TIER_WEIGHT.classic': 4,                // no design value
  'endurance.ladder.TIER_WEIGHT.hundred': 8,                // no design value
  'endurance.ladder.TIER_WEIGHT.staged': 12,                // no design value
  'endurance.ladder.TIER_WEIGHT.grand': 20,                 // no design value
  'endurance.ladder.PLACE.1': 10,                           // no design value
  'endurance.ladder.PLACE.2': 6,                            // no design value
  'endurance.ladder.PLACE.3': 4,                            // no design value
  'endurance.ladder.PLACE.finish': 1,                       // no design value ("completions")
  'endurance.ladder.BC_RIDDEN': 5,                          // no design value ("Best Conditions ridden")
  'endurance.ladder.MASTER_BRED': 50,                       // no design value
  'endurance.ladder.FIRST_SPEC': 100,                       // no design value ("first spec breedings")
  'endurance.ladder.REGISTRY_RANK_POINTS': 20,              // no design value: rank 1 earns this, rank N this less N-1
  'endurance.ladder.CLEAN_HOLD': 1,                         // no design value
  'endurance.ladder.COLLAPSE_TREATED': 5,                   // no design value
  'endurance.ladder.HORSE_PASSED': 1,                       // no design value
  'endurance.ladder.ROUTE_PUBLISHED': 5,                    // no design value
  'endurance.ladder.SHORTCUT_DISCOVERED': 10,               // no design value
  'endurance.ladder.GRAND_FINISHED': 20,                    // no design value
  'endurance.ladder.LANDED_FIT': 3,                         // no design value
  'endurance.ladder.VOYAGE_NO_LOSS': 2,                     // no design value
  'endurance.ladder.HORSE_LOST': -10,                       // no design value
  'endurance.ladder.WAR_PVP_WIN': 5,                        // no design value ("cavalry PvP results"; ENDURANCE-PLAN default 3: counted only while the hold is open)
  'endurance.ladder.TITLE.BUCKLE_HUNDREDS': 1,              // Buckle holder: the first Hundred
  'endurance.ladder.TITLE.THOUSAND_MILE_KM': 1609,          // Thousand-Mile Rider: a thousand miles of completions
  'endurance.ladder.TITLE.MASTER_BREEDER_MASTERS': 3,       // no design value
  'endurance.ladder.TITLE.HEAD_OF_CREW_HOLDS': 100,         // no design value
  'endurance.ladder.TITLE.RIDE_VET_TREATED': 10,            // no design value
  'endurance.ladder.TITLE.PATHFINDER_SHORTCUTS': 5,         // no design value
  'endurance.ladder.TITLE.MAPMAKER_ROUTES': 10,             // no design value
  'endurance.ladder.TITLE.HORSEMASTER_LANDED': 50,          // no design value
  'endurance.ladder.TITLE.LANCE_POINTS': 100,               // no design value
  'endurance.ladder.TITLE.CAPTAIN_OF_HORSE_POINTS': 500,    // no design value
  // ── purses (design "Where money comes from"; ENDURANCE-PLAN defaults 7 + 8) ──
  'endurance.purse.ENTRY_TO_PURSE': 1,                      // the share of entry fees that is the purse
  'endurance.purse.CITY_GOLD.street': 20,                   // no design value ("city sponsorship")
  'endurance.purse.CITY_GOLD.ld': 100,                      // no design value
  'endurance.purse.CITY_GOLD.classic': 300,                 // no design value
  'endurance.purse.CITY_GOLD.hundred': 1000,                // no design value
  'endurance.purse.CITY_GOLD.staged': 3000,                 // no design value
  'endurance.purse.CITY_GOLD.grand': 10000,                 // no design value
  'endurance.purse.REGISTRY_FUND_MAX_SHARE': 0.5,           // no design value: a registry's championship fund adds at most this share of the rest
  'endurance.purse.PLACE_SHARE.1': 0.5,                     // no design value
  'endurance.purse.PLACE_SHARE.2': 0.25,                    // no design value
  'endurance.purse.PLACE_SHARE.3': 0.15,                    // no design value
  'endurance.purse.BC_SHARE': 0.1,                          // no design value: the Best Condition prize
  'endurance.purse.SCRATCH_REFUND': 0.5,                    // no design value: a scratch before the start
  'endurance.purse.TOTE_HELD': 1,                           // ENDURANCE-PLAN default 8
  'endurance.purse.STATION_LEG_GOLD': 15,                   // no design value ("paid per leg")
  'endurance.purse.STATION_CLEAN_BONUS_GOLD': 10,           // no design value ("a bonus for every horse that passes its post-leg check")
  // ── the Post (design "Courier runs") ──
  'endurance.post.BASE_GOLD': 5,                            // no design value
  'endurance.post.PER_KM_GOLD': 0.2,                        // no design value
  'endurance.post.WINDOW_MIN_PER_KM': 3,                    // no design value: the delivery window
  'endurance.post.LATE_SHARE': 0.5,                         // no design value: late pays half
  'endurance.post.SEAL_BROKEN_SHARE': 0,                    // a broken seal pays nothing
  'endurance.post.RELAY_ALLOWED': 1,
  'endurance.post.RELAY_SHARE_PER_LEG': 1,                  // no design value: each courier of a relay is paid its legs' share
  'endurance.post.CARGO_KG_MAX': 20,                        // no design value ("light cargo")
  // ── the market (design "Horse sales", "Coverings and leases", "Stud fees") ──
  'endurance.market.SALE_BASE_GOLD': 200,                   // no design value
  'endurance.market.SALE_PER_INDEX': 2,                     // no design value: per point of the line index
  'endurance.market.SALE_PER_TIER_COMPLETION.street': 2,    // no design value
  'endurance.market.SALE_PER_TIER_COMPLETION.ld': 10,       // no design value
  'endurance.market.SALE_PER_TIER_COMPLETION.classic': 40,  // no design value
  'endurance.market.SALE_PER_TIER_COMPLETION.hundred': 150, // no design value
  'endurance.market.SALE_PER_TIER_COMPLETION.staged': 300,  // no design value
  'endurance.market.SALE_PER_TIER_COMPLETION.grand': 800,   // no design value
  'endurance.market.SALE_PER_WIN': 100,                     // no design value
  'endurance.market.SALE_PER_BC': 150,                      // no design value
  'endurance.market.SALE_PER_POTENTIAL_PT': 10,             // no design value: per point of tested mean Potential over the pivot
  'endurance.market.SALE_POTENTIAL_PIVOT': 50,              // no design value
  'endurance.market.UNTESTED_MULT': 0.7,                    // no design value: an untested horse sells on the owner's word
  'endurance.market.WELFARE_PER_PT': 20,                    // no design value: off the price per welfare point
  'endurance.market.AGE_PRIME_TO': 12,                      // no design value
  'endurance.market.AGE_DISCOUNT_PER_YEAR': 0.08,           // no design value
  'endurance.market.AGE_FLOOR_MULT': 0.2,                   // no design value
  'endurance.market.LEASE_MARE_SHARE': 0.3,                 // no design value: a season's lease of a proven mare, of her price
  'endurance.market.LEASE_SEASON_SHARE': 0.5,               // no design value: a Master's season, of his season's fees
  'endurance.market.LEASE_MIN_WEEKS': 4,                    // no design value
  'endurance.market.LEASE_MAX_WEEKS': 52,                   // no design value
  'endurance.market.STUD_REGISTRY_CUT': 0.05,               // no design value ("the registry takes an escrow cut")
  'endurance.market.SALE_REGISTRY_CUT': 0.02,               // no design value: the certificate re-issued to the buyer
  // ── where money goes (design "Where money goes") ──
  'endurance.sink.TRAINER_SESSION_GOLD': 20,                // no design value
  'endurance.sink.TRAINER_TEACH_GOLD': 150,                 // no design value: ER-1's teachSkill over its days
  'endurance.sink.VET_VISIT_GOLD': 30,                      // no design value
  'endurance.sink.VET_GRADE3_GOLD': 120,                    // no design value: the grade-3 treatment
  'endurance.sink.FARRIER_SET_GOLD': 25,                    // no design value
  'endurance.sink.BOOTS_GOLD': 40,                          // no design value
  'endurance.sink.SHOES_LAST_KM': 500,                      // no design value
  'endurance.sink.CREW_NPC_DAY_GOLD': 15,                   // no design value
  'endurance.sink.SADDLE_BASE_GOLD': 80,                    // no design value ("fitted saddles ... the horse's measurements")
  'endurance.sink.SADDLE_PER_KG': 0.2,                      // no design value
  'endurance.sink.ELECTROLYTES_GOLD': 5,                    // no design value
  'endurance.sink.MASH_GOLD': 8,                            // no design value
  'endurance.sink.INSURANCE_RATE': 0.1,                     // no design value: of the horse's value, permadeath events only
  'endurance.sink.INSURANCE_PAYOUT': 0.8,                   // no design value
  'endurance.sink.BUILDING_GOLD.stalls': 300,               // no design value
  'endurance.sink.BUILDING_GOLD.roundPen': 200,             // no design value
  'endurance.sink.BUILDING_GOLD.pond': 500,                 // no design value
  'endurance.sink.BUILDING_GOLD.hillTrack': 400,            // no design value
  'endurance.sink.BUILDING_GOLD.quarantine': 350,           // no design value
  'endurance.sink.BUILDING_UPKEEP.stalls': 10,              // no design value, a month
  'endurance.sink.BUILDING_UPKEEP.roundPen': 5,             // no design value
  'endurance.sink.BUILDING_UPKEEP.pond': 15,                // no design value
  'endurance.sink.BUILDING_UPKEEP.hillTrack': 10,           // no design value
  'endurance.sink.BUILDING_UPKEEP.quarantine': 10,          // no design value
  'endurance.sink.STALL_HORSES': 4,                         // no design value: horses per stalls building
  // ── passage (design "Passage", "Fast ships are cruel ships") ──
  'endurance.passage.PER_HORSE_DAY_GOLD': 10,               // no design value
  'endurance.passage.BARGE_MULT': 1.5,                      // no design value: a horse-barge is a business
  'endurance.passage.CUTTER_MULT': 1,
  'endurance.passage.FERRY_MULT': 0.8,                      // no design value
  'endurance.passage.CHARTER_MULT': 3,                      // no design value: the whole hull, its berths' passage thrice over
  'endurance.passage.RIDER_DAY_GOLD': 4,                    // no design value
  // ── stables as teams (design "Stables as teams") ──
  'endurance.stable.ROSTER_MAX': 20,                        // no design value
  'endurance.stable.FOUNDERS_MIN': 2,                       // no design value
  'endurance.stable.QUARANTINE_DAYS': 14,                   // no design value
  'endurance.stable.SHARED_READ_RANK': 1,                   // no design value: the rank that reads the shared journals and route books
  'endurance.stable.SHARED_WRITE_RANK': 2,                  // no design value
  'endurance.stable.CITY_RACECOURSE_RACES': 3,              // no design value: races sponsored before a city has its racecourse
  'endurance.stable.CITY_QUAY_SEA_RACES': 2,                // no design value
  'endurance.stable.CITY_PRESTIGE_PER_GOLD': 0.01,          // no design value
  // ── the crime loop (design "Crime") ──
  'endurance.crime.WITNESSES_MIN': 1,                       // no design value
  'endurance.crime.SABOTAGE_WITNESSES_MIN': 2,              // no design value
  'endurance.crime.DETECT_MAGIC_AT_GATE': 1,                // "ride vets cast Detect Magic at the gate"
  'endurance.crime.DOPING_DQ': 1,
  'endurance.crime.WAYLAY_PVP_ONLY': 1,                     // ENDURANCE-PLAN default 3
  'endurance.crime.FIXING_HELD_WITH_TOTE': 1,               // ENDURANCE-PLAN default 8
});

let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** The number in force for `key`: the overlay's where one is open, else the default here. */
export function tune(key) {
  const v = overlay && key in overlay ? overlay[key] : CIRCUIT_TUNABLES[key];
  if (v === undefined) throw new Error(`circuit tunable ${key} is not declared`);
  return v;
}
/** Run `fn` with `overrides` in force; the overlay closes after, even on a throw. @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in CIRCUIT_TUNABLES)) throw new Error(`circuit tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}
