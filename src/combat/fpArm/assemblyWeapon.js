// The rig assembly's text, moved verbatim out of src/combat/fpArm.js (its lines 1695-1924); fpArm.js re-exports
// what it exported, so every importer reads the same names. Imports and the closing export list are the move's own.
import { GUARD } from '../twoHands/handsLaw.js';
import { counterpartName, mirrorPlan } from '../twoHands/mirrorRig.js';
import { GRAPH_ROOT } from '../../formats/morrowind/mwSkin.js';
import { nodeTransformOf } from '../../formats/morrowind/mwCharacter.js';
import { ARROW_FALLBACK_NODE, MW_WEAPON_TYPE, ammoTypeFor,
  arrowAttachBone, dfWeaponShape, dfWeaponToMw, pickWeaponRecord,
  placeAtBone, weaponAttachBone } from '../../formats/morrowind/mwFirstPerson.js';
import { PART_BONES } from '../../formats/morrowind/mwNpc.js';
import { WEAPONS } from '../../characters/weapons.js';
import { materialName } from '../../systems/item/itemInfo.js';
import { FP_FIELD_OF_VIEW, parseNifOnce } from './assemblyLens.js';
import { nifBytes, skeletonHasBone } from './assemblyLoad.js';
import { sayNoArrow } from './assemblyParts.js';

/** TWO-HANDS: the node the LEFT hand's weapon hangs on - Morrowind's own, the bow's
 *  (WEAPON_ATTACH_BONE's MarksmanBow row). Rule 13 mirrors every part on a node whose name holds "Left" (attach.cpp's
 *  substring test - the bow is "the sword's own mesh with X negated", Morrowind-Rules.md section 8), so a sword hung
 *  here is the right hand's sword in the mirror, which is what a second hand holds. */
export const OFF_WEAPON_BONE = weaponAttachBone(MW_WEAPON_TYPE.MarksmanBow);
/**
 * THE PAIR'S GUARD ON THE BODY, sized as the sprite lane sizes it (handsLaw.js GUARD) - a share of the
 * arms' own picture, taken as the angle at the eye (FP_FIELD_OF_VIEW's height) and carried to the shoulder by the arm's
 * own proportions at rest (pairGuardDip). A hand that holds a blade drops GUARD.LOWER of THAT BLADE'S OWN height on the
 * picture (TWO-HANDS AUDIT 2: the sprite lane lowers a pair's weapon by LOWER of its drawn height - Nerd-Garden-Co: "the other weapon
 * in hand should lower slightly" - and the fists' nine pixels, which the first cut gave the 3D pair, "did not read" on a
 * weapon; guardLensDrop, measured once per bound blade); a hand that holds none, the fists' GUARD.DOWN design pixels of
 * DFU's 200-high surface (combat/climbHands.js NATIVE_H) - GUARD_LENS_DROP. No number about any skeleton or weapon: each
 * angle is read off the rig and the blade it holds.
 */
const GUARD_SURFACE_H = 200;
export const GUARD_LENS_DROP = Math.atan((GUARD.DOWN / GUARD_SURFACE_H) * 2 * Math.tan(FP_FIELD_OF_VIEW / 2));
/**
 * a blade's height ON the arms' picture, in the lens's tangent units (the whole picture is
 * 2 tan(FP_FIELD_OF_VIEW / 2) high, as the sprite's surface is its 200 design pixels): rigid piece `p`'s vertices placed
 * on the RIGHT hand's bone at the pose `mats` (the left blade on the Weapon Bone, its own bone's counterpart, unmirrored -
 * a pair at rest holds the left arm as the right's mirror, which stands its blade exactly as tall), seen from the eye
 * (`cameraRef`: the arms' lens looks down the rig's +Y, +Z up), and only as far as the picture shows it - the sprite
 * lane's `h`, the drawn weapon's height, on the 3D body. 0 where none of it is on the picture.
 */
export function bladePictureHeight(arm, mats, cameraRef, p) {
  const eye = mats?.get(cameraRef)?.t;
  if (!eye || !p?.source || p.attachRef == null || !arm?.skeleton) return 0;
  const sk = arm.skeleton;
  const bone = p.slot === 'offweapon' ? sk.byName.get(counterpartName(sk.nodes.get(p.attachRef)?.name)) : p.attachRef;
  const at = bone != null ? mats.get(bone) : null;
  if (!at) return 0;
  const v = placeAtBone(p.source, at, false, undefined, p.boneOffset);
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < v.length; i += 3) {
    const ahead = v[i + 1] - eye[1];
    if (!(ahead > 1e-6)) continue;
    const up = (v[i + 2] - eye[2]) / ahead;
    if (up < lo) lo = up;
    if (up > hi) hi = up;
  }
  const edge = Math.tan(FP_FIELD_OF_VIEW / 2);
  const shown = Math.min(hi, edge) - Math.max(lo, -edge);
  return shown > 0 ? shown : 0;
}
/** the drop on the picture, in radians at the eye, of a hand holding piece `p` at full guard - LOWER of
 *  the blade's own height (bladePictureHeight), or the fists' GUARD_LENS_DROP for a hand that holds none. */
export function guardLensDrop(arm, mats, cameraRef, p) {
  const h = p ? bladePictureHeight(arm, mats, cameraRef, p) : 0;
  return h > 0 ? Math.atan(GUARD.LOWER * h) : GUARD_LENS_DROP;
}
/**
 * The angle each arm turns down at its shoulder at full guard (combat/twoHands/mirrorRig.js `dip`): its drop on the picture
 * (`drop`, per side - guardLensDrop) times the eye's distance to the wrist over the shoulder's - a small turn at the
 * shoulder moves the wrist that many times farther than the same turn at the eye would, so on the picture the hand drops
 * `drop`. Read at the build's rest pose (`mats`, the idle's first frame), per side; the body takes the same angles (one
 * body, one guard). Zeros where a bone is missing.
 */
export function pairGuardDip(arm, cameraRef, mats = arm?.mats, drop = { L: GUARD_LENS_DROP, R: GUARD_LENS_DROP }) {
  const plan = arm?.skeleton && mats && arm.fns ? mirrorPlan(arm.skeleton, GRAPH_ROOT, arm.fns.skelMats) : null;
  const eye = mats?.get(cameraRef)?.t;
  const side = (s) => {
    const sh = plan?.uppers?.[s] != null ? mats.get(plan.uppers[s])?.t : null, wr = plan?.hands?.[s] != null ? mats.get(plan.hands[s])?.t : null;
    if (!eye || !sh || !wr) return 0;
    const reach = Math.hypot(wr[0] - sh[0], wr[1] - sh[1], wr[2] - sh[2]);
    return reach > 1e-6 ? drop[s] * Math.hypot(wr[0] - eye[0], wr[1] - eye[1], wr[2] - eye[2]) / reach : 0;
  };
  return { L: side('L'), R: side('R') };
}
/** A weapon slot's note when the skeleton has no node to hang it on, and when a swap to it fails - the right hand's
 *  sentences, the left hand's too (TWO-HANDS: one sentence, two slots). */
const noBoneNote = (slot, bone, what) => `${slot}: this skeleton has no "${bone}" bone to hang ${what} on`;
const swapFailedNote = (slot, msg) => `${slot}: the swap to this weapon failed - ${msg}`;
/**
 * THE LEFT HAND'S WEAPON - the same record, the same mesh and the same door the right hand's takes
 * (resolveWeaponParts: the port's own models, Morrowind's records by type, material and shape), hung on the left hand's
 * node in a part of its own slot ('offweapon'). No arrow: a pair is two melee weapons (combat/twoHands/handsLaw.js DUAL_TYPES).
 * The node is asked of the skeleton AS ASSEMBLED (`hasBone`, as the holster asks - TWO-HANDS AUDIT): retail's carry no
 * Weapon Bone Left in their bytes, and the player's rigs are given one made by the mirror from their own Weapon Bone
 * (assembleFirstPersonArm's `offWeaponBone`, combat/twoHands/mirrorRig.js offWeaponBoneAddon). Without `hasBone` the bytes are
 * asked. A skeleton that has none even so draws no second weapon and says so - a sword hung anywhere else would hang
 * unmirrored, the wrong way round in the hand.
 */
export function resolveOffWeaponParts({ weapon, allWeapons, find, skeletonBytes, has = null, hasBone = null }) {
  if (!weapon) return { parts: [], info: null, notes: [] };
  const r = resolveWeaponParts({ weapon, hasAmmo: false, allWeapons, find, skeletonBytes, has });
  const main = r.parts.find((p) => p.slot === 'weapon');
  const notes = r.notes.filter((n) => /^weapon[ :@]/.test(n)).map((n) => n.replace(/^weapon/, 'offweapon'));
  if (!main) return { parts: [], info: null, notes };
  const carries = hasBone ? hasBone(OFF_WEAPON_BONE) : skeletonHasBone(skeletonBytes, OFF_WEAPON_BONE);
  if (!carries) {
    return { parts: [], info: null, notes: [...notes, noBoneNote('offweapon', OFF_WEAPON_BONE, r.weaponInfo?.name ?? main.slot)] };
  }
  return { parts: [{ slot: 'offweapon', bones: [OFF_WEAPON_BONE], bytes: main.bytes }], info: { ...r.weaponInfo, bone: OFF_WEAPON_BONE }, notes };
}

export function resolveWeaponParts({ weapon, hasAmmo = false, allWeapons, find, skeletonBytes, has = null }) {
  const notes = [];
  const parts = [];
  let weaponInfo = null;
  let arrowInfo = null;
  const mwType = dfWeaponToMw(weapon, WEAPONS);
  if (mwType !== MW_WEAPON_TYPE.None) {
    const rec = pickWeaponRecord(allWeapons, mwType, weapon ? materialName(weapon) : null, { has, shape: dfWeaponShape(weapon, WEAPONS) });   // MW-D38; MW-D50: a record the archives carry
    if (!rec) {
      notes.push(`weapon: your archives carry no unenchanted Morrowind weapon of type ${mwType}`);
    } else {
      const path = `meshes/${rec.model}`;
      const arc = find(path);
      if (!arc) notes.push(`weapon: ${path} (${rec.id}) is not in your archives`);
      else {
        // the TYPED bone only when the rig CARRIES it - the
        // reference starts from sPartList's "Weapon Bone" and switches
        // to the type's own mAttachBone only `if (found != nodeMap
        // .end())` (npcanimation.cpp:787-795). A rig without "Weapon
        // Bone Left" hangs the bow on "Weapon Bone" rather than
        // dropping it.
        const typed = weaponAttachBone(mwType);
        const bone = typed === 'Weapon Bone' || skeletonHasBone(skeletonBytes, typed)
          ? typed : 'Weapon Bone';
        const weaponBytes = nifBytes(arc, path);
        parts.push({ slot: 'weapon', bones: [bone], bytes: weaponBytes });
        weaponInfo = { id: rec.id, name: rec.name, model: rec.model, type: mwType, bone,
          // the record's own attack speed (character.cpp:1326).
          speed: rec.speed || 1 };

        // MW-D16 / RULE 24's ARROW. A drawn bow with no round on it is
        // what the port has been drawing; the reference instances the
        // AMMUNITION SLOT's model under getArrowBone() at the
        // "shoot attach" key.
        const ammoType = ammoTypeFor(mwType);
        if (ammoType !== MW_WEAPON_TYPE.None && hasAmmo) {
          const ammoRec = pickWeaponRecord(allWeapons, ammoType, null, { has });   // MW-D50
          if (!ammoRec) {
            notes.push(`arrow: your archives carry no unenchanted Morrowind ammunition of type ${ammoType}`);
          } else {
            const ammoPath = `meshes/${ammoRec.model}`;
            const ammoArc = find(ammoPath);
            if (!ammoArc) notes.push(`arrow: ${ammoPath} (${ammoRec.id}) is not in your archives`);
            else {
              // getArrowBone's two branches. The ACTOR's own bone
              // first; failing that, a node named "ArrowBone" inside
              // the WEAPON's mesh - which brings the weapon's whole
              // transform chain, and its MIRROR, along with it.
              const skelBone = arrowAttachBone(mwType);
              const onActor = skelBone && skeletonHasBone(skeletonBytes, skelBone);
              let pre = null;
              let preClip = null;
              let arrowBone = skelBone;
              if (!onActor) {
                const weaponNif = parseNifOnce(weaponBytes);
                pre = nodeTransformOf(weaponNif, ARROW_FALLBACK_NODE);
                arrowBone = pre ? bone : null;
                // and the node MOVES - the bow's own clock carries the ArrowBone from the quiver to the
                // string and back (formats/morrowind/mwPartClock.js). `pre` is its rest; the clock poses it each frame.
                if (pre) preClip = { nif: weaponNif, node: ARROW_FALLBACK_NODE };
              }
              if (!arrowBone) {
                notes.push(`arrow: neither this skeleton's "${skelBone}" bone nor an `
                  + `"${ARROW_FALLBACK_NODE}" node in ${weaponInfo.model} - nowhere to put it`);
              } else {
                parts.push({
                  // `ammo` marks the one part attachArrow
                  // instances BARE - no BoneOffset of its own
                  // (weaponanimation.cpp:87-93, getInstance direct).
                  slot: 'arrow', bones: [arrowBone], bytes: nifBytes(ammoArc, ammoPath), preTransform: pre, preClip,
                  ammo: true,
                });
                arrowInfo = {
                  id: ammoRec.id, name: ammoRec.name, model: ammoRec.model, type: ammoType,
                  bone: arrowBone, viaWeaponMesh: !onActor,
                };
              }
            }
          }
        }
      }
    }
  } else if (weapon) {
    notes.push('weapon: Morrowind has no weapon type for what you are holding');
  }
  // ammunition in the pack, a weapon that takes it, and no
  // arrow resolved - say so where the player can read it.
  if (hasAmmo && weaponInfo && ammoTypeFor(mwType) !== MW_WEAPON_TYPE.None && !arrowInfo) sayNoArrow(notes);
  return { mwType, parts, weaponInfo, arrowInfo, notes };
}

/** THE BODY FILES A WORN MODEL SKINNED FROM THE BODY TAKES TO THE BINDER - the player's own third-person
 *  skin parts (`rows`, playerBodyRows) for the slots it is skinned from (`skinFrom`), SHADOWED OR NOT (the cuirass
 *  hides the very chest it copies; hidden is not drawn, and the skin is still the body's). Nothing for a retail add,
 *  nor for a model the port ships skinned (the steel plate, MW-STEEL4). */
export function ownBodyPaths(add, rows) {
  return (add.skinFrom ?? []).flatMap((slot) => rows
    .filter((r) => r.record && r.slot === slot).map((r) => ({ slot, path: `meshes/${r.record.model}` })));
}

/** ...and what the binder takes beside the add's own mesh: those bodies' bytes out of the loaded archives, and the part
 *  it is fitted onto (MW-BRIG3 `fitTo`). Nothing at all for an add that is not skinned from the body. */
export function ownBodyPart(add, rows, find) {
  if (!add.skinFrom) return {};
  return {
    skinFrom: ownBodyPaths(add, rows).map((b) => ({ slot: b.slot, bytes: nifBytes(find(b.path), b.path) })).filter((b) => b.bytes),
    fitTo: add.fitTo ?? null,
  };
}

/** a worn add that covers the head and the hair it hid - a helm's head or hair part, or an add
 *  that hides them from a part of its own, a townsperson's hood (`hides`). */
const capsHead = (a) => a.partName === 'head' || a.partName === 'hair' || (a.hides ?? []).some((h) => h === 'head' || h === 'hair');

/**
 * HEAD-HELD (FIELD BUGS "morrowind NPCs missing heads" - Boistun, a knight in iron, a nub of neck at his
 * collar): THE SKIN ROWS A HELM HID AND NEVER COVERED. composeWornArmor hides the head and the hair a helm takes
 * (worn.shadows) before the helm's own mesh is read or bound, and a helm that bound nothing - its mesh not in the
 * archives, no shape its bone takes, a parse that threw: each only a note - left the neck alone above the collar. A worn
 * add whose part is the head's or the hair's covers them only if a piece of it bound (`pieces`, the assembly's); when
 * none did, the rows they hid come back - the never-traps law, "every miss is a note and the skin stands". MW-FOLK1:
 * and so does an add that HIDES them from another part - a townsperson's hooded outfit, whose hood is no head or hair
 * part but hides the hair under it (`hides`): it covers them as a helm does, once a piece of it bound. Never the
 * wolf's (its hair is its head's own law, WEREWOLF1). Rows in the skin rows' shape ({ slot, bones, model }).
 */
export function bareHeadRows(rows, worn, pieces, werewolf = false) {
  if (werewolf) return [];
  const hidden = ['head', 'hair'].filter((slot) => (worn?.shadows ?? []).includes(slot));
  if (!hidden.length) return [];
  const caps = new Set((worn?.adds ?? []).filter(capsHead).map((a) => a.slot));
  if ((pieces ?? []).some((p) => caps.has(p.slot))) return [];
  return (rows ?? []).filter((r) => r.record && hidden.includes(r.slot)).map((r) => ({ slot: r.slot, bones: PART_BONES[r.slot] ?? [], model: r.record.model }));
}

export { capsHead, swapFailedNote };
