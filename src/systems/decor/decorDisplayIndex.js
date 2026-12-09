// @ts-check
// DECOR-B: THE CURATION INDEX READ - vendor/decor-index/decor-index.json (DECOR-A) as the display law
// and the catalogue read it: the fixtures a slot hangs on, keyed by model, and the mountable rows keyed by the item's
// template. A leaf on purpose: the account Worker reads it too (server-account/src/decorDisplay.js judges a hang by
// the same slots), so nothing of the scene or the DOM may enter here.
import DECOR_INDEX from '../../../vendor/decor-index/decor-index.json' with { type: 'json' };

export const DECOR_INDEX_FORMAT = 'tuo-decor-index';
/** The slot kinds a fixture offers and a row asks for (the index's vocabulary). */
export const DISPLAY_SLOT_KINDS = Object.freeze(['weapon', 'shield', 'armour', 'clothing', 'small', 'book', 'any']);
/** The ways a piece is shown (the index's `display`). */
export const DISPLAY_KINDS = Object.freeze(['wall-hook', 'rack', 'stand', 'shelf', 'case', 'floor']);
/** The size bands a slot takes (the catalogue's decorSize bands). */
export const DISPLAY_SIZE_BANDS = Object.freeze(['small', 'medium', 'large']);

const fixturesByModel = new Map();
const entriesByTemplate = new Map();
const entriesById = new Map();
for (const f of DECOR_INDEX.fixtures ?? []) fixturesByModel.set(f.model, f);
for (const e of DECOR_INDEX.entries ?? []) {
  entriesById.set(e.id, e);
  // the first pack wins, as the index itself records (`alsoIn`)
  if (e.item && Number.isSafeInteger(e.item.template) && !entriesByTemplate.has(e.item.template)) entriesByTemplate.set(e.item.template, e);
}

/** The index as vendored (frozen by the reader's callers; never written). */
export const decorIndex = () => DECOR_INDEX;
/** The fixture a model is, or null. */
export const displayFixtureByModel = (model) => fixturesByModel.get(model) ?? null;
/** Every fixture, in the index's order. */
export const displayFixtures = () => DECOR_INDEX.fixtures ?? [];
/** The index row an item template is, or null. */
export const displayEntryByTemplate = (template) => entriesByTemplate.get(template) ?? null;
/** The index row by its id (`item.102`, `flat.207.3`, `model.74226`), or null. */
export const displayEntryById = (id) => entriesById.get(id) ?? null;
/** The counts the index pins (DECOR-A's `counts` block). */
export const decorIndexCounts = () => DECOR_INDEX.counts ?? {};
