// @ts-check
// The recipe book law: a book is an item of a tier whose pages ride its payload, a page being one successful craft.
// A re-use re-fills the slots from the Stores and the normal assemble law runs, so a page never guarantees a stat.
// Copying a page costs the pattern's paper; the service validates a re-use against the page.
import TABLE from './tables/craft_books.json' with { type: 'json' };
import { parseGradedKey, gradedKey } from './grades.js';
import { slotsOf, slotOf, fillOk } from './slots.js';
import { STATION_IDS, heldAtOrAbove } from './stations.js';
import { CRAFTABLE_TIERS } from './ladder.js';

/** @typedef {{ id: string, capacity: number, templateIndex: number, name: string, price: number, weight: number, bind: readonly (readonly [string, number])[] }} BookTier */
/** @typedef {{ id: string, pattern: string, fill: Record<string, string>, station: string, finish: string, maker: string|null, rung: string|null }} Page */
/** @typedef {{ tier: string, pages: readonly Page[] }} Book */
/** @typedef {import('./recipeTable.js').CraftRecipeRow} CraftRecipeRow */

/** @type {{ v: number, tiers: BookTier[], paper: { key: string, templateIndex: number, name: string, price: number, by_tier: number[] }, finishes: string[], maker_max: number, tunables: Record<string, string> }} */
const T = /** @type {any} */ (TABLE.CRAFT_BOOKS);

export const CRAFT_BOOKS_VERSION = T.v;
/** The three tiers, smallest first. */
export const BOOK_TIERS = Object.freeze(T.tiers.map((t) => Object.freeze({ ...t, bind: Object.freeze(t.bind.map((b) => Object.freeze(/** @type {[string, number]} */ ([String(b[0]), Number(b[1])])))) })));
export const BOOK_TIER_IDS = Object.freeze(BOOK_TIERS.map((t) => t.id));
/** The most pages any book holds - the wire's list bound (loot.js LOOT_LIST_MAX 64) must reach it. */
export const BOOK_PAGES_MAX = Math.max(...BOOK_TIERS.map((t) => t.capacity));
/** Paper: the Stores key a page is copied with, and its template. */
export const PAPER_KEY = T.paper.key;
export const PAPER_TEMPLATE = T.paper.templateIndex;
export const PAPER_NAME = T.paper.name;
export const PAPER_PRICE = T.paper.price;
export const PAPER_BY_TIER = Object.freeze([...T.paper.by_tier]);
/** The finish words a page may carry (heat.js FINISHES, pinned equal by test - this is a leaf). */
export const PAGE_FINISHES = Object.freeze([...T.finishes]);
export const PAGE_MAKER_MAX = T.maker_max;
export const BOOK_TUNABLES = Object.freeze({ ...T.tunables });
export const PAGE_ID_RE = /^[0-9a-f]{16}$/;
const SLOT_ID_RE = /^[a-z][a-z0-9_-]{0,23}$/;
const PATTERN_ID_RE = /^[a-z0-9][a-z0-9:_-]{0,39}$/;

/** A tier's row by id, or null. */
export const bookTierOf = (/** @type {unknown} */ id) => (typeof id === 'string' ? BOOK_TIERS.find((t) => t.id === id) ?? null : null);
/** A tier by its template, or null. */
export const bookTierOfTemplate = (/** @type {unknown} */ templateIndex) => BOOK_TIERS.find((t) => t.templateIndex === templateIndex) ?? null;
/** How many pages a tier holds (0 for no tier). */
export const bookCapacity = (/** @type {unknown} */ tier) => bookTierOf(tier)?.capacity ?? 0;
/** What binding a book of a tier spends - graded Stores keys at the pattern's counts, like a station's build. */
export const bookBindCost = (/** @type {unknown} */ tier) => bookTierOf(tier)?.bind ?? null;
/** The paper a pattern's page costs to copy: by the pattern's tier (1..7), the table's band. */
export const paperOfPattern = (/** @type {{ tier?: number }|null} */ row) => PAPER_BY_TIER[Math.max(0, Math.min(PAPER_BY_TIER.length - 1, (Number(row?.tier) || 1) - 1))];

/**
 * THE SHAPE OF A PAGE, as the wire and the save carry it (itemFields `pages`): bounded strings, a fill of slot -> graded
 * key, a station word the table knows, a finish word, a maker at most PAGE_MAKER_MAX, a rung on the ladder or none.
 * Shape alone: whether the pattern exists and the fill is the pattern's is pageCheck's, against the row.
 */
export function validPage(/** @type {any} */ p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return false;
  if (typeof p.id !== 'string' || !PAGE_ID_RE.test(p.id)) return false;
  if (typeof p.pattern !== 'string' || !PATTERN_ID_RE.test(p.pattern)) return false;
  if (!p.fill || typeof p.fill !== 'object' || Array.isArray(p.fill)) return false;
  const slots = Object.keys(p.fill);
  if (slots.length > 16) return false;
  for (const s of slots) if (!SLOT_ID_RE.test(s) || typeof p.fill[s] !== 'string' || !parseGradedKey(p.fill[s])) return false;
  if (!STATION_IDS.includes(p.station)) return false;
  if (!PAGE_FINISHES.includes(p.finish)) return false;
  if (p.maker != null && (typeof p.maker !== 'string' || p.maker.length === 0 || p.maker.length > PAGE_MAKER_MAX)) return false;
  if (p.rung != null && !CRAFTABLE_TIERS.includes(p.rung)) return false;
  return true;
}
/** A book's page list: at most the biggest tier's capacity, every page a page, no id twice. */
export function validPages(/** @type {any} */ pages) {
  if (!Array.isArray(pages) || pages.length > BOOK_PAGES_MAX) return false;
  const ids = new Set();
  for (const p of pages) { if (!validPage(p) || ids.has(p.id)) return false; ids.add(p.id); }
  return true;
}
/**
 * THE PAGE A CRAFT WRITES: the act's answer (acts.js craftAct - ok, pattern, fill, station, finish, maker, rung) as a
 * page under `id` (the caller's 16 hex - itemIds.js mintItemId, or the service's). A fill unit's count is not kept: the
 * count is the pattern's. A found piece's unit reads as its make's graded key (recipes.js normalFill laid it on). Null
 * for an answer that is no assembled craft (a refusal, a cold or burned finish, a legacy work with no fill).
 * @param {any} made @param {string} id
 * @returns {Page|null}
 */
export function pageOfMade(made, id) {
  if (!made || made.ok !== true || typeof made.pattern !== 'string' || !made.fill || typeof made.fill !== 'object') return null;
  if (typeof id !== 'string' || !PAGE_ID_RE.test(id)) return null;
  /** @type {Record<string, string>} */
  const fill = {};
  for (const [slot, unit] of Object.entries(made.fill)) {
    const key = unit && typeof unit === 'object' ? unit.key : null;
    const p = parseGradedKey(key);
    if (!p) return null;
    fill[slot] = gradedKey(p.key, p.grade);
  }
  const maker = typeof made.maker === 'string' && made.maker.length > 0 ? made.maker.slice(0, PAGE_MAKER_MAX) : null;
  const page = { id, pattern: made.pattern, fill, station: typeof made.station === 'string' ? made.station : 'hand', finish: PAGE_FINISHES.includes(made.finish) ? made.finish : 'plain', maker, rung: CRAFTABLE_TIERS.includes(made.rung) ? made.rung : null };
  return validPage(page) ? page : null;
}
/**
 * WHETHER A PAGE STANDS AGAINST ITS PATTERN (the service's validation of a re-use): the row must still exist and be an
 * assembly, every required slot of the pattern must be on the page, every page slot one the family has and a key it
 * takes. Null when it stands, else `{ error, slot? }`: `page-shape` not a page; `page-pattern` no such pattern (or one
 * with no fill); `page-slot` a slot the family has not; `page-missing` a required slot absent; `page-kind` a key the
 * slot does not take.
 * @param {CraftRecipeRow|null} row @param {unknown} page
 * @returns {{ error: string, slot?: string }|null}
 */
export function pageCheck(row, page) {
  if (!validPage(page)) return { error: 'page-shape' };
  const p = /** @type {Page} */ (page);
  if (!row || row.id !== p.pattern || !row.family) return { error: 'page-pattern' };
  for (const id of Object.keys(p.fill)) if (!slotOf(row.family, id)) return { error: 'page-slot', slot: id };
  for (const s of slotsOf(row.family) ?? []) {
    const key = p.fill[s.id];
    const need = row.slots[s.id] ?? 0;
    if (key == null) { if (need > 0 && !row.optional.includes(s.id)) return { error: 'page-missing', slot: s.id }; continue; }
    if (!fillOk(s, key)) return { error: 'page-kind', slot: s.id };
  }
  return null;
}
/**
 * THE FILL A RE-USE RUNS WITH: each page slot at the pattern's count under the page's key when the Stores hold it at
 * that grade or better (stations.js heldAtOrAbove - the service charges the better grade standing in), else the BEST
 * grade below it the Stores hold enough of, flagged in `substituted` as [slot, asked, used]; a slot nothing covers
 * keeps the page's key, and the craft refuses it as `fill-short`. `{ fill, substituted }`.
 * @param {CraftRecipeRow} row @param {Page} page @param {(key: string) => number} held
 */
export function refillFromStores(row, page, held) {
  /** @type {Record<string, { key: string, n: number }>} */
  const fill = {};
  /** @type {[string, string, string][]} */
  const substituted = [];
  for (const [slot, key] of Object.entries(page.fill)) {
    const n = Math.max(1, row.slots[slot] ?? 0);
    const p = parseGradedKey(key);
    if (!p) continue;
    let use = key;
    if (heldAtOrAbove(held, key) < n) {
      for (let g = p.grade - 1; g >= 0; g--) {
        const k = gradedKey(p.key, g);
        if (heldAtOrAbove(held, k) >= n) { use = k; break; }
      }
      if (use !== key) substituted.push([slot, key, use]);
    }
    fill[slot] = { key: use, n };
  }
  return { fill, substituted };
}
/** A book with a page written in, or the refusal: `book-tier` no such tier, `book-full` at capacity, `page-dup` the id
 *  is in it already, `page-shape` not a page. `{ ok, pages }` the new list (the old untouched). */
export function bookWrite(/** @type {Book|null} */ book, /** @type {unknown} */ page) {
  const tier = bookTierOf(book?.tier);
  if (!tier) return { error: 'book-tier' };
  if (!validPage(page)) return { error: 'page-shape' };
  const p = /** @type {Page} */ (page);
  const pages = Array.isArray(book?.pages) ? book.pages : [];
  if (pages.some((q) => q.id === p.id)) return { error: 'page-dup' };
  if (pages.length >= tier.capacity) return { error: 'book-full' };
  return { ok: true, pages: Object.freeze([...pages, p]) };
}
/** A book without a page (by id): the new list, or the same when the id is not in it. */
export const bookErase = (/** @type {Book} */ book, /** @type {string} */ id) => Object.freeze((book?.pages ?? []).filter((p) => p.id !== id));
/** A page of a book by id, or null. */
export const pageOf = (/** @type {Book|null} */ book, /** @type {unknown} */ id) => (typeof id === 'string' ? book?.pages?.find((p) => p.id === id) ?? null : null);
/** The pages every book carried lists, each with its book's index: what a station shows ("every book in the inventory lists its pages"). */
export function pagesCarried(/** @type {readonly (Book|null)[]} */ books) {
  /** @type {{ book: number, page: Page }[]} */
  const out = [];
  books.forEach((b, i) => { if (b && bookTierOf(b.tier)) for (const p of b.pages ?? []) if (validPage(p)) out.push({ book: i, page: p }); });
  return out;
}
