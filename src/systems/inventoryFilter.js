// @ts-check
// MB-U: Inventory Filter 1.5 (Asesino), from its IL (vendor/inventory-filter/il): a typed filter over the
// inventory and trade lists - `steel` keeps what names steel, `-steel` what does not, `-steel weapon` both at once, each
// word against the item's long name, its group's name and (in the pack, not at a counter) a recipe's potion name.

import { modSetting } from './modSettings.js';

export const VENDOR = 'inventory-filter';
export const inventoryFilterOn = () => modSetting(VENDOR, 'Enabled') === true;

/** The mod's group names, ItemGroups in DFU's order (IL_0ff6): the port's group word lowercased is the same word. */
export const GROUP_NAMES = Object.freeze([
  'drugs', 'uselessitems1', 'armor', 'weapons', 'magicitems', 'artifacts', 'mensclothing', 'books', 'furniture',
  'uselessitems2', 'religiousitems', 'maps', 'womensclothing', 'paintings', 'gems', 'plantingredients1',
  'plantingredients2', 'creatureingredients1', 'creatureingredients2', 'creatureingredients3',
  'miscellaneousingredients1', 'metalingredients', 'miscellaneousingredients2', 'transportation', 'deeds', 'jewellery',
  'questitems', 'miscitems', 'currency',
]);
export const groupName = (item) => String(item?.group ?? '').toLowerCase();

/** LocalFilterTextBox_OnType (IL_0fc6): the box's text, lowercased, is the filter. */
export const normalizeFilter = (text) => String(text ?? '').toLowerCase();

const contains = (hay, needle) => String(hay ?? '').toLowerCase().includes(needle);

/**
 * ItemPassesFilter (IL_0e20 the pack's, IL_0794 the counter's): every word must hold; a word with a leading dash
 * must not. A recipe (its long name says so) also answers by its potion's name, in the pack alone - the counter's
 * ladder never reads one.
 * @param {{ longName: string, group: string, recipeName?: string|null }} facts
 */
export function itemPassesFilter(facts, filter, { recipes = true } = {}) {
  const f = normalizeFilter(filter);
  if (!f) return true;
  const isRecipe = recipes && contains(facts.longName, 'recipe');
  const recipeName = isRecipe ? (facts.recipeName ?? '') : '';
  for (const raw of f.split(' ')) {
    const word = raw.trim();
    if (!word) continue;
    const negate = raw.startsWith('-');
    const t = negate ? raw.slice(1) : raw;
    const hit = contains(facts.longName, t) || (isRecipe && contains(recipeName, t)) || contains(facts.group, t);
    if (negate ? hit : !hit) return false;
  }
  return true;
}

/**
 * FilterLocalItems / FilterRemoteItems' extra gate over a list the window already narrowed by tab and mode.
 * @template T @param {T[]} items @param {string} filter
 * @param {{ longName: (it: T) => string, recipeName?: (it: T) => string|null, recipes?: boolean }} o
 */
export function filterItems(items, filter, { longName, recipeName = null, recipes = true }) {
  if (!normalizeFilter(filter)) return items;
  return items.filter((it) => itemPassesFilter({ longName: longName(it), group: groupName(it), recipeName: recipeName?.(it) ?? null }, filter, { recipes }));
}

/** The box's keys: a character grows it, Backspace shrinks it, Enter and Escape leave it (OnType / readme 1.2). */
export function filterKey(text, { key, code }) {
  if (code === 'Enter' || code === 'Escape') return { text, typing: false };
  if (code === 'Backspace') return { text: text.slice(0, -1), typing: true };
  if (typeof key === 'string' && key.length === 1 && !/[\r\n]/.test(key)) return { text: text + key, typing: true };
  return { text, typing: true };
}
