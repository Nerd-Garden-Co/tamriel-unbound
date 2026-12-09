#!/usr/bin/env node
// MB-L4 (DIRECTIVE 40, MODS-PLAN row 41): MONSTER UNIVERSITY 1.0.0 (DunnyOfPenwick, Nexus 728) out of the shipped
// bundle into vendor/monster-university/. Like its author's Penwick Papers the manifest's `Files` list names nine
// C# scripts, but the bundle ships only the compiled DLL: the law is read off il/Monster-University.il.txt
// (tools/ilDump.py), the DLL is carried read-never-run. The mod ships no settings, no art and no sound - the
// pack's per-feature switches are the port's own (pack.json `features`), named after the DLL's feature classes.
//
//   node tools/monsterUniversityExtract.mjs "<path to monster-university.dfmod>" [--write]
//
// Without --write every file is computed and compared with what the tree carries and a difference is an error.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readUnityBundle } from '../src/formats/unity/unityBundle.js';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const MU_GUID = '2e537e97-342f-41ca-9e39-96df405fe894';
export const PACK = 'monster-university';
export const VENDOR_DIR = `vendor/${PACK}`;
export const MANIFEST_FILE = 'Monster-University.dfmod.json';
const DLL_FILE = 'Monster-University.dll';
// hand-written, not the bundle's: left out of the byte-for-byte audit.
const GENERATED = new Set(['pack.json', 'README.md', 'tables.json', `il/${DLL_FILE.replace(/\.dll$/, '')}.il.txt`]);

const sha = (b) => createHash('sha256').update(b).digest('hex');

/** The pack's files out of the bundle (`Map rel -> bytes` under vendor/monster-university/), with a report. */
export function monsterUniversityAssets(bundleBytes) {
  const bundle = readUnityBundle(bundleBytes);
  const manifest = bundle.textAssets.map((t) => { try { return JSON.parse(t.text); } catch { return null; } }).find((m) => m?.GUID) ?? null;
  if (manifest?.GUID !== MU_GUID) throw new Error(`the bundle is ${manifest?.ModTitle ?? 'unreadable'} (${manifest?.GUID ?? '-'}), not Monster University (${MU_GUID})`);
  const out = new Map();
  const report = [];
  out.set(MANIFEST_FILE, Buffer.from(`${JSON.stringify(manifest, null, 4)}\n`));
  const strangers = [];
  for (const t of bundle.textAssets) {
    const bytes = t.bytes ? Buffer.from(t.bytes) : Buffer.from(t.text ?? '', 'utf8');
    if (/\.dfmod$/i.test(t.name)) continue; // the manifest, already written parsed
    if (/\.dll$/i.test(t.name)) { out.set(t.name, bytes); continue; } // the law source, read never, run never
    strangers.push(t.name);
  }
  const dll = out.get(DLL_FILE) ?? null;
  const sources = (manifest.Files ?? []).filter((f) => /\.cs$/i.test(f));
  const deps = (manifest.Dependencies ?? []).map((d) => `${d.Name}${d.IsOptional ? ' (optional)' : ''}${d.IsPeer ? ' (peer)' : ''}`);
  report.push(`${manifest.ModTitle} ${manifest.ModVersion} by ${manifest.ModAuthor}: ${bundle.textAssets.length} text assets, ${(bundle.textures ?? []).length} textures, 0 clips; DLL ${dll ? `${dll.length} bytes (read never, run never), sha256 ${sha(dll)}` : 'MISSING'}; bundle sha256 ${sha(bundleBytes)}`);
  report.push(`the manifest names ${sources.length} C# sources, none of which ships: ${sources.map((f) => f.slice(f.lastIndexOf('/') + 1)).join(', ')}`);
  report.push(`dependencies: ${deps.length ? deps.join(', ') : 'none'}`);
  if (strangers.length) report.push(`${strangers.length} assets not written: ${strangers.join(', ')}`);
  return { manifest, out, report, sources, deps, bundleSha256: sha(bundleBytes), dllSha256: dll ? sha(dll) : null };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const src = args.find((a) => !a.startsWith('--'));
  if (!src) { console.error('usage: node tools/monsterUniversityExtract.mjs "<monster-university.dfmod>" [--write]'); process.exit(2); }
  const assets = monsterUniversityAssets(new Uint8Array(readFileSync(src)));
  console.log(assets.report.join('\n'));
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
