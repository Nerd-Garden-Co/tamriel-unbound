// The rig assembly's text, moved verbatim out of src/combat/fpArm.js (its lines 1259-1284, 2225-2479); fpArm.js re-exports
// what it exported, so every importer reads the same names. Imports and the closing export list are the move's own.
import { lookAt, multiply, ortho, transformPoint, trs } from '../../world/mat4.js';
import { CHAR_SPRITE_RT_SIZE } from '../../render/renderer.js';
import { MW_UNITS_PER_METER, armorRecords, assembleFirstPersonArm,
  bodyParts, curatedAnswersFace, facePools, playerBodyRows,
  poseAssembly, raceRecords, werewolfHeadRows } from '../../formats/morrowind/mwFirstPerson.js';
import { PART_BONES } from '../../formats/morrowind/mwNpc.js';
import { FACE_MATCH_VERSION } from '../../formats/morrowind/mwFaceMatch.js';
import { composeWornArmor, shadowSkinRows } from '../../formats/morrowind/mwItemMap.js';
import { getPref } from '../../systems/uiPrefs.js';
import { correctActorModelPath, wrapModes } from '../../formats/morrowind/mwTexture.js';
import { t } from '../../systems/textManager.js';
import { NIF_TO_PASS, packFpArm, parseNifOnce } from './assemblyLens.js';
import { CLIP_REPORT_CACHE, CLOT_COLOUR_CACHE, ESM_WALK_CACHE, FACE_MATCH_CACHE,
  ITEM_ICON_CACHE, TEXTURE_CACHE, acquireCharacterTexture, armRecordsOf, esmLoadOrder, fnv,
  loadFromArchives, nifBytes, preloadArmTextures, releaseCharacterTexture } from './assemblyLoad.js';
import { archiveHas, matchFaceFor } from './assemblyParts.js';
import { collectArmTextures, texturesUnread } from './assemblyRig.js';
import { bareHeadRows, capsHead, ownBodyPart, ownBodyPaths } from './assemblyWeapon.js';
import { tpSkeletonPath } from './assemblyWords.js';

/** AUDIT 68 S08-fparm-gen-cache-leak: THE MEMOS HOLD ONE GENERATION - the
 *  store's current one. Every memo above keys on `${gen}:`, and nothing
 *  ever dropped an old generation, so each Remove data or re-attach left
 *  a whole decoded data set (every texture's mips, .kf reports, esm
 *  walks) reachable for the session - dataSource drops its own caches on
 *  the bump. A build adopts the generation its store reads now; unload()
 *  re-reads it (weaponRig's fpRecheck unloads after the bump), so the old
 *  set goes with the rig. A store with no generation (a test's deps)
 *  memoises nothing, as before. */
let memoGen = null;
let memoGenOf = null;
function adoptMemoGeneration(genOf) {
  if (typeof genOf !== 'function') return null;
  memoGenOf = genOf;
  const gen = genOf();
  if (gen !== memoGen) {
    memoGen = gen;
    for (const m of [ESM_WALK_CACHE, CLIP_REPORT_CACHE, TEXTURE_CACHE, FACE_MATCH_CACHE, CLOT_COLOUR_CACHE, ITEM_ICON_CACHE, HEAD_PORTRAIT_CACHE]) m.clear();
    headCatalog = null;   // PORTRAIT3D: and the catalogue the portraits read
  }
  return gen;
}
/** Test seam: the entries the generation memos hold. */
export const _memoEntryCount = () => ESM_WALK_CACHE.size + CLIP_REPORT_CACHE.size + TEXTURE_CACHE.size
  + FACE_MATCH_CACHE.size + CLOT_COLOUR_CACHE.size + ITEM_ICON_CACHE.size;

/** MW-D35: THE FACE, MATCHED to the classic portrait on this data - the build's and (PORTRAIT3D) the head portrait's,
 *  one door: the same pools, the same curated table, the same kept verdicts. Null halves fall back to the walk inside
 *  playerBodyRows. */
async function faceMatchOf({ race, female, faceIndex, werewolf = false, npcFace = null, pools, archives, gen, d }) {
  // AUDIT 32 F2: memoised per identity per data generation - a
  // rebuild happens on every equip change now (D32), and the face
  // does not change when a gauntlet does; without this, every worn
  // swap re-parsed a dozen meshes and decoded a dozen textures.
  // AUDIT MW-HEADS1 (L2-F6): THE POOLS THE FACE IS CHOSEN AMONG, as the rows will choose (facePools, the archives'
  // directory: the port's own where they stand) - and where the curated table answers both halves among them, no
  // measured match is ever worn (playerBodyRows), so none is measured: every Breton man's ten portraits, which measured
  // all six of the port's parts on every build for a verdict the table overrode.
  let faceMatch;
  if (werewolf) {
    faceMatch = { head: null, hair: null, reasons: ['werewolf: the head is WerewolfHead'] };   // WEREWOLF1: no face to match
  } else if (npcFace) {
    faceMatch = { head: null, hair: null, reasons: ['an NPC: its head and hair walked off its seed'] };   // MWNPC17: no portrait is its own - nothing measured
  } else if (curatedAnswersFace(pools, race, female, faceIndex)) {
    faceMatch = { head: null, hair: null, reasons: [t('body.face.curated', 'the curated table names both halves - nothing measured')] };
  } else if (!d.fetchArena2Bytes) {
    faceMatch = { head: null, hair: null, reasons: ['no Daggerfall data door - the walk stands'] };
  } else {
    const measured = [...pools.heads, ...pools.hairs].map((r) => r.id).join('\n');
    const fkey = `${gen}:${race}:${female ? 'f' : 'm'}:${faceIndex | 0}:${fnv(measured)}`;   // MW-HEADS2: and the pools - a player's (the port's own) and an escort's (the data's) are two
    faceMatch = FACE_MATCH_CACHE.get(fkey);
    // MW-LOAD: AND KEPT ACROSS PAGE LOADS. The verdict is a function
    // of the stored set (every archive's heads and hairs), the
    // identity and the matcher - so it keys on the set's fingerprint
    // (names and sizes), the identity and FACE_MATCH_VERSION, in the
    // derived store, and a set that changes is measured again. The
    // measuring is a mesh parse and a texture decode per candidate,
    // a dozen or more of each, on every page load until now.
    // AUDIT MW-HEADS1 (L2-F6): AND ON THE CANDIDATES MEASURED. The
    // stored set's fingerprint is the player's files, and the pools
    // are not only theirs: the port's own heads ship with the page,
    // and stand only where their archive loaded (facePools) - a
    // verdict kept over the data's heads was read back over the
    // port's own, named no head of them, and the walk stood. The
    // ids measured are the key's, so another pool is measured anew.
    const print = typeof d.morrowindDataFingerprint === 'function' ? d.morrowindDataFingerprint() : null;
    const dkey = print !== null && typeof d.loadDerivedJson === 'function' && typeof d.storeDerivedJson === 'function'
      ? `mw-face-match:v${FACE_MATCH_VERSION}:${race}:${female ? 'f' : 'm'}:${faceIndex | 0}:${fnv(print)}:${fnv(measured)}` : null;
    if (!faceMatch && dkey) {
      const kept = await d.loadDerivedJson(dkey);
      if (kept && (kept.head || kept.hair)) { faceMatch = kept; FACE_MATCH_CACHE.set(fkey, kept); }
    }
    if (!faceMatch) {
      faceMatch = await matchFaceFor({ race, female, faceIndex, pools, archives, deps: d });
      if (dkey && (faceMatch.head || faceMatch.hair)) {
        try { await d.storeDerivedJson(dkey, faceMatch); } catch (e) { console.warn('[mw] face verdict could not be kept -', e?.message ?? e); }
      }
      // AUDIT 32 F3: a MISS is not memoised. The enhanced door opens
      // before ARENA2 is picked, so the first build of a session can
      // find no portrait archive at all; caching that verdict would
      // have pinned "the walk stands" onto every rebuild of the
      // session even after the data arrived.
      if (faceMatch.head || faceMatch.hair) FACE_MATCH_CACHE.set(fkey, faceMatch);
    }
  }
  return faceMatch;
}


// PORTRAIT3D (the owner, of the faces: "can we do the other races with 3d portraits also?", then "#2 is
// exactly I wanted. Which also affects the talk window for npcs"; of what it left out: "Stop half assing this"): THE
// FACE IS A PICTURE OF THE MORROWIND HEAD - the head the body wears, as the body wears it. With Morrowind's data
// attached, a face Daggerfall paints - the player's portrait, an NPC's in the talk window - is the head, the hair and
// what is worn on them, assembled on the body's own skeleton through the body's own doors: the face (faceMatchOf - the
// curated table, the measured match, the walk; an NPC's walked off its seed), the curse (a vampire's head - getVampireHead;
// the transformed werewolf's Bloodmoon head and hair, its skin), the helm and the hood (composeWornArmor over what is
// worn, the shadows it casts on the skin rows, HEAD-HELD's bare head where a helm bound nothing). It reads its own
// catalogue (the archives, every .esm's BODY, ARMO and RACE records by the derived door the build takes), so it stands
// before any body is built - at character creation and on the title screen's saves. The assembly stands at rest and is
// framed face-on round the head, mirrored and lit as the inventory's figure is (figure(): x negated; the studio light of
// renderCharacterSpriteImage), read back once per skeleton, rows, worn parts, form and size per data generation, the
// promise shared; a miss is not kept (AUDIT 32 F3's law), and a caller holds the classic portrait until a picture lands,
// or for good when none does.
const HEAD_PORTRAIT_CACHE = new Map();
/** PORTRAIT3D: the catalogue the portraits read, one per data generation - `{ gen, promise }`. */
let headCatalog = null;

/** PORTRAIT3D: the archives and every .esm's BODY, ARMO and RACE records, in load order (the last race record wins, as
 *  the build reads it) - what facePools, playerBodyRows and composeWornArmor read. */
function headCatalogOf(d) {
  const gen = adoptMemoGeneration(d.morrowindDataGeneration);
  if (gen !== null && headCatalog && headCatalog.gen === gen) return headCatalog.promise;
  const promise = (async () => {
    const archives = await d.loadMorrowindArchives();
    if (!archives.length) return null;
    const esmNames = esmLoadOrder((await d.storedMorrowindNames()).filter((n) => /\.esm$/i.test(n)));
    if (!esmNames.length) return null;
    const parts = [], armors = [], races = new Map();
    for (const n of esmNames) {
      const records = typeof d.loadMorrowindArmRecords === 'function' ? await d.loadMorrowindArmRecords(n) : null;
      const bytes = records ? null : await d.loadMorrowindFile(n);
      parts.push(...(records ? armRecordsOf(records, 'parts') : bodyParts(bytes)));
      armors.push(...((records ? armRecordsOf(records, 'armors') : armorRecords(bytes)) ?? []));
      for (const [k, v] of (records ? (records.races ? armRecordsOf(records, 'races') : new Map()) : raceRecords(bytes))) races.set(k, v);
    }
    return { archives, parts, armors, races, gen };
  })();
  const forget = () => { if (headCatalog && headCatalog.promise === promise) headCatalog = null; };
  if (gen !== null) headCatalog = { gen, promise };
  promise.then((c) => { if (!c) forget(); }, forget);
  return promise;
}

/** PORTRAIT3D: THE PORTRAIT'S FRAME - face-on to a head in the pass frame (the body at rest faces +Z there, as the
 *  inventory's figure is seen), the orthographic window fitted to the projected corners with a little air, `aspect`
 *  (width over height) wide - a classic portrait's own shape, so no well stretches it. Pure; pinned. */
export function headFrame(bounds, { air = 1.08, aspect = 1 } = {}) {
  const c = [(bounds.minX + bounds.maxX) / 2, (bounds.minY + bounds.maxY) / 2, (bounds.minZ + bounds.maxZ) / 2];
  const span = Math.hypot(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY, bounds.maxZ - bounds.minZ) || 1;
  const eye = [c[0], c[1], c[2] + span * 2];
  const view = lookAt(eye, c, [0, 1, 0]);
  let hw = 0; let hh = 0;
  for (const x of [bounds.minX, bounds.maxX]) for (const y of [bounds.minY, bounds.maxY]) for (const z of [bounds.minZ, bounds.maxZ]) {
    const p = transformPoint(view, x, y, z);
    hw = Math.max(hw, Math.abs(p[0])); hh = Math.max(hh, Math.abs(p[1]));
  }
  const a = aspect > 0 ? aspect : 1;
  const halfH = Math.max(hh, hw / a) * air || 1;
  return { view, proj: ortho(halfH * a, halfH, 0.1, span * 8), eye };
}

/** PORTRAIT3D: the model a portrait's assembly is drawn under - figure()'s own at yaw 0, x negated, in metres, Z-up
 *  stood Y-up, AND TURNED TO FACE THE EYE: figure()'s +180 (drawThird's), which stands the body's front on +Z where
 *  headFrame's eye is. PORTRAIT3D-FACE (a player's screenshot via the owner - a Nord's card on the online
 *  characters page showing only his hair): the first cut took the transform and left the turn, so every portrait was
 *  of the back of the head. */
export const headPortraitModel = () => multiply(trs(0, 0, 0, 0, 180, 0, -1 / MW_UNITS_PER_METER, 1 / MW_UNITS_PER_METER, 1 / MW_UNITS_PER_METER), NIF_TO_PASS);

/** PORTRAIT3D: the box a portrait frames, in the pass frame - the head's pieces (`heads`, by slot: the skin's head and
 *  hair, a helm's parts) and, of a part that also hides the head and hangs from more than it (a townsperson's hooded
 *  outfit), only what lies round the head. Pure; pinned. */
export function headBounds(pieces, model, heads, hoods) {
  const box = () => ({ minX: Infinity, minY: Infinity, minZ: Infinity, maxX: -Infinity, maxY: -Infinity, maxZ: -Infinity });
  const grow = (b, q) => {
    if (q[0] < b.minX) b.minX = q[0]; if (q[0] > b.maxX) b.maxX = q[0];
    if (q[1] < b.minY) b.minY = q[1]; if (q[1] > b.maxY) b.maxY = q[1];
    if (q[2] < b.minZ) b.minZ = q[2]; if (q[2] > b.maxZ) b.maxZ = q[2];
  };
  const b = box();
  for (const p of pieces) {
    if (!heads.has(p.slot)) continue;
    for (let i = 0; i < p.positions.length; i += 3) grow(b, transformPoint(model, p.positions[i], p.positions[i + 1], p.positions[i + 2]));
  }
  if (!(b.maxX > b.minX)) return null;
  const c = [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2];
  const r = 0.75 * Math.hypot(b.maxX - b.minX, b.maxY - b.minY, b.maxZ - b.minZ);
  for (const p of pieces) {
    if (!hoods.has(p.slot)) continue;
    for (let i = 0; i < p.positions.length; i += 3) {
      const q = transformPoint(model, p.positions[i], p.positions[i + 1], p.positions[i + 2]);
      if (Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) < r) grow(b, q);
    }
  }
  return b;
}

/** PORTRAIT3D: the head as the body wears it - its skin rows, the parts worn on it, assembled on the skeleton at rest -
 *  rendered to a picture `pw` x `ph` (`{ width, height, data }` top-down RGBA, transparent round the head), or null when
 *  the skeleton, a mesh or a texture is not in hand or nothing of the head stands. */
async function renderHeadAssembly(renderer, cat, { skeletonPath, skinRows, heads, rows, worn, werewolf }, pw, ph) {
  const find = (p) => cat.archives.find((a) => a.has(p)) ?? null;
  await loadFromArchives(cat.archives, [skeletonPath, ...[...skinRows, ...heads].map((r) => `meshes/${r.model}`), ...heads.flatMap((a) => ownBodyPaths(a, rows)).map((b) => b.path)]);
  const skelArc = find(skeletonPath);
  if (!skelArc) return null;
  const skeletonBytes = nifBytes(skelArc, skeletonPath);
  const partOf = (row) => {
    const path = `meshes/${row.model}`, arc = find(path);
    return arc ? { slot: row.slot, partName: row.partName, bones: row.bones, bytes: nifBytes(arc, path), ...ownBodyPart(row, rows, find) } : null;
  };
  const parts = [...skinRows, ...heads].map(partOf).filter(Boolean);
  let arm = await assembleFirstPersonArm({ skeletonBytes, parts, parseNif: parseNifOnce });
  if (!arm.ok) return null;
  // HEAD-HELD: a helm that bound nothing gives back the head and hair it hid - never a headless portrait
  const given = bareHeadRows(rows, worn, arm.pieces, werewolf);
  if (given.length) {
    await loadFromArchives(cat.archives, given.map((r) => `meshes/${r.model}`));
    const again = await assembleFirstPersonArm({ skeletonBytes, parts: [...parts, ...given.map(partOf).filter(Boolean)], parseNif: parseNifOnce });
    if (again.ok) arm = again;
  }
  poseAssembly(arm);   // the rest
  const pieces = arm.pieces.filter((p) => p.positions && p.indices);
  const model = headPortraitModel();
  const headSlots = new Set(['head', 'hair', ...heads.filter((a) => !(a.hides ?? []).length).map((a) => a.slot)]);
  const hoodSlots = new Set(heads.filter((a) => (a.hides ?? []).length).map((a) => a.slot));
  const bounds = headBounds(pieces, model, headSlots, hoodSlots);
  if (!bounds) return null;
  await preloadArmTextures(pieces, cat.archives, cat.gen);
  if (texturesUnread(pieces, cat.archives, cat.gen)) return null;   // a texture whose bytes never came is no portrait (AUDIT DYE-ICON r3 2's law)
  const w = Math.min(CHAR_SPRITE_RT_SIZE, Math.max(16, pw | 0)), h = Math.min(CHAR_SPRITE_RT_SIZE, Math.max(16, ph | 0));
  const { view, proj } = headFrame(bounds, { aspect: w / h });
  const packed = packFpArm(pieces);
  const mesh = renderer.createCharacterMesh(packed.packed, { uv: true });
  mesh.ranges = packed.ranges;
  const textures = collectArmTextures(pieces, cat.archives, cat.gen);
  for (const r of mesh.ranges) {
    const entry = r.textureFile ? textures.get(r.textureFile) : null;
    if (!entry) continue;
    const m = r.piece.material;
    r.tex = acquireCharacterTexture(renderer, entry.image.mips, wrapModes(m ? m.clampMode : 3));
    r.alphaCut = m && m.alphaTest ? (m.alphaThreshold || 0) / 255 : 0;
  }
  try {
    return renderer.renderCharacterSpriteImage(mesh, model, proj, view, w, h);
  } finally {
    if (renderer.gl) {
      renderer.gl.deleteVertexArray(mesh.vao);
      for (const b of mesh.buffers || []) renderer.gl.deleteBuffer(b);
    }
    for (const r of mesh.ranges) if (r.tex) { releaseCharacterTexture(renderer, r.tex); r.tex = null; }
  }
}

/** PORTRAIT3D: THE PORTRAIT OF A MORROWIND HEAD - the face of a race and sex as the body wears it: the player's by its
 *  portrait (`faceIndex`: the curated table, the measured match, the walk), an NPC's walked off its seed (`npcFace`,
 *  characters/wardrobe.js npcFaceOf); a vampire's head (`vampire`), the transformed werewolf's (`werewolf`); and what
 *  is worn on it (`armor`, the build's own list - a helm, a hooded outfit); a player's (`ownHeads`) the
 *  port's own heads where its race has them, as a player's body wears them (MW-HEADS2). `{ width, height, data }`
 *  or null (no data attached, no renderer, no head for the race, the skeleton or a mesh or a texture not in hand).
 *  @param {{ renderer?: any, race?: string|null, female?: boolean, faceIndex?: number, npcFace?: { head: number, hair: number }|null, ownHeads?: boolean, vampire?: boolean, werewolf?: boolean, armor?: any[]|null, px?: number, ph?: number, deps?: any }} [opts] */
export async function headPortrait({ renderer, race, female = false, faceIndex = 0, npcFace = null, vampire = false, werewolf = false, armor = null, ownHeads = false, px = 128, ph = px, deps = null } = {}) {
  if (!renderer || !race) return null;
  const d = deps || await import('../../scenes/dataSource.js');
  const cat = await headCatalogOf(d);
  if (!cat) return null;
  const exists = archiveHas(cat.archives);
  const raceRec = cat.races.get(String(race).toLowerCase());
  const beast = !!(raceRec && raceRec.radt && raceRec.beast);   // AUDIT MW-A F1: the race record's own bit, as the build reads it
  const pools = werewolf || npcFace ? null : facePools(cat.parts, race, female, { has: exists, own: ownHeads });
  const faceMatch = await faceMatchOf({ race, female, faceIndex, werewolf, npcFace, pools, archives: cat.archives, gen: cat.gen, d });
  const rows = (werewolf ? werewolfHeadRows(cat.parts) : playerBodyRows(cat.parts, race, female, { beast, faceIndex, faceMatch, vampire, walk: npcFace, has: exists, ownHeads }))
    .filter((r) => r.slot === 'head' || r.slot === 'hair');
  if (!rows.some((r) => r.slot === 'head' && r.record)) return null;
  // what is worn on the head, composed as the body composes it - the wolf wears nothing (WEREWOLF1), and the clothes
  // are no head's (a cloak, a robe: their dyes are measured for the body alone)
  const pieces = werewolf ? [] : (armor ?? []).filter((p) => p && p.kind !== 'clothing');
  const worn = pieces.length
    ? composeWornArmor({ pieces, armors: cat.armors, clothes: [], bodyPool: cat.parts, female, helmStyle: getPref('mwSteelHelm') })
    : { adds: [], shadows: [], notes: [] };
  const heads = worn.adds.filter((a) => capsHead(a) || (a.bones ?? []).some((b) => /^head$/i.test(b)));
  let skinRows = shadowSkinRows(rows.filter((r) => r.record).map((r) => ({ slot: r.slot, bones: PART_BONES[r.slot] ?? [], model: r.record.model })), worn.shadows);
  if (werewolf && worn.shadows.includes('head')) skinRows = skinRows.filter((r) => r.slot !== 'hair');
  const skeletonPath = correctActorModelPath(tpSkeletonPath({ female, beast, werewolf }), exists);
  const key = [cat.gen, skeletonPath, ...skinRows.map((r) => r.model), ...heads.map((a) => `${a.slot}=${a.model}`), werewolf ? 'wolf' : '', `${px | 0}x${ph | 0}`].join(':');
  const hit = HEAD_PORTRAIT_CACHE.get(key);
  if (hit) return hit;
  const picture = renderHeadAssembly(renderer, cat, { skeletonPath, skinRows, heads, rows, worn, werewolf }, px, ph).catch(() => null);
  HEAD_PORTRAIT_CACHE.set(key, picture);
  picture.then((img) => { if (!img && HEAD_PORTRAIT_CACHE.get(key) === picture) HEAD_PORTRAIT_CACHE.delete(key); });
  return picture;
}

export { adoptMemoGeneration, faceMatchOf, memoGenOf };
