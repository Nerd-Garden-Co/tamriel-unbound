#!/usr/bin/env node
// L10N-IMPORT (the owner, 2026-11-14: "are you using D:\TUO_Translations_All.md for the translation updates?"): THE
// TRANSLATION TABLE, READ INTO THE DRAFTS DOOR. The owner's Markdown table (one `## Name (Own) - \`code\`` section a
// language, rows `| \`key\` | English | Translation |`) is a snapshot of the catalog as it stood when it was drafted.
// A row is taken only where its English is the catalog's English TODAY - a translation of a sentence the game no
// longer says is not taken, and the English keeps standing in for it (tools/l10nStandIn.mjs) until a fresh draft
// comes. What is taken goes through the one door drafts come in by (tools/l10nInSession.mjs mergeDrafts): checked
// row by row for the English's placeholders, merged in the catalog's order, recorded as the machine's, a person's row
// never replaced.
//
//   node tools/l10nImportTable.mjs <table.md> [lang ...]     import (every language the table and locales/ share by default)
//   node tools/l10nImportTable.mjs <table.md> --list          the languages the table holds and how much of today's catalog each matches
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseStringTableCsv } from '../src/systems/textManager.js';
import { ROOT, draftLanguages, mergeDrafts, owed } from './l10nInSession.mjs';
import { isMain } from './lib/isMain.mjs';

const unescapeCell = (s) => s.replace(/\\\|/g, '|').trim();

/** The table's languages: code -> Map(key -> { en, tr }). */
export function parseTable(text) {
  const out = new Map();
  for (const sec of text.split(/^## /m).slice(1)) {
    const nl = sec.indexOf('\n');
    const head = nl < 0 ? sec : sec.slice(0, nl);
    const code = /`([^`]+)`\s*$/.exec(head)?.[1];
    if (!code) continue;
    const rows = new Map();
    for (const m of sec.matchAll(/^\| `([^`]+)` \| (.*?) \| (.*) \|$/gm)) rows.set(m[1], { en: unescapeCell(m[2]), tr: unescapeCell(m[3]) });
    out.set(code, rows);
  }
  return out;
}

/** The drafts the table can give `langs` today: for each, the owed keys whose English the table matches. */
export function draftsFrom(table, langs, root = ROOT) {
  const en = new Map(parseStringTableCsv(readFileSync(join(root, 'locales/en/Port_Strings.csv'), 'utf8')));
  const owe = owed(root, langs);
  const drafts = {}, skipped = {};
  for (const code of langs) {
    const rows = table.get(code);
    if (!rows) continue;
    const mine = {}; let stale = 0, absent = 0;
    for (const key of Object.keys(owe[code] ?? {})) {
      const r = rows.get(key);
      if (!r) { absent++; continue; }
      if (r.en !== en.get(key) || !r.tr) { stale++; continue; }
      mine[key] = r.tr;
    }
    drafts[code] = mine;
    skipped[code] = { stale, absent };
  }
  return { drafts, skipped };
}

if (isMain(import.meta.url)) {
  const [path, ...rest] = process.argv.slice(2);
  if (!path) { console.error('usage: node tools/l10nImportTable.mjs <table.md> [--list | lang ...]'); process.exit(2); }
  const table = parseTable(readFileSync(path, 'utf8'));
  if (rest[0] === '--list') {
    const en = new Map(parseStringTableCsv(readFileSync(join(ROOT, 'locales/en/Port_Strings.csv'), 'utf8')));
    for (const [code, rows] of table) { let same = 0; for (const [k, v] of en) if (rows.get(k)?.en === v) same++; console.log(`${code}\t${rows.size} rows\t${same} match today's English`); }
    process.exit(0);
  }
  const langs = rest.length ? rest : draftLanguages().filter((c) => table.has(c));
  const { drafts, skipped } = draftsFrom(table, langs);
  const r = mergeDrafts(drafts);
  for (const code of langs) console.log(`${code}: ${r.written[code] ?? 0} taken; left standing in English: ${skipped[code]?.stale ?? 0} whose English moved since the table, ${skipped[code]?.absent ?? 0} newer than it`);
  if (r.refused.length) { console.error(`refused ${r.refused.length}:`); for (const x of r.refused.slice(0, 20)) console.error(`  ${JSON.stringify(x)}`); }
  if (r.kept.length) console.error(`kept (a person's): ${r.kept.length}`);
}
