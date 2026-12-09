#!/usr/bin/env node
// L10N7c (2026-11-14): THE PICTURES THE CODE DRAWS, for the artist. Every classic IMG a module names as a string, with
// the modules that name it - the candidates for a language's own picture (locales/<tag>/img/<NAME>.png, ui/localeArt.js;
// only the IMG loader consults it, so a CIF or RCI sheet is not a candidate yet). Which of them carry painted English is an artist's eye, not a scan's: the list is the whole set, the
// column `english` a hand mark kept in locales/painted-art.tsv (y, n, or blank for unlooked).
//
//   node tools/l10nPaintedArt.mjs            write locales/painted-art.tsv (marks kept) and print the count
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'locales', 'painted-art.tsv');
const walk = (dir, out = []) => { for (const n of readdirSync(dir)) { const p = join(dir, n); if (statSync(p).isDirectory()) walk(p, out); else if (n.endsWith('.js')) out.push(p); } return out; };

export function paintedArtCandidates(root = ROOT) {
  const names = new Map();
  for (const f of walk(join(root, 'src'))) {
    const text = readFileSync(f, 'utf8');
    for (const m of text.matchAll(/['"`]([A-Z][A-Z0-9_]{3,7}\.IMG)['"`]/g)) {
      const rel = relative(root, f).replace(/\\/g, '/');
      if (!names.has(m[1])) names.set(m[1], new Set());
      names.get(m[1]).add(rel);
    }
  }
  return [...names.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, files]) => ({ name, files: [...files].sort() }));
}

if (isMain(import.meta.url)) {
  const kept = new Map();
  if (existsSync(OUT)) for (const line of readFileSync(OUT, 'utf8').split('\n').slice(1)) { const [name, english] = line.split('\t'); if (name) kept.set(name, english ?? ''); }
  const rows = paintedArtCandidates();
  const text = ['name\tenglish\tdrawn by', ...rows.map((r) => `${r.name}\t${kept.get(r.name) ?? ''}\t${r.files.join(' ')}`)].join('\n') + '\n';
  writeFileSync(OUT, text);
  console.log(`${rows.length} classic pictures the code names - ${OUT}; marked english: ${[...kept.values()].filter((v) => v === 'y').length}`);
}
