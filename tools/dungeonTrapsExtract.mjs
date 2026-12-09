#!/usr/bin/env node
// MB-L2 (DIRECTIVE 40, MODS-PLAN row 23): DUNGEON TRAPS 1.2.1 (GoatBoy-11, Nexus 1464) - the whole pack out of the
// shipped bundle and into vendor/dungeon-traps/, at the paths the mod's own manifest names: the twelve C# sources,
// modsettings and the mimic tables verbatim, the 228 RGBA32 sprites of archives 2848/2851/2852 as PNG (indexed where
// they fit, RGBA where not, each read back and compared before it is written - nothing resampled or repainted), the
// 42 billboard xml scales verbatim and the three Vorbis clips remuxed into Ogg with their packets untouched
// (tools/lib/fsb5Vorbis.mjs). The bundle carries no DLL: DFU compiles the sources at load.
//
//   node tools/dungeonTrapsExtract.mjs "<path to dungeon_traps.dfmod>" [--write]
//
// Without --write every file is computed and compared with what the tree carries and a difference is an error.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import zlib from 'node:zlib';
import { readUnityBundle, readUnityFs, readSerializedFile } from '../src/formats/unity/unityBundle.js';
import { readPng } from './pngIO.mjs';
import { encodeSprite, sameOnScreen } from './diverseWeaponsExtract.mjs';
import { fsb5ToOgg } from './lib/fsb5Vorbis.mjs';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const TRAPS_GUID = '22dbd59e-57f0-4d29-a650-3fca43a9c1a1';
export const PACK = 'dungeon-traps';
export const VENDOR_DIR = `vendor/${PACK}`;
export const MANIFEST_FILE = 'DungeonTraps.dfmod.json';
const CLASS_AUDIO_CLIP = 83;
const MOD_PREFIX = 'Assets/Game/Mods/DungeonTraps/';
const GENERATED = new Set(['pack.json', 'README.md', 'rw-palette.json', 'Sound/sounds.json']);

const sha = (b) => createHash('sha256').update(b).digest('hex');
const sha16 = (b) => sha(b).slice(0, 16);

function setupHeaders() {
  const setups = new Map();
  const dir = join(ROOT, 'vendor/vorbis-fsb-setups');
  for (const f of readdirSync(dir).filter((n) => /^setup_[0-9a-f]{8}\.bin$/.test(n))) {
    const b = new Uint8Array(readFileSync(join(dir, f)));
    setups.set(zlib.crc32(b) >>> 0, b);
  }
  return setups;
}

/** The pack's files out of the bundle (`Map rel -> bytes` under vendor/dungeon-traps/), with a report. */
export function trapsAssets(bundleBytes) {
  const bundle = readUnityBundle(bundleBytes);
  const manifest = bundle.textAssets.map((t) => { try { return JSON.parse(t.text); } catch { return null; } }).find((m) => m?.GUID) ?? null;
  if (manifest?.GUID !== TRAPS_GUID) throw new Error(`the bundle is ${manifest?.ModTitle ?? 'unreadable'} (${manifest?.GUID ?? '-'}), not Dungeon Traps (${TRAPS_GUID})`);
  const out = new Map();
  const report = [];
  out.set(MANIFEST_FILE, Buffer.from(`${JSON.stringify(manifest, null, 4)}\n`));
  // The manifest's Files list is the pack's layout: a text asset or a texture goes out at the path it names.
  const byName = new Map();
  for (const f of manifest.Files ?? []) {
    if (!f.startsWith(MOD_PREFIX)) continue;
    const rel = f.slice(MOD_PREFIX.length);
    byName.set(rel.slice(rel.lastIndexOf('/') + 1).replace(/\.(png|xml|cs|json|csv|wav)$/, (m) => (m === '.png' ? '' : m)), rel);
  }
  const texts = new Map();
  for (const t of bundle.textAssets) texts.set(t.name, t.bytes ? Buffer.from(t.bytes) : Buffer.from(t.text ?? '', 'utf8'));
  const strangers = [];
  let cs = 0, xml = 0;
  for (const [name, bytes] of texts) {
    if (/\.dfmod$/i.test(name)) continue;
    let rel = null;
    if (/\.cs$/i.test(name)) { rel = `Scripts/${name}`; cs++; }
    else if (name === 'modsettings') rel = 'modsettings.json';
    else if (/\.(mdb|cdb)$/i.test(name)) rel = `Mimic/${name}.csv`;
    else if (/^\d+_\d+-\d+$/.test(name) && byName.has(name)) { rel = byName.get(name).replace(/\.png$/, '.xml'); xml++; }
    if (!rel) { strangers.push(name); continue; }
    out.set(rel, bytes);
  }
  const pictures = [];
  const seen = new Set();
  let dups = 0;
  for (const t of bundle.textures) {
    const rel = byName.get(t.name);
    if (!rel) { strangers.push(t.name); continue; }
    if (seen.has(t.name)) { dups++; continue; }
    seen.add(t.name);
    const img = t.rgba();
    const { png, indexed } = encodeSprite(img);
    if (!sameOnScreen(img, readPng(png))) throw new Error(`${t.name}: the PNG read back differs from the texel`);
    out.set(rel, png);
    pictures.push({ rel, name: t.name, width: img.width, height: img.height, format: t.format, bytes: png.length, indexed });
  }
  pictures.sort((a, b) => a.rel.localeCompare(b.rel));
  // The clips: Unity imported the mod's .wav as Vorbis FSB5; the packets go out whole inside an Ogg container.
  const fs = readUnityFs(bundleBytes);
  const main = fs.files.find((f) => !/\.res(S|ource)$/.test(f.path));
  const sf = readSerializedFile(main, main.path);
  const resource = (path, offset, size) => {
    const base = path.slice(path.lastIndexOf('/') + 1);
    const f = fs.files.find((x) => x.path === base || x.path === path);
    if (!f) throw new Error(`the bundle has no stream ${path}`);
    return f.read(offset, size);
  };
  const setups = setupHeaders();
  const clips = [];
  const missingSetups = [];
  for (const o of sf.objects) {
    if (o.classId !== CLASS_AUDIO_CLIP) continue;
    const c = o.read();
    if (!byName.has(`${c.m_Name}.wav`)) { strangers.push(`${c.m_Name} (clip)`); continue; }
    const fsb = resource(c.m_Resource.m_Source, Number(c.m_Resource.m_Offset), Number(c.m_Resource.m_Size));
    try {
      const r = fsb5ToOgg(fsb, (crc) => setups.get(crc) ?? null);
      out.set(`Sound/${c.m_Name}.ogg`, r.ogg);
      clips.push({ name: c.m_Name, channels: r.channels, frequency: r.rate, samples: r.numSamples, length: Math.fround(c.m_Length), setup: r.crc.toString(16).padStart(8, '0'), bytes: r.ogg.length, fsbBytes: fsb.length });
    } catch (e) {
      missingSetups.push(`${c.m_Name}: ${e?.message ?? e}`);
    }
  }
  clips.sort((a, b) => a.name.localeCompare(b.name));
  if (clips.length) out.set('Sound/sounds.json', Buffer.from(`[\n${clips.map((c) => `  ${JSON.stringify(c)}`).join(',\n')}\n]\n`));
  const expected = [...byName.values()].map((p) => p.replace(/\.wav$/, '.ogg').replace(/^Sounds\//, 'Sound/'));
  const missing = expected.filter((p) => !out.has(p) && !(p.endsWith('.ogg') && missingSetups.length)).sort();
  report.push(`${manifest.ModTitle} ${manifest.ModVersion} by ${manifest.ModAuthor}: ${cs} sources, ${xml} xml, ${pictures.length} pictures (${pictures.filter((p) => p.indexed).length} indexed), ${clips.length} clips; bundle sha256 ${sha(bundleBytes)}`);
  if (strangers.length) report.push(`${strangers.length} assets not named by the manifest, not written: ${strangers.join(', ')}`);
  if (dups) report.push(`${dups} duplicate texture names skipped`);
  if (missingSetups.length) report.push(`${missingSetups.length} clips NOT remuxed (no Vorbis setup header for their CRC in vendor/vorbis-fsb-setups): ${missingSetups.join('; ')}`);
  if (missing.length) report.push(`${missing.length} manifest files the bundle does not carry: ${missing.join(', ')}`);
  return { manifest, out, pictures, clips, report, bundleSha256: sha(bundleBytes), missingSetups };
}

/** The README's picture table, one row per archive folder. */
export function pictureTable(pictures) {
  const by = new Map();
  for (const p of pictures) {
    const dir = p.rel.slice(0, p.rel.lastIndexOf('/'));
    const row = by.get(dir) ?? { dir, count: 0, bytes: 0, indexed: 0, w: p.width, h: p.height, fmt: p.format };
    row.count++; row.bytes += p.bytes; row.indexed += p.indexed ? 1 : 0;
    by.set(dir, row);
  }
  return [...by.values()].map((r) => `| \`${r.dir}/\` | ${r.count} | ${r.w}x${r.h} | ${r.fmt === 4 ? 'RGBA32' : r.fmt} | ${r.indexed} indexed, ${r.count - r.indexed} RGBA | ${r.bytes} |`).join('\n');
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const src = args.find((a) => !a.startsWith('--'));
  if (!src) { console.error('usage: node tools/dungeonTrapsExtract.mjs "<dungeon_traps.dfmod>" [--write]'); process.exit(2); }
  const assets = trapsAssets(new Uint8Array(readFileSync(src)));
  console.log(assets.report.join('\n'));
  console.log(pictureTable(assets.pictures));
  for (const c of assets.clips) console.log(`| \`Sound/${c.name}.ogg\` | ${c.channels} ch, ${c.frequency} Hz, ${c.samples} samples (${c.length.toFixed(3)} s) | setup ${c.setup} | ${c.bytes} |`);
  const dir = join(ROOT, VENDOR_DIR);
  if (write) {
    for (const [rel, b] of assets.out) { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), b); }
    console.log(`wrote ${assets.out.size} files under ${VENDOR_DIR}/`);
  } else {
    const problems = [];
    for (const [rel, b] of assets.out) {
      const p = join(dir, rel);
      if (!existsSync(p)) problems.push(`${rel}: missing`);
      else if (!readFileSync(p).equals(b)) problems.push(`${rel}: differs`);
    }
    const walk = (d, rel = '') => { for (const f of readdirSync(d)) { const r = rel ? `${rel}/${f}` : f; if (statSync(join(d, f)).isDirectory()) walk(join(d, f), r); else if (!assets.out.has(r) && !GENERATED.has(r)) problems.push(`${r}: not the bundle's`); } };
    if (existsSync(dir)) walk(dir);
    if (problems.length) { console.error(`${problems.length} differences from the tree:\n  ${problems.join('\n  ')}`); process.exit(1); }
    console.log(`the tree carries every file, byte for byte (${assets.out.size} files)`);
  }
}
