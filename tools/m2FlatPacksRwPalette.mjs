#!/usr/bin/env node
// M2-8 (DIRECTIVE 41, MODS-PLAN section 5): the rw-palette of each flat pack, written from the files the pack
// actually carries rather than by hand, so a picture added or dropped moves the palette with it.
//
//   node tools/m2FlatPacksRwPalette.mjs [--write]
//
// Without --write each palette is computed and compared with what the tree carries (the check the suite runs).
// ONE LAW, TWO PLACERS: every entry instantiates `src/world/flatReplace/placed.js placedFlat`, which runs the
// same `flatSwapOf` the table-placed swap runs - a hand-placed villager and a rule-placed one are one billboard.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FLAT = /^(\d+)_(\d+)-(\d+)\.png$/;
const FACE = /^([A-Z0-9]+\.RCI)_(\d+)-(\d+)\.png$/i;
export const PALETTE_PACKS = Object.freeze(['elves-beastfolk', 'lively-cities']);

/** Every `<archive>_<record>` the pack's Textures folder carries, with its frames in order. */
export function flatRecords(packDir) {
  const dir = join(packDir, 'Textures');
  const by = new Map();
  if (!existsSync(dir)) return by;
  for (const f of readdirSync(dir).sort()) {
    const m = FLAT.exec(f);
    if (!m) continue;
    const key = `${m[1]}_${m[2]}`;
    if (!by.has(key)) by.set(key, { archive: Number(m[1]), record: Number(m[2]), frames: [] });
    by.get(key).frames.push(f);
  }
  for (const v of by.values()) v.frames.sort((a, b) => Number(FLAT.exec(a)[3]) - Number(FLAT.exec(b)[3]));
  return by;
}
/** The portrait file a record ships, or null - `TFAC00I0.RCI_<archive><record:3>-0.png` under Textures/CifRci. */
export function faceFile(packDir, archive, record) {
  const dir = join(packDir, 'Textures', 'CifRci');
  if (!existsSync(dir)) return null;
  const want = String(archive * 1000 + record);
  for (const f of readdirSync(dir)) { const m = FACE.exec(f); if (m && m[2] === want) return `Textures/CifRci/${f}`; }
  return null;
}

/** The schedule a Lively Cities person can be placed with - the three flag bits its law reads. */
const LIVELY_SETTINGS = Object.freeze({
  hideByDay: { type: 'bool', default: false },
  hideByNight: { type: 'bool', default: false },
  hideInWeather: { type: 'bool', default: false },
});

export function paletteFor(pack) {
  const packDir = join(ROOT, 'vendor', pack);
  const manifest = JSON.parse(readFileSync(join(packDir, 'pack.json'), 'utf8'));
  const records = [...flatRecords(packDir).values()].sort((a, b) => a.archive - b.archive || a.record - b.record);
  const lively = pack === 'lively-cities';
  const flats = records.map((r) => {
    const face = faceFile(packDir, r.archive, r.record);
    return {
      id: `${pack}.${r.archive}_${r.record}`,
      kind: 'flat',
      title: `${manifest.title} ${r.archive}.${r.record}${r.frames.length > 1 ? ` (${r.frames.length} frames)` : ''}`,
      law: 'src/world/flatReplace/placed.js placedFlat',
      assets: [...r.frames.map((f) => `vendor/${pack}/Textures/${f}`), ...(face ? [`vendor/${pack}/${face}`] : [])],
      target: 'a point on the ground; the billboard stands base-anchored on it and faces the eye',
      attach: ['floor', 'point'],
      preview: `vendor/${pack}/Textures/${r.frames[0]}`,
      settings: lively ? LIVELY_SETTINGS : {},
      archive: r.archive, record: r.record, frames: r.frames.length,
      ...(face ? { portrait: r.archive * 1000 + r.record } : {}),
    };
  });
  return {
    format: 'tuo-rw-palette',
    pack,
    version: manifest.version,
    law: 'src/world/flatReplace/placed.js placedFlat over apply.js flatSwapOf (the same swap the rule packs reach; Rust twin crates/tuo-world/src/flat_replace/placed.rs)',
    record: {
      placed_by: 'rw',
      flat: '<id> (the rule this entry instantiates)',
      at: '[x, y, z] (scene frame)',
      yaw: '<degrees>',
      settings: lively ? '{ hideByDay, hideByNight, hideInWeather }' : '{}',
    },
    note: lively
      ? 'A placed person is one of the mod\'s street flats; the three settings are the schedule bits its law reads (src/world/livelyCities.js), so an author can stand a night-only minstrel beside a day-only beggar.'
      : 'The pack is resources only - it names no races and places nobody of its own, so every entry here is a picture an author stands by hand. The talk portrait ships with each record that has one.',
    textures: flats.flatMap((f) => f.assets),
    flats,
  };
}

function main() {
  const write = process.argv.includes('--write');
  let bad = 0;
  for (const pack of PALETTE_PACKS) {
    const text = `${JSON.stringify(paletteFor(pack), null, 1)}\n`;
    const out = join(ROOT, 'vendor', pack, 'rw-palette.json');
    if (write) { writeFileSync(out, text); console.log(`wrote vendor/${pack}/rw-palette.json (${JSON.parse(text).flats.length} entries)`); continue; }
    if (!existsSync(out) || readFileSync(out, 'utf8') !== text) { console.error(`vendor/${pack}/rw-palette.json ${existsSync(out) ? 'differs from' : 'is missing against'} tools/m2FlatPacksRwPalette.mjs`); bad++; }
    else console.log(`vendor/${pack}/rw-palette.json matches tools/m2FlatPacksRwPalette.mjs`);
  }
  if (bad) process.exit(1);
}
if (isMain(import.meta.url)) main();
