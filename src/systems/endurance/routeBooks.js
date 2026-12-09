// @ts-check
// ER-5 (design "Route books", "Unknown shortcuts are discoverable and sell as route books"): what a rider learned the
// hard way as a book row for MB-B's books door - the legs ridden, the shortcuts found, the water seen - and what a
// reader learns back. A book is an item: copied, sold, stolen and faked like any other; the price here is a floor
// ER-7 re-prices. Knowledge is a plain record both trees fold the same way.
import { tune } from './raceTunables.js';
import { wayfindingEffects } from './wayfinding.js';

/** @typedef {{ legs: number[], shortcuts: string[], water: number[] }} RouteKnowledge */

/** Nothing known. @returns {RouteKnowledge} */
export const noKnowledge = () => ({ legs: [], shortcuts: [], water: [] });

/** Two knowings folded: every entry once, in order. @param {RouteKnowledge} a @param {RouteKnowledge} b */
export function mergeKnowledge(a, b) {
  const u = (x, y) => [...new Set([...x, ...y])];
  return { legs: u(a.legs, b.legs).sort((p, q) => p - q), shortcuts: u(a.shortcuts, b.shortcuts).sort(), water: u(a.water, b.water).sort((p, q) => p - q) };
}

/** A book written from what the author knows of a course: refused without Map Making at the bar or with too few legs. @param {{ id: string, name: string }} course @param {RouteKnowledge} k @param {{ author: string, techniques: readonly string[], wayfinding: number, title?: string }} w */
export function writeRouteBook(course, k, w) {
  const fx = wayfindingEffects(w.techniques, { wayfinding: w.wayfinding });
  if (!fx.mayWriteBooks) return { ok: false, why: 'map-making', book: null };
  if (k.legs.length < tune('endurance.book.MIN_LEGS')) return { ok: false, why: 'too-few-legs', book: null };
  const price = k.legs.length * tune('endurance.book.PRICE_PER_LEG') + k.shortcuts.length * tune('endurance.book.PRICE_PER_SHORTCUT');
  return {
    ok: true, why: null,
    book: {
      kind: 'route-book', course: course.id, title: w.title ?? `Sketches of ${course.name}`, author: w.author,
      pages: [...k.legs.map((l) => ({ kind: 'leg', leg: l })), ...k.shortcuts.map((s) => ({ kind: 'shortcut', id: s })), ...k.water.map((p) => ({ kind: 'water', point: p }))],
      reveals: { legs: [...k.legs], shortcuts: [...k.shortcuts], water: [...k.water] },
      price,
    },
  };
}

/** What a reader learns: the book's reveals folded into theirs (a forged book reveals whatever it claims - the map is the judge). @param {RouteKnowledge} k @param {{ reveals: RouteKnowledge }} book */
export const readRouteBook = (k, book) => mergeKnowledge(k, book.reveals);

/** Discovery credit: the first to find a shortcut names it; later finders learn it. @param {Record<string, { by: string, name: string }>} ledger */
export function discoverShortcut(ledger, cutId, finder, name) {
  if (ledger[cutId]) return { ledger, first: false, credit: ledger[cutId] };
  const credit = { by: finder, name };
  return { ledger: { ...ledger, [cutId]: credit }, first: true, credit };
}
