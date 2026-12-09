#!/usr/bin/env node
// MB-F (DIRECTIVE 40, MODS-PLAN row 70): VAMPIRE DIVERSITY REVAMPED 1.3 (Harbinger451, Nexus 1032) - the author's 160
// vampire faces (`VampiricFaces-<race>-<sex>-<head>`, Vampiric Options' naming: one for every player head) out of the
// shipped bundle and into vendor/vampire-diversity/Textures/, each encoded losslessly from the bundle's texel and read
// back before it is written; the manifest and the settings verbatim. A standalone twin of tools/reanimatedAnimalsExtract.mjs.
//
//   node tools/vampireDiversityExtract.mjs "<path to>/vampire diversity.dfmod" [--write]
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readUnityBundle } from '../src/formats/unity/unityBundle.js';
import { readPng } from './pngIO.mjs';
import { encodeSprite, sameOnScreen } from './diverseWeaponsExtract.mjs';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const VAMPIRE_DIVERSITY_GUID = '5e29a060-1ae5-407d-992f-77e4ae0d1e38';
export const VENDOR_DIR = 'vendor/vampire-diversity';
export const MANIFEST_FILE = 'VampireDiversity.dfmod.json';
/** `VampiricFaces-<race 1-8>-<sex 0 male, 1 female>-<head 0-9>`. */
export const FACE_NAME = /^VampiricFaces-([1-8])-([01])-(\d)$/;
const sha16 = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);

/** @param {Uint8Array} bundleBytes */
export function vampireDiversityAssets(bundleBytes) {
  const bundle = readUnityBundle(bundleBytes);
  const manifest = bundle.textAssets.map((t) => { try { return JSON.parse(t.text); } catch { return null; } }).find((m) => m?.GUID) ?? null;
  if (manifest?.GUID !== VAMPIRE_DIVERSITY_GUID) throw new Error(`the bundle is ${manifest?.ModTitle ?? 'unreadable'} (${manifest?.GUID ?? '-'}), not Vampire Diversity (${VAMPIRE_DIVERSITY_GUID})`);
  const files = { [MANIFEST_FILE]: Buffer.from(`${JSON.stringify(manifest, null, 4)}\n`) };
  const settings = bundle.textAssets.find((t) => t.name === 'modsettings');
  if (settings) files['modsettings.json'] = Buffer.from(settings.text, 'utf8');
  const dll = bundle.textAssets.find((t) => t.bytes?.length > 1 && t.bytes[0] === 0x4d && t.bytes[1] === 0x5a);
  const faces = [];
  const strangers = [];
  const seen = new Set();
  let dups = 0;
  for (const t of bundle.textures) {
    const m = FACE_NAME.exec(t.name);
    if (!m) { strangers.push(t.name); continue; }
    if (seen.has(t.name)) { dups++; continue; }
    seen.add(t.name);
    const img = t.rgba();
    const { png, indexed } = encodeSprite(img);
    if (!sameOnScreen(img, readPng(png))) throw new Error(`${t.name}: the PNG read back differs from the texel`);
    files[`Textures/${t.name}.png`] = png;
    faces.push({ name: t.name, race: Number(m[1]), female: m[2] === '1', head: Number(m[3]), width: img.width, height: img.height, bytes: png.length, indexed, sha16: sha16(png) });
  }
  faces.sort((a, b) => a.race - b.race || (a.female ? 1 : 0) - (b.female ? 1 : 0) || a.head - b.head);
  return { manifest, files, faces, strangers, dups, dll: dll ? { name: dll.name, bytes: dll.bytes.length, sha16: sha16(dll.bytes) } : null, bundleSha256: createHash('sha256').update(bundleBytes).digest('hex') };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const src = args.find((a) => !a.startsWith('--'));
  if (!src) { console.error('usage: node tools/vampireDiversityExtract.mjs "<vampire diversity.dfmod>" [--write]'); process.exit(2); }
  const a = vampireDiversityAssets(new Uint8Array(readFileSync(src)));
  const dir = join(ROOT, VENDOR_DIR);
  console.log(`${a.manifest.ModTitle} ${a.manifest.ModVersion} by ${a.manifest.ModAuthor}: ${a.faces.length} faces (${a.faces.filter((f) => f.indexed).length} indexed, ${a.faces.reduce((n, f) => n + f.bytes, 0)} bytes), DLL ${a.dll ? `${a.dll.name} ${a.dll.bytes} B ${a.dll.sha16} (read, never run, not written)` : 'none'}; bundle sha256 ${a.bundleSha256}`);
  if (a.strangers.length) console.warn('textures not written (not a VampiricFaces-r-s-h name):', a.strangers.join(', '));
  if (a.dups) console.warn(`${a.dups} duplicate names skipped`);
  if (write) {
    for (const [rel, bytes] of Object.entries(a.files)) { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), bytes); }
    console.log(`wrote ${Object.keys(a.files).length} files under ${VENDOR_DIR}/`);
  } else {
    const problems = Object.entries(a.files).filter(([rel, bytes]) => !existsSync(join(dir, rel)) || !readFileSync(join(dir, rel)).equals(bytes)).map(([rel]) => rel);
    const texDir = join(dir, 'Textures');
    if (existsSync(texDir)) for (const f of readdirSync(texDir)) if (!(`Textures/${f}` in a.files)) problems.push(`Textures/${f}: not the bundle's`);
    if (problems.length) { console.error(`${problems.length} differences from the tree: ${problems.join(', ')}`); process.exit(1); }
    console.log(`the tree carries every file, byte for byte (${Object.keys(a.files).length} files)`);
  }
}
