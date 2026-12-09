// THE SHIPPED TRADE TABLES into the browser - content/trade/*.csv read raw at build time (the quest pack
// loader's shape, questData.js) and installed once; a refused table is reported, never repaired. BROWSER-ONLY: node reads
// the folder itself (test/sea, tools/seaTradeValidate.mjs).
import { readTradeTables, installTradeTables } from './placeNeeds.js';

const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;   // a test's fake window has no Vite - the glob is the bundler's alone (vendorPacks.js's guard; moduleload_smoke loads every module under node)
const files = IN_BROWSER ? import.meta.glob('../../../content/trade/*.csv', { query: '?raw', import: 'default', eager: true }) : {};

/** Installs the shipped folder; answers the reader's problems (empty when every table stood). */
export function installShippedTradeTables() {
  const named = {};
  for (const [path, text] of Object.entries(files)) named[path.slice(path.lastIndexOf('/') + 1).replace(/\.csv$/, '')] = String(text);
  const r = readTradeTables(named);
  installTradeTables(r.tables);
  for (const p of r.problems) console.warn(`[sea-trade] ${p}`);
  return r.problems;
}
