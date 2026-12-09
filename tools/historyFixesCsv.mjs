#!/usr/bin/env node
// MB-C (DIRECTIVE 40): Background Question And History Fixes ships its text edits as a C# TextProvider
// (vendor/background-fixes/src/HistoryFixes.cs): `case <id>: return CreateTokens(<formatting>, "line", ...)` over
// the class histories and their answer strings. FallbackTextProvider.CreateTokens (TextProvider.cs:271-284) lays
// each line as a Text token followed by the formatting token, then EndOfRecord - which in the string importer's
// markup is `line[/left]` a line for JustifyLeft and the bare line for Text, `[/end]` last. That is the shape the
// author's other two mods ship as a csv (ClassesRedone_RSC.csv), so this writes the same csv from the source once,
// and test/systems/chargenPacks.test.js re-derives it to prove the vendored csv is the .cs, row for row.
//
//   node tools/historyFixesCsv.mjs vendor/background-fixes/src/HistoryFixes.cs vendor/background-fixes/Text/BackgroundFixes_RSC.csv
import { readFileSync, writeFileSync } from 'node:fs';

import { formatStringTableCsv } from '../src/systems/textManager.js';
import { isMain } from './lib/isMain.mjs';

const MARKUP = Object.freeze({ JustifyLeft: '[/left]', JustifyCenter: '[/center]', NewLine: '[/newline]', Text: '' });

/** Every `case <id>: return CreateTokens(TextFile.Formatting.<f>, "..."...)` of the source, in file order, as
 *  [id, markup] rows. A C# string here holds no escapes (the source carries none), so its text is taken as written. */
export function historyFixesRows(source) {
  const rows = [];
  const re = /case\s+(\d+)\s*:\s*return\s+CreateTokens\(\s*TextFile\.Formatting\.(\w+)\s*,([\s\S]*?)\);/g;
  let m;
  while ((m = re.exec(source))) {
    const id = Number(m[1]);
    const after = MARKUP[m[2]];
    if (after === undefined) throw new Error(`record ${id}: formatting ${m[2]} has no markup`);
    const lines = [...m[3].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((x) => x[1]);
    if (/\\/.test(lines.join(''))) throw new Error(`record ${id}: a C# escape, which this reader does not unescape`);
    rows.push([String(id), lines.map((l) => l + after).join('\n') + '[/end]']);
  }
  return rows;
}

/** The csv the row 06 pack carries. */
export const historyFixesCsv = (source) => formatStringTableCsv(historyFixesRows(source));

if (isMain(import.meta.url)) {
  const [,, src, out] = process.argv;
  if (!src || !out) { console.error('usage: node tools/historyFixesCsv.mjs <HistoryFixes.cs> <out.csv>'); process.exit(2); }
  const csv = historyFixesCsv(readFileSync(src, 'utf8'));
  writeFileSync(out, csv);
  console.log(`${out}: ${historyFixesRows(readFileSync(src, "utf8")).length} rows`);
}
