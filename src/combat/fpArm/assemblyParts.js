// The rig assembly's text, moved verbatim out of src/combat/fpArm.js (its lines 1285-1694); fpArm.js re-exports
// what it exported, so every importer reads the same names. Imports and the closing export list are the move's own.
import { lookAt, ortho, transformPoint } from '../../world/mat4.js';
import { CHAR_SPRITE_RT_SIZE } from '../../render/renderer.js';
import { parseNif } from '../../formats/morrowind/mwNifFile.js';
import { flattenNif } from '../../formats/morrowind/mwNifMesh.js';
import { MW_UNITS_PER_METER, MW_WEAPON_TYPE, ammoTypeFor,
  dfWeaponShape, dfWeaponToMw, hangAnchor, hookOnBone, meshBounds,
  pickLanternRecord, pickTorchRecord, pickWeaponRecord } from '../../formats/morrowind/mwFirstPerson.js';
import { dfRaceKeyOf } from '../../formats/morrowind/mwNpc.js';
import { hairFeatures, headFeatures, matchFace, portraitFeatures } from '../../formats/morrowind/mwFaceMatch.js';
import { CifRciFile } from '../../formats/cifRciFile.js';
import { DFPalette } from '../../formats/dfPalette.js';
import { raceArt } from '../../systems/races.js';
import { WEAPONS } from '../../characters/weapons.js';
import { materialName } from '../../systems/item/itemInfo.js';
import { correctTexturePath } from '../../formats/morrowind/mwTexture.js';
import { decodeTextureOffThread } from '../../formats/morrowind/mwTextureClient.js';
import { HOLSTER_SLOTS } from '../../systems/weaponSheathing.js';
import { CLOAK_PUSH_LIMIT, HIP_PITCH_LIMIT, SLUNG_MOVE_LIMIT,
  fitCloakOver, fitStowedGear, followCloak } from '../../formats/morrowind/mwCloakFit.js';
import { isCloakSlot } from '../../characters/ownModels/ownClothingModels.js';
import { ammoCountFor } from '../../systems/inventory.js';
import { inLanes, loadFromArchives, nifBytes, skeletonHasBone } from './assemblyLoad.js';

/** MW-MOUNT: THE FACE-ON FRAME a displayed item's picture is taken
 *  under - a thing hung flat on a wall is seen along its thinnest
 *  extent, so the camera looks along that axis with the LONGEST
 *  upright, orthographic round the box with a little air. `w`/`h` are
 *  the picture's extent in the box's own units (the pass frame's
 *  metres, which are the world's), `pw`/`ph` its pixels - the long
 *  side `px` (capped) and the other in proportion, so a texel is square.
 *  Pure; pinned. */
export function mountFrame(bounds, px, { air = 1.04, cap = CHAR_SPRITE_RT_SIZE } = {}) {
  const lo = [bounds.minX, bounds.minY, bounds.minZ];
  const hi = [bounds.maxX, bounds.maxY, bounds.maxZ];
  const ext = [0, 1, 2].map((k) => Math.max(hi[k] - lo[k], 1e-4));
  const [thin, mid, long] = [0, 1, 2].sort((a, b) => ext[a] - ext[b]);
  const centre = [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2);
  const span = Math.hypot(ext[0], ext[1], ext[2]);
  const eye = centre.map((c, k) => (k === thin ? c + span * 2 : c));
  const up = [0, 0, 0];
  up[long] = 1;
  const halfW = (ext[mid] / 2) * air;
  const halfH = (ext[long] / 2) * air;
  const ph = Math.min(cap, Math.max(8, px | 0));   // the long side; the other is never longer (mid <= long)
  return {
    view: lookAt(eye, centre, up), proj: ortho(halfW, halfH, 0.01, span * 8),
    w: halfW * 2, h: halfH * 2, pw: Math.max(8, Math.round((ph * halfW) / halfH)), ph,
  };
}

/** MW-D38: frame a mesh's bounds for the icon camera: a three-quarter
 *  view from above-front-right, the ortho fitted to the projected
 *  corners with a little air. Pure; pinned. */
export function iconFrame(bounds, { air = 1.12 } = {}) {
  const cx = (bounds.minX + bounds.maxX) / 2; const cy = (bounds.minY + bounds.maxY) / 2; const cz = (bounds.minZ + bounds.maxZ) / 2;
  const dir = [0.55, 0.65, 0.85];
  const dl = Math.hypot(...dir);
  const d = dir.map((v) => v / dl);
  const span = Math.hypot(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY, bounds.maxZ - bounds.minZ) || 1;
  const eye = [cx + d[0] * span * 2, cy + d[1] * span * 2, cz + d[2] * span * 2];
  const view = lookAt(eye, [cx, cy, cz], [0, 1, 0]);
  // project the eight corners into view space; the ortho half-extents
  // are the largest |x| and |y| seen, with air.
  let hw = 0; let hh = 0;
  for (const x of [bounds.minX, bounds.maxX]) for (const y of [bounds.minY, bounds.maxY]) for (const z of [bounds.minZ, bounds.maxZ]) {
    const p = transformPoint(view, x, y, z);
    hw = Math.max(hw, Math.abs(p[0])); hh = Math.max(hh, Math.abs(p[1]));
  }
  const half = Math.max(hw, hh) * air || 1;
  return { view, proj: ortho(half, half, 0.1, span * 8), eye };
}


/** MW-D35: MEASURE ONE MORROWIND BODY PART - its base texture's level-0
 *  RGBA and its mesh height - from the archives. Null-honest at every
 *  step; the matcher names the ones that could not be measured. */
async function measurePart(record, archives, kind) {
  const exists = (p) => archives.some((a) => a.has(p));
  const path = `meshes/${record.model}`;
  // MW-LOAD: covers this function's first synchronous read (the part
  // mesh); the texture's own load is below, once the parse names it.
  await loadFromArchives(archives, [path]);
  const arc = archives.find((a) => a.has(path));
  if (!arc) return null;
  let batches;
  try { batches = flattenNif(parseNif(arc.get(path).slice())); } catch { return null; }
  const file = batches.map((b) => b.material && b.material.textureFile).find(Boolean);
  if (!file) return null;
  const tpath = correctTexturePath(file, exists);
  // MW-LOAD: covers the decode below - the ladder's winning candidate,
  // which is only nameable now that the mesh has been parsed.
  await loadFromArchives(archives, [tpath]);
  const tarc = archives.find((a) => a.has(tpath));
  if (!tarc) return null;
  let img;
  // MW-D34: by extension - the ladder legitimately answers .tga/.bmp.
  // MW-LOAD: level 0 only - it is the one level measured below, and
  // the chain under it was a third again of the decode for nothing.
  // MW-TEXTHREAD: in the pool - the same decoder, off the frame's thread
  // (formats/morrowind/mwTextureClient.js), and a refusal is still a null.
  try { img = await decodeTextureOffThread(tpath, tarc.get(tpath), { levels: 1 }); } catch { return null; }
  const m0 = img.mips[0];
  if (kind === 'head') {
    // AUDIT 32 F1: sampled through the mesh's own UVs, so the texture's
    // layout is never assumed.
    return headFeatures(m0.rgba, m0.width, m0.height, batches.map((b) => ({ positions: b.positions, uvs: b.uvs })));
  }
  const shapes = batches.filter((b) => b.positions && b.positions.length);
  const bounds = shapes.length ? meshBounds(shapes) : null;
  return hairFeatures(m0.rgba, m0.width, m0.height, bounds ? bounds.maxZ - bounds.minZ : 0);
}

/** MW-D35: THE FACE, MATCHED. The classic portrait the player picked,
 *  measured; every playable head and hair of the race and sex,
 *  measured; the nearest of each chosen - all on the player's own data,
 *  at build time. Returns { head, hair, reasons } with nulls where a
 *  half could not be measured (the walk then stands for that half).
 *  AUDIT MW-HEADS1: `pools` are the build's (facePools over the archives'
 *  directory) - the ones the rows walk and the verdict's key names, so
 *  what is measured is what is chosen among, by construction. */
export async function matchFaceFor({ race, female, faceIndex, pools, archives, deps }) {
  const reasons = [];
  let portrait = null;
  try {
    const art = raceArt(dfRaceKeyOf(race), female ? 'female' : 'male');
    const cif = new CifRciFile();
    const bytes = await deps.fetchArena2Bytes(art.heads);
    const pal = new DFPalette();
    pal.load(await deps.fetchArena2Bytes(cif.paletteName || 'ART_PAL.COL'), cif.paletteName || 'ART_PAL.COL');
    cif.load(bytes, art.heads, pal);
    portrait = portraitFeatures(cif.getDFBitmap(faceIndex | 0, 0), pal);
  } catch (err) {
    reasons.push(`portrait unreadable: ${err.message}`);
  }
  if (!portrait) return { head: null, hair: null, reasons: [...reasons, 'the walk stands'] };
  // MW-TEXTHREAD: every candidate measured side by side - its reads concurrent and its decode in the pool - in the
  // pools' own order, which matchFace's ties read. AUDIT MW-TEXTHREAD F5: a few at a time (inLanes), heads and hairs
  // in one set of lanes
  const measured = await inLanes([...pools.heads.map((rec) => [rec, 'head']), ...pools.hairs.map((rec) => [rec, 'hair'])],
    async ([rec, kind]) => ({ id: rec.id, f: await measurePart(rec, archives, kind) }));
  const heads = measured.slice(0, pools.heads.length);
  const hairs = measured.slice(pools.heads.length);
  const m = matchFace(portrait, heads, hairs, { female });
  const hex = (c) => `#${c.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;
  reasons.push(`portrait ${faceIndex | 0}: skin ${hex(portrait.skin)}, hair ${portrait.bald ? 'none' : hex(portrait.hair)}, `
    + `length ${portrait.length.toFixed(2)}, beard ${portrait.beard.toFixed(2)}`);
  return { head: m.head, hair: m.hair, reasons: [...reasons, ...m.reasons] };
}

/** MW-D33: one line per worn piece for the card - what it resolved to
 *  and what it dressed, or why it kept its sprite. Pure over the
 *  composer's own output; the adds name their record in `slot`. */
export function wornVerdicts(pieces, worn) {
  const rows = [];
  for (const p of pieces ?? []) {
    const label = p.kind === 'clothing'
      ? (p.name ?? `garment ${p.templateIndex}`)
      : p.kind === 'outfit' ? `outfit ${p.id}`   // MW-FOLK1: a townsperson's whole outfit
        : `armor ${p.templateIndex} (material ${p.material ?? 0})`;
    const dressed = (worn?.adds ?? []).filter((a) => a.piece === p).map((a) => a.slot);
    const reason = (worn?.notes ?? []).find((n) => n.startsWith(label.split(' (')[0]) || (p.kind !== 'clothing' && n.startsWith(`armor ${p.templateIndex}:`)));
    rows.push({ label, dressed, reason: dressed.length ? null : (reason ?? 'no part reached the rig') });
  }
  return rows;
}

export function wornEquipKeyOf(pieces) {
  // MW-D37: the dye is part of a garment's identity now - a re-dyed
  // shirt resolves to a different MW shirt, so it is a change.
  return (pieces ?? []).map((p) => `${p.kind || 'armor'}:${p.templateIndex ?? p.id}:${p.material ?? ''}:${p.dye ?? ''}`).join('|');   // MW-FOLK1: an outfit by its id
}

export function fpWeaponKey(item, hasAmmo) {
  // MW-D38: the MATERIAL IS READ, at last. `item.materialName` was a
  // field no item ever carried - the name lives behind itemInfo's
  // materialName(item) - so every weapon of a type keyed the same and
  // resolved to the type's first record: a daedric longsword drew as
  // the id-sorted first longsword, and swapping it for an iron one was
  // not a change. Found by MW-D37's question - "do the textures map to
  // the materials" - because no weapon's ever had.
  // WEREWOLF1 (AUDIT D3): THE CLAWS ARE THE EMPTY HAND. V4 hands a transformed player's rig the wereclaws
  // (lycanthropy.js WERECLAWS_ITEM, material 0) - to a Morrowind arm that is hand-to-hand, the bare fist - and keyed
  // as "Iron" they were a weapon swap on every transformation (the equip replayed on a body about to be replaced).
  const hand = item && item.werecreatureClaws ? null : item;
  return `${dfWeaponToMw(hand, WEAPONS)}:${hand ? materialName(hand) : ''}:${hasAmmo ? 1 : 0}:${dfWeaponShape(hand, WEAPONS) ?? ''}`;
}

/**
 * MW-D22: WHICH SIDE the weapon's attach bone rests on, made legible.
 * In Morrowind's basis an actor faces +Y with +Z up, so the actor's
 * right hand is +X (right = forward x up = y x z). The card prints this
 * beside the bone so a bug report can tell "the weapon hangs on the
 * wrong copy of the bone" (rule 16's duplicate trap) from "the view is
 * mirrored" without a screenshot argument.
 */
/** A RIG POINT IN THE BODY'S OWN FRAME - `t` [x, y, z] in the third-person rig's Morrowind units (x its
 *  right, y its forward, z up, its feet at the origin) to [right, up, forward] in metres, the race's `weight` across and
 *  `height` up: exactly where drawThird's model (its feet and yaw, NIF_TO_PASS) puts it about the feet. Pure. */
export function rigPointToBody(t, { weight = 1, height = 1 } = {}) {
  const u = 1 / MW_UNITS_PER_METER;
  return [t[0] * u * weight, t[2] * u * height, t[1] * u * weight];
}

/** a posed arm's named bones in the body's own frame (rigPointToBody) - its skeleton's byName and its
 *  pose's mats - null for a bone it lacks; null whole for an arm not posed. Pure. */
export function armBonesInBody(arm, names, raceScale = null) {
  if (!arm || !arm.mats || !arm.skeleton) return null;
  const rs = raceScale || { weight: 1, height: 1 }, out = {};
  for (const name of names) {
    const ref = arm.skeleton.byName.get(String(name).toLowerCase());
    const m = ref !== undefined ? arm.mats.get(ref) : null;
    out[name] = m ? rigPointToBody(m.t, rs) : null;
  }
  return out;
}

export function weaponRestSide(arm, bone) {
  const ref = arm && arm.skeleton && arm.skeleton.byName.get(String(bone || '').toLowerCase());
  const node = ref !== undefined && arm.mats ? arm.mats.get(ref) : null;
  if (!node) return 'unknown';
  const x = node.t[0];
  return x > 1e-4 ? 'right' : x < -1e-4 ? 'left' : 'centre';
}

/** Daggerfall's arrows in the pack. This test existed as THREE
 *  literals (the rig's out-of-arrows auto-sheathe, the card's build
 *  button, and the swap seam wanted a fourth) - one export now.
 *  AUDIT 68 S27-ammoCount-dup: and the COUNT under it is inventory.js's
 *  ammoCountFor, beside the spend law - this file carried a copy of it,
 *  and the copy was the one the rig read. */
export const hasDaggerfallArrows = (items) => ammoCountFor(items, null) > 0;
/** THE SAME QUESTION, ASKED OF THE WEAPON. A bow is out of ammunition
 * when there are no Arrows; when there are no
 *  Dwemer Pellets. Everything that is not a ranged weapon answers with
 *  the arrow test it always did, so no caller has to know which it is
 *  holding to keep behaving. */
export const hasAmmoFor = (items, weapon) => ammoCountFor(items, weapon) > 0;

/**
 * MW-LOAD: THE ARCHIVE PATHS resolveWeaponParts WILL READ, before it
 * reads them - the picked weapon's model, and the ammunition's when the
 * type takes one and the player has it.
 *
 * It asks the SAME two record questions resolveWeaponParts asks, in the
 * same order, off the same records (dfWeaponToMw, then pickWeaponRecord
 * on the type; ammoTypeFor, then pickWeaponRecord on the ammo type), so
 * the preload cannot drift from the read. Everything else that function
 * decides - the attach bone, rule 13's mirror, getArrowBone's two
 * branches - is answered off skeleton bytes the caller already holds and
 * needs nothing from an archive.
 */
export function weaponPartPaths({ weapon, hasAmmo = false, allWeapons, has = null }) {
  const paths = [];
  const mwType = dfWeaponToMw(weapon, WEAPONS);
  if (mwType === MW_WEAPON_TYPE.None) return paths;
  const rec = pickWeaponRecord(allWeapons, mwType, weapon ? materialName(weapon) : null, { has, shape: dfWeaponShape(weapon, WEAPONS) });   // MW-D50: a record the archives carry
  if (rec) paths.push(`meshes/${rec.model}`);
  const ammoType = ammoTypeFor(mwType);
  if (ammoType !== MW_WEAPON_TYPE.None && hasAmmo) {
    const ammoRec = pickWeaponRecord(allWeapons, ammoType, null, { has });
    if (ammoRec) paths.push(`meshes/${ammoRec.model}`);
  }
  return paths;
}

/** MW-D51: THE HELD TORCH's mesh paths, for the build's one preload
 *  round - weaponPartPaths' twin. */
export function torchPartPaths({ torch = false, allLights, has = null }) {
  if (!torch) return [];
  const rec = pickTorchRecord(allLights, { has });
  return rec ? [`meshes/${rec.model}`] : [];
}

/** MW-D51: THE HELD TORCH, resolveWeaponParts' twin for Slot_CarriedLeft.
 *  Nerd-Garden-Co: "Morrowind model needs a torch to hold when a torch is
 *  equipped." Daggerfall's lit light is PlayerEntity.LightSource (the
 *  Torch item, lit by use - and Handheld Torches' hand law stows it
 *  when no hand is free); Morrowind's is the carried-left slot, whose
 *  LIGH record is instanced under "Shield Bone" exactly as a shield is
 *  (sPartList's PRT_Shield; npcanimation.cpp's updateParts reads
 *  Slot_CarriedLeft for a Light the same way). The rig without the
 *  bone is REPORTED, not silently swapped (`hasBone` is the same
 *  skeletonHasBone test the weapon's typed bone takes, injectable for
 *  a fixture without the bone). */
export const TORCH_BONE = 'Shield Bone';
/**
 * MWT1 (Nerd-Garden-Co: the Morrowind model's torch "is positioned
 * incorrectly") - THE ATTITUDE A HELD LIGHT IS GIVEN, AND ONLY A LIGHT.
 *
 * The bone was right and the rotation was missing. `SceneUtil::attach`
 * puts ONE PositionAttitudeTransform between the actor's bone and the
 * attached model, and the only rotation it can carry is the caller's
 * `attitude` - which `ActorAnimation::attach` passes for `isLight` ALONE
 * (actoranimation.cpp:97-103) and never for a weapon (:104-105). It is an
 * extra -90 degrees about X, and this port's own reference notes wrote it
 * down at `02-Formats/Morrowind-Rules.md:3228` ("a held light (the torch
 * in the player's left hand) gets an extra -90 deg X rotation passed as
 * attitude") beside the two engine-injected transforms it DID port. The
 * torch hung at Shield Bone unrotated: the right bone, the wrong way up.
 *
 * Rx(-90) row-major, which is the shape `preTransform` already takes for
 * the arrow (`{ a: 3x3, t: 3 }`, applied to the positions before the
 * bone) - the same place in the chain the reference's PAT sits, and the
 * bone carries no "Left" so no mirror intervenes.
 */
export const LIGHT_ATTITUDE = Object.freeze({
  a: Object.freeze([1, 0, 0, 0, 0, 1, 0, -1, 0]),
  t: Object.freeze([0, 0, 0]),
});
export function resolveTorchPart({ torch = false, allLights, find, skeletonBytes, has = null, hasBone = null }) {
  const notes = [];
  const parts = [];
  let torchInfo = null;
  if (!torch) return { parts, torchInfo, notes };
  const rec = pickTorchRecord(allLights, { has });
  if (!rec) { notes.push('torch: your archives carry no carriable Morrowind torch (a LIGH record named torch, with its mesh)'); return { parts, torchInfo, notes }; }
  const path = `meshes/${rec.model}`;
  const arc = find(path);
  if (!arc) { notes.push(`torch: ${path} (${rec.id}) is not in your archives`); return { parts, torchInfo, notes }; }
  const carries = hasBone ? hasBone(TORCH_BONE) : skeletonHasBone(skeletonBytes, TORCH_BONE);
  if (!carries) { notes.push(`torch: this skeleton has no "${TORCH_BONE}" - nowhere to hold it`); return { parts, torchInfo, notes }; }
  parts.push({ slot: 'torch', bones: [TORCH_BONE], bytes: nifBytes(arc, path), preTransform: LIGHT_ATTITUDE });   // MWT1
  torchInfo = { id: rec.id, name: rec.name, model: rec.model, bone: TORCH_BONE, fire: !!rec.fire, attitude: true };
  return { parts, torchInfo, notes };
}

/**
 * HT-WAIST (Nerd-Garden-Co: "Let the lantern item be able to be hung at the waist instead of having to be held"
 * ... "Let it be a separate animated item on movement"): THE LANTERN AT THE WAIST, on the third-person body.
 *
 * Handheld Torches' port-own `Handling.LanternsAtWaist` hangs a lit lantern at the waist instead of the hand
 * (systems/playerTorch.js lanternAtWaist is the one question). Morrowind has no lantern on a belt either - its
 * carried lights ride Slot_CarriedLeft at the Shield Bone, which is MW-D51's torch - so every number here is the
 * port's own and says so:
 *
 *   the RECORD - pickLanternRecord, pickTorchRecord's own shape for a carriable light named lantern;
 *   the BONE   - `Bip01 Pelvis`, which the retail third-person skeleton carries (Weapon Sheathing's vendored
 *                xbase_anim_sh.nif copies its Bip01 chain: the pelvis at (0, 1.8, 76.4) in the actor's Z-up,
 *                +Y-forward, -X-left units - measured with this port's own buildSkeleton / poseSkeleton);
 *   the HOOK   - HIP_LANTERN_HOOK, off the pelvis in those same axes: the RIGHT hip, clear of the one-handed
 *                scabbard that hangs at the left (Bip01 LongBladeOneHand, (-10.8, 7.8, 86.5)) and of the thigh
 *                (Bip01 R Thigh at x 6.6), a little forward, at belt height (the scabbard's own 86.5);
 *   the HANG   - plumb from the hook, not the pelvis's rotation (mwFirstPerson.js hangAffine), times the swing
 *                law (systems/lanternSwing.js) stepped off the body's motion every frame it is drawn;
 *   the RIG    - the third-person body ALONE: the first-person arms have no hip to hang it on, and a lantern at
 *                the waist is exactly the light the arm does NOT hold.
 *
 * It is never hidden by the carried-left rule (a lantern at the waist is in no hand, so a two-hander, a bow or a
 * spell does not put it away) - only by not being lit.
 */
export const HIP_LIGHT_BONE = 'Bip01 Pelvis';
export const HIP_LIGHT_SLOT = 'hiplight';
export const HIP_LANTERN_HOOK = Object.freeze([14, 5, 9.5]);
/** The hang's rest attitude - and the portrait's: the figure stands still, so its lantern hangs straight down
 *  (the world frame writes the swing back into the hang before it next poses; the picture stays deterministic). */
const PLUMB = Object.freeze([1, 0, 0, 0, 1, 0, 0, 0, 1]);
export function hipLanternPartPaths({ hipLight = false, allLights, has = null }) {
  if (!hipLight) return [];
  const rec = pickLanternRecord(allLights, { has });
  return rec ? [`meshes/${rec.model}`] : [];
}
export function resolveHipLanternPart({ hipLight = false, allLights, find, skeletonBytes, has = null, hasBone = null }) {
  const notes = [];
  const parts = [];
  let hipInfo = null;
  if (!hipLight) return { parts, hipInfo, notes };
  const rec = pickLanternRecord(allLights, { has });
  if (!rec) { notes.push('hiplight: your archives carry no carriable Morrowind lantern (a LIGH record named lantern, with its mesh)'); return { parts, hipInfo, notes }; }
  const path = `meshes/${rec.model}`;
  const arc = find(path);
  if (!arc) { notes.push(`hiplight: ${path} (${rec.id}) is not in your archives`); return { parts, hipInfo, notes }; }
  const carries = hasBone ? hasBone(HIP_LIGHT_BONE) : skeletonHasBone(skeletonBytes, HIP_LIGHT_BONE);
  if (!carries) { notes.push(`hiplight: this skeleton has no "${HIP_LIGHT_BONE}" - nowhere to hang it`); return { parts, hipInfo, notes }; }
  // The hang is the part's own: the swing writes `rot` each frame, the bind fills the hook and the anchor.
  const hang = { rot: Float32Array.from(PLUMB), hookLocal: null, anchor: null };
  parts.push({ slot: HIP_LIGHT_SLOT, bones: [HIP_LIGHT_BONE], bytes: nifBytes(arc, path), hang });
  hipInfo = { id: rec.id, name: rec.name, model: rec.model, bone: HIP_LIGHT_BONE, fire: !!rec.fire };
  return { parts, hipInfo, notes };
}
/** HT-WAIST: a bound hip lantern's hook and anchor, measured once on the assembly it hangs from. Answers the hang
 *  (null when none is bound). */
export function hangHipLight(arm) {
  const piece = arm?.pieces?.find((p) => p.slot === HIP_LIGHT_SLOT && p.hang);
  if (!piece) return null;
  const hang = piece.hang;
  hang.hookLocal = hookOnBone(arm, HIP_LIGHT_BONE, HIP_LANTERN_HOOK) ?? [...HIP_LANTERN_HOOK];
  hangAnchor(arm.pieces, hang);
  return hang;
}

/** MW-CLOAK1: THE CLOAK'S FITS on a third-person assembly (formats/morrowind/mwCloakFit.js) - the cloak eased back over every
 *  piece whose slot `underSlots` names (the body's skin parts and what it wears; null: the cloak is fitted already, as
 *  on a weapon swap), held over CLOAK_FIT_POSES; then each holster bone's pieces against it, slung gear over it and hip
 *  gear pitched under it; and (AUDIT MW-CLOAK) the gear tied to the cloak, every pose after (the assembly's afterPose).
 *  A beast's TAIL and a carried SHIELD are no part of what the cloak covers - each swings on its own through the pose,
 *  and a bulge fitted at rest round either would stand where it no longer is. A body with no cloak answers nulls and
 *  is not touched. Answers `{ cloak, gear, follow, notes }`. */
export function fitThirdPersonCloak(arm, underSlots) {
  const isCloak = (p) => isCloakSlot(p.slot);
  const isGear = (p) => HOLSTER_SLOTS.includes(p.slot);
  const covered = (slot) => underSlots.has(slot) && slot !== 'tail' && !/^shield\b/.test(slot);
  const cloak = underSlots ? fitCloakOver(arm, { isCloak, isUnder: (p) => covered(p.slot) }) : null;
  const gear = fitStowedGear(arm, { isCloak, isGear });
  const follow = followCloak(arm, { isCloak, isGear });
  const notes = (gear ?? []).filter((r) => r.how === 'unresolved').map((r) => (r.slung
    ? `holster @ ${r.bone}: over the cloak it would hang more than ${SLUNG_MOVE_LIMIT} units off the back - it hangs as it was`
    : `holster @ ${r.bone}: no pitch within ${HIP_PITCH_LIMIT} degrees keeps it in front of the cloak - it hangs as it was`));
  if (cloak?.deep) notes.push(`cloak: something under it stands more than ${CLOAK_PUSH_LIMIT} units through it (${cloak.deep} points) - left through, not chased`);
  return { cloak, gear, follow, notes };
}

/** MW-D50: the archives' DIRECTORY - "is this path in any attached
 *  .bsa" - the one question pickWeaponRecord asks of them. Not
 *  findLoaded: that one throws for a path known but not yet read
 *  (MW-LOAD's guard), and a candidate's presence is asked BEFORE the
 *  preload that reads it. */
export const archiveHas = (archives) => (p) => (archives ?? []).some((a) => a.has(p));

/** MW-D50: said ONCE per reason, on the console, beside the card. A
 *  bow that resolves with ammunition in the pack and no arrow on it is
 *  a fault the player sees from the chair and could not name - the
 *  card's note is the same sentence, but the card is a menu away. */

const saidArrow = new Set();
function sayNoArrow(notes) {
  const why = notes.filter((n) => n.startsWith('arrow')).join('; ') || 'no reason recorded';
  if (saidArrow.has(why)) return;
  saidArrow.add(why);
  console.warn(`[mw] the bow carries no arrow - ${why}`);
}

export { PLUMB, sayNoArrow };
