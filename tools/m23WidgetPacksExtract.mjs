#!/usr/bin/env node
// M2-3 (DIRECTIVE 42, MODS2-PLAN row M2-3): the four first-person weapon packs out of their shipped bundles - Weapon
// Widget 1.6.5 (173 double-scale idles), Shield Widget 1.6 (the 600 already vendored: checked, never rewritten), Tome of
// Battle 2.1.1 (its five power-indicator pictures) and the Tome of Battle Addendum 1.0.1 (1,104 weapon frames and the 64
// XML rects beside the paper-doll pictures). Every picture goes out as an INDEXED PNG where it fits one and RGBA where
// it does not, read back and compared drawn pixel for drawn pixel before it is written; the manifest, settings, presets
// and item templates go out verbatim; the DLL is read for its IL (tools/ilDump.py) and never run or written.
//
//   node tools/m23WidgetPacksExtract.mjs <pack> "<path to>/<mod>.dfmod" [--write]
//
// Without --write every file is computed and compared with what the tree carries and a difference is an error.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readUnityBundle } from '../src/formats/unity/unityBundle.js';
import { readPng } from './pngIO.mjs';
import { encodeSprite, sameOnScreen } from './diverseWeaponsExtract.mjs';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export const PACKS = Object.freeze({
  'weapon-widget': Object.freeze({ guid: '9f301f2b-298b-43d8-8f3f-c54deaa841e0', manifest: 'weapon-widget.dfmod.json', text: Object.freeze({ modsettings: 'modsettings.json' }), pictures: 173, rects: 0 }),
  'shield-widget': Object.freeze({ guid: 'e59d8114-e9a2-4e8e-84e8-4666475dbb9f', manifest: 'shield-widget.dfmod.json', text: Object.freeze({ modsettings: 'modsettings.json', modpresets: 'modpresets.json' }), pictures: 600, rects: 0, keep: true }),
  'tome-of-battle': Object.freeze({ guid: 'a166c215-0a5a-4582-8bf3-8be8df80d5e5', manifest: 'tome-of-battle.dfmod.json', text: Object.freeze({ modsettings: 'modsettings.json' }), pictures: 5, rects: 0 }),
  'tome-of-battle-addendum': Object.freeze({ guid: '6822ca28-0f8c-4bcd-9347-50ba0a2419d6', manifest: 'tome-of-battle-addendum.dfmod.json', text: Object.freeze({ modsettings: 'modsettings.json', ItemTemplates: 'ItemTemplates.json' }), pictures: 1104, rects: 64 }),
});
export const vendorDir = (pack) => `vendor/${pack}`;

const TEXTURE_PATH = /\/Textures\/([^/]+)\.(png|xml)$/i;   // the Addendum's manifest spells 340 of its pictures .PNG
const sha16 = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);
const byName = (a, b) => a.name.localeCompare(b.name);

/**
 * The bundle read for one pack: the manifest, the verbatim text assets, every picture and rect the manifest places
 * under Textures/. A picture the manifest does not place is a stranger (reported, never written); a second of a name is
 * a duplicate (the first stands, as Mod.GetAsset answers by name).
 * @param {string} pack @param {Uint8Array} bundleBytes
 */
export function packAssets(pack, bundleBytes) {
  const spec = PACKS[pack];
  if (!spec) throw new Error(`no such pack: ${pack} (${Object.keys(PACKS).join(', ')})`);
  const bundle = readUnityBundle(bundleBytes);
  const manifest = bundle.textAssets.map((t) => { try { return JSON.parse(t.text); } catch { return null; } }).find((m) => m?.GUID) ?? null;
  if (manifest?.GUID !== spec.guid) throw new Error(`the bundle is ${manifest?.ModTitle ?? 'unreadable'} (${manifest?.GUID ?? '-'}), not ${pack} (${spec.guid})`);
  // a paper-doll picture and its rect share a stem (112391_1-0.PNG beside 112391_1-0.xml), so a stem places both
  const placed = new Map();
  for (const f of manifest.Files ?? []) {
    const m = TEXTURE_PATH.exec(f);
    if (m) placed.set(m[1], (placed.get(m[1]) ?? new Set()).add(m[2].toLowerCase()));
  }
  const places = (name, ext) => placed.get(name)?.has(ext) === true;
  const textures = [];
  const rects = [];
  const seen = new Set();
  const strangers = [];
  let dups = 0;
  for (const t of bundle.textures) {
    if (!places(t.name, 'png')) { strangers.push(t.name); continue; }
    if (seen.has(t.name)) { dups++; continue; }
    seen.add(t.name);
    const img = t.rgba();
    const { png, indexed } = encodeSprite(img);
    if (!sameOnScreen(img, readPng(png))) throw new Error(`${t.name}: the PNG read back differs from the texel`);
    textures.push({ name: t.name, width: img.width, height: img.height, format: t.format, png, indexed, sha16: sha16(png), texel: img });
  }
  const text = {};
  for (const t of bundle.textAssets) {
    if (places(t.name, 'xml') && /^<\?xml/.test(t.text.trimStart())) {
      if (seen.has(`${t.name}.xml`)) { dups++; continue; }
      seen.add(`${t.name}.xml`);
      rects.push({ name: t.name, bytes: Buffer.from(t.bytes) });
      continue;
    }
    if (spec.text[t.name]) text[spec.text[t.name]] = Buffer.from(t.bytes);
  }
  textures.sort(byName);
  rects.sort(byName);
  const missing = [...placed].flatMap(([n, exts]) => [...exts].filter((ext) => !seen.has(ext === 'xml' ? `${n}.xml` : n)).map((ext) => `${n}.${ext}`)).sort();
  const dll = bundle.textAssets.find((t) => /\.dll$/i.test(t.name)) ?? null;
  return {
    pack,
    manifest,
    manifestText: `${JSON.stringify(typeof manifest.ContactInfo === 'string' && manifest.ContactInfo.includes('@') ? { ...manifest, ContactInfo: '' } : manifest, null, 4)}\n`,
    text,
    textures,
    rects,
    strangers,
    dups,
    missing,
    bundleSha256: createHash('sha256').update(bundleBytes).digest('hex'),
    dll: dll ? { name: dll.name, bytes: dll.bytes.length, sha256: createHash('sha256').update(dll.bytes).digest('hex') } : null,
  };
}

/** The files the pack carries on disk, relative to its folder: the manifest, the text assets, Textures/<name>.(png|xml). */
export function packFiles(assets) {
  const spec = PACKS[assets.pack];
  const out = { [spec.manifest]: Buffer.from(assets.manifestText) };
  for (const [file, bytes] of Object.entries(assets.text)) out[file] = bytes;
  for (const t of assets.textures) out[`Textures/${t.name}.png`] = t.png;
  for (const r of assets.rects) out[`Textures/${r.name}.xml`] = r.bytes;
  return out;
}

/** The listing the README carries: one line a picture or rect with its size and bytes. */
export function listing(assets) {
  const pics = assets.textures.map((t) => `| \`Textures/${t.name}.png\` | ${t.width}x${t.height} | ${t.png.length} | ${t.indexed ? 'indexed' : 'RGBA'} | \`${t.sha16}\` |`);
  const xml = assets.rects.map((r) => `| \`Textures/${r.name}.xml\` | rect | ${r.bytes.length} | verbatim | \`${sha16(r.bytes)}\` |`);
  return [...pics, ...xml].join('\n');
}

/** Everything under the pack's Textures/ on disk. */
export function vendoredTextureFiles(dir) {
  const texDir = join(dir, 'Textures');
  return existsSync(texDir) ? readdirSync(texDir).sort() : [];
}

/**
 * Shield Widget's 600 were vendored by SW1 and reversed on disk by SW4 (the reader of the day answered Unity's bottom-up
 * rows); the tree's file is the picture the game draws, so the check asks whether each drawn pixel matches the bundle's
 * texel as the reader answers it now, or that texel with its rows reversed - and says which.
 */
export function compareOnDisk(assets, dir) {
  const out = { same: 0, flipped: 0, differ: [], missing: [] };
  for (const t of assets.textures) {
    const p = join(dir, 'Textures', `${t.name}.png`);
    if (!existsSync(p)) { out.missing.push(t.name); continue; }
    const disk = readPng(readFileSync(p));
    if (sameOnScreen(t.texel, disk)) { out.same++; continue; }
    const row = t.width * 4;
    const flipped = new Uint8Array(t.texel.data.length);
    for (let y = 0; y < t.height; y++) flipped.set(t.texel.data.subarray(y * row, (y + 1) * row), (t.height - 1 - y) * row);
    if (sameOnScreen({ width: t.width, height: t.height, data: flipped }, disk)) out.flipped++;
    else out.differ.push(t.name);
  }
  return out;
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const [pack, src] = args.filter((a) => !a.startsWith('--'));
  if (!pack || !src) { console.error('usage: node tools/m23WidgetPacksExtract.mjs <pack> "<mod>.dfmod" [--write]'); process.exit(2); }
  const t0 = Date.now();
  const assets = packAssets(pack, new Uint8Array(readFileSync(src)));
  const spec = PACKS[pack];
  const dir = join(ROOT, vendorDir(pack));
  const out = packFiles(assets);
  console.log(`${assets.manifest.ModTitle} ${assets.manifest.ModVersion} by ${assets.manifest.ModAuthor}: ${assets.textures.length} pictures (${assets.textures.filter((t) => t.indexed).length} indexed), ${assets.rects.length} rects, text ${Object.keys(assets.text).join(' ')}; bundle sha256 ${assets.bundleSha256} (${readFileSync(src).length} bytes); dll ${assets.dll?.name} ${assets.dll?.bytes} bytes ${assets.dll?.sha256}; ${Date.now() - t0} ms`);
  if (assets.textures.length !== spec.pictures || assets.rects.length !== spec.rects) console.warn(`expected ${spec.pictures} pictures and ${spec.rects} rects`);
  if (assets.strangers.length) console.warn(`${assets.strangers.length} pictures not written (the manifest places no such file):`, assets.strangers.join(', '));
  if (assets.dups) console.warn(`${assets.dups} duplicate names skipped`);
  if (assets.missing.length) console.warn(`${assets.missing.length} manifest names the bundle does not carry:`, assets.missing.join(', '));
  if (spec.keep) {
    const c = compareOnDisk(assets, dir);
    console.log(`${pack}: the vendored pictures against the bundle - ${c.same} same, ${c.flipped} same with the rows reversed, ${c.differ.length} differ, ${c.missing.length} missing${c.differ.length ? `: ${c.differ.slice(0, 10).join(', ')}` : ''}`);
    const extra = vendoredTextureFiles(dir).filter((f) => !(`Textures/${f}` in out));
    if (extra.length) console.warn(`${extra.length} files under Textures/ the bundle does not give:`, extra.slice(0, 10).join(', '));
    for (const file of Object.keys(assets.text)) {
      const p = join(dir, file);
      console.log(`${file}: ${existsSync(p) ? (readFileSync(p).equals(out[file]) ? 'byte for byte' : 'DIFFERS') : 'missing'}`);
    }
    process.exit(c.differ.length || c.missing.length ? 1 : 0);
  }
  if (write) {
    mkdirSync(join(dir, 'Textures'), { recursive: true });
    for (const [rel, bytes] of Object.entries(out)) writeFileSync(join(dir, rel), bytes);
    console.log(`wrote ${Object.keys(out).length} files under ${vendorDir(pack)}/`);
  } else {
    const problems = [];
    for (const [rel, bytes] of Object.entries(out)) {
      const p = join(dir, rel);
      if (!existsSync(p)) problems.push(`${rel}: missing`);
      else if (!readFileSync(p).equals(bytes)) problems.push(`${rel}: differs`);
    }
    for (const f of vendoredTextureFiles(dir)) if (!(`Textures/${f}` in out)) problems.push(`Textures/${f}: not the bundle's`);
    if (problems.length) { console.error(`${problems.length} differences from the tree:\n  ${problems.slice(0, 20).join('\n  ')}`); process.exit(1); }
    console.log(`the tree carries every file, byte for byte (${Object.keys(out).length} files)`);
  }
}
