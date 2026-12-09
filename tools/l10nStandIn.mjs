#!/usr/bin/env node
// L10N-STANDIN (the owner, 2026-11-14: "ensure all language translations are in game"): THE ENGLISH STANDS IN. Every
// bundled language is offered (systems/localeCatalog.js), so each must cover the English catalog exactly
// (test/systems/l10n1b.test.js). Where no draft has reached a row, this writes the English in its place and records
// the row in `Port_Strings.meta.json` as `english-stand-in` (tools/translate.mjs STAND_IN): the planner owes it every
// run, the in-session door replaces it with the first draft that comes (tools/l10nInSession.mjs), and a person's row
// is never touched. A key the catalog no longer has is dropped, with its record. The table is rewritten in the
// catalog's order and the port's own CSV form.
//
//   node tools/l10nStandIn.mjs [lang ...]     fill (every language with a table by default); prints what each still owes
//   node tools/l10nStandIn.mjs --count        only count the stand-ins each language carries
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseStringTableCsv, formatStringTableCsv } from '../src/systems/textManager.js';
import { hash, STAND_IN } from './translate.mjs';
import { ROOT, draftLanguages } from './l10nInSession.mjs';
import { isMain } from './lib/isMain.mjs';

const TABLE = 'Port_Strings';

/** Fill one language. Answers { filled, dropped, standIns } - the rows written in English now (missing, or drafted
 *  against an English that has since moved), the keys dropped, and how many stand-ins the table carries after. */
export function standIn(code, root = ROOT) {
  const en = parseStringTableCsv(readFileSync(join(root, 'locales/en', `${TABLE}.csv`), 'utf8'));
  const csv = join(root, 'locales', code, `${TABLE}.csv`), metaPath = join(root, 'locales', code, `${TABLE}.meta.json`);
  const rows = new Map(existsSync(csv) ? parseStringTableCsv(readFileSync(csv, 'utf8')) : []);
  const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, 'utf8')) : {};
  const out = [], nextMeta = {};
  let filled = 0;
  for (const [key, english] of en) {
    const have = rows.get(key), m = meta[key];
    // a drafted row whose English has moved since is as owed as a missing one: the English stands in for it too, so the
    // player never reads a translation of a sentence the game no longer says; a person's row (by hand, or edited) stays
    const stale = have !== undefined && m && m.by !== 'human' && m.tr === hash(have) && m.en !== hash(english);
    if (have !== undefined && !stale) { out.push([key, have]); if (m) nextMeta[key] = m; continue; }
    out.push([key, english]);
    nextMeta[key] = { en: hash(english), tr: hash(english), by: STAND_IN };
    filled++;
  }
  const keep = new Set(en.map(([k]) => k));
  const dropped = [...rows.keys()].filter((k) => !keep.has(k));
  writeFileSync(csv, formatStringTableCsv(out));
  writeFileSync(metaPath, `${JSON.stringify(nextMeta, null, 1)}\n`);
  return { filled, dropped, standIns: Object.values(nextMeta).filter((m) => m.by === STAND_IN).length };
}

export const countStandIns = (code, root = ROOT) => {
  const metaPath = join(root, 'locales', code, `${TABLE}.meta.json`);
  const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, 'utf8')) : {};
  return Object.values(meta).filter((m) => m.by === STAND_IN).length;
};

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args[0] === '--count') {
    for (const code of draftLanguages()) console.log(`${code}\t${countStandIns(code)}`);
  } else {
    const langs = args.length ? args : draftLanguages();
    for (const code of langs) {
      const r = standIn(code);
      console.log(`${code}: ${r.filled} rows stand in English now (${r.standIns} in all); ${r.dropped.length} dropped${r.dropped.length ? ` (${r.dropped.slice(0, 5).join(', ')}${r.dropped.length > 5 ? ', ...' : ''})` : ''}`);
    }
  }
}
