#!/usr/bin/env node
// MB-L1 (DIRECTIVE 41): write vendor/tempered-interiors/rw-palette.json from the kit catalogue (kits.js rwPalette) -
// the entries Raven Wright places by hand. `node tools/temperedRwPalette.mjs [--write]`; without --write it checks.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rwPalette } from '../src/systems/interior/tempered/kits.js';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const PALETTE_FILE = 'vendor/tempered-interiors/rw-palette.json';
export const paletteText = () => `${JSON.stringify(rwPalette(), null, 2)}\n`;

if (isMain(import.meta.url)) {
  const p = join(ROOT, PALETTE_FILE);
  const text = paletteText();
  if (process.argv.includes('--write')) { writeFileSync(p, text); console.log(`wrote ${PALETTE_FILE} (${text.length} bytes)`); }
  else if (!existsSync(p) || readFileSync(p, 'utf8') !== text) { console.error(`${PALETTE_FILE} differs from kits.js rwPalette() - run with --write`); process.exit(1); }
  else console.log(`${PALETTE_FILE} matches kits.js`);
}
