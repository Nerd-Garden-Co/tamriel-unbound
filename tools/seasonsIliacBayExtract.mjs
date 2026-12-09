#!/usr/bin/env node
// M2-4 (DIRECTIVE 42, MODS2-PLAN row M2-4): SEASONS OF THE ILIAC BAY 1.2 (RosyTheRascal, Nexus 1377) - the 372
// seasonal nature flats out of the shipped bundle and into vendor/seasons-iliac-bay/Textures/<Folder>/<Name>.png, the
// folder and name the mod's own manifest gives each (SeasonHelper matches the NAME by prefix; the folder is where the
// author keeps them). The texel goes out as an INDEXED PNG where it fits one and RGBA where it does not, read back
// and compared before it is written, so nothing is resampled or repainted. The manifest goes out verbatim; the DLL is
// read for its IL (tools/ilDump.py) and never run.
//
//   node tools/seasonsIliacBayExtract.mjs "<path to>/seasons of the iliac bay.dfmod" [--write]
//
// Without --write every file is computed and compared with what the tree carries and a difference is an error.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readUnityBundle } from '../src/formats/unity/unityBundle.js';
import { readPng } from './pngIO.mjs';
import { encodeSprite, sameOnScreen } from './diverseWeaponsExtract.mjs';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SEASONS_GUID = '25064a75-7e50-40b0-9d08-e2c3418f0940';
export const VENDOR_DIR = 'vendor/seasons-iliac-bay';
export const MANIFEST_FILE = 'seasons-of-the-iliac-bay.dfmod.json';
const TEXTURE_PATH = /\/Textures\/([^/]+)\/([^/]+)\.png$/i;   // ten folders spell the extension .PNG in the manifest

const sha16 = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);
const byPath = (a, b) => (a.folder === b.folder ? a.name.localeCompare(b.name) : a.folder.localeCompare(b.folder));

/**
 * The bundle read: the manifest and every texture the manifest names, under its folder. A texture the manifest's
 * Files do not place is a stranger (reported, never written); a second texture of a name is a duplicate (the first
 * stands, as Mod.GetAsset answers by name).
 * @param {Uint8Array} bundleBytes
 */
export function seasonsAssets(bundleBytes) {
  const bundle = readUnityBundle(bundleBytes);
  const manifest = bundle.textAssets.map((t) => { try { return JSON.parse(t.text); } catch { return null; } }).find((m) => m?.GUID) ?? null;
  if (manifest?.GUID !== SEASONS_GUID) throw new Error(`the bundle is ${manifest?.ModTitle ?? 'unreadable'} (${manifest?.GUID ?? '-'}), not Seasons of the Iliac Bay (${SEASONS_GUID})`);
  const folderOf = new Map();
  for (const f of manifest.Files ?? []) {
    const m = TEXTURE_PATH.exec(f);
    if (m) folderOf.set(m[2], m[1]);
  }
  const textures = [];
  const seen = new Set();
  const strangers = [];
  let dups = 0;
  for (const t of bundle.textures) {
    const folder = folderOf.get(t.name);
    if (!folder) { strangers.push(t.name); continue; }
    if (seen.has(t.name)) { dups++; continue; }
    seen.add(t.name);
    const img = t.rgba();
    const { png, indexed } = encodeSprite(img);
    if (!sameOnScreen(img, readPng(png))) throw new Error(`${folder}/${t.name}: the PNG read back differs from the texel`);
    textures.push({ name: t.name, folder, width: img.width, height: img.height, format: t.format, png, indexed, sha16: sha16(png) });
  }
  textures.sort(byPath);
  const missing = [...folderOf.keys()].filter((n) => !seen.has(n)).sort();
  const dll = bundle.textAssets.find((t) => /\.dll$/i.test(t.name)) ?? null;
  return {
    manifest,
    manifestText: `${JSON.stringify(manifest, null, 4)}\n`,
    textures,
    strangers,
    dups,
    missing,
    bundleSha256: createHash('sha256').update(bundleBytes).digest('hex'),
    dll: dll ? { name: dll.name, bytes: dll.bytes.length, sha256: createHash('sha256').update(dll.bytes).digest('hex') } : null,
  };
}

/** The files per folder (the README's table). */
export function folderCounts(textures) {
  const out = {};
  for (const t of textures) out[t.folder] = (out[t.folder] ?? 0) + 1;
  return out;
}

/** The listing the README carries: one line a file with its size and bytes. */
export function listing(assets) {
  return assets.textures.map((t) => `| \`Textures/${t.folder}/${t.name}.png\` | ${t.width}x${t.height} | ${t.png.length} | ${t.indexed ? 'indexed' : 'RGBA'} | \`${t.sha16}\` |`).join('\n');
}

/** Every PNG the vendored Textures tree carries, as `<Folder>/<Name>.png`. */
export function vendoredTextureFiles(dir = join(ROOT, VENDOR_DIR)) {
  const texDir = join(dir, 'Textures');
  if (!existsSync(texDir)) return [];
  const out = [];
  for (const folder of readdirSync(texDir).sort()) {
    const p = join(texDir, folder);
    if (!statSync(p).isDirectory()) { out.push(folder); continue; }
    for (const f of readdirSync(p).sort()) out.push(`${folder}/${f}`);
  }
  return out;
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const src = args.find((a) => !a.startsWith('--'));
  if (!src) { console.error('usage: node tools/seasonsIliacBayExtract.mjs "<seasons of the iliac bay.dfmod>" [--write]'); process.exit(2); }
  const t0 = Date.now();
  const assets = seasonsAssets(new Uint8Array(readFileSync(src)));
  const dir = join(ROOT, VENDOR_DIR);
  const out = { [MANIFEST_FILE]: Buffer.from(assets.manifestText) };
  for (const t of assets.textures) out[`Textures/${t.folder}/${t.name}.png`] = t.png;
  const counts = folderCounts(assets.textures);
  console.log(`${assets.manifest.ModTitle} ${assets.manifest.ModVersion} by ${assets.manifest.ModAuthor}: ${assets.textures.length} textures (${assets.textures.filter((t) => t.indexed).length} indexed), folders ${Object.entries(counts).map(([f, n]) => `${f}:${n}`).join(' ')}; bundle sha256 ${assets.bundleSha256}; dll ${assets.dll?.name} ${assets.dll?.bytes} bytes ${assets.dll?.sha256}; ${Date.now() - t0} ms`);
  if (assets.strangers.length) console.warn(`${assets.strangers.length} textures not written (the manifest places no such file):`, assets.strangers.join(', '));
  if (assets.dups) console.warn(`${assets.dups} duplicate names skipped`);
  if (assets.missing.length) console.warn(`${assets.missing.length} manifest names the bundle does not carry:`, assets.missing.join(', '));
  if (write) {
    for (const folder of Object.keys(counts)) mkdirSync(join(dir, 'Textures', folder), { recursive: true });
    for (const [rel, bytes] of Object.entries(out)) writeFileSync(join(dir, rel), bytes);
    console.log(`wrote ${Object.keys(out).length} files under ${VENDOR_DIR}/`);
  } else {
    const problems = [];
    for (const [rel, bytes] of Object.entries(out)) {
      const p = join(dir, rel);
      if (!existsSync(p)) problems.push(`${rel}: missing`);
      else if (!readFileSync(p).equals(bytes)) problems.push(`${rel}: differs`);
    }
    for (const f of vendoredTextureFiles(dir)) if (!(`Textures/${f}` in out)) problems.push(`Textures/${f}: not the bundle's`);
    if (problems.length) { console.error(`${problems.length} differences from the tree:\n  ${problems.join('\n  ')}`); process.exit(1); }
    console.log(`the tree carries every file, byte for byte (${Object.keys(out).length} files)`);
  }
}
