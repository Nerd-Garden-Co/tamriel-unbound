// The rig assembly's text, moved verbatim out of src/combat/fpArm.js (its lines 112-230, 916-1258); fpArm.js re-exports
// what it exported, so every importer reads the same names. Imports and the closing export list are the move's own.
import { buildSkeleton, injectSkeletonNodes } from '../../formats/morrowind/mwSkin.js';
import { parseNif } from '../../formats/morrowind/mwNifFile.js';
import { flattenNif } from '../../formats/morrowind/mwNifMesh.js';
import { GMST_SNEAK_DELTA, clipReport } from '../../formats/morrowind/mwFirstPerson.js';
import { hairFeatures } from '../../formats/morrowind/mwFaceMatch.js';
import { correctTexturePath, decodeTextureImage, warningImage } from '../../formats/morrowind/mwTexture.js';
import { decodeTextureOffThread } from '../../formats/morrowind/mwTextureClient.js';
import { parseNifOnce } from './assemblyLens.js';
import { FP_IDLE_BASE } from './assemblyWords.js';

// MW-LOAD (Nerd-Garden-Co: "improve the load time when Morrowind assets
// are enabled"): THE ARCHIVE IS OPENED, NOT READ, AND THIS FILE IS ITS
// ONE READER.
//
// Every boot used to pull each stored .bsa out of IndexedDB as one whole
// ArrayBuffer - 150-300 MB apiece, three of them on a retail set, one to
// three seconds each measured - and hold them for the session, so that
// this file could read a few dozen entries out of them. dataSource now
// OPENS each archive off its stored Blob (MwBsaFile.open): the directory
// arrives by range, and an ENTRY's bytes arrive by range when somebody
// loads them.
//
// What that costs this file is one law. `get` is still synchronous and
// still answers what is in hand - the contract every reader here already
// speaks - but on a lazily opened archive it THROWS ("not loaded - await
// load(path) first") for an entry nobody asked for. So every synchronous
// read below is now preceded, IN THE SAME FUNCTION, by the load that
// brings its bytes in, and the two helpers here are the whole mechanism.
// There is no second copy of the `find` law in any preload: the archive
// a path is loaded from is the archive it is read from, by construction.
//
// The resident archives - every test fixture's {has, get} duck, the
// loose-file archive, a whole-buffer MwBsaFile - answer `loaded` true for
// everything they carry and `load` out of memory, so one body of code
// drives both and no fixture had to move.

/** bring in every path the archives carry, through the SAME
 *  `find` law the synchronous read uses - the first archive whose `has`
 *  answers owns the path. Deduped and CONCURRENT: one lazy entry is a
 *  ranged read of about a millisecond, and forty of them in a row is
 *  forty round trips, which is the load time this whole change is about.
 *  Never throws - a path that will not load is reported by the read that
 *  follows, in that read's own words. An archive with no `load` door is
 *  already resident, which is the old two-door duck. */
async function loadFromArchives(archives, paths) {
  const seen = new Set();
  const jobs = [];
  for (const path of paths ?? []) {
    if (!path || seen.has(path)) continue;
    seen.add(path);
    const arc = (archives ?? []).find((a) => a.has(path));
    if (!arc || typeof arc.load !== 'function') continue;
    if (typeof arc.loaded === 'function' && arc.loaded(path)) continue;
    jobs.push(Promise.resolve(arc.load(path)).catch(() => null));
  }
  if (jobs.length) await Promise.all(jobs);
}

/** `find`, asserting the bytes are in hand. A path no archive
 *  carries answers null exactly as `find` does, and every caller already
 *  reports that as "not in your archives". A path an archive DOES carry
 *  and has not loaded is a missed preload - a defect in this file - and
 *  it is named here, with the path, rather than left to surface as a
 *  bare throw from inside MwBsaFile.get two frames down. */
function findLoaded(archives, path) {
  const arc = (archives ?? []).find((a) => a.has(path));
  if (arc && typeof arc.loaded === 'function' && !arc.loaded(path)) {
    throw new Error(`MW-LOAD: ${path} was read before it was loaded - the preload that covers this read missed it`);
  }
  return arc;
}

/** the texture bytes collectArmTextures reads synchronously.
 *  It walks rule 36's OWN ladder - correctTexturePath over the same
 *  `exists` probe, which is a DIRECTORY question and needs no bytes at
 *  all - and loads whatever the ladder lands on. A texture the archives
 *  do not carry loads nothing and stays the magenta warning image, which
 *  is collectArmTextures' own answer and not a new one. Skips what the
 *  decode memo already holds, so a rebuild loads nothing twice.
 *
 *  MW-TEXTHREAD: and it DECODES them, off this thread and several at
 *  once (formats/morrowind/mwTextureClient.js - the same decoder in a pool of
 *  workers), into the same generation memo collectArmTextures reads, so
 *  its synchronous decode finds every texture already answered. Only an
 *  image or the decoder's refusal is kept here (AUDIT MW-TEXTHREAD F4);
 *  a file the ladder cannot find is left for collectArmTextures to
 *  answer with the warning image and its reason, exactly as it always
 *  has. Without a generation there is no memo to fill, and
 *  collectArmTextures decodes as before. */
async function preloadArmTextures(pieces, archives, gen = null) {
  const paths = [];
  const want = [];   // [file, path] - the memo is keyed by the file the piece names
  const seen = new Set();
  const exists = (p) => archives.some((a) => a.has(p));
  for (const piece of pieces ?? []) {
    const file = piece.material && piece.material.textureFile;
    if (!file || seen.has(file)) continue;
    seen.add(file);
    if (gen !== null && TEXTURE_CACHE.has(`${gen}:${file}`)) continue;
    const path = correctTexturePath(file, exists);
    paths.push(path);
    want.push([file, path]);
  }
  await loadFromArchives(archives, paths);
  if (gen === null) return;
  await Promise.all(want.map(async ([file, path]) => {
    const key = `${gen}:${file}`;
    const arc = archives.find((a) => a.has(path));
    if (!arc || (typeof arc.loaded === 'function' && !arc.loaded(path))) return;   // collectArmTextures says why
    let image;
    try { image = await decodeTextureOffThread(path, arc.get(path)); } catch (err) {
      // AUDIT MW-TEXTHREAD F4: THE DECODER'S REFUSAL IS KEPT TOO. The
      // decoder is pure, so the same bytes refuse again on any thread;
      // left unkept, collectArmTextures decoded the whole file a second
      // time, on the frame's thread, to learn what the pool had already
      // said. Kept in collectArmTextures' own words. Anything else (no
      // decoderError) is not the file's answer and stays its to find.
      if (err?.decoderError && !TEXTURE_CACHE.has(key)) TEXTURE_CACHE.set(key, { ok: false, path, error: err.message, image: warningImage() });
      return;
    }
    if (!TEXTURE_CACHE.has(key)) TEXTURE_CACHE.set(key, { ok: true, path, image });
  }));
}

/** the stage clock. performance.now where there is one (every
 *  browser and Node 16+), Date.now() as the floor. */
const mwNow = () => (typeof performance !== 'undefined' && performance && typeof performance.now === 'function'
  ? performance.now() : Date.now());

/**
 * MWNPC3 (the MW-NPC arc's third slice): ONE COPY OF A
 * MESH'S BYTES, FOR EVERY BODY. Every build copied each part's bytes out of its archive (`.slice()`) and parsed the
 * copy - a fresh copy a build, so parseNifOnce's memo (keyed by the bytes) never met the same mesh twice, and every
 * body re-parsed every mesh it wore: the player's on each equip, each peer's, and a crowd of NPCs wearing the same
 * dozen body parts. A mesh's bytes are copied ONCE per archive now and handed to every build that asks, so the memo
 * answers the second body from the first's parse (a parsed NIF is read, never written - mwFirstPerson.js
 * assembleFirstPersonArm's note). Keyed by the archive object and the path (a whole-buffer archive answers a fresh
 * view each `get`; a lazy one its cached bytes - both key the same), the copy is kept per archive while it lives, the
 * oldest let go past NIF_COPY_CAP, and its parse with it (the memo is weak). A path the archive cannot answer is
 * `undefined`, as `find(path)?.get(path)?.slice()` was.
 */
/**
 * ONE GL TEXTURE A PICTURE, FOR EVERY BODY. The decoded image was already shared (TEXTURE_CACHE, by data
 * generation and file) - but every mesh uploaded its own GL copy of every texture it
 * wore, one a range a body: a crowd in one outfit held the same skin, shirt and hair a body at a time on the GPU. A
 * texture is ACQUIRED now, per renderer, by the image it uploads (its mips array - the caches hand every body the same
 * one) and its wrap: the first range makes it, every later range holds it, and the mesh's release lets go of its
 * holds - the last hold deletes it. Answers the texture; `releaseCharacterTexture` answers whether it was deleted.
 */
const SHARED_TEXTURES = new WeakMap();   // renderer -> Map(mips -> Map(wrapKey -> { tex, holds }))
const TEXTURE_HOLDS = new WeakMap();     // texture -> { byWrap, key } - its slot, for the release
export function acquireCharacterTexture(renderer, mips, wrap) {
  let byMips = SHARED_TEXTURES.get(renderer);
  if (!byMips) SHARED_TEXTURES.set(renderer, (byMips = new Map()));
  let byWrap = byMips.get(mips);
  if (!byWrap) byMips.set(mips, (byWrap = new Map()));
  const key = `${wrap.wrapS}:${wrap.wrapT}`;
  let held = byWrap.get(key);
  if (!held) {
    held = { tex: renderer.createCharacterTexture(mips, wrap), holds: 0 };
    byWrap.set(key, held);
    if (held.tex && typeof held.tex === 'object') TEXTURE_HOLDS.set(held.tex, { byMips, mips, byWrap, key });
  }
  held.holds++;
  return held.tex;
}
export function releaseCharacterTexture(renderer, tex) {
  const slot = tex && typeof tex === 'object' ? TEXTURE_HOLDS.get(tex) : null;
  if (!slot) { renderer?.gl?.deleteTexture(tex); return true; }   // not one of ours: as before, deleted
  const held = slot.byWrap.get(slot.key);
  if (!held || held.tex !== tex) return false;
  if (--held.holds > 0) return false;
  slot.byWrap.delete(slot.key);
  if (!slot.byWrap.size) slot.byMips.delete(slot.mips);
  TEXTURE_HOLDS.delete(tex);
  renderer?.gl?.deleteTexture(tex);
  return true;
}

/** The masters in their load order. */
const ESM_MASTERS = Object.freeze(['morrowind.esm', 'tribunal.esm', 'bloodmoon.esm']);
/**
 * AUDIT MW-NPC D6: THE MASTERS IN LOAD ORDER - Morrowind.esm, Tribunal.esm, Bloodmoon.esm, then any other (a mod, after
 * the masters it names), each run of them as stored. The store answers its keys alphabetically (Bloodmoon, Morrowind,
 * Tribunal), and both record walks below let the last record of an id win "as the engine's load order does" - so an
 * expansion's record lost to Morrowind's own. dataSource.js ranks the .bsa files by the same three names, the other way
 * round: there the first archive that has a path answers it.
 * @param {string[]} names
 */
export function esmLoadOrder(names) {
  // AUDIT MW-NPC II G2: the masters by their WHOLE names - by prefix, "Morrowind Patch.esm" ranked as Morrowind's own
  // and, stored before it (' ' sorts before '.'), lost every record it patched to the master it patches
  const rank = (n) => { const i = ESM_MASTERS.indexOf(String(n).split(/[\\/]/).pop().toLowerCase()); return i < 0 ? ESM_MASTERS.length : i; };
  return names.map((n, i) => [n, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([n]) => n);
}

export const NIF_COPY_CAP = 384;
const NIF_COPIES = new WeakMap();   // archive -> Map(path -> bytes), insertion-ordered: the oldest first
export function nifBytes(arc, path) {
  if (!arc) return undefined;
  let m = NIF_COPIES.get(arc);
  if (!m) NIF_COPIES.set(arc, (m = new Map()));
  let b = m.get(path);
  if (b) { m.delete(path); m.set(path, b); return b; }
  const src = arc.get(path);
  if (!src) return src;
  b = src.slice();
  m.set(path, b);
  if (m.size > NIF_COPY_CAP) m.delete(m.keys().next().value);
  return b;
}

/** getArrowBone's FIRST branch: does the ACTOR's own skeleton carry the
 *  ammo type's attach bone? */
function skeletonHasBone(skeletonBytes, name) {
  try {
    const skel = buildSkeleton(parseNifOnce(skeletonBytes));
    return skel.byName.has(String(name).toLowerCase());
  } catch { return false; }
}
/** skeletonHasBone AFTER the bone addons - a dry injection over the
 *  same bytes, so the holster resolves against the skeleton the
 *  assembly will build. */
function boneProbe(skeletonBytes, boneSources) {
  let skel = null;
  try {
    skel = buildSkeleton(parseNifOnce(skeletonBytes));
    for (const src of boneSources ?? []) { try { injectSkeletonNodes(skel, parseNifOnce(src.bytes)); } catch { /* the assembly notes it */ } }
  } catch { skel = null; }
  return (name) => !!skel && skel.byName.has(String(name).toLowerCase());
}

/**
 * MW-D9's WEAPON RESOLUTION, one home (extracted at MW-D19 so a live
 * equip change resolves through the same door as the build).
 *
 * A Morrowind weapon is a RIGID part at a bone - rule 12's rigid half,
 * the same path armcuff has proved since MW-D6 - so it rides in as one
 * more part with an explicit `bones` override instead of the PART_BONES
 * table. Rule 17 is that override: the generic "Weapon Bone" is
 * replaced by the equipped type's own attach bone when the actor has
 * that node, which is how a bow reaches "Weapon Bone Left" (rule 8).
 *
 * AND THE BOW COMES OUT MIRRORED, which is faithful and surprising
 * enough to write down before someone "fixes" it. Rule 13's mirror is
 * a SUBSTRING TEST on the attach bone's name (SceneUtil::attach,
 * components/sceneutil/attach.cpp:166-181), and that function is the
 * generic attach path for every part - weapons included, not body parts
 * only. "Weapon Bone Left" contains "Left", so the bow is drawn with X
 * negated by exactly the same rule that mirrors the left hand. Nothing
 * here special-cases it.
 *
 * @returns {{mwType:number, parts:object[], weaponInfo:object|null,
 *   arrowInfo:object|null, notes:string[]}}
 */
/**
 * the identity a weapon swap compares. Everything that changes
 * WHICH mesh hangs on the bone is in it - the Morrowind type (two
 * Daggerfall templates mapping to one type are the same arm), the
 * material (pickWeaponRecord matches the record id on it), and whether
 * an arrow rides along. Two unknown items both fold to None and compare
 * equal, which is right: both draw nothing.
 */
/** the worn list as one comparable key - kind, template,
 *  material, in the readout's own order. */
/** see the walk memo in buildFpArm. Bounded by the handful of
 *  esm files a data set carries, times three record kinds. */
const ESM_WALK_CACHE = new Map();
// the .kf ANIMATION-SOURCE parse memo. clipReport parses a whole
// keyframe file and matches its tracks by NAME; for one skeleton path
// in one data generation the answer cannot change, and with the body
// following the equip table it was re-parsed on every swap, twice per
// rig. The cached result is read-only downstream - every build wraps
// it in its own source object and mints fresh clip states.
const CLIP_REPORT_CACHE = new Map();
async function cachedClipReport(gen, skeletonPath, name, bytesOf, skeleton) {
  if (gen === null || gen === undefined) return clipReport({ kfBytes: bytesOf(), skeleton, group: FP_IDLE_BASE });
  const key = `${gen}:${skeletonPath}:${name}`;
  let hit = CLIP_REPORT_CACHE.get(key);
  if (hit === undefined) {
    hit = await clipReport({ kfBytes: bytesOf(), skeleton, group: FP_IDLE_BASE });
    CLIP_REPORT_CACHE.set(key, hit);
  }
  return hit;
}
// decoded-texture memo, same generation key - a steel cuirass's
// texture does not change because a gauntlet did.
const TEXTURE_CACHE = new Map();
/** AUDIT 32 F2: the face match per identity per data generation. */
const FACE_MATCH_CACHE = new Map();

/** the races Map of a derived record set, made once per set -
 *  the set is JSON and carries the races as entries. */
const RACES_MAP = new WeakMap();
/** one kind off a derived record set (extractArmRecords'
 *  shape), in the shape the walk's own reader returns for it - the
 *  races as raceRecords' Map, the GMST as the walk's `{ v }`. A kind
 *  the set does not carry is a thrown name, never an empty answer. */
export function armRecordsOf(records, kind) {
  switch (kind) {
    case 'parts': return records.parts;
    case 'races': {
      let m = RACES_MAP.get(records);
      if (!m) { m = new Map(records.races); RACES_MAP.set(records, m); }
      return m;
    }
    case 'armors': return records.armors;
    case 'clothes': return records.clothes;
    case 'weapons': return records.weapons;
    case 'lights': return records.lights;   // MW-D51
    case 'magicEffects': return records.magicEffects ?? [];   // MW-SPELLFX1
    case 'statics': return records.statics ?? [];   // MW-SPELLFX1
    case 'creatures': return records.creatures ?? [];   // MWNPC9
    case 'gmst-sneak': return { v: Object.hasOwn(records.gmst, GMST_SNEAK_DELTA) ? records.gmst[GMST_SNEAK_DELTA] : null };
    default: throw new Error(`fpArm: no derived answer for walk kind "${kind}" (MW-LOAD)`);
  }
}

/** FNV-1a of a string, for a derived key that names a set. */
const fnv = (str) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
};

/** the mean colour of a CLOT record's worn texture (its first
 *  part reference's BODY mesh, male side) - what the dye-aware garment
 *  pick compares against Daggerfall's dye band. Memoised per data
 *  generation; null when nothing measures. */
const CLOT_COLOUR_CACHE = new Map();
/** AUDIT 34 F1: LAZY AND SYNCHRONOUS. The first sampler pre-measured
 *  EVERY CLOT record in the master the first time a garment was worn -
 *  hundreds of texture decodes for a shirt - and the icon door could
 *  not reach it at all, so an icon and the worn piece could disagree.
 *  Now one record is measured when the resolver asks for it (the
 *  resolver only asks about its own type's pool), memoised per data
 *  generation, and the same function serves the build and the icon. */
/** the mesh a CLOT record's colour is measured off - its first
 *  part reference's BODY mesh, male side, falling back to the record's
 *  own model. Split out so the preload and the measure derive the path
 *  from ONE line of code and cannot drift apart. */
function clothingMeshPath(rec, parts) {
  const ref = (rec.parts ?? []).find((r) => r.male || r.female);
  const body = ref ? (parts ?? []).find((b) => String(b.id || '').toLowerCase() === (ref.male || ref.female)) : null;
  const model = body ? body.model : rec.model;
  return `meshes/${model}`;
}

/** AUDIT MW-TEXTHREAD F2: the texture a CLOT record's colour is measured
 *  off - the mesh clothingMeshPath names, parsed, and the first texture
 *  it carries, through rule 36's ladder. ONE derivation for the measure
 *  on this thread and the one in the pool, so the two cannot measure
 *  different files. Null when no archive carries the mesh or it names
 *  no texture; the mesh must be loaded (findLoaded says so, by name),
 *  and a throw is the caller's to answer. */
function clothingTexturePath(rec, parts, archives) {
  const path = clothingMeshPath(rec, parts);
  const arc = findLoaded(archives, path);
  if (!arc) return null;
  const batches = flattenNif(parseNif(arc.get(path).slice()));
  const file = batches.map((b) => b.material && b.material.textureFile).find(Boolean);
  return file ? correctTexturePath(file, (p) => archives.some((a) => a.has(p))) : null;
}
/** a garment's colour, off its texture's level 0 - the
 *  alpha-weighted mean, in bytes; null when nothing measures. */
function garmentColourOf(m0) {
  const f = hairFeatures(m0.rgba, m0.width, m0.height, 0);   // alpha-weighted mean
  return f && f.colour ? f.colour.map((v) => Math.round(v * 255)) : null;
}

function clothingColourOf(rec, parts, archives, gen) {
  const key = `${gen}:${rec.id}`;
  if (CLOT_COLOUR_CACHE.has(key)) return CLOT_COLOUR_CACHE.get(key);
  let rgb = null;
  try {
    // both reads below are covered by preloadClothingColour,
    // which prepareClothingColours runs over the resolver's own pool
    // before this synchronous callback is ever handed to it - and which
    // measures them in the pool (AUDIT MW-TEXTHREAD F2), so a prepared
    // candidate is the memo's answer above and never decodes here.
    const tpath = clothingTexturePath(rec, parts, archives);
    const tarc = tpath && findLoaded(archives, tpath);
    if (tarc) {
      // level 0 alone - the measure reads no other, and the chain below it is a third again of the
      // decode (MW-LOAD's face-match finding, the same measure)
      rgb = garmentColourOf(decodeTextureImage(tpath, tarc.get(tpath).slice(), { levels: 1 }).mips[0]);
    }
  } catch (err) {
    // a measure that ran ahead of its bytes is NOT a null to
    // remember. The memo outlives the whole data generation, and a
    // cached null here would make the dye pick wrong for the session
    // even after the preload had brought the texture in.
    if (err && /^MW-LOAD:/.test(err.message || '')) return null;
    rgb = null;
  }
  CLOT_COLOUR_CACHE.set(key, rgb);
  return rgb;
}

/** the bytes clothingColourOf reads synchronously, brought in
 *  first - the part mesh, and THEN the texture the parsed mesh names,
 *  because which texture that is cannot be known until the mesh is
 *  parsed. Two loads deep, exactly as the measure is two reads deep.
 *
 *  AUDIT MW-TEXTHREAD F2: AND MEASURED, in the pool. MW-TEXTHREAD moved
 *  the build's texture decodes and the face match's off the frame's
 *  thread and left this one: every garment candidate's texture was
 *  still decoded synchronously in clothingColourOf, one after another,
 *  a dozen or more per worn type. The colour is measured here from the
 *  pool's level 0 into the memo clothingColourOf answers from; a
 *  refusal is its null, kept, as that measure keeps one. Anything this
 *  cannot measure is left to clothingColourOf, in its own words. */
async function preloadClothingColour(rec, parts, archives, gen) {
  const key = `${gen}:${rec.id}`;
  if (CLOT_COLOUR_CACHE.has(key)) return;
  await loadFromArchives(archives, [clothingMeshPath(rec, parts)]);
  let tpath;
  try { tpath = clothingTexturePath(rec, parts, archives); } catch { return; }   // a mesh that did not load or parse
  if (!tpath) return;
  await loadFromArchives(archives, [tpath]);
  const tarc = archives.find((a) => a.has(tpath));
  if (!tarc || (typeof tarc.loaded === 'function' && !tarc.loaded(tpath))) return;
  let rgb;
  try { rgb = garmentColourOf((await decodeTextureOffThread(tpath, tarc.get(tpath), { levels: 1 })).mips[0]); }
  catch (err) { if (!err?.decoderError) return; rgb = null; }
  if (!CLOT_COLOUR_CACHE.has(key)) CLOT_COLOUR_CACHE.set(key, rgb);
}

/** AUDIT MW-TEXTHREAD F5: THE MEASURES SIDE BY SIDE, A FEW AT A TIME -
 *  `fn` over `list` with at most `lanes` in flight, the answers in the
 *  list's own order (matchFace's ties read it). A measure pool is a
 *  garment type's every record or a race's every head and hair - dozens
 *  in the base game, hundreds under a head pack - and MW-TEXTHREAD ran
 *  all of them at once: that many ranged reads and that many texture
 *  copies queued for four workers, in the air together. The lanes are
 *  textureReplacement.js's preload shape. */
export const MEASURE_LANES = 8;
export async function inLanes(list, fn, lanes = MEASURE_LANES) {
  const out = new Array(list.length);
  let next = 0;
  const lane = async () => { while (next < list.length) { const i = next++; out[i] = await fn(list[i]); } };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(lanes, list.length)) }, lane));
  return out;
}

/** PREPARE THE COLOURS THE RESOLVER WILL ASK FOR, and do it
 *  WITHOUT a second copy of "which records are that garment's pool".
 *  `resolve` is the caller's own resolution, run once with a colourOf
 *  that RECORDS every candidate it is handed and answers from the memo
 *  alone - so the probe run is pure and its verdict is thrown away -
 *  and the recorded records are then measured asynchronously. The real
 *  run that follows finds every answer already in the memo.
 *  mwClothingRecord's pool law stays in mwItemMap, where it lives. */
async function prepareClothingColours(resolve, parts, archives, gen) {
  const asked = [];
  const probe = (rec) => {
    asked.push(rec);
    return CLOT_COLOUR_CACHE.get(`${gen}:${rec.id}`) ?? null;
  };
  try { resolve(probe); } catch { /* the real run reports what this cannot */ }
  // the candidates' reads side by side - each is two ranged reads, a parse and a decode in the pool, so
  // a pool of a dozen garments no longer waits on a dozen round trips. AUDIT MW-TEXTHREAD F5: each record ONCE (the
  // probe hears a candidate once per piece that asks, and the memo is only checked as a measure starts), and a few
  // at a time (inLanes)
  const seen = new Set();
  const once = asked.filter((rec) => !seen.has(rec.id) && seen.add(rec.id));
  await inLanes(once, (rec) => preloadClothingColour(rec, parts, archives, gen));
}

/** the icon cache, per data generation / record / size / dye. */
const ITEM_ICON_CACHE = new Map();

export { CLIP_REPORT_CACHE, CLOT_COLOUR_CACHE, ESM_WALK_CACHE, FACE_MATCH_CACHE, ITEM_ICON_CACHE, TEXTURE_CACHE,
  boneProbe, cachedClipReport, clothingColourOf, findLoaded, fnv, loadFromArchives, mwNow, preloadArmTextures,
  prepareClothingColours, skeletonHasBone };
