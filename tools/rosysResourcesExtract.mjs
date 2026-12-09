#!/usr/bin/env node
// M2-13 (DIRECTIVE 42 ruling (d), MODS2-PLAN row M2-13): DIEP - Rosy's Resources 1.1 (RosyTheRascal, PRAEst76,
// BenGamey974 & AlexanderSig; Nexus 1053) AS DATA, out of the shipped bundle and into vendor/rosys-resources/ in the
// shape src/world/vendoredPrefabs.js reads (tools/rmbResourcePackExtract.mjs's files): every prefab one node, every
// mesh in its own binary named by content, every material, every picture as PNG (indexed where it fits, RGBA where
// not, each read back and compared with the texel), the six billboard xml as scales, the organ clip remuxed to Ogg
// when the tree holds its Vorbis setup header, the manifest and the assembly byte for byte. The slot law is the
// door's (vendoredPrefabs.js resolveSlot) with ONE reading of this pack's own naming: a material named for a classic
// record outright - `TEXTURE.090_5` - is that record (the player's own art draws, the mod's copy rides as data), and a
// material named for a record WITH a suffix - `TEXTURE.090_5-1B`, the blue bed cloth - is the pack's own picture.
//
//   node tools/rosysResourcesExtract.mjs "<path to diep - rosy's resources.dfmod>" [--write]
//
// Without --write every file is computed and compared with what the tree carries and a difference is an error.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import zlib from 'node:zlib';
import { openScene, prefabTree, bundleContainer, decodeMesh, UCLASS } from './lib/unityScene.mjs';
import { fsb5ToOgg } from './lib/fsb5Vorbis.mjs';
import { decodeTexture2D } from '../src/formats/unity/unityBundle.js';
import { readPng, writePng, writeIndexedPng } from './pngIO.mjs';
import { sameOnScreen } from './diverseWeaponsExtract.mjs';
import { isMain } from './lib/isMain.mjs';
import { rosysResourcesPalette, rosysResourcesReadme, rosysResourcesPackJson } from './lib/rosysResourcesPack.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const RR_GUID = '220ac6d7-75ed-430a-9676-3425facdc17a';
export const PACK = 'rosys-resources';
export const VENDOR_DIR = `vendor/${PACK}`;
/** The pack's own named pictures as records of this archive: 10000 + the Nexus id, as the vendored packs' are. */
export const ROSYS_PICTURE_ARCHIVE = 11053;
const MESH_WRITTEN = Object.freeze(['position', 'normal', 'uv0']);
const LAST_CLASSIC_ARCHIVE = 511;
const CLASSIC_MATERIAL = /^TEXTURE\.(\d{3})_(\d+)$/;
const RECORD_PICTURE = /^(\d+)_(\d+)-(\d+)$/;

const sha = (b) => createHash('sha256').update(b).digest('hex');
const plain = (v) => JSON.parse(JSON.stringify(v, (k, x) => (typeof x === 'bigint' ? String(x) : x instanceof Uint8Array ? Buffer.from(x).toString('base64') : x)));
const json = (v) => `${JSON.stringify(plain(v))}\n`;
const base = (path) => path.slice(path.lastIndexOf('/') + 1);
const text = (scene, ptr) => Buffer.from(scene.get(ptr).v.m_Script);

/** Every asset of a kind keyed by name (name and path id where two share one) - rmbResourcePackExtract's keys. */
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
  return { ref, keyOf, used: (kind) => used.get(kind) ?? new Map() };
}

function billboardXml(body) {
  const out = {};
  for (const m of body.matchAll(/<(\w+)>\s*([^<]*?)\s*<\/\1>/g)) {
    if (m[1] === 'info') continue;
    const n = Number(m[2]);
    out[m[1]] = m[2] !== '' && Number.isFinite(n) ? n : m[2];
  }
  return out;
}

/** The Vorbis setup headers the tree holds, by CRC32 (vendor/vorbis-fsb-setups, the playable-pianos recipe). */
function setupHeaders() {
  const dir = join(ROOT, 'vendor/vorbis-fsb-setups');
  const setups = new Map();
  if (!existsSync(dir)) return setups;
  for (const f of readdirSync(dir)) {
    if (!/^setup_[0-9a-f]{8}\.bin$/.test(f)) continue;
    const b = new Uint8Array(readFileSync(join(dir, f)));
    setups.set(zlib.crc32(b) >>> 0, b);
  }
  return setups;
}

/** The slot a renderer material resolves to (the header's reading of this pack's names). */
export function slotOf(materialKey, mat, classicNamed) {
  const named = mat?.textures?._MainTex?.texture ?? null;
  const plainClassic = CLASSIC_MATERIAL.exec(materialKey ?? '');
  if (plainClassic) return { material: materialKey, picture: null, classic: [Number(plainClassic[1]), Number(plainClassic[2])], resolves: 'classic' };
  if (named && classicNamed.has(named)) return { material: materialKey, picture: null, classic: classicNamed.get(named), resolves: 'classic' };
  if (named) return { material: materialKey, picture: named, classic: null, resolves: 'pack' };
  // a colour-only material named for a record with a suffix (TEXTURE.000_78A) stands as the record it varies
  const root = /^TEXTURE\.(\d{3})_(\d+)/.exec(materialKey ?? '');
  if (root) return { material: materialKey, picture: null, classic: [Number(root[1]), Number(root[2])], resolves: 'classic' };
  return { material: materialKey, picture: null, classic: null, resolves: 'none' };
}

/** Every file of the pack out of the bundle (`Map rel -> bytes` under vendor/rosys-resources/), with a report. */
export function rosysResourcesAssets(bundleBytes, { il = null } = {}) {
  const scene = openScene(bundleBytes);
  const cont = bundleContainer(scene);
  const refs = assetKeys(scene);
  const paths = [...cont.keys()].sort();
  const out = new Map();
  const report = [];

  const manifestPath = paths.find((p) => p.endsWith('.dfmod.json'));
  const manifestBytes = text(scene, cont.get(manifestPath));
  const manifest = JSON.parse(manifestBytes.toString('utf8'));
  if (manifest?.GUID !== RR_GUID) throw new Error(`the bundle is ${manifest?.ModTitle ?? 'unreadable'} (${manifest?.GUID ?? '-'}), not Rosy's Resources (${RR_GUID})`);
  out.set(`${base(manifestPath)}`, manifestBytes);
  const dllPath = paths.find((p) => /\.dll\.bytes$/i.test(p));
  if (dllPath) out.set("DIEP - Rosy's Resources.dll", text(scene, cont.get(dllPath)));

  // the prefabs, one node each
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
  const prefabs = {};
  const raw = {};
  for (const p of paths.filter((x) => x.endsWith('.prefab')).sort((a, b) => Number(base(a).slice(0, -7)) - Number(base(b).slice(0, -7)))) {
    const id = base(p).slice(0, -'.prefab'.length);
    if (!/^\d+$/.test(id)) throw new Error(`${p}: a prefab not named by a model id`);
    if (prefabs[id]) throw new Error(`${id}: two prefabs`);
    const t = prefabTree(scene, cont.get(p), refs);
    if (t.children.length) throw new Error(`${id}: a prefab with children (this pack's are one node each)`);
    raw[id] = { path: p, tree: t };
    prefabs[id] = share(t);
  }

  // every mesh into a binary named by its content
  const meshes = {};
  const bins = new Map();
  let verts = 0, tris = 0;
  for (const [k, t] of [...scene.ofClass(UCLASS.Mesh).map((t) => [refs.keyOf(t), t])].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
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
    const file = `meshes/${sha(bin).slice(0, 16)}.bin`;
    bins.set(`Models/${file}`, bin);
    meshes[k] = {
      bin: file, vertexCount: d.vertexCount, attributes: attrs, indices,
      submeshes: d.submeshes.map(({ start, count, baseVertex }) => ({ start, count, baseVertex })),
      aabb: d.aabb, notWritten: Object.keys(d.channels).filter((ch) => !MESH_WRITTEN.includes(ch)),
    };
    verts += d.vertexCount;
    tris += idx.length / 3;
  }

  // every material and the pictures it names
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

  // every picture the bundle holds, lossless: the mod's own art and the author's copies of classic records alike
  // (the doctrine row carries the directory whole; a copy of a classic record never draws - the slot law sends the
  // record to the player's own art)
  const meta = [];
  const classicNamed = new Map();
  let indexed = 0;
  for (const t of scene.ofClass(UCLASS.Texture2D).sort((a, b) => (a.v.m_Name < b.v.m_Name ? -1 : a.v.m_Name > b.v.m_Name ? 1 : 0))) {
    const v = t.v;
    if (out.has(`Textures/${v.m_Name}.png`)) throw new Error(`${v.m_Name}: two pictures of one name`);
    const m = RECORD_PICTURE.exec(v.m_Name);
    if (m && Number(m[1]) <= LAST_CLASSIC_ARCHIVE) classicNamed.set(v.m_Name, [Number(m[1]), Number(m[2])]);
    const pic = decodeTexture2D(v, (path, offset, sz) => scene.resource(path, offset, sz));
    const ip = writeIndexedPng(pic);
    const png = ip ?? writePng(pic);
    if (!sameOnScreen(pic, readPng(png))) throw new Error(`${v.m_Name}: the PNG read back differs from the texel`);
    if (ip) indexed++;
    out.set(`Textures/${v.m_Name}.png`, png);
    meta.push({ name: v.m_Name, width: v.m_Width, height: v.m_Height, format: v.m_TextureFormat, filterMode: v.m_TextureSettings.m_FilterMode, wrapU: v.m_TextureSettings.m_WrapU, wrapV: v.m_TextureSettings.m_WrapV, mipCount: v.m_MipCount, png: ip ? 'indexed' : 'rgba' });
  }
  out.set('textures.json', Buffer.from(`[\n${meta.map((m) => `  ${JSON.stringify(m)}`).join(',\n')}\n]\n`));
  const billboards = {};
  for (const p of paths.filter((x) => x.endsWith('.xml'))) billboards[base(p).slice(0, -4)] = billboardXml(text(scene, cont.get(p)).toString('utf8'));
  out.set('billboards.json', Buffer.from(`${JSON.stringify(billboards, null, 1)}\n`));

  // the organ: the one AudioClip, its FSB5 Vorbis packets remuxed into Ogg when the tree holds the setup header
  const setups = setupHeaders();
  const clips = [];
  for (const t of scene.ofClass(UCLASS.AudioClip)) {
    const c = t.v;
    const fsb = scene.resource(c.m_Resource.m_Source, Number(c.m_Resource.m_Offset), Number(c.m_Resource.m_Size));
    try {
      const r = fsb5ToOgg(fsb, (crc) => setups.get(crc) ?? null);
      out.set(`Sound/${c.m_Name}.ogg`, r.ogg);
      clips.push({ name: c.m_Name, channels: r.channels, frequency: r.rate, samples: r.numSamples, length: Math.fround(c.m_Length), setup: r.crc.toString(16).padStart(8, '0'), carried: true });
    } catch (e) {
      clips.push({ name: c.m_Name, channels: c.m_Channels, frequency: c.m_Frequency, length: Math.fround(c.m_Length), carried: false, why: String(e?.message ?? e) });
    }
  }
  if (clips.length) out.set('Sound/sounds.json', Buffer.from(`[\n${clips.map((c) => `  ${JSON.stringify(c)}`).join(',\n')}\n]\n`));

  // id -> mesh -> material -> pictures
  const index = {};
  const stats = { slots: 0, pack: 0, classic: 0, none: 0 };
  for (const [id, { tree }] of Object.entries(raw)) {
    const comp = (type) => tree.components.filter((c) => c.type === type);
    const filter = comp('MeshFilter')[0], renderer = comp('MeshRenderer')[0];
    if (!filter || !renderer) throw new Error(`${id}: a prefab without a mesh and a renderer`);
    const meshKey = filter.m_Mesh?.mesh ?? null;
    if (!meshes[meshKey]) throw new Error(`${id}: its mesh ${meshKey} is not in the table`);
    const colliders = comp('MeshCollider').map((c) => ({ mesh: c.m_Mesh?.mesh ?? null, convex: !!c.m_Convex }));
    const slots = (renderer.m_Materials ?? []).map((m) => {
      const key = m?.material ?? null;
      const s = slotOf(key, key ? materials[key] : null, classicNamed);
      stats.slots++;
      stats[s.resolves]++;
      return s;
    });
    index[id] = {
      folder: raw[id].path.split('/').slice(-2, -1)[0], kind: 'mesh', mesh: meshKey, submeshes: meshes[meshKey].submeshes.length,
      scale: tree.scale, rotation: tree.rotation, position: tree.position,
      slots, colliders, climate: false, climateKey: null,
      pictures: [...new Set(slots.map((s) => s.picture).filter(Boolean))],
      imported: [], standIn: false,
    };
  }
  for (const [id, p] of Object.entries(index)) for (const pic of p.pictures) if (!out.has(`Textures/${pic}.png`)) throw new Error(`${id}: names picture ${pic} the bundle does not hold`);

  out.set('Models/prefabs.json', Buffer.from(json({ prefabs, components })));
  out.set('Models/meshes.json', Buffer.from(json(meshes)));
  for (const [p, b] of bins) out.set(p, b);
  out.set('Models/materials.json', Buffer.from(json(materials)));
  out.set('Models/runtime-materials.json', Buffer.from(json({ climateMap: {}, climate: {}, regions: {}, imported: {}, foreignArchives: [], classicNamed: Object.fromEntries(classicNamed) })));
  out.set('Models/index.json', Buffer.from(json({ needed: [], standIns: [], prefabs: index })));

  const facts = { manifest, index, meshes, materials, meta, billboards, clips, classicNamed, bundleSha256: sha(bundleBytes), bundleBytes: bundleBytes.length, components: components.length, verts, tris, stats, indexed };
  out.set('rw-palette.json', Buffer.from(`${JSON.stringify(rosysResourcesPalette(facts), null, 1)}\n`));
  out.set('pack.json', Buffer.from(`${JSON.stringify(rosysResourcesPackJson(facts), null, 2)}\n`));
  if (il) out.set("il/DIEP_Rosys_Resources.il.txt", il);
  out.set('README.md', Buffer.from(rosysResourcesReadme(facts, out)));
  report.push(`${manifest.ModTitle} ${manifest.ModVersion} by ${manifest.ModAuthor}: ${Object.keys(prefabs).length} prefabs (${components.length} distinct components), ${Object.keys(meshes).length} meshes (${verts} vertices, ${tris} triangles, ${bins.size} binaries), ${Object.keys(materials).length} materials, ${meta.length} pictures (${indexed} indexed PNG, ${meta.length - indexed} RGBA; ${classicNamed.size} named as classic records), ${Object.keys(billboards).length} billboard xml, clips ${clips.map((c) => `${c.name} ${c.carried ? 'remuxed' : `NOT carried (${c.why})`}`).join(', ') || 'none'}; slots ${stats.slots}: ${stats.pack} pack pictures, ${stats.classic} classic records, ${stats.none} nothing; bundle sha256 ${facts.bundleSha256} (${bundleBytes.length} bytes)`);
  return { out, report, facts };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const src = args.find((a) => !a.startsWith('--'));
  if (!src) { console.error('usage: node tools/rosysResourcesExtract.mjs "<diep - rosy\'s resources.dfmod>" [--write]'); process.exit(2); }
  const ilPath = join(ROOT, VENDOR_DIR, 'il/DIEP_Rosys_Resources.il.txt');
  const il = existsSync(ilPath) ? readFileSync(ilPath) : null;
  const { out, report } = rosysResourcesAssets(new Uint8Array(readFileSync(src)), { il });
  console.log(report.join('\n'));
  const dir = join(ROOT, VENDOR_DIR);
  if (write) {
    for (const [rel, b] of out) { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), b); }
    console.log(`wrote ${out.size} files under ${VENDOR_DIR}/`);
  } else {
    const problems = [];
    for (const [rel, b] of out) {
      const p = join(dir, rel);
      if (!existsSync(p)) problems.push(`${rel}: missing`);
      else if (!readFileSync(p).equals(b)) problems.push(`${rel}: differs`);
    }
    const walk = (d, rel) => { for (const f of readdirSync(d)) { const r = rel ? `${rel}/${f}` : f; if (statSync(join(d, f)).isDirectory()) walk(join(d, f), r); else if (!out.has(r) && r !== 'il/DIEP_Rosys_Resources.il.txt') problems.push(`${r}: not the bundle's`); } };
    if (existsSync(dir)) walk(dir, '');
    if (problems.length) { console.error(`${problems.length} differences from the tree:\n  ${problems.join('\n  ')}`); process.exit(1); }
    console.log(`the tree carries every file, byte for byte (${out.size} files)`);
  }
}
