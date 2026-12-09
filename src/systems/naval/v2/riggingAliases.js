// @ts-check
// M2-7 (2026-11-29): COME SAIL AWAY'S HULLS UNDER NAVAL V2'S RIGGING CONTRACT. rigging.js reads a model by the NAMES of
// its parts (docs/naval-rigging.md); the mod's prefabs name theirs their own way, and the legacy patterns read them
// loosely (every `*SailBones`/`*SailMesh` child as a sail of its own, the crew's "Master-At-Arms" as a mast, a square
// sail's spar as a sail). tools/comeSailAwayRigging.mjs measured each hull and wrote Models/rigging.json: the contract
// name each EXISTING part answers to and the node path that is it, the masts the contract has no word for under
// `unnamed`, what the model has not got under `missing`. This law turns that table into what readRig takes - the
// contract names - and keeps the node each name drives, so a pose lands on the right node. Nothing is invented: a
// part the table lacks is not in the list, and `gaps(hull)` says what is missing. Pure over the table.
import { readRig } from './rigging.js';

/** Where the vendored table is served (a pin reads it off the disk). */
export const CSA_RIGGING_URL = new URL('../../../../vendor/come-sail-away/Models/rigging.json', import.meta.url).href;

/** The hull prefab ids the table covers, by the port's hull index (comeSailAwayHulls.js). */
export const HULL_PREFAB_IDS = Object.freeze([112410, 112411, 112412, 112413, 112414]);

/** The table's entry for a hull, and for the Large Boat its sail plan when one is asked (`variant` 0..6). */
export function rigTableOf(table, hull, variant = null) {
  const h = table?.hulls?.[String(HULL_PREFAB_IDS[hull])] ?? null;
  if (!h) return null;
  if (variant != null && h.variants) return h.variants[String(variant)] ?? null;
  return h;
}

/**
 * The contract names a hull answers to, in the table's order - what `readRig` takes - and each name's node path.
 * @returns {{ names: string[], nodeOf: Map<string, string>, legacyOf: Map<string, string> }}
 */
export function aliasRig(table, hull, variant = null) {
  const h = rigTableOf(table, hull, variant);
  const names = [];
  const nodeOf = new Map();
  const legacyOf = new Map();
  for (const [name, part] of Object.entries(h?.parts ?? {})) {
    names.push(name);
    nodeOf.set(name, part.node);
    legacyOf.set(name, part.legacy);
  }
  return { names, nodeOf, legacyOf };
}

/** readRig over the contract names - the rig the pose is made for, every part found by the contract itself. */
export function contractRig(table, hull, variant = null) {
  return readRig(aliasRig(table, hull, variant).names);
}

/**
 * What a hull has not got, as the table measured it: the contract kinds with no node (`missing`), the parts the
 * contract has no word for (`unnamed` - the carrack's fourth and fifth masts and their sails), and the nodes the legacy
 * read mistakes for parts (`notParts`). A gap is reported, never filled.
 */
export function gaps(table, hull, variant = null) {
  const h = rigTableOf(table, hull, variant);
  return { missing: (h?.missing ?? []).map((m) => m.kind), unnamed: (h?.unnamed ?? []).map((u) => u.legacy), notParts: (h?.notParts ?? []).map((n) => n.node.split('/').pop()), coverage: h?.coverage ?? 0 };
}

/**
 * The vendored table, fetched: the file as it stands, or null when it will not load (said once) - the draw then
 * reads the model through rigging.js's legacy patterns as before.
 * @param {typeof fetch} [fetchFn]
 */
export async function loadRiggingTable(fetchFn = globalThis.fetch, url = CSA_RIGGING_URL, log = console) {
  try {
    const r = await fetchFn(url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const t = await r.json();
    if (t?.format !== 'tuo-csa-rigging' || !t.hulls) throw new Error('not the rigging table');
    return t;
  } catch (e) {
    log.warn?.(`Come Sail Away: the rigging table did not load (${e?.message ?? e}) - the legacy read stands`);
    return null;
  }
}
