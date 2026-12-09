// @ts-check
// CRAFT-C5 (CRAFTING-DESIGN.md "Recipe books"): THE BOOK ITEMS - three templates after the farming block (1390 Journeyman,
// 1391 Master, 1392 Grand; Paper is 1393, profTemplates.js PAPER_TEMPLATE_ROW) on DFU's Book picture, one to a slot,
// carried in the pack; the pages ride the item's `pages` payload (item/itemFields.js) as a map's pixels ride `chart`.
// The law is net/craft/books.js; this is the item over it: the mint, the reading of a book as `{ tier, pages }`, the
// writing back, the books a pack carries, and the blueprint - a Journeyman book with one page at the pattern's default
// fill, which a counter or the market sells and whose page read FINDS the pattern (net/craft/discovery.js).
import { registerCustomTemplates, setItemFields, mintCondition } from '../item/itemTemplates.js';
import { BOOK_TIERS, bookTierOfTemplate, bookTierOf, validPages, pagesCarried, pageOfMade } from '../../net/craft/books.js';
import { resolveRecipe, craftRecipeOf } from '../../net/craft/recipes.js';
import { mintItemId } from '../item/itemIds.js';

/** @typedef {import('../../net/craft/books.js').Book} Book */
/** @typedef {import('../../net/craft/books.js').Page} Page */

export const BOOK_GROUP = 'UselessItems2';
export const BOOK_TEMPLATES = Object.freeze(BOOK_TIERS.map((t) => t.templateIndex));
const row = (/** @type {{ templateIndex: number, name: string, price: number, weight: number }} */ t) => Object.freeze({
  index: t.templateIndex, name: t.name, baseWeight: t.weight, hitPoints: 20, capacityOrTarget: 0, basePrice: t.price, enchantmentPoints: 0, rarity: 9, variants: 0,
  drawOrderOrEffect: 0, isBluntWeapon: false, isLiquid: false, isOneHanded: false, isIngredient: false,
  worldTextureArchive: 209, worldTextureRecord: 2, playerTextureArchive: 209, playerTextureRecord: 2, stackable: false,
});
export const BOOK_ROWS = Object.freeze(BOOK_TIERS.map(row));
registerCustomTemplates([...BOOK_ROWS]);

/** The tier of a book item, or null for no book. */
export const bookTierOfItem = (/** @type {any} */ item) => (item?.group === BOOK_GROUP ? bookTierOfTemplate(item.templateIndex)?.id ?? null : null);
export const isRecipeBook = (/** @type {any} */ item) => bookTierOfItem(item) != null;
/** A fresh book of a tier (no pages), or null for no tier. */
export function mintRecipeBook(/** @type {unknown} */ tier) {
  const t = bookTierOf(tier);
  if (!t) return null;
  return mintCondition(setItemFields({ group: BOOK_GROUP, templateIndex: t.templateIndex, material: 0, flags: 0, variant: 0, stackCount: 1, pages: [] }));
}
/** A book item read as the law's `{ tier, pages }` (pages that are no pages dropped), or null. */
export function bookOfItem(/** @type {any} */ item) {
  const tier = bookTierOfItem(item);
  if (!tier) return null;
  const pages = Array.isArray(item.pages) ? item.pages : [];
  return { tier, pages: validPages(pages) ? pages : [] };
}
/** The pages written back onto the item, in place; false for no book or pages no book holds. */
export function writeBookPages(/** @type {any} */ item, /** @type {readonly Page[]} */ pages) {
  if (!isRecipeBook(item) || !validPages(pages)) return false;
  item.pages = [...pages];
  return true;
}
/** The books a pack carries, each with its index in the list. */
export const booksCarried = (/** @type {readonly any[]} */ items) => (items ?? []).map((it, i) => ({ i, book: bookOfItem(it) })).filter((b) => b.book != null);
/** Every page carried, with the pack index of its book: what a station lists. */
export const pagesInPack = (/** @type {readonly any[]} */ items) => {
  const books = booksCarried(items);
  return pagesCarried(books.map((b) => b.book)).map((p) => ({ book: books[p.book].i, page: p.page }));
};
/**
 * A BLUEPRINT: a Journeyman book holding one page of `pattern` at its default fill (the first legacy recipe's), by hand,
 * Plain, no maker, no rung - the bought schematic. Null for a pattern the table has not or one with no fill.
 * @param {string} pattern @param {(b: Uint8Array<ArrayBuffer>) => Uint8Array} [rand]
 */
export function mintBlueprint(pattern, rand = undefined) {
  const row = craftRecipeOf(pattern);
  if (!row?.family) return null;
  const def = resolveRecipe(row.recipes[0]);
  if (!def?.fill) return null;
  const page = pageOfMade({ ok: true, pattern: row.id, fill: def.fill, station: 'hand', finish: 'plain', maker: null, rung: null }, mintItemId(rand));
  const book = mintRecipeBook('journeyman');
  if (!page || !book) return null;
  book.pages = [page];
  return book;
}
