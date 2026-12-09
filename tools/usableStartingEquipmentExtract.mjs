#!/usr/bin/env node
// M2-5 (DIRECTIVE 42 (a), MODS2-PLAN.md row M2-5): USABLE STARTING EQUIPMENT 1.0.5 (Ralzar, Nexus 232) out of the
// shipped bundle into vendor/usable-starting-equipment/. The bundle carries only the manifest and the compiled DLL
// (its Files list names a .cs that is not a text asset): the law is read off il/Usable_Starting_Equipment.il.txt
// (tools/ilDump.py), the DLL carried read-never-run.
//
//   node tools/usableStartingEquipmentExtract.mjs "<path to usable starting equipment.dfmod>" [--write]
//
// Without --write every file is computed and compared with what the tree carries and a difference is an error.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readUnityBundle } from '../src/formats/unity/unityBundle.js';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const USE_GUID = '231a003d-95c6-4ee6-99a0-ae706e9c11f1';
export const PACK = 'usable-starting-equipment';
export const VENDOR_DIR = `vendor/${PACK}`;
export const MANIFEST_FILE = 'usable-starting-equipment.dfmod.json';
export const DLL_FILE = 'Usable Starting Equipment.dll';
// hand-written, not the bundle's: left out of the byte-for-byte audit.
const GENERATED = new Set(['pack.json', 'README.md', 'StartingSets.json', 'il/Usable_Starting_Equipment.il.txt']);

const sha = (b) => createHash('sha256').update(b).digest('hex');

/** The pack's files out of the bundle (`Map rel -> bytes` under vendor/usable-starting-equipment/), with a report. */
export function usableStartingEquipmentAssets(bundleBytes) {
  const bundle = readUnityBundle(bundleBytes);
  const manifest = bundle.textAssets.map((t) => { try { return JSON.parse(t.text); } catch { return null; } }).find((m) => m?.GUID) ?? null;
  if (manifest?.GUID !== USE_GUID) throw new Error(`the bundle is ${manifest?.ModTitle ?? 'unreadable'} (${manifest?.GUID ?? '-'}), not Usable Starting Equipment (${USE_GUID})`);
  const out = new Map();
  out.set(MANIFEST_FILE, Buffer.from(`${JSON.stringify(manifest, null, 4)}\n`));
  const strangers = [];
  let dll = null;
  for (const t of bundle.textAssets) {
    if (/\.dfmod$/i.test(t.name)) continue;
    const bytes = t.bytes ? Buffer.from(t.bytes) : Buffer.from(t.text ?? '', 'utf8');
    if (/\.dll$/i.test(t.name)) { dll = bytes; out.set(DLL_FILE, bytes); continue; }
    strangers.push(t.name);
  }
  if (!dll) throw new Error('the bundle carries no DLL');
  const report = [`${manifest.ModTitle} ${manifest.ModVersion} by ${manifest.ModAuthor}: DLL ${dll.length} bytes (read never, run never) sha256 ${sha(dll)}; ${bundle.textures.length} textures; bundle sha256 ${sha(bundleBytes)} (${bundleBytes.length} bytes)`];
  if (strangers.length) report.push(`${strangers.length} text assets not written: ${strangers.join(', ')}`);
  return { manifest, out, report, bundleSha256: sha(bundleBytes), dllSha256: sha(dll) };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const src = args.find((a) => !a.startsWith('--'));
  if (!src) { console.error('usage: node tools/usableStartingEquipmentExtract.mjs "<usable starting equipment.dfmod>" [--write]'); process.exit(2); }
  const assets = usableStartingEquipmentAssets(new Uint8Array(readFileSync(src)));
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
