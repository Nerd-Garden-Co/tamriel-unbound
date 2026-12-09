#!/usr/bin/env node
// M2-8 (DIRECTIVE 42 ruling (g)): the rule packs that ride OUR flat replacer, written from each mod's own facts
// into the port's rule shape (src/world/flatReplace/rules.js) - once, here, never at runtime.
//
// Lively Cities ships a loose table of its own (`FlatReplacements/LivelyCitiesFlatReplacements.json` beside the
// bundle, the shape the Nexus Flat Replacer reads). THE TABLE IS DATA, read as data: its columns are turned into
// the port's words below and nothing of that mod's code is read or ported.
//
//   node tools/m2FlatRules.mjs lively-cities "<extraction>/FlatReplacements/LivelyCitiesFlatReplacements.json" [--write]
//
// Without --write the file is computed and compared with what the tree carries.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFlatRulePack, CUSTOM_PORTRAIT_MIN } from '../src/world/flatReplace/rules.js';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WILD = -1;
/** A column that is `-1`, absent or an empty list means "anywhere" in the table's own words and in ours. */
const anyList = (v) => { const a = (Array.isArray(v) ? v : [v]).filter((n) => Number.isInteger(n) && n !== WILD); return a.length ? a : null; };
const anyOne = (v) => (Number.isInteger(v) && v !== WILD ? [v] : null);

/**
 * One row of a shipped flat-replacement table in the port's rule shape. `UseExactDimensions` is the row's own
 * word for "the replacement draws at its own size"; `FlatPortrait` is a classic CommonFaces record below
 * CUSTOM_PORTRAIT_MIN and the encoded flat whose face the pack ships at or above it, which is the one place that
 * split is decided (apply.js reads the two apart again).
 */
export function ruleFromTableRow(row, pack) {
  const flat = [row.TextureArchive, row.TextureRecord];
  const to = [row.ReplaceTextureArchive ?? flat[0], row.ReplaceTextureRecord ?? flat[1]];
  const quality = Number.isInteger(row.QualityMin) && Number.isInteger(row.QualityMax) && !(row.QualityMin === 1 && row.QualityMax === 20)
    ? [row.QualityMin, row.QualityMax] : null;   // 1..20 is every quality Daggerfall has: not a condition
  const then = { flat: to, size: row.UseExactDimensions ? 'exact' : 'classic' };
  const portrait = Number.isInteger(row.FlatPortrait) && row.FlatPortrait >= 0 ? row.FlatPortrait : null;
  if (portrait != null) {
    if (portrait >= CUSTOM_PORTRAIT_MIN) then.portraitFlat = [Math.trunc(portrait / 1000), portrait % 1000];
    else then.portrait = portrait;
  }
  const when = {};
  const regions = anyList(row.Regions); if (regions) when.regions = regions;
  const factions = anyOne(row.FactionId); if (factions) when.factions = factions;
  const buildings = anyOne(row.BuildingType); if (buildings) when.buildings = buildings;
  if (quality) when.quality = quality;
  return { id: `${pack}.${flat[0]}_${flat[1]}`, flat, ...(Object.keys(when).length ? { when } : {}), then };
}

/** A whole table, with the rows the port cannot carry named (a row that names a LOOSE TEXTURE by file name
 *  instead of an archive record: the port's door is keyed by archive and record, so such a row is reported). */
export function rulesFromTable(rows, { pack, version, title }) {
  const rules = [];
  const skipped = [];
  rows.forEach((row, i) => {
    const named = typeof row.FlatTextureName === 'string' && row.FlatTextureName !== '-1' && row.FlatTextureName !== '';
    if (named) { skipped.push(`row ${i}: "FlatTextureName": "${row.FlatTextureName}" - a loose file name, not an archive record`); return; }
    if (!Number.isInteger(row.TextureArchive) || !Number.isInteger(row.TextureRecord)) { skipped.push(`row ${i}: no TextureArchive/TextureRecord`); return; }
    rules.push(ruleFromTableRow(row, pack));
  });
  return { file: { format: 'tuo-flat-rules', pack, version, title, rules }, skipped };
}

const PACKS = Object.freeze({
  'lively-cities': { version: '1.3.4', title: 'Lively Cities', file: 'FlatRules/10-lively-cities.json' },
});

function main() {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const [pack, src] = args.filter((a) => !a.startsWith('--'));
  const spec = PACKS[pack];
  if (!spec || !src) { console.error(`usage: node tools/m2FlatRules.mjs <${Object.keys(PACKS).join('|')}> "<table>.json" [--write]`); process.exit(2); }
  const rows = JSON.parse(readFileSync(src, 'utf8'));
  const { file, skipped } = rulesFromTable(rows, { pack, version: spec.version, title: spec.title });
  const read = readFlatRulePack(file, { pack });
  if (read.refused.length) { console.error(`the rules this run wrote do not read back:\n  ${read.refused.join('\n  ')}`); process.exit(1); }
  const text = `${JSON.stringify(file, null, 2)}\n`;
  console.log(`${spec.title}: ${rows.length} rows -> ${read.rules.length} rules (${skipped.length} not carried)`);
  for (const s of skipped) console.warn(`  ${s}`);
  const out = join(ROOT, 'vendor', pack, spec.file);
  if (write) { mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, text); console.log(`wrote vendor/${pack}/${spec.file}`); return; }
  if (!existsSync(out)) { console.error(`vendor/${pack}/${spec.file}: missing`); process.exit(1); }
  if (readFileSync(out, 'utf8') !== text) { console.error(`vendor/${pack}/${spec.file}: differs from this run`); process.exit(1); }
  console.log(`the tree carries vendor/${pack}/${spec.file}, as written here`);
}
if (isMain(import.meta.url)) main();
