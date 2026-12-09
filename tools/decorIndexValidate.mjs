#!/usr/bin/env node
// DECOR-A (DIRECTIVE 46): THE VALIDATOR over vendor/decor-index/{decor-index.json,rw-palette.json} - the shape, the
// vocabulary, the verdict law (a decor row names a display and a world look, a not row names neither), the files the
// rows cite, the counts block against the rows, and the palette against the index. Pure over the two files; no ARENA2.
//   node tools/decorIndexValidate.mjs [--json]    exit 1 on an error; a warning is listed and lets it pass
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './lib/isMain.mjs';
import { INDEX_FORMAT, INDEX_VERSION, INDEX_FILE, PALETTE_FILE, PACK, VOCABULARY, DISPLAY_ATTACH } from './lib/decorIndexRules.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/** Raven Wright's own vocabulary (scripts/assets/validate_palette.py KIND_GROUPS / ATTACHES), restated so the clone
 *  checks a palette without the tool. */
export const RW_KINDS = Object.freeze(['trap', 'fixture', 'static-quad', 'light', 'flat', 'click-sound-model', 'texture-set', 'decal', 'decal-mask', 'sound-emitter', 'ambient', 'foe', 'foe-override', 'kit', 'img', 'location', 'building']);
export const RW_ATTACHES = Object.freeze(['floor', 'wall', 'ceiling', 'ledge', 'door', 'chest', 'point', 'room', 'dungeon', 'screen']);
const RW_ID_RE = /^[a-z0-9][a-z0-9-]*\.[A-Za-z0-9][A-Za-z0-9_.-]*$/;
/** The looks that can never be display decor (the plan's rule: drawn from the player's eye, or no picture of a thing). */
const NEVER_DECOR = new Set(['first-person', 'body-frame', 'paperdoll', 'ui', 'terrain', 'texture', 'none']);

const tally = (list, key) => Object.fromEntries([...list.reduce((m, e) => { for (const k of [].concat(key(e))) m.set(k, (m.get(k) ?? 0) + 1); return m; }, new Map())].sort());
/** The counts the index should carry (the builder's countsOf, restated so the validator stands alone). */
export function expectedCounts(index) {
  const { entries, sources, fixtures } = index;
  return {
    sources: sources.length, entries: entries.length, decor: entries.filter((e) => e.verdict === 'decor').length, not: entries.filter((e) => e.verdict === 'not').length,
    functional: entries.filter((e) => e.functional).length, fixtures: fixtures.length,
    byLook: tally(entries, (e) => e.looks[0]?.kind ?? 'none'), byDisplay: tally(entries.filter((e) => e.verdict === 'decor'), (e) => e.display),
    bySize: tally(entries.filter((e) => e.verdict === 'decor'), (e) => e.size?.class ?? 'unmeasured'), bySource: tally(entries, (e) => e.source),
    files: sources.reduce((n, s) => n + (s.files?.all ?? 0), 0),
  };
}

/** Check one index document: `{ errors, warnings }`. `root` is where the cited files are looked for (null skips that). */
export function checkIndex(index, root = ROOT) {
  const errors = [];
  const warnings = [];
  const V = VOCABULARY;
  if (index?.format !== INDEX_FORMAT) errors.push(`format must be ${INDEX_FORMAT}`);
  if (index?.version !== INDEX_VERSION) errors.push(`version must be ${INDEX_VERSION}`);
  for (const k of ['sources', 'fixtures', 'entries']) if (!Array.isArray(index?.[k])) errors.push(`${k} must be a list`);
  if (errors.length) return { errors, warnings };
  const sourceIds = new Set();
  for (const s of index.sources) {
    if (typeof s.id !== 'string' || sourceIds.has(s.id)) errors.push(`source ${s.id}: missing or duplicate id`);
    sourceIds.add(s.id);
    for (const k of ['kind', 'path', 'title', 'licence', 'verdict', 'look', 'why']) if (typeof s[k] !== 'string' || !s[k]) errors.push(`source ${s.id}: ${k} is required`);
    if (!['decor', 'not', 'mixed', 'none', 'pending'].includes(s.verdict)) errors.push(`source ${s.id}: verdict ${s.verdict}`);
    if (!V.look.includes(s.look)) errors.push(`source ${s.id}: look ${s.look}`);
    if (!Number.isInteger(s.entries) || !Number.isInteger(s.decor)) errors.push(`source ${s.id}: entries / decor counts`);
    if (root && s.kind === 'vendor' && !existsSync(join(root, s.path))) errors.push(`source ${s.id}: ${s.path} is not in the tree`);
  }
  const ids = new Set();
  const fixtureModels = new Set();
  for (const f of index.fixtures) {
    if (typeof f.id !== 'string' || ids.has(f.id)) errors.push(`fixture ${f.id}: missing or duplicate id`);
    ids.add(f.id);
    if (!Number.isInteger(f.model) || fixtureModels.has(f.model)) errors.push(`fixture ${f.id}: model`);
    fixtureModels.add(f.model);
    if (!V.display.includes(f.display) || f.display === 'none') errors.push(`fixture ${f.id}: display ${f.display}`);
    if (!Array.isArray(f.slots) || !f.slots.length) errors.push(`fixture ${f.id}: slots`);
    else for (const s of f.slots) {
      if (!V.slot.includes(s.kind) || !Number.isInteger(s.count) || s.count < 1) errors.push(`fixture ${f.id}: slot ${JSON.stringify(s)}`);
      if (!Array.isArray(s.fit) || !s.fit.every((x) => V.size.includes(x))) errors.push(`fixture ${f.id}: slot fit`);
    }
    if (typeof f.visible !== 'boolean') errors.push(`fixture ${f.id}: visible`);
    if (!sourceIds.has(f.source)) errors.push(`fixture ${f.id}: source ${f.source} unknown`);
    if (!index.entries.some((e) => e.id === `model.${f.model}` && e.verdict === 'decor')) errors.push(`fixture ${f.id}: no decor entry model.${f.model} behind it`);
  }
  for (const e of index.entries) {
    const at = `entry ${e.id}`;
    if (typeof e.id !== 'string' || ids.has(e.id)) errors.push(`${at}: missing or duplicate id`);
    ids.add(e.id);
    if (!sourceIds.has(e.source)) errors.push(`${at}: source ${e.source} unknown`);
    for (const k of ['name', 'why']) if (typeof e[k] !== 'string' || !e[k]) errors.push(`${at}: ${k} is required`);
    if (!V.verdict.includes(e.verdict)) errors.push(`${at}: verdict ${e.verdict}`);
    if (!Array.isArray(e.looks) || !e.looks.every((l) => V.look.includes(l.kind))) errors.push(`${at}: looks`);
    if (!Array.isArray(e.display) || !e.display.every((d) => V.display.includes(d) && d !== 'none')) errors.push(`${at}: display`);
    if (typeof e.functional !== 'boolean') errors.push(`${at}: functional`);
    if (e.verdict === 'decor') {
      if (!e.display.length) errors.push(`${at}: a decor row names a display`);
      if (!e.looks.length || NEVER_DECOR.has(e.looks[0].kind)) errors.push(`${at}: a decor row's first look is a world look`);
      if (!V.slot.includes(e.slot)) errors.push(`${at}: a decor row names a slot`);
      if (!e.size) warnings.push(`${at}: unmeasured (no picture or model the index could size)`);
      else if (!V.size.includes(e.size.class)) errors.push(`${at}: size class ${e.size.class}`);
    } else {
      if (e.display.length || e.functional || e.slot !== null) errors.push(`${at}: a not row names no display, no slot, no take-down`);
    }
    if (root) for (const l of e.looks) {
      if (l.kind === 'mesh' && l.file?.startsWith('vendor/') && !existsSync(join(root, l.file))) errors.push(`${at}: ${l.file} is not in the tree`);
      if (l.pack && Number.isInteger(l.archive) && !existsSync(join(root, 'vendor', l.pack, 'Textures')) && !existsSync(join(root, 'public/art', l.pack))) errors.push(`${at}: pack ${l.pack} has no picture folder`);
    }
  }
  const want = expectedCounts(index);
  if (JSON.stringify(index.counts) !== JSON.stringify(want)) errors.push(`counts block differs from the rows: ${JSON.stringify(want)}`);
  return { errors, warnings };
}

/** Check the palette against the index: Raven Wright's shape, and every record names a decor row or a fixture. */
export function checkPalette(palette, index) {
  const errors = [];
  const warnings = [];
  if (palette?.format !== 'tuo-rw-palette') errors.push('palette format');
  if (palette?.pack !== PACK) errors.push(`palette pack must be ${PACK}`);
  for (const k of ['version', 'law']) if (typeof palette?.[k] !== 'string' || !palette[k]) errors.push(`palette ${k} is required`);
  if (palette?.record?.placed_by !== 'rw') errors.push('palette record.placed_by must be rw');
  const lists = Object.entries(palette ?? {}).filter(([, v]) => Array.isArray(v) && v.every((x) => x && typeof x === 'object'));
  if (!lists.length) errors.push('palette has no entry list');
  const decor = new Map(index.entries.filter((e) => e.verdict === 'decor').map((e) => [e.id, e]));
  const fixtures = new Map(index.fixtures.map((f) => [f.id, f]));
  const seen = new Set();
  for (const [name, list] of lists) {
    for (const e of list) {
      const at = `${name} ${e.id}`;
      if (typeof e.id !== 'string' || !RW_ID_RE.test(e.id) || !e.id.startsWith(`${PACK}.`) || seen.has(e.id)) errors.push(`${at}: id`);
      seen.add(e.id);
      if (!RW_KINDS.includes(e.kind)) errors.push(`${at}: kind ${e.kind}`);
      for (const k of ['title', 'law']) if (typeof e[k] !== 'string' || !e[k]) errors.push(`${at}: ${k}`);
      if (!Array.isArray(e.assets) || !e.assets.every((a) => typeof a === 'string')) errors.push(`${at}: assets`);
      if (!e.settings || typeof e.settings !== 'object') errors.push(`${at}: settings`);
      if (!Array.isArray(e.attach) || !e.attach.length || !e.attach.every((a) => RW_ATTACHES.includes(a))) errors.push(`${at}: attach`);
      if (typeof e.target !== 'string') errors.push(`${at}: target`);
      const rec = e.record ?? {};
      if (rec.fixture) { if (!fixtures.has(rec.fixture)) errors.push(`${at}: fixture ${rec.fixture} is not in the index`); }
      else if (!decor.has(rec.display)) errors.push(`${at}: display ${rec.display} is no decor row of the index`);
      else {
        const row = decor.get(rec.display);
        const attach = [...new Set(row.display.flatMap((d) => DISPLAY_ATTACH[d] ?? []))];
        if (JSON.stringify(attach) !== JSON.stringify(e.attach)) errors.push(`${at}: attach ${e.attach} is not the row's ${attach}`);
      }
      if (e.assets?.some((a) => !a.startsWith('vendor/') && !a.startsWith('ARENA2 ') && !a.includes('#'))) warnings.push(`${at}: an asset path Raven Wright reads as pack-relative`);
    }
  }
  const unplaced = [...decor.keys()].filter((id) => !seen.has(`${PACK}.${id}`) && !fixtures.has(id.replace(/^model\./, 'fixture.')));
  if (unplaced.length) errors.push(`decor rows with no palette entry: ${unplaced.join(', ')}`);
  return { errors, warnings };
}

export function validateFiles(root = ROOT) {
  const index = JSON.parse(readFileSync(join(root, INDEX_FILE), 'utf8'));
  const palette = JSON.parse(readFileSync(join(root, PALETTE_FILE), 'utf8'));
  const a = checkIndex(index, root);
  const b = checkPalette(palette, index);
  return { index, palette, errors: [...a.errors, ...b.errors], warnings: [...a.warnings, ...b.warnings] };
}

if (isMain(import.meta.url)) {
  const { index, errors, warnings } = validateFiles();
  if (process.argv.includes('--json')) console.log(JSON.stringify({ ok: !errors.length, errors, warnings, counts: index.counts }, null, 1));
  else {
    for (const w of warnings) console.log(`warning: ${w}`);
    for (const e of errors) console.error(`error: ${e}`);
    console.log(`${INDEX_FILE}: ${index.counts.entries} rows (${index.counts.decor} decor, ${index.counts.not} not, ${index.counts.functional} functional), ${index.counts.fixtures} fixtures, ${index.counts.sources} sources - ${errors.length} error(s), ${warnings.length} warning(s)`);
  }
  if (errors.length) process.exit(1);
}
