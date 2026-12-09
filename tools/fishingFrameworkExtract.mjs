#!/usr/bin/env node
// M2-6 (DIRECTIVE 42, MODS2-PLAN.md row M2-6): FISHING FRAMEWORK 1.0 (RosyTheRascal, Nexus 1224) out of the shipped bundle
// into vendor/fishing-framework/: the manifest, the compiled DLL (read never, run never), ItemTemplates.json, modsettings,
// the 18 pictures the manifest names (indexed PNG where the picture fits one, read back and compared texel for texel),
// and the four Vorbis clips remuxed into Ogg with their packets untouched (tools/lib/fsb5Vorbis.mjs). The bundle lists
// two .cs files it does not carry as text assets: the law is read off il/Fishing_Framework.il.txt (tools/ilDump.py).
//
//   node tools/fishingFrameworkExtract.mjs "<path to fishing framework.dfmod>" [--write]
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
export const FISHING_GUID = '9a6d250c-3b13-4a7f-b9a9-77d291def0b4';
export const PACK = 'fishing-framework';
export const VENDOR_DIR = `vendor/${PACK}`;
export const MANIFEST_FILE = 'fishing-framework.dfmod.json';
export const DLL_FILE = 'Fishing Framework.dll';
const CLASS_AUDIO_CLIP = 83;
const MOD_PREFIX = 'Assets/Game/Mods/Daggerfall-Fishing-Framework/';
// hand-written beside the bundle's files, not audited against it
const GENERATED = new Set(['README.md', 'il/Fishing_Framework.il.txt', 'Sound/sounds.json']);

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

/** The pack's files out of the bundle (`Map rel -> bytes` under vendor/fishing-framework/), with a report. */
/** FISH-H (the coordinator, 2026-11-30): the modsettings.json the bundle ships is not JSON - its two Keys objects have no
 *  comma between them and a comma after the last; the tree carries it repaired (the content otherwise the bundle's byte
 *  for byte) so the settings dumpers can read it. A bundle without the fault passes through unchanged. */
export function repairModSettings(bytes) {
  const text = Buffer.from(bytes).toString('utf8');
  const fixed = text
    .replace(/(\.TextKey"\r?\n\s*\})(\r?\n\s*\{)/g, '$1,$2')
    .replace(/(\.TextKey"\r?\n\s*\}),(\r?\n\s*\r?\n\s*\])/g, '$1$2');
  return fixed === text ? bytes : new Uint8Array(Buffer.from(fixed, 'utf8'));
}

export function fishingAssets(bundleBytes) {
  const bundle = readUnityBundle(bundleBytes);
  const manifest = bundle.textAssets.map((t) => { try { return JSON.parse(t.text); } catch { return null; } }).find((m) => m?.GUID) ?? null;
  if (manifest?.GUID !== FISHING_GUID) throw new Error(`the bundle is ${manifest?.ModTitle ?? 'unreadable'} (${manifest?.GUID ?? '-'}), not Fishing Framework (${FISHING_GUID})`);
  const out = new Map();
  const report = [];
  out.set(MANIFEST_FILE, Buffer.from(`${JSON.stringify(manifest, null, 4)}\n`));
  // the manifest's Files list is the layout: a picture goes under Textures/ at the path it names (the extension lowered)
  const byName = new Map();
  for (const f of manifest.Files ?? []) {
    if (!f.startsWith(MOD_PREFIX)) continue;
    const rel = f.slice(MOD_PREFIX.length);
    const base = rel.slice(rel.lastIndexOf('/') + 1);
    byName.set(base.replace(/\.(png|ogg|json|cs)$/i, ''), rel);
  }
  const strangers = [];
  let dll = null;
  let rawModSettings = null;
  for (const t of bundle.textAssets) {
    if (/\.dfmod$/i.test(t.name)) continue;
    const bytes = t.bytes ? Buffer.from(t.bytes) : Buffer.from(t.text ?? '', 'utf8');
    if (/\.dll$/i.test(t.name)) { dll = bytes; out.set(DLL_FILE, bytes); continue; }
    if (t.name === 'modsettings') { rawModSettings = bytes; out.set('modsettings.json', repairModSettings(bytes)); continue; }
    if (t.name === 'ItemTemplates') { out.set('ItemTemplates.json', bytes); continue; }
    strangers.push(t.name);
  }
  if (!dll) throw new Error('the bundle carries no DLL');
  const pictures = [];
  const seen = new Set();
  for (const t of bundle.textures) {
    const rel = byName.get(t.name);
    if (!rel) { strangers.push(t.name); continue; }
    if (seen.has(t.name)) continue;
    seen.add(t.name);
    const img = t.rgba();
    const { png, indexed } = encodeSprite(img);
    if (!sameOnScreen(img, readPng(png))) throw new Error(`${t.name}: the PNG read back differs from the texel`);
    const target = `Textures/${rel.replace(/\.PNG$/, '.png')}`;
    out.set(target, png);
    pictures.push({ rel: target, name: t.name, width: img.width, height: img.height, bytes: png.length, indexed });
  }
  pictures.sort((a, b) => a.rel.localeCompare(b.rel));
  // the clips: Unity imported the mod's .ogg as Vorbis FSB5; the packets go out whole inside an Ogg container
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
    if (!byName.has(c.m_Name)) { strangers.push(`${c.m_Name} (clip)`); continue; }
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
  const expected = [...byName.values()].filter((p) => /\.(png|ogg)$/i.test(p)).map((p) => (/\.ogg$/i.test(p) ? p.replace(/^Audio\//, 'Sound/') : `Textures/${p.replace(/\.PNG$/, '.png')}`));
  const missing = expected.filter((p) => !out.has(p) && !(p.endsWith('.ogg') && missingSetups.length)).sort();
  report.push(`${manifest.ModTitle} ${manifest.ModVersion} by ${manifest.ModAuthor}: DLL ${dll.length} bytes (read never, run never) sha256 ${sha(dll)}; ${pictures.length} pictures (${pictures.filter((p) => p.indexed).length} indexed), ${clips.length} clips; bundle sha256 ${sha(bundleBytes)} (${bundleBytes.length} bytes)`);
  if (strangers.length) report.push(`${strangers.length} assets not named by the manifest, not written: ${strangers.join(', ')}`);
  if (missingSetups.length) report.push(`${missingSetups.length} clips NOT remuxed (no Vorbis setup header for their CRC in vendor/vorbis-fsb-setups): ${missingSetups.join('; ')}`);
  if (missing.length) report.push(`${missing.length} manifest files the bundle does not carry: ${missing.join(', ')}`);
  return { manifest, out, pictures, clips, report, bundleSha256: sha(bundleBytes), dllSha256: sha(dll), missingSetups, rawModSettings };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const src = args.find((a) => !a.startsWith('--'));
  if (!src) { console.error('usage: node tools/fishingFrameworkExtract.mjs "<fishing framework.dfmod>" [--write]'); process.exit(2); }
  const assets = fishingAssets(new Uint8Array(readFileSync(src)));
  console.log(assets.report.join('\n'));
  for (const p of assets.pictures) console.log(`| \`${p.rel}\` | ${p.width}x${p.height} | ${p.indexed ? 'indexed' : 'RGBA'} | ${p.bytes} |`);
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
