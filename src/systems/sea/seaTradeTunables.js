// @ts-check
// every number of the sea arm - the caravans' legs, dwell, purse and
// encounter roll, the goods' sea rows, the demand factor and its offline mirror. The Rust twin declares the same names
// in tuo_tunables (netlaw.sea.*). The land road law's numbers are its own and untouched.
export const SEA_TRADE_TUNABLES = Object.freeze({
  // ── the caravans ──
  'seaTrade.caravan.purseBase': 400,         // a sea trader carries more gold than a peddler: the hold is bigger
  'seaTrade.caravan.purseSpan': 1600,
  'seaTrade.caravan.hoursPerPx': 1.2,        // a leg's hours = the lane's map pixels x this / the kind's speed
  'seaTrade.caravan.legMinHours': 6,
  'seaTrade.caravan.legDefaultPx': 20,       // a lane handed in without roadsteads (a bare pair) sails this far
  'seaTrade.caravan.dwellHours': 12,         // a trade stop outlasts the packets' 600 s: a player has to reach the quay
  'seaTrade.caravan.encounterBase': 0.15,
  'seaTrade.caravan.encounterMin': 0.02,
  'seaTrade.caravan.encounterMax': 0.5,
  'seaTrade.caravan.lotUnits': 12,           // a kind's good is laid in by 1..this units a voyage
  // ── the goods ──
  'seaTrade.goods.rationKg': 2,
  'seaTrade.goods.materialKg': 5,            // the Stores keep no weight; a sea cask of a material weighs this
  'seaTrade.goods.wareBulkKg': 0,            // a ware family sells as the shop's own pieces, never by the cask
  // ── prices ──
  'seaTrade.price.demandMin': 0.4,
  'seaTrade.price.demandMax': 3,
  'seaTrade.price.demandCurve': 0.5,         // k = ((need + 1) / (stock + 1)) ^ curve, clamped
  'seaTrade.price.mirrorStock': 40,          // the offline mirror's day roll: stock in [0, this)
  'seaTrade.price.mirrorNeed': 40,
  'seaTrade.price.mirrorStand': 30,          // a port that makes a good holds this much more; one that wants it needs this much more
});
