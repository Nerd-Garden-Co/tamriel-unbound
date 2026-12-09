// @ts-check
// THE NUMBERS of the order service, one frozen map read by both
// ends (the Rust twin declares the same keys as netlaw.orders.*). Every row is a game rule (G) - the ruleset's,
// never a player setting; the mod's own numbers where it had them (the quality bands, the day steps), the owner's week
// and the fee by tier where it did not.
import { WRIT_OPS_MAX } from '../writLaw.js';
import { MARKET_TAX_PCT, MARKET_PRICE_MAX } from '../marketLaw.js';

export const DAY_S = 86_400;
export const ORDER_TUNABLES = Object.freeze({
  'orders.enabled': 1,                            // the ruleset's own switch under the held id (1 on, 0 off)
  'orders.npc.afterDays': 7,                      // the owner's week: posted this long unclaimed -> the shop's own smith may make it
  'orders.npc.afterDaysOffline': 0,               // offline there is nobody to claim: the smith takes it at once
  'orders.npc.makeDayS': 7200,                    // one of the mod's "days" on the server clock - a game day at the default timescale
  'orders.npc.fee.tier1': 50,                     // the set fee by the piece's material tier (INGOTS 1..7)
  'orders.npc.fee.tier2': 100,
  'orders.npc.fee.tier3': 200,
  'orders.npc.fee.tier4': 400,
  'orders.npc.fee.tier5': 800,
  'orders.npc.fee.tier6': 1600,
  'orders.npc.fee.tier7': 3200,
  'orders.npc.suppliedPct': 60,                   // the fee's share when the buyer supplied the materials
  'orders.npc.materials.markupPct': 160,          // the mod's 1.6 over the inputs' worth when the shop buys them
  'orders.supply.seaDays': 3,                     // inputs through the settlement's demand: the days the shop waits for stock before importing
  'orders.supply.importMarkupPct': 125,           // an import past the wait costs this much of the route price
  'orders.pay.max': MARKET_PRICE_MAX,             // what a buyer may offer a human crafter (a gold at least)
  'orders.tax.pct': MARKET_TAX_PCT,
  'orders.claim.days': 3,                         // a claimant delivers within this, or the claim lapses back to the board
  'orders.claim.lapses.bar': 3,                   // this many lapses in the window bar the crafter
  'orders.claim.lapses.windowDays': 30,
  'orders.claim.barDays': 14,
  'orders.claim.collateralPct': 100,              // of the supplied inputs' worth, posted by the claimant, forfeit at a lapse
  'orders.posts.max': 5,                          // open orders a character posts
  'orders.claims.max': 5,                         // open claims a character holds
  'orders.shop.max': 20,                          // open orders one shop takes ("Sorry, I don't have the capacity...")
  'orders.expire.days': 30,                       // an order no smith can make lapses after this
  'orders.dispute.s': DAY_S,
  'orders.disputeSettle.s': 2 * DAY_S,
  'orders.ops.perHour': WRIT_OPS_MAX,
  'orders.quality.band1': 3,                      // the mod's building-quality cuts
  'orders.quality.band2': 7,
  'orders.quality.band3': 13,
  'orders.quality.band4': 17,
  'orders.maxTier.weapons.1': 2,                  // the mod's metal count per band, on the port's material tiers
  'orders.maxTier.weapons.2': 4,
  'orders.maxTier.weapons.3': 5,
  'orders.maxTier.weapons.4': 6,
  'orders.maxTier.weapons.5': 6,
  'orders.maxTier.armour.1': 4,                   // armour lists three metals more
  'orders.maxTier.armour.2': 6,
  'orders.maxTier.armour.3': 6,
  'orders.maxTier.armour.4': 7,
  'orders.maxTier.armour.5': 7,
  'orders.maxTier.clothing.1': 4,                 // every lawful cloth at every tailor
  'orders.maxTier.clothing.2': 4,
  'orders.maxTier.clothing.3': 4,
  'orders.maxTier.clothing.4': 4,
  'orders.maxTier.clothing.5': 4,
  'orders.days.materialStep.m0': 0,               // the mod's metal step by DFU material index (Iron .. Daedric)
  'orders.days.materialStep.m1': 0,
  'orders.days.materialStep.m2': 1,
  'orders.days.materialStep.m3': 1,
  'orders.days.materialStep.m4': 2,
  'orders.days.materialStep.m5': 2,
  'orders.days.materialStep.m6': 3,
  'orders.days.materialStep.m7': 4,
  'orders.days.materialStep.m8': 5,
  'orders.days.materialStep.m9': 5,
  'orders.days.clothing': 1,                      // a garment: one day
  'orders.hours.today': 13,                       // under this many hours left: "later today"
  'orders.hours.tomorrow': 36,                    // under this: "tomorrow"
});
