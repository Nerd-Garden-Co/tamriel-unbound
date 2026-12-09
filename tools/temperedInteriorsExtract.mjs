#!/usr/bin/env node
// MB-L1 (DIRECTIVE 40, MODS-PLAN row 60): TEMPERED INTERIORS 0.81 (DunnyOfPenwick, Nexus 392) - the mod's nineteen
// textures and its manifest out of the shipped bundle and into vendor/tempered-interiors/, by the names the mod's own
// Textures enum loads them under (`BedTopHi`, `Stain`, ...). A twin of reanimatedAnimalsExtract.mjs: the texel goes out
// as an INDEXED PNG where it fits one and RGBA where it does not, read back and compared before it is written, so
// nothing is resampled or repainted - the file is the bundle's picture as Unity decodes it.
//
//   node tools/temperedInteriorsExtract.mjs "<path to>/tempered-interiors.dfmod" [--write]
//
// Without --write every file is computed and compared with what the tree carries and a difference is an error;
// with --write the files are written. The manifest goes out verbatim as `Tempered-Interiors.dfmod.json`; the DLL
// goes out byte for byte (read for its IL, never run).
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readUnityBundle } from '../src/formats/unity/unityBundle.js';
import { readPng } from './pngIO.mjs';
import { encodeSprite, sameOnScreen } from './diverseWeaponsExtract.mjs';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const TEMPERED_GUID = 'a1ec918d-fad6-4050-99ec-d07043a0308a';
export const VENDOR_DIR = 'vendor/tempered-interiors';
export const MANIFEST_FILE = 'Tempered-Interiors.dfmod.json';
export const DLL_FILE = 'Tempered-Interiors.dll';

const sha16 = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);

/**
 * The bundle read: the manifest, the DLL and every texture the manifest's Files list names, encoded. A texture the
 * manifest does not name is a stranger (reported, never written); a second texture of a name is a duplicate (the
 * first stands, as the mod's TryGetAsset answers the first).
 * @param {Uint8Array} bundleBytes
 */
export function temperedAssets(bundleBytes) {
  const bundle = readUnityBundle(bundleBytes);
  const manifest = bundle.textAssets.map((t) => { try { return JSON.parse(t.text); } catch { return null; } }).find((m) => m?.GUID) ?? null;
  if (manifest?.GUID !== TEMPERED_GUID) throw new Error(`the bundle is ${manifest?.ModTitle ?? 'unreadable'} (${manifest?.GUID ?? '-'}), not Tempered Interiors (${TEMPERED_GUID})`);
  const dll = bundle.textAssets.find((t) => /\.dll$/i.test(t.name));
  if (!dll) throw new Error('the bundle carries no DLL');
  const named = new Set((manifest.Files ?? []).map((f) => /\/Textures\/([^/]+)\.png$/.exec(f)?.[1]).filter(Boolean));
  const textures = [];
  const seen = new Set();
  const strangers = [];
  let dups = 0;
  for (const t of bundle.textures) {
    if (!named.has(t.name)) { strangers.push(t.name); continue; }
    if (seen.has(t.name)) { dups++; continue; }
    seen.add(t.name);
    const img = t.rgba();
    const { png, indexed } = encodeSprite(img);
    if (!sameOnScreen(img, readPng(png))) throw new Error(`${t.name}: the PNG read back differs from the texel`);
    textures.push({ name: t.name, width: img.width, height: img.height, format: t.format, png, indexed, sha16: sha16(png) });
  }
  textures.sort((a, b) => a.name.localeCompare(b.name));
  const missing = [...named].filter((n) => !seen.has(n)).sort();
  return {
    manifest, manifestText: `${JSON.stringify(manifest, null, 4)}\n`, dll: Buffer.from(dll.bytes), textures, strangers, dups, missing,
    bundleSha256: createHash('sha256').update(bundleBytes).digest('hex'),
  };
}

/** The listing the README carries: one line a file with its size and bytes. */
export function listing(assets) {
  return assets.textures.map((f) => `| \`Textures/${f.name}.png\` | ${f.width}x${f.height} | ${f.format === 10 ? 'DXT1' : f.format === 12 ? 'DXT5' : f.format} | ${f.png.length} | ${f.indexed ? 'indexed' : 'RGBA'} | \`${f.sha16}\` |`).join('\n');
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const src = args.find((a) => !a.startsWith('--'));
  if (!src) { console.error('usage: node tools/temperedInteriorsExtract.mjs "<tempered-interiors.dfmod>" [--write]'); process.exit(2); }
  const bytes = new Uint8Array(readFileSync(src));
  const assets = temperedAssets(bytes);
  const dir = join(ROOT, VENDOR_DIR);
  const out = { [MANIFEST_FILE]: Buffer.from(assets.manifestText), [DLL_FILE]: assets.dll };
  for (const f of assets.textures) out[`Textures/${f.name}.png`] = f.png;
  console.log(`${assets.manifest.ModTitle} ${assets.manifest.ModVersion} by ${assets.manifest.ModAuthor}: ${assets.textures.length} textures (${assets.textures.filter((f) => f.indexed).length} indexed), bundle sha256 ${assets.bundleSha256}, dll ${assets.dll.length} bytes sha256 ${createHash('sha256').update(assets.dll).digest('hex')}`);
  console.log(listing(assets));
  if (assets.strangers.length) console.warn(`${assets.strangers.length} textures not written (not named by the manifest):`, assets.strangers.join(', '));
  if (assets.dups) console.warn(`${assets.dups} duplicate names skipped`);
  if (assets.missing.length) console.warn(`${assets.missing.length} manifest names the bundle does not carry:`, assets.missing.join(', '));
  if (write) {
    mkdirSync(join(dir, 'Textures'), { recursive: true });
    for (const [rel, b] of Object.entries(out)) writeFileSync(join(dir, rel), b);
    console.log(`wrote ${Object.keys(out).length} files under ${VENDOR_DIR}/`);
  } else {
    const problems = [];
    for (const [rel, b] of Object.entries(out)) {
      const p = join(dir, rel);
      if (!existsSync(p)) problems.push(`${rel}: missing`);
      else if (!readFileSync(p).equals(b)) problems.push(`${rel}: differs`);
    }
    const texDir = join(dir, 'Textures');
    if (existsSync(texDir)) for (const f of readdirSync(texDir)) if (!(`Textures/${f}` in out)) problems.push(`Textures/${f}: not the bundle's`);
    if (problems.length) { console.error(`${problems.length} differences from the tree:\n  ${problems.join('\n  ')}`); process.exit(1); }
    console.log(`the tree carries every file, byte for byte (${Object.keys(out).length} files)`);
  }
}
