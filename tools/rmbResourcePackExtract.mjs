#!/usr/bin/env node
// NX3 (2026-11-26): RMB RESOURCE PACK 0.3.0 (Nexus 528, "Asset creators (maintained by carademono)") - THE PACK AS DATA,
// OUT OF THE SHIPPED BUNDLE.
//
//   node tools/rmbResourcePackExtract.mjs "<path-to>/rmb resource pack.dfmod" [outDir]
//
// Default outDir is vendor/rmb-resource-pack. The bundle is read with tools/lib/unityScene.mjs (Come Sail Away's reader)
// and nothing in it is run: its assembly is not carried, its three C# behaviours are written down as data (README.md).
//
// - `rmb-resource-pack.dfmod.json`, `modsettings.json` - the bundle's own TextAssets, byte for byte.
// - `Models/prefabs.json` - every prefab (1131, one node each) as the tree Come Sail Away's reader walks, components
//   shared by content; `Models/meshes.json` + `Models/meshes/<sha>.bin` - every Mesh (511): position, normal, uv0 as
//   f32 and the 16-bit index buffer with its submeshes, each in a binary named by its content (a mesh held twice is one
//   file; a page fetches only the files the laid models name); `Models/materials.json` - every Material (155), its
//   shader, pictures and numbers.
// - `Models/runtime-materials.json` - the CustomRuntimeMaterials json (a model id, or a mesh name, to the classic
//   archive/record each climate wears by default and in winter), `bak-region.json`, the `.imported` sidecars DFU adds
//   components from, and CLIMATE_MAP: what each of the json's climate names is in the port's own terms. The port's
//   climate law (crates/tuo-world/src/climate.rs, world/climateSwaps.js) is not changed by this file; NX4 maps onto it.
// - `Models/index.json` - id -> mesh -> material -> pictures, the resolution NX4's door reads: for each renderer slot
//   the material, the bundle picture it names, the RuntimeMaterials classic slot, and whether the climate json speaks
//   for it; NEEDED_IDS (the 104 the location overhauls lay) and which of them a port stand-in already answers.
// - `Textures/<name>.png` (281, indexed PNG where the picture fits one, RGBA otherwise), `Textures/textures.json`
//   (import settings), `Textures/billboards.json` (the 61 billboard xml scales); `rmb-resource-pack.files.json` - the
//   listing test/tooling/doctrine.test.js holds Textures/ to.
//
// The output is a function of the bundle alone.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { isMain } from './lib/isMain.mjs';
import { openScene, prefabTree, bundleContainer, decodeMesh, UCLASS } from './lib/unityScene.mjs';
import { decodeTexture2D } from '../src/formats/unity/unityBundle.js';
import { writePng, writeIndexedPng } from './pngIO.mjs';
import { RMBRP_PIECES } from '../src/world/townStandIns.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * The pack's model ids the ten world-data overhauls of DIRECTIVE 16 lay (NX0's dump/_nonclassic_models.json: every
 * model id those mods name that ARCH3D.BSA lacks, less DET's 45011/45047/45052).
 */
export const NEEDED_IDS = Object.freeze([
  52002, 52004, 52005, 52012, 52015, 52025, 52042, 52082, 52133, 52182, 52266, 52283, 52333,
  52451, 52452, 52453, 52472, 52488, 52512, 52522, 52542, 52552, 52562, 52582, 52681, 52683,
  52693, 52694, 52695, 52708, 52709, 52716, 52768, 53000, 53001, 53002, 53003, 53004, 53005,
  53006, 53007, 53008, 53009, 53010, 53011, 53016, 53017, 53021, 53025, 53026, 53027, 53029,
  53030, 53036, 53037, 53041, 53047, 53048, 53049, 53050, 53051, 53052, 53053, 53054, 53055,
  53056, 53058, 53060, 53061, 53063, 53064, 53066, 53067, 53068, 53069, 53071, 53075, 53079,
  53080, 53081, 53082, 53086, 53087, 53088, 53089, 53090, 53091, 53092, 53094, 53095, 53100,
  53101, 53108, 53115, 53118, 53120, 53123, 53126, 53129, 53140, 53141, 53143, 53144, 53170,
]);

/** A mesh's channels the tool writes: what a static prop's shader reads. */
export const MESH_WRITTEN = Object.freeze(['position', 'normal', 'uv0']);

/** The last classic TEXTURE archive: an archive past it is a mod's own. */
export const LAST_CLASSIC_ARCHIVE = 511;

/**
 * The CustomRuntimeMaterials json's climate names, each as the port names the climate: MapsFile's Climates value
 * (formats/mapsFile.js CLIMATES; dfu-formats maps::climate), its base (climate_base: desert 0, mountain 100,
 * temperate 300, swamp 400) and its nature set. `mountainHammerfell` is the mod's own: the Mountain climate inside the
 * Hammerfell regions its assembly names (the strings in its DLL), not a MapsFile value. `ocean` never lays a model.
 */
export const CLIMATE_MAP = Object.freeze({
  ocean: { climate: 223, base: null, nature: null },
  desert: { climate: 224, base: 0, nature: 503 },
  desert2: { climate: 225, base: 0, nature: 503 },
  mountain: { climate: 226, base: 100, nature: 510 },
  mountainHammerfell: { climate: 226, base: 100, nature: 510, regions: ["Alik'r Desert", 'Dragontail Mountains', "Dak'fron", 'Lainlyn', 'Tigonus', 'Ephesus', 'Santaki', 'Isle of Balfiera'] },
  rainforest: { climate: 227, base: 400, nature: 500 },
  swamp: { climate: 228, base: 400, nature: 502 },
  subtropical: { climate: 229, base: 0, nature: 501 },
  mountainWoods: { climate: 230, base: 300, nature: 506 },
  woodlands: { climate: 231, base: 300, nature: 504 },
  hauntedWoodlands: { climate: 232, base: 300, nature: 508 },
});

/** A JSON value with its numbers as they are and nothing Unity-typed left in it. */
const plain = (v) => JSON.parse(JSON.stringify(v, (k, x) => (typeof x === 'bigint' ? String(x) : x instanceof Uint8Array ? Buffer.from(x).toString('base64') : x)));
const json = (v) => `${JSON.stringify(plain(v))}\n`;
const byNumeric = (a, b) => Number(a) - Number(b);
const text = (scene, ptr) => Buffer.from(scene.get(ptr).v.m_Script);
const base = (path) => path.slice(path.lastIndexOf('/') + 1);

/** Every asset of a kind keyed by name, or by name and path id where two share one - the same key every run. */
function assetKeys(scene) {
  const kinds = { [UCLASS.Mesh]: 'mesh', [UCLASS.Material]: 'material', [UCLASS.Texture2D]: 'texture', [UCLASS.Shader]: 'shader', [UCLASS.MonoScript]: 'script' };
  const names = new Map();
  for (const o of scene.sf.objects) {
    const kind = kinds[o.classId];
    if (!kind) continue;
    const v = scene.get(`0:${String(o.pathId)}`).v;
    const n = kind === 'script' ? v.m_ClassName : kind === 'shader' ? v.m_ParsedForm?.m_Name ?? v.m_Name : v.m_Name;
    const m = names.get(kind) ?? new Map();
    m.set(n, (m.get(n) ?? 0) + 1);
    names.set(kind, m);
  }
  const keyOf = (t) => {
    const kind = kinds[t.classId];
    const v = t.v;
    const n = kind === 'script' ? v.m_ClassName : kind === 'shader' ? v.m_ParsedForm?.m_Name ?? v.m_Name : v.m_Name;
    return names.get(kind).get(n) > 1 ? `${n}#${t.pathId}` : n;
  };
  const used = new Map();
  const ref = (pptr) => {
    const t = scene.get(pptr);
    if (!t || !kinds[t.classId]) return null;
    const kind = kinds[t.classId];
    const k = keyOf(t);
    const m = used.get(kind) ?? new Map();
    if (!m.has(k)) m.set(k, t);
    used.set(kind, m);
    return { [kind]: k };
  };
  return { ref, keyOf, kindOf: (t) => kinds[t.classId], used: (kind) => used.get(kind) ?? new Map() };
}

/** A billboard xml's numbers (`<scaleX>0.5</scaleX>`), every tag as the number or string it holds. */
function billboardXml(body) {
  const out = {};
  for (const m of body.matchAll(/<(\w+)>\s*([^<]*?)\s*<\/\1>/g)) {
    if (m[1] === 'info') continue;
    const n = Number(m[2]);
    out[m[1]] = m[2] !== '' && Number.isFinite(n) ? n : m[2];
  }
  return out;
}

/** The archive/record/frame triples of one climate's list. */
const triples = (list) => (list ?? []).map((m) => [m.archive, m.record, m.frame ?? 0]);

/** A CustomRuntimeMaterials json as data: each climate's default and winter lists. */
function climateJson(body) {
  const j = JSON.parse(body);
  const out = {};
  for (const [name, c] of Object.entries(j)) {
    if (!c || typeof c !== 'object') continue;
    const d = triples(c.defaultMaterials), w = triples(c.winterMaterials);
    if (d.length || w.length) out[name] = { default: d, winter: w };
  }
  return out;
}

/**
 * Every file the tool writes, as { path: bytes | string }, and a report.
 * @param {Uint8Array} bundleBytes the shipped `rmb resource pack.dfmod`
 */
export function rmbResourcePackAssets(bundleBytes) {
  const scene = openScene(bundleBytes);
  const cont = bundleContainer(scene);
  const refs = assetKeys(scene);
  const out = {};
  const report = [];
  const paths = [...cont.keys()].sort();

  // the bundle's own text, byte for byte
  const manifestPath = paths.find((p) => p.endsWith('.dfmod.json'));
  const manifest = text(scene, cont.get(manifestPath));
  out['rmb-resource-pack.dfmod.json'] = manifest;
  out['modsettings.json'] = text(scene, cont.get(paths.find((p) => p.endsWith('/modsettings.json'))));
  const manifestFiles = JSON.parse(manifest.toString('utf8')).Files ?? [];
  const folderOf = new Map();
  for (const f of manifestFiles) {
    const m = /\/Prefabs\/(.+)\/(\d+)\.prefab$/.exec(f);
    if (m) folderOf.set(m[2], m[1]);
  }

  // the prefabs, one node each, as the trees Come Sail Away's reader walks
  const components = [];
  const seen = new Map();
  const share = (n) => ({
    ...n,
    components: n.components.map((c) => {
      const k = JSON.stringify(plain(c));
      if (!seen.has(k)) { seen.set(k, components.length); components.push(plain(c)); }
      return seen.get(k);
    }),
    children: n.children.map(share),
  });
  const prefabPaths = paths.filter((p) => p.endsWith('.prefab'));
  const idOf = (p) => base(p).slice(0, -'.prefab'.length);
  const prefabs = {};
  const raw = {};
  for (const p of prefabPaths.sort((a, b) => byNumeric(idOf(a), idOf(b)))) {
    const id = idOf(p);
    if (!/^\d+$/.test(id)) throw new Error(`${p}: a prefab not named by a model id`);
    if (prefabs[id]) throw new Error(`${id}: two prefabs`);
    const t = prefabTree(scene, cont.get(p), refs);
    if (t.children.length) throw new Error(`${id}: a prefab with children (this pack's are one node each)`);
    raw[id] = { path: p, tree: t };
    prefabs[id] = share(t);
  }
  report.push(`prefabs: ${Object.keys(prefabs).length}, ${components.length} distinct components`);

  // every mesh, each into its own little-endian binary named by its content: a mesh the bundle holds twice (the hills'
  // size variants) is one file, and the web fetches only the files the laid models name
  const meshes = {};
  const bins = {};
  let verts = 0, tris = 0;
  const meshObjs = scene.ofClass(UCLASS.Mesh).map((t) => [refs.keyOf(t), t]).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  for (const [k, t] of meshObjs) {
    if (meshes[k]) throw new Error(`${k}: two meshes under one key`);
    const d = decodeMesh(t.v, (path, offset, sz) => scene.resource(path, offset, sz));
    const parts = [];
    let size = 0;
    const put = (arr) => {
      const at = size;
      const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
      parts.push(bytes);
      size += bytes.length;
      const pad = (4 - (size % 4)) % 4;
      if (pad) { parts.push(new Uint8Array(pad)); size += pad; }
      return at;
    };
    const attrs = {};
    for (const ch of MESH_WRITTEN) {
      const c = d.channels[ch];
      if (!c) continue;
      // a half-float normal rides as x, y, z, w: the three that are the normal
      const dim = ch === 'normal' ? 3 : c.dim;
      const data = new Float32Array(d.vertexCount * dim);
      for (let v = 0; v < d.vertexCount; v++) for (let i = 0; i < dim; i++) data[v * dim + i] = c.data[v * c.dim + i];
      attrs[ch] = { offset: put(data), type: 'f32', dim };
    }
    if (!attrs.position) throw new Error(`${k}: a mesh without positions`);
    const idx = d.indices;
    const indices = { offset: put(idx), type: idx instanceof Uint32Array ? 'u32' : 'u16', count: idx.length };
    const bin = new Uint8Array(size);
    let o = 0;
    for (const p of parts) { bin.set(p, o); o += p.length; }
    const file = `meshes/${createHash('sha256').update(bin).digest('hex').slice(0, 16)}.bin`;
    bins[`Models/${file}`] = bin;
    meshes[k] = {
      bin: file, vertexCount: d.vertexCount, attributes: attrs, indices,
      submeshes: d.submeshes.map(({ start, count, baseVertex }) => ({ start, count, baseVertex })),
      aabb: d.aabb,
      notWritten: Object.keys(d.channels).filter((ch) => !MESH_WRITTEN.includes(ch)),
    };
    verts += d.vertexCount;
    tris += idx.length / 3;
  }
  const binBytes = Object.values(bins).reduce((a, b) => a + b.length, 0);
  report.push(`meshes: ${Object.keys(meshes).length}, ${verts} vertices, ${tris} triangles; ${Object.keys(bins).length} distinct binaries, ${binBytes} bytes`);

  // every material, and the pictures it names
  const materials = {};
  for (const t of scene.ofClass(UCLASS.Material).sort((a, b) => (refs.keyOf(a) < refs.keyOf(b) ? -1 : 1))) {
    const k = refs.keyOf(t);
    const m = t.v;
    const sp = m.m_SavedProperties;
    const textures = {};
    for (const e of sp.m_TexEnvs) {
      const tex = refs.ref(e.second.m_Texture)?.texture ?? null;
      if (tex) textures[e.first] = { texture: tex, scale: [e.second.m_Scale.x, e.second.m_Scale.y], offset: [e.second.m_Offset.x, e.second.m_Offset.y] };
    }
    materials[k] = {
      shader: refs.ref(m.m_Shader)?.shader ?? null, keywords: m.m_ShaderKeywords, renderQueue: m.m_CustomRenderQueue, textures,
      floats: Object.fromEntries(sp.m_Floats.map((e) => [e.first, e.second])),
      colors: Object.fromEntries(sp.m_Colors.map((e) => [e.first, [e.second.r, e.second.g, e.second.b, e.second.a]])),
    };
  }
  report.push(`materials: ${Object.keys(materials).length} (${[...new Set(Object.values(materials).map((m) => m.shader))].join(', ')})`);

  // every picture the mod owns, as PNG; one named as a classic record (`67_10-0`) is that record by DFU's own
  // texture-replacement law and the port draws the player's, so it is not carried and its slot is the record
  const meta = [];
  const classicNamed = new Map();
  let indexed = 0;
  for (const t of scene.ofClass(UCLASS.Texture2D).sort((a, b) => (a.v.m_Name < b.v.m_Name ? -1 : 1))) {
    const v = t.v;
    if (out[`Textures/${v.m_Name}.png`]) throw new Error(`${v.m_Name}: two pictures of one name`);
    const m = /^(\d+)_(\d+)-(\d+)$/.exec(v.m_Name);
    if (m && Number(m[1]) <= LAST_CLASSIC_ARCHIVE) { classicNamed.set(v.m_Name, [Number(m[1]), Number(m[2])]); continue; }
    const pic = decodeTexture2D(v, (path, offset, sz) => scene.resource(path, offset, sz));
    const ip = writeIndexedPng(pic);
    if (ip) indexed++;
    out[`Textures/${v.m_Name}.png`] = ip ?? writePng(pic);
    meta.push({ name: v.m_Name, width: v.m_Width, height: v.m_Height, format: v.m_TextureFormat, filterMode: v.m_TextureSettings.m_FilterMode, wrapU: v.m_TextureSettings.m_WrapU, wrapV: v.m_TextureSettings.m_WrapV, mipCount: v.m_MipCount, png: ip ? 'indexed' : 'rgba' });
  }
  out['Textures/textures.json'] = `[\n${meta.map((m) => `  ${JSON.stringify(m)}`).join(',\n')}\n]\n`;
  const billboards = {};
  for (const p of paths.filter((x) => x.endsWith('.xml'))) billboards[base(p).slice(0, -4)] = billboardXml(text(scene, cont.get(p)).toString('utf8'));
  out['Textures/billboards.json'] = `${JSON.stringify(billboards, null, 1)}\n`;
  report.push(`textures: ${meta.length} carried (${indexed} indexed PNG, ${meta.length - indexed} RGBA), ${classicNamed.size} named as classic records and not carried (${[...classicNamed.keys()].join(', ')}), ${Object.keys(billboards).length} billboard xml`);

  // the climate json, the region json and the imported sidecars
  const climate = {};
  let regions = {};
  const imported = {};
  for (const p of paths) {
    if (/\/customruntimematerials\/(.+\/)?bak-region\.json$/.test(p)) {
      regions = Object.fromEntries(JSON.parse(text(scene, cont.get(p)).toString('utf8')).regions.map((r) => [r.regionName, { default: triples(r.defaultMaterials), winter: triples(r.winterMaterials) }]));
    } else if (/\/customruntimematerials\/(.+\/)?[^/]+\.json$/.test(p)) {
      climate[base(p).slice(0, -5)] = climateJson(text(scene, cont.get(p)).toString('utf8'));
    } else if (p.endsWith('.imported.json')) {
      imported[base(p).slice(0, -'.imported.json'.length)] = JSON.parse(text(scene, cont.get(p)).toString('utf8')).Components ?? [];
    }
  }
  report.push(`climate json: ${Object.keys(climate).length}, regions: ${Object.keys(regions).length}, imported sidecars: ${Object.keys(imported).length}`);

  // id -> mesh -> material -> pictures
  const standIns = new Set(Object.keys(RMBRP_PIECES));
  const index = {};
  const stats = { mesh: 0, particles: 0, empty: 0, slots: 0, pack: 0, classic: 0, climateOnly: 0, foreign: 0, none: 0 };
  const foreignArchives = new Map();
  for (const [id, { tree }] of Object.entries(raw)) {
    const comp = (type) => tree.components.filter((c) => c.type === type);
    const filter = comp('MeshFilter')[0], renderer = comp('MeshRenderer')[0];
    const kind = filter && renderer ? 'mesh' : comp('ParticleSystem').length ? 'particles' : 'empty';
    stats[kind]++;
    const meshKey = filter?.m_Mesh?.mesh ?? null;
    if (kind === 'mesh' && !meshes[meshKey]) throw new Error(`${id}: its mesh ${meshKey} is not in the table`);
    const colliders = comp('MeshCollider').map((c) => ({ mesh: c.m_Mesh?.mesh ?? null, convex: !!c.m_Convex }));
    const runtime = comp('MonoBehaviour').filter((c) => c.m_Script?.script === 'RuntimeMaterials').flatMap((c) => c.Materials.map((s) => [s.Index, s.Archive, s.Record, s.ApplyClimate ? 1 : 0]));
    const cj = climate[id] ?? (meshKey && climate[meshKey]) ?? null;
    const climateClassic = cj ? Object.values(cj).flatMap((c) => [...c.default, ...c.winter]) : [];
    const foreign = climateClassic.filter(([a]) => a > LAST_CLASSIC_ARCHIVE && !out[`Textures/${a}_0-0.png`]).map(([a]) => a);
    for (const a of foreign) foreignArchives.set(a, (foreignArchives.get(a) ?? 0) + 1);
    const slots = (renderer?.m_Materials ?? []).map((m, i) => {
      const key = m?.material ?? null;
      const mat = key ? materials[key] : null;
      const named = mat?.textures?._MainTex?.texture ?? null;
      const picture = named && !classicNamed.has(named) ? named : null;
      const rt = runtime.find((r) => r[0] === i) ?? null;
      const classic = rt ? [rt[1], rt[2]] : named && classicNamed.has(named) ? classicNamed.get(named) : null;
      const spoken = climateClassic.some(([a]) => a <= LAST_CLASSIC_ARCHIVE);
      const resolves = picture ? 'pack' : classic ? 'classic' : spoken ? 'climate' : foreign.length ? 'foreign' : 'none';
      stats.slots++;
      stats[resolves === 'climate' ? 'climateOnly' : resolves]++;
      return { material: key, picture, classic, resolves };
    });
    index[id] = {
      folder: folderOf.get(id) ?? raw[id].path.split('/').slice(-2, -1)[0], kind, mesh: meshKey, submeshes: meshKey ? meshes[meshKey].submeshes.length : 0,
      scale: tree.scale, rotation: tree.rotation, position: tree.position,
      slots, colliders, climate: !!cj, climateKey: climate[id] ? id : (meshKey && climate[meshKey]) ? meshKey : null,
      pictures: [...new Set(slots.map((s) => s.picture).filter(Boolean))],
      imported: (imported[id] ?? []).map((c) => c.$type),
      standIn: standIns.has(id),
    };
  }
  const needed = NEEDED_IDS.map((id) => String(id));
  const missing = needed.filter((id) => !index[id] || index[id].kind !== 'mesh' || index[id].slots.some((s) => s.resolves === 'none'));
  if (missing.length) throw new Error(`needed ids that do not resolve: ${missing.join(', ')}`);
  const standing = needed.filter((id) => index[id].standIn);
  report.push(`index: ${stats.mesh} mesh prefabs, ${stats.particles} particle, ${stats.empty} empty; ${stats.slots} renderer slots - ${stats.pack} wear a pack picture, ${stats.classic} a RuntimeMaterials classic slot, ${stats.climateOnly} only what the climate json says, ${stats.foreign} name only archives no mod here ships, ${stats.none} nothing`);
  report.push(`foreign archives in the climate json: ${[...foreignArchives].map(([a, n]) => `${a} (${n} entries)`).join(', ') || 'none'}`);
  report.push(`needed: ${needed.length} ids, all resolve; ${standing.length} already stood in by the port (townStandIns.js RMBRP_*)`);

  out['Models/prefabs.json'] = json({ prefabs, components });
  out['Models/meshes.json'] = json(meshes);
  Object.assign(out, bins);
  out['Models/materials.json'] = json(materials);
  out['Models/runtime-materials.json'] = json({ climateMap: CLIMATE_MAP, climate, regions, imported, foreignArchives: [...foreignArchives.keys()].sort((a, b) => a - b), classicNamed: Object.fromEntries(classicNamed) });
  out['Models/index.json'] = json({ needed: NEEDED_IDS, standIns: standing.map(Number), prefabs: index });

  const pictures = Object.keys(out).filter((p) => /^Textures\//.test(p)).map((p) => p.slice('Textures/'.length)).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
  out['rmb-resource-pack.files.json'] = `${JSON.stringify({
    ModTitle: 'RMB Resource Pack', ModVersion: '0.3.0', ModAuthor: 'Asset creators (maintained by carademono)',
    Source: 'https://www.nexusmods.com/daggerfallunity/mods/528',
    Bundle: 'Mods/rmb resource pack.dfmod', BundleSha256: createHash('sha256').update(bundleBytes).digest('hex'),
    Note: 'Every file tools/rmbResourcePackExtract.mjs writes under Textures/ - the pictures the shipped bundle holds that are the pack\'s own (its archives 540, 1200-1230, 1400-1401 and its named cloth, metal, wood, ground and dome sheets; the three named as classic records, 50_7-0, 67_10-0 and 218_5-0, are those records by DFU\'s texture-replacement law and are not carried), re-encoded from the bundle\'s Texture2D objects (RGBA32, RGB24, DXT1, DXT5, BC7 - mip 0) as indexed PNG where the picture fits one, RGBA PNG otherwise - and the two indexes beside them. Generated by the tool, not written by hand - the authority test/tooling/doctrine.test.js reads for what may stand under vendor/rmb-resource-pack/Textures/.',
    Files: pictures,
  }, null, 2)}\n`;
  return { out, report };
}

if (isMain(import.meta.url)) {
  const [bundlePath, outDir = join(ROOT, 'vendor/rmb-resource-pack')] = process.argv.slice(2);
  if (!bundlePath) {
    console.error('usage: node tools/rmbResourcePackExtract.mjs "<rmb resource pack.dfmod>" [outDir]');
    process.exit(2);
  }
  const { out, report } = rmbResourcePackAssets(new Uint8Array(readFileSync(bundlePath)));
  for (const line of report) console.log(`  ${line}`);
  for (const [path, body] of Object.entries(out)) {
    const full = join(outDir, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, body);
  }
  console.log(`wrote ${Object.keys(out).length} files to ${outDir}`);
}
