#!/usr/bin/env node
// M2-6 (DIRECTIVE 42, MODS2-PLAN.md row M2-6): the Climates & Calories 1.7.1 REMAINDER out of the shipped bundle into
// vendor/climates-calories/ - the two pictures SURV2 left behind (the tavern menu backgrounds RALZARTAVERN and
// BLANKMENU_TAVERN, lossless, read back and compared texel for texel) and the camp tent as data: the mod's prefab 41606
// (blb_tent.fbx under three materials) written in the shape src/world/vendoredPrefabs.js reads (Models/index.json,
// meshes.json, meshes/<sha>.bin, runtime-materials.json, prefabs.json, materials.json), the mesh's own node transform
// baked into its vertices because the door draws a prefab's mesh at the root's scale alone. The eighteen item pictures
// the survival lane wrote stay as they are - this tool audits only what it writes.
//
//   node tools/climatesCaloriesExtract.mjs "<path to climates & calories.dfmod>" [--write]
//
// Without --write every file is computed and compared with what the tree carries and a difference is an error.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { openScene, prefabTree, bundleContainer, decodeMesh, UCLASS } from './lib/unityScene.mjs';
import { decodeTexture2D } from '../src/formats/unity/unityBundle.js';
import { readPng } from './pngIO.mjs';
import { encodeSprite, sameOnScreen } from './diverseWeaponsExtract.mjs';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const CC_GUID = '7975b109-1381-485b-bdfd-8d076bb5d0c9';
export const PACK = 'climates-calories';
export const VENDOR_DIR = `vendor/${PACK}`;
export const TENT_ID = 41606;
export const TAVERN_PICTURES = Object.freeze(['RALZARTAVERN', 'BLANKMENU_TAVERN']);
const MESH_WRITTEN = Object.freeze(['position', 'normal', 'uv0']);
const LAST_CLASSIC_ARCHIVE = 511;

const sha = (b) => createHash('sha256').update(b).digest('hex');
const plain = (v) => JSON.parse(JSON.stringify(v, (k, x) => (typeof x === 'bigint' ? String(x) : x instanceof Uint8Array ? Buffer.from(x).toString('base64') : x)));
const json = (v) => `${JSON.stringify(plain(v))}\n`;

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

const quatRotate = ([qx, qy, qz, qw], [x, y, z]) => {
  // v + 2 q.xyz x (q.xyz x v + q.w v)
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  return [x + qw * tx + (qy * tz - qz * ty), y + qw * ty + (qz * tx - qx * tz), z + qw * tz + (qx * ty - qy * tx)];
};

/** The mesh node's own transform folded into the vertices: scale, then turn, then the node's offset (Unity's TRS). */
function bake(d, node) {
  const [sx, sy, sz] = node.scale, q = node.rotation, p = node.position;
  const pos = d.channels.position, nor = d.channels.normal;
  const positions = new Float32Array(d.vertexCount * 3), normals = nor ? new Float32Array(d.vertexCount * 3) : null;
  for (let v = 0; v < d.vertexCount; v++) {
    const i = v * pos.dim;
    const r = quatRotate(q, [pos.data[i] * sx, pos.data[i + 1] * sy, pos.data[i + 2] * sz]);
    positions[v * 3] = r[0] + p[0]; positions[v * 3 + 1] = r[1] + p[1]; positions[v * 3 + 2] = r[2] + p[2];
    if (nor) {
      const j = v * nor.dim;
      const n = quatRotate(q, [nor.data[j] / sx, nor.data[j + 1] / sy, nor.data[j + 2] / sz]);
      const l = Math.hypot(n[0], n[1], n[2]) || 1;
      normals[v * 3] = n[0] / l; normals[v * 3 + 1] = n[1] / l; normals[v * 3 + 2] = n[2] / l;
    }
  }
  return { positions, normals };
}

/** The remainder's files out of the bundle (`Map rel -> bytes` under vendor/climates-calories/), with a report. */
export function climatesCaloriesRemainder(bundleBytes) {
  const scene = openScene(bundleBytes);
  const cont = bundleContainer(scene);
  const refs = assetKeys(scene);
  const manifestPath = [...cont.keys()].find((p) => p.endsWith('.dfmod.json'));
  const manifest = JSON.parse(Buffer.from(scene.get(cont.get(manifestPath)).v.m_Script).toString('utf8'));
  if (manifest?.GUID !== CC_GUID) throw new Error(`the bundle is ${manifest?.ModTitle ?? 'unreadable'} (${manifest?.GUID ?? '-'}), not Climates & Calories (${CC_GUID})`);
  const out = new Map();
  const report = [];
  // the two tavern pictures, lossless
  const pictures = [];
  for (const t of scene.ofClass(UCLASS.Texture2D)) {
    if (!TAVERN_PICTURES.includes(t.v.m_Name)) continue;
    const img = decodeTexture2D(t.v, (path, offset, sz) => scene.resource(path, offset, sz));
    const { png, indexed } = encodeSprite(img);
    if (!sameOnScreen(img, readPng(png))) throw new Error(`${t.v.m_Name}: the PNG read back differs from the texel`);
    out.set(`Textures/${t.v.m_Name}.png`, png);
    pictures.push({ name: t.v.m_Name, width: img.width, height: img.height, indexed, bytes: png.length });
  }
  const missingPictures = TAVERN_PICTURES.filter((n) => !pictures.some((p) => p.name === n));
  if (missingPictures.length) throw new Error(`the bundle lacks ${missingPictures.join(', ')}`);
  // the tent: prefab 41606, its mesh on whichever node carries the renderer
  const prefabPath = [...cont.keys()].find((p) => p.endsWith(`/${TENT_ID}.prefab`));
  if (!prefabPath) throw new Error(`the bundle has no prefab ${TENT_ID}`);
  const tree = prefabTree(scene, cont.get(prefabPath), refs);
  const nodes = [];
  const walk = (n) => { nodes.push(n); n.children.forEach(walk); };
  walk(tree);
  const meshNode = nodes.find((n) => n.components.some((c) => c.type === 'MeshFilter') && n.components.some((c) => c.type === 'MeshRenderer'));
  if (!meshNode) throw new Error(`prefab ${TENT_ID} has no mesh node`);
  const filter = meshNode.components.find((c) => c.type === 'MeshFilter');
  const renderer = meshNode.components.find((c) => c.type === 'MeshRenderer');
  const meshKey = filter.m_Mesh?.mesh;
  const meshObj = refs.used('mesh').get(meshKey);
  if (!meshObj) throw new Error(`${meshKey}: the mesh is not in the bundle`);
  const d = decodeMesh(meshObj.v, (path, offset, sz) => scene.resource(path, offset, sz));
  const baked = meshNode === tree ? null : bake(d, meshNode);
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
    let data;
    if (baked && ch === 'position') data = baked.positions;
    else if (baked && ch === 'normal') data = baked.normals;
    else {
      data = new Float32Array(d.vertexCount * dim);
      for (let v = 0; v < d.vertexCount; v++) for (let i = 0; i < dim; i++) data[v * dim + i] = c.data[v * c.dim + i];
    }
    attrs[ch] = { offset: put(data), type: 'f32', dim };
  }
  if (!attrs.position) throw new Error(`${meshKey}: a mesh without positions`);
  const idx = d.indices;
  const indices = { offset: put(idx), type: idx instanceof Uint32Array ? 'u32' : 'u16', count: idx.length };
  const bin = new Uint8Array(size);
  let o = 0;
  for (const p of parts) { bin.set(p, o); o += p.length; }
  const binFile = `meshes/${sha(bin).slice(0, 16)}.bin`;
  out.set(`Models/${binFile}`, bin);
  const meshes = {
    [meshKey]: {
      bin: binFile, vertexCount: d.vertexCount, attributes: attrs, indices,
      submeshes: d.submeshes.map(({ start, count, baseVertex }) => ({ start, count, baseVertex })),
      aabb: d.aabb, notWritten: Object.keys(d.channels).filter((ch) => !MESH_WRITTEN.includes(ch)),
      ...(baked ? { bakedNode: { name: meshNode.name, position: meshNode.position, rotation: meshNode.rotation, scale: meshNode.scale } } : {}),
    },
  };
  // the materials and the pictures they name (a picture named for a classic record is that record, as DFU reads it)
  const materials = {};
  const classicNamed = new Map();
  for (const t of scene.ofClass(UCLASS.Texture2D)) {
    const m = /^(\d+)_(\d+)-(\d+)$/.exec(t.v.m_Name);
    if (m && Number(m[1]) <= LAST_CLASSIC_ARCHIVE) classicNamed.set(t.v.m_Name, [Number(m[1]), Number(m[2])]);
  }
  for (const [k, t] of refs.used('material')) {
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
  const slots = (renderer.m_Materials ?? []).map((m) => {
    const key = m?.material ?? null;
    const mat = key ? materials[key] : null;
    const named = mat?.textures?._MainTex?.texture ?? null;
    const picture = named && !classicNamed.has(named) ? named : null;
    const classic = named && classicNamed.has(named) ? classicNamed.get(named) : null;
    return { material: key, picture, classic, resolves: picture ? 'pack' : classic ? 'classic' : 'none' };
  });
  const index = {
    needed: [TENT_ID], standIns: [],
    prefabs: {
      [TENT_ID]: {
        folder: 'Models', kind: 'mesh', mesh: meshKey, submeshes: meshes[meshKey].submeshes.length,
        scale: tree.scale, rotation: tree.rotation, position: tree.position,
        slots, colliders: [], climate: false, climateKey: null, pictures: slots.map((s) => s.picture).filter(Boolean), imported: [], standIn: false,
      },
    },
  };
  out.set('Models/index.json', Buffer.from(json(index)));
  out.set('Models/meshes.json', Buffer.from(json(meshes)));
  out.set('Models/materials.json', Buffer.from(json(materials)));
  out.set('Models/prefabs.json', Buffer.from(json({ prefabs: { [TENT_ID]: tree }, components: [] })));
  out.set('Models/runtime-materials.json', Buffer.from(json({ climateMap: {}, climate: {}, regions: {}, imported: {}, foreignArchives: [], classicNamed: Object.fromEntries(classicNamed) })));
  report.push(`${manifest.ModTitle} ${manifest.ModVersion} by ${manifest.ModAuthor}: ${pictures.length} tavern pictures (${pictures.map((p) => `${p.name} ${p.width}x${p.height} ${p.indexed ? 'indexed' : 'RGBA'}`).join(', ')}); tent prefab ${TENT_ID} -> mesh ${meshKey} on node '${meshNode.name}' (${d.vertexCount} vertices, ${idx.length / 3} triangles, ${meshes[meshKey].submeshes.length} submeshes${baked ? `, node transform baked: pos ${JSON.stringify(meshNode.position)} rot ${JSON.stringify(meshNode.rotation)} scale ${JSON.stringify(meshNode.scale)}` : ''}); root scale ${JSON.stringify(tree.scale)}; slots ${JSON.stringify(slots)}; bundle sha256 ${sha(bundleBytes)} (${bundleBytes.length} bytes)`);
  return { manifest, out, report, pictures, slots, materials, bundleSha256: sha(bundleBytes) };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const src = args.find((a) => !a.startsWith('--'));
  if (!src) { console.error('usage: node tools/climatesCaloriesExtract.mjs "<climates & calories.dfmod>" [--write]'); process.exit(2); }
  const assets = climatesCaloriesRemainder(new Uint8Array(readFileSync(src)));
  console.log(assets.report.join('\n'));
  console.log(JSON.stringify(assets.materials, null, 1));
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
    // only the tool's own corner of the pack is audited: Models/ whole, the two pictures by name
    const models = join(dir, 'Models');
    const walk = (d, rel) => { for (const f of readdirSync(d)) { const r = `${rel}/${f}`; if (statSync(join(d, f)).isDirectory()) walk(join(d, f), r); else if (!assets.out.has(r)) problems.push(`${r}: not the bundle's`); } };
    if (existsSync(models)) walk(models, 'Models');
    if (problems.length) { console.error(`${problems.length} differences from the tree:\n  ${problems.join('\n  ')}`); process.exit(1); }
    console.log(`the tree carries every file, byte for byte (${assets.out.size} files)`);
  }
}
