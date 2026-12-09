// The home footprint table: for every town a player can stand in, in every layout the vendored layout mods can lay it
// in, the ground each claimable house's model stands on. The account service bundles no ARENA2, so it read a claim's
// price off the client (any whole hundred in range, the cheapest always legal); with this table it prices the claim
// itself, by the law the door asks (net/homeLaw.js homeOnlinePrice). The table is read through the port's own readers
// and world-data door, the core world-data mods on as the room serves them, so a town reads here as a client stands it.
//
// Usage: ARENA2_PATH=/path/to/arena2 node tools/homeFootprints.mjs [--write | --check]
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { isMain } from './lib/isMain.mjs';
import { loadClassic } from './worldDataPackBuild.mjs';
import { Arch3dFile } from '../src/formats/arch3dFile.js';
import { GLOBAL_SCALE } from '../src/world/meshReader.js';
import { openWorldDataPack } from '../src/formats/worldData/worldDataPack.js';
import {
  registerWorldDataAsset, registerWorldDataPack, installWorldDataReplacement, bindWorldDataBlocks, _resetWorldDataReplacement, quietLocationOverrides,
} from '../src/formats/worldData/worldDataReplacement.js';
import { clearWorldDataVariants, setLastLocationKeyTo, makeLocationKey } from '../src/systems/worldDataVariants.js';
import { setValue, resetToDefaults } from '../src/systems/settings/settings.js';
import { LAYOUT_MODS, configureLayoutPins, curatedOut, _resetLayoutPins } from '../src/systems/layoutPins.js';
import { HELD_MODS } from '../src/systems/modSettings.js';
import { WORLD_DATA_PRIORITY, registerWorldDataPatch } from '../src/scenes/modWorldData.js';
import { locationBuildings } from '../src/systems/talk/talkTopics.js';
import { homePurchasable, homeFootprintM2, homeShellModel } from '../src/systems/online/onlineHomes.js';
import {
  homeOnlinePrice, HOME_PRICE_PER_M2, HOME_PRICE_MIN, HOME_PRICE_MAX, HOME_PRICE_STEP, HOME_TOWN_BLOCKS_MAX, HOME_KEY_MAX,
} from '../src/net/homeLaw.js';
import { BUILDING_KEY_0 } from '../src/systems/talk/talkTopics.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const OUT_FILE = join(ROOT, 'vendor/housing/home-footprints.json');
export const FORMAT = 'tuo-home-footprints';
/** One sampled house in this many becomes a price case both ends replay. */
export const CASE_EVERY = 1500;

const vendorDir = (v, sub) => join(ROOT, 'vendor', v, sub);
const isLayoutMod = (v) => LAYOUT_MODS.includes(v);
const coreOn = (v) => !isLayoutMod(v) && !HELD_MODS.includes(v);

/** Every vendored file the dump reads, its bytes read once and its sha256 kept for the table's `inputs`. */
const inputs = new Map();
function input(path) {
  if (!inputs.has(path)) {
    const bytes = readFileSync(join(ROOT, path));
    inputs.set(path, { bytes, sha256: createHash('sha256').update(bytes).digest('hex') });
  }
  return inputs.get(path).bytes;
}
const texts = new Map();
const inputText = (path) => texts.get(path) ?? texts.set(path, path.endsWith('.gz') ? zlib.gunzipSync(input(path)).toString('utf8') : input(path).toString('utf8')).get(path);
const vendorFiles = (v, sub, ext) => readdirSync(vendorDir(v, sub)).filter((n) => n.endsWith(ext)).sort().map((n) => `vendor/${v}/${sub}/${n}`);

function readPack(v, blocks) {
  if (!existsSync(vendorDir(v, 'WorldDataPack'))) return null;
  const [path] = vendorFiles(v, 'WorldDataPack', '.pack.json.gz');
  return path ? openWorldDataPack(JSON.parse(inputText(path)), { blocks }) : null;
}

function vendorsWith(sub) {
  return readdirSync(join(ROOT, 'vendor')).filter((v) => existsSync(vendorDir(v, sub))).sort();
}

/** The door as the online page opens it: the core mods' world data on, held mods' off, the layout packs on for `layout`. */
async function openDoor(arena2, layout) {
  _resetWorldDataReplacement(); clearWorldDataVariants(); resetToDefaults(); _resetLayoutPins();
  setValue('Enhancements', 'AssetInjection', 'True');
  installWorldDataReplacement();
  const { blocks, maps } = loadClassic(arena2);
  bindWorldDataBlocks(blocks);
  quietLocationOverrides(true);
  for (const v of vendorsWith('WorldData')) {
    for (const path of vendorFiles(v, 'WorldData', '.json')) registerWorldDataAsset(path.split('/').pop(), JSON.parse(inputText(path)), () => coreOn(v));
  }
  for (const v of vendorsWith('WorldDataPatches')) {
    const on = isLayoutMod(v) ? () => layout.has(v) : () => coreOn(v);
    for (const path of vendorFiles(v, 'WorldDataPatches', '.json')) {
      await registerWorldDataPatch(JSON.parse(inputText(path)), on, { vendor: v, priority: WORLD_DATA_PRIORITY[v] ?? 0 });
    }
  }
  const packs = new Map();
  for (const v of vendorsWith('WorldDataPack')) {
    const pack = readPack(v, blocks);
    if (!pack) continue;
    packs.set(v, pack);
    registerWorldDataPack(pack, isLayoutMod(v) ? () => layout.has(v) : () => coreOn(v), { priority: WORLD_DATA_PRIORITY[v] ?? 0 });
  }
  const classicGrid = new Map();
  configureLayoutPins({
    locationKeyOfMapId: () => null,
    gridOf: (key) => classicGrid.get(key) ?? null,
    locationTypeOf: (key) => {
      const r = key % 100, i = Math.floor(key / 100);
      return maps.getRegion(r)?.mapTable?.[i]?.locationType ?? null;
    },
  });
  return { blocks, maps, classicGrid, packs };
}

const gridOfLocation = (loc) => {
  const ext = loc?.exterior?.exteriorData;
  return ext ? ext.blockNames.slice(0, ext.width * ext.height) : [];
};
const maskOf = (vendors) => vendors.reduce((m, v) => m | (1 << LAYOUT_MODS.indexOf(v)), 0);
const vendorsOf = (mask) => new Set(LAYOUT_MODS.filter((v, j) => (mask >> j) & 1));

/** Every location a client stands with no layout mod laid (MAPS.BSA and the core mods' new places), with its grid and
 *  the layout mods that can lay it out otherwise: a mod carrying its location file or a block of its grid in any
 *  layout, unless the port's curation keeps that mod out of it. And the layout mods that add places of their own. */
async function layoutReach(arena2) {
  const { maps, classicGrid, packs } = await openDoor(arena2, new Set());
  const names = new Map(LAYOUT_MODS.map((v) => [v, new Set(packs.get(v)?.names() ?? [])]));
  for (const v of LAYOUT_MODS) {
    if (!existsSync(vendorDir(v, 'WorldDataPatches'))) continue;
    for (const path of vendorFiles(v, 'WorldDataPatches', '.json')) names.get(v).add(JSON.parse(inputText(path)).rebuilds);
  }
  const towns = [];
  const counts = new Map();
  for (let r = 0; r < maps.regionCount; r++) {
    const reg = maps.getRegion(r);
    if (!reg) continue;
    counts.set(r, reg.locationCount);
    for (let i = 0; i < reg.locationCount; i++) {
      setLastLocationKeyTo(r, i);
      const loc = maps.getLocation(r, i);
      if (!loc?.exterior?.exteriorData) continue;
      const key = makeLocationKey(r, i);
      classicGrid.set(key, gridOfLocation(loc));
      towns.push({ r, i, key, grid: gridOfLocation(loc) });
    }
  }
  for (const t of towns) {
    const lf = `location-${t.r}-${t.i}.json`;
    const grids = [t.grid];
    for (const v of LAYOUT_MODS) if (names.get(v).has(lf) && packs.get(v)?.names().includes(lf)) grids.push(packs.get(v).rebuild(lf, maps).Exterior.ExteriorData.BlockNames);
    const out = curatedOut(t.key);
    t.reach = maskOf(LAYOUT_MODS.filter((v) => !out?.has(v) && (names.get(v).has(lf) || grids.some((g) => g.some((n) => names.get(v).has(`${n}.json`))))));
  }
  const adders = LAYOUT_MODS.filter((v) => [...names.get(v)].some((n) => n.startsWith('locationnew-')));
  return { towns, counts, adders };
}

/** The houses a client could claim in the location the door serves, by grid cell: [record, model] pairs, each model the
 *  building's own (homeShellModel), as the door measures it. */
function townHomes(loc, maps, blocks, m2Of) {
  const ext = loc.exterior.exteriorData;
  const placed = [];
  for (let y = 0; y < ext.height; y++) {
    for (let x = 0; x < ext.width; x++) {
      const name = blocks.checkName(maps.getRmbBlockName(loc, x, y));
      const dfBlock = blocks.getBlockByName(name);
      if (dfBlock) placed.push({ x, y, blockName: name, dfBlock });
    }
  }
  const cells = new Array(ext.width * ext.height).fill(null).map(() => []);
  for (const b of locationBuildings(loc.exterior.buildings ?? [], placed, { locationIndex: loc.locationIndex ?? 0 })) {
    const model = homeShellModel(b);
    if (!homePurchasable(b) || !(m2Of(model) > 0)) continue;
    const k = b.buildingKey === BUILDING_KEY_0 ? 0 : b.buildingKey;
    cells[((k >> 8) & 0xff) * ext.width + (k >> 16)].push(k & 0xff, model);
  }
  return { w: ext.width, h: ext.height, cells };
}

/** Every layout a reach can stand a town in: each subset of its mods, as a bitmask over LAYOUT_MODS (0 = Daggerfall's). */
function masksOf(reach) {
  const out = [0];
  for (let j = 0; j < LAYOUT_MODS.length; j++) if ((reach >> j) & 1) for (const m of out.slice()) out.push(m | (1 << j));
  return out;
}

/** The ground a model stands on (homeFootprintM2 over its ARCH3D box), each model measured once. */
function footprints(arena2) {
  const arch = new Arch3dFile();
  if (!arch.load(new Uint8Array(readFileSync(join(arena2, 'ARCH3D.BSA'))))) throw new Error('ARCH3D.BSA did not load');
  const m2s = new Map();
  const m2Of = (id) => {
    if (id == null) return 0;
    if (!m2s.has(id)) {
      const rec = arch.getRecordIndex(id);
      m2s.set(id, rec != null && rec >= 0 ? homeFootprintM2(arch.getMesh(rec)?.size, GLOBAL_SCALE) : 0);
    }
    return m2s.get(id);
  };
  return { m2s, m2Of };
}

/** One town in one layout read again as the door stands it now, [w, h, cells] with each cell's [record, model] pairs -
 *  what the table's row for it says, for a pin to compare. */
export async function deriveTown(arena2, mapId, mask) {
  const { m2Of } = footprints(arena2);
  const { blocks, maps } = await openDoor(arena2, vendorsOf(mask));
  for (let r = 0; r < maps.regionCount; r++) {
    const reg = maps.getRegion(r);
    for (let i = 0; i < (reg?.locationCount ?? 0); i++) {
      if ((reg.mapTable[i].mapId >>> 0) !== mapId) continue;
      setLastLocationKeyTo(r, i);
      const town = townHomes(maps.getLocation(r, i), maps, blocks, m2Of);
      return [town.w, town.h, town.cells];
    }
  }
  return null;
}

export async function buildTable(arena2) {
  const { m2s, m2Of } = footprints(arena2);
  const { towns, counts, adders } = await layoutReach(arena2);
  const byMask = new Map();
  for (const t of towns) for (const m of masksOf(t.reach)) (byMask.get(m) ?? byMask.set(m, new Set()).get(m)).add(t.key);
  for (const v of adders) if (!byMask.has(maskOf([v]))) byMask.set(maskOf([v]), new Set());
  const rows = new Map();   // mapId -> Map(signature -> { masks, w, h, cells })
  for (const mask of [...byMask.keys()].sort((a, b) => a - b)) {
    const { blocks, maps, classicGrid } = await openDoor(arena2, vendorsOf(mask));
    for (const t of towns) classicGrid.set(t.key, t.grid);
    const want = byMask.get(mask);
    for (let r = 0; r < maps.regionCount; r++) {
      const reg = maps.getRegion(r);
      if (!reg) continue;
      for (let i = 0; i < reg.locationCount; i++) {
        const key = makeLocationKey(r, i);
        if (i < (counts.get(r) ?? 0) ? !want.has(key) : !adders.some((v) => vendorsOf(mask).has(v))) continue;
        setLastLocationKeyTo(r, i);
        const loc = maps.getLocation(r, i);
        if (!loc?.exterior?.exteriorData) continue;
        const mapId = reg.mapTable[i].mapId >>> 0;
        const town = townHomes(loc, maps, blocks, m2Of);
        const sig = JSON.stringify([town.w, town.h, town.cells]);
        const at = rows.get(mapId) ?? rows.set(mapId, new Map()).get(mapId);
        const row = at.get(sig) ?? at.set(sig, { masks: [], ...town }).get(sig);
        row.masks.push(mask);
      }
    }
  }
  return render(rows, m2s, arena2);
}

/** The player's own files the dump read, by sha256: another ARENA2 dumps another table. */
export const ARENA2_FILES = Object.freeze(['ARCH3D.BSA', 'BLOCKS.BSA', 'CLIMATE.PAK', 'MAPS.BSA', 'POLITIC.PAK']);
export const arena2Sums = (arena2) => ARENA2_FILES.map((f) => [f, createHash('sha256').update(readFileSync(join(arena2, f))).digest('hex')]);
/** The vendored files' sums as they stand now, for the paths a table lists. */
export const vendorSums = (paths) => paths.map((p) => [p, createHash('sha256').update(readFileSync(join(ROOT, p))).digest('hex')]);

function render(rows, m2s, arena2) {
  const cellIndex = new Map();
  const cells = [];
  const cellOf = (pairs) => {
    if (!pairs.length) return -1;
    const k = pairs.join(',');
    if (!cellIndex.has(k)) { cellIndex.set(k, cells.length); cells.push(pairs); }
    return cellIndex.get(k);
  };
  const used = new Set();
  const towns = [...rows.keys()].sort((a, b) => a - b).map((mapId) => {
    const layouts = [...rows.get(mapId).values()].map((row) => {
      for (const c of row.cells) for (let j = 1; j < c.length; j += 2) used.add(c[j]);
      return [row.masks.sort((a, b) => a - b), row.w, row.h, row.cells.map(cellOf)];
    }).sort((a, b) => a[0][0] - b[0][0]);
    return [mapId, layouts];
  });
  const models = [...used].sort((a, b) => a - b).map((id) => [id, m2s.get(id)]);
  const table = {
    format: FORMAT, version: 1,
    source: 'MAPS.BSA, BLOCKS.BSA and ARCH3D.BSA through the port\'s readers and world-data door, the vendored layout packs (tools/homeFootprints.mjs)',
    law: { perM2: HOME_PRICE_PER_M2, min: HOME_PRICE_MIN, max: HOME_PRICE_MAX, step: HOME_PRICE_STEP, townBlocksMax: HOME_TOWN_BLOCKS_MAX, keyMax: HOME_KEY_MAX },
    vendors: LAYOUT_MODS,
    arena2: arena2Sums(arena2),
    inputs: [...inputs].sort(([a], [b]) => (a < b ? -1 : 1)).map(([p, v]) => [p, v.sha256]),
    models, cells, towns,
  };
  table.cases = priceCases(table);
  return table;
}

/** Sampled houses with the price the door asks for each (homeOnlinePrice), for both ends to replay: every
 *  CASE_EVERY-th house in table order, and each model's first. */
export function priceCases(table) {
  const m2 = new Map(table.models);
  const out = [];
  const seen = new Set();
  let n = 0;
  for (const [mapId, layouts] of table.towns) {
    for (const [masks, w, h, grid] of layouts) {
      grid.forEach((ci, cell) => {
        if (ci < 0) return;
        const pairs = table.cells[ci];
        for (let j = 0; j < pairs.length; j += 2) {
          const model = pairs[j + 1];
          if (n++ % CASE_EVERY !== 0 && seen.has(model)) continue;
          seen.add(model);
          const raw = ((cell % w) << 16) + (Math.floor(cell / w) << 8) + pairs[j];
          const key = raw === 0 ? BUILDING_KEY_0 : raw;
          out.push([mapId, key, masks[masks.length - 1], homeOnlinePrice(m2.get(model), w * h)]);
        }
      });
    }
  }
  return out;
}

export function renderTable(table) {
  return JSON.stringify(table) + '\n';
}

if (isMain(import.meta.url)) {
  const A = process.env.ARENA2_PATH;
  if (!A) { console.error('set ARENA2_PATH'); process.exit(2); }
  const [say, tell] = [console.log, console.info];
  console.log = console.info = () => {};   // the door names every block it serves; the summary below is the tool's word
  const text = renderTable(await buildTable(A));
  [console.log, console.info] = [say, tell];
  const t = JSON.parse(text);
  const summary = { towns: t.towns.length, layouts: t.towns.reduce((s, x) => s + x[1].length, 0), cells: t.cells.length, models: t.models.length, cases: t.cases.length, bytes: text.length };
  if (process.argv.includes('--check')) {
    const same = existsSync(OUT_FILE) && readFileSync(OUT_FILE, 'utf8') === text;
    console.log(JSON.stringify({ check: same ? 'match' : 'drift', file: OUT_FILE, ...summary }));
    process.exit(same ? 0 : 1);
  }
  if (process.argv.includes('--write')) writeFileSync(OUT_FILE, text);
  console.log(JSON.stringify({ wrote: process.argv.includes('--write'), ...summary }));
}
