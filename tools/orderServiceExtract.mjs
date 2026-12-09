#!/usr/bin/env node
// M2-12 (DIRECTIVE 42 ruling (b), MODS2-PLAN row M2-12): Ralzar's OrderService out of its shipped bundle and into
// vendor/order-service/ as data - the manifest verbatim, the two menu panels (BLANKMENU_3 130x51, BLANKMENU_4 130x60) as
// PNG read back and compared before they are written, the DLL byte for byte (read never, run never; its IL is the law
// `src/net/orders/` restates). The bundle ships no C#.
//
//   node tools/orderServiceExtract.mjs "<path to orderservice.dfmod>" [--write]
//
// Without --write every file is computed and compared with what the tree carries; a difference is an error.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readUnityBundle } from '../src/formats/unity/unityBundle.js';
import { readPng } from './pngIO.mjs';
import { encodeSprite, sameOnScreen } from './diverseWeaponsExtract.mjs';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const PACK = 'order-service';
export const MANIFEST = 'orderservice.dfmod.json';
export const PANELS = Object.freeze(['BLANKMENU_3', 'BLANKMENU_4']);
export const sha256 = (b) => createHash('sha256').update(b).digest('hex');

/** The plan over the bundle's own lists: the manifest, the DLL (named, written as data), the two panels, the rest refused. */
export function planOrderBundle(textAssets, textures) {
  const plan = { manifest: null, dll: null, panels: [], refused: [] };
  for (const t of textAssets) {
    if (/\.dll$/i.test(t.name)) { plan.dll = t; continue; }
    if (/\.dfmod$/i.test(t.name)) { plan.manifest = t; continue; }
    plan.refused.push(t.name);
  }
  for (const t of textures) {
    if (PANELS.includes(t.name)) plan.panels.push(t); else plan.refused.push(t.name);
  }
  plan.panels.sort((a, b) => (a.name < b.name ? -1 : 1));
  return plan;
}

const textBytes = (t) => (t.bytes instanceof Uint8Array ? Buffer.from(t.bytes) : Buffer.from(t.text, 'utf8'));

/** Every file the pack takes, `path -> bytes`. */
export function orderPackFiles(plan) {
  const out = {};
  if (plan.manifest) out[MANIFEST] = textBytes(plan.manifest);
  if (plan.dll) out[plan.dll.name] = textBytes(plan.dll);
  for (const t of plan.panels) {
    const img = t.texture ? t.texture.rgba() : t.rgba();
    const { png } = encodeSprite(img);
    if (!sameOnScreen(img, readPng(png))) throw new Error(`${t.name}: the PNG read back differs from the texel`);
    out[`Textures/${t.name}.png`] = png;
  }
  return out;
}

export function extractOrderService(bundlePath, { write = false } = {}) {
  const bundle = readUnityBundle(readFileSync(bundlePath));
  const plan = planOrderBundle(bundle.textAssets, bundle.textures);
  if (!plan.manifest || !plan.dll || plan.panels.length !== PANELS.length) throw new Error(`${bundlePath}: not the OrderService bundle (${plan.refused.join(', ')})`);
  const files = orderPackFiles(plan);
  const dir = join(ROOT, 'vendor', PACK);
  const report = [];
  for (const [rel, bytes] of Object.entries(files)) {
    const path = join(dir, rel);
    const same = existsSync(path) && Buffer.compare(readFileSync(path), bytes) === 0;
    if (write && !same) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, bytes); }
    report.push({ file: `vendor/${PACK}/${rel}`, bytes: bytes.length, sha256: sha256(bytes), same, written: write && !same });
  }
  return { plan: { refused: plan.refused, panels: plan.panels.map((p) => p.name) }, files: report };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const bundle = args.find((a) => !a.startsWith('--'));
  if (!bundle) { console.error('usage: node tools/orderServiceExtract.mjs "<orderservice.dfmod>" [--write]'); process.exit(2); }
  const r = extractOrderService(bundle, { write });
  for (const f of r.files) console.log(`${f.written ? 'wrote' : f.same ? 'same ' : 'DIFF '} ${f.file} ${f.bytes} B sha256 ${f.sha256}`);
  if (r.plan.refused.length) console.log(`refused: ${r.plan.refused.join(', ')}`);
  process.exit(!write && r.files.some((f) => !f.same) ? 1 : 0);
}
