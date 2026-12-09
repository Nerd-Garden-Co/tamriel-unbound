// @ts-check
// SEA-H2 (GUILD-SEA-B2 2b.2 "selling to a place"; SEA-H's `openSell` door): THE SUPPLIES COUNTER's words - pure, the
// pins' reading. The buyer's SELL list (npcBuyers.js sellListOf: the hold's goods the place wants, priced by its need)
// as the rows a counter draws, and a press held to what the row sells. The trade window lists pack ITEMS; a hold's
// goods are units of cargo, so the Supplies topic opens this counter (ui/sea/suppliesWindow.js) over the same rows.
import { t } from '../../systems/textManager.js';

export const SUPPLIES_TEXT = Object.freeze({
  title: () => t('sea.supplies.title', 'Supplies'),
  lede: (buyer, place) => t('sea.supplies.lede', '{buyer} of {place}: what the place wants of your hold.', { buyer, place }),
  ledePlace: (place) => t('sea.supplies.ledePlace', '{place}: what the place wants of your hold.', { place }),
  none: () => t('sea.supplies.none', 'Nothing in your hold is wanted here.'),
  words: (have, wanted, each) => t('sea.supplies.words', '{have} aboard - {wanted} wanted at {each} gold each', { have, wanted, each }),
  sellOne: () => t('sea.supplies.sellOne', 'Sell 1'),
  sellAll: (n) => t('sea.supplies.sellAll', 'Sell {n}', { n }),
  leave: () => t('sea.supplies.leave', 'Leave'),
});

/** The counter's standing words over a buyer's list: `{ title, lede, none, rows: [{ good, title, words, sells, canOne, canAll, sellAll }] }`. */
/** @param {{ place?: any, buyer?: string | null, list?: any[] }} [o] */
export function suppliesText({ place, buyer = null, list = [] } = {}) {
  const rows = (Array.isArray(list) ? list : []).map((r) => ({
    good: r.good, title: r.name ?? r.good, words: SUPPLIES_TEXT.words(r.have | 0, r.acceptMax | 0, r.each | 0), sells: r.sells | 0,
    canOne: (r.sells | 0) >= 1, canAll: (r.sells | 0) > 1, sellAll: SUPPLIES_TEXT.sellAll(r.sells | 0),
  }));
  return { title: SUPPLIES_TEXT.title(), lede: buyer ? SUPPLIES_TEXT.lede(buyer, place?.name ?? '') : SUPPLIES_TEXT.ledePlace(place?.name ?? ''), none: SUPPLIES_TEXT.none(), rows };
}

/** A press on a row held to what it sells: `{ good, units }`, or null for a good not listed or nothing to sell. */
export function suppliesPress(list, good, units = 1) {
  const r = (Array.isArray(list) ? list : []).find((x) => x.good === good);
  if (!r || !((r.sells | 0) >= 1)) return null;
  const n = Math.min(r.sells | 0, Number.isFinite(units) ? Math.floor(units) : r.sells | 0);
  return n >= 1 ? { good, units: n } : null;
}
