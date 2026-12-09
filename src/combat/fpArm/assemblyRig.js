// The rig assembly's text, moved verbatim out of src/combat/fpArm.js (its lines 3094-3177, 3234-3373); fpArm.js re-exports
// what it exported, so every importer reads the same names. Imports and the closing export list are the move's own.
import { parseNif } from '../../formats/morrowind/mwNifFile.js';
import { hangAffine } from '../../formats/morrowind/mwFirstPerson.js';
import { correctTexturePath, decodeTextureImage, warningImage, wrapModes } from '../../formats/morrowind/mwTexture.js';
import { affineApply, affineMul, affineOfTransform, affineScale,
  createParticleSystem, packParticleQuads, particleDrawState } from '../../formats/morrowind/mwParticles.js';
import { vfxOf } from '../../formats/morrowind/mwVfx.js';
import { spellFxPlan } from '../../formats/morrowind/mwSpellFx.js';
import { effectSchool } from '../../systems/spellcost.js';
import { pageParam } from '../../systems/pageQuery.js';
import { TEXTURE_CACHE, loadFromArchives, preloadArmTextures } from './assemblyLoad.js';

/**
 * RESOLVE AND DECODE EVERY TEXTURE THE ARM NAMES.
 *
 * One entry per distinct textureFile, because a Morrowind arm's four
 * pieces routinely share two textures and decoding a DDS twice is pure
 * waste. The path goes through correctTexturePath - the reference's four
 * probes over a re-rooted, .tga->.dds-swapped name - and a MISS is not a
 * refusal: it becomes the 8x8 magenta warning image, exactly as
 * ImageManager does, so a texture the archives do not carry SAYS SO on
 * the arm instead of quietly leaving it flat.
 */
export function collectArmTextures(pieces, archives, gen = null) {
  const out = new Map();
  const exists = (p) => archives.some((a) => a.has(p));
  for (const piece of pieces ?? []) {
    const file = piece.material && piece.material.textureFile;
    if (!file || out.has(file)) continue;
    // one decode per texture per data generation - the entry is
    // read-only downstream (mips feed createCharacterTexture), so the
    // memo is safe to share across rebuilds.
    if (gen !== null) {
      const memo = TEXTURE_CACHE.get(`${gen}:${file}`);
      if (memo) { out.set(file, memo); continue; }
    }
    const path = correctTexturePath(file, exists);
    const arc = archives.find((a) => a.has(path));
    if (!arc) {
      const entry = { ok: false, path, error: 'not in your archives', image: warningImage() };
      out.set(file, entry);
      if (gen !== null) TEXTURE_CACHE.set(`${gen}:${file}`, entry);
      continue;
    }
    try {
      // decode BY EXTENSION (imagemanager.cpp:104-118) - the
      // ladder legitimately answers the AUTHORED .tga/.bmp when the
      // .dds probe misses (resourcehelpers.cpp:112-114), and feeding
      // that to decodeDds turned a texture the archives DO carry into
      // the magenta warning.
      const entry = { ok: true, path, image: decodeTextureImage(path, arc.get(path).slice()) };
      out.set(file, entry);
      if (gen !== null) TEXTURE_CACHE.set(`${gen}:${file}`, entry);
    } catch (err) {
      const entry = { ok: false, path, error: err.message, image: warningImage() };
      out.set(file, entry);
      // AUDIT 68 S08-fparm-gen-cache-leak: a texture whose load FAILED
      // (a lazy archive that never got the bytes) is not the
      // generation's answer - clothingColourOf's rule. Kept, a fetch
      // blip left the magenta warning on that piece for the session.
      if (gen !== null && !(typeof arc.loaded === 'function' && !arc.loaded(path))) TEXTURE_CACHE.set(`${gen}:${file}`, entry);
    }
  }
  return out;
}

/** AUDIT DYE-ICON r3 2: whether a texture the pieces name is one the archives carry and not in hand - neither loaded
 *  nor answered in the generation's decode memo: a read that failed. collectArmTextures draws it as the warning and
 *  does not keep it (the rule above); a picture drawn with it is no answer either. */
function texturesUnread(pieces, archives, gen = null) {
  const exists = (p) => archives.some((a) => a.has(p));
  for (const piece of pieces ?? []) {
    const file = piece.material && piece.material.textureFile;
    if (!file || (gen !== null && TEXTURE_CACHE.has(`${gen}:${file}`))) continue;
    const path = correctTexturePath(file, exists);
    const arc = archives.find((a) => a.has(path));
    if (arc && typeof arc.loaded === 'function' && !arc.loaded(path)) return true;
  }
  return false;
}

/** What the .esm layer actually saw, so a refusal names its own cause.
 *  A slot with no record is not information; the race that was asked
 *  for, beside the races the files carry, is. */
export function esmDiagnosis(names, parts, race) {
  const races = [...new Set((parts ?? []).filter((p) => p.skin && p.playable).map((p) => p.race))].sort();
  return {
    files: names,
    bodyRecords: (parts ?? []).length,
    firstPerson: (parts ?? []).filter((p) => p.firstPerson).length,
    raceWanted: race,
    racesFound: races,
    raceIsThere: races.includes(String(race || '').toLowerCase()),
  };
}

/**
 * NGC-Q: THE AFFINE THAT CARRIES A PART'S PARTICLE SPACE ONTO THE RIG - the
 * very placement its rigid shapes take, composed rather than applied to
 * vertices. placeAtBone puts a shape's vertex at `at(mirror(v) + offset)`
 * over positions that were pre-transformed by the part's own attitude
 * (applyPre) and baked to the file's root by the flattener; a particle
 * lives in its NODE's space, so the file-root bake is the node's world
 * transform, taken here as the last term. Read right to left:
 * particle -> file root -> the part's attitude -> the mirror and rule 14's
 * offset -> the bone. One composition, so the flame cannot drift from the
 * torch it burns on.
 */
export function effectPlacement(effect, mats, attachmentTransform) {
  const bone = attachmentTransform(mats, effect.attachRef);
  const at = effect.hang ? hangAffine(bone, effect.hang) : bone;   // a hanging part's flame hangs with its shapes
  const mirror = {
    a: Float32Array.from([effect.mirrored ? -1 : 1, 0, 0, 0, 1, 0, 0, 0, 1]),
    t: effect.boneOffset ? [effect.boneOffset[0], effect.boneOffset[1], effect.boneOffset[2]] : [0, 0, 0],
  };
  let m = affineMul(at, mirror);
  if (effect.pre) m = affineMul(m, effect.pre);
  return affineMul(m, affineOfTransform(effect.desc.world));
}

/**
 * NGC-Q: ONE FRAME OF A RIG'S PARTICLE SYSTEMS - stepped on the part's
 * clock, placed on the posed rig, packed, and (with a renderer and a mesh)
 * uploaded onto the mesh's `effects`, one GL effect per system, created
 * on first sight and textured through the SAME catalog the ranges use.
 *
 * THE TWO REFERENCE FRAMES (nifloader.cpp:1476-1483): under LocalSpace
 * the particles are kept in the node's own space and PLACED at pack time,
 * so the flame rides the hand; without it they are kept in the rig's
 * space - the nearest thing a lens-local arm has to a world - so a swing
 * leaves them behind for their lifetime, which is Morrowind's own trailing
 * fire. The size is scaled by the placement's own scale either way,
 * because LOCAL_COORDINATES (:1486) sizes a particle in the file's units.
 *
 * `clock` null is a system with no source: frozen, as the reference
 * freezes a controller nobody drives (nifosg/controller.cpp:602-603).
 */
export function stepRigEffects(assembly, { dt, clock = null, hidden = () => false, renderer = null, mesh = null, textures = null } = {}) {
  const list = assembly && assembly.effects ? assembly.effects : [];
  if (!list.length || !assembly.mats || !assembly.fns) return 0;
  let live = 0;
  for (let i = 0; i < list.length; i++) {
    const eff = list[i];
    const m = effectPlacement(eff, assembly.mats, assembly.fns.attachmentTransform);
    if (!eff.sim) eff.sim = createParticleSystem(eff.desc);
    const local = eff.desc.localSpace;
    eff.sim.update(dt, clock, local ? null : m);
    const quads = eff.sim.quads();
    const packed = packParticleQuads(quads, eff.packed || null, {
      place: local ? (x, y, z) => affineApply(m, x, y, z) : null,
      sizeScale: affineScale(m),
    });
    eff.packed = packed.packed; eff.count = packed.count;
    live += quads.length;
    if (renderer && mesh) {
      if (!mesh.effects) mesh.effects = [];
      let gpu = mesh.effects[i];
      if (!gpu) {
        gpu = renderer.createParticleEffect(eff.sim.quota, particleDrawState(eff.material));
        const file = eff.material && eff.material.textureFile;
        const entry = file && textures ? textures.get(file) : null;
        if (entry && entry.image) gpu.tex = renderer.createCharacterTexture(entry.image.mips, wrapModes(eff.material.clampMode ?? 3));
        mesh.effects[i] = gpu;
      }
      gpu.hidden = !!hidden(eff);
      renderer.updateParticleEffect(gpu, packed.packed, packed.count);
    }
  }
  return live;
}

/** A VISUAL'S MESH PATH, off the catalog: a STAT the masters name, or a WEAP - the reference makes a bolt
 *  out of whatever record its id names (projectilemanager.cpp launchMagicBolt). Null for an id nothing names. */
const CATALOG_WEAPONS = new WeakMap();
export function mwVisualModel(cat, id) {
  const key = String(id || '').toLowerCase();
  if (!cat || !key) return null;
  const st = cat.magic?.statics?.get(key);
  if (st) return `meshes/${st}`;
  let w = CATALOG_WEAPONS.get(cat);
  if (!w) { w = new Map((cat.weapons ?? []).map((r) => [r.id, r.model])); CATALOG_WEAPONS.set(cat, w); }
  return w.has(key) ? `meshes/${w.get(key)}` : null;
}

/** A SPELL'S PLAN off the catalog (formats/morrowind/mwSpellFx.js spellFxPlan), its families read by their own
 *  Daggerfall school. Null without the magic records. */
export function mwSpellPlan(cat, spell) {
  if (!cat?.magic?.effects?.size) return null;
  return spellFxPlan(spell, cat.magic.effects, (id) => mwVisualModel(cat, id), { schoolOf: effectSchool });
}

/** AN EFFECT MESH OUT OF THE ARM'S OWN ARCHIVES - read through the build's catalog, the bytes through
 *  loadFromArchives, the effect through formats/morrowind/mwVfx.js. Memoised per data generation and path; a read that did not
 *  land (a lazy archive that never got the bytes) is not the generation's answer and is asked again next time. */
const EFFECT_MESH_CACHE = new Map();
export function loadMwEffectMesh(cat, path) {
  if (!cat || !path) return Promise.resolve(null);
  const key = `${cat.gen}:${path}`;
  const hit = EFFECT_MESH_CACHE.get(key);
  if (hit) return hit;
  const job = (async () => {
    await loadFromArchives(cat.archives, [path]);
    const arc = (cat.archives ?? []).find((a) => a.has(path));
    if (!arc || (typeof arc.loaded === 'function' && !arc.loaded(path))) return null;
    try { return vfxOf(parseNif(arc.get(path).slice())); } catch { return null; }
  })();
  if (cat.gen !== null && cat.gen !== undefined) {
    EFFECT_MESH_CACHE.set(key, job);
    job.then((d) => { if (!d) EFFECT_MESH_CACHE.delete(key); });
  }
  return job;
}

/** an effect's textures - the mesh's own and the particle texture it may wear - through the arm's two
 *  texture doors: preloadArmTextures (rule 36's ladder, decoded off the thread) and collectArmTextures (the warning
 *  image a texture the archives lack draws as). A Map from file to entry. */
export async function loadMwEffectTextures(cat, files) {
  const pieces = [...new Set((files ?? []).filter(Boolean))].map((f) => ({ material: { textureFile: f } }));
  if (!cat || !pieces.length) return new Map();
  await preloadArmTextures(pieces, cat.archives, cat.gen);
  return collectArmTextures(pieces, cat.archives, cat.gen);
}

/** VFX_Hands' two bones (character.cpp :1606-1612). */
export const VFX_HAND_BONES = Object.freeze(['bip01 l hand', 'bip01 r hand']);

/**
 * THE GPU SKIN'S DOOR. On wherever the renderer carries the skinned character path (renderer.js
 * createSkinnedCharacterMesh); `?gpuskin=off` is the bisect back to the CPU skin, the shape of `?ground=` - a body
 * that draws wrong one way and right the other names its own culprit. A stand-in renderer without the path (the
 * suite's counting renderers) keeps the CPU skin, so every pin written before this slice reads what it read.
 */
export function gpuSkinOn(renderer, search) {
  return !!(renderer && typeof renderer.createSkinnedCharacterMesh === 'function') && pageParam('gpuskin', search) !== 'off';
}

export { texturesUnread };
