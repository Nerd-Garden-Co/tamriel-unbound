#!/usr/bin/env node
// M2-9 (DIRECTIVE 42, MODS2-PLAN.md row M2-9): the five shipped bundles of Paints And Dyes 1.0.3 (Ralzar, Nexus 240),
// Skulduggery - A Thief Overhaul 1.1.1 (Ralzar, Nexus 217), Skulduggery Fixer 1.0 (RedRoryOTheGlen, Nexus 1196),
// Trespasser 1.2.1 (RedRoryOTheGlen, Nexus 1199) and Lousy Lycans 1.0.0 (Ralzar, Nexus 125) out of their .dfmod
// files into vendor/<slug>/: the manifest, the mod's own ItemTemplates.json / modsettings.json verbatim, the
// compiled DLL (read never, run never - its IL under il/ is tools/ilDump.py's), and every Texture2D as PNG at its
// own size, indexed where the picture fits a palette, every file read back and compared drawn pixel for drawn
// pixel before it is written. No bundle carries a C# source: the laws are read off the IL.
//
//   node tools/m29PacksExtract.mjs <slug> "<path to the .dfmod>" [--write]
//
// Without --write every file is computed and compared with what the tree carries; a difference is an error.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readUnityBundle } from '../src/formats/unity/unityBundle.js';
import { readPng } from './pngIO.mjs';
import { encodeSprite, sameOnScreen } from './diverseWeaponsExtract.mjs';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const sha = (b) => createHash('sha256').update(b).digest('hex');

/** The five packs: the bundle's GUID (the one check that the right file was handed in), the vendor folder, the
 *  manifest's file name, and the files the tree writes by hand (left out of the byte-for-byte audit). */
export const M29_PACKS = Object.freeze({
  'paints-and-dyes': { guid: '3d530ed8-141b-4ef4-8f17-77b0dc557811', manifest: 'paints-and-dyes.dfmod.json', generated: ['README.md', 'il/Paints_And_Dyes.il.txt'] },
  'skulduggery': { guid: '8263c411-5630-4f5c-a73e-4df5fa46cdbb', manifest: 'skulduggery.dfmod.json', generated: ['README.md', 'il/Skulduggery_-_A_Thief_Overhaul.il.txt'] },
  'skulduggery-fixer': { guid: 'c21c9980-37f6-4569-b2ae-4d338be1570a', manifest: 'skulduggery-fixer.dfmod.json', generated: ['README.md', 'tables.json', 'il/Skulduggery_Fixer.il.txt'] },
  'trespasser': { guid: '6634dc2b-5feb-4bd6-9de5-a2bc9937651f', manifest: 'trespasser.dfmod.json', generated: ['README.md', 'il/Trespasser.il.txt'] },
  'lousy-lycans': { guid: 'd79e24b9-8a06-404c-b2d2-f7184e8eb7cb', manifest: 'lousy-lycans.dfmod.json', generated: ['README.md', 'il/Lousy_Lycans.il.txt'] },
});

/** The pack's files out of the bundle (`Map rel -> bytes` under vendor/<slug>/), with a report. */
export function m29PackAssets(slug, bundleBytes) {
  const spec = M29_PACKS[slug];
  if (!spec) throw new Error(`no such pack: ${slug} (${Object.keys(M29_PACKS).join(', ')})`);
  const bundle = readUnityBundle(bundleBytes);
  const manifestAsset = bundle.textAssets.find((t) => { try { return JSON.parse(t.text ?? '')?.GUID; } catch { return false; } });
  const manifest = manifestAsset ? JSON.parse(manifestAsset.text) : null;
  if (manifest?.GUID !== spec.guid) throw new Error(`the bundle is ${manifest?.ModTitle ?? 'unreadable'} (${manifest?.GUID ?? '-'}), not ${slug} (${spec.guid})`);
  const out = new Map();
  out.set(spec.manifest, Buffer.from(`${JSON.stringify(manifest, null, 4)}\n`));
  const report = [];
  let dll = null;
  for (const t of bundle.textAssets) {
    if (t === manifestAsset) continue;
    const bytes = t.bytes ? Buffer.from(t.bytes) : Buffer.from(t.text ?? '', 'utf8');
    if (/\.dll$/i.test(t.name)) { dll = bytes; out.set(t.name, bytes); continue; }
    if (t.name === 'ItemTemplates' || t.name === 'modsettings') { out.set(`${t.name}.json`, bytes); continue; }
    report.push(`text asset not written: ${t.name}`);
  }
  if (!dll) throw new Error('the bundle carries no DLL');
  let indexed = 0;
  for (const tex of bundle.textures) {
    const px = tex.rgba();
    const img = px;
    const { png, indexed: ix } = encodeSprite(img);
    const back = readPng(png);
    if (!sameOnScreen(img, back)) throw new Error(`${tex.name}: the PNG does not read back as the bundle's picture`);
    if (ix) indexed++;
    out.set(`Textures/${tex.name}.png`, Buffer.from(png));
  }
  report.unshift(`${manifest.ModTitle} ${manifest.ModVersion} by ${manifest.ModAuthor}: DLL ${dll.length} bytes (read never, run never) sha256 ${sha(dll)}; ${bundle.textures.length} textures (${indexed} indexed); bundle sha256 ${sha(bundleBytes)} (${bundleBytes.length} bytes)`);
  return { manifest, out, report, bundleSha256: sha(bundleBytes), dllSha256: sha(dll) };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const [slug, src] = args.filter((a) => !a.startsWith('--'));
  if (!slug || !src) { console.error('usage: node tools/m29PacksExtract.mjs <slug> "<bundle.dfmod>" [--write]'); process.exit(2); }
  const assets = m29PackAssets(slug, new Uint8Array(readFileSync(src)));
  console.log(assets.report.join('\n'));
  const dir = join(ROOT, 'vendor', slug);
  if (write) {
    for (const [rel, b] of assets.out) { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), b); }
    console.log(`wrote ${assets.out.size} files under vendor/${slug}/`);
  } else {
    const generated = new Set(M29_PACKS[slug].generated);
    const problems = [];
    for (const [rel, b] of assets.out) {
      const p = join(dir, rel);
      if (!existsSync(p)) problems.push(`${rel}: missing`);
      else if (!readFileSync(p).equals(b)) problems.push(`${rel}: differs`);
    }
    const walk = (d, rel = '') => { for (const f of readdirSync(d)) { const r = rel ? `${rel}/${f}` : f; if (statSync(join(d, f)).isDirectory()) walk(join(d, f), r); else if (!assets.out.has(r) && !generated.has(r)) problems.push(`${r}: not the bundle's`); } };
    if (existsSync(dir)) walk(dir);
    if (problems.length) { console.error(`${problems.length} differences from the tree:\n  ${problems.join('\n  ')}`); process.exit(1); }
    console.log(`the tree carries every file, byte for byte (${assets.out.size} files)`);
  }
}
