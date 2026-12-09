// @ts-check
/// <reference types="vite/client" />
// the three dialogue tables out of vendor/families-of-daggerfall/Text/ - the bundler's raw glob in a browser,
// the clone's files under node - parsed once (greetings.js parseBands).
import { parseBands, TABLES } from './greetings.js';

export const FAMILIES_VENDOR = 'families-of-daggerfall';
const IN_BROWSER = typeof window !== 'undefined' && !!(/** @type {any} */ (import.meta).env);
const RAW = IN_BROWSER ? import.meta.glob('../../../../vendor/families-of-daggerfall/Text/*.csv', { query: '?raw', import: 'default', eager: true }) : null;

/** @type {Record<string, Record<string, string[]>>|null} */
let _tables = null;
/** The tables, read once; `readText(name)` is a test's door (name -> csv text). */
export async function familiesTables(readText = null) {
  if (_tables) return _tables;
  const out = {};
  for (const t of TABLES) {
    let text = '';
    if (readText) text = await readText(t);
    else if (RAW) text = RAW[`../../../../vendor/families-of-daggerfall/Text/${t}.csv`] ?? '';
    else {
      const fs = await import(/* @vite-ignore */ 'node:fs/promises');
      text = await fs.readFile(new URL(`../../../../vendor/families-of-daggerfall/Text/${t}.csv`, import.meta.url), 'utf8');
    }
    out[t] = parseBands(text);
  }
  _tables = out;
  return out;
}
/** Test seam. */
export function _resetFamiliesTables() { _tables = null; }
