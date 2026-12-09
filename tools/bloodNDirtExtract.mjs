#!/usr/bin/env node
// MB-F (DIRECTIVE 40, MODS-PLAN row 12): BLOOD N' DIRT 1.0.1 (GoatBoy-11, Nexus 1447) - the mod's one picture, the
// generic blood-and-dirt mask (`BloodMask_Generic`, 1024x1536 RGB24, eight facing columns of 1:2 cells), out of the
// shipped bundle and into vendor/blood-n-dirt/Textures/ as a PNG encoded losslessly from the texel and read back
// before it is written; the manifest, the settings and the three C# sources go out verbatim. A standalone twin of
// tools/reanimatedAnimalsExtract.mjs.
//
//   node tools/bloodNDirtExtract.mjs "<path to>/blood_n_dirt.dfmod" [--write]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readUnityBundle } from '../src/formats/unity/unityBundle.js';
import { readPng } from './pngIO.mjs';
import { encodeSprite, sameOnScreen } from './diverseWeaponsExtract.mjs';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const BLOOD_N_DIRT_GUID = '127f85bd-16d7-4a65-ae33-8f007024792f';
export const VENDOR_DIR = 'vendor/blood-n-dirt';
export const MANIFEST_FILE = 'BloodiedEnemies.dfmod.json';
export const MASK_NAME = 'BloodMask_Generic';
/** The masks the mod reads: the generic one and `BloodMask_<enemy id>` where the bundle has one (1.0.1 ships none). */
const MASK = /^BloodMask_(Generic|\d+)$/;
const TEXT_FILES = Object.freeze({ modsettings: 'modsettings.json', 'BloodOverlay.cs': 'src/BloodOverlay.cs', 'BloodRules.cs': 'src/BloodRules.cs', 'BloodiedEnemiesMod.cs': 'src/BloodiedEnemiesMod.cs' });

const sha16 = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);

/** @param {Uint8Array} bundleBytes */
export function bloodNDirtAssets(bundleBytes) {
  const bundle = readUnityBundle(bundleBytes);
  const manifest = bundle.textAssets.map((t) => { try { return JSON.parse(t.text); } catch { return null; } }).find((m) => m?.GUID) ?? null;
  if (manifest?.GUID !== BLOOD_N_DIRT_GUID) throw new Error(`the bundle is ${manifest?.ModTitle ?? 'unreadable'} (${manifest?.GUID ?? '-'}), not Blood N' Dirt (${BLOOD_N_DIRT_GUID})`);
  const files = { [MANIFEST_FILE]: Buffer.from(`${JSON.stringify(manifest, null, 4)}\n`) };
  const texts = {};
  for (const t of bundle.textAssets) if (TEXT_FILES[t.name]) { files[TEXT_FILES[t.name]] = Buffer.from(t.text, 'utf8'); texts[t.name] = t.text; }
  const masks = [];
  const strangers = [];
  for (const t of bundle.textures) {
    if (!MASK.test(t.name)) { strangers.push(t.name); continue; }
    const img = t.rgba();
    const { png, indexed } = encodeSprite(img);
    if (!sameOnScreen(img, readPng(png))) throw new Error(`${t.name}: the PNG read back differs from the texel`);
    files[`Textures/${t.name}.png`] = png;
    masks.push({ name: t.name, width: img.width, height: img.height, bytes: png.length, indexed, sha16: sha16(png) });
  }
  const missing = Object.keys(TEXT_FILES).filter((n) => !(n in texts));
  return { manifest, files, masks, strangers, missing, bundleSha256: createHash('sha256').update(bundleBytes).digest('hex') };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const src = args.find((a) => !a.startsWith('--'));
  if (!src) { console.error('usage: node tools/bloodNDirtExtract.mjs "<blood_n_dirt.dfmod>" [--write]'); process.exit(2); }
  const a = bloodNDirtAssets(new Uint8Array(readFileSync(src)));
  const dir = join(ROOT, VENDOR_DIR);
  console.log(`${a.manifest.ModTitle} ${a.manifest.ModVersion} by ${a.manifest.ModAuthor}: ${Object.keys(a.files).length} files; masks ${a.masks.map((m) => `${m.name} ${m.width}x${m.height} ${m.bytes} B ${m.indexed ? 'indexed' : 'RGBA'} ${m.sha16}`).join(', ')}; bundle sha256 ${a.bundleSha256}`);
  if (a.strangers.length) console.warn('textures not written (not a mask):', a.strangers.join(', '));
  if (a.missing.length) console.warn('text assets the bundle does not carry:', a.missing.join(', '));
  if (write) {
    for (const [rel, bytes] of Object.entries(a.files)) { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), bytes); }
    console.log(`wrote ${Object.keys(a.files).length} files under ${VENDOR_DIR}/`);
  } else {
    const problems = Object.entries(a.files).filter(([rel, bytes]) => !existsSync(join(dir, rel)) || !readFileSync(join(dir, rel)).equals(bytes)).map(([rel]) => rel);
    if (problems.length) { console.error(`${problems.length} files differ from the tree: ${problems.join(', ')}`); process.exit(1); }
    console.log(`the tree carries every file, byte for byte (${Object.keys(a.files).length} files)`);
  }
}
