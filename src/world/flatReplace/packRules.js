// @ts-check
/// <reference types="vite/client" />
// M2-8: a vendor pack's `FlatRules/*.json` on the layer - the door the three rule packs come through.
//
// Shaped after systems/packTextures.js (the glob is the bundler's, the pure half takes a table so a test can hand
// it a folder) and gated the same way: a pack held or switched off registers nothing and its rules never match.
// The files of one pack are read in NAME ORDER so a modder can split a long table into `10-streets.json`,
// `20-taverns.json` and read the result in that order.
import { readFlatRulePack } from './rules.js';
import { registerFlatRules } from './registry.js';
import { flatPackOn } from './packAuthority.js';
import { PACK_VENDORS, VENDOR_PACKS, modSetting, isModHeld } from '../../systems/modSettings.js';

const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;   // a test's fake window has no Vite - the glob is the bundler's alone
const RULE_FILES = IN_BROWSER
  ? import.meta.glob('../../../vendor/*/FlatRules/*.json', { eager: true, import: 'default' })
  : {};
const PATH = /\/vendor\/([^/]+)\/FlatRules\/([^/]+\.json)$/;

/** a game-class pack's switch is the ruleset's row over the pack's shipped default; only a
 *  player-class pack reads the player's own setting. A held pack is off either way. */
const shippedDefault = (vendor) => VENDOR_PACKS.find((p) => p.name === vendor)?.switch?.default === true;
const packOn = (vendor, ruleset = () => undefined) => !isModHeld(vendor)
  && flatPackOn(vendor, { ruleset, shipped: shippedDefault, player: (v) => modSetting(v, 'Enabled') === true });

/** The files of the vendors named, grouped by pack, each pack's files in name order. Pure over the table. */
export function packRuleFiles(vendors, files) {
  const wanted = new Set(vendors);
  const byPack = new Map();
  for (const [path, json] of Object.entries(files)) {
    const m = PATH.exec(path.replace(/\\/g, '/'));
    if (!m || !wanted.has(m[1])) continue;
    if (!byPack.has(m[1])) byPack.set(m[1], []);
    byPack.get(m[1]).push({ file: m[2], json });
  }
  for (const list of byPack.values()) list.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
  return byPack;
}

/** One pack's files read into rules, with every refusal carried out for the caller to say. */
export function packRules(pack, files) {
  const rules = [];
  const refused = [];
  for (const f of files) {
    const read = readFlatRulePack(f.json, { pack });
    for (const r of read.refused) refused.push(`${f.file}: ${r}`);
    rules.push(...read.rules);
  }
  return { pack, rules, refused };
}

let _installed = 0;
/** One call per boot: every vendored rule pack onto the layer, behind its own switch. Answers the rule count. */
export function installPackFlatRules({ vendors = PACK_VENDORS, files = RULE_FILES, on = packOn } = {}) {
  let n = 0;
  for (const [pack, list] of packRuleFiles(vendors, files)) {
    const { rules, refused } = packRules(pack, list);
    for (const r of refused) console.warn(`[flatReplace] vendor/${pack}/FlatRules/${r}`);
    n += registerFlatRules(pack, rules, () => on(pack));
  }
  _installed = n;
  return n;
}
export const packFlatRulesInstalled = () => _installed;
