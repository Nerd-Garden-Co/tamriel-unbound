#!/usr/bin/env node
// MB-L3 (DIRECTIVE 40, MODS-PLAN row 65): THE PENWICK PAPERS 1.0.0 (DunnyOfPenwick, Nexus 300) out of the shipped
// bundle into vendor/penwick-papers/, at the paths the mod's own manifest names. Unlike most rows this bundle ships
// the compiled DLL, not the C# sources: the law is read off il/The-Penwick-Papers.il.txt (tools/ilDump.py), the DLL
// is carried read-never-run. The data files (ItemTemplates, modsettings, modpresets, textdatabase, the mod README)
// go out verbatim; the 16 pictures are re-encoded from the bundle texels (indexed where they fit, RGBA where not,
// each read back and compared before it is written) and the 16 Vorbis clips are remuxed into Ogg with their packets
// untouched (tools/lib/fsb5Vorbis.mjs).
//
//   node tools/penwickPapersExtract.mjs "<path to the-penwick-papers.dfmod>" [--write]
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
export const PENWICK_GUID = 'c7a201b3-3b41-4c44-a5c6-f86c77cca630';
export const PACK = 'penwick-papers';
export const VENDOR_DIR = `vendor/${PACK}`;
export const MANIFEST_FILE = 'The-Penwick-Papers.dfmod.json';
const CLASS_AUDIO_CLIP = 83;
const MOD_PREFIX = 'Assets/Game/Mods/The-Penwick-Papers/';
// hand-written, not the bundle's: left out of the byte-for-byte audit.
const GENERATED = new Set(['pack.json', 'README.md', 'rw-palette.json', 'il/The-Penwick-Papers.il.txt', 'Sound/sounds.json']);

const sha = (b) => createHash('sha256').update(b).digest('hex');

function setupHeaders() {
  const setups = new Map();
  const dir = join(ROOT, 'vendor/vorbis-fsb-setups');
  for (const f of readdirSync(dir).filter((n) => /^setup_[0-9a-f]{8}\.bin$/.test(n))) {
    const b = new Uint8Array(readFileSync(join(dir, f)));
    setups.set(zlib.crc32(b) >>> 0, b);
  }
  return setups;
}

/** The pack's files out of the bundle (`Map rel -> bytes` under vendor/penwick-papers/), with a report. */
export function penwickAssets(bundleBytes) {
  const bundle = readUnityBundle(bundleBytes);
  const manifest = bundle.textAssets.map((t) => { try { return JSON.parse(t.text); } catch { return null; } }).find((m) => m?.GUID) ?? null;
  if (manifest?.GUID !== PENWICK_GUID) throw new Error(`the bundle is ${manifest?.ModTitle ?? 'unreadable'} (${manifest?.GUID ?? '-'}), not The Penwick Papers (${PENWICK_GUID})`);
  const out = new Map();
  const report = [];
  out.set(MANIFEST_FILE, Buffer.from(`${JSON.stringify(manifest, null, 4)}\n`));
  // The manifest's Files list names each picture's path; its basename keys the texture/clip lookup.
  const byName = new Map();
  for (const f of manifest.Files ?? []) {
    if (!f.startsWith(MOD_PREFIX)) continue;
    const rel = f.slice(MOD_PREFIX.length);
    byName.set(rel.slice(rel.lastIndexOf('/') + 1).replace(/\.png$/, ''), rel);
  }
  const texts = new Map();
  for (const t of bundle.textAssets) texts.set(t.name, t.bytes ? Buffer.from(t.bytes) : Buffer.from(t.text ?? '', 'utf8'));
  const strangers = [];
  for (const [name, bytes] of texts) {
    if (/\.dfmod$/i.test(name)) continue; // the manifest, already written parsed
    let rel = null;
    if (name === 'ItemTemplates') rel = 'ItemTemplates.json';
    else if (name === 'modsettings') rel = 'modsettings.json';
    else if (name === 'modpresets') rel = 'modpresets.json';
    else if (name === 'textdatabase') rel = 'Text/textdatabase.txt';
    else if (name === 'README') rel = 'README.upstream.md';
    else if (/\.dll$/i.test(name)) rel = name; // the law source, read never, run never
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
  // The clips: Unity imported the mod's audio as Vorbis FSB5; the packets go out whole inside an Ogg container.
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
  report.push(`${manifest.ModTitle} ${manifest.ModVersion} by ${manifest.ModAuthor}: ${pictures.length} pictures (${pictures.filter((p) => p.indexed).length} indexed), ${clips.length} clips; DLL ${texts.has('The-Penwick-Papers.dll') ? texts.get('The-Penwick-Papers.dll').length + ' bytes (read never, run never)' : 'MISSING'}; bundle sha256 ${sha(bundleBytes)}`);
  if (strangers.length) report.push(`${strangers.length} assets not named by the manifest, not written: ${strangers.join(', ')}`);
  if (dups) report.push(`${dups} duplicate texture names skipped`);
  if (missingSetups.length) report.push(`${missingSetups.length} clips NOT remuxed (no Vorbis setup header for their CRC): ${missingSetups.join('; ')}`);
  return { manifest, out, pictures, clips, report, bundleSha256: sha(bundleBytes), missingSetups };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const src = args.find((a) => !a.startsWith('--'));
  if (!src) { console.error('usage: node tools/penwickPapersExtract.mjs "<the-penwick-papers.dfmod>" [--write]'); process.exit(2); }
  const assets = penwickAssets(new Uint8Array(readFileSync(src)));
  console.log(assets.report.join('\n'));
  for (const p of assets.pictures) console.log(`| \`${p.rel}\` | ${p.width}x${p.height} | fmt ${p.format} | ${p.indexed ? 'indexed' : 'RGBA'} | ${p.bytes} |`);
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
