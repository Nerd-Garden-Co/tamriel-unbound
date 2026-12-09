#!/usr/bin/env node
// DECOR-A (DIRECTIVE 46): THE CURATION INDEX - every shield, weapon, banner, trophy, painting and fitting piece of art
// in ARENA2, the vendored packs, the public art and Raven Wright's design dir, each with a verdict (decor / not + why),
// the world look it hangs or stands as, the display fixture it fits (wall hook / rack / stand / shelf / case / floor),
// its size class, whether it is FUNCTIONAL (DECOR-B's take-down-to-use law) and its provenance - written as data both
// trees and the Raven Wright palette read (vendor/decor-index/). Re-runnable as packs land.
//   ARENA2_PATH=... RW_DESIGN_DIR=... node tools/decorIndex.mjs            checks the committed files against a fresh build
//   ARENA2_PATH=... RW_DESIGN_DIR=... node tools/decorIndex.mjs --write    writes vendor/decor-index/{decor-index.json,rw-palette.json}
// The verdict rules are tools/lib/decorIndexRules.mjs; the validator is tools/decorIndexValidate.mjs.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TextureFile } from '../src/formats/textureFile.js';
import { Arch3dFile } from '../src/formats/arch3dFile.js';
import { scaledBillboardSize } from '../src/world/rmbFlats.js';
import { GLOBAL_SCALE } from '../src/world/meshReader.js';
import { GROUP_TEMPLATE_INDICES } from '../src/systems/item/itemTemplatesData.js';
import { ITEM_GROUP_NAME_BY_CLASS } from '../src/systems/loot/loot.js';
import { WEAPONS } from '../src/characters/weapons.js';
import { DECOR_FREE_STANDING } from '../src/systems/decor/decorCatalogue.js';
import { SHOP_SHELF_MODEL_INDICES, CONTAINER_MODEL_OFFSET } from '../src/systems/shopStock.js';
import { HOUSE_CONTAINER_NAMES } from '../src/systems/worldTooltips.js';
import { armorRowOf } from '../src/formats/morrowind/mwItemMap.js';
import {
  MINING_TEMPLATE_ROWS, WOOD_TEMPLATE_ROWS, HIDE_TEMPLATE_ROWS, MASONRY_TEMPLATE_ROWS, ESSENCE_TEMPLATE_ROWS, STONE_DECOR_ROWS,
  DISH_TEMPLATE_ROWS, REPAIR_KIT_ROW, SIEGE_GEM_ROW, SKINNING_KNIFE_ROW, PAPER_TEMPLATE_ROW,
} from '../src/systems/professions/profTemplates.js';
import { parseNif } from '../src/formats/morrowind/mwNifFile.js';
import { MW_UNITS_PER_FOOT } from '../src/formats/morrowind/mwSpellFx.js';
import { readPng } from './pngIO.mjs';
import { isMain } from './lib/isMain.mjs';
import {
  INDEX_FORMAT, INDEX_VERSION, INDEX_FILE, PALETTE_FILE, PACK, RULE, VOCABULARY, GROUP_RULES, TEMPLATE_RULES, CUSTOM_DEFAULT,
  ARMS_ARCHIVE, WEAPON_PICTURE_ARCHIVES, ARTIFACT_PICTURE_ARCHIVES, FIXTURE_MODELS, CONTAINER_FIXTURES, SHOP_SHELF_FIXTURE,
  FREE_STANDING_RULES, SOURCE_RULES, PENDING_SOURCES, MATERIAL_SUFFIX_RE, WEAPON_MATERIAL_NAMES, ARMOR_MATERIAL_NAMES,
  DISPLAY_ATTACH, sizeClass, pictureRadius,
} from './lib/decorIndexRules.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// The design dir (Raven Wright's library) is named by RW_DESIGN_DIR or buildIndex's designDir; with neither, the index has no Nexus rows.
const ARENA2_TEMPLATES = 'src/characters/itemTemplates.json';
const ARROW = WEAPONS.Arrow;
const KATANA = WEAPONS.Katana;
const WEAPON_SET = new Set(Object.values(WEAPONS).filter((i) => i !== ARROW));
const CLASSIC_ARCHIVE_MAX = 511;
/** Morrowind's unit (mwFirstPerson.js MW_UNITS_PER_METER 69.99): a foot of 64/3 units, metres through the foot. */
const MW_UNITS_PER_METRE = MW_UNITS_PER_FOOT * 3.280839895;
/** A vendored pack lands with its README (the tree's own record, vendorPacks.test.js); a folder without one is another
 *  lane's work in flight and is left out until it lands. */
const landed = (dir) => existsSync(join(ROOT, dir, 'README.md')) && !skipped.has(dir);
/** Packs on disk but not in the tree's HEAD (another lane's, uncommitted) - `--skip vendor/a,vendor/b` or DECOR_INDEX_SKIP;
 *  git is PowerShell-only on this box, so the builder is told rather than asking. */
const skipped = new Set((process.env.DECOR_INDEX_SKIP ?? '').split(',').map((x) => x.trim()).filter(Boolean));

const readText = (p) => readFileSync(join(ROOT, p), 'utf8');
/** The packs' ItemTemplates.json files carry trailing commas (a JSON5 habit the game's reader forgives). */
const readLooseJson = (p) => JSON.parse(readText(p).replace(/,(\s*[\]}])/g, '$1'));
const rows = (t) => (Array.isArray(t) ? t : Object.values(t));
const isDir = (p) => existsSync(p) && statSync(p).isDirectory();
const listed = new Map();
/** Every file under a folder, relative, walked with the dirents' own types - a stat costs 16 ms on /mnt/c, so neither
 *  statSync nor node's recursive readdir (which stats every entry) is used past the top level. */
function listFiles(p) {
  if (listed.has(p)) return listed.get(p);
  const out = [];
  const walk = (dir, rel) => {
    let ents;
    try { ents = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const d of ents) {
      if (d.isDirectory()) walk(join(dir, d.name), `${rel}${d.name}/`);
      else if (d.isFile()) out.push(`${rel}${d.name}`);
    }
  };
  walk(p, '');
  listed.set(p, out);
  return out;
}
const ext = (f) => f.slice(f.lastIndexOf('.') + 1).toLowerCase();
const round2 = (v) => Math.round(v * 100) / 100;
const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** The README's first heading and its permission or licence line - the provenance every source row carries. */
function readmeLines(dir) {
  const p = join(ROOT, dir, 'README.md');
  if (!existsSync(p)) return { title: basename(dir), licence: 'no README' };
  const lines = readFileSync(p, 'utf8').split('\n').map((l) => l.trim());
  const title = (lines.find((l) => l.startsWith('# ')) ?? `# ${basename(dir)}`).slice(2).trim();
  const licence = lines.find((l) => /permission|licen[cs]e|MIT\b|CC[ -]BY|free to use/i.test(l)) ?? 'no licence line in README.md';
  return { title, licence: licence.replace(/\*\*/g, '').slice(0, 240) };
}

/** ARENA2 as the index reads it: a texture archive's record sizes (the catalogue's own scaled size) and a model's radius. */
function arena2Readers(arena2) {
  const textures = new Map();
  const texture = (archive) => {
    if (textures.has(archive)) return textures.get(archive);
    const name = `TEXTURE.${String(archive).padStart(3, '0')}`;
    const p = join(arena2, name);
    let t = null;
    if (existsSync(p)) { t = new TextureFile(); if (!t.load(new Uint8Array(readFileSync(p)), name)) t = null; }
    textures.set(archive, t);
    return t;
  };
  const flatSize = (archive, record) => {
    const t = texture(archive);
    if (!t || record < 0 || record >= t.recordCount) return null;
    const s = scaledBillboardSize(t.getSize(record), t.getScale(record));
    return { w: round2(s.w), h: round2(s.h), px: t.getSize(record), frames: t.getFrameCount(record) };
  };
  const arch = new Arch3dFile();
  arch.load(new Uint8Array(readFileSync(join(arena2, 'ARCH3D.BSA'))));
  const modelRadius = (id) => {
    const r = arch.getRecordIndex(id);
    if (r < 0 || !arch.loadRecord(r)) return null;
    return round2(arch._records[r].header.radius / 256 * GLOBAL_SCALE);
  };
  return { texture, flatSize, modelRadius };
}

/** A loose PNG's size as a flat with no XML scale (DW-E2: pixels times GLOBAL_SCALE). */
function pngSize(p) {
  try { const png = readPng(readFileSync(p)); return { w: round2(png.width * GLOBAL_SCALE), h: round2(png.height * GLOBAL_SCALE), px: { width: png.width, height: png.height } }; } catch { return null; }
}

/** A NIF's largest shape radius in metres - the scabbard with its weapon is the one shape that matters. */
function nifRadius(p) {
  try {
    const nif = parseNif(new Uint8Array(readFileSync(p)));
    let best = 0;
    for (const r of nif.records ?? []) if (r && typeof r.radius === 'number' && r.radius > best) best = r.radius;
    return best ? round2(best / MW_UNITS_PER_METRE) : null;
  } catch { return null; }
}

/** Every loose picture the tree carries under vendor/<pack>/Textures and public/art/<pack>, by `<archive>_<record>`. */
function loosePictures() {
  const map = new Map();
  // a pack's own archive (513 and up) answers by archive alone: its records run by body and material, not by item
  const archives = new Map();
  const add = (pack, dir, f) => {
    const m = /^(\d+)_(\d+)-(\d+)(?:_([A-Za-z]+))?\.png$/.exec(f);
    if (!m) return;
    const key = `${m[1]}_${m[2]}`;
    const e = map.get(key) ?? { pack, dir, files: [] };
    e.files.push(f);
    map.set(key, e);
    const a = archives.get(Number(m[1])) ?? { pack, dir, files: [] };
    a.files.push(f);
    archives.set(Number(m[1]), a);
  };
  const top = (dir) => (isDir(join(ROOT, dir)) ? readdirSync(join(ROOT, dir), { withFileTypes: true }).filter((d) => d.isFile()).map((d) => d.name) : []);
  for (const pack of readdirSync(join(ROOT, 'vendor'))) { const dir = `vendor/${pack}/Textures`; for (const f of top(dir)) add(pack, dir, f); }
  for (const pack of readdirSync(join(ROOT, 'public/art'))) { const dir = `public/art/${pack}`; for (const f of top(dir)) add(pack, dir, f); }
  map.archives = archives;
  return map;
}

/** The templates: Daggerfall's 288 with their ItemGroups, then every pack's custom rows and the port's own. */
function templates() {
  const classic = JSON.parse(readText(ARENA2_TEMPLATES));
  const groupOf = new Map();
  for (const g of ITEM_GROUP_NAME_BY_CLASS) {
    if (g === 'Deeds') continue;   // its [0, 1, 2] are the enum's own values, not template indices (Gems 0-2 claim them)
    for (const i of GROUP_TEMPLATE_INDICES[g] ?? []) if (!groupOf.has(i)) groupOf.set(i, g);
  }
  const out = classic.map((t) => ({ ...t, group: groupOf.get(t.index) ?? (/^Deed to/.test(t.name) ? 'Deeds' : 'Unlisted'), source: 'arena2/items' }));
  const seen = new Set(out.map((t) => t.index));
  const packs = readdirSync(join(ROOT, 'vendor')).filter((p) => landed(`vendor/${p}`) && existsSync(join(ROOT, 'vendor', p, 'ItemTemplates.json'))).sort();
  for (const pack of packs) {
    for (const r of rows(readLooseJson(`vendor/${pack}/ItemTemplates.json`))) {
      if (!Number.isInteger(r.index) || r.index < classic.length || !r.name) continue;
      if (seen.has(r.index)) { const had = out.find((t) => t.index === r.index); had.alsoIn = [...(had.alsoIn ?? []), pack]; continue; }
      seen.add(r.index);
      out.push({ ...r, group: TEMPLATE_RULES[r.index]?.group ?? 'Custom', source: `vendor/${pack}` });
    }
  }
  const port = [...MINING_TEMPLATE_ROWS, ...WOOD_TEMPLATE_ROWS, ...HIDE_TEMPLATE_ROWS, ...MASONRY_TEMPLATE_ROWS, ...ESSENCE_TEMPLATE_ROWS,
    ...STONE_DECOR_ROWS, ...DISH_TEMPLATE_ROWS, REPAIR_KIT_ROW, SIEGE_GEM_ROW, SKINNING_KNIFE_ROW, PAPER_TEMPLATE_ROW];
  for (const r of port) if (!seen.has(r.index)) { seen.add(r.index); out.push({ ...r, group: 'Custom', source: 'port/professions' }); }
  return out.sort((a, b) => a.index - b.index);
}

const ruleOf = (t) => {
  const own = TEMPLATE_RULES[t.index];
  if (own?.verdict) return own;
  return GROUP_RULES[t.group] ?? CUSTOM_DEFAULT;
};
const mwLook = (t) => {
  if (t.group === 'Weapons' && WEAPON_SET.has(t.index)) return { kind: 'mw-mesh', requires: 'morrowind', note: 'the Morrowind record of its type and material (mwFirstPerson.js DF_TO_MW_WEAPON), from the player\'s own build' };
  const row = armorRowOf(t.index);
  if (t.group === 'Armor' && row) return { kind: 'mw-mesh', requires: 'morrowind', tokens: row.tokens, note: 'the Morrowind record the item map resolves (mwItemMap.js DF_ARMOR_ROWS / MOD_ARMOR_ROWS), from the player\'s own build' };
  return null;
};

/** One item template's entry. */
function itemEntry(t, arena2, loose, replacementsOf) {
  const rule = ruleOf(t);
  const looks = [];
  let size = null;
  const measure = (s) => { if (s && !size) size = { class: sizeClass(pictureRadius(s.w, s.h)), w: s.w, h: s.h }; };
  const picture = (kind, archive, record, note) => {
    if (!Number.isInteger(archive) || archive <= 0 || !Number.isInteger(record) || record < 0) return;
    const look = { kind, archive, record };
    if (note) look.note = note;
    const key = `${archive}_${record}`;
    const own = loose.get(key) ?? (archive > CLASSIC_ARCHIVE_MAX ? loose.archives.get(archive) : null);
    if (archive <= CLASSIC_ARCHIVE_MAX && arena2) measure(arena2.flatSize(archive, record));
    if (own) {
      look.pack = own.pack;
      look.files = own.files.length;
      if (!size) measure(pngSize(join(ROOT, own.dir, own.files[0])));
      const mats = [...new Set(own.files.map((f) => MATERIAL_SUFFIX_RE.exec(f)?.[1]).filter(Boolean))].sort();
      if (mats.length) look.materials = mats;
    }
    looks.push(look);
  };
  if (t.group === 'Weapons' && t.index !== ARROW) {
    const record = Number(t.playerTextureRecord) + (t.index === KATANA ? 1 : 0);
    const archive = Number(t.playerTextureArchive) || WEAPON_PICTURE_ARCHIVES[1];
    picture('pack-picture', archive, record, archive === WEAPON_PICTURE_ARCHIVES[1] ? 'the male sheet; a woman\'s is 233 at the same record (paperdollArt.js)' : 'the pack\'s own inventory archive');
    if (archive === WEAPON_PICTURE_ARCHIVES[1]) picture('pack-picture', WEAPON_PICTURE_ARCHIVES[0], record, 'the female sheet');
  }
  if (t.group === 'Armor') {
    const cls = replacementsOf(t.index);
    if (cls) picture('pack-picture', t.index, 0, 'the pack\'s own inventory archive, a record by body and material (rriItems.js lightClass)');
    else looks.push({ kind: 'pack-picture', archive: 'body', record: 'by material and variant', note: 'the body archive by race and sex at resolvePaperdollRecord\'s record (inventoryItemImage) - the picture the mount hangs' });
  }
  picture('world-flat', Number(t.worldTextureArchive), Number(t.worldTextureRecord));
  const mw = mwLook(t);
  if (mw) looks.push(mw);
  const e = {
    id: `item.${t.index}`, source: t.source, name: t.name, group: t.group, verdict: rule.verdict, why: rule.why,
    functional: rule.verdict === 'decor' && !!rule.functional, display: rule.verdict === 'decor' ? [...rule.display] : [],
    slot: rule.verdict === 'decor' ? rule.slot : null, size, looks, item: { template: t.index, group: t.group },
  };
  if (t.group === 'Weapons' && t.index !== ARROW) e.item.materials = [...WEAPON_MATERIAL_NAMES];
  if (t.group === 'Armor') e.item.materials = [...ARMOR_MATERIAL_NAMES];
  if (Number(t.variants) > 0) e.item.variants = Number(t.variants);
  if (t.alsoIn) e.alsoIn = t.alsoIn;
  if (!looks.length) { e.verdict = 'not'; e.why = `${e.why} (no world look at all)`; e.display = []; e.functional = false; e.slot = null; }
  return e;
}

/** TEXTURE.207 whole: the arms flats Daggerfall lays in its rooms, named by the items that lie as them. */
function armsFlatEntries(arena2, temps) {
  const t = arena2.texture(ARMS_ARCHIVE);
  const out = [];
  for (let r = 0; r < t.recordCount; r++) {
    const names = temps.filter((x) => Number(x.worldTextureArchive) === ARMS_ARCHIVE && Number(x.worldTextureRecord) === r).map((x) => x.name);
    const s = arena2.flatSize(ARMS_ARCHIVE, r);
    const weaponish = temps.some((x) => Number(x.worldTextureArchive) === ARMS_ARCHIVE && Number(x.worldTextureRecord) === r && x.group === 'Weapons');
    const shield = names.some((n) => /Shield|Buckler/.test(n));
    out.push({
      id: `flat.${ARMS_ARCHIVE}.${r}`, source: 'arena2/flats', name: names.length ? `${names.join(' / ')} (world picture)` : `Arms flat ${r}`,
      verdict: 'decor', why: 'a classic arms flat (TEXTURE.207, the catalogue\'s Arms and armour) hung as wall art - nobody\'s item, nothing to take down',
      functional: false, display: ['wall-hook'], slot: shield ? 'shield' : weaponish ? 'weapon' : 'armour',
      size: { class: sizeClass(pictureRadius(s.w, s.h)), w: s.w, h: s.h }, looks: [{ kind: 'world-flat', archive: ARMS_ARCHIVE, record: r, frames: s.frames }],
    });
  }
  return out;
}

/** Daggerfall's own models: the free-standing dungeon pieces and the fixtures. */
function modelEntries(arena2, standIns = new Map()) {
  const out = [];
  const fixtures = [];
  const push = (model, name, rule, source, extra = {}) => {
    const radius = arena2.modelRadius(model);
    out.push({ id: `model.${model}`, source, name, verdict: rule.verdict, why: rule.why, functional: false, display: rule.verdict === 'decor' ? [...rule.display] : [],
      slot: rule.verdict === 'decor' ? rule.slot : null, size: radius ? { class: sizeClass(radius), radius } : null, looks: [{ kind: 'model', model, ...extra }] });
    return radius;
  };
  for (const model of [...DECOR_FREE_STANDING].sort((a, b) => a - b)) {
    const rule = FREE_STANDING_RULES[model] ?? { verdict: 'not', display: [], why: 'a free-standing dungeon piece the rules do not name', slot: null };
    push(model, FIXTURE_MODELS.find((f) => f.model === model)?.name ?? `Dungeon piece ${model}`, rule, 'arena2/models');
  }
  for (const f of FIXTURE_MODELS) {
    const radius = arena2.modelRadius(f.model);
    fixtures.push({ id: `fixture.${f.model}`, model: f.model, name: f.name, display: f.display, slots: f.slots, visible: f.visible, size: radius ? { class: sizeClass(radius), radius } : null, note: f.note, source: 'arena2/models', ...(standIns.has(f.model) ? { standIn: standIns.get(f.model) } : {}) });
  }
  for (const idx of [...SHOP_SHELF_MODEL_INDICES].sort((a, b) => a - b)) {
    const model = CONTAINER_MODEL_OFFSET + idx;
    const name = `Shop shelf ${model}`;
    const radius = push(model, name, { verdict: 'decor', display: ['floor'], why: 'a shop shelf (shopStock.js SHOP_SHELF_MODEL_INDICES) - the shelf fixture', slot: 'small' }, 'arena2/models');
    fixtures.push({ id: `fixture.${model}`, model, name, ...SHOP_SHELF_FIXTURE, size: radius ? { class: sizeClass(radius), radius } : null, note: 'the shop shelves the stock law fills; a home\'s shelf holds the owner\'s small things and books', source: 'arena2/models' });
  }
  for (const [id, group] of Object.entries(HOUSE_CONTAINER_NAMES).map(([k, v]) => [Number(k), v]).sort((a, b) => a[0] - b[0])) {
    const fx = CONTAINER_FIXTURES[group];
    if (!fx) continue;
    if (out.some((e) => e.id === `model.${id}`)) continue;
    const name = `${group} ${id}`;
    const radius = push(id, name, { verdict: 'decor', display: [fx.display], why: `a house ${group.toLowerCase()} (World Tooltips\' own table) - the ${fx.display} fixture${fx.visible ? '' : ', its pieces kept out of sight'}`, slot: fx.slots[0].kind }, 'arena2/models');
    fixtures.push({ id: `fixture.${id}`, model: id, name, display: fx.display, slots: fx.slots, visible: fx.visible, size: radius ? { class: sizeClass(radius), radius } : null, note: `World Tooltips names it ${group}`, source: 'arena2/models' });
  }
  return { entries: out, fixtures };
}

/** The RMB Resource Pack's stand-ins over classic furniture ids - read by the mesh each prefab draws. */
function rmbResourceEntries(arena2) {
  const dir = 'vendor/rmb-resource-pack/Models';
  if (!existsSync(join(ROOT, dir, 'prefabs.json'))) return [];
  const p = JSON.parse(readText(`${dir}/prefabs.json`));
  const out = [];
  for (const [name, pf] of Object.entries(p.prefabs)) {
    const id = Number(name);
    if (!Number.isInteger(id) || (id >= 50000 && !DECOR_FREE_STANDING.includes(id))) continue;   // the hills, rocks and effects are 52xxx/53xxx - the terrain's
    const mesh = (pf.components ?? []).map((i) => p.components[i]).find((c) => c?.type === 'MeshFilter')?.m_Mesh?.mesh ?? '';
    const armour = /armou?r/i.test(mesh);
    const radius = arena2.modelRadius(id);
    out.push({
      id: `model.rmb-resource-pack.${id}`, source: 'vendor/rmb-resource-pack', name: `${mesh.replace(/#.*$/, '')} (stand-in for ${id})`,
      verdict: armour ? 'decor' : 'not',
      why: armour ? 'the pack\'s Armor mesh standing in for the knight\'s armour (74226) - the armour stand look, art alone' : 'a market stall, its goods, a tent, a log or a tower - a street piece or architecture (the catalogue\'s Outdoors), no display art',
      functional: false, display: armour ? ['stand'] : [], slot: armour ? 'armour' : null,
      size: radius ? { class: sizeClass(radius), radius } : null, looks: [{ kind: 'model', model: id, pack: 'rmb-resource-pack', mesh }],
    });
  }
  return out.sort(byId);
}

/** Weapon Sheathing's scabbard meshes and skeleton addons. */
function sheathingEntries() {
  const dir = 'vendor/weapon-sheathing/Data Files';
  const out = [];
  for (const f of listFiles(join(ROOT, dir)).sort()) {
    if (ext(f) !== 'nif') continue;
    const name = basename(f, '.nif');
    const sheath = /_sh$/.test(name) && f.startsWith('Meshes/');
    const radius = sheath ? nifRadius(join(ROOT, dir, f)) : null;
    out.push({
      id: `mesh.weapon-sheathing.${sheath ? name : f.replace(/\.nif$/, '').replace(/[^A-Za-z0-9_.-]+/g, '-')}`, source: 'vendor/weapon-sheathing', name: sheath ? `${name.replace(/^w_/, '').replace(/_sh$/, '').replace(/_/g, ' ')} (sheathed)` : name,
      verdict: sheath ? 'decor' : 'not',
      why: sheath ? 'a scabbard with its weapon (Greatness7\'s Weapon Sheathing) - a sheathed blade on the wall, art alone; its textures are the player\'s own Morrowind build\'s' : 'a skeleton addon (the sheath bones), no picture of anything',
      functional: false, display: sheath ? ['wall-hook', 'rack'] : [], slot: sheath ? 'weapon' : null, size: radius ? { class: sizeClass(radius), radius } : null,
      looks: [{ kind: 'mesh', file: `${dir}/${f}`, requires: 'morrowind' }],
    });
  }
  return out;
}

const OBJ_RULES = [
  [/^Knife/, ['wall-hook'], 'a knife on a hook, art alone'], [/^Book/, ['shelf'], 'a book on a shelf, art alone'],
  [/^(Bowl|Plate|Pot\d|cup|Inkwell|Phial|CyrodillBrandy|Scroll|Rolling Pin|Jewlery Box)/, ['shelf'], 'tableware or a desk piece on a shelf, art alone'],
  [/^(Rug|Planter)/, ['floor'], 'a rug or a planter on the floor, art alone'], [/^Torch/i, ['wall-hook'], 'a torch holder on the wall, art alone'],
];
/** Raven Wright's design dir: the Nexus source-art packs (OBJ, no UV, no MTL) - RW's library only, no runtime door. */
function designEntries(design) {
  const out = [];
  const nexus = design ? join(design, 'assets', 'nexus') : '';
  if (!isDir(nexus)) return out;
  for (const pack of readdirSync(nexus).sort()) {
    for (const f of listFiles(join(nexus, pack)).sort()) {
      if (ext(f) !== 'obj') continue;
      const name = basename(f, '.obj');
      const rule = OBJ_RULES.find(([re]) => re.test(name));
      out.push({
        id: `mesh.${pack}.${name.replace(/[^A-Za-z0-9_.-]+/g, '-')}`, source: `design/${pack}`, name,
        verdict: rule ? 'decor' : 'not',
        why: rule ? `${rule[2]} (raw OBJ in Raven Wright's library: no UV, no MTL, no runtime door - placeable only once the UV editor bakes it to ARCH3D)` : 'a barrel, a crate, a bucket, a pillar or an unnamed source mesh - a container or architecture, no display art',
        functional: false, display: rule ? rule[1] : [], slot: rule ? 'small' : null, size: null, looks: [{ kind: 'mesh', file: `design/assets/nexus/${pack}/${f}`, requires: 'raven-wright' }],
      });
    }
  }
  return out;
}

/** Diverse Weapons' first-person families, each a row that is not decor; its 233/234 and 432/433 pictures ride the items. */
function diverseWeaponsEntries(loose) {
  const dir = 'public/art/diverse-weapons';
  const files = listFiles(join(ROOT, dir));
  const fams = new Map();
  for (const f of files) {
    const m = /^(w_)?([A-Z0-9]+\.CIF)_/.exec(f);
    if (!m) continue;
    const e = fams.get(m[2]) ?? { files: 0, doubleScale: 0, materials: new Set() };
    if (m[1]) e.doubleScale++; else e.files++;
    const mat = MATERIAL_SUFFIX_RE.exec(f)?.[1];
    if (mat) e.materials.add(mat);
    fams.set(m[2], e);
  }
  const out = [...fams].sort(([a], [b]) => (a < b ? -1 : 1)).map(([cif, e]) => ({
    id: `cif.diverse-weapons.${cif}`, source: dir, name: `${cif} (first-person)`, verdict: 'not',
    why: 'a first-person weapon sheet drawn from the player\'s eye (Weapon Widget\'s double-scale twin beside it) - never a wall\'s; the weapon hangs by its 233/234 picture',
    functional: false, display: [], slot: null, size: null, looks: [{ kind: 'first-person', pack: 'diverse-weapons', files: e.files, doubleScale: e.doubleScale, materials: [...e.materials].sort() }],
  }));
  for (const a of ARTIFACT_PICTURE_ARCHIVES) {
    const own = loose.get(`${a}_25`);
    if (!own) continue;
    const s = pngSize(join(ROOT, own.dir, own.files[0]));
    out.push({
      id: `picture.${a}.25`, source: dir, name: `Wabbajack (artifact picture, archive ${a})`, verdict: 'decor',
      why: 'an artifact hangs by its own 432/433 picture (inventoryItemImage\'s artifact carve-out) - the Wabbajack is a staff, taken down to wield',
      functional: true, display: ['wall-hook', 'rack'], slot: 'weapon', size: s ? { class: sizeClass(pictureRadius(s.w, s.h)), w: s.w, h: s.h } : null,
      looks: [{ kind: 'pack-picture', archive: a, record: 25, pack: 'diverse-weapons', files: own.files.length }],
    });
  }
  return out;
}

/** The source rows: every vendor folder, every public art folder, ARENA2's archives, the design dir, the pending packs. */
function sourceRows(entries, arena2, design) {
  const out = [];
  const count = (id) => entries.filter((e) => e.source === id);
  const row = (id, kind, path, fields) => {
    const own = count(id);
    out.push({ id, kind, path, ...fields, entries: own.length, decor: own.filter((e) => e.verdict === 'decor').length });
  };
  row('arena2/items', 'arena2', 'src/characters/itemTemplates.json', { title: 'Daggerfall\'s 288 item templates', licence: 'the game\'s own data (ARENA2), read by number', verdict: 'mixed', look: 'pack-picture', why: 'each template read by its ItemGroups row: weapons and armour hang (DECOR2c), the rest stands or is kept back' });
  row('arena2/flats', 'arena2', `ARENA2/TEXTURE.${ARMS_ARCHIVE}`, { title: 'TEXTURE.207, the arms flats', licence: 'the game\'s own art, drawn by number', verdict: 'decor', look: 'world-flat', why: 'the whole archive; every other furnishing flat (204/205/209/210/211/216) is the DECOR1 catalogue\'s and is indexed here only where an item names it as its world picture', records: arena2.texture(ARMS_ARCHIVE).recordCount });
  row('arena2/models', 'arena2', 'ARENA2/ARCH3D.BSA', { title: 'ARCH3D: the free-standing pieces and the fixtures', licence: 'the game\'s own models, drawn by number', verdict: 'mixed', look: 'model', why: 'DECOR_FREE_STANDING measured over the dungeon blocks, the shop shelves and the house containers the tree names; the rest of the furniture families are the DECOR1 catalogue\'s' });
  for (const a of ARTIFACT_PICTURE_ARCHIVES) row(`arena2/texture-${a}`, 'arena2', `ARENA2/TEXTURE.${a}`, { title: `TEXTURE.${a}, the artifact pictures`, licence: 'the game\'s own art', verdict: 'decor', look: 'pack-picture', why: 'every artifact hangs by its own record here (the mount law\'s artifact carve-out); the artifact-to-record table is DFU ItemHelper\'s and is not restated, so no row per artifact', records: arena2.texture(a)?.recordCount ?? 0 });
  for (const a of WEAPON_PICTURE_ARCHIVES) row(`arena2/texture-${a}`, 'arena2', `ARENA2/TEXTURE.${a}`, { title: `TEXTURE.${a}, the ${a === 233 ? 'female' : 'male'} weapon pictures`, licence: 'the game\'s own art', verdict: 'decor', look: 'pack-picture', why: 'the pack pictures the mount law hangs; each record rides its weapon\'s item row', records: arena2.texture(a)?.recordCount ?? 0 });
  row('port/professions', 'port', 'src/systems/professions/profTemplates.js', { title: 'the port\'s own profession templates', licence: 'the port\'s own rows over classic pictures', verdict: 'mixed', look: 'world-flat', why: 'materials and dishes are no display piece; the mason\'s stone pieces and the skinning knife are' });
  for (const pack of readdirSync(join(ROOT, 'vendor')).sort()) {
    const dir = `vendor/${pack}`;
    if (!isDir(join(ROOT, dir)) || pack === PACK) continue;
    if (!landed(dir)) { out.push({ id: `pending/${pack}`, kind: 'pending', path: dir, title: pack, licence: '-', verdict: 'pending', look: 'none', why: skipped.has(dir) ? 'on disk, not in HEAD when the index was written: another lane\'s pack in flight, left out until it lands (re-run then)' : 'on disk without a README: another lane\'s pack in flight, left out until it lands (re-run then)', entries: 0, decor: 0 }); continue; }
    const files = listFiles(join(ROOT, dir));
    const png = files.filter((f) => ext(f) === 'png').length;
    const mesh = files.filter((f) => ['nif', 'obj', 'bin', 'fbx', 'dae'].includes(ext(f))).length;
    const { title, licence } = readmeLines(dir);
    const rule = SOURCE_RULES[dir];
    const own = count(dir);
    const verdict = own.length ? (own.some((e) => e.verdict === 'decor') ? (own.every((e) => e.verdict === 'decor') ? 'decor' : 'mixed') : 'not') : rule ? 'not' : png + mesh ? 'not' : 'none';
    const why = rule?.why ?? (own.length ? 'walked file by file (its rows below)' : png + mesh ? 'pictures or meshes that are no display art by the plan\'s rule' : 'no art of its own: a law, data, text, quest or sound pack');
    const extra = {};
    if (pack === 'shield-widget') extra.sheets = Object.fromEntries([...new Set(files.map((f) => /^Textures\/(\d+)_/.exec(f)?.[1]).filter(Boolean))].sort().map((a) => [a, files.filter((f) => f.startsWith(`Textures/${a}_`)).length]));
    if (pack === 'layered-armor') extra.parts = ['female', 'male'].map((d) => `${d}: ${readdirSync(join(ROOT, dir, d), { withFileTypes: true }).filter((x) => x.isDirectory()).length} outfits`).concat(['cloak', 'hoodfix'].map((d) => `${d}: ${files.filter((f) => f.startsWith(`${d}/`)).length} files`));
    if (pack === 'rmb-resource-pack') extra.prefabs = Object.keys(JSON.parse(readText(`${dir}/Models/prefabs.json`)).prefabs).length;
    row(dir, 'vendor', dir, { title, licence, verdict, look: rule?.look ?? (own[0]?.looks?.[0]?.kind ?? (png ? 'texture' : mesh ? 'model' : 'none')), why, files: { png, mesh, all: files.length }, ...extra });
  }
  for (const pack of readdirSync(join(ROOT, 'public/art')).sort()) {
    const dir = `public/art/${pack}`;
    if (!isDir(join(ROOT, dir))) continue;
    const files = listFiles(join(ROOT, dir));
    const png = files.filter((f) => ['png', 'jpg'].includes(ext(f))).length;
    const rule = SOURCE_RULES[dir];
    const own = count(dir);
    const readme = readmeLines(`vendor/${pack}`);
    row(dir, 'public-art', dir, { title: readme.title, licence: readme.licence, verdict: own.length ? 'mixed' : 'not', look: rule?.look ?? 'pack-picture', why: rule?.why ?? (pack === 'diverse-weapons' ? 'the 233/234 metal pictures and the Wabbajack\'s ride the item rows; the first-person families are rows below' : 'the fourteen items\' pictures in every metal (archives 513/514 and 520-526) ride the item rows 513-526'), files: { png, all: files.length } });
  }
  const loose = readdirSync(join(ROOT, 'public/art')).filter((f) => ['png', 'jpg'].includes(ext(f)));
  row('public/art', 'public-art', 'public/art/*.png', { title: 'loose public art', licence: 'the port\'s own', verdict: 'not', look: 'ui', why: SOURCE_RULES['public/art'].why, files: { png: loose.length, all: loose.length } });
  const nexus = design ? join(design, 'assets', 'nexus') : '';
  if (isDir(nexus)) {
    for (const pack of readdirSync(nexus).sort()) {
      const files = listFiles(join(nexus, pack));
      const own = count(`design/${pack}`);
      row(`design/${pack}`, 'design', `<design>/assets/nexus/${pack}`, { title: `Nexus ${pack}`, licence: 'owner\'s permission (NEXUS-PLAN section 2; the pack\'s README in the design dir)', verdict: own.some((e) => e.verdict === 'decor') ? 'mixed' : 'not', look: 'mesh', why: 'raw OBJ source art in Raven Wright\'s library (no UV, no MTL, no runtime door)', files: { mesh: files.filter((f) => ext(f) === 'obj').length, all: files.length } });
    }
  } else {
    out.push({ id: 'design', kind: 'design', path: '<design>/assets/nexus', title: 'Raven Wright design dir', licence: '-', verdict: 'pending', look: 'mesh', why: `the design dir is not on this machine; set RW_DESIGN_DIR to walk its Nexus packs`, entries: 0, decor: 0 });
  }
  for (const p of PENDING_SOURCES) if (!out.some((s) => s.id === p.id || (p.dir && s.path === p.dir))) out.push({ ...p, kind: 'pending', path: p.dir ?? '-', licence: '-', entries: 0, decor: 0 });
  return out.sort(byId);
}

/** The counts the pin test holds the index to. */
export function countsOf(index) {
  const tally = (list, key) => Object.fromEntries([...list.reduce((m, e) => { for (const k of [].concat(key(e))) m.set(k, (m.get(k) ?? 0) + 1); return m; }, new Map())].sort());
  const { entries, sources, fixtures } = index;
  return {
    sources: sources.length, entries: entries.length, decor: entries.filter((e) => e.verdict === 'decor').length, not: entries.filter((e) => e.verdict === 'not').length,
    functional: entries.filter((e) => e.functional).length, fixtures: fixtures.length,
    byLook: tally(entries, (e) => e.looks[0]?.kind ?? 'none'), byDisplay: tally(entries.filter((e) => e.verdict === 'decor'), (e) => e.display),
    bySize: tally(entries.filter((e) => e.verdict === 'decor'), (e) => e.size?.class ?? 'unmeasured'), bySource: tally(entries, (e) => e.source),
    files: sources.reduce((n, s) => n + (s.files?.all ?? 0), 0),
  };
}

/** The Raven Wright palette over the decor entries (docs/rw-palette.md): the fixtures with slots, the mounts (an item's
 *  pack or world picture hung or stood), and the art-only pieces; one law, two placers. */
export function paletteOf(index) {
  const mk = (e, kind, list, settings, record) => {
    const assetsOf = () => e.looks.flatMap((l) => (l.kind === 'model' && !l.pack ? [`ARENA2 ARCH3D ${l.model}`]
      : (l.kind === 'pack-picture' || l.kind === 'world-flat') && Number.isInteger(l.archive) && l.archive <= CLASSIC_ARCHIVE_MAX ? [`ARENA2 TEXTURE.${l.archive} record ${l.record}`]
        : l.kind === 'mesh' && l.file.startsWith('vendor/') ? [l.file] : l.kind === 'model' && l.pack ? [`vendor/${l.pack}/Models/${l.mesh}`] : []));
    const entry = {
      id: `${PACK}.${e.id}`, kind, title: e.name, law: 'src/net/decorLaw.js decorIsMount + decorMountFrame (DECOR2c); DECOR-B display-slot law',
      assets: assetsOf(), target: e.display.includes('wall-hook') ? 'a wall point (the mount frame\'s normal out of the wall)' : 'a floor point',
      attach: [...new Set(e.display.flatMap((d) => DISPLAY_ATTACH[d] ?? []))], settings, record: { display: e.id, ...record },
    };
    const requires = e.looks.find((l) => l.requires)?.requires;
    if (requires) entry.requires = requires;
    const reps = e.looks.filter((l) => l.pack && l.files).map((l) => ({ pack: l.pack, files: l.files, materials: l.materials }));
    if (reps.length) entry.replacements = reps;
    if (e.size) entry.size = e.size;
    list.push(entry);
  };
  const fixtures = [];
  const mounts = [];
  const art = [];
  const scale = { type: 'float', min: 0.25, max: 4, default: 1 };
  const spin = { type: 'float', min: -180, max: 180, default: 0 };
  for (const f of index.fixtures) fixtures.push({ id: `${PACK}.${f.id}`, kind: 'fixture', title: f.name, law: 'DECOR-B display-slot law (fixture slots)', assets: [`ARENA2 ARCH3D ${f.model}`], target: 'a floor point (a hanging: a wall point)', attach: f.display === 'wall-hook' ? ['wall'] : ['floor'], settings: { scale }, record: { fixture: f.id, model: f.model, display: f.display, slots: f.slots, visible: f.visible }, ...(f.size ? { size: f.size } : {}) });
  for (const e of index.entries.filter((x) => x.verdict === 'decor').sort(byId)) {
    if (e.id.startsWith('model.') && index.fixtures.some((f) => `model.${f.model}` === e.id)) continue;   // the fixture row carries it
    if (e.item) {
      const settings = { scale, spin };
      if (e.item.materials) settings.material = { type: 'enum', choices: e.item.materials, default: e.item.materials[0] };
      if (e.item.variants) settings.variant = { type: 'int', min: 0, max: e.item.variants - 1, default: 0 };
      mk(e, 'flat', mounts, settings, { item: e.item, functional: e.functional, slot: e.slot });
    } else {
      mk(e, e.looks[0]?.kind === 'model' || e.looks[0]?.kind === 'mesh' ? 'fixture' : 'flat', art, { scale, spin }, { art: true, slot: e.slot });
    }
  }
  return {
    format: 'tuo-rw-palette', pack: PACK, version: String(INDEX_VERSION),
    law: 'src/net/decorLaw.js decorIsMount + decorMountFrame (DECOR2c / ARMOR-MOUNT); DECOR-B display-slot law (fixtures, take-down, put-back)',
    record: { placed_by: 'rw', display: '<entry id of vendor/decor-index/decor-index.json>', at: '[x, y, z] (room frame)', yaw: 'degrees', settings: '{ material, variant, scale, spin } per the entry' },
    note: 'DECOR-A: the display palette over the curation index - one law, two placers (the player placer and Raven Wright); the index rows carry the verdicts and the sizes. Regenerated by tools/decorIndex.mjs --write.',
    fixtures, mounts, art,
  };
}

/** Build the whole index. */
export function buildIndex({ arena2Path = process.env.ARENA2_PATH, designDir = process.env.RW_DESIGN_DIR } = {}) {
  if (!arena2Path) throw new Error('ARENA2_PATH, please');
  const arena2 = arena2Readers(arena2Path);
  const loose = loosePictures();
  const temps = templates();
  const rriArchives = new Set([513, 514, 520, 521, 522, 523, 524, 525, 526]);
  const entries = temps.map((t) => itemEntry(t, arena2, loose, (i) => rriArchives.has(i)));
  entries.push(...armsFlatEntries(arena2, temps));
  entries.push(...rmbResourceEntries(arena2));
  entries.push(...sheathingEntries());
  entries.push(...designEntries(designDir));
  entries.push(...diverseWeaponsEntries(loose));
  const standIns = new Map(entries.filter((e) => e.looks[0]?.pack === 'rmb-resource-pack').map((e) => [e.looks[0].model, { pack: 'rmb-resource-pack', mesh: e.looks[0].mesh }]));
  const models = modelEntries(arena2, standIns);
  entries.push(...models.entries);
  entries.sort(byId);
  const index = { format: INDEX_FORMAT, version: INDEX_VERSION, lane: 'DECOR-A', directive: 46, rule: RULE, vocabulary: VOCABULARY, sources: [], fixtures: models.fixtures.sort(byId), entries };
  index.sources = sourceRows(entries, arena2, designDir);
  index.counts = countsOf(index);
  return index;
}

export const indexText = (index) => `${JSON.stringify(index, null, 1)}\n`;
/** The index without the file tallies - what a check compares, since any lane's vendored picture moves a tally. */
export function comparable(index) {
  const c = JSON.parse(JSON.stringify(index));
  for (const s of c.sources) delete s.files;
  delete c.counts.files;
  return c;
}
export const paletteText = (index) => `${JSON.stringify(paletteOf(index), null, 1)}\n`;

if (isMain(import.meta.url)) {
  const skipArg = process.argv.indexOf('--skip');
  if (skipArg > 0) for (const d of (process.argv[skipArg + 1] ?? '').split(',')) if (d.trim()) skipped.add(d.trim());
  const index = buildIndex();
  const outputs = [[INDEX_FILE, indexText(index)], [PALETTE_FILE, paletteText(index)]];
  if (process.argv.includes('--write')) {
    for (const [p, text] of outputs) { writeFileSync(join(ROOT, p), text); console.log(`wrote ${p} (${text.length} bytes)`); }
    console.log(JSON.stringify(index.counts));
  } else {
    let bad = 0;
    const same = (p, text) => existsSync(join(ROOT, p)) && (p !== INDEX_FILE ? readFileSync(join(ROOT, p), 'utf8') === text : JSON.stringify(comparable(JSON.parse(readFileSync(join(ROOT, p), 'utf8')))) === JSON.stringify(comparable(index)));
    for (const [p, text] of outputs) {
      if (!same(p, text)) { console.error(`${p} differs from a fresh build - run with --write`); bad++; } else console.log(`${p} matches`);
    }
    if (bad) process.exit(1);
  }
}
