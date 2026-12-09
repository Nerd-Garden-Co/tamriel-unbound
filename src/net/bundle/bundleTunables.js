// @ts-check
// BUNDLE-B1 (design bundle 2026-11-26, owner Q2/Q4/Q14 2026-11-29: "approved as tunables"; B2 and B3 families added): every number of the
// multiplayer core rules, by the key the Rust registry declares (tuo-contests/src/bundle/tunables.rs, `contests.bundle.*`).
// The spec values stand as defaults; a number the spec never gives is marked (DECISIONS.md section 3).
export const BUNDLE_TUNABLES = Object.freeze({
  // ── hostility (spec 02 sections 2.2, 2.3, 9.1, 9.2, 9.5) ──
  'contests.bundle.hostility.COMBAT_PERSIST_S': 20,
  'contests.bundle.hostility.DISCONNECT_PROXY_S': 20,        // the 20-30 s test range's floor (no spec value)
  'contests.bundle.hostility.CARRIER_DISCONNECT_S': 90,
  'contests.bundle.hostility.CAP_RATIO': 1.5,
  'contests.bundle.hostility.CAP_FLOOR': 10,
  'contests.bundle.hostility.CAP_FLOOR_SMALL': 6,          // the floor while the smallest side is SMALL_SIDE_MAX bodies or fewer; CAP_FLOOR 10 alone let a 4-body side meet 8-10
  'contests.bundle.hostility.SMALL_SIDE_MAX': 6,           // BALANCE-1: a smallest side of this many or fewer takes CAP_FLOOR_SMALL, a larger one CAP_FLOOR (so 3 cannot shrink 30 to 4)
  'contests.bundle.hostility.SIDES_PER_CAMPAIGN': 3,
  'contests.bundle.hostility.UNDERDOG_MIN': 0.3,
  'contests.bundle.hostility.UNDERDOG_MAX': 1,
  'contests.bundle.hostility.UNDERDOG_FULL_RATIO': 4,      // BALANCE-1 (item 5): the field ratio at which the underdog bonus reaches UNDERDOG_MAX; no spec value (B4's 4:1 brief)
  'contests.bundle.hostility.PATRON_COOLDOWN_DAYS': 7,
  // ── medicine + the death tiers (spec 02 sections 4, 9.4; 05 sections 3, 12.1) ──
  'contests.bundle.medicine.BANDAGE_CHANNEL_S': 6,           // no spec value
  'contests.bundle.medicine.BANDAGE_HEAL': 20,               // no spec value
  'contests.bundle.medicine.KNOCKDOWN_DURABILITY': 0.05,
  'contests.bundle.medicine.LETHAL_DURABILITY': 0.1,         // no spec value
  'contests.bundle.medicine.EXHAUST_PER_REVIVE': 0.1,        // no spec value
  'contests.bundle.medicine.EXHAUST_FLOOR': 0.5,             // no spec value
  'contests.bundle.medicine.SOCIAL_CLEAR_S': 10,             // no spec value
  // ── the tithe (spec 03 sections 4, 5, 10.1, 10.2) ──
  'contests.bundle.tithe.TIER_THIN': 0,
  'contests.bundle.tithe.TIER_COMMON': 10,
  'contests.bundle.tithe.TIER_HONORED': 15,
  'contests.bundle.tithe.TIER_RICH': 20,
  'contests.bundle.tithe.TIER_CHAMPION': 30,
  'contests.bundle.tithe.REPEAT_1': 1,
  'contests.bundle.tithe.REPEAT_2': 0.4,
  'contests.bundle.tithe.REPEAT_3': 0.1,
  'contests.bundle.tithe.REPEAT_4': 0,
  'contests.bundle.tithe.CONTESTED_FLOOR': 0.1,
  'contests.bundle.tithe.RICH_CARRIER_UNITS': 20,
  'contests.bundle.tithe.DROP_SHARE': 0.5,
  'contests.bundle.tithe.DROP_EXPIRY_S': 300,
  'contests.bundle.tithe.CRATE_CHANNEL_S': 15,
  'contests.bundle.tithe.REPEAT_WINDOW_H': 24,               // BUNDLE-B2-2 (spec 03 section 4: a rolling 24 h)
  'contests.bundle.tithe.CARRY_CAP': 60,                     // BUNDLE-B2-3: no spec value ("capacity configured")
  'contests.bundle.tithe.CLAIM_DELAY_S': 3,                  // no spec value ("a published short access delay")
  'contests.bundle.tithe.DEPOSIT_CHANNEL_S': 5,              // BUNDLE-B2-4: no spec value ("a short uninterrupted channel")
  'contests.bundle.tithe.CRATE_EVERY_MIN': 10,               // no spec value ("periodic")
  'contests.bundle.tithe.ANCHORS': 3,
  'contests.bundle.tithe.ANCHOR_DAMAGE_MAX': 100,            // no spec value ("bounded integer units")
  // ── the patrons and the calamities (spec 03 section 6; 01 section 4) - BUNDLE-B2-5 ──
  'contests.bundle.patron.ACT_MIN': 5,
  'contests.bundle.patron.ACT_MAX': 30,
  'contests.bundle.patron.OBJECTIVE_BUDGET': 100,            // no spec value ("fixed and published")
  'contests.bundle.patron.MAX_CREDIT': 50,                   // no spec value ("maximum credit per player/objective/campaign")
  'contests.bundle.patron.OBJECTIVE_COOLDOWN_MIN': 10,       // no spec value ("unique operation and cooldown")
  'contests.bundle.patron.MIN_PARTICIPATION': 3,             // no spec value ("minimum validated participation")
  'contests.bundle.patron.LURE_DELAY_S': 60,                 // no spec value ("delayed approximate coordinate circle")
  'contests.bundle.patron.LURE_R_M': 300,                    // no spec value
  'contests.bundle.patron.RELIEF_SHARE': 0.5,                // no spec value ("relief jobs" from the regional faucet)
  // ── the Eternal Gauntlet (Living World v2 section 2; owner Q13: keep all formats) - BUNDLE-B2-6 ──
  'contests.bundle.gauntlet.ACT_WAVES': 5,
  'contests.bundle.gauntlet.CHAPTER_WAVES': 10,
  'contests.bundle.gauntlet.PARTY_MAX': 4,
  'contests.bundle.gauntlet.CURATED_FROM': 50,
  'contests.bundle.gauntlet.FOES_MAX': 8,                    // no spec value
  'contests.bundle.gauntlet.CHECKPOINT_BASE': 100,           // no spec value ("base payout per checkpoint")
  'contests.bundle.gauntlet.WEEKLY_CAP': 5,                  // no spec value ("a practical weekly cap")
  'contests.bundle.gauntlet.DECLINE': 0.5,                   // no spec value ("declining incremental payouts")
  'contests.bundle.gauntlet.SILENCE_S': 6,                   // no spec value ("short and telegraphed")
  // ── world boss v2 part 1 (REGION-BOSSES-DESIGN.md section 15 rows 1, 2, 11; owner Q11: layer) - BUNDLE-B2-7 ──
  'contests.rboss.V2_CLOCK': 0,
  'contests.rboss.V2_QUIET': 0,
  'contests.rboss.V2_PRESSURE_MIN_X': 0.5,
  'contests.rboss.V2_PRESSURE_MAX_X': 2,
  'contests.rboss.V2_OFFSET_MS': 3600000,
  'contests.rboss.V2_OMEN_R': 400,
  'contests.rboss.V2_FALSE_POS': 0.3,
  'contests.rboss.V2_MANIFEST_MS': 7200000,
  'contests.rboss.V2_THRESHOLD': 100,                        // no spec value ("a threshold")
  'contests.rboss.V2_CATCHUP_CAP': 3,                        // no spec value ("downtime catch-up capped")
  'contests.rboss.V2_RUMOUR_H': 6,                           // no spec value ("a timer of hours")
  'contests.rboss.V2_DECOY_X': 3,                            // no spec value (how far a false circle sits, in OMEN_R)
  // ── world boss v2 part 2 (REGION-BOSSES-DESIGN.md section 15 rows 3-8, 13, 14) - BUNDLE-B3-7 ──
  'contests.rboss.V2_FLIGHT': 0,
  'contests.rboss.V2_FLEE_AT': 0.35,
  'contests.rboss.V2_FLIGHTS_MAX': 2,
  'contests.rboss.V2_LAIR_SPEED_X': 1.5,
  'contests.rboss.V2_SCALE': 0,
  'contests.rboss.V2_SUBLINEAR': 0.85,
  'contests.rboss.V2_PER_PLAYERS': 10,
  'contests.rboss.V2_SPLIT_AT': 150,
  'contests.rboss.V2_PARTS_MIN': 2,
  'contests.rboss.V2_PARTS_MAX': 5,
  'contests.rboss.V2_HARVEST': 0,
  'contests.rboss.V2_HARVEST_MS': 600000,
  'contests.rboss.V2_BEACON_MS': 90000,
  'contests.rboss.V2_BUDGET': 0,
  'contests.rboss.V2_BUDGET_T1': 1000,                     // no spec value ("a fixed reward budget by tier")
  'contests.rboss.V2_BUDGET_T2': 2000,                     // no spec value
  'contests.rboss.V2_DECAY_1': 1,
  'contests.rboss.V2_DECAY_2': 0.6,
  'contests.rboss.V2_DECAY_3': 0.3,
  'contests.rboss.V2_DECAY_4': 0.1,
  'contests.rboss.V2_DECAY_WINDOW_H': 24,
  'contests.rboss.V2_CHRONICLE_DELAY_H': 24,
  'contests.rboss.V2_SPOILS': 0,
  'contests.rboss.V2_ENRAGE_WORLD': 0,
  // ── the campaign clock (spec 04 sections 3, 5, 6) ──
  'contests.bundle.campaign.OMEN_MIN': 20,
  'contests.bundle.campaign.FRACTURE_MIN': 10,
  'contests.bundle.campaign.BLOODLETTING_MIN': 45,
  'contests.bundle.campaign.RECKONING_MIN': 10,
  'contests.bundle.campaign.AFTERMATH_MIN_H': 6,
  'contests.bundle.campaign.AFTERMATH_MAX_H': 24,
  'contests.bundle.campaign.QUOTA_MIN': 300,
  'contests.bundle.campaign.QUOTA_PER_FORECAST': 15,
  'contests.bundle.campaign.S_SEALED': 1,
  'contests.bundle.campaign.S_UNSTABLE': 0.75,
  'contests.bundle.campaign.S_MINOR': 0.4,
  'contests.bundle.campaign.INCURSION_AT_MIN': 20,
  'contests.bundle.campaign.INCURSION_WARN_MIN': 5,
  'contests.bundle.campaign.WINDOW_EVERY_H': 8,              // BUNDLE-B2-1: rotating regional windows (no spec value)
  'contests.bundle.campaign.WINDOW_ROTATE_H': 1,             // no spec value
  // ── the march parcels (spec 05 sections 4-7, 9) ──
  'contests.bundle.parcel.HOLD_MIN': 5,
  'contests.bundle.parcel.OCCUPATION_MIN': 15,
  'contests.bundle.parcel.RECONTEST_H': 2,
  'contests.bundle.parcel.NOTICE_MIN_H': 24,
  'contests.bundle.parcel.NOTICE_MAX_H': 48,
  'contests.bundle.parcel.INFLUENCE_PUSH_MIN': 45,
  'contests.bundle.parcel.MERC_ATTACKER': 0.5,
  'contests.bundle.parcel.MERC_DEFENDER': 0.2,
  'contests.bundle.parcel.ORG_COOLDOWN_H': 72,
  'contests.bundle.parcel.WARS_PER_DAY_OFFENSIVE': 1,
  'contests.bundle.parcel.WARS_PER_DAY_DEFENSIVE': 1,
  'contests.bundle.parcel.ADM_MIN': 1,
  'contests.bundle.parcel.ADM_MAX': 3,
  'contests.bundle.parcel.UPKEEP_K': 0.15,
  'contests.bundle.parcel.SEASON_PERIOD_H': 2,
  'contests.bundle.parcel.SEASON_PTS_1': 3,
  'contests.bundle.parcel.SEASON_PTS_2': 2,
  'contests.bundle.parcel.SEASON_PTS_3': 1,
  'contests.bundle.parcel.MARCH_ON': 0,                      // BUNDLE-B3-1: the march-parcel kind (0 = town seats alone)
  'contests.bundle.parcel.WINDOW_CHANGE_DELAY_H': 24,        // no spec value ("changes delayed")
  'contests.bundle.parcel.WINDOWS_PER_WEEK': 3,              // no spec value ("multiple weekly windows")
  'contests.bundle.parcel.OVERTIME_MAX_MIN': 30,             // no spec value ("the timer extends")
  'contests.bundle.parcel.BOND_FORFEIT_SHARE': 0.5,          // no spec value ("configured bond share")
  'contests.bundle.parcel.ADM_ACTIVITY_UNIT': 375,           // BUNDLE-B3-2: no spec value (verified activity per +1.0 of ADM): was 500, under which 250 acts a member-week stayed `shell`
  'contests.bundle.parcel.ADM_DECAY_WEEKLY': 0.5,            // no spec value ("decays weekly")
  'contests.bundle.parcel.UPKEEP_CAP_X': 4,                  // no spec value ("cap to prevent extreme maintenance burden")
  'contests.bundle.parcel.UPKEEP_GRACE_DAYS': 3,             // no spec value ("upkeep grace")
  'contests.bundle.parcel.RECLAIM_DAYS': 7,                  // no spec value ("notice, grace and property recovery")
  // ── the wartime economy (spec 05 sections 8, 10-12) ──
  'contests.bundle.economy.RATION_PER_DAY': 3,
  'contests.bundle.economy.SIEGE_RATION_PER_DAY': 6,
  'contests.bundle.economy.CATCHUP_CAP_DAYS': 3,             // no spec value
  'contests.bundle.economy.SECURE_SHARE': 0.5,
  'contests.bundle.economy.REVERT_MIN': 30,
  'contests.bundle.economy.MAKER_SHARE': 0.2,
  'contests.bundle.economy.DELIVERER_SHARE': 0.8,
  'contests.bundle.economy.STRUCTURES_ON': 0,                // BUNDLE-B3-3: the 11 x 4 structure table (0 = fort.rs tiers alone)
  'contests.bundle.economy.REPAIR_RATE_CAP': 0.1,            // no spec value ("rate caps")
  'contests.bundle.economy.DECAY_PER_DAY': 0.05,             // no spec value ("bounded rates")
  'contests.bundle.economy.CONTRACTS_ON': 0,                 // BUNDLE-B3-4: the DRAFT..SETTLED machine (0 = writs alone)
  'contests.bundle.economy.COLLATERAL_MAX_RATIO': 1.15,      // GUILD-SEA-PLAN SEA_COLLATERAL_MAX precedent (spec: "max ratio/limits")
  'contests.bundle.economy.CONTRACT_FEE_RATE': 0.02,         // no spec value ("record fee")
  'contests.bundle.economy.CONTRACT_EXPIRY_H': 72,           // no spec value
  'contests.bundle.economy.LOGISTICS_ON': 0,                 // BUNDLE-B3-5: manifests + exposure + consent (0 = wagons alone)
  'contests.bundle.economy.PACK_SPEED_X': 0.6,               // no spec value ("heavily slow the carrier")
  'contests.bundle.economy.WAGON_SPEED_X': 0.5,              // no spec value
  'contests.bundle.economy.RISK_TIER_LEAGUES': 10,           // no spec value ("distance-scaled risk tiers")
  'contests.bundle.economy.CONVOY_CONSENT_MIN': 30,          // no spec value ("event-scoped")
  'contests.bundle.economy.CONVOY_VOLUME_M': 300,            // no spec value ("a bounded volume")
  'contests.bundle.economy.GOVERNANCE_ON': 0,                // BUNDLE-B3-6: approvals/succession/audit (0 = single approver)
  'contests.bundle.economy.APPROVALS_EXPIRE_H': 48,          // no spec value
  'contests.bundle.economy.HIGH_RISK_DELAY_H': 24,           // no spec value ("delayed high-risk changes")
  'contests.bundle.economy.MEMBERSHIP_SNAPSHOT_H': 24,       // no spec value ("effective dates prevent switching")
  'contests.bundle.economy.EVAC_DELAY_H': 24,                // no spec value ("after delay")
  'contests.bundle.economy.EVAC_FEE_RATE': 0.05,             // no spec value ("bounded fee")
  'contests.bundle.economy.EVAC_DEADLINE_H': 72,             // no spec value
  'contests.bundle.economy.RECONCILE_ON': 0,                 // BUNDLE-B3-9: the interval report + gazette (0 = staff census alone)
  'contests.bundle.economy.RECONCILE_PERIOD_H': 24,          // no spec value
  'contests.bundle.economy.REGION_FAUCET_CAP': 2000,         // no spec value ("faucet caps per region per period")
  'contests.bundle.economy.GAZETTE_DELAY_H': 24,             // no spec value ("delayed aggregated in-world gazette")
  // ── the three festivals (Lore Puzzles: the Ninth Lantern, the Counterfeit Manifest; Living World v2: Letters) - BUNDLE-B3-8 ──
  'contests.bundle.festival.FESTIVALS_ON': 0,                // 0 = the WITCH1 festival law alone
  'contests.bundle.festival.LANTERNS': 8,
  'contests.bundle.festival.RELIGHT_WAIT_S': 30,             // no spec value ("relight after a short wait")
  'contests.bundle.festival.COUPLETS_PER_DIVINE': 3,
  'contests.bundle.festival.TOLL_RATE': 0.05,
  'contests.bundle.festival.TOLL_CAP': 50,
  'contests.bundle.festival.PAY_PER_LEAGUE': 10,
  'contests.bundle.festival.PAY_RATE': 0.02,
  'contests.bundle.festival.FAUCET_CAP': 1000,               // no spec value ("the festival faucet's published cap")
  'contests.bundle.festival.AUDIT_BOUNTY': 100,              // no spec value
  'contests.bundle.festival.LETTERS_PER_DAY': 3,             // no spec value ("repeatable personal correspondence commission")
  'contests.bundle.festival.LETTER_PAY': 25,                 // no spec value
  'contests.bundle.festival.ESCORT_PAY': 50,                 // no spec value ("safe road escorts")
  'contests.bundle.festival.REPAIR_RUSH_MIN': 20,            // no spec value ("route repair rushes")
  'contests.bundle.festival.DISCOUNT_MAX': 1,                // "no stackable discounts"
  // ── the B4 balance harness's own field (BUILD-PLAN `### B4`) - BUNDLE-B4a; no spec value on any row: these are
  //    the modelled fight the pins measure the laws over, not rules the game plays by ──
  'contests.bundle.balance.SIDE_BASE': 20,                   // the underdog's bodies in the brief's 20v20 field
  'contests.bundle.balance.RING_ALTS': 5,
  'contests.bundle.balance.RING_HOLDINGS': 1,
  'contests.bundle.balance.HONEST_VALUE': 500,               // what one person fighting the objective credits
  'contests.bundle.balance.OBJECTIVE_BUDGET': 1000,
  'contests.bundle.balance.UPKEEP_BASE': 100,
  'contests.bundle.balance.HEAL_WEIGHT': 1,                  // a heal weighs as a hit until the owner says otherwise
  'contests.bundle.balance.FAIR_BAND': 0.15,
  'contests.bundle.balance.WEEK_ACTIVITY': 250,              // verified acts per member per week
  // ── accessibility (BUILD-PLAN `### B4` "reduced flashing, colour-independent risk icons") - BUNDLE-B4a ──
  'contests.bundle.a11y.FLASH_HZ_CAP': 3,                    // the general flash threshold, WCAG 2.3.1 - G, the realm's
  'contests.bundle.a11y.FLASH_HZ_REDUCED': 0,                // what a player's own reduction leaves: a still picture
  'contests.bundle.a11y.GREY_GAP_MIN': 0.08,                 // no spec value: the luminance step a palette must keep
  'contests.bundle.a11y.TEXT_SCALE_MIN': 0.75,
  'contests.bundle.a11y.TEXT_SCALE_MAX': 2,
});

/** A scoped overlay (the tests and the pins open a layer the way a server ruleset's override does on the Rust registry). */
let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** The number in force for `key`: the overlay's where one is open, else the default here (the JS keeps the defaults). */
export function tune(key) {
  const v = overlay && key in overlay ? overlay[key] : BUNDLE_TUNABLES[key];
  if (v === undefined) throw new Error(`bundle tunable ${key} is not declared`);
  return v;
}
/** Run `fn` with `overrides` in force (every key must be declared); the overlay closes after, even on a throw. @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in BUNDLE_TUNABLES)) throw new Error(`bundle tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}
