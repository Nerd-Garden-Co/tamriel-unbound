#!/usr/bin/env node
// MB-F (DIRECTIVE 40, MODS-PLAN row 52): REANIMATED ANIMALS 1.0 (DaveDraws, Nexus 804) - the author's 82 animation
// frames for TEXTURE.201 (the base animals) out of the shipped bundle and into vendor/reanimated-animals/Textures/,
// by the name DFU's loose-texture importer asks for (`201_<record>-<frame>`). A standalone twin of the extract tools
// (diverseWeaponsExtract.mjs's write, the parked dexExtract.mjs's check-or-write): the texel goes out as an INDEXED
// PNG where it fits one and RGBA where it does not, read back and compared before it is written, so nothing is
// resampled or repainted - the file is the author's picture, byte for byte on screen.
//
//   node tools/reanimatedAnimalsExtract.mjs "<path to>/reanimated animals.dfmod" [--write]
//
// Without --write every file is computed and compared with what the tree carries and a difference is an error;
// with --write the files are written. The manifest goes out verbatim as `Reanimated Animals.dfmod.json`.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readUnityBundle } from '../src/formats/unity/unityBundle.js';
import { readPng } from './pngIO.mjs';
import { encodeSprite, sameOnScreen } from './diverseWeaponsExtract.mjs';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const REANIMATED_GUID = '37221a97-06ef-4b39-8bd3-6c259959353f';
export const VENDOR_DIR = 'vendor/reanimated-animals';
export const MANIFEST_FILE = 'Reanimated Animals.dfmod.json';
/** The one archive the mod redraws: TEXTURE.201, Daggerfall's animals. */
export const ANIMALS_ARCHIVE = 201;
const FRAME_NAME = /^(\d+)_(\d+)-(\d+)$/;

const sha16 = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);
const byName = (a, b) => a.record - b.record || a.frame - b.frame;

/**
 * The bundle read: the manifest and every frame the mod names, encoded. A texture whose name is not
 * `<archive>_<record>-<frame>`, or whose archive is not 201, is a stranger (reported, never written); a second
 * texture of a name is a duplicate (the first stands, as the importer keys by name).
 * @param {Uint8Array} bundleBytes
 */
export function reanimatedAssets(bundleBytes) {
  const bundle = readUnityBundle(bundleBytes);
  const manifest = bundle.textAssets.map((t) => { try { return JSON.parse(t.text); } catch { return null; } }).find((m) => m?.GUID) ?? null;
  if (manifest?.GUID !== REANIMATED_GUID) throw new Error(`the bundle is ${manifest?.ModTitle ?? 'unreadable'} (${manifest?.GUID ?? '-'}), not Reanimated Animals (${REANIMATED_GUID})`);
  const named = new Set((manifest.Files ?? []).map((f) => /\/Textures\/([^/]+)\.png$/.exec(f)?.[1]).filter(Boolean));
  const frames = [];
  const seen = new Set();
  const strangers = [];
  let dups = 0;
  for (const t of bundle.textures) {
    const m = FRAME_NAME.exec(t.name);
    if (!m || Number(m[1]) !== ANIMALS_ARCHIVE || !named.has(t.name)) { strangers.push(t.name); continue; }
    if (seen.has(t.name)) { dups++; continue; }
    seen.add(t.name);
    const img = t.rgba();
    const { png, indexed } = encodeSprite(img);
    if (!sameOnScreen(img, readPng(png))) throw new Error(`${t.name}: the PNG read back differs from the texel`);
    frames.push({ name: t.name, archive: Number(m[1]), record: Number(m[2]), frame: Number(m[3]), width: img.width, height: img.height, png, indexed, sha16: sha16(png) });
  }
  frames.sort(byName);
  const missing = [...named].filter((n) => !seen.has(n)).sort();
  return { manifest, manifestText: `${JSON.stringify(manifest, null, 4)}\n`, frames, strangers, dups, missing, bundleSha256: createHash('sha256').update(bundleBytes).digest('hex') };
}

/** The frame counts per record the files give (contiguous from 0), what the texture door's frame law will read. */
export function frameCounts(frames) {
  const out = {};
  for (const f of frames) {
    const n = out[f.record] ?? 0;
    if (f.frame === n) out[f.record] = n + 1;
  }
  return out;
}

/** The listing the README carries: one line a file with its size and bytes. */
export function listing(assets) {
  return assets.frames.map((f) => `| \`Textures/${f.name}.png\` | ${f.width}x${f.height} | ${f.png.length} | ${f.indexed ? 'indexed' : 'RGBA'} | \`${f.sha16}\` |`).join('\n');
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const src = args.find((a) => !a.startsWith('--'));
  if (!src) { console.error('usage: node tools/reanimatedAnimalsExtract.mjs "<reanimated animals.dfmod>" [--write]'); process.exit(2); }
  const t0 = Date.now();
  const assets = reanimatedAssets(new Uint8Array(readFileSync(src)));
  const dir = join(ROOT, VENDOR_DIR);
  const out = { [MANIFEST_FILE]: Buffer.from(assets.manifestText) };
  for (const f of assets.frames) out[`Textures/${f.name}.png`] = f.png;
  const counts = frameCounts(assets.frames);
  console.log(`${assets.manifest.ModTitle} ${assets.manifest.ModVersion} by ${assets.manifest.ModAuthor}: ${assets.frames.length} frames (${assets.frames.filter((f) => f.indexed).length} indexed), records ${Object.entries(counts).map(([r, n]) => `${r}:${n}`).join(' ')}; bundle sha256 ${assets.bundleSha256}; ${Date.now() - t0} ms`);
  if (assets.strangers.length) console.warn(`${assets.strangers.length} textures not written (not a 201_<record>-<frame> the manifest names):`, assets.strangers.join(', '));
  if (assets.dups) console.warn(`${assets.dups} duplicate names skipped`);
  if (assets.missing.length) console.warn(`${assets.missing.length} manifest names the bundle does not carry:`, assets.missing.join(', '));
  if (write) {
    mkdirSync(join(dir, 'Textures'), { recursive: true });
    for (const [rel, bytes] of Object.entries(out)) writeFileSync(join(dir, rel), bytes);
    console.log(`wrote ${Object.keys(out).length} files under ${VENDOR_DIR}/`);
  } else {
    const problems = [];
    for (const [rel, bytes] of Object.entries(out)) {
      const p = join(dir, rel);
      if (!existsSync(p)) problems.push(`${rel}: missing`);
      else if (!readFileSync(p).equals(bytes)) problems.push(`${rel}: differs`);
    }
    const texDir = join(dir, 'Textures');
    if (existsSync(texDir)) for (const f of readdirSync(texDir)) if (!(`Textures/${f}` in out)) problems.push(`Textures/${f}: not the bundle's`);
    if (problems.length) { console.error(`${problems.length} differences from the tree:\n  ${problems.join('\n  ')}`); process.exit(1); }
    console.log(`the tree carries every file, byte for byte (${Object.keys(out).length} files)`);
  }
}
