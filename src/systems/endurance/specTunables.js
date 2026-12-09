// @ts-check
// ER-3 (ENDURANCE-PLAN row ER-3): every number of the secret specs, the discovery feedback, the lore
// breadcrumbs, the journal and treatise, the lines, prestige, Masters, nicks, registries, stud fees, brands, forgery
// and naming - a fourth table beside ER-0/ER-1/ER-2's (none edited), the same `tune` / `withTune` shape, keys
// `endurance.<family>.<CONST>`. The owner's design values stand as defaults; a number the design never gives is marked.
// every key here is G - a ruleset row, never a player's setting; the formulas themselves are not here at all.
export const SPEC_TUNABLES = Object.freeze({
  // ── the five base archetypes (design "Base archetypes") ──
  'endurance.arch.COURSER_SPEED': 75,
  'endurance.arch.DESTRIER_POWER': 75,
  'endurance.arch.PALFREY_RECOVERY': 60,
  'endurance.arch.ROUNCEY_FLOOR': 50,
  'endurance.arch.ROUNCEY_CEILING': 75,
  'endurance.arch.SUMPTER_POWER': 70,
  'endurance.arch.SUMPTER_STAMINA': 60,
  // ── the formula grammar (design "Anatomy of a secret formula") ──
  'endurance.spec.CONDITIONS_MIN': 3,
  'endurance.spec.CONDITIONS_MAX': 5,
  'endurance.spec.PROBABILITY_MIN': 0.3,
  'endurance.spec.PROBABILITY_MAX': 1,
  'endurance.spec.LAUNCH_COUNT': 12,                        // ENDURANCE-PLAN default 6
  'endurance.spec.TREELINE_M': 1800,                        // no design value: "covered above the treeline"
  'endurance.spec.LINE_GENS_MAX': 6,                        // the pedigree tracks six generations
  // ── the glint and the reading (design "Feedback so discovery is not blind") ──
  'endurance.glint.THRESHOLD': 0.6,                         // ENDURANCE-PLAN default 6
  'endurance.glint.READ_SKILL': 30,                         // no design value: Husbandry that reads a glint as "close to something"
  'endurance.glint.KINDS': 3,                               // odd eye, sheen, whorl
  'endurance.reading.FEE_GOLD': 50,                         // no design value: the registry's reading
  'endurance.reading.VET_SKILL': 50,                        // no design value: a Vet at this skill reads the count at the foal's side
  // ── the books (design "Books and skill books") ──
  'endurance.lore.BREADCRUMBS_PER_SPEC': 1,                 // the client carries the design's own first clue; the rest is server-held
  'endurance.lore.BOOK_PRICE_GOLD': 120,                    // no design value: a lore book's header price
  'endurance.journal.COPY_PRICE_GOLD': 200,                 // no design value: "copies sell"
  'endurance.journal.NOTE_MAX': 400,                        // no design value: a note's length
  'endurance.journal.ENTRIES_PER_PAGE': 2,                  // no design value
  'endurance.journal.FORGE_SKILL': 40,                      // no design value: Forgery that makes a copy pass a glance
  'endurance.journal.FORGE_TELL_PER_PT': 0.01,              // no design value: a forgery's tell shrinks a point per skill point
  'endurance.journal.VET_READ_SKILL': 50,                   // no design value: a Vet that reads a forged entry
  'endurance.treatise.SCRIBE_SKILL': 30,                    // no design value: Scribing to copy a treatise
  'endurance.treatise.SCRIBE_DAYS': 3,                      // no design value
  'endurance.treatise.LIVING_PER_TIER': 200,                // "once a spec has 200 living horses"
  'endurance.treatise.TIER_MAX': 3,                         // no design value: how many tiers a living formula grows
  // ── lines and prestige (design "Lines", "Line prestige") ──
  'endurance.line.GENERATIONS': 3,
  'endurance.line.GEN_WEIGHT.1': 1,                         // no design value: a child's placing
  'endurance.line.GEN_WEIGHT.2': 0.5,                       // no design value: a grandchild's
  'endurance.line.GEN_WEIGHT.3': 0.25,                      // no design value
  'endurance.line.KIND_WEIGHT.hundred': 10,                 // no design value: "Hundreds count most"
  'endurance.line.KIND_WEIGHT.classic': 5,                  // no design value
  'endurance.line.KIND_WEIGHT.ld': 3,                       // no design value
  'endurance.line.KIND_WEIGHT.street': 1,                   // no design value
  'endurance.line.KIND_WEIGHT.war': 5,                      // no design value: on the war ladder, not the index
  'endurance.line.PLACE_POINTS.1': 10,                      // no design value
  'endurance.line.PLACE_POINTS.2': 6,                       // no design value
  'endurance.line.PLACE_POINTS.3': 4,                       // no design value
  'endurance.line.PLACE_POINTS.finish': 1,                  // no design value
  'endurance.line.BEST_CONDITION_MULT': 2,
  'endurance.line.NAME_MAX': 24,                            // no design value
  // ── Masters and the Line Profile (design "Masters of the Line and the Line Profile") ──
  'endurance.master.DESCENDANTS': 10,
  'endurance.master.POINTS.1': 16,
  'endurance.master.POINTS.2': 8,
  'endurance.master.POINTS.3': 4,
  'endurance.master.POINTS.4': 2,
  'endurance.master.PROFILE_GENERATIONS': 4,
  // ── nicks (design "Nicks") ──
  'endurance.nick.FOALS': 10,
  'endurance.nick.MARGIN': 1.1,                             // no design value: a cross is a nick when its foals beat the parents' average by this
  // ── registries (design "Registries") ──
  'endurance.registry.REGISTRATION_GOLD': 150,              // no design value: brand + blood test + certificate
  'endurance.registry.BLOOD_TEST_GOLD': 100,                // no design value
  'endurance.registry.READING_IS_BLOOD_TEST': 0,            // no design value: the reading is its own service (1 = bundled)
  'endurance.registry.BAR_MAX': 3,                          // ENDURANCE-PLAN default 9: how many rival lines a registry may bar
  'endurance.registry.MEMBERS_TO_FOUND': 3,                 // no design value: a guild's members present at the founding
  'endurance.registry.INBREED_FLAG': 0.25,                  // the design's F above which the pedigree is flagged
  'endurance.registry.WELFARE_POINTS.collapse': 5,          // no design value
  'endurance.registry.WELFARE_POINTS.pull': 2,              // no design value
  'endurance.registry.WELFARE_POINTS.penalty': 1,           // no design value
  'endurance.registry.WELFARE_FLAG': 10,                    // no design value: points on the public page that flag the horse
  'endurance.registry.WELFARE_DECAY_PER_SEASON': 2,         // no design value
  'endurance.registry.RANKINGS_TOP': 20,                    // no design value
  // ── stud fees and coverings (design "Stud fees and coverings") ──
  'endurance.stud.FEE_MIN_GOLD': 10,                        // no design value
  'endurance.stud.FEE_MAX_GOLD': 50000,                     // no design value
  'endurance.stud.COVERS_PER_SEASON': 20,
  'endurance.stud.BOOKING_DAYS': 30,                        // no design value: a booking's window
  'endurance.stud.ESCROW_SHARE': 1,                         // the whole fee held until the foal is registered
  'endurance.stud.LIVE_FOAL_REFUND': 1,                     // the live-foal guarantee refunds the whole fee
  'endurance.stud.WITNESSES': 1,                            // "a contract with a witness"
  // ── brands and forgery (design "Brands and forgery") ──
  'endurance.brand.READ_SKILL': 40,                         // no design value: a Vet reads an altered brand
  'endurance.brand.ALTER_SKILL': 30,                        // no design value: the thief's hand
  'endurance.brand.ALTER_TELL': 0.5,                        // no design value: an altered brand's tell before the skills
  'endurance.brand.TELL_PER_PT': 0.01,                      // no design value
  'endurance.forge.SKILL': 40,                              // no design value: Forgery that makes a certificate
  'endurance.forge.TELL_PER_PT': 0.01,                      // no design value
  'endurance.forge.BOUNTY_GOLD': 500,                       // no design value: the registry's bounty on a forger
  // ── naming (design "Naming") ──
  'endurance.name.MIN': 2,                                  // no design value
  'endurance.name.MAX': 32,                                 // no design value
  'endurance.name.PREFIX_MAX': 16,                          // no design value
});

let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** The number in force for `key`: the overlay's where one is open, else the default here. */
export function tune(key) {
  const v = overlay && key in overlay ? overlay[key] : SPEC_TUNABLES[key];
  if (v === undefined) throw new Error(`spec tunable ${key} is not declared`);
  return v;
}
/** Run `fn` with `overrides` in force; the overlay closes after, even on a throw. @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in SPEC_TUNABLES)) throw new Error(`spec tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}
