#!/usr/bin/env node
// CSA-A (2026-09-27): COME SAIL AWAY 2.1 (RedRoryOTheGlen) - THE VENDORED
// PICTURES AND SOUNDS, OUT OF THE SHIPPED BUNDLE AND THE PLAYER'S OWN ARENA2.
//
//   node tools/comeSailAwayExtract.mjs "<path-to>/come sail away.dfmod" [outDir] --arena2 <ARENA2>
//
// Default outDir is vendor/come-sail-away. Every picture is measured before
// anything is written, because a render of game data is game data
//  and never enters the tree
// "The bundle" has the measurements:
//
// - `Textures/112395_0-0.png`, `Textures/112395_1-<frame>.png` - the splash
//   and the wind widget's 24 frames: the author's own drawings. Each is held
//   to Detailed Ships' bar first (no record within a pixel of its size covers
//   DERIVED_SHARE of it - the picture whole, and cut to its visible box, so a
//   small sprite on a clear canvas is judged at its own size) and to the
//   block search (tools/lib/classicBlocks.mjs: no square record that is not
//   a flat swatch matches that share of any aligned block's visible pixels),
//   and the tool refuses to write one that fails.
// - `Textures/112395_2-base<n>.paint.png` + `Textures/derived.json` - the
//   waves' 32 frames. Each is the author's wave shapes and troughs laid over
//   Daggerfall's snow, TEXTURE.303 record 1, tiled across the frame; the
//   crests are the record's pixels exactly. And the 32 are two pictures,
//   each scrolled down the same sixteen steps (the even frames the first,
//   the odd the second). So what is carried is the author's two paints, the
//   crests as the spec's key colour, and each frame's scroll and phase
//   (formats/derivedTexture.js composeTiledPicture rebuilds a frame from the
//   player's own record); every frame's rebuild is checked exact against the
//   bundle's before anything is written, and each paint - the snow taken
//   out - must pass the block search itself.
// - record 3 (1000x500) is NOT written: it is TEXTURE `TRAV0I00.IMG`'s map,
//   Daggerfall's own art (the port builds it from the player's file, CSA-I).
//   The tool measures it against that file and reports the measure.
// - Unity's own pictures (Default-Particle, Default-ParticleSystem) and the
//   two Bayer tables are not the mod's, and are not written.
// - `Sounds/<clip>.ogg` + `Sounds/sounds.json` - the five clips the assembly
//   loads (ComeSailAway.Start: SmallShipAmbience, ShipExteriorAmbience2,
//   Oars_In, Oars_Sweep, Oars_Out), each the bundle's FSB5 Vorbis packets
//   remuxed into Ogg untouched (tools/lib/fsb5Vorbis.mjs) with the setup
//   header vendor/vorbis-fsb-setups/ names by CRC32. The three it ships and
//   never plays are not carried.
// - `Textures/textures.json` - each carried picture's import settings, and
//   `come-sail-away.files.json` - the carried pictures by name, the listing
//   test/tooling/doctrine.test.js holds Textures/ to (both ways).
// - `Models/` - the boats (tools/lib/unityScene.mjs reads them): the twelve
//   prefabs the assembly asks DFU for (PREFABS) as the trees its C# walks by
//   name, their components shared where two are the same (`prefabs.json`);
//   the 209 meshes they draw and collide with - position, normal, uv0 and
//   the one-bone skin index, the index buffer and submeshes, a skinned
//   mesh's bind poses (`meshes.json` + `meshes.bin`); the 46 materials they
//   wear and the one Start loads by name (CSA-F: CurrentMaterial, the waves'); and
//   the animation - the 5 controllers, 26 overrides and 141 clips they play,
//   each clip's muscle-clip curves (`animation.json`). Every clip binding is
//   resolved against every Animator that plays it; the six that name no node
//   (three staysail clips animate a bone the skiff's rig has not got - Unity
//   animates nothing there) are reported.
//
// The output is a function of the bundle and the ARENA2 alone.

import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { isMain } from './lib/isMain.mjs';
import { readUnityFs, readSerializedFile, decodeTexture2D, CLASS_ID } from '../src/formats/unity/unityBundle.js';
import { DFPalette } from '../src/formats/dfPalette.js';
import { TextureFile } from '../src/formats/textureFile.js';
import { ImgFile } from '../src/formats/imgFile.js';
import { classicRecordRgba, composeTiledPicture, deriveTiledPaint } from '../src/formats/derivedTexture.js';
import { classicRecords, findClassicSource } from './detailedShipsAssets.mjs';
import { bestClassicBlock, isDerivedBlock, cropToVisible } from './lib/classicBlocks.mjs';
import { encodeIndexedPng, pictureColours } from './lib/indexedPng.mjs';
import { fsb5ToOgg, readFsb5 } from './lib/fsb5Vorbis.mjs';
import { openScene, prefabTree, assetRefs, bundleContainer, decodeMesh, decodeClip, decodeController, pathHash, UCLASS } from './lib/unityScene.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CLASS_AUDIO_CLIP = 83;

/** The mod's own texture archive (ComeSailAway.Start / InitializeWaveTextures). */
export const CSA_ARCHIVE = 112395;
/** The snow the waves' crests are, and the paint colour that stands for it. */
export const WAVE_SOURCE = Object.freeze([303, 1, 0]);
export const WAVE_KEY = 'ff00ffff';
/**
 * The prefabs the assembly asks DFU's MeshReplacement for: the five hulls
 * (SpawnBoat, 112410 + hull) and the triggers GetBoatTransforms stands under
 * the nodes that name them (112400 DriveTrigger, 112401 BoardTrigger, 112402
 * CargoTrigger, 112403 DoorTrigger) and the three Start also registers an
 * activation for (112404 variant, 112405 status, 112406 position).
 */
export const PREFABS = Object.freeze([112400, 112401, 112402, 112403, 112404, 112405, 112406, 112410, 112411, 112412, 112413, 112414]);
/** A mesh's channels the tool writes: what the boats' shaders and one-bone skinning read. */
export const MESH_WRITTEN = Object.freeze(['position', 'normal', 'uv0', 'blendIndices']);

/** CSA-F: the material Start loads by name beside the ones the prefabs name - the waves' (`GetAsset<Material>("CurrentMaterial.mat")`). */
export const NAMED_MATERIALS = Object.freeze(['CurrentMaterial']);

/** The five clips ComeSailAway.Start loads by name, in its audioClips order. */
export const PLAYED_CLIPS = Object.freeze(['SmallShipAmbience', 'ShipExteriorAmbience2', 'Oars_In', 'Oars_Sweep', 'Oars_Out']);

/** The bundle's serialized file and a reader for its `.resS` / `.resource` streams. */
export function openBundle(bytes) {
  const fs = readUnityFs(bytes);
  const main = fs.files.find((f) => !/\.res(S|ource)$/.test(f.path));
  const sf = readSerializedFile(main, main.path);
  const resource = (path, offset, size) => {
    const base = path.slice(path.lastIndexOf('/') + 1);
    const f = fs.files.find((x) => x.path === base || x.path === path);
    if (!f) throw new Error(`the bundle has no stream ${path}`);
    return f.read(offset, size);
  };
  return { sf, resource };
}

/** The tile phase that explains the most opaque pixels - sampled one pixel in sixteen, then counted whole. */
function tilePhase(pic, src) {
  let best = null;
  for (let py = 0; py < src.height; py++) {
    for (let px = 0; px < src.width; px++) {
      let same = 0;
      for (let y = 0; y < pic.height; y += 4) {
        const sy = (y + py) % src.height;
        for (let x = 0; x < pic.width; x += 4) {
          const i = (y * pic.width + x) * 4;
          if (pic.data[i + 3] !== 255) continue;
          const s = (sy * src.width + (x + px) % src.width) * 4;
          if (pic.data[i] === src.data[s] && pic.data[i + 1] === src.data[s + 1] && pic.data[i + 2] === src.data[s + 2]) same++;
        }
      }
      if (!best || same > best.same) best = { tile: [px, py], same };
    }
  }
  return best.tile;
}

/** How near record 3 is to TRAV0I00.IMG's 320x160 interior (row 12 down) sampled at the texel centres: mean |RGB| per pixel. */
function travelMapDistance(pic, arena2) {
  const img = new ImgFile();
  img.load(new Uint8Array(readFileSync(join(arena2, 'TRAV0I00.IMG'))), 'TRAV0I00.IMG');
  const pal = new DFPalette();
  pal.load(new Uint8Array(readFileSync(join(arena2, img.paletteName))));
  img.load(new Uint8Array(readFileSync(join(arena2, 'TRAV0I00.IMG'))), 'TRAV0I00.IMG', pal);
  const bm = img.getDFBitmap(0, 0);
  let err = 0, n = 0;
  for (let y = 0; y < pic.height; y++) {
    for (let x = 0; x < pic.width; x++) {
      const sx = Math.min(319, Math.round((x + 0.5) * 320 / pic.width - 0.5));
      const sy = Math.min(159, Math.round((y + 0.5) * 160 / pic.height - 0.5));
      const c = pal.get(bm.data[(sy + 12) * bm.width + sx]);
      const i = (y * pic.width + x) * 4;
      err += Math.abs(pic.data[i] - c.r) + Math.abs(pic.data[i + 1] - c.g) + Math.abs(pic.data[i + 2] - c.b);
      n++;
    }
  }
  return err / n;
}

const byFrame = (a, b) => a.frame - b.frame;

/** The rows `pic` is `base` moved down by (pic's row y is base's row (y + n) mod height), or null - clear pixels alike whatever their colour. */
function verticalScroll(pic, base) {
  const { width: w, height: h } = pic;
  if (base.width !== w || base.height !== h) return null;
  const same = (i, j) => (pic.data[i + 3] === 0 && base.data[j + 3] === 0)
    || (pic.data[i] === base.data[j] && pic.data[i + 1] === base.data[j + 1] && pic.data[i + 2] === base.data[j + 2] && pic.data[i + 3] === base.data[j + 3]);
  for (let n = 0; n < h; n++) {
    let ok = true;
    for (let y = 0; y < h && ok; y++) {
      const by = (y + n) % h;
      for (let x = 0; x < w; x++) if (!same((y * w + x) * 4, (by * w + x) * 4)) { ok = false; break; }
    }
    if (ok) return n;
  }
  return null;
}

/**
 * Every file the tool writes, as { path: bytes | string }, and a report.
 * @param {Uint8Array} bundleBytes the shipped `come sail away.dfmod`
 * @param {string} arena2 the player's ARENA2 folder
 */
export function comeSailAwayAssets(bundleBytes, arena2) {
  const { sf, resource } = openBundle(bundleBytes);
  const palette = new DFPalette();
  palette.load(new Uint8Array(readFileSync(join(arena2, 'ART_PAL.COL'))));
  const records = [...classicRecords(arena2, palette)];
  const out = {};
  const report = [];
  const meta = [];

  const textures = [];
  for (const o of sf.objects) {
    if (o.classId !== CLASS_ID.Texture2D) continue;
    const t = o.read();
    const m = /^(\d+)_(\d+)-(\d+)$/.exec(t.m_Name);
    if (!m || Number(m[1]) !== CSA_ARCHIVE) { report.push(`${t.m_Name}: Unity's own, not carried`); continue; }
    textures.push({ record: Number(m[2]), frame: Number(m[3]), name: t.m_Name, tex: t, pic: decodeTexture2D(t, resource) });
  }
  const settings = (t) => ({ filterMode: t.m_TextureSettings.m_FilterMode, wrapU: t.m_TextureSettings.m_WrapU, wrapV: t.m_TextureSettings.m_WrapV, mipCount: t.m_MipCount });

  // records 0 and 1: the author's own, or refused
  for (const e of textures.filter((x) => x.record === 0 || x.record === 1).sort((a, b) => a.record - b.record || byFrame(a, b))) {
    const crop = cropToVisible(e.pic);
    for (const pic of [e.pic, crop]) {
      const src = findClassicSource(pic, records);
      if (src) throw new Error(`${e.name}: TEXTURE.${src.archive} record ${src.record} covers it - not the author's own picture`);
    }
    const block = bestClassicBlock(e.pic, records);
    if (isDerivedBlock(block)) throw new Error(`${e.name}: TEXTURE.${block.archive} record ${block.record} matches ${(block.share * 100).toFixed(1)}% of a block`);
    out[`Textures/${e.name}.png`] = encodeIndexedPng(e.pic);
    meta.push({ name: e.name, kind: 'own', width: e.pic.width, height: e.pic.height, ...settings(e.tex) });
    report.push(`${e.name}: the author's (${e.pic.width}x${e.pic.height}; best block ${block ? `${(block.share * 100).toFixed(1)}% TEXTURE.${block.archive} r${block.record}` : 'none'})`);
  }

  // record 2: the waves, as paint over the player's snow
  const [sa, sr, sfr] = WAVE_SOURCE;
  const tf = new TextureFile();
  if (!tf.load(new Uint8Array(readFileSync(join(arena2, `TEXTURE.${String(sa).padStart(3, '0')}`))), `TEXTURE.${sa}`, palette)) throw new Error(`TEXTURE.${sa} did not load`);
  const snow = classicRecordRgba(tf.getDFBitmap(sr, sfr), palette);
  const waves = textures.filter((x) => x.record === 2).sort(byFrame);
  // the frames are pictures scrolled: each is a base, or a base moved down whole rows
  const bases = [];
  const frames = [];
  for (const e of waves) {
    let hit = null;
    for (let b = 0; b < bases.length && !hit; b++) {
      const scroll = verticalScroll(e.pic, bases[b].pic);
      if (scroll != null) hit = { base: b, scroll };
    }
    if (!hit) { bases.push({ name: `${e.name.replace(/-\d+$/, '')}-base${bases.length}`, pic: e.pic }); hit = { base: bases.length - 1, scroll: 0 }; }
    frames.push({ e, ...hit });
  }
  for (const base of bases) {
    base.tile = tilePhase(base.pic, snow);
    const d = deriveTiledPaint(base.pic, snow, base.tile, WAVE_KEY);
    base.paint = d.paint;
    // the author's part alone, the snow taken out, must be no record's either
    const own = { width: d.paint.width, height: d.paint.height, data: new Uint8Array(d.paint.data) };
    for (let i = 0; i < own.data.length; i += 4) if (own.data[i] === 0xff && own.data[i + 1] === 0 && own.data[i + 2] === 0xff) own.data.fill(0, i, i + 4);
    const block = bestClassicBlock(own, records);
    if (isDerivedBlock(block)) throw new Error(`${base.name}: the paint still matches TEXTURE.${block.archive} record ${block.record} over ${(block.share * 100).toFixed(1)}% of a block`);
    const vis = d.fromRecord + d.own;
    report.push(`${base.name}: TEXTURE.${sa} record ${sr} tiled at ${base.tile} under ${d.fromRecord} of ${vis} opaque pixels (${(100 * d.fromRecord / vis).toFixed(1)}%), the author's ${d.own}; the paint's best block ${block ? `${(block.share * 100).toFixed(1)}% TEXTURE.${block.archive} r${block.record}` : 'none'}`);
  }
  const derived = {};
  for (const { e, base, scroll } of frames) {
    const b = bases[base];
    const spec = { from: sfr ? [sa, sr, sfr] : [sa, sr], size: [e.pic.width, e.pic.height], paint: `${b.name}.paint.png`, scroll, tile: [b.tile[0], (b.tile[1] + scroll) % snow.height], key: WAVE_KEY };
    const back = composeTiledPicture(spec, snow, b.paint);
    for (let i = 0; i < e.pic.width * e.pic.height; i++) {
      if (e.pic.data[i * 4 + 3] === 0 && back.data[i * 4 + 3] === 0) continue;   // clear either way: the shader's cut-out never draws it
      for (let k = 0; k < 4; k++) if (back.data[i * 4 + k] !== e.pic.data[i * 4 + k]) throw new Error(`${e.name}: the rebuild differs at pixel ${i}`);
    }
    derived[e.name] = spec;
    report.push(`${e.name}: ${b.name} scrolled ${scroll} rows - rebuilt exact`);
    meta.push({ name: e.name, kind: 'derived', width: e.pic.width, height: e.pic.height, ...settings(e.tex) });
  }
  // one palette for the paints, so they index alike
  const shared = [...new Set(bases.flatMap((b) => pictureColours(b.paint)))].sort((x, y) => x - y);
  for (const b of bases) out[`Textures/${b.name}.paint.png`] = encodeIndexedPng(b.paint, shared);
  out['Textures/derived.json'] = `{\n${Object.entries(derived).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`;

  // record 3: Daggerfall's travel map, measured and never written
  for (const e of textures.filter((x) => x.record === 3)) {
    report.push(`${e.name}: TRAV0I00.IMG's interior scaled (mean |RGB| ${travelMapDistance(e.pic, arena2).toFixed(1)} of 765) - Daggerfall's own, not carried`);
  }
  const unknown = textures.filter((x) => x.record > 3);
  if (unknown.length) throw new Error(`records the tool has not measured: ${unknown.map((x) => x.name).join(', ')}`);
  out['Textures/textures.json'] = `[\n${meta.map((m) => `  ${JSON.stringify(m)}`).join(',\n')}\n]\n`;
  // the listing test/tooling/doctrine.test.js reads for what may stand under Textures/ - the tool's, not a hand's
  const pictures = Object.keys(out).filter((p) => /^Textures\//.test(p)).map((p) => p.slice('Textures/'.length)).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
  out['come-sail-away.files.json'] = `${JSON.stringify({
    ModTitle: 'Come Sail Away', ModVersion: bundleVersion(sf), ModAuthor: 'RedRoryOTheGlen',
    Source: 'https://www.nexusmods.com/daggerfallunity/mods/1131',
    Bundle: 'Mods/come sail away.dfmod', BundleSha256: createHash('sha256').update(bundleBytes).digest('hex'),
    Note: 'Every file tools/comeSailAwayExtract.mjs writes under Textures/ - the pictures it carries out of the shipped bundle, by their vendored names, and the two indexes beside them: the author\'s own (archive 112395, records 0 and 1) and the waves\' two paints (record 2 - the author\'s pixels, the Daggerfall snow under the crests replaced by the key colour, rebuilt from the player\'s own TEXTURE.303). Generated by the tool, not written by hand - the authority test/tooling/doctrine.test.js reads for what may stand under vendor/come-sail-away/Textures/. The bundle\'s own manifest (come-sail-away.dfmod.json) names pictures the port does not carry: record 3 (Daggerfall\'s travel map), the 32 wave frames as the bundle holds them, and Unity\'s own.',
    Files: pictures,
  }, null, 2)}\n`;

  // the five played clips
  const setups = new Map();
  for (const f of readdirSync(join(ROOT, 'vendor/vorbis-fsb-setups')).filter((n) => /^setup_[0-9a-f]{8}\.bin$/.test(n))) {
    const b = new Uint8Array(readFileSync(join(ROOT, 'vendor/vorbis-fsb-setups', f)));
    const crc = zlib.crc32(b) >>> 0;
    if (f !== `setup_${crc.toString(16).padStart(8, '0')}.bin`) throw new Error(`${f} is not the header its name says (CRC32 ${crc.toString(16)})`);
    setups.set(crc, b);
  }
  const clips = [];
  for (const o of sf.objects) {
    if (o.classId !== CLASS_AUDIO_CLIP) continue;
    const c = o.read();
    if (!PLAYED_CLIPS.includes(c.m_Name)) { report.push(`${c.m_Name}: never played by the assembly, not carried`); continue; }
    const fsb = resource(c.m_Resource.m_Source, Number(c.m_Resource.m_Offset), Number(c.m_Resource.m_Size));
    const r = fsb5ToOgg(fsb, (crc) => setups.get(crc) ?? null);
    out[`Sounds/${c.m_Name}.ogg`] = r.ogg;
    clips.push({ name: c.m_Name, channels: r.channels, frequency: r.rate, samples: r.numSamples, length: Math.fround(c.m_Length), loadType: c.m_LoadType, setup: r.crc.toString(16).padStart(8, '0') });
    report.push(`${c.m_Name}: ${r.channels} ch ${r.rate} Hz, ${r.numSamples} samples, ${r.packets} packets, setup ${r.crc.toString(16)}`);
  }
  const missing = PLAYED_CLIPS.filter((n) => !clips.some((c) => c.name === n));
  if (missing.length) throw new Error(`the bundle lacks ${missing.join(', ')}`);
  clips.sort((a, b) => PLAYED_CLIPS.indexOf(a.name) - PLAYED_CLIPS.indexOf(b.name));
  out['Sounds/sounds.json'] = `[\n${clips.map((c) => `  ${JSON.stringify(c)}`).join(',\n')}\n]\n`;
  return { out, report };
}

/** A JSON value with its numbers as they are and nothing Unity-typed left in it. */
const plain = (v) => JSON.parse(JSON.stringify(v, (k, x) => (typeof x === 'bigint' ? String(x) : x instanceof Uint8Array ? Buffer.from(x).toString('base64') : x)));

/** M2-7: the ModVersion the bundle's own manifest (the `ComeSailAway.dfmod` TextAsset) carries - 2.1.3 since the refresh. */
export function bundleVersion(sf) {
  for (const o of sf.objects) {
    if (o.classId !== CLASS_ID.TextAsset) continue;
    const t = o.read();
    if (!/\.dfmod$/i.test(t.m_Name)) continue;
    const m = /"ModVersion"\s*:\s*"([^"]+)"/.exec(Buffer.from(t.m_Script).toString('utf8'));
    if (m) return m[1];
  }
  throw new Error('the bundle carries no manifest TextAsset with a ModVersion');
}

/** Prefab trees with their components shared by content (the 250 particle systems of the oar stations are a few dozen). */
function shareComponents(trees) {
  const components = [];
  const seen = new Map();
  const share = (n) => ({
    ...n,
    components: n.components.map((c) => {
      const k = JSON.stringify(c);
      if (!seen.has(k)) { seen.set(k, components.length); components.push(c); }
      return seen.get(k);
    }),
    children: n.children.map(share),
  });
  const prefabs = Object.fromEntries(Object.entries(trees).map(([id, t]) => [id, share(t)]));
  return { prefabs, components, distinct: seen.size };
}

/** The meshes `entries` ([key, typed object]) into one little-endian binary and its index (position, normal, uv0, the one-bone skin index). */
function packMeshes(entries, scene) {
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
  const meshes = {};
  let verts = 0, tris = 0;
  for (const [k, t] of [...entries].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const d = decodeMesh(t.v, (path, offset, sz) => scene.resource(path, offset, sz));
    const attrs = {};
    for (const ch of MESH_WRITTEN) {
      const c = d.channels[ch];
      if (!c) continue;
      if (ch === 'blendIndices') {
        const b = new Uint16Array(d.vertexCount);
        for (let v = 0; v < d.vertexCount; v++) { const x = c.data[v * c.dim]; if (x > 0xffff) throw new Error(`${k}: bone index ${x}`); b[v] = x; }
        attrs[ch] = { offset: put(b), type: 'u16', dim: 1 };
      } else {
        attrs[ch] = { offset: put(Float32Array.from(c.data)), type: 'f32', dim: c.dim };
      }
    }
    const idx = d.indices;
    meshes[k] = {
      vertexCount: d.vertexCount, attributes: attrs,
      indices: { offset: put(idx), type: idx instanceof Uint32Array ? 'u32' : 'u16', count: idx.length },
      submeshes: d.submeshes.map(({ start, count, baseVertex }) => ({ start, count, baseVertex })),
      aabb: d.aabb,
      ...(d.bindPoses.length ? { bindPoses: d.bindPoses, boneNameHashes: d.boneNameHashes, rootBoneNameHash: d.rootBoneNameHash } : {}),
      notWritten: Object.keys(d.channels).filter((ch) => !MESH_WRITTEN.includes(ch)),
    };
    verts += d.vertexCount;
    tris += idx.length / 3;
  }
  const bin = new Uint8Array(size);
  let o = 0;
  for (const p of parts) { bin.set(p, o); o += p.length; }
  return { meshes, bin, verts, tris };
}

/** Every controller the walked prefabs' Animators name, the base of every override, and every clip either plays. */
function collectAnimation(refs) {
  const clipKey = (pptr) => refs.ref(pptr)?.clip ?? null;
  const controllers = {};
  const overrides = {};
  for (let changed = true; changed;) {
    changed = false;
    for (const [k, t] of refs.used('controller')) {
      if (controllers[k] || overrides[k]) continue;
      changed = true;
      if (t.classId === UCLASS.AnimatorController) controllers[k] = decodeController(t.v, (i) => clipKey(t.v.m_AnimationClips[i]));
      else overrides[k] = { base: refs.ref(t.v.m_Controller)?.controller ?? null, clips: t.v.m_Clips.map((c) => [clipKey(c.m_OriginalClip), clipKey(c.m_OverrideClip)]) };
    }
  }
  const clips = {};
  for (const [k, t] of refs.used('clip')) clips[k] = decodeClip(t.v);
  return { controllers, overrides, clips };
}

/** The materials `entries` name, as the main set carries them. */
function materialsOf(entries, scene, refs) {
  const materials = {};
  for (const [k, t] of entries) {
    const m = t.v;
    const shader = scene.get(m.m_Shader)?.v?.m_ParsedForm?.m_Name ?? null;
    const sp = m.m_SavedProperties;
    const textures = {};
    for (const e of sp.m_TexEnvs) {
      const tex = refs.ref(e.second.m_Texture)?.texture ?? null;
      if (tex) textures[e.first] = { texture: tex, scale: [e.second.m_Scale.x, e.second.m_Scale.y], offset: [e.second.m_Offset.x, e.second.m_Offset.y] };
    }
    materials[k] = {
      shader, keywords: m.m_ShaderKeywords, renderQueue: m.m_CustomRenderQueue, textures,
      floats: Object.fromEntries(sp.m_Floats.map((e) => [e.first, e.second])),
      colors: Object.fromEntries(sp.m_Colors.map((e) => [e.first, [e.second.r, e.second.g, e.second.b, e.second.a]])),
    };
  }
  return materials;
}

/**
 * The boats as data: the prefabs' trees (their components shared where two
 * are the same), the meshes they draw and collide with (Models/meshes.bin
 * and its index), the materials, and the animation - controllers,
 * overrides and the clips they play.
 */
export function comeSailAwayModels(bundleBytes) {
  const scene = openScene(bundleBytes);
  const refs = assetRefs(scene);
  const cont = bundleContainer(scene);
  const report = [];
  const trees = {};
  for (const id of PREFABS) {
    const ptr = cont.get(`assets/game/mods/comesailaway/prefabs/${id}.prefab`);
    if (!ptr) throw new Error(`the bundle has no prefab ${id}`);
    trees[id] = prefabTree(scene, ptr, refs);
  }
  // components shared by content, so the 250 particle systems of the oar stations are a few dozen
  const { prefabs, components, distinct } = shareComponents(trees);
  // CSA-F: the materials the C# loads by name, carried with the ones the prefabs name
  for (const name of NAMED_MATERIALS) {
    const ptr = cont.get(`assets/game/mods/comesailaway/material/${name.toLowerCase()}.mat`);
    if (!ptr) throw new Error(`the bundle has no material ${name}`);
    refs.ref(ptr);
  }
  const nodeCount = (n) => 1 + n.children.reduce((a, c) => a + nodeCount(c), 0);
  report.push(`prefabs: ${Object.values(trees).reduce((a, t) => a + nodeCount(t), 0)} nodes, ${distinct} distinct components`);

  // the animation: every controller an Animator names, the base of every override, and every clip either plays
  const { controllers, overrides, clips } = collectAnimation(refs);
  // every binding resolves under every Animator that plays it
  const clipsOf = (ctlKey) => {
    const o = overrides[ctlKey];
    if (!o) return controllers[ctlKey].clips;
    const map = new Map(o.clips);
    return controllers[o.base].clips.map((c) => map.get(c) ?? c);
  };
  let checked = 0;
  const unresolved = new Set();
  const visit = (n, id) => {
    for (const ci of n.components) {
      const c = components[ci];
      if (c.type !== 'Animator' || !c.m_Controller?.controller) continue;
      const hashes = new Set();
      const add = (m, prefix) => { hashes.add(pathHash(prefix)); for (const ch of m.children) add(ch, prefix ? `${prefix}/${ch.name}` : ch.name); };
      add({ children: n.children }, '');
      for (const clip of clipsOf(c.m_Controller.controller)) {
        for (const cv of clips[clip].curves) { checked++; if (!hashes.has(cv.path)) unresolved.add(`${id}/${n.name}: ${clip} ${cv.path}`); }
      }
    }
    n.children.forEach((ch) => visit(ch, id));
  };
  for (const [id, t] of Object.entries(prefabs)) visit(t, id);
  report.push(`animation: ${Object.keys(controllers).length} controllers, ${Object.keys(overrides).length} overrides, ${Object.keys(clips).length} clips; ${checked} bindings checked, ${unresolved.size} unresolved`);
  if (unresolved.size) report.push(...[...unresolved].slice(0, 20).map((u) => `  unresolved: ${u}`));

  // the materials, and the pictures they name
  const materials = materialsOf(refs.used('material'), scene, refs);
  report.push(`materials: ${Object.keys(materials).length} (${[...new Set(Object.values(materials).map((m) => m.shader))].join(', ')}); pictures they name: ${[...refs.used('texture').keys()].join(', ') || 'none'}`);

  // the meshes, into one little-endian binary
  const { meshes, bin, verts, tris } = packMeshes(refs.used('mesh'), scene);
  report.push(`meshes: ${Object.keys(meshes).length}, ${verts} vertices, ${tris} triangles, ${bin.length} bytes`);

  const json = (v) => `${JSON.stringify(plain(v))}\n`;
  return {
    out: {
      'Models/prefabs.json': json({ prefabs, components }),
      'Models/animation.json': json({ controllers, overrides, clips }),
      'Models/materials.json': json(materials),
      'Models/meshes.json': json(meshes),
      'Models/meshes.bin': bin,
    },
    report,
    unresolved: [...unresolved],
  };
}

/**
 * M2-7 (DIRECTIVE 42, Come Sail Away 2.1.3): WHAT THE BUNDLE HOLDS BEYOND
 * THE LAW'S OWN SET, carried as data under `Models/extras/` and
 * `Sounds/unplayed/` so nothing of the author's stays behind in the .dfmod:
 * - the 36 prefabs the assembly never asks DFU for (the loose `boat*`
 *   variants, the crew, the lanterns, the furniture, the effects, the Small
 *   Ballista) as the same trees the main set uses, their components shared;
 * - every mesh the main set does not carry - the ones only those prefabs
 *   draw and the ones no prefab names at all (keyed `name#pathId`);
 * - the materials only they wear;
 * - the clips no Animator of the main set plays (two: the same muscle-clip
 *   shape as `animation.json`'s);
 * - the three clips the assembly never plays: All_Together remuxed to Ogg
 *   as the played five are; oars_cut_1 and oars_cut_2 (stereo, setup
 *   0x6d39bf3e, no header vendored) as the bundle's own FSB5 banks byte for
 *   byte, so a later remux loses nothing - `Sounds/unplayed/sounds.json`
 *   says which is which.
 * The main outputs are untouched by this: a consumer of `Models/*.json`
 * reads exactly what it read before.
 */
export function comeSailAwayExtras(bundleBytes) {
  const scene = openScene(bundleBytes);
  const cont = bundleContainer(scene);
  const report = [];
  // the main set's keys first, through the same reader, so the extras are what it did not carry
  const mainRefs = assetRefs(scene);
  for (const id of PREFABS) prefabTree(scene, cont.get(`assets/game/mods/comesailaway/prefabs/${id}.prefab`), mainRefs);
  collectAnimation(mainRefs);
  const mainKeys = (kind) => new Set(mainRefs.used(kind).keys());
  const refs = assetRefs(scene);
  const trees = {};
  for (const [path, ptr] of [...cont].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    if (!path.endsWith('.prefab')) continue;
    const name = path.replace(/^.*\/prefabs\//, '').replace(/\.prefab$/, '');
    if (PREFABS.some((id) => name === String(id))) continue;
    trees[name] = prefabTree(scene, ptr, refs);
  }
  const { prefabs, components, distinct } = shareComponents(trees);
  const nodeCount = (n) => 1 + n.children.reduce((a, c) => a + nodeCount(c), 0);
  report.push(`extras prefabs: ${Object.keys(trees).length} (${Object.values(trees).reduce((a, t) => a + nodeCount(t), 0)} nodes, ${distinct} distinct components)`);
  // the clips: every AnimationClip the container lists that the main animation does not carry, keyed as assetRefs keys them
  const mainClips = mainKeys('clip');
  for (const [path, ptr] of cont) if (path.endsWith('.anim')) refs.ref(ptr);
  const clips = {};
  for (const [k, t] of refs.used('clip')) if (!mainClips.has(k)) clips[k] = decodeClip(t.v);
  report.push(`extras clips: ${Object.keys(clips).length} the main set does not carry (${mainClips.size} it does)`);
  // the meshes: the extras' own, and every Mesh object no prefab names (keyed name#pathId so a shared name cannot collide)
  const mainMeshes = mainKeys('mesh');
  const entries = new Map();
  for (const [k, t] of refs.used('mesh')) if (!mainMeshes.has(k)) entries.set(k, t);
  const named = new Set([...mainRefs.used('mesh').values(), ...refs.used('mesh').values()].map((t) => t.pathId));
  let orphans = 0;
  for (const t of scene.ofClass(UCLASS.Mesh)) if (!named.has(t.pathId)) { entries.set(`${t.v.m_Name}#${t.pathId}`, t); orphans++; }
  const { meshes, bin, verts, tris } = packMeshes(entries, scene);
  report.push(`extras meshes: ${Object.keys(meshes).length} (${orphans} named by no prefab), ${verts} vertices, ${tris} triangles, ${bin.length} bytes`);
  const mainMaterials = mainKeys('material');
  const materials = materialsOf([...refs.used('material')].filter(([k]) => !mainMaterials.has(k)), scene, refs);
  report.push(`extras materials: ${Object.keys(materials).length}`);
  const json = (v) => `${JSON.stringify(plain(v))}\n`;
  return {
    out: {
      'Models/extras/prefabs.json': json({ prefabs, components }),
      'Models/extras/animation.json': json({ clips }),
      'Models/extras/materials.json': json(materials),
      'Models/extras/meshes.json': json(meshes),
      'Models/extras/meshes.bin': bin,
    },
    report,
  };
}

/** M2-7: the three clips the assembly never plays - Ogg where a setup header is vendored, else the bundle's FSB5 bank as it is. */
export function comeSailAwayUnplayedSounds(bundleBytes) {
  const { sf, resource } = openBundle(bundleBytes);
  const setups = new Map();
  for (const f of readdirSync(join(ROOT, 'vendor/vorbis-fsb-setups')).filter((n) => /^setup_[0-9a-f]{8}\.bin$/.test(n))) {
    const b = new Uint8Array(readFileSync(join(ROOT, 'vendor/vorbis-fsb-setups', f)));
    setups.set(zlib.crc32(b) >>> 0, b);
  }
  const out = {};
  const report = [];
  const rows = [];
  for (const o of sf.objects) {
    if (o.classId !== CLASS_AUDIO_CLIP) continue;
    const c = o.read();
    if (PLAYED_CLIPS.includes(c.m_Name)) continue;
    const fsb = resource(c.m_Resource.m_Source, Number(c.m_Resource.m_Offset), Number(c.m_Resource.m_Size));
    const bank = readFsb5(fsb);
    const s = bank.samples[0];
    const crc = s.vorbisCrc >>> 0;
    const row = { name: c.m_Name, channels: s.channels, frequency: s.rate, samples: s.numSamples, length: Math.fround(c.m_Length), loadType: c.m_LoadType, setup: crc.toString(16).padStart(8, '0'), played: false };
    if (setups.has(crc)) {
      const r = fsb5ToOgg(fsb, (k) => setups.get(k) ?? null);
      out[`Sounds/unplayed/${c.m_Name}.ogg`] = r.ogg;
      rows.push({ ...row, file: `${c.m_Name}.ogg` });
      report.push(`${c.m_Name}: never played; ${r.channels} ch ${r.rate} Hz, ${r.numSamples} samples, setup ${row.setup} - remuxed`);
    } else {
      out[`Sounds/unplayed/${c.m_Name}.fsb`] = fsb;
      rows.push({ ...row, file: `${c.m_Name}.fsb`, note: 'FSB5 bank as the bundle holds it - no setup header vendored for its Vorbis stream' });
      report.push(`${c.m_Name}: never played; ${s.channels} ch ${s.rate} Hz, ${s.numSamples} samples, setup ${row.setup} NOT VENDORED - the bank carried whole`);
    }
  }
  rows.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  out['Sounds/unplayed/sounds.json'] = `[\n${rows.map((c) => `  ${JSON.stringify(c)}`).join(',\n')}\n]\n`;
  return { out, report };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--arena2');
  const arena2 = at >= 0 ? args.splice(at, 2)[1] : process.env.ARENA2_PATH;
  const [bundlePath, outDir = join(ROOT, 'vendor/come-sail-away')] = args;
  if (!bundlePath || !arena2) {
    console.error('usage: node tools/comeSailAwayExtract.mjs "<come sail away.dfmod>" [outDir] --arena2 <ARENA2>');
    process.exit(2);
  }
  const bytes = new Uint8Array(readFileSync(bundlePath));
  const { out, report } = comeSailAwayAssets(bytes, arena2);
  const models = comeSailAwayModels(bytes);
  Object.assign(out, models.out);
  const extras = comeSailAwayExtras(bytes);
  Object.assign(out, extras.out);
  const unplayed = comeSailAwayUnplayedSounds(bytes);
  Object.assign(out, unplayed.out);
  for (const line of [...report, ...models.report, ...extras.report, ...unplayed.report]) console.log(`  ${line}`);
  for (const [path, body] of Object.entries(out)) {
    const full = join(outDir, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, body);
  }
  console.log(`wrote ${Object.keys(out).length} files to ${outDir}`);
}
