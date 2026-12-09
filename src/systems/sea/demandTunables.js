// @ts-check
// every number of settlement demand - the lazy clock, the stock cap, the
// pay curve's defaults, the standings a sale moves, the rumour line, the standing-supply contract, the offline mirror,
// the P2P offers. The content rows (content/trade/*.csv) override the curve per place; these are the floor under them.
// The Rust twin declares the same names in tuo_tunables (netlaw.sea.demand.*).
export const SEA_DEMAND_TUNABLES = Object.freeze({
  // ── the clock (the farming plots' rule: a read settles min(now - updated, cap)) ──
  'seaDemand.settle.capDays': 14,
  'seaDemand.stock.capWeeks': 3,             // a place takes no more than this many weeks of its need
  // ── the pay curve when a row names no curve ──
  'seaDemand.curve.kUnmet': 2,
  'seaDemand.curve.kStocked': 0.5,
  'seaDemand.curve.floor': 0.3,
  'seaDemand.curve.cap': 3,
  // ── what a sale moves ──
  'seaDemand.rep.merchantsUnits': 20,        // The Merchants +1 a 20 units
  'seaDemand.rep.localUnits': 20,            // the place's own faction (a temple's god, a hall's guild) +1 a 20 units
  'seaDemand.rep.crownPerSale': 1,           // the crown's standing +1 a run (DEED_STANDING's scale)
  'seaDemand.renown.units': 100,
  'seaDemand.barter.share': 0.25,            // a buyer that pays in kind pays this share of the gold in his good
  'seaDemand.sale.unitsMax': 1000,
  // ── shortages ──
  'seaDemand.rumour.threshold': 0.6,         // the unmet share past which the region's talk carries the line
  'seaDemand.rumour.ttlMinutes': 10080,      // a week of game minutes
  'seaDemand.contract.share': 0.5,           // the standing-supply contract asks this share of the unmet units
  'seaDemand.contract.days': 7,
  // ── the offline mirror ──
  'seaDemand.mirror.stockSpan': 2,           // the mirror's stock rolls in [0, need x this)
  // ── P2P offers ──
  'seaDemand.offers.max': 20,
  'seaDemand.offers.expiresDays': 7,
});
