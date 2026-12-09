// @ts-check
// ER-2 (ENDURANCE-PLAN row ER-2): every number of the genome, Mendelian inheritance, mutation, the coats,
// inbreeding, hybrids, gestation, the covering items and the breeding simulator - a third table beside ER-0's
// enduranceTunables.js and ER-1's husbandryTunables.js (neither edited), the same `tune` / `withTune` shape, keys
// `endurance.<family>.<CONST>`. The owner's design values stand as defaults; a number the design never gives is marked.
export const GENETICS_TUNABLES = Object.freeze({
  // ── the genome (design "The genome") ──
  'endurance.gene.LOCI_TOTAL': 45,                          // 33 stat + frame + gait + 8 coat + 2 hidden recessive
  'endurance.gene.STAT_LOCI_PER_STAT': 3,
  'endurance.gene.ALLELE_MAX': 10,
  'endurance.gene.FRAME_CUT_LIGHT': 1,                      // no design value: L=0 M=1 H=2, a pair summing to this or less is light (LL, LM)
  'endurance.gene.FRAME_CUT_HEAVY': 3,                      // no design value: this or more is heavy (MH, HH); LH and MM are medium
  'endurance.gene.RECESSIVE_MIN': 2,                        // the design's "2-4"
  'endurance.gene.RECESSIVE_MAX': 4,
  'endurance.gene.GLASS_LEGS_SOUNDNESS_CAP': 40,
  'endurance.gene.WEAK_WIND_STAMINA_CAP': 40,               // no design value: ER-2's second launch recessive, the same shape as glass legs
  'endurance.gene.FOUNDER_ALLELE_MEAN': 5,                  // no design value: a founder's stat alleles draw around the middle of 0-10
  'endurance.gene.FOUNDER_ALLELE_SPREAD': 2.5,              // no design value
  'endurance.gene.FOUNDER_RECESSIVE_CARRIER': 0.08,         // no design value: a founder's chance of carrying one copy of a bad gene
  'endurance.gene.FOUNDER_MARKER_CHANCE': 0.05,             // no design value: a founder's chance of a silent lineage marker
  'endurance.gene.FOUNDER_AMBLE_FREQ': 0.2,                 // no design value: how common the amble allele is in the wild
  // ── mutation (design "Inheritance and mutation") ──
  'endurance.gene.MUTATION_PER_ALLELE': 0.01,
  'endurance.gene.MUTATION_SHIFT_MIN': 1,
  'endurance.gene.MUTATION_SHIFT_MAX': 3,
  'endurance.gene.MUTATION_WILD_MULT': 2,
  'endurance.gene.MUTATION_SALT_MULT': 4,
  'endurance.gene.SPORT_CHANCE': 0.0002,                    // no design value ("a very rare sport mutation"), per covering
  // ── the coats (design "Coat", 8 loci; the art is COATS1's seven coats, five patterns, three legs) ──
  'endurance.coat.GREY_START_YEARS': 3,                     // no design value: a grey is born its base colour and greys out
  'endurance.coat.GREY_FULL_YEARS': 12,                     // no design value
  'endurance.coat.WHITE_LEGS_CHANCE': 0.35,                 // no design value: white legs under a white-pattern horse
  'endurance.coat.WHITE_LEGS_STOCKING': 0.4,                // no design value: of those, how many reach past the knee
  'endurance.coat.FREQ_E': 0.6,                             // no design value: a founder's allele frequencies, the eight loci
  'endurance.coat.FREQ_A': 0.55,
  'endurance.coat.FREQ_G': 0.05,
  'endurance.coat.FREQ_CR': 0.08,
  'endurance.coat.FREQ_D': 0.12,
  'endurance.coat.FREQ_RN': 0.1,
  'endurance.coat.FREQ_TO': 0.08,
  'endurance.coat.FREQ_O': 0.04,
  // ── inbreeding and outcrossing (design "Inbreeding and outcrossing") ──
  'endurance.inbreed.F_GENERATIONS': 6,
  'endurance.inbreed.F_WARN': 0.125,
  'endurance.inbreed.F_FLAG': 0.25,
  'endurance.inbreed.HARDINESS_PER_F': 40,                  // no design value: points of Hardiness lost per unit of F past F_WARN (5 at F 0.25)
  'endurance.inbreed.FERTILITY_PER_F': 1.2,                 // no design value: the share of fertility lost per unit of F past F_WARN
  'endurance.inbreed.RECESSIVE_PAIR_PER_F': 1.5,            // no design value: the extra chance a carried recessive pairs up, per unit of F
  'endurance.inbreed.SICKLY_PER_F': 1.2,                    // no design value: a sickly foal past F_FLAG
  'endurance.inbreed.HYBRID_VIGOUR': 5,
  'endurance.inbreed.HYBRID_VIGOUR_F_MAX': 0,
  // ── hybrids (design "Hybrids") ──
  'endurance.hybrid.HARDINESS': 10,                         // no design value ("+Hardiness")
  'endurance.hybrid.SOUNDNESS': 10,                         // no design value ("+Soundness")
  'endurance.hybrid.TOP_SPEED': -15,                        // no design value ("lower Top Speed")
  'endurance.hybrid.HEAT': 25,                              // no design value ("heat-tolerant")
  'endurance.hybrid.HINNY_SCALE': 0.7,                      // no design value: a hinny carries the mule's gifts smaller
  // ── gestation and foaling (design "Mares, stallions and foals") ──
  'endurance.gest.HORSE_MONTHS': 11,
  'endurance.gest.RACE_BAN_FROM': 0.666667,                 // the last third
  'endurance.gest.DYSTOCIA_CHANCE': 0.06,                   // no design value ("a dystocia roll")
  'endurance.gest.DYSTOCIA_VET_MULT': 0.25,                 // no design value ("a player Vet present cuts foal and mare loss sharply")
  'endurance.gest.DYSTOCIA_FOAL_LOSS': 0.4,                 // no design value
  'endurance.gest.DYSTOCIA_MARE_LOSS': 0.15,                // no design value
  'endurance.gest.VET_SKILL': 50,                           // the design's Veterinary 50, the same bar ER-0's reading uses
  'endurance.gest.FOAL_WITH_DAM_MONTHS': 12,
  'endurance.gest.MARE_REST_DAYS': 30,                      // no design value: "foals once per cycle" - the rest between coverings, real days
  'endurance.gest.STALLION_SEASON_MARES': 20,
  'endurance.gest.MASH_CONDITION': 10,
  'endurance.gest.GEST_FEED_CONDITION': 5,                  // no design value: "feed and handling during gestation move the start"
  'endurance.gest.WINTER_COLD_ADAPT': 10,                   // no design value: a winter foaling's cold roll
  'endurance.gest.SUMMER_HEAT_ADAPT': 10,                   // no design value: the same for a high-summer foaling
  'endurance.gest.ALTITUDE_ADAPT': 10,                      // no design value: a foaling at altitude
  // ── the covering items (design "The covering") ──
  'endurance.cover.RIBBON_LOCI': 3,
  // ── the breeding simulator (design next step 3) ──
  'endurance.bsim.GENERATIONS': 10,
  'endurance.bsim.FOUNDERS': 24,                            // no design value
  'endurance.bsim.MARES': 12,                               // no design value
  'endurance.bsim.SIRES': 3,                                // no design value
  'endurance.bsim.LINE_KEEP': 1,                            // no design value: the line-breeder keeps one sire and breeds back to him
});

let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** The number in force for `key`: the overlay's where one is open, else the default here. */
export function tune(key) {
  const v = overlay && key in overlay ? overlay[key] : GENETICS_TUNABLES[key];
  if (v === undefined) throw new Error(`genetics tunable ${key} is not declared`);
  return v;
}
/** Run `fn` with `overrides` in force; the overlay closes after, even on a throw. @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in GENETICS_TUNABLES)) throw new Error(`genetics tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}
