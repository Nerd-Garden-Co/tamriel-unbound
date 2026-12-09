#!/usr/bin/env node
// M2-7 (2026-11-29): COME SAIL AWAY'S HULLS FED TO NAVAL V2'S RIGGING CONTRACT (docs/naval-rigging.md).
//
//   node tools/comeSailAwayRigging.mjs [vendor/come-sail-away/Models] [outFile]
//
// The contract names a ship's parts `<Kind>[_<SailKind>][_<Mast>][_<Index>]`; the mod's prefabs name theirs their own
// way (`CarrackMast2`, `CarrackLargeSquareBoom1`, `SkiffSmallGaffSail2`). This tool reads each hull prefab the
// assembly asks for (112410-112414) as the port instances it, stands every node in the hull's frame, and writes
// `Models/rigging.json`: for each hull, the contract name each EXISTING part answers to and the node path it is, with
// the measurement that named it - never a part the model has not got. What it names:
// - a mast (`Mast` in the node's name, a mesh of its own): `Mast_Fore` / `Mast_Main` / `Mizzen` by its place along the
//   hull (+z forward) - one mast is the main, two are fore and main, three are fore, main and mizzen; a fourth or fifth
//   (the carrack's five) is a GAP the contract has no word for, listed as `unnamed`;
// - a sail (the Animator node the sail's bones and mesh hang under; its kind from its name - Square, Lateen, Gaff,
//   Stay): `Sail_<Kind>_<Mast>_<n>`, the mast the nearest along z, n counting up the mast by the sail's height;
// - the spar the sail hangs from (its parent `*Boom` node): a square sail's spar is the contract's `Yard_<Mast>_<n>`
//   (it pivots at the mast and braces to the wind, which is what a yard is), a lateen's or gaff's its `Boom_<Mast>`;
// - the flag (`FlagObject`): `Flag_1`.
// Everything the contract wants and the model has not got - stays, shrouds, ratlines, sheets, halyards, a bowsprit, a
// named yard on a fore-and-aft rig - is listed under `missing` per hull (ASSET RULE: a gap, never a stand-in). The
// crew billboards whose names carry `Mast` (Master-At-Arms, Quartermaster) are listed under `notParts` so the legacy
// read (rigging.js LEGACY_PATTERNS, which takes them for masts) can be told apart from the model's masts.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './lib/isMain.mjs';
import { instantiatePrefab } from '../src/world/prefabNode.js';
import { classifyPart } from '../src/systems/naval/v2/rigging.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/** The five hulls SpawnBoat asks for, in hull order, with the name the port calls each. */
export const HULL_PREFABS = Object.freeze([[112410, 'Rowboat'], [112411, 'Large Boat'], [112412, 'Small Ship'], [112413, 'Large Galley'], [112414, 'Carrack']]);
const MAST_WORDS = Object.freeze(['Fore', 'Main', 'Mizzen']);
const r3 = (x) => Math.round(x * 1000) / 1000;

/** Every node of an instanced prefab with its path and its position in the hull's frame. */
function nodesOf(root) {
  const out = [];
  const walk = (n, path) => {
    const p = path ? `${path}/${n.name}` : n.name;
    out.push({ node: n, path: p, pos: n.position.map(r3), comps: n.components.map((c) => c.type) });
    for (const c of n.children) walk(c, p);
  };
  walk(root, '');
  return out;
}

/** A model's masts: a node named `*Mast*` that draws a mesh of its own and is no billboard (the crew). */
const isMast = (e) => /mast/i.test(e.node.name) && e.comps.includes('MeshFilter') && !e.comps.includes('BillboardHelper') && !/master|quarter/i.test(e.node.name);
/** A sail: the node an Animator drives whose name says a sail kind (its bones and mesh hang under it). */
const sailKindOf = (name) => (/lateen/i.test(name) ? 'Lateen' : /square/i.test(name) ? 'Square' : /gaff/i.test(name) ? 'Gaff' : /stay/i.test(name) ? 'Stay' : null);
const isSail = (e) => e.comps.includes('Animator') && sailKindOf(e.node.name) != null && /sail/i.test(e.node.name);

/**
 * The hull's rig fed to the contract: `{ hull, prefab, parts: { <contractName>: { node, legacy, kind, ... } },
 * missing: [...], unnamed: [...], notParts: [...], coverage }`.
 */
export function rigOfHull(prefabs, id, hullName) {
  const root = instantiatePrefab(prefabs.prefabs[String(id)], prefabs.components);
  const everything = nodesOf(root);
  // the Large Boat carries her seven sail plans under `Variants` (one switched on for the boat's own): each plan is a
  // rig of its own; the hull-level sail, boom and mast nodes beside them are the mod's switched-off templates
  const variantsRoot = everything.find((e) => e.node.name === 'Variants');
  const under = (e, r) => { for (let n = e.node; n; n = n.parent) if (n === r.node) return true; return false; };
  if (variantsRoot) {
    const variants = {};
    variantsRoot.node.children.forEach((v, i) => {
      const vr = everything.find((e) => e.node === v);
      const own = everything.filter((e) => under(e, vr) && e.node !== v);
      variants[String(i)] = rigOfNodes(own, `${hullName} plan ${i}`, id);
    });
    // a template hangs under a switched-off boom or mast at the hull level: out of the hierarchy, out of the rig
    const hullLevel = everything.filter((e) => !under(e, variantsRoot) && !(e.node.activeInHierarchy === false && /sail|boom|mast/i.test(e.node.name)));
    return { ...rigOfNodes(hullLevel, hullName, id), nodes: everything.length, variants };
  }
  return rigOfNodes(everything, hullName, id);
}

/** The rig of a set of nodes (a hull, or one of the Large Boat's plans). */
function rigOfNodes(all, hullName, id) {
  const masts = all.filter(isMast).sort((a, b) => b.pos[2] - a.pos[2]);   // bow first (+z forward)
  const parts = {};
  const unnamed = [];
  const mastWord = new Map();
  const names = masts.length === 1 ? ['Main'] : masts.length === 2 ? ['Fore', 'Main'] : MAST_WORDS;
  masts.forEach((m, i) => {
    if (i < names.length) { mastWord.set(m, names[i]); parts[`Mast_${names[i]}`] = { node: m.path, legacy: m.node.name, kind: 'mast', z: m.pos[2], height: m.pos[1] }; } else unnamed.push({ node: m.path, legacy: m.node.name, kind: 'mast', z: m.pos[2], why: 'the contract names three masts and a bowsprit; this hull steps more' });
  });
  const nearestMast = (e) => masts.length ? masts.reduce((best, m) => (Math.abs(m.pos[2] - e.pos[2]) < Math.abs(best.pos[2] - e.pos[2]) ? m : best), masts[0]) : null;
  const sails = all.filter(isSail);
  const byMastKind = new Map();
  for (const s of sails) {
    const m = nearestMast(s);
    const word = m ? mastWord.get(m) : null;
    const kind = sailKindOf(s.node.name);
    const key = `${kind}|${word ?? '?'}`;
    if (!byMastKind.has(key)) byMastKind.set(key, []);
    byMastKind.get(key).push({ s, word, kind, m });
  }
  for (const [, list] of byMastKind) {
    list.sort((a, b) => a.s.pos[1] - b.s.pos[1]);   // up the mast
    list.forEach(({ s, word, kind, m }, i) => {
      const n = i + 1;
      if (!word) { unnamed.push({ node: s.path, legacy: s.node.name, kind: 'sail', sail: kind, z: s.pos[2], height: s.pos[1], mastNode: m?.path ?? null, why: m ? 'its mast is one the contract has no word for' : 'no mast to hang it on' }); return; }
      parts[`Sail_${kind}_${word}_${n}`] = { node: s.path, legacy: s.node.name, kind: 'sail', sail: kind.toLowerCase(), mast: word.toLowerCase(), index: n, height: s.pos[1], z: s.pos[2], mastNode: m.path, active: s.node.activeSelf };
      const spar = s.node.parent;
      if (spar && /boom/i.test(spar.name)) {
        const sparName = kind === 'Square' ? `Yard_${word}_${n}` : `Boom_${word}${list.length > 1 ? `_${n}` : ''}`;
        parts[sparName] = { node: all.find((e) => e.node === spar)?.path ?? spar.name, legacy: spar.name, kind: kind === 'Square' ? 'yard' : 'boom', mast: word.toLowerCase(), index: n, note: kind === 'Square' ? 'the spar a square sail hangs from, pivoting at the mast and braced to the wind - the contract\'s yard, under the mod\'s word Boom' : 'the fore-and-aft sail\'s spar' };
      }
    });
  }
  const flags = all.filter((e) => /^FlagObject/i.test(e.node.name));
  flags.forEach((fl, i) => { parts[`Flag_${i + 1}`] = { node: fl.path, legacy: fl.node.name, kind: 'flag', height: fl.pos[1], z: fl.pos[2] }; });
  const notParts = all.filter((e) => /mast/i.test(e.node.name) && !isMast(e)).map((e) => ({ node: e.path, why: 'a crew billboard whose name carries "Mast" - no part of the rig' }));
  const have = new Set(Object.values(parts).map((p) => p.kind));
  const missing = [];
  for (const k of ['stay', 'shroud', 'ratline', 'sheet', 'halyard', 'bowsprit']) if (!have.has(k)) missing.push({ kind: k, why: 'no node of the model is one - the mod draws its standing and running rigging as part of the hull mesh or not at all' });
  if (!have.has('flag')) missing.push({ kind: 'flag', why: 'this hull carries no FlagObject' });
  if (!have.has('yard') && sails.some((s) => sailKindOf(s.node.name) === 'Square')) missing.push({ kind: 'yard', why: 'a square sail with no spar node of its own' });
  if (!masts.length) missing.push({ kind: 'mast', why: 'no mast mesh in the prefab' });
  const contractKinds = ['mast', 'yard', 'sail', 'boom', 'gaff', 'stay', 'shroud', 'ratline', 'sheet', 'halyard', 'flag', 'bowsprit'];
  const coverage = Math.round((contractKinds.filter((k) => have.has(k)).length / contractKinds.length) * 1000) / 1000;
  // what rigging.js's legacy read makes of the same names, so the two can be compared
  const legacy = { has: [...new Set(all.map((e) => classifyPart(e.node.name)).filter(Boolean).map((p) => p.kind))].sort(), unknown: all.filter((e) => !classifyPart(e.node.name)).length };
  return { hull: hullName, prefab: id, nodes: all.length, parts, unnamed, notParts, missing, coverage, legacy };
}


export function comeSailAwayRigging(prefabs) {
  const hulls = {};
  for (const [id, name] of HULL_PREFABS) hulls[id] = rigOfHull(prefabs, id, name);
  return {
    format: 'tuo-csa-rigging',
    contract: 'docs/naval-rigging.md (src/systems/naval/v2/rigging.js)',
    frame: '+z forward (the bow), +y up, +x starboard, metres, the hull prefab\'s root the origin - positions as the port instances the prefab',
    note: 'The contract name each EXISTING part of the mod\'s hulls answers to, with the node path that is it. A part the model has not got is under `missing` (never invented); a mast past the contract\'s three under `unnamed`; the crew billboards the legacy read mistakes for masts under `notParts`. Written by tools/comeSailAwayRigging.mjs off Models/prefabs.json.',
    hulls,
  };
}

if (isMain(import.meta.url)) {
  const [dir = join(ROOT, 'vendor/come-sail-away/Models'), out = join(dir, 'rigging.json')] = process.argv.slice(2);
  const prefabs = JSON.parse(readFileSync(join(dir, 'prefabs.json'), 'utf8'));
  const rig = comeSailAwayRigging(prefabs);
  writeFileSync(out, `${JSON.stringify(rig, null, 1)}\n`);
  for (const h of Object.values(rig.hulls)) console.log(`  ${h.hull} (${h.prefab}): ${Object.keys(h.parts).length} parts named, coverage ${h.coverage}; missing ${h.missing.map((m) => m.kind).join(', ') || 'none'}; unnamed ${h.unnamed.length}; legacy read has ${h.legacy.has.join(',')}`);
  console.log(`wrote ${out}`);
}
