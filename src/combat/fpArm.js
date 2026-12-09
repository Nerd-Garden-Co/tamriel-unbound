// MW-D8: THE MORROWIND FIRST-PERSON ARM, IN THE GAME.
//
// Seven stages of this arc shipped diagnostics and nothing touched the
// game. This is the wire. It owns no rules: every rule it applies is
// already ported and pinned in src/formats/morrowind/mwFirstPerson.js and
// src/formats/morrowind/mwAnim.js, and this file IMPORTS them rather than
// restating them. That is deliberate - MW7 failed by carrying a second
// port of one rule, and two copies of a rule drift.
//
// WHAT IT DRAWS, as of MW-D12: a TEXTURED pair of arms with the equipped
// weapon in hand, playing the stance the drawn weapon composes (rule 9),
// looping it the number of times rule 10's dice say, and running the
// equip / wind-up / release / follow / unequip sections of the weapon's
// own long group as the game asks for them. The scope boundary this note
// used to draw has moved; what is still outside it is in the STATUS
// block, which is the one list.
//
// HOW IT DRAWS, and why this needs no renderer change at all: the port
// has ALREADY shipped a first-person pass. renderCharacterSprite
// (render/renderer/constructorWorld.js:"this._perfOpen = false;   //") binds an offscreen target with its OWN depth
// renderbuffer, clears colour AND depth, swaps the frame's proj/view for
// ones the caller supplies, draws, and restores; drawScreenOverlayQuad
// (:987) composites it fullscreen with an alpha cut and no depth test.
// Two recorded rules fall out of that technique for free:
//
//   rule 29 - the first-person subtree renders with its OWN field of
//     view (60 degrees by default). We hand renderCharacterSprite its
//     own perspective, which is what the proj/view swap is for.
//   rule 52 - first person gets a bin whose draw CLEARS DEPTH first, so
//     the arms are never clipped by the world. Here that is structural
//     rather than emulated: no world geometry is ever drawn into that
//     framebuffer, so there is nothing to be clipped by.
//
// MW-D10: the framing constants this pass USED to borrow from the voxel
// viewmodel (render/characterSprite.js:"No consumer; kept") are gone with the mapper
// that needed them. Rule 54 places the camera inside the rig, so there
// is no distance to push, no drop to apply and no scale to solve - and
// the viewmodel's two hard-won laws do not transfer either: its camera
// looks level because ITS pitch is an animation channel, where this one
// takes the player's pitch through the neck the reference rotates.

import { lookAt, multiply, ortho, perspective, transformPoint, trs, wrapAngle } from '../world/mat4.js';
import { ClimbPose, POSE } from '../player/climb/climbPose.js';   // CLIMB6: the climb's limbs, in the world; TWO-HANDS: its limb law (LIMB_TAU) eases the mirror's compositions
import { runWeightStep, runPhaseFollow, pumpTarget3D, RUN_3D, mirrorStrike, guardStep } from './twoHands/handsLaw.js';
import { strikingSide, mirrorPlan } from './twoHands/mirrorRig.js';
import { climbRequestToRig, climbRequestToFirstPerson } from './climbRig.js';   // CLIMB6: ...and in each rig's space
import { seatRequestFor, seatedCamera, saddleRequestFor } from '../player/seatPose.js';   // CARDS2b: the seat in the rig's space; WAGONS3: and the body still on it; COATS3D: and astride
import { fieldOfView } from '../ui/viewSettings.js';   // CLIMB6: the world lens the arm's hands are matched to
import { MW_ARM_PIXEL, CHAR_SPRITE_RT_SIZE } from '../render/renderer.js';
import {
  sampleTrack, resetClip, advanceClip, getTextKeyTime, getStartTime,
} from '../formats/morrowind/mwAnim.js';
import { GRAPH_ROOT } from '../formats/morrowind/mwSkin.js';
import { parseNif } from '../formats/morrowind/mwNifFile.js';
import { flattenNif } from '../formats/morrowind/mwNifMesh.js';
import { poseAssembly, armPieceRows, clipUnionBounds, bindPartsInto,
  dfWeaponToMw, dfWeaponShape, pickWeaponRecord, MW_WEAPON_TYPE,
  reloadsItself, shootsRatherThanSwings, composeStanceGroup,
  composeWeaponGroup, mwAttackType, attackKeys, MW_SHOOT_ATTACK,
  strikeReversed, weaponShortGroup, calculateWindUp, EQUIP_KEYS,
  UNEQUIP_KEYS, isRealWeapon, aimingFactor, pickAnimSource,
  anySourceHasGroup, sneakOffset, pickTorchRecord, overlayTracks, blendMaskBones,
  overlaySampler, pickLanternRecord, MW_UNITS_PER_METER, meshBounds,
  movementAnimState, composeMovementGroup, MOVEMENT_FALLBACK_SPEED,
  turnAnimSpeed, jumpAnimState, sourcesKeyTime,
  sourceVelocityOf, posePartClocks, WEAPON_CLASS, MW_WEAPON_CLASS } from '../formats/morrowind/mwFirstPerson.js';
import { appStorage } from '../systems/appStorage.js';   // DA1: the storage seam
import { drawRigSpriteBox } from '../render/characterSprite.js';
import { WEAPONS } from '../characters/weapons.js';
import { materialName } from '../systems/item/itemInfo.js';
import { mwArmorRecords, mwClothingRecord, CLOTHING_NAME } from '../formats/morrowind/mwItemMap.js';
import { getPref } from '../systems/uiPrefs.js';   // MW-STEEL1: the Steel Helm switch, read where the worn set is composed
import { wrapModes } from '../formats/morrowind/mwTexture.js';
import { fpLightingOn } from './fpsWeapon.js';   // NGC-P: the first-person lighting switch, shared with the classic sprite it stands in for
import { resolveHolsterParts, holsterPartPaths, holsterHidden, HOLSTER_SLOTS } from '../systems/weaponSheathing.js';
import { ownCloakFor } from '../characters/ownModels/ownClothingModels.js';
// MAP3: THE HELD SHEET - the pose deltas over the idle, the paper piece
// the hands hold, and where its corners land on the composite
import { deltaTracks, heldSampler, paperPiece, refreshPaperSource, projectPaperCorners, normaliseHeldPose, HELD_POSE_DEFAULT } from './heldPose.js';
import { createLanternSwing, stepLanternSwing, lanternSwingMatrix } from '../systems/lanternSwing.js';   // HT-WAIST: the one swing law both bodies feed
import { createVfx, vfxCapacity, vfxTextures } from '../formats/morrowind/mwVfx.js';
import { createVfxGpu } from '../render/vfxGpu.js';   // MW-SPELLFX1: an effect's streams on the GPU
import { validCastRate } from '../systems/castSpeed.js';   // CAST-SPEED: the rate a cast is handed, made safe
import { fadeFor, clampRate, blendTracks, blendSampler, maskTracks, maskSampler, addTracks, addSampler } from './animFeel.js';
import { createFootLock, stepThirdFeet } from './footLock.js';   // FEEL-GUIDE 5.3: the planted foot held where it landed
import { skinLayout, skinSamePieces, packSkinStream, writeSkinPalette, skinnedVertex, restreamMovedRows } from '../formats/morrowind/mwGpuSkin.js';   // MWNPC1: the third body's skin, on the GPU
import { glowUnit } from '../render/weaponGlowGlsl.js';   // WEAPON-GLOW1: the glow's unit off the lens's rows - a leaf
import { CARRIED_SLOTS, FP_FIELD_OF_VIEW, FP_IDLE_BASE, FP_IDLE_LOOPS, FP_IDLE_SNEAK,
  HIP_LIGHT_SLOT, ITEM_ICON_CACHE, NIF_TO_PASS, PLUMB, TORCH_GROUP, UPPER_BODY,
  UPPER_BODY_NAME, VFX_HAND_BONES, accurateAiming, acquireCharacterTexture,
  adoptMemoGeneration, animWeaponType, archiveHas, armBonesInBody, armReach, blowRate,
  buildFpArm, carriedLeftVisible, clipCompletion, clothingColourOf, collectArmTextures,
  findLoaded, firstPersonEye, fitThirdPersonCloak, foldRangeBoxes, fpFrameWindow,
  fpWeaponKey, frustum, gpuSkinOn, guardLensDrop, hangHipLight, hipLanternPartPaths,
  iconFrame, idleBaseFor, loadFromArchives, loadMwEffectMesh, loadMwEffectTextures,
  memoGenOf, mountFrame, mwSpellPlan, packFpArm, pairGuardDip, parseNifOnce, pieceLanes,
  portraitWindow, preloadArmTextures, prepareClothingColours, releaseCharacterTexture,
  releaseSkip, resolveHipLanternPart, resolveOffWeaponParts, resolveTorchPart,
  resolveWeaponParts, spellAttackType, spriteBoxUnion, stepRigEffects, strideOppositeTime,
  swapFailedNote, texturesUnread, torchPartPaths, visibleRangeBounds, weaponPartPaths,
  weaponRestSide, wornEquipKeyOf } from './fpArm/assembly.js';
export { BLOW_LEFT_MIN, BLOW_RATE_MAX, BLOW_RATE_MIN, CARRIED_SLOTS, FP_CLIP_PATH,
  FP_FIELD_OF_VIEW, FP_FLOATS, FP_IDLE_BASE, FP_IDLE_LOOPS, FP_IDLE_SNEAK, GUARD_LENS_DROP,
  HIP_LANTERN_HOOK, HIP_LIGHT_BONE, HIP_LIGHT_SLOT, LIGHT_ATTITUDE, MEASURE_LANES,
  NIF_COPY_CAP, NIF_TO_PASS, OFF_WEAPON_BONE, TORCH_BONE, TORCH_GROUP, UPPER_BODY,
  UPPER_BODY_NAME, VFX_HAND_BONES, WOLFSKIN, WOLFSKIN_1ST, _memoEntryCount, accurateAiming,
  acquireCharacterTexture, animWeaponType, archiveHas, armBonesInBody, armReach,
  armRecordsOf, bareHeadRows, bladePictureHeight, blowRate, buildFpArm, carriedLeftVisible,
  clipCompletion, collectArmTextures, effectPlacement, esmDiagnosis, esmLoadOrder,
  firstPersonEye, fitThirdPersonCloak, foldRangeBoxes, fpFrameWindow, fpSkeletonPath,
  fpWeaponKey, frustum, gpuSkinOn, guardLensDrop, hangHipLight, hasAmmoFor,
  hasDaggerfallArrows, headBounds, headFrame, headPortrait, headPortraitModel,
  hipLanternPartPaths, iconFrame, idleBaseFor, inLanes, loadMwEffectMesh,
  loadMwEffectTextures, matchFaceFor, mountFrame, mwSpellPlan, mwVisualModel, nifBytes,
  nifParseCount, ownBodyPart, ownBodyPaths, packFpArm, pairGuardDip, pieceLanes,
  portraitWindow, releaseCharacterTexture, releaseSkip, resolveHipLanternPart,
  resolveOffWeaponParts, resolveTorchPart, resolveWeaponParts, rigPointToBody,
  spellAttackType, spriteBoxUnion, stepRigEffects, strideOppositeTime, torchPartPaths,
  tpSkeletonPath, visibleRangeBounds, weaponPartPaths, weaponRestSide, wornEquipKeyOf,
  wornVerdicts } from './fpArm/assembly.js';

/**
 * IG4/IG5 (Nerd-Garden-Co). A DECLARED DIVERGENCE, and it is the
 * OWNER'S. The reference DESIGNS the arms to trail the look -
 * rotateFactor is 0.75 at rest (npcanimation.cpp:719), so a quarter of
 * every glance moves the arms AGAINST it, and the first-person offset
 * hits the lens twice against the neck's once (camera.cpp:149-157), so
 * the sneak sink and the head bob slide them against the view too. The
 * port measured itself AT that law (the probe read the lag at 0.26 of
 * the look against the reference's 0.25) and Nerd-Garden-Co rejected the design
 * itself. IG5 tried a tilt (an under-rotated draw lens) whose direction
 * came out INVERTED on the played screen, and Nerd-Garden-Co closed the question
 * (IG6): "just make it where it follows the screen. Just like classic
 * daggerfall." So the shipped mode is the pure glue - aim 1 in the pose
 * (the reference's own aiming value, npcanimation.cpp:714-718), the
 * offset zeroed at both applications, the lens taking the whole look -
 * whose image is INVARIANT under pitch: the arms are fixed to the
 * screen exactly as the classic sprite is. The Morrowind feel stays in
 * the rig (setFollowCamera - the card's switch for it left at MWA4), and
 * the probe's law layers measure it with the flag OFF.
 */
// KEY BUMPED (IG6b): the v1 key ('dagger.mwArmsFollowCamera') can hold
// an ACCIDENTAL off - the toggle's first label named the mode you were
// IN ("Arms: follow the camera"), which reads as "click to enable", and
// one natural click switched the clicker to Morrowind look-lag and
// PERSISTED it. That stored off then overrode every later default and
// made the fixes look unshipped on the owner's own machine. The bump
// abandons the old value so every player lands back on the fixed
// default; the action-named button re-persists a deliberate choice
// under the new key.
// BUMPED AGAIN (MWA4): the assets card keeps Attach and Remove alone, so
// the look-lag button is gone - and a stored look-lag would be a mode no
// player can leave. The bump lands everyone on the fixed default.
const FOLLOW_CAMERA_KEY = 'dagger.mwArmsFollowCamera3';
/** WW1: a screen-space transform over the arms' composite, or null - set per frame by the rig from the weapon widget. */
let screenTransform = null;
// DA1: through the storage seam, not localStorage directly - the pin
// in test/systems/save/filestorage.test.js caught this landing bare on the merge,
// which would have split the toggle out of the desktop app's file
// store (the seam's whole reason). First firing of that pin, one
// merge after it was written.
function readFollowCamera() {
  try { return (appStorage()?.getItem(FOLLOW_CAMERA_KEY) ?? 'true') !== 'false'; }
  catch { return true; }
}

/**
 * THE LIVE ARM. One per game, module-level, because there is one player.
 *
 * active() is the whole safety story and every term earns its place: an
 * unbuilt arm, a missing GPU mesh, a host that forgot the camera dep, or
 * a clip that refused all answer FALSE, and weaponRig's branch then
 * falls straight through to the classic sprite. MWFIX2's failure was an
 * active() that stayed true when the group lookup returned null, so the
 * player got a frozen bind-pose arm where the sprite had been correct. A
 * frozen arm is not a reachable state here; the sprite is.
 */
export function createFpArm() {
  let renderer = null;
  let camera = null;
  let built = null;
  const listeners = new Set();   // MW-D36
  // MW-SPELLFX1: THE CASTING HANDS' GLOW - VFX_Hands on both hands, one running effect per hand, each on the view it
  // was cast in (`first` the arm, `third` the body) and the mesh it hangs on
  const castFx = [];
  let castFxGen = 0;   // bumped by a teardown: a glow still loading lands dead
  let pendingWorn = null;        // PX25: the worn table that arrived mid-build
  let pendingWerewolf = null;    // WEREWOLF1: the form that arrived mid-build
  let pendingVampire = null;     // PORTRAIT3D: the curse's face that arrived mid-build
  let pendingWeapon = null;      // PX26: the hand that arrived mid-build
  let pendingTorch = null;       // MW-D51: the light that arrived mid-build
  let pendingBuild = null;       // AUDIT MW-TORCH F6: the BUILD that arrived mid-build - an identity (a load over a load) is not dropped
  let buildingOpts = null;       // MW-EARLY: the opts of the build in flight - whom it is building for, before anything stands
  let buildGen = 0;              // AUDIT MW-TORCH F7: bumped by unload(); a build that lands after it is discarded, never installed over the unload
  let mesh = null;
  let packed = null;
  let reason = 'not built';
  let frames = 0;
  let busy = false;
  // MW-D19: the equip identity this arm currently wears, and the deps
  // seam it was built through - the swap resolves through the same one.
  let wornKey = null;
  let buildDeps = null;
  // MW-D32: what the body last dressed in, and the opts to dress it
  // again. The equip table is read every frame by weaponRig; when the
  // worn list changes the rig rebuilds through the same door the card
  // pressed, with the new pieces - the body FOLLOWS THE EQUIP TABLE,
  // not the last time someone pressed Build.
  let wornEquipKey = null;
  let lastBuildOpts = null;

  // MW-D12: TWO CLIP SLOTS, because Morrowind's first-person arm plays
  // TWO animations and the port had one.
  //
  // The reference keeps mCurrentIdle and mCurrentWeapon as separate
  // AnimStates on separate priorities and lets rule 26 resolve them per
  // bone group. In first person the weapon group is played on
  // BlendMask_All at priorityWeapon, and the idle at a lower priority on
  // the same mask, so the resolution is not a blend at all: WHILE A
  // WEAPON ANIMATION IS PLAYING IT WINS EVERY BONE. That is why this can
  // be two slots and a winner rather than the whole priority vector -
  // and it is stated here so that when a third animation arrives
  // (hit recoil, sneak) somebody ports rule 26 instead of adding a third
  // `if`.
  let idleState = null;
  let actionState = null;
  let idleGroup = null;
  let weaponGroup = null;
  // MW-D26: THE THIRD SLOT - MOVEMENT. The reference plays movement at
  // Priority_Movement, above the idle and below the weapon action, and
  // in first person everything rides BlendMask_All - so the two-slot
  // winner grows to three: action beats movement beats idle. The
  // per-bone-group blend (a swing on the torso OVER a walk on the legs,
  // rule 26's real vector) is NOT this - recorded in the design notes as the
  // known gap, so nobody mistakes the ladder for the vector.
  let movementState = null;
  let movementGroup = null;
  let movementSource = null;
  let movementBase = null;
  let movementStance = null;
  let movementRate = 1;
  // MW-D39: THE FOURTH SLOT - JUMP. Priority_Jump sits BELOW
  // Priority_Movement in the reference's enum (character.hpp:34-35),
  // so the winner ladder reads action > movement > JUMP > idle - and
  // the jump still SHOWS in the air because the movestate ladder only
  // runs inside `if (!mInJump)` (character.cpp:2296): airborne, the
  // movement slot empties and the jump is the highest thing playing.
  // On the landing frame movement selects again, so a player who lands
  // holding W walks over the landing tail - the reference's own look.
  let jumpState = null;
  let jumpGroup = null;
  let jumpSource = null;
  let jumpStance = null;
  let jumpKind = null;          // mJumpState: null | 'inair' | 'landing'
  // character.cpp:2355-2366 - the turn animation HOLDS 0.05s past the
  // last actual rotation, so mouse jitter does not flicker it.
  let lastYaw = null;
  let turnHold = 0;
  let turnDir = 0;
  let upper = UPPER_BODY.None;
  let spellReady = false;        // MW-D39: a spell is readied (the stance)
  let unreadyAfterCast = false;  // MW-CAST1: the spell went (its ready cleared) mid-cast - the stance drops when the cast ends
  let castReleased = false;      // MW-CAST1: the cast crossed its "<type> release" - consumed by takeCastRelease
  let castRate = 1;              // CAST-SPEED: the rate this cast's spellcast group plays at (systems/castSpeed.js)
  // MW-D51: THE HELD TORCH. `torchLit` is the game's word (a lit
  // Daggerfall torch in PlayerEntity.LightSource, handed over per frame
  // by weaponRig's setTorch); the state/source/group triple is the
  // "torch" animation, a FIFTH slot beside action/movement/jump/idle -
  // and the first to win a blend mask of its own rather than
  // BlendMask_All: Priority_Torch on the LEFT ARM (character.cpp's
  // `mAnimation->play("torch", Priority_Torch, BlendMask_LeftArm, ...)`),
  // so the right arm keeps swinging while the left holds the light up.
  // MWNPC4: THE REACTIONS - the hit recoil and the death
  // (character.cpp refreshHitRecoilAnims, playRandomDeath/playDeath). Both play on BlendMask_All
  // (`playBlendedAnimation(mCurrentHit, priority, MWRender::BlendMask_All, ...)`, and playDeath's own), so they join the
  // winner ladder EXACTLY - the "third animation" the two-slot note above foresaw needs no per-bone vector, because
  // neither has a mask of its own: Priority_Death over everything, Priority_Hit between the weapon and the movement
  // (character.hpp's enum - Movement < Hit < Weapon < Block < Knockdown < Torch < Storm < Death). An NPC's body takes
  // them (net/peer/peerBodies.js `_arm`, the pose's `ht` and `dd`); the player's own never does.
  let hitState = null;
  let hitSource = null;
  let deathState = null;
  let deathSource = null;
  let posedGroup = null;        // MWNPC4: the frame's winner, by name - on the card
  let dead = false;              // MWNPC4: died - the reference stops refreshing a dead actor's states (character.cpp:"For dead actors, refreshCurrentAnims is no longer called")
  let torchLit = false;
  // WEAPON-GLOW1: the held weapon's glow - `{ look, code, level, ramp }`
  // (systems/weaponGlow.js meshGlow, or glowFromWord for a peer's body) - laid on the mesh each draw; the renderer lights
  // the weapon's own ranges with it (renderer.js _drawWeaponGlow). Null draws none. AUDIT WEAPON-GLOW NET-1: the spec is
  // the weapon's it was asked of (`glowKey`, its fpWeaponKey with the quiver aside), and it is laid on the mesh only
  // while the mesh holds that weapon (`wornWeaponKey`) - a swap waits on its archives, and the arm still drawing the
  // last weapon must not wear the next one's glow; NET-2: and only while the weapon is in hand (a sheathed blade's
  // glow drew nothing, but it still grew a third-person picture's window).
  let weaponGlowSpec = null, glowItem = null, glowKey = null, wornWeaponKey = null;
  // TWO-HANDS AUDIT 2: and never on the stone, where both rigs hide the blade (the body's picture was padded for it)
  const glowShown = () => (climbHands ? null : weaponGlowSpec && glowKey === wornWeaponKey && weaponInHand() ? weaponGlowSpec : null);
  // TWO-HANDS: A PAIR'S LEFT BLADE GLOWS WITH ITS OWN ELEMENT - the same law for the second hand: the spec is the left
  // item's it was asked of (`offGlowKey`), laid on the 'offweapon' ranges only while that blade is the one bound
  // (`offKey`, setOffWeapon's) and the pair is drawn (the renderer lights each slot with its own - _drawWeaponGlows)
  let offGlowSpec = null, offGlowItem = null, offGlowKey = null;
  const offGlowShown = () => (offGlowSpec && offGlowKey != null && offGlowKey === offKey && !climbHands && handsMode === 'dual' && weaponInHand() ? offGlowSpec : null);
  let torchState = null;
  let torchSource = null;
  let torchGroup = null;
  let torchMissRig = null;       // the rig whose sources carry no "torch" group - asked once, not per frame
  // HT-WAIST: THE LANTERN AT THE WAIST - `hipLit` is the game's word (weaponRig's setHipLight, per frame, off
  // systems/playerTorch.js lanternAtWaist), the swing is the one law (systems/lanternSwing.js) stepped off the
  // body's motion while it hangs there, and `hipYaw` is last frame's heading for the turn's pull.
  let hipLit = false;
  let pendingHipLight = null;    // the lantern that arrived mid-build (NGC-S1's law, MW-D51's queue)
  const hipSwing = createLanternSwing();
  let hipYaw = null;
  // AUDIT MW-TORCH F4: THE OVERLAY ALLOCATES ONCE PER CHANGE, NOT PER
  // FRAME. update()'s contract is "no allocation after the first pack";
  // the merged track map is rebuilt only when the base tracks, the torch
  // source or the mask change (a slot switch, a view switch), and the
  // one sampler reads the torch's clock through a variable.
  let overlayMemo = null;        // { base, overlay, mask, tracks }
  let overlayClock = 0;
  const overlaySample = overlaySampler(sampleTrack, () => overlayClock);
  // MAP3: THE HELD SHEET. While the travel map holds it, the arms take
  // the held pose's deltas over whatever the four-slot winner does
  // (combat/heldPose.js - the torch's overlay idiom, a delta per bone
  // instead of a second clock), the weapon, the arrow and the torch are
  // hidden, and a parchment piece rides the rig root where the eye
  // looks. `heldMemo` keeps the frame allocation-free the way
  // overlayMemo does: one merged map and one sampler per (base, spec,
  // inner sampler), rebuilt only when one of them changes.
  let held = null;               // { spec, piece, aspect, eye, built, reach0 }
  // CLIMB6: THE CLIMB'S POSE. One law per rig instance (the own player's arm and body share it - the same hands on the
  // same stone in either view; a peer's has its own), stepped every update; `climbLast` the body's last request in the
  // rig's space, kept so the pose fades with the body as the hands let go; `climbHands` the hands on the stone this
  // frame (WeaponManager's climbing return: no weapon, no torch in them).
  const climbLaw = new ClimbPose();
  let climbLast = null;
  let climbHands = false;
  // TWO-HANDS: THE SECOND HAND. How the hands are held - the rig's word every frame
  // (setHands: combat/twoHands/handsLaw.js HANDS_MODE, and the hand that leads) - the hand of the blow in flight, the left
  // hand's weapon (setOffWeapon: its key, a request queued behind a build), the carry each rig's mirror eases its
  // compositions by (combat/twoHands/mirrorRig.js), which fist each hand-to-hand clip throws (measured once a clip), and the run.
  let handsMode = 'single', leadHand = 'R', attackHand = null;
  let offKey = null, pendingOff;
  const mirrorCarry = { first: {}, third: {} };
  const strikeSides = new Map();
  const runPump = { wanted: false, speed: 0, w: 0, phase: 0, given: null, targets: null };
  const pairGuard = { L: 0, R: 0 };   // TWO-HANDS AUDIT: each hand's guard weight - the arm lowered while the other strikes
  let guardDipMemo = null;   // TWO-HANDS AUDIT 2: the guard's angles, per rig and bound blades (guardDipNow)
  let heldMemo = null;           // { base, spec, inner, tracks, sampler }
  let lastFrame = null;          // { model, view, proj, rect } - what draw() last composed with
  let drawnArm = null, drawnMats = null;   // AURA (AUDIT): the arm and the pose drawThird last drew - a host that poses again before the auras (the dungeon) never hands a cape the next frame's
  let drewLast = false;          // AUDIT-MAP2: whether the LAST draw() call composed the arm
  /** Put (or re-put) the sheet on the rig at the camera node's translation.
   *  The reach - which sets the pass's far plane (rule 54: the planes come
   *  off the arm's own reach) - grows to cover the sheet's farthest corner
   *  and a quarter more, so a sheet tuned past the arm's sweep is not
   *  clipped while its corners still project; releasePaper restores it. */
  const placeSheet = (node) => {
    const eye = node.t;
    if (!held.piece || !built.arm.pieces.includes(held.piece)) {
      held.piece = paperPiece(eye, held.spec.paper, held.aspect);
      built.arm.pieces = built.arm.pieces.filter((p) => p.slot !== 'paper');
      built.arm.pieces.push(held.piece);
      releaseMesh(); packed = null;   // the ranges the textures hang on are the piece list; a new piece is a new list
    }
    const far = refreshPaperSource(held.piece, eye, held.spec.paper, held.aspect);
    held.eye = [eye[0], eye[1], eye[2]];
    if (held.built !== built) { held.built = built; held.reach0 = built.reach; }
    built.reach = Math.max(held.reach0, far * 1.25 / 4);
  };
  const heldTracksFor = (base, inner) => {
    if (!heldMemo || heldMemo.base !== base || heldMemo.spec !== held.spec || heldMemo.inner !== inner) {
      heldMemo = { base, spec: held.spec, inner, tracks: deltaTracks(base, held.spec, built.arm.skeleton), sampler: heldSampler(inner) };
    }
    return heldMemo;
  };
  // The frame's winner fades in over the pose the last one held when it lost, instead of snapping to it; the faded
  // pose is the old clip at its last time (one more sample per bone, and only while the fade runs).
  // A view switch is a new body, not a clip change: it never fades.
  const fadeWas = { state: null, slot: null, tracks: null, view: null };
  let fade = null;               // { tracks, time, t, dur }
  let blendMemo = null;          // { to, from, tracks }
  let blendW = 1;
  let blendFromTime = 0;
  // The body's swing over its walk: moving, the weapon keeps the torso and both arms and the walk takes the legs (the
  // reference's per-bone-group priority - Priority_WeaponLowerBody under Priority_Movement); the walk's layer fades in
  // and out at the attack row, out from its last pose.
  const walkLayer = { tracks: null, time: 0, w: 0 };
  let walkMemo = null;           // { base, layer, bones, tracks }
  const maskSample = maskSampler(sampleTrack, () => walkLayer.time, () => walkLayer.w);
  // A recoil turns the pose it lands on, the way a blow does, rather than taking the whole body for its 0.36 s; it fades
  // in at the hit row and a second blow starts it over.
  const hitLayer = { state: null, w: 0 };
  let addMemo = null;            // { base, recoil, tracks }
  const addSample = addSampler(maskSample, () => (hitLayer.state ? poseTime(hitLayer.state) : 0),
    () => (hitLayer.state ? hitLayer.state.startTime : 0), () => hitLayer.w);
  const bodySample = overlaySampler(addSample, () => overlayClock);
  const thirdFeet = createFootLock();
  const blends = new Map();      // one blend sampler per inner sampler, minted once
  const fadeSampler = (inner) => {
    if (!fade) return inner;
    let b = blends.get(inner);
    if (!b) { b = blendSampler(inner, () => blendFromTime, () => blendW); blends.set(inner, b); }
    return b;
  };
  const stepWalkLayer = (source, st, dt) => {
    const f = fadeFor('action', 'move');
    if (source && st) {
      walkLayer.tracks = source.trackMap; walkLayer.time = poseTime(st);
      walkLayer.w = f > 0 ? Math.min(1, walkLayer.w + dt / f) : 1;
    } else if (walkLayer.w > 0) {
      walkLayer.w = f > 0 ? Math.max(0, walkLayer.w - dt / f) : 0;
      if (walkLayer.w === 0) walkLayer.tracks = null;
    }
  };
  const stepHitLayer = (st, dt) => {
    if (!st) { hitLayer.state = null; hitLayer.w = 0; return; }
    const f = fadeFor(null, 'hit');
    if (hitLayer.state !== st) { hitLayer.state = st; hitLayer.w = 0; }
    hitLayer.w = f > 0 ? Math.min(1, hitLayer.w + dt / f) : 1;
  };
  const addedFor = (base, recoil) => {
    if (!hitLayer.state || !recoil || !base) return base;
    if (!addMemo || addMemo.base !== base || addMemo.recoil !== recoil) addMemo = { base, recoil, tracks: addTracks(base, recoil) };
    return addMemo.tracks;
  };
  const maskedFor = (base, bones) => {
    if (!walkLayer.tracks || !base || !bones) return base;
    if (!walkMemo || walkMemo.base !== base || walkMemo.layer !== walkLayer.tracks || walkMemo.bones !== bones) {
      walkMemo = { base, layer: walkLayer.tracks, bones, tracks: maskTracks(base, walkLayer.tracks, bones) };
    }
    return walkMemo.tracks;
  };
  // Rule 25's walk again: the legs are every bone the torso's root (Bip01 Spine1, the reference's UpperBody) is not over.
  const bodyHalves = (skeleton) => {
    const up = blendMaskBones(skeleton, 'bip01 spine1');
    const legs = new Set();
    if (up.size && skeleton?.nodes) for (const n of skeleton.nodes.values()) { const k = String(n.name || '').toLowerCase(); if (!up.has(k)) legs.add(k); }
    return { up, legs };
  };
  const stepFade = (state, slot, tracks, dt, view) => {
    if (fadeWas.view !== view) fade = null;
    else if (fadeWas.state && fadeWas.state !== state && fadeWas.tracks && tracks) {
      const dur = fadeFor(fadeWas.slot, slot);
      fade = dur > 0 ? { tracks: fadeWas.tracks, time: poseTime(fadeWas.state), t: Math.min(dt, dur), dur } : null;
    } else if (fade) {
      fade.t += dt;
      if (fade.t >= fade.dur) fade = null;
    }
    fadeWas.state = state; fadeWas.slot = slot; fadeWas.tracks = tracks; fadeWas.view = view;
    if (fade) { blendFromTime = fade.time; blendW = fade.t / fade.dur; }
  };
  const fadedFor = (base) => {
    if (!fade || !base) return base;
    if (!blendMemo || blendMemo.to !== base || blendMemo.from !== fade.tracks) blendMemo = { to: base, from: fade.tracks, tracks: blendTracks(base, fade.tracks) };
    return blendMemo.tracks;
  };
  const overlayFor = (base, mask) => {
    const overlay = torchSource.trackMap;
    if (!overlayMemo || overlayMemo.base !== base || overlayMemo.overlay !== overlay || overlayMemo.mask !== mask) {
      overlayMemo = { base, overlay, mask, tracks: overlayTracks(base, overlay, mask) };
    }
    return overlayMemo.tracks;
  };
  let attackType = null;
  // MS1: THE BACKHAND. A strike that runs the other way from Morrowind's
  // one slash (StrikeRight - mwFirstPerson.js's REVERSED_STRIKES) plays
  // the slash BACKWARDS, section by section: the follow-through reversed
  // is the wind-up (the arm crosses the body to the left), the release
  // reversed sweeps the blade left to right, the wind-up reversed
  // settles the arm. Same right arm, same hand, same keys - only the
  // playhead's direction. Set by attack(); read only while an attack
  // phase is up, so between blows it is inert and needs no clear site.
  let attackReversed = false;
  const ATTACK_PHASES = new Set([UPPER_BODY.AttackWindUp, UPPER_BODY.AttackRelease, UPPER_BODY.AttackEnd]);
  const reversedNow = () => attackReversed && ATTACK_PHASES.has(upper);
  /** The file time the pose samples: a reversed section runs its
   *  window from stop to start while the clip state (and every key it
   *  crosses, every completion it reports) still walks forward. */
  const poseTime = (state) => (state && state.reversed ? state.startTime + state.stopTime - state.time : state.time);
  let attackStrength = 1;
  let sheathed = true;
  let weaponShown = false;
  // MW-D16: the held round. FALSE at build, because the reference does
  // not attach one until a "shoot attach" key fires - a freshly drawn bow
  // is empty until you start to draw it, and only the CROSSBOW reloads
  // itself at the end of a section.
  let arrowShown = false;
  // MW-D42: set at rule 24's "shoot release" key and CONSUMED by the
  // rig, so a host that never asks cannot accumulate a stale true.
  let shootReleased = false;
  let holdWindUp = false;
  let resetIdleOnAttackEnd = false;
  // MW-PACE1: the blow the classic machine is striking - its schedule (characters/weaponStates.js blowSchedule:
  // `hitAt` and `seconds` from its first frame), how far into it the arm is (`clock`), and the playing section's
  // `rate`. Null while the arm keeps the record's own pace (a bow, a peer with no schedule, a viewer).
  let blowPlan = null;
  // MW-BOW1: THE WEAPON CLOCK - WeaponAnimationTime (weaponanimation.cpp): the weapon group's playhead, from the
  // group's first key for a ranged weapon ("controllers for ranged weapon should use time for beginning of animation
  // to play shooting properly", character.cpp setWeaponGroup), the file's own time for the rest. The group's state
  // outlives its section (the reference plays equip and attacks with autodisable false), so the clock HOLDS where the
  // last section left it; a group with no state yet reads 0. `partClock` is frame time, an AutoPlay node's.
  let weaponClock = { group: null, value: 0 };
  let partClock = 0;
  const WEAPON_SECTIONS = new Set([UPPER_BODY.Equipping, UPPER_BODY.Unequipping, UPPER_BODY.AttackWindUp, UPPER_BODY.AttackRelease, UPPER_BODY.AttackEnd]);
  /** MW-BOW1: the weapon group's playhead, noted while one of its sections plays (a cast's is the spell's group). */
  function noteWeaponClock() {
    if (!actionState || !weaponGroup || !built || !built.ok || !WEAPON_SECTIONS.has(upper)) return;
    const ranged = WEAPON_CLASS[built.mwType] === MW_WEAPON_CLASS.Ranged;
    const start = ranged ? getStartTime((actionSource || rig()).keys, weaponGroup) : 0;
    weaponClock = { group: weaponGroup, value: poseTime(actionState) - start };
  }
  /** MW-BOW1: WeaponAnimationTime::getValue - the noted playhead while its group is still the weapon's, else 0. */
  const weaponClockValue = () => (weaponClock.group && weaponClock.group === weaponGroup ? weaponClock.value : 0);
  // mAimingFactor (npcanimation.cpp:712-719). It is STATE, not a
  // per-frame function: it snaps to 1 while aiming and ramps back down
  // at 0.5 a second, so it has to survive between frames.
  let aimFactor = 0;
  // IG4: follow-camera mode, the shipped default - see the module head
  // above createFpArm. Persisted so Nerd-Garden-Co's choice survives a reload.
  let followCam = readFollowCamera();
  // IG1: THE FIRST-PERSON OFFSET - the reference's ONE channel for
  // everything that moves the FP view against the arms. The sneak sink
  // feeds it (Camera::setSneakOffset -> (0,0,-delta), camera.cpp:312)
  // and so does the HEAD BOB (head_bobbing.lua:57 adds its zOffset to
  // the same setFirstPersonOffset vector). The neck takes the offset
  // ONCE (npcanimation.cpp:723) and the LENS adds it AGAIN on top of
  // the tracked camera bone (calculateFirstPersonPosition,
  // camera.cpp:149-157) - two applications against the arms' one,
  // which is exactly why you SEE your arms sink when you sneak and bob
  // when you walk. MW object-root space, MW units.
  let fpOffset = [0, 0, 0];
  // Rule 32(a): the Sneak STANCE, read off the camera dep beside the
  // pitch. It is DFU's Sneak binding and not its Crouch one - Morrowind
  // has one sneak stance, and Daggerfall's crouch is a height change the
  // collider owns rather than an animation state. A step change with no
  // smoothing, because the reference has none and adding one would be a
  // port decision wearing a rule's clothes.
  let sneaking = false;
  // The source each slot won, kept beside the clip because a clip and
  // the tracks that pose it come from the SAME file.
  let idleSource = null;
  let actionSource = null;
  const notes = [];

  // MW-D24: TWO RIGS, ONE MACHINE. The reference's CharacterController
  // never knows which view it is driving - setViewMode rebuilds the
  // NpcAnimation with the other skeleton and part set
  // (npcanimation.cpp:295-317) and the controller re-derives its state
  // on it (forceStateUpdate -> refreshCurrentAnims(force),
  // character.cpp:2798). Here both rigs are built up front (one archive
  // walk) and the machine's clip resolution reads THE ACTIVE one:
  // groups, sources and keys all come from rig(), so "idle1h" resolves
  // in xbase_anim.1st.kf in first person and xbase_anim.kf in third,
  // with one state machine between them - MW7 died of two copies.
  let viewMode = 'first';
  /** BEAST-SELF: the arm and the body stand aside for a transformed lycanthrope (setStandIn) - no Morrowind beast */
  let standIn = false;
  let thirdBuilt = null;
  let thirdMesh = null;
  let thirdPacked = null;
  let thirdSkin = null;          // MWNPC1: the third body's GPU skin layout (formats/morrowind/mwGpuSkin.js), while it skins on the GPU
  let thirdSkinRefused = null;   // MWNPC1: the piece list a layout refused - the CPU skin for it, asked again when the pieces change
  const thirdDrawBox = { minX: 0, minY: 0, minZ: 0, maxX: 0, maxY: 0, maxZ: 0 };   // PR-BOW1: drawThird's fold, owned by the rig - one object, rewritten per draw
  const thirdBodyBox = { minX: 0, minY: 0, minZ: 0, maxX: 0, maxY: 0, maxZ: 0 };   // PR-BOW1: the same fold less CARRIED_SLOTS - the body's own height
  const figureBodyBox = { minX: 0, minY: 0, minZ: 0, maxX: 0, maxY: 0, maxZ: 0 };   // PR-BOW1b: the portrait's body fold, owned by the rig
  const rig = () => (viewMode === 'third' && thirdBuilt && thirdBuilt.ok ? thirdBuilt : built);
  /** MWNPC9: a CREATURE that is not Bipedal (built from its CREA record - buildCreatureBody). The reference gives it no
   *  weapon short group for its bare claws (getWeaponShortGroup: HandToHand on a non-biped is empty) and no spellcasting
   *  movement ("Non-biped creatures don't use spellcasting-specific movement animations"): its stances are the bare
   *  groups - idle, walkforward - whatever it has drawn or readied. A Bipedal creature animates as a person does. */
  const nonBiped = () => !!(built && built.ok && built.creature && !built.creature.bipedal);
  const stanceOf = () => {
    const t = animWeaponType(built.mwType, sheathed, spellReady);
    return nonBiped() && !isRealWeapon(t) ? MW_WEAPON_TYPE.None : t;
  };

  const active = () => !standIn && !!(built && built.ok && mesh && renderer && camera && (actionState || movementState || jumpState || idleState)
    && viewMode === 'first');
  // MWNPC4 (AUDIT): a body in its recoil or its death stands too - die() resets every other state, so a
  // dying body answered false here, its lane let it go (PeerBodies._standing) and its corpse flat drew instead
  const thirdActive = () => !standIn && !!(built && built.ok && thirdBuilt && thirdBuilt.ok && thirdMesh
    && renderer && (actionState || movementState || jumpState || idleState || hitState || deathState) && viewMode === 'third');

  /**
   * MW-D9f: THE UPDATE PREDICATE, WHICH IS NOT THE DRAW PREDICATE.
   *
   * active() is about DRAWING, and it requires a GPU mesh - correctly,
   * because drawing without one is the frozen-arm failure MWFIX2 shipped.
   * But the mesh is created BY update(), on its first run. Gate the
   * update on active() and the two deadlock: no mesh, so not active; not
   * active, so never updated; never updated, so no mesh. A built arm sat
   * at frames 0 forever and the classic sprite drew instead.
   *
   * Nothing could see it. The node pins drive update() directly and the
   * browser probe drives its own loop, so both skipped the one gate that
   * mattered - the seam, not the engine. THE MEASUREMENT HAS TO RUN THE
   * CALLER'S CONDITION, not a condition that reaches the same code.
   *
   * These are exactly update()'s own requirements: a camera is a DRAW
   * term, and posing without one is harmless work, not a wrong picture.
   */
  const ready = () => !!(built && built.ok && (actionState || movementState || jumpState || idleState || hitState || deathState) && renderer);

  function releaseGpu(m) {
    releaseCastFx((c) => c.mesh === m);   // MW-SPELLFX1: the glow on this mesh lets go of its own textures first
    if (m && renderer && renderer.gl) {
      const gl = renderer.gl;
      gl.deleteVertexArray(m.vao);
      for (const b of m.buffers || []) gl.deleteBuffer(b);
      // MW-D11: the textures go with the mesh that owns them. An arm
      // rebuilt on every attach would otherwise leak one upload per
      // piece per build, which is the shape of NT1's teardown leaks.
      // AUDIT PERF-RIG1 F2: and the HANDLE goes with the texture. PERF-RIG1's
      // pack hands the same range objects back while the pieces stand, so a
      // range must never carry a deleted texture into the next mesh.
      for (const r of m.ranges || []) if (r.tex) { releaseCharacterTexture(renderer, r.tex); r.tex = null; }   // MWNPC3: a hold let go - the last one deletes
      for (const e of m.effects || []) renderer.releaseParticleEffect(e);   // NGC-Q: the flame's buffer and texture go with the mesh
      m.effects = null;
      if (m.skin) renderer.releaseCharacterSkin(m);   // MWNPC1: and a skinned body's palette
      m._dead = true;   // MWNPC16: a shadow record made before the release (replayed at the next frame's head) casts nothing
    }
  }
  function releaseMesh() { releaseGpu(mesh); mesh = null; }

  /** MW-SPELLFX1: release the glows `which` picks (all of them by default), GPU and all. */
  function releaseCastFx(which = () => true) {
    for (let i = castFx.length - 1; i >= 0; i--) {
      const c = castFx[i];
      if (!which(c)) continue;
      c.gpu?.release();
      castFx.splice(i, 1);
    }
  }

  /** MW-SPELLFX1: VFX_HANDS AT THE CAST'S START (character.cpp :1593-1613) - on both hands of the body the player is
   *  looking through, wearing the spell's LAST effect's particle texture. The mesh and its textures load through the
   *  catalog's doors; a glow that lands after the arm was torn down, or with the Morrowind spell effects switched off,
   *  is dropped. A spell this arm cannot plan (no magic records, no VFX_Hands) glows nothing. */
  function spawnCastHands(spell) {
    if (!spell || getPref('mwSpellEffects') === false) return;
    const cat = built && built.ok ? built.catalog : null;
    const plan = mwSpellPlan(cat, spell);
    if (!plan?.hands) return;
    const gen = castFxGen;
    const view = viewMode === 'third' && thirdBuilt && thirdBuilt.ok ? 'third' : 'first';
    (async () => {
      const desc = await loadMwEffectMesh(cat, plan.hands.model);
      if (!desc) return;
      const textures = await loadMwEffectTextures(cat, [...vfxTextures(desc), plan.hands.texture]);
      if (gen !== castFxGen || !built || built.catalog !== cat) return;
      for (const bone of VFX_HAND_BONES) {
        castFx.push({ view, bone, fx: createVfx(desc, { textureOverride: plan.hands.texture }), textures, capacity: vfxCapacity(desc), gpu: null, mesh: null });
      }
    })().catch(() => { /* a glow never costs the cast */ });
  }

  /** MW-SPELLFX1: one frame of the glows on `view`'s rig - each placed on its hand (the bone's own frame in the rig,
   *  which is the "world" its sparks are kept in, as the torch's are), packed, and hung on the mesh's effects AFTER the
   *  parts' own, which keep their slots (stepRigEffects indexes them). A glow whose hand the rig lacks, whose mesh
   *  changed, or whose clock ran out is released. */
  function stepCastFx(view, assembly, target, dt) {
    if (!castFx.length || !target) return;
    let changed = false;
    for (let i = castFx.length - 1; i >= 0; i--) {
      const c = castFx[i];
      if (c.view !== view) continue;
      const ref = assembly?.skeleton?.byName.get(c.bone);
      const bone = ref !== undefined ? assembly.mats?.get(ref) : null;
      if ((c.mesh && c.mesh !== target) || !bone) { c.gpu?.release(); castFx.splice(i, 1); changed = true; continue; }
      const r = c.fx.update(dt, { place: bone });
      if (r.done) { c.gpu?.release(); castFx.splice(i, 1); changed = true; continue; }
      if (!renderer) continue;
      if (!c.gpu) { c.gpu = createVfxGpu(renderer, c.textures, c.capacity); c.mesh = target; changed = true; }
      c.gpu.sync(r.streams);
    }
    const own = (assembly?.effects ?? []).length;
    const mine = castFx.filter((c) => c.view === view && c.mesh === target && c.gpu).flatMap((c) => c.gpu.effects());
    if (!changed && (target.effects?.length ?? 0) === own + mine.length) return;
    const head = Array.from({ length: own }, (_, i) => target.effects?.[i] ?? null);   // the parts' slots, filled or not
    target.effects = [...head, ...mine];
  }

  /** MW-D11: the textures hung on a packed mesh's ranges, ONCE - a
   *  character texture per textured range with its NiTexturingProperty
   *  clamp (3, WRAP_S_WRAP_T, when there is no material), and the
   *  NiAlphaProperty threshold (0-255 in the file). One home for the
   *  icon, the body and the arm (AUDIT 68 S08-fparm-texture-hang-triplicate). */
  function hangRangeTextures(ranges, textures) {
    for (const r of ranges) {
      if (!r.textureFile) continue;
      const entry = textures.get(r.textureFile);
      if (!entry) continue;
      const m = r.piece.material;
      r.tex = acquireCharacterTexture(renderer, entry.image.mips, wrapModes(m ? m.clampMode : 3));   // MWNPC3: one GL copy a picture, every body
      r.alphaCut = m && m.alphaTest ? (m.alphaThreshold || 0) / 255 : 0;
    }
  }

  /** MW-D38: one ground mesh, textured, rendered to an icon-sized image. */
  function renderGroundMesh(nifBytes, archives, gen, size, { face = false } = {}) {   // MW-MOUNT: `face` - a displayed item's picture, framed face-on at its own size
    let batches;
    try { batches = flattenNif(parseNif(nifBytes)); } catch { return null; }
    const pieces = batches.filter((b) => b.positions && b.indices).map((b) => ({ ...b, slot: 'item', mirrored: false }));
    if (!pieces.length) return null;
    // the pass frame: NIF Z-up tipped to Y-up, in metres
    const u = 1 / MW_UNITS_PER_METER;
    const model = multiply(trs(0, 0, 0, 0, 0, 0, u, u, u), NIF_TO_PASS);
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (const p of pieces) {
      for (let i = 0; i < p.positions.length; i += 3) {
        const q = transformPoint(model, p.positions[i], p.positions[i + 1], p.positions[i + 2]);
        if (q[0] < minX) minX = q[0]; if (q[0] > maxX) maxX = q[0];
        if (q[1] < minY) minY = q[1]; if (q[1] > maxY) maxY = q[1];
        if (q[2] < minZ) minZ = q[2]; if (q[2] > maxZ) maxZ = q[2];
      }
    }
    if (!(maxX > minX)) return null;
    const packed = packFpArm(pieces);
    const mesh = renderer.createCharacterMesh(packed.packed, { uv: true });
    mesh.ranges = packed.ranges;
    hangRangeTextures(mesh.ranges, collectArmTextures(pieces, archives, gen));
    const bounds = { minX, minY, minZ, maxX, maxY, maxZ };
    const f = face ? mountFrame(bounds, size) : null;
    const { view, proj } = f ?? iconFrame(bounds);
    const px = Math.min(CHAR_SPRITE_RT_SIZE, Math.max(8, size | 0));
    let img = null;
    try { img = renderer.renderCharacterSpriteImage(mesh, model, proj, view, f ? f.pw : px, f ? f.ph : px); }
    finally { releaseGpu(mesh); }
    if (!face) return img;
    return img ? { image: img, w: f.w, h: f.h } : null;
  }
  /** MW-D38: THE RECORD an item's icon draws, resolved through the ONE
   *  item map. Split out at MW-LOAD so the synchronous getter and the
   *  asynchronous preload in front of it ask the very same question of
   *  the very same catalogue, rather than two copies of it. */
  function iconRecordOf(cat, item) {
    try {
      if (item.group === 'Weapons') {
        const mwType = dfWeaponToMw(item, WEAPONS);
        return mwType !== MW_WEAPON_TYPE.None ? pickWeaponRecord(cat.weapons, mwType, materialName(item), { shape: dfWeaponShape(item, WEAPONS) }) : null;
      }
      if (item.group === 'Armor') {
        return mwArmorRecords(cat.armors, item.templateIndex, item.material ?? 0).records[0] ?? null;
      }
      if (item.group === 'MensClothing' || item.group === 'WomensClothing') {
        // AUDIT MW-CLOAK: a cloak's picture is the cloak the body wears - the port's own, in its dye's painting - not the
        // Morrowind robe its row once dressed it as
        const cloak = ownCloakFor({ kind: 'clothing', name: CLOTHING_NAME[item.templateIndex], dye: item.dye ?? 0 });
        if (cloak) return { id: `${cloak.id}_${cloak.painting}`, model: cloak.model };
        // AUDIT 34 F1: the icon measures through the same door the
        // build does, so the icon and the worn piece are ONE record.
        const colourOf = (c) => clothingColourOf(c, cat.parts, cat.archives, cat.gen);
        return mwClothingRecord(cat.clothes, CLOTHING_NAME[item.templateIndex], { dye: item.dye ?? 0, colourOf }).record;
      }
    } catch { return null; }
    return null;
  }

  // MW-LOAD: THE ICON'S TWO-PHASE DOOR, and it is here rather than in
  // itemIcon because itemIcon must stay synchronous - the pack asks it
  // per tile, per paint, and the frame-path pin forbids an await in
  // that whole region of this object.
  //
  // Everything the icon reads comes off the archives: the garment
  // colour measures that pick the record, the record's ground mesh, and
  // that mesh's textures. On a lazily opened archive none of it is in
  // hand when the pack first asks. So the FIRST ask kicks the loads and
  // answers null - which is already what every other miss here means,
  // and the classic sprite stands in the meantime - the kick notifies
  // the listeners exactly as a settled build does (the pack repaints on
  // that subscription, MW-D36), and the repaint's ask reads bytes in
  // hand. `iconPending` keeps it to ONE kick per icon rather than one
  // per paint; `iconReady` keeps it to one per icon for the session.
  //
  // A resident archive - every fixture, the loose-file duck, a
  // whole-buffer .bsa - never enters the door at all.
  const iconPending = new Set();
  const iconReady = new Set();
  const archivesAreLazy = (archives) => (archives ?? []).some((a) => a && a.lazy === true);
  function preloadIcon(cat, item, key) {
    if (iconPending.has(key) || iconReady.has(key)) return;
    iconPending.add(key);
    (async () => {
      try {
        if ((item.group === 'MensClothing' || item.group === 'WomensClothing') && !ownCloakFor({ kind: 'clothing', name: CLOTHING_NAME[item.templateIndex], dye: item.dye ?? 0 })) {
          // the dye pick measures textures; prepare its pool first, the
          // same probe run the build uses (a cloak picks no record: AUDIT MW-CLOAK)
          await prepareClothingColours(
            (probe) => mwClothingRecord(cat.clothes, CLOTHING_NAME[item.templateIndex], { dye: item.dye ?? 0, colourOf: probe }),
            cat.parts, cat.archives, cat.gen);
        }
        const rec = iconRecordOf(cat, item);
        if (rec && rec.model) {
          const path = `meshes/${rec.model}`;
          await loadFromArchives(cat.archives, [path]);
          const arc = cat.archives.find((a) => a.has(path));
          // renderGroundMesh parses this mesh and then asks
          // collectArmTextures for the names it carries: same two-deep
          // shape as every other texture preload here.
          if (arc) await preloadArmTextures(flattenNif(parseNif(arc.get(path).slice())), cat.archives, cat.gen);
        }
      } catch { /* the classic icon stands - itemIcon's own answer to a miss */ }
      finally {
        iconPending.delete(key);
        iconReady.add(key);
        for (const fn of listeners) { try { fn(); } catch { /* see build() */ } }
      }
    })();
  }

  function releaseThirdMesh() { releaseGpu(thirdMesh); thirdMesh = null; thirdSkin = null; }   // MWNPC1: a rebuilt mesh lays its pieces out again
  /** AUDIT OW3 J6 / MWNPC16: metres a Morrowind unit, `grow` times (the travel view's OW-BIG, MWNPC10's larger body). */
  const thirdUnit = (grow) => (grow > 1 ? grow : 1) / MW_UNITS_PER_METER;
  /** MW-D24 / MWNPC16: the third body's world model matrix at `feet` facing `yaw`, `grow` times its size about its feet
   *  (drawThird's own placement, one home for the draw and the cast). */
  function thirdModel(feet, yaw, grow = 1) {
    const u = thirdUnit(grow);
    const yawDeg = (yaw * 180 / Math.PI) + 180;
    const rs = (built && built.raceScale) || { weight: 1, height: 1 };
    return multiply(trs(feet[0], feet[1], feet[2], 0, yawDeg, 0, -u * rs.weight, u * rs.height, u * rs.weight), NIF_TO_PASS);
  }
  /** PR-BOW1 / MWNPC16: the posed box drawThird folds over what it draws (the shown ranges'), else the assembly's. */
  function thirdBox() {
    let box = visibleRangeBounds(thirdMesh.ranges, thirdDrawBox);
    if (!(box && box.maxX > box.minX)) box = thirdBuilt.arm.bounds;
    if (!(box && box.maxX > box.minX)) box = meshBounds(thirdBuilt.arm.pieces);
    return box && box.maxX > box.minX ? box : null;
  }
  const castSphere = new Float32Array(4);   // MWNPC16: the body's world sphere, one a rig, rewritten per cast
  /** MWNPC16: THE BODY CASTS ITS OWN SHAPE - its mesh, posed as last drawn or skinned, recorded for the shadow maps alone
   *  (renderer.recordShadowBody) under a sphere about its box, `center` that box's middle in the world and `half` the
   *  box's half-width and half-height. AUDIT MWNPC16-18 A3: `anchored` - a body that never walks (the lane's word), which
   *  the lo tier's lamps take. */
  function castBody(model, center, halfW, halfH, anchored = false) {
    castSphere[0] = center[0]; castSphere[1] = center[1]; castSphere[2] = center[2];
    castSphere[3] = Math.hypot(halfW, halfH);
    renderer.recordShadowBody(thirdMesh, model, castSphere, anchored);
  }
  /** Pack the posed third-person pieces and put them on the GPU - the
   *  ONE upload both the wheel (update) and the inventory figure use.
   *  AUDIT 33 F1: the figure used to gate on thirdActive(), which
   *  demands viewMode === 'third' and a mesh the wheel had uploaded -
   *  so in first person, the default, the inventory showed the classic
   *  doll and the model never appeared. The body's pieces are posed at
   *  build regardless of view; only the upload was view-gated. */
  /**
   * MWNPC1: DOES THE THIRD BODY SKIN ON THE GPU THIS POSE? Asked BEFORE the pose (update's third arm, figure), since
   * the answer decides whether poseAssembly blends the pieces on the CPU at all. The body is laid out the first time
   * it is asked for a set of pieces (a weapon or torch swap hands the rig a new list, and releases the mesh); a
   * layout refused - a vertex past the shader's influences - answers false for that list, its sentence on the notes,
   * and the CPU skin draws it as it always did. The door shut mid-session lets a skinned mesh go.
   */
  function thirdSkinReady(t) {
    if (!gpuSkinOn(renderer)) { if (thirdMesh && thirdMesh.skin) releaseThirdMesh(); return false; }
    if (thirdSkin && skinSamePieces(thirdSkin, t.arm.pieces)) return true;
    if (thirdSkinRefused === t.arm.pieces) return false;
    const layout = skinLayout(t.arm.pieces);
    if (!layout.ok) {
      thirdSkinRefused = t.arm.pieces;
      const say = `third body: skinned on the CPU - ${layout.reason}`;
      if (!notes.includes(say)) notes.push(say);
      return false;
    }
    if (thirdMesh) releaseThirdMesh();   // a CPU mesh, or a GPU one laid out of other pieces
    thirdSkin = layout;
    return true;
  }

  function uploadThirdMesh(t) {
    // MWNPC1: THE GPU SKIN'S UPLOAD - the static stream once, the palette every pose, the ranges' boxes off it
    if (thirdSkin && gpuSkinOn(renderer) && skinSamePieces(thirdSkin, t.arm.pieces)) {
      if (!thirdMesh) {
        const packed = packSkinStream(thirdSkin, pieceLanes);
        thirdMesh = renderer.createSkinnedCharacterMesh(packed.stream, { floats: packed.floats, pairs: thirdSkin.pairs, width: thirdSkin.width, height: thirdSkin.height });
        thirdMesh.ranges = packed.ranges;
        hangRangeTextures(thirdMesh.ranges, t.textures);
      } else {
        // MW-BOW1 x MWNPC1: a part the weapon clock re-posed (the bow drawing, the arrow on its ArrowBone) - its corners alone
        for (const m of restreamMovedRows(thirdSkin, pieceLanes)) renderer.updateSkinStream(thirdMesh, m.offset, m.data);
      }
      writeSkinPalette(thirdSkin, t.arm);
      renderer.updateSkinPalette(thirdMesh, thirdSkin.palette);
      foldRangeBoxes(thirdMesh.ranges);   // PR-BOW1: off the palette's boxes (rule 42), or the CPU fold when it ran
      return thirdMesh;
    }
    if (thirdMesh && thirdMesh.skin) releaseThirdMesh();   // MWNPC1: back to the CPU skin - its mesh is the packed one
    thirdPacked = packFpArm(t.arm.pieces, thirdPacked);
    if (!thirdMesh) {
      thirdMesh = renderer.createCharacterMesh(thirdPacked.packed, { uv: true, bounds: false });   // MW-CROWD: drawn only through the sprite target (drawRigSpriteBox), which casts nothing - no sphere to walk at every pose
      thirdMesh.ranges = thirdPacked.ranges;
      hangRangeTextures(thirdMesh.ranges, t.textures);
    } else {
      renderer.updateCharacterMesh(thirdMesh, thirdPacked.packed);
    }
    foldRangeBoxes(thirdMesh.ranges);   // PR-BOW1: the per-range boxes drawThird folds over what it draws
    return thirdMesh;
  }

  // hasAnimation: ANY source names the group (animation.cpp). WHICH
  // source plays it is a separate question, answered in reverse below.
  const hasGroup = (n) => { const r = rig(); return !!r && !!r.sources && anySourceHasGroup(r.sources, n); };

  /** MF1: the third body's OWN idle for the drawn stance - the same
   *  ladder refreshIdle climbs (composeStanceGroup: asked group, short
   *  group, bare base) over the body's sources, not the arm's - and the
   *  pick kept per body and group, so a repaint picks nothing twice.
   *  Null when the body's .kf names no idle this stance can reach. */
  const portraitPicks = new WeakMap();   // third body -> Map(group -> pick)
  function portraitPose(t) {
    if (!t || !t.ok || !t.sources) return null;
    const type = animWeaponType(t.mwType ?? (built && built.mwType), false, spellReady);
    const composed = composeStanceGroup(FP_IDLE_BASE, type, (n) => anySourceHasGroup(t.sources, n));
    if (!composed.group) return null;
    let memo = portraitPicks.get(t);
    if (!memo) { memo = new Map(); portraitPicks.set(t, memo); }
    if (!memo.has(composed.group)) memo.set(composed.group, pickAnimSource(t.sources, composed.group, resetClip, { loopFallback: true }));
    return memo.get(composed.group);
  }

  /** MWNPC4: chooseRandomGroup (character.cpp): the groups `<prefix>1`, `<prefix>2`, ... counted while the body's
   *  sources carry each, one of them picked - by `roll`, where the reference rolls its world PRNG (a roll the caller
   *  keeps, so the same blow plays the same recoil on every machine, and no random stream of the port's is drawn).
   *  Null when the body carries none - the reference's roll then names a group that is not there,
   *  and plays nothing. */
  function chooseRandomGroup(prefix, roll) {
    const r = rig();
    if (!r || !r.sources) return null;
    let n = 0;
    while (anySourceHasGroup(r.sources, `${prefix}${n + 1}`)) n++;
    if (!n) return null;
    return `${prefix}${1 + ((((roll | 0) % n) + n) % n)}`;
  }

  /** The source currently posing the arm - the one that won the clip
   *  being drawn, because its tracks are the ones the pose reads. */
  let poseSource = null;

  /** The file's time for a key of the CURRENT weapon group, as
   *  getTextKeyTime is always called (character.cpp:1241): the group, a
   *  colon-space, and the action. -1 when the file has no such key. */
  // MW-D29: getTextKeyTime asks EVERY source in reverse
  // (animation.cpp:840-854), not the one the idle was picked from.
  const keyTime = (action) => (weaponGroup && rig()
    ? sourcesKeyTime(rig().sources, `${weaponGroup}: ${action}`) : -1);

  /** Play a section of the weapon group. Returns FALSE and leaves the
   *  slot empty when the file has no such window - it never substitutes
   *  a different one, because a substituted attack animation is the
   *  reverted arc's whole failure mode in miniature. */
  function playAction(start, stop, startPoint = 0, reversed = false) {
    if (!rig() || !weaponGroup) return false;
    const pick = pickAnimSource(rig().sources, weaponGroup, resetClip, { start, stop, startPoint });
    if (!pick) {
      actionState = null;
      notes.push(`${weaponGroup}: no source has "${weaponGroup}: ${start}" and "${weaponGroup}: ${stop}"`);
      return false;
    }
    actionState = pick.state;
    actionState.reversed = !!reversed;   // MS1: the pose reads this window backwards
    actionSource = pick.source;
    return true;
  }

  /**
   * REFRESHIDLEANIMS, the first-person half (character.cpp:773-830).
   *
   * Called EVERY FRAME, exactly as the reference calls it, and its early
   * return is what keeps that cheap: the same group still playing is left
   * alone. What it is NOT is a one-shot at build time - the group depends
   * on the drawn weapon, so sheathing has to be able to change it without
   * anything else being torn down.
   */
  function refreshIdle(force = false) {
    if (!built || !built.ok || dead) return;   // MWNPC4: a dead actor's states are no longer refreshed
    // MWNPC9: refreshIdleAnims' non-biped arm (character.cpp:680-685) - a creature lets its idle go while an upper-body
    // action, a movement or a recoil plays, and takes it up again from its start once none does
    if (nonBiped() && ((upper !== UPPER_BODY.None && upper !== UPPER_BODY.WeaponEquipped) || movementState || hitState)) {
      idleState = null; idleGroup = null; idleSource = null;
      return;
    }
    const type = stanceOf();   // MWNPC9: a non-biped's bare stance
    // MW-D52: the idle STATE picks the base - "idlesneak" while sneaking
    // on the ground where a source carries it, else the plain idle with
    // its weapon suffix. The sneak idle takes no suffix and no loop dice.
    const base = idleBaseFor({ sneaking, inJump: !!jumpState, hasGroup });
    const compose = () => (base === FP_IDLE_SNEAK ? { group: base } : composeStanceGroup(base, type, hasGroup));
    if (!force && idleState && idleState.playing) {
      // Only the GROUP can have gone stale; a playing idle of the right
      // group is left exactly where it is.
      const composed = compose();
      if (composed.group === idleGroup) return;
    }
    const composed = compose();
    if (!composed.group) { idleState = null; idleGroup = null; return; }
    // Rule 10's condition: the dice roll happens only when the stance HAS
    // a short group. Bare hands away idle forever.
    const short = base === FP_IDLE_SNEAK ? null : weaponShortGroup(type);
    const loopCount = short ? FP_IDLE_LOOPS() : Infinity;
    // :822-825 - a restart of the SAME group resumes from where it was.
    const startPoint = idleGroup === composed.group ? clipCompletion(idleState) : 0;
    const pick = pickAnimSource(rig().sources, composed.group, resetClip,
      { loopFallback: true, loopCount, startPoint });
    if (!pick) {
      idleState = null; idleGroup = null;
      notes.push(`idle: no source gives "${composed.group}" a start and a stop key`);
      return;
    }
    idleGroup = composed.group;
    idleState = pick.state;
    idleSource = pick.source;
  }

  /** resetCurrentIdleState (:1850-1853 via mResetIdleOnAttackEnd): drop
   *  the idle so the next refresh replays it from its start with a fresh
   *  loop count, rather than resuming mid-swing-shaped. */
  function resetIdle() { idleState = null; idleGroup = null; refreshIdle(true); }

  /** MW-D51: updateCarriedLeftVisible - "Shields/torches shouldn't be
   *  visible during any operation involving two hands": the carried
   *  light hides while the drawn type carries the TwoHanded bit -
   *  carriedLeftVisible below. Sheathed, the drawn type is None and the
   *  torch is up. */
  /** CLIMB6: the climb's request in the THIRD-PERSON body's space - the snapshot's body feet and yaw are the ones the
   *  hosts draw it at (drawThird: bodyFeetAt, bodyYawFor), the race's scales its own. Off the wall the last request
   *  fades with the law's weight, held where it was on the body (the hands leave the stone with it). */
  /** CARDS2b: the SEAT's request in the rig - the climb rig's own solver over player/seatPose.js's world request
   *  (`cam.seat`: { feet, yaw, top }), the hips on the chair and the hands on the table. A seated body never climbs, so
   *  the seat rides the climb's slot - and it wins it: a climb still easing out (climbLast, for up to its OUT_TAU tail)
   *  never holds a body that has sat down (AUDIT CARDS D5). */
  function thirdSeat(cam) {
    const rs = (built && built.raceScale) || { weight: 1, height: 1 };
    return seatRequestFor(cam && cam.seat, { unitsPerMetre: MW_UNITS_PER_METER, weight: rs.weight, height: rs.height });   // AUDIT CARDS D2: at this body's race
  }
  /** COATS3D: the SADDLE's request in the rig - player/seatPose.js saddleRequestFor over the horse's seat this frame
   *  (`cam.saddle`: { feet, seat, yaw, lean }), at this body's race: the hips on the seat, the feet in the stirrups,
   *  the hands on the reins. Astride, the body never climbs either. */
  function thirdSaddle(cam) {
    const rs = (built && built.raceScale) || { weight: 1, height: 1 };
    return saddleRequestFor(cam && cam.saddle, { unitsPerMetre: MW_UNITS_PER_METER, weight: rs.weight, height: rs.height });
  }
  function thirdClimb(cw, cam) {
    if (cam && cam.seat) { climbLast = null; return thirdSeat(cam); }   // CARDS2b: seated - the seat, over any climb's tail
    if (cam && cam.saddle) { climbLast = null; return thirdSaddle(cam); }   // COATS3D: astride - the saddle, over any climb's tail
    if (!(cw && cw.w > 0)) { climbLast = null; return null; }
    const snap = cam && cam.climb;
    if (snap && snap.feet) {
      const rs = (built && built.raceScale) || { weight: 1, height: 1 };
      climbLast = climbRequestToRig(cw, { feet: snap.feet, yaw: snap.yaw, unitsPerMetre: MW_UNITS_PER_METER, weight: rs.weight, height: rs.height });
      return climbLast;
    }
    return climbLast ? { ...climbLast, w: cw.w,
      // A completed vault may release after its last mapped frame (the motor already removed the snapshot).
      hands: cw.hands.L.w > 0 || cw.hands.R.w > 0 ? climbLast.hands : null,
    } : null;
  }
  /** CLIMB6: ...and the FIRST-PERSON arms' - the hands only, each reaching along the line from the rig's eye through
   *  where its hold stands on screen (the arms are laid over the world: the grip covers the stone in the picture). The
   *  rig's eye is its camera node, as the lens stands it (last frame's pose; the sneak's and the bob's offset with it). */
  function firstClimb(cw, cam) {
    if (!(cw && cw.w > 0) || !cam || !cam.pos || !built.arm.mats) return null;
    const node = built.arm.mats.get(built.cameraRef);
    if (!node) return null;
    const rigEye = [node.t[0] + fpOffset[0], node.t[1] + fpOffset[1], node.t[2] + fpOffset[2]];
    return climbRequestToFirstPerson(cw, { eye: cam.pos, yaw: cam.yaw || 0, pitch: cam.pitch || 0, fov: fieldOfView(), lensFov: FP_FIELD_OF_VIEW, lensPitch: followCam ? 0 : (cam.pitch || 0), rigEye, unitsPerMetre: MW_UNITS_PER_METER });
  }
  // ---- TWO-HANDS: the second hand on the body (combat/twoHands/mirrorRig.js) and the run's pump -----------------------------
  const attackingNow = () => upper === UPPER_BODY.AttackWindUp || upper === UPPER_BODY.AttackRelease || upper === UPPER_BODY.AttackEnd;
  /** The left hand's weapon shows on rig `r`: a pair is held, a weapon is in hand (drawn, no spell), and the rig bound
   *  one on its Weapon Bone Left. The blade's alone - the arm's composition is pairHeld's. */
  const offShown = (r) => handsMode === 'dual' && weaponInHand() && !!(r && r.offWeapon);
  /**
   * TWO-HANDS AUDIT: THE PAIR IS IN THE HANDS - both weapons drawn, nothing else in them (handsTaken - AUDIT 2: a sheet,
   * the stone and death as well as a spell) - from the first frame of the right
   * hand's draw to the last of its sheathe (Equipping and Unequipping whole: the hands go to the hilts before the attach
   * key and leave them after the detach). The second arm is composed exactly then, on every rig, whether or not the rig
   * could hang the left blade (offShown, the blade's own, keeps the weapon's attach and detach keys). The draw was
   * composed only from its attach key, the sheathe to its end: the left arm drew unmirrored and was carried up mid-draw.
   */
  const pairHeld = () => handsMode === 'dual' && !handsTaken(built) && (weaponShown || upper === UPPER_BODY.Equipping || upper === UPPER_BODY.Unequipping);
  /**
   * TWO-HANDS AUDIT 2: SOMETHING ELSE HAS THE HANDS on rig `r` - a sheet held, the stone, a spell readied or cast, death,
   * a body with no arms to compose (a creature that is no biped, the beast) or no rig: no composition, and no pair in the
   * hands for the guard to lower (pairHeld). The guard read only the spell of these: a sheet raised mid-blow kept the
   * sheet's own hand lowered for the blow's whole length (112 frames), and the stone the climbing hand.
   */
  const handsTaken = (r) => !r || !r.ok || dead || nonBiped() || !!held || climbHands || spellStance() || !!r.werewolf;
  /** The idle clip as it stands - the hand at rest under the other's blow. Null with no idle playing. */
  const idleClip = () => (idleState && idleSource ? { tracks: idleSource.trackMap, sampleTrack, time: poseTime(idleState) } : null);
  /**
   * TWO-HANDS FIELD: THE STRIDE'S OTHER HALF - the movement clip that poses the body this frame (no blow, recoil or death
   * over it), at its time half a loop on (strideOppositeTime). Null standing, or under anything else.
   */
  const strideOpposite = () => {
    if (deathState || actionState || hitState || !movementState || !movementSource) return null;
    const time = strideOppositeTime(movementState, poseTime(movementState), movementSource.keys);
    return time == null ? null : { tracks: movementSource.trackMap, sampleTrack, time };
  };
  /**
   * Which fist attack `type`'s clip throws on rig `r` - measured, not assumed (Morrowind's hand-to-hand groups throw with
   * either hand by attack): the wrist that travels the farther from the attack's "start" to its "hit" (mirrorRig.js
   * strikingSide), in the source that carries both keys of the weapon group (the one the blow plays from), sampled once
   * per clip and kept. A backhand plays the same two poses, so it is the same answer (TWO-HANDS AUDIT: asked before the
   * blow is played - attack() picks the clip's way by it). Null where the keys or the bones are not there to measure.
   */
  function clipStrikeSide(rigKey, r, type) {
    const key = `${rigKey}:${weaponGroup}:${type}`;
    if (strikeSides.has(key)) return strikeSides.get(key);
    let side = null;
    const pick = weaponGroup && r.sources ? pickAnimSource(r.sources, weaponGroup, resetClip, { start: `${type} start`, stop: `${type} hit` }) : null;
    const t0 = pick ? getTextKeyTime(pick.source.keys, `${weaponGroup}: ${type} start`) : -1;
    const t1 = pick ? getTextKeyTime(pick.source.keys, `${weaponGroup}: ${type} hit`) : -1;
    if (t0 >= 0 && t1 >= 0 && r.arm && r.arm.fns && r.arm.skeleton) {
      const at = (time) => r.arm.fns.poseSkeleton(r.arm.skeleton, pick.source.trackMap, sampleTrack, time, { accumRoot: r.accumRoot });
      side = strikingSide(r.arm.skeleton, GRAPH_ROOT, r.arm.fns.skelMats, at(t0), at(t1));
    }
    strikeSides.set(key, side);
    return side;
  }
  /**
   * THE SECOND HAND'S COMPOSITION on rig `r` this frame (combat/twoHands/mirrorRig.js's request):
   *   a pair at rest   - the left arm the right's mirror: both weapons up, as the stance holds the one;
   *   the right's blow - the clip swings the right; the left holds the idle's right arm, mirrored;
   *   the left's blow  - the whole body in the mirror (the left swings the clip's blow, the torso turns with it) and the
   *                      right arm the idle's own;
   *   the fists        - as the clip has them, but a blow thrown by the hand its clip does not throw with: the whole body
   *                      in the mirror, the other fist held where the idle holds it.
   * Every composition change is carried from where the arms were (POSE.LIMB_TAU, ClimbPose's limb law - no pop). Nothing
   * for a sheet held, the stone, a spell, the dead, a beast.
   */
  function mirrorFor(rigKey, r, dt) {
    const req = { carry: { key: 'none', dt, tau: POSE.LIMB_TAU, state: mirrorCarry[rigKey] }, dip: null };
    // TWO-HANDS FIELD (Nerd-Garden-Co: "No left arm"): the first-person arms mirror across the PICTURE - the eye's own middle - not
    // the chest the clip posed (mirrorRig.js pictureMirrorArm): the lens is the camera node, moved fpOffset across
    if (rigKey === 'first' && r && r.cameraRef != null) req.plane = { ref: r.cameraRef, dx: fpOffset[0] };
    // TWO-HANDS AUDIT 2: hands something else has take neither a composition nor the guard - under a key of their own,
    // so whatever the pair had laid on the arms (its composition, its guard's dip) is CARRIED off them by the mirror's
    // carry, never dropped in a frame. The first cut kept the dip under every gate (to ease it away): the sheet's hand,
    // the stone's and the spell's were turned down at the shoulder by the pair's guard
    if (handsTaken(r)) { req.carry.key = 'taken'; return req; }
    req.dip = pairDip();   // TWO-HANDS AUDIT: the guard, over every composition below
    const idle = idleClip();
    if (pairHeld()) {   // TWO-HANDS AUDIT: the pair in the hands, not the left blade bound - a rig that cannot hang it still holds two
      if (attackingNow() && attackHand === 'L') {
        req.full = true;
        if (idle) req.limbs = { R: { clip: idle, side: 'R', mirror: false } };
        req.carry.key = 'dual:L';
      } else if (attackingNow()) {
        req.limbs = { L: idle ? { clip: idle, side: 'R', mirror: true } : { pose: null, side: 'R', mirror: true } };
        req.carry.key = 'dual:R';
      } else {
        // TWO-HANDS FIELD (Nerd-Garden-Co: "Both arms swing the same direction"): on the move the left arm is the right's mirror
        // HALF A STRIDE ON (strideOpposite) - the arms swing against each other as the clip's own two do, each blade
        // still carried as the right carries its own. The frame's own right arm, mirrored, swung both arms together
        const stride = strideOpposite();
        req.limbs = { L: stride ? { clip: stride, side: 'R', mirror: true } : { pose: null, side: 'R', mirror: true } };
        req.carry.key = stride ? 'dual:stride' : 'dual';
      }
      return req;
    }
    if (handsMode === 'fists' && attackingNow() && attackHand && attackType) {
      const side = clipStrikeSide(rigKey, r, attackType);
      if (side && side !== attackHand) {
        req.full = true;
        if (idle) req.limbs = { [side]: { clip: idle, side, mirror: false } };
        req.carry.key = `fists:${attackHand}`;
      }
    }
    return req;
  }
  /**
   * TWO-HANDS AUDIT: THE PAIR'S GUARD (Nerd-Garden-Co: "When attacking with a weapon, the other weapon in hand should lower
   * slightly") - the sprite lane's law on the body: while one hand of a pair strikes, the OTHER arm is lowered, its weight
   * eased in fast and out slower (handsLaw.js guardStep: GUARD.IN_TAU, GUARD.OUT_TAU), one weight a hand, stepped once a
   * frame. Stepped whatever the composition, so an arm lowered as its pair is put away rises on the same law.
   */
  function stepPairGuard(dt) {
    for (const h of /** @type {const} */ (['L', 'R'])) {
      pairGuard[h] = guardStep(pairGuard[h], pairHeld() && attackingNow() && !!attackHand && attackHand !== h, dt);
      if (pairGuard[h] < 1e-3) pairGuard[h] = 0;
    }
  }
  /** TWO-HANDS AUDIT: the angle each arm is lowered at its shoulder this frame (mirrorRig.js's `dip`), or null. */
  const pairDip = () => {
    if (!(pairGuard.L > 0 || pairGuard.R > 0)) return null;
    const d = guardDipNow();
    return { L: pairGuard.L * (d?.L ?? 0), R: pairGuard.R * (d?.R ?? 0) };
  };
  /**
   * TWO-HANDS AUDIT 2: THE GUARD'S ANGLES, MEASURED ONCE PER BOUND BLADE - each arm's at full guard (pairGuardDip), its
   * drop the blade it holds (guardLensDrop: the right hand's 'weapon' piece, the left's 'offweapon', the fists' tuck for a
   * hand with none), on the build's rest pose. Asked the first time a pair guards and again only when a blade is bound
   * anew (the pieces are the memo's key): every build used to measure it, an NPC's and a peer's too, which never hold a
   * pair (the mirror's whole plan read for two numbers).
   */
  function guardDipNow() {
    const b = built;
    if (!b || !b.ok || !b.arm) return null;
    const right = b.arm.pieces.find((p) => p.slot === 'weapon') ?? null, left = b.arm.pieces.find((p) => p.slot === 'offweapon') ?? null;
    if (guardDipMemo && guardDipMemo.of === b && guardDipMemo.right === right && guardDipMemo.left === left) return guardDipMemo.dip;
    const mats = b.restMats ?? b.arm.mats;
    const drop = { R: guardLensDrop(b.arm, mats, b.cameraRef, right), L: guardLensDrop(b.arm, mats, b.cameraRef, left) };
    guardDipMemo = { of: b, right, left, drop, dip: pairGuardDip(b.arm, b.cameraRef, mats, drop) };
    return guardDipMemo.dip;
  }
  /** TWO-HANDS AUDIT: THE PORTRAIT'S PAIR (figure()) - a pair carried is a pair shown: the left arm the drawn stance's
   *  right in the mirror, as the world holds a pair at rest (mirrorFor's 'dual'); still - no carry, a portrait has no last
   *  frame. Null with one hand. The portrait posed without it showed one arm up and the left blade by whatever the last
   *  world frame of the body had flagged. */
  const portraitMirror = () => (handsMode === 'dual' ? { limbs: { L: { pose: null, side: 'R', mirror: true } } } : null);
  /** The run's pump, stepped once a frame: its weight (up as a run starts, away as it ends, at once for a punch - the
   *  sprite lane's law) and its stride's phase - FOLLOWING the rig's own when it hands one (setRunHands' `phase`: the head
   *  bob's clock, so the hands stroke with the steps the camera bobs on; TWO-HANDS AUDIT 2: never jumping when the bob's
   *  clock does - handsLaw.js runPhaseFollow, the sprite lane's law too), else walked by the speed. First person alone:
   *  the body's own run group swings its arms. */
  function stepRunPump(dt) {
    const fresh = !(runPump.w > 0);   // nothing of the pump drawn: the bob's phase at once
    runPump.w = runWeightStep(runPump.w, runPump.wanted && viewMode === 'first', attackingNow(), dt);
    if (!runPump.wanted && runPump.w < 1e-3) runPump.w = 0;
    if (runPump.wanted || runPump.w > 0) runPump.phase = runPhaseFollow(runPump.phase, runPump.given, runPump.speed, dt, fresh);
  }
  /**
   * THE RUNNING HANDS, the first-person arms' (handsLaw.js RUN_3D): each hand at its stroke's place on the arms' own
   * picture - a line from the rig's eye (the camera node, as firstClimb takes it) through its share of the frame, the
   * point `d` metres out along it - reached by the climb's solver (combat/climbRig.js) with the fist clenched, the palm
   * turned in and the elbow out and back. Every line and way is laid in the arm LENS's frame (TWO-HANDS AUDIT, as
   * climbRequestToFirstPerson lays the climb's): pitched with the look where the arms follow the law (follow-camera
   * off), so the stroke stands where it does on the picture whichever way the player looks - laid on the unpitched
   * frame, a look half a radian down lifted the hands 0.4 rad up the picture. At the pump's own weight: it is solved
   * UNDER the climb's request (poseAssembly's `run`), which takes the hands on from wherever the run put them. Null
   * while the pump has no weight.
   */
  function firstRun(cam) {
    runPump.targets = null;
    if (!(runPump.w > 0) || !cam || !built.arm.mats) return null;
    const node = built.arm.mats.get(built.cameraRef);
    if (!node) return null;
    const eye = [node.t[0] + fpOffset[0], node.t[1] + fpOffset[1], node.t[2] + fpOffset[2]];
    const tanV = Math.tan(FP_FIELD_OF_VIEW / 2);
    const aspect = lastFrame && lastFrame.rect && lastFrame.rect.h > 0 ? lastFrame.rect.w / lastFrame.rect.h : 16 / 9;
    const lensPitch = followCam ? 0 : (cam.pitch || 0);
    const cl = Math.cos(lensPitch), sl = Math.sin(lensPitch);
    // across, ahead and up on the lens (its right [1,0,0], its forward [0,cl,sl], its up [0,-sl,cl]) in the rig's space
    const lens = (x, y, z) => [x, y * cl - z * sl, y * sl + z * cl];
    const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
    const hand = (side) => {
      const p = pumpTarget3D(runPump.phase, side);
      const out = side === 'R' ? 1 : -1;
      const dir = unit(lens(out * p.x * tanV * aspect, 1, p.y * tanV));
      const k = p.d * MW_UNITS_PER_METER;
      return {
        at: [eye[0] + dir[0] * k, eye[1] + dir[1] * k, eye[2] + dir[2] * k],
        fingers: unit(lens(-out * 0.25, 0.9, 0.35)), palm: lens(-out, 0, 0), pole: unit(lens(out * 0.5, -0.6, -0.6)),
        curl: RUN_3D.CURL, w: 1,
      };
    };
    const hands = { L: hand('L'), R: hand('R') };
    runPump.targets = { eye, L: hands.L.at, R: hands.R.at };   // what the hands were asked to reach, for the card and the pins
    return { w: runPump.w, hands };
  }
  function torchVisible() {
    if (!torchLit || !built || !built.ok) return false;
    // AUDIT MW-TORCH F2: a light that resolved to NOTHING on this rig
    // (no LIGH record, its mesh not attached, no Shield Bone) is not in
    // the carried-left slot - the reference conditions "torch" on a
    // Light actually instanced there. Per rig: the arm and the body
    // resolve independently.
    const r = rig();
    if (!r || !r.torch) return false;
    return carriedLeftVisible(animWeaponType(built.mwType, sheathed, spellReady));
  }
  /** HT-WAIST: the lantern at the waist shows while it is lit and bound on the body - and NOT by the carried-left
   *  rule: it is in no hand, so no two-handed operation puts it away. */
  function hipVisible() {
    return hipLit && !!(thirdBuilt && thirdBuilt.ok && thirdBuilt.hipLight);
  }
  /** HT-WAIST: one frame of the swing, off the body's motion - the motor's bag the movement slot already reads
   *  (`cam.move`: the input axes and the applied speed), the heading's turn, and the walk clip's phase while one
   *  plays - written into the hang's attitude for the pose that follows. At rest it settles plumb. */
  function stepHipSwing(cam, dt) {
    const hang = thirdBuilt && thirdBuilt.hipHang;
    if (!hang) return;
    const mv = (cam && cam.move) || null;
    const f = mv ? (mv.forward || 0) : 0, st = mv ? (mv.strafe || 0) : 0;
    const len = Math.hypot(f, st);
    const speed = len > 0 && mv ? (mv.speed || 0) : 0;
    const yaw = cam ? (cam.yaw || 0) : 0;
    const yawRate = hipYaw != null && dt > 0 ? wrapAngle(yaw - hipYaw) / dt : 0;
    hipYaw = yaw;
    stepLanternSwing(hipSwing, dt, {
      forward: len > 0 ? speed * f / len : 0,
      side: len > 0 ? speed * st / len : 0,
      yawRate,
      stride: movementState && speed > 0 ? clipCompletion(movementState) % 1 : null,
    });
    lanternSwingMatrix(hipSwing, hang.rot);
  }
  /** MW-D51: the "torch" slot's refresh, the reference's own lines
   *  (character.cpp, update(): a Light in Slot_CarriedLeft and the
   *  carried-left visible -> play "torch" at Priority_Torch on
   *  BlendMask_LeftArm, start to stop, looping; else disable it). The
   *  group lives in base_anim.kf (mwAnim.js's LOOPING_ANIMATIONS names
   *  it) - a rig whose sources lack it is asked once and holds the
   *  torch in the idle's own left hand. */
  /** NGC-Q: an effect hides with the part it was authored on - the torch's
   *  flame with the torch (MW-D51's carried-left rule), a weapon's with
   *  the weapon. Anything else is always drawn. */
  function effectHidden(eff) {
    if (eff.slot === 'torch') return !torchVisible();
    // TWO-HANDS AUDIT 2: a blade's effect hides where its blade does (the ranges' rule, update()): the stone takes the hands
    // in either view, a sheet the first person's - its effect drew on in the air where the hidden blade would hang
    const bladeAway = climbHands || (viewMode === 'first' && !!held);
    if (eff.slot === 'offweapon') return !offShown(rig()) || bladeAway;   // TWO-HANDS
    if (eff.slot === HIP_LIGHT_SLOT) return !hipVisible();   // HT-WAIST
    if (eff.slot === 'weapon') return !weaponInHand() || bladeAway;
    return false;
  }
  /** MW-CAST1: THE HANDS CAST EMPTY. OpenMW shows no weapon for the Spell stance - showWeapons is false while the
   *  weapon type is Spell (character.cpp: the equip of a spell never attaches one; Morrowind-Rules.md [C] "equip
   *  attach") - so a readied spell, and a cast still in the hands, put the weapon out of them on both rigs. */
  const spellStance = () => spellReady || upper === UPPER_BODY.Casting;
  const weaponInHand = () => weaponShown && !spellStance();
  function refreshTorch(force = false) {
    if (!torchVisible()) { torchState = null; torchSource = null; torchGroup = null; return; }
    if (!force && torchState && torchState.playing) return;
    const r = rig();
    if (!force && torchMissRig === r) return;
    const pick = r ? pickAnimSource(r.sources, TORCH_GROUP, resetClip, { loopFallback: true }) : null;
    if (!pick) {
      torchState = null; torchSource = null; torchGroup = null; torchMissRig = r;
      const say = `torch: no source gives "${TORCH_GROUP}" a start and a stop key - the light hangs in the idle's left hand`;
      if (!notes.includes(say)) notes.push(say);
      return;
    }
    torchMissRig = null;
    torchGroup = TORCH_GROUP; torchState = pick.state; torchSource = pick.source;
  }

  function resetMovement() {
    movementState = null; movementGroup = null; movementSource = null; movementBase = null;
    movementStance = null;
  }

  /** resetCurrentJumpState (character.cpp:350-354). */
  function resetJump() {
    jumpState = null; jumpGroup = null; jumpSource = null; jumpStance = null;
    jumpKind = null;
  }

  /** The velocity the clip itself travels at, so the played speed can
   *  scale to the actor's real speed (character.cpp:743-752): the
   *  accum root's horizontal displacement over the clip, falling back
   *  to the reference's own constants when a clip carries none. */
  let movementAnimSpeed = MOVEMENT_FALLBACK_SPEED.walk;

  /**
   * MW-D26: REFRESHMOVEMENTANIMS + the movestate selection, per frame
   * (character.cpp:639-759, :2297-2330). The state derives from the
   * frame's movement INPUT (the reference's movement-settings vector)
   * carried on the camera dep; the group composes the weapon's short
   * suffix through the same one ladder the idle rides, plus movement's
   * own run->walk swap; a same-group refresh resumes from where it was
   * (:711-713); and a group nothing serves RESETS the slot rather than
   * substituting a wrong clip (:701-707).
   *
   * TURNING (character.cpp:2321-2329, 2355-2366): third person only,
   * never sneaking; the state holds 0.05s past the last rotation so
   * per-frame mouse deltas do not flicker it. The reference's
   * isTurning() reads the movement-settings rotation channel; this
   * port's yaw is mouse-driven per frame, so the hold IS the port of
   * the threshold, stated rather than smuggled.
   */
  /**
   * MW-D39: REFRESHJUMPANIMS (character.cpp:494-532), fed by the
   * frame's derived JumpState (jumpAnimState above the fold in
   * mwFirstPerson.js - update()'s :2195-2296, animation half).
   *
   * The reference's laws, kept in its own order:
   *   - the early-out is `jump == mJumpState` unless forced (:496);
   *     the force here is the weapon-stance transition, MW-D29's law
   *     carried over from movement - a sword drawn mid-air recomposes
   *     jump -> jump1h THAT frame;
   *   - None resets the jump slot AND the idle (:499-505 - the idle
   *     replays from its start when a jump ends over it);
   *   - the group is "jump" + the weapon short suffix through
   *     fallbackShortWeaponGroup's ladder (:508-513), which
   *     composeStanceGroup already IS (MW-D26's one-home law); a name
   *     nothing serves resets both, exactly as None does (:515-520);
   *   - startAtLoop (:522): a forced re-pick in the SAME state starts
   *     at "loop start" (resetClip carries Animation::reset's own
   *     ": start" fallback for it, :986-991), so a mid-air stance
   *     change does not replay the takeoff;
   *   - InAir plays start -> stop with unbounded loops and NO
   *     loopfallback (:528-529 - a group with real loop keys loops
   *     forever, one without plays once and HOLDS its last pose, which
   *     is the reference's autodisable=false falling pose);
   *   - Landing plays ONCE from "loop stop" to "stop" (:531). A group
   *     with no "jump: loop stop" key fails the pick - which is
   *     Animation::reset:992 returning false and the reference's play
   *     silently doing nothing: no landing animation is the correct
   *     outcome for data that carries none.
   *
   * Returns the frame's inJump, which gates the movestate ladder
   * (character.cpp:2296 - it runs only inside `if (!mInJump)`).
   */
  function refreshJump(mv) {
    if (!built || !built.ok || dead) return false;   // MWNPC4: nor its jump
    const derived = jumpAnimState({
      grounded: mv ? mv.grounded !== false : true,
      swimming: !!(mv && mv.swimming),
      levitating: !!(mv && mv.levitating),
      jumpQueued: !!(mv && mv.jumping),
      priorInAir: jumpKind === 'inair',
      jumpPlaying: !!(jumpState && jumpState.playing),
    });
    const stance = stanceOf();   // MWNPC9
    const force = !!jumpState && jumpStance !== stance;
    if (!force && derived.jump === jumpKind) return derived.inJump;   // :496
    if (!derived.jump) {
      if (jumpState) { resetJump(); resetIdle(); }   // :499-505
      else resetJump();
      return derived.inJump;
    }
    const composed = composeStanceGroup('jump', stance, hasGroup);   // :508-513
    if (!composed.group) {
      if (jumpState) { resetJump(); resetIdle(); }   // :515-520
      else resetJump();
      return derived.inJump;
    }
    const startAtLoop = derived.jump === jumpKind;   // :522
    const pick = derived.jump === 'inair'
      ? pickAnimSource(rig().sources, composed.group, resetClip,
        { start: startAtLoop ? 'loop start' : 'start', stop: 'stop', loopCount: Infinity })
      : pickAnimSource(rig().sources, composed.group, resetClip,
        { start: 'loop stop', stop: 'stop', loopCount: 0 });
    if (!pick) {
      // The Landing arm lands here on loop-key-less data; the InAir arm
      // on a group hasGroup approved whose keys resetClip refuses.
      // Either way the reference's outcome is a jump slot with nothing
      // playing (:515-520 / Animation::reset:992).
      if (jumpState) { resetJump(); resetIdle(); }
      else resetJump();
      return derived.inJump;
    }
    jumpState = pick.state;
    jumpSource = pick.source;
    jumpGroup = composed.group;
    jumpStance = stance;
    jumpKind = derived.jump;
    return derived.inJump;
  }

  function refreshMovement(cam, dt, inJump = false) {
    if (!built || !built.ok || dead) return;   // MWNPC4: nor its movement
    const yaw = cam ? (cam.yaw || 0) : 0;
    let yawRate = 0;
    if (lastYaw != null && dt > 0) {
      // ONCRASH1: one step, not a loop. A PEER's rig reads this camera
      // (net/peer/peerBodies.js peerCamera), so `yaw` is the wire's there.
      const d = wrapAngle(yaw - lastYaw);
      yawRate = d / dt;
      if (d !== 0) { turnDir = Math.sign(d); turnHold = 0.05; }
      else { turnHold -= dt; if (turnHold <= 0) turnDir = 0; }
    }
    lastYaw = yaw;
    const mv = (cam && cam.move) || null;
    // MW-D39: the movestate ladder runs only inside `if (!mInJump)`
    // (character.cpp:2296) - airborne, the movement slot EMPTIES and
    // the jump slot beneath it is what shows. The null flows into the
    // existing empty-movement branch, which already carries the
    // reset-both law (:646-651).
    const base = inJump ? null : movementAnimState({
      forward: mv ? mv.forward : 0,
      strafe: mv ? mv.strafe : 0,
      running: !!(mv && mv.running),
      sneaking,
      turning: turnDir,
      thirdPerson: viewMode === 'third' && !nonBiped(),   // MWNPC9: turning animations are a biped's (character.cpp:2178)
    });
    if (!base) {
      // MW-D29: the frame the movement EMPTIES while one was playing,
      // the idle resets with it (character.cpp:646-651) - so it replays
      // from its start with freshly rolled loop dice (:824, :811)
      // instead of resuming mid-clip on a stale counter.
      if (movementState) { resetMovement(); resetIdle(); }
      return;
    }
    const isTurn = base.startsWith('turn');
    // MW-D29: the STANCE is part of the early-out key. The reference
    // forces refreshMovementAnims on every weapon-type transition
    // (forcestateupdate at character.cpp:1361/:1372/:1431 flows into
    // refreshCurrentAnims -> refreshMovementAnims(force)), so drawing a
    // sword mid-walk re-composes walkforward -> walkforward1h THAT
    // frame - the port's old gate keyed on the movestate name alone and
    // kept the bare-handed walk playing with the sword out.
    const stance = stanceOf();   // MWNPC9: a non-biped's bare walk
    const fresh = !(movementState && movementState.playing
      && movementBase === base && movementStance === stance);
    if (fresh) {
      const composed = composeMovementGroup(base, stance, hasGroup);
      if (!composed.group) {
        if (movementState) { resetMovement(); resetIdle(); }   // :701-707 resets BOTH
        movementBase = base; movementStance = stance;
        return;
      }
      if (!(movementState && movementState.playing && movementGroup === composed.group)) {
        const startPoint = movementGroup === composed.group ? clipCompletion(movementState) : 0;
        const pick = pickAnimSource(rig().sources, composed.group, resetClip,
          { loopFallback: true, loopCount: Infinity, startPoint });
        if (!pick) {
          resetMovement();
          notes.push(`movement: no source gives "${composed.group}" a start and a stop key`);
          movementBase = base; movementStance = stance;   // AUDIT MWBODY A14: remembered, or the note is pushed again every frame
          return;
        }
        movementGroup = composed.group;
        movementState = pick.state;
        movementSource = pick.source;
      }
      movementBase = base; movementStance = stance;
      // MW-D29: the clip speed refreshes on EVERY state change, not only
      // a re-pick - the reference assigns mMovementAnimSpeed whenever
      // refreshMovementAnims runs (character.cpp:743-752), and the
      // fallback constant reads the FRESH state's run/sneak, which is
      // exactly the run->walk-swap case where the clip stays put and
      // the state does not. That half stands.
      //
      // PX29 - REVERTED AT NGC'S DIRECTION, and recorded as the
      // DECLARED DIVERGENCE it is. MW-D29 also changed WHICH source
      // answers for the velocity: from the one source that won the
      // group pick to getVelocity's multi-source walk
      // (animation.cpp:1267-1338). In first person that is invisible -
      // the .1st clips carry no accumulation-root movement, every
      // source answers 0, and the fallback constants decide. In THIRD
      // person the body's clips carry real movement, so the walk can
      // answer with a DIFFERENT source's velocity than the clip
      // actually playing, and the divisor changes under a sprint that
      // did not change: Nerd-Garden-Co watched the third-person sprint alter and
      // asked for it back. The picked source's own velocity is the
      // number that matches the clip on screen, which is the property
      // that matters more here than the citation. If a future 1:1
      // sweep wants the multi-source walk again it must come with
      // Nerd-Garden-Co's eye on the sprint, not a line number.
      const vel = movementSource ? sourceVelocityOf(movementSource, movementGroup) : 0;
      movementAnimSpeed = vel > 1 ? vel
        : sneaking ? MOVEMENT_FALLBACK_SPEED.sneak
          : (mv && mv.running) ? MOVEMENT_FALLBACK_SPEED.run : MOVEMENT_FALLBACK_SPEED.walk;
    }
    // The rate follows the LIVE speed every frame (character.cpp:2392-2408),
    // AFTER the pick so a fresh clip's own velocity is what divides: a
    // turn plays at min(1.5, |rot|/dt/pi); everything else at actual
    // speed / clip speed, capped at 10 - the port's meters crossing to
    // MW units through the one bridge, because the clip's velocity is
    // in MW units.
    movementRate = isTurn
      ? turnAnimSpeed(yawRate)
      : clampRate(((mv && mv.speed ? mv.speed : 0) * MW_UNITS_PER_METER) / movementAnimSpeed);
  }

  /** Rule 9's long group for the CURRENT stance, and the equip/unequip
   *  and attack sections all live in it. */
  function refreshWeaponGroup() {
    if (!built || !built.ok) { weaponGroup = null; return; }
    const type = animWeaponType(built.mwType, sheathed, spellReady);
    weaponGroup = composeWeaponGroup(type, hasGroup).group;
  }

  /** ANIMATION::HANDLETEXTKEY's first-person consequences. Rule 47's
   *  group test is `mine` - a key of another group crossed by this
   *  playhead is not this animation's business. */
  function onActionKey(text, time, mine) {
    if (!mine || !weaponGroup) return;
    const action = text.slice(weaponGroup.length + 2);
    // showWeapons(true/false) at the attach/detach keys - the
    // listener's own branches (CharacterController::handleTextKey,
    // character.cpp:1074-1087), gated there on Equipping/Unequipping
    // exactly as the machine is here.
    if (action === EQUIP_KEYS.attach) weaponShown = true;
    else if (action === UNEQUIP_KEYS.detach) weaponShown = false;
    // RULE 24's ranged actions (character.cpp:1153-1165). Two keys
    // attach and one releases, and "shoot follow attach" is the second
    // attach - the round that goes on the string during the
    // follow-through, which is why a bow looks loaded again before the
    // animation has finished.
    else if (action === 'shoot attach' || action === 'shoot follow attach') arrowShown = true;
    // MW-D42 (Nerd-Garden-Co: the arrow damages ON CLICK instead of following the
    // bow animation): the release is now SIGNALLED, not just drawn.
    // Rule 24's note at Morrowind-Rules.md:246-255 kept every gameplay
    // key with Daggerfall's machine so two clocks could not disagree
    // about when a blow lands, and it was right that they must not -
    // but it settled the disagreement by making the ARM follow nothing.
    // The shot left on frame 4 of the classic clock while the arm was
    // still drawing. One clock still decides, and it is still
    // Daggerfall's machine that owns damage; what changes is WHEN it is
    // allowed to say so for a bow the arm is animating.
    else if (action === 'shoot release') { arrowShown = false; shootReleased = true; }
    // MW-CAST1: THE SPELL LEAVES HERE - "<type> release" in the spellcast group, where OpenMW casts it
    // (character.cpp handleTextKey: `groupname == "spellcast" && action == mAttackType + " release"`). Signalled, as
    // MW-D42 signals the bow's; Daggerfall's engine still resolves the spell (fpsSpellCasting holds its release for it).
    else if (upper === UPPER_BODY.Casting && attackType && action === `${attackType} release`) castReleased = true;
  }

  /** PREPAREHIT's strength half (character.cpp:1250-1259), which is the
   *  ONLY thing that decides which of small/medium/large follow keys the
   *  blow ends on and how much of the release it skips. */
  function windUpStrength() {
    if (!actionState) return 1;
    const f = calculateWindUp(actionState.time, keyTime(`${attackType} min attack`),
      keyTime(`${attackType} max attack`));
    // The sentinel is NOT zero: a group with no wind-up window gets a
    // random 0.1..1.0 blow, which is how creature attacks with no
    // min/max keys still vary.
    return f === -1 ? Math.min(1, 0.1 + Math.random()) : f;
  }

  /** UpperBodyState::AttackWindUp -> AttackRelease (:1725-1790). */
  function beginRelease() {
    attackStrength = windUpStrength();
    upper = UPPER_BODY.AttackRelease;
    const k = attackKeys(attackType, attackStrength, { reversed: attackReversed });
    const startPoint = releaseSkip(rig().keys, weaponGroup, attackType, attackStrength);
    if (!playAction(k.release.start, k.release.stop, startPoint, k.reversed)) beginFollow();
    // MW-PACE1: the release ENDS on the blow - "<type> hit" - so it is fitted to the machine's hit, from where the
    // arm is now: a wind-up that ran a frame long is made up here, not carried into the damage.
    else if (blowPlan) blowPlan.rate = blowRate(actionState.stopTime - actionState.time, blowPlan.hitAt - blowPlan.clock);
  }

  /** AttackRelease -> AttackEnd (:1793-1812): the follow-through, whose
   *  key names carry the strength word for a melee blow and do not for a
   *  shot. */
  function beginFollow() {
    upper = UPPER_BODY.AttackEnd;
    const k = attackKeys(attackType, attackStrength, { reversed: attackReversed });
    if (!playAction(k.follow.start, k.follow.stop, 0, k.reversed)) endAttack();
    // MW-PACE1: and the follow-through ends where the machine's blow does, so the next blow finds the arm ready.
    else if (blowPlan) blowPlan.rate = blowRate(actionState.stopTime - actionState.time, blowPlan.seconds - blowPlan.clock);
  }

  /** AttackEnd -> WeaponEquipped (:1821-1856). */
  function endAttack() {
    actionState = null;
    actionSource = null;
    reloadCrossbow();
    upper = UPPER_BODY.WeaponEquipped;
    attackType = null;
    attackHand = null;   // TWO-HANDS
    blowPlan = null;
    if (resetIdleOnAttackEnd) { resetIdleOnAttackEnd = false; resetIdle(); }
  }

  /**
   * MWNPC9: A NON-BIPED CREATURE'S BLOW (character.cpp:1355-1363 and :1529-1532): "Randomize attacks for non-bipedal
   * creatures" - one of its attack groups by the roll (chooseRandomAttackAnimation: "attack" + chooseRandomGroup), played
   * "start" to "stop" in ONE section, its blow landing on the group's "hit" key (on its start, when it has none -
   * handleTextKey). The section stands as the follow-through (AttackEnd), so the machine's next blow cuts it as it cuts
   * a person's, and stepUpper's endAttack frees the claws at its stop. Paced to the machine's blow: the playhead reaches
   * "hit" at the hit (MW-PACE1), or - with no hit key - the stop at the blow's end.
   */
  function creatureAttack(roll, blow) {
    if (dead) return null;
    if (upper === UPPER_BODY.AttackEnd) endAttack();
    if (upper !== UPPER_BODY.WeaponEquipped) return null;
    const g = chooseRandomGroup('attack', roll);
    const pick = g ? pickAnimSource(rig().sources, g, resetClip, { start: 'start', stop: 'stop', loopCount: 0 }) : null;
    if (!pick) return null;
    actionState = pick.state; actionSource = pick.source;
    upper = UPPER_BODY.AttackEnd;
    attackType = g; holdWindUp = false; attackStrength = 1;
    resetIdleOnAttackEnd = true;
    blowPlan = null;
    if (blow && blow.hitAt > 0 && blow.seconds >= blow.hitAt && Number.isFinite(blow.seconds)) {
      const st = actionState;
      const hit = getTextKeyTime(pick.source.keys, `${g}: hit`);
      const rate = hit > st.startTime ? blowRate(hit - st.startTime, blow.hitAt) : blowRate(st.stopTime - st.startTime, blow.seconds);
      blowPlan = { seconds: blow.seconds, hitAt: blow.hitAt, clock: 0, rate };
    }
    refreshIdle();   // a non-biped lets its idle go
    return g;
  }
  let creatureCasts = 0;   // MWNPC9: the roll a non-biped's casts pick their attack by

  /**
   * MW-PACE1: A BLOW'S PACE, said ahead. The machine has begun a strike and `blow` says when its hit lands and when
   * it is done; the wind-up runs at the rate that brings the playhead from "<type> start" through the release to its
   * "<type> hit" by `hitAt`, and each later section is re-fitted from where the arm stands when it begins (beginRelease,
   * beginFollow). Null - the record's pace - for a shot (the bow's hit waits for the arm's own "shoot release",
   * MW-D42), a held wind-up, or a schedule that says nothing.
   */
  function blowPace(blow, k) {
    if (!blow || attackType === MW_SHOOT_ATTACK || holdWindUp) return null;
    if (!(blow.hitAt > 0) || !(blow.seconds >= blow.hitAt) || !Number.isFinite(blow.seconds)) return null;
    const span = (a, b) => { const t0 = keyTime(a); const t1 = keyTime(b); return t0 >= 0 && t1 > t0 ? t1 - t0 : 0; };
    const toHit = (actionState ? actionState.stopTime - actionState.startTime : 0) + span(k.release.start, k.release.stop);
    if (!(toHit > 0)) return null;
    return { seconds: blow.seconds, hitAt: blow.hitAt, clock: 0, rate: blowRate(toHit, blow.hitAt) };
  }

  /** character.cpp:1827-1829 - the end of Equipping, AttackEnd or
   *  Casting. The condition is reloadsItself's; see its header for why
   *  Daggerfall can never satisfy it. */
  function reloadCrossbow() {
    if (built && built.ok && built.arrow && reloadsItself(built.mwType)) arrowShown = true;
  }

  /** UPDATEWEAPONSTATE's tail, run once per frame: every transition here
   *  is "the section that was playing has finished". */
  function stepUpper() {
    const playing = !!(actionState && actionState.playing);
    if (playing) return;
    switch (upper) {
      case UPPER_BODY.Equipping:
        actionState = null; actionSource = null;
        // MW-D28: attachArrow runs when Equipping OR AttackEnd finishes
        // (character.cpp:1824-1828) - the crossbow comes up LOADED, not
        // empty until the first shot's follow-through.
        reloadCrossbow();
        upper = UPPER_BODY.WeaponEquipped;
        if (resetIdleOnAttackEnd) { resetIdleOnAttackEnd = false; resetIdle(); }
        break;
      case UPPER_BODY.Unequipping:
        // :1857-1859 - THIS is where the weapon type becomes None, and
        // with it the stance drops to the bare "idle" of rule 10's
        // endless loop.
        actionState = null; actionSource = null;
        upper = UPPER_BODY.None;
        sheathed = true;
        refreshWeaponGroup();
        refreshIdle(true);
        break;
      case UPPER_BODY.AttackWindUp:
        // THE BOW HOLDS HERE and nothing else does. The reference leaves
        // AttackWindUp when getAttackingOrSpell() goes false - the button
        // came up - so a weapon the player cannot charge leaves it the
        // instant the wind-up section ends, at full strength. Daggerfall's
        // melee swing is exactly that: uncharged, so released at max.
        if (!holdWindUp) beginRelease();
        break;
      case UPPER_BODY.AttackRelease:
        beginFollow();
        break;
      case UPPER_BODY.AttackEnd:
        endAttack();
        break;
      case UPPER_BODY.Casting:
        // MW-D39: the cast's section finished - back to the stance, and
        // the idle replays from its start (the reference's own
        // resetCurrentIdleState on leaving an upper-body action).
        // AUDIT WORLD C2: the stance a sheathed caster came from is None.
        actionState = null;
        actionSource = null;
        upper = sheathed ? UPPER_BODY.None : UPPER_BODY.WeaponEquipped;
        attackType = null;
        if (resetIdleOnAttackEnd) { resetIdleOnAttackEnd = false; resetIdle(); }
        // MW-CAST1: the spell went while the hands still cast - the stance it left drops now, not mid-motion
        if (unreadyAfterCast) { unreadyAfterCast = false; spellReady = false; refreshWeaponGroup(); resetIdle(); resetMovement(); }
        break;
      default:
        if (actionState) actionState = null;
        break;
    }
  }

  /**
   * NGC-S1 (Nerd-Garden-Co: "Shields sometimes do not show up in the morrowind
   * paperdoll"): THE COALESCED TABLE AND HAND GO THE MOMENT THE RIG IS
   * FREE, WHICHEVER PATH FREED IT - the one home for the flush, so a
   * third door that takes `busy` cannot forget half of it.
   *
   * PX25 and PX26 F3 each gave their own setter the "a change mid-build
   * is not dropped" law and each wired the flush into build()'s finally
   * alone. But build() is not the only thing that holds `busy`:
   * setWeapon's incremental swap takes it too (it reopens the archives
   * and fetches the weapon's NIFs), and its finally cleared the flag and
   * notified the listeners WITHOUT ever looking at what had queued up
   * behind it. So a worn change that landed while a weapon swap was in
   * flight was stored in pendingWorn and never applied - Home.md's ASYNC
   * NEVER DROPS, the same defect refreshPaperDoll's re-entrancy guard
   * had.
   *
   * A SHIELD is what a player notices, because a shield is the worn
   * piece that travels with a hand: equipping one bumps a held
   * two-hander (systems/equip.js's `a shield bumps a held 2H`,
   * ItemEquipTable.EquipItem), and the pack hands the rig the table and
   * the hand on every action - so "equip a weapon, then equip a shield"
   * is two actions with an archive fetch running between them, and the
   * shield's table is the one that lands in the gap. Outside a window
   * weaponRig's frame tick re-reads the equip table every frame and the
   * loss heals itself unseen; while the inventory is up the frame does
   * not reach that tick (PX25's own note), which is exactly where the
   * paperdoll is being looked at. Hence "sometimes".
   */
  function flushPending() {
    if (pendingBuild) {   // AUDIT MW-TORCH F6: a queued build supersedes what was queued for the rig it replaces
      const o = pendingBuild; pendingBuild = null; pendingWorn = null; pendingWeapon = null; pendingTorch = null; pendingHipLight = null; pendingWerewolf = null; pendingVampire = null; pendingOff = undefined;
      api.build(o);
      return;
    }
    if (pendingWerewolf !== null) { const w = pendingWerewolf; pendingWerewolf = null; api.setWerewolf(w.want); }   // WEREWOLF1: the form first - the table below waits on its build
    if (pendingVampire !== null) { const v = pendingVampire; pendingVampire = null; api.setVampire(v); }   // PORTRAIT3D: and the curse's face
    if (pendingWorn) { const p = pendingWorn; pendingWorn = null; api.setWorn(p); }
    if (pendingWeapon) { const w = pendingWeapon; pendingWeapon = null; api.setWeapon(w.item, { hasAmmo: w.hasAmmo, ammoCount: w.ammoCount }); }   // AUDIT 68 X7-pendingweapon-drops-ammocount: the quiver's count rides the queue
    if (pendingOff !== undefined) { const o = pendingOff; pendingOff = undefined; api.setOffWeapon(o); }   // TWO-HANDS: the left hand's, after the right's
    if (pendingTorch !== null) { const l = pendingTorch; pendingTorch = null; api.setTorch(l); }   // MW-D51
    if (pendingHipLight !== null) { const l = pendingHipLight; pendingHipLight = null; api.setHipLight(l); }   // HT-WAIST
  }

  const api = {
    attach(r, cam) { renderer = r || null; camera = cam || null; },
    active,
    ready,
    /** MWA3: WHO the standing arm was built for - the identity third
     *  of the last build's opts (race, sex, face), or null before any
     *  build. autoBuildArms (weaponRig.js) compares it against the
     *  entity at every door, because this rig is a module singleton
     *  and `ready()` alone says only that SOME arm stands - an
     *  Argonian save loaded over a human's standing arm kept the
     *  human's body until the pack was toggled off and on. */
    builtFor() { return built && built.ok && lastBuildOpts ? { race: lastBuildOpts.race ?? null, female: !!lastBuildOpts.female, faceIndex: lastBuildOpts.faceIndex | 0, werewolf: !!lastBuildOpts.werewolf, vampire: !!lastBuildOpts.vampire } : null; },   // WEREWOLF1: and the form; PORTRAIT3D: and the curse's face   // AUDIT MW-TORCH: null when nothing stands - an unloaded or refused rig was built for no one
    /** MW-EARLY: WHO THE ARM IS BEING BUILT FOR - the identity third of
     *  the build that will stand once the queue drains (the queued one,
     *  else the one in flight), or null when no build is under way. The
     *  world's load door starts the build off the save before the world
     *  is read (weaponRig.js prebuildArmsForSave), and the restore's
     *  autoBuildArms reaches its door while that build still runs: this
     *  is how it knows the build under way IS its build, rather than
     *  queueing a second of the same body behind it. */
    buildingFor() {
      const o = pendingBuild ?? buildingOpts;
      return o ? { race: o.race ?? null, female: !!o.female, faceIndex: o.faceIndex | 0, werewolf: !!o.werewolf, vampire: !!o.vampire } : null;   // WEREWOLF1 (the merge): and the form; PORTRAIT3D: and the curse's face
    },
    get frames() { return frames; },

    async build(opts) {
      // AUDIT MW-TORCH F6: A BUILD THAT ARRIVES MID-BUILD IS QUEUED, the
      // law PX25/PX26 gave the worn table and the hand. autoBuildArms's
      // door is reached by a load landing while the last load's build
      // still runs (seconds long), and a refusal there left the NEW
      // character on the OLD one's body until the next door - MWA3's
      // report by another road. The latest opts wait and run the moment
      // the in-flight build settles; the worn/hand/light queued for the
      // rig being replaced go with it (the build's opts carry theirs).
      if (busy) { pendingBuild = opts; return { ok: false, stage: 'build', error: 'already building - queued behind it', queued: true }; }
      busy = true;
      buildingOpts = opts ?? null;   // MW-EARLY
      const gen = buildGen;
      try {
        const res = await buildFpArm(opts);
        // AUDIT MW-TORCH F7: unloaded while the archives were open (the
        // pack's Off, Remove data): the result is dead on arrival, not
        // installed over the unload.
        if (gen !== buildGen) return { ok: false, stage: 'build', error: 'unloaded while building' };
        releaseMesh();
        releaseThirdMesh();
        built = res;
        packed = null;
        thirdPacked = null;
        // MW-D24: the body rides the same build. A refused body is a
        // named note, and the machine stands back up in first person -
        // the one view that cannot be missing.
        thirdBuilt = res && res.ok ? (res.third || null) : null;
        viewMode = res && res.ok && res.creature && thirdBuilt ? 'third' : 'first';   // MWNPC9: a creature is its body, from the first frame
        wornKey = fpWeaponKey(opts && opts.weapon, !!(opts && opts.hasAmmo));
        // TWO-HANDS: a new rig measures its clips afresh, and holds the left hand's weapon the build bound (AUDIT 2: the one
        // the rig's own rebuild carried over - `offWeapon`), or binds it at the next frame's door
        offKey = res && res.ok && !res.werewolf && opts && opts.offWeapon ? fpWeaponKey(opts.offWeapon, false) : null;
        strikeSides.clear(); mirrorCarry.first = {}; mirrorCarry.third = {};
        wornWeaponKey = fpWeaponKey(opts && opts.weapon, false);   // WEAPON-GLOW1 (AUDIT NET-1): the hand the mesh holds
        wornEquipKey = wornEquipKeyOf(opts && opts.armor);
        lastBuildOpts = opts ? { ...opts } : null;
        buildDeps = (opts && opts.deps) || null;
        idleState = null; actionState = null; idleGroup = null; weaponGroup = null; weaponClock = { group: null, value: 0 };   // MW-BOW1: no group, no state
        movementState = null; movementGroup = null; movementSource = null; movementBase = null;
        jumpState = null; jumpGroup = null; jumpSource = null; jumpStance = null; jumpKind = null;   // MW-D39
        lastYaw = null; turnDir = 0; turnHold = 0;
        upper = UPPER_BODY.None; attackType = null; holdWindUp = false;
        weaponShown = false; arrowShown = false; notes.length = 0; aimFactor = 0; sneaking = false;
        idleSource = null; actionSource = null; poseSource = null;
        // A REBUILT ARM STARTS SHEATHED, whatever the last one was doing.
        // The build is triggered by a button, and the player is not
        // mid-swing when they press it; carrying a stale AttackRelease
        // across a rebuild would leave the machine waiting for a clip
        // that no longer exists.
        sheathed = true;
        // MW-D51: the light the build was asked for is the light in
        // hand; the torch slot re-picks on the new rig's sources.
        torchLit = !!(opts && opts.torch);
        torchState = null; torchSource = null; torchGroup = null; torchMissRig = null;
        // HT-WAIST: likewise the lantern at the waist; the new body's hang starts plumb and still.
        hipLit = !!(opts && opts.hipLight);
        if (thirdBuilt && thirdBuilt.ok) thirdBuilt.hipHang = thirdBuilt.arm.pieces.find((p) => p.slot === HIP_LIGHT_SLOT)?.hang ?? null;
        Object.assign(hipSwing, createLanternSwing()); hipYaw = null;
        if (!res.ok) { reason = `${res.stage}: ${res.error}`; built = res; return res; }
        refreshWeaponGroup();
        refreshIdle(true);
        refreshTorch(true);
        if (!idleState) {
          built = null;
          reason = 'clip: no idle group this stance can reach';
          return { ok: false, stage: 'clip', error: reason };
        }
        reason = 'built';
        return res;
      } finally {
        busy = false;
        buildingOpts = null;   // MW-EARLY: settled - `built` says who stands now
        // MW-D36: whoever shows the body (the pack's figure) repaints
        // when a build settles, ok or not - D32 rebuilds on every equip
        // change, asynchronously, and a panel drawn before the rebuild
        // lands would show the old clothes on the new equip table.
        for (const fn of listeners) { try { fn(); } catch { /* a dead panel is not the rig's problem */ } }
        // PX25/PX26: the table and the hand that arrived mid-build go now.
        flushPending();
      }
    },

    /** MW-D36: subscribe to build/unload settlements; returns the
     *  unsubscribe. */
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

    unload() {
      buildGen += 1;   // AUDIT MW-TORCH F7: a build in flight lands dead
      adoptMemoGeneration(memoGenOf);   // AUDIT 68 S08-fparm-gen-cache-leak: a bumped generation's memos go with the rig
      pendingBuild = null; lastBuildOpts = null;
      buildingOpts = null;   // MW-EARLY: the build in flight lands dead, so it stands for nobody - a door after this builds again
      castFxGen += 1; releaseCastFx();   // MW-SPELLFX1: the casting hands' glow goes with the rig, and one still loading lands dead
      releaseMesh(); built = null; packed = null;
      offKey = null; pendingOff = undefined; strikeSides.clear(); mirrorCarry.first = {}; mirrorCarry.third = {};   // TWO-HANDS
      held = null; heldMemo = null; lastFrame = null; drewLast = false;   // MAP3: the sheet goes with the rig
      releaseThirdMesh(); thirdBuilt = null; thirdPacked = null; viewMode = 'first';
      movementState = null; movementGroup = null; movementSource = null; movementBase = null;
      jumpState = null; jumpGroup = null; jumpSource = null; jumpStance = null; jumpKind = null;   // MW-D39
      lastYaw = null; turnDir = 0; turnHold = 0;
      idleState = null; actionState = null; idleGroup = null; weaponGroup = null; weaponClock = { group: null, value: 0 };   // MW-BOW1: no group, no state
      upper = UPPER_BODY.None; attackType = null; holdWindUp = false;
      weaponShown = false; arrowShown = false;
      notes.length = 0; aimFactor = 0; sneaking = false;
      idleSource = null; actionSource = null; poseSource = null;
      torchLit = false; torchState = null; torchSource = null; torchGroup = null; torchMissRig = null;   // MW-D51
      hipLit = false; pendingHipLight = null; Object.assign(hipSwing, createLanternSwing()); hipYaw = null;   // HT-WAIST
      pendingWerewolf = null;   // WEREWOLF1
      pendingVampire = null;   // PORTRAIT3D
      reason = 'unloaded';
      for (const fn of listeners) { try { fn(); } catch { /* see build() */ } }
    },

    /**
     * THE DRAWN/SHEATHED SWITCH, which is a whole animation state and not
     * a boolean the draw path reads.
     *
     * Rule 8: sheathed is weapon type None - the bare "idle" group with
     * rule 10's endless loop and no weapon in shot. Drawn is the weapon's
     * own type, its "idle<short>" stance, and the equip section played
     * once on the way in. The reference reaches this through
     * updateWeaponState comparing `weaptype` to `mWeaponType`
     * (character.cpp:1382-1500); here the caller says which it wants and
     * the same two sections play.
     */
    setSheathed(next) {
      const want = !!next;
      if (!built || !built.ok) return false;
      if (want === sheathed) return false;
      // THE TWO HALVES ARE NOT SYMMETRIC, and that asymmetry is the rule.
      //
      // Drawing sets mWeaponType to the new type AS THE EQUIP ANIMATION
      // STARTS (character.cpp:1495-1496), so the stance becomes "idle1h"
      // immediately. Sheathing does NOT: mWeaponType stays the old type
      // for the whole unequip section and only becomes None when it
      // finishes (:1857-1859). Flipping it early would compose the
      // unequip section's group name from a weapon that is already gone -
      // the animation would look for "unequip start" in the bare-handed
      // group and find nothing, and the weapon would vanish rather than
      // be put away.
      if (want) {
        // :1384 - the guard against restarting the unequip we are
        // already playing, which the per-frame sync makes load-bearing.
        if (upper === UPPER_BODY.Unequipping) return false;
        // MW-D28: the OTHER half of :1383-1384's guard, which the port
        // had dropped - `mUpperBodyState <= UpperBodyState::AttackWindUp`.
        // The wind-up may be interrupted by a sheathe; the release and
        // the follow-through may NOT: the attack runs out first and the
        // per-frame sync starts the unequip on the next frame, exactly
        // as the reference's per-frame updateWeaponState does.
        if (upper === UPPER_BODY.AttackRelease || upper === UPPER_BODY.AttackEnd) return false;
        if (upper === UPPER_BODY.None || !weaponGroup) {
          sheathed = true; weaponShown = false; arrowShown = false;
          refreshWeaponGroup(); refreshIdle(true);
          return true;
        }
        upper = UPPER_BODY.Unequipping;
        // If the file has no "unequip detach" key the weapon is hidden
        // by hand, immediately (:1412-1414).
        const detach = keyTime(UNEQUIP_KEYS.detach);
        if (!playAction(UNEQUIP_KEYS.start, UNEQUIP_KEYS.stop, 0)) {
          upper = UPPER_BODY.None; sheathed = true; weaponShown = false; arrowShown = false;
          refreshWeaponGroup(); refreshIdle(true);
          return true;
        }
        if (detach < 0) weaponShown = false;
        // detachArrow() (character.cpp:1410), unconditionally, as the
        // unequip section starts - not at its "unequip detach" key.
        arrowShown = false;
        return true;
      }
      sheathed = false;
      refreshWeaponGroup();
      upper = UPPER_BODY.Equipping;
      resetIdleOnAttackEnd = true;
      const attach = keyTime(EQUIP_KEYS.attach);
      if (!playAction(EQUIP_KEYS.start, EQUIP_KEYS.stop, 0)) { upper = UPPER_BODY.WeaponEquipped; weaponShown = true; }
      // :1468-1472 - no "equip attach" key means show the weapon now.
      if (attach < 0) weaponShown = true;
      refreshIdle(true);
      return true;
    },

    /**
     * MW-D19: THE WEAPON FOLLOWS THE HAND. The arm was a one-shot
     * snapshot of the equip state at build time - the ONLY caller of
     * build() is the card's button, so a weapon equipped after it was
     * pressed never reached the hand, and one equipped before it never
     * left. The reference re-resolves the weapon whenever the equip
     * slot changes (updateEquippedWeapon destroys and re-creates the
     * weapon's PartHolder; rule 57's hide-not-remove is for
     * draw/sheathe of the SAME weapon, which weaponShown still does).
     *
     * The fast path is synchronous and per-frame cheap: the caller
     * hands in what the hand holds every frame, and nothing happens
     * until fpWeaponKey says the identity changed. The slow path
     * reopens the stored archives for the one mesh fetch, resolves
     * through resolveWeaponParts - the build's own door - swaps the
     * weapon and arrow pieces on the live assembly, and re-equips if
     * the old weapon was drawn.
     */
    /** MW-D32: THE BODY FOLLOWS THE EQUIP TABLE. One key compare per
     *  frame, exactly setWeapon's shape; a change rebuilds the whole
     *  rig through build() with the new worn list, because worn
     *  verdicts reshape the SKIN rows (shadows) and not just an
     *  attachment - an in-place rebind cannot express "the right hand
     *  skin is gone now". The rebuild runs while the inventory is open
     *  and the game paused, which is when equipment changes. */
    setWorn(pieces) {
      if (!built || !built.ok || !lastBuildOpts) return false;
      // PX25: A CHANGE DURING A REBUILD IS NOT DROPPED. The pack hands
      // over the table on every action now, and two quick equips land
      // the second while the first is still building; returning false
      // here left the key unmoved and the body one change behind until
      // something else asked. The latest table waits and is applied the
      // moment the in-flight build settles.
      // AUDIT 68 S08-fparm-busy-queue-drops-latest: queued BEFORE the
      // key compare - mid-build the key is the in-flight table's, so
      // X->Y->X compared X equal and left Y queued. The flush compares.
      if (busy) { pendingWorn = pieces; return false; }
      const key = wornEquipKeyOf(pieces);
      if (key === wornEquipKey) return false;
      wornEquipKey = key;
      // WEREWOLF1: THE WOLF WEARS NONE OF IT - the table is kept for the way back, and the wolf is not rebuilt
      if (lastBuildOpts.werewolf) { lastBuildOpts = { ...lastBuildOpts, armor: pieces }; return false; }
      return this.build({ ...lastBuildOpts, armor: pieces, weapon: lastBuildOpts.weapon });
    },
    /**
     * WEREWOLF1: THE BODY FOLLOWS THE CURSE. weaponRig hands the rig, every frame, whether the player is a
     * transformed werewolf; a change rebuilds the whole rig through build() as the wolf or back as the person,
     * as OpenMW's updateParts does when the NPC type changes (npcanimation.cpp:578-584 -> rebuild()). The fast path
     * is one boolean compare. It does not need a standing rig: a wolf refused (no Bloodmoon attached) must still be
     * able to turn back into the person it was, and a person refused must not be asked again each frame - the
     * compare is against the last build's opts, which a refusal keeps.
     */
    setWerewolf(on) {
      const want = !!on;
      // AUDIT D6: queued BEFORE the opts are asked for - a form asked during the very first build waits for it.
      // AUDIT D4: a build already queued behind the one in flight (a door: a load, the pack, the sheathing tile)
      // TAKES the form - it is the newer word, and a queued build clears whatever else was queued for the rig it
      // replaces; kept apart, the door's stale form was built and the turn back was lost.
      if (busy) {
        if (pendingBuild) pendingBuild = { ...pendingBuild, werewolf: want };
        else pendingWerewolf = { want };
        return false;
      }
      if (!lastBuildOpts) return false;
      if (want === !!lastBuildOpts.werewolf) return false;
      return this.build({ ...lastBuildOpts, werewolf: want });
    },
    /**
     * PORTRAIT3D (the owner: "Do this" - the curse's face): THE FACE FOLLOWS THE CURSE. A vampire's body wears the
     * race's vampire head (MWNPC14, getVampireHead), the cure gives the face back - setWerewolf's law: one boolean
     * compare against the last build's opts, a change one build; asked mid-build, a queued build takes it, else it
     * waits for the build in flight.
     */
    setVampire(on) {
      const want = !!on;
      if (busy) {
        if (pendingBuild) pendingBuild = { ...pendingBuild, vampire: want };
        else pendingVampire = want;
        return false;
      }
      if (!lastBuildOpts) return false;
      if (want === !!lastBuildOpts.vampire) return false;
      return this.build({ ...lastBuildOpts, vampire: want });
    },
    setWeapon(item, { hasAmmo = false, ammoCount = null } = {}) {
      if (!built || !built.ok) return false;
      // PX26 F3: A SWAP DURING A BUILD IS NOT DROPPED, the same law
      // PX25 gave the worn table. The pack now hands the hand over on
      // every action, and a sword swapped while the body is rebuilding
      // for the cloak before it would have been lost with the key
      // unmoved - the wheel would show the old blade until something
      // else changed. The latest hand waits and goes when the build
      // settles.
      // AUDIT 68 S08-fparm-busy-queue-drops-latest: the WHOLE request,
      // queued before the key compare (wornKey is the old hand until a
      // swap lands, so switching back mid-swap was dropped).
      if (busy) { pendingWeapon = { item, hasAmmo, ammoCount }; return false; }
      // WEREWOLF1 (AUDIT D7/C5): THE WOLF HOLDS NOTHING, whatever the hand the game hands it (the claws, a debug
      // weapon) - setTorch's and setHipLight's law; the person's hand waits in the build opts for the way back
      if (built.werewolf) return false;
      const key = fpWeaponKey(item, hasAmmo);
      if (key === wornKey) return false;
      // AUDIT 68 X7-fparm-swap-rejection-unhandled: a swap that failed on
      // THIS rig is not retried by the per-frame door; another weapon, a
      // rebuild or a re-attach (a new rig) asks again.
      if (built.weaponFailed === key) return false;
      busy = true;
      const token = built;
      token.weaponFailed = null;
      return (async () => {
        try {
          const d = buildDeps || await import('../scenes/dataSource.js');
          const archives = await d.loadMorrowindArchives();
          // Unloaded or rebuilt while the archives opened: this swap's
          // target is gone, and the newer state already carries its own
          // wornKey. Walk away.
          if (built !== token) return false;
          const find = (p) => findLoaded(archives, p);
          // MW-LOAD: covers the weapon and arrow meshes both resolves
          // below read synchronously - this rig's and, further down, the
          // third-person one's. The two resolves pick the SAME records
          // off the same allWeapons, so one load serves both.
          await loadFromArchives(archives, weaponPartPaths({ weapon: item, hasAmmo, allWeapons: token.allWeapons, has: archiveHas(archives) }));   // MW-D50
          const resolved = resolveWeaponParts({
            weapon: item, hasAmmo, allWeapons: token.allWeapons, find,
            skeletonBytes: token.skeletonBytes, has: archiveHas(archives),   // MW-D50
          });
          // MW-D24: the SAME swap on the third-person body - same door
          // (resolveWeaponParts), this rig's own skeleton bytes, so the
          // bow lands on ITS "Weapon Bone Left" and the arrow test runs
          // against bones this rig actually has.
          // AUDIT 68 X7-fparm-swap-rejection-unhandled: RESOLVED HERE,
          // before either rig changes - findLoaded throws for a load that
          // failed, and a throw after the first-person rebind left that
          // rig half-swapped.
          const t = thirdBuilt && thirdBuilt.ok ? thirdBuilt : null;
          let tResolved = null;
          let tHolster = null;
          if (t) {
            tResolved = resolveWeaponParts({
              weapon: item, hasAmmo, allWeapons: token.allWeapons, find,
              skeletonBytes: t.skeletonBytes, has: archiveHas(archives),   // MW-D50
            });
            // WS1: the holster follows the hand - the scabbard preloaded,
            // the parts resolved against THIS rig's skeleton (its addons
            // already in it), the old three slots dropped with the weapon's.
            await loadFromArchives(archives, holsterPartPaths({ weaponModel: tResolved.weaponInfo?.model }));
            tHolster = t.sheathing !== false
              ? resolveHolsterParts({
                mwType: tResolved.mwType, weaponModel: tResolved.weaponInfo?.model,
                weaponBytes: tResolved.parts.find((p) => p.slot === 'weapon')?.bytes ?? null,
                ammo: tResolved.arrowInfo ? { bytes: tResolved.parts.find((p) => p.slot === 'arrow')?.bytes ?? null, type: tResolved.arrowInfo.type } : null,
                ammoCount: ammoCount ?? (hasAmmo ? Number.MAX_SAFE_INTEGER : 0),
                find, hasBone: (n) => t.arm.skeleton.byName.has(String(n).toLowerCase()), parseNif: parseNifOnce,
              })
              : { parts: [], info: null, notes: [] };
          }
          const gen = token.catalog?.gen ?? null;   // AUDIT 68 S08-fparm-gen-cache-leak: the swap rides the build's decode memo
          const arm = token.arm;
          arm.pieces = arm.pieces.filter((p) => p.slot !== 'weapon' && p.slot !== 'arrow');
          bindPartsInto(arm, resolved.parts);
          // Textures the NEW pieces name, resolved while the archives
          // are open; what the arm already decoded stays.
          const fresh = arm.pieces.filter((p) => p.slot === 'weapon' || p.slot === 'arrow');
          // MW-LOAD: covers collectArmTextures' reads for the new pieces.
          await preloadArmTextures(fresh, archives, gen);
          for (const [file, tex] of collectArmTextures(fresh, archives, gen)) {
            if (!token.textures.has(file)) token.textures.set(file, tex);
          }
          const oldType = token.mwType;
          token.mwType = resolved.mwType;
          token.weapon = resolved.weaponInfo;
          token.arrow = resolved.arrowInfo;
          token.notes = [
            ...(token.notes || []).filter((n) => !/^(weapon|arrow)[ :@]/.test(n)),
            ...resolved.notes,
          ];
          token.pieces = armPieceRows(arm.pieces).length;
          // Reach follows the new silhouette - the build's own 25-pose
          // sweep, same arithmetic.
          const poseAt = (t) => poseAssembly(arm, {
            tracks: token.tracks, sampleTrack, time: t, accumRoot: token.accumRoot,
          });
          const c = token.clip;
          const times = Array.from({ length: 25 }, (_, i) => c.startTime + ((c.stopTime - c.startTime) * i) / 24);
          token.reach = armReach(firstPersonEye(arm.mats, token.cameraRef), clipUnionBounds(arm, poseAt, times));   // PX27: `times` here is the swap's own sweep
          poseAt(c.startTime);
          if (token.weapon) token.weapon.side = weaponRestSide(arm, token.weapon.bone);
          if (token.arrow) token.arrow.side = weaponRestSide(arm, token.arrow.bone);
          if (t) {
            const swapped = new Set(['weapon', 'arrow', ...HOLSTER_SLOTS]);
            t.arm.pieces = t.arm.pieces.filter((p) => !swapped.has(p.slot));
            bindPartsInto(t.arm, [...tResolved.parts, ...tHolster.parts]);
            const tFit = fitThirdPersonCloak(t.arm, null);   // MW-CLOAK1: the new holster against the cloak already fitted
            t.holster = tHolster.info;
            t.notes = [...(t.notes || []).filter((n) => !/^holster[ :@]/.test(n)), ...tHolster.notes, ...tFit.notes];
            const tFresh = t.arm.pieces.filter((p) => swapped.has(p.slot));
            // MW-LOAD: same cover for the third-person rig's new pieces.
            await preloadArmTextures(tFresh, archives, gen);
            for (const [file, tex] of collectArmTextures(tFresh, archives, gen)) {
              if (!t.textures.has(file)) t.textures.set(file, tex);
            }
            t.mwType = tResolved.mwType;
            t.weapon = tResolved.weaponInfo;
            t.arrow = tResolved.arrowInfo;
            t.pieces = armPieceRows(t.arm.pieces).length;
            releaseThirdMesh();
            thirdPacked = null;
          }
          releaseMesh();
          packed = null;
          // The old action clip belonged to the old weapon's group.
          actionState = null; actionSource = null; attackType = null; holdWindUp = false;
          wornKey = key;
          wornWeaponKey = fpWeaponKey(item, false);   // WEAPON-GLOW1 (AUDIT NET-1): the hand the mesh now holds
          if (lastBuildOpts) { lastBuildOpts.weapon = item; lastBuildOpts.hasAmmo = hasAmmo; lastBuildOpts.ammoCount = ammoCount; }   // AUDIT MW-TORCH F5: setWorn's rebuild carries the hand that is IN it (AUDIT 68 S08-fparm-ammocount-dropped: and its quiver)
          const wasDrawn = !sheathed;
          // MW-D28: isStillWeapon (character.cpp:1364) - a DRAWN hand
          // swapping one real weapon for another plays NO unequip and NO
          // equip: "We should not play equipping animation and sound
          // during weapon->weapon transition". The unequip block is
          // gated `&& !isStillWeapon` (:1385) and the whole equip body
          // is wrapped `if (!isStillWeapon)` (:1445); only the group
          // and the stance re-resolve (:1443, :1495-1496), and a
          // mid-attack swap is forced to WeaponEquipped with the weapon
          // SHOWN first (:1370-1377). The mesh swaps in the hand.
          const stillWeapon = wasDrawn && isRealWeapon(oldType) && isRealWeapon(resolved.mwType);
          if (stillWeapon) {
            weaponShown = true;    // :1377 showWeapons(true)
            arrowShown = false;    // a fresh round attaches at its own shoot keys (MW-D16)
            upper = UPPER_BODY.WeaponEquipped;
            refreshWeaponGroup();
            resetIdle();           // forcestateupdate (:1372) - the new stance's idle
          } else {
            weaponShown = false; arrowShown = false;
            sheathed = true;
            upper = UPPER_BODY.None;
            refreshWeaponGroup();
            refreshIdle(true);
            // A drawn hand equips the NEW weapon - the same section the
            // reference plays when the equip slot changes mid-draw
            // (real-weapon-to-real-weapon never reaches here any more).
            if (wasDrawn) { busy = false; api.setSheathed(false); }
          }
          return true;
        } catch (err) {
          // AUDIT 68 X7-fparm-swap-rejection-unhandled: every caller drops
          // this promise (the per-frame door, the flush, the peers), so a
          // throw here was an unhandled rejection - the CRASH overlay -
          // once a frame. The rig's own verdict instead, as buildFpArm
          // gives one: the old weapon stands, the card says why, and the
          // key is remembered so the frame door does not ask again.
          const msg = err?.message ?? String(err);
          token.weaponFailed = key;
          token.notes = [...(token.notes || []).filter((n) => !/^weapon: the swap /.test(n)), swapFailedNote('weapon', msg)];
          console.warn(`[mw] weapon swap failed - ${msg}`);
          return false;
        } finally {
          busy = false;
          // PX33 (Nerd-Garden-Co: the bow "doesn't equip instantly visually in the
          // inventory"): THE SWAP LANDS SILENTLY, and that was the whole
          // bug. build() ends by notifying every listener - MW-D36's
          // law, "whoever shows the body repaints when a build settles,
          // ok or not, because a panel drawn before the rebuild lands
          // would show the old clothes on the new equip table" - and
          // this path, which is the INCREMENTAL swap and never touches
          // build(), never did. The pack calls setWeapon and render()
          // back to back; render() draws first, the swap resolves its
          // NIFs an async tick later, and nothing asks the panel to
          // look again. The new weapon then appears at the next repaint
          // for any other reason, which is exactly what "not instantly"
          // looks like from the chair.
          //
          // Same notify, same shape, same guard: a dead panel is not
          // the rig's problem. It runs in the finally so a swap that
          // THREW still repaints - a panel showing a weapon the rig
          // failed to bind is the state most worth redrawing.
          for (const fn of listeners) { try { fn(); } catch { /* see build() */ } }
          // NGC-S1: and the table that queued behind this swap goes now.
          // build()'s finally is not the only exit from `busy`, and this
          // one used to drop what it was holding - a shield equipped
          // while the last weapon's meshes were still loading never
          // reached the body.
          flushPending();
        }
      })();
    },

    /**
     * A BLOW STARTS. `strike` is Daggerfall's own six-way gesture result,
     * which rule 11's recorded divergence maps onto Morrowind's three
     * attack types by the SHAPE OF THE MOTION.
     *
     * The wind-up is all that is played here. What follows it is decided
     * by the machine: a bow HOLDS at full draw until release() (which is
     * what the port's own StrikeUp draw frame does), and everything else
     * runs straight on into the release at full strength - because
     * Daggerfall's swing has no charge, so the button is never "still
     * held at max attack".
     */
    attack(strike, { hold = false, blow = null, roll = 0, hand = null } = {}) {   // TWO-HANDS: `hand` - the hand the law gave the blow
      if (!built || !built.ok || sheathed || dead) return null;   // MWNPC4: the dead swing nothing
      if (nonBiped()) return creatureAttack(roll, blow);   // MWNPC9: claws and jaws - one of its attacks by the roll
      // MW-PACE1: A BLOW IN THE FOLLOW-THROUGH IS CUT FOR THE NEXT. The machine starts a strike only from Idle, so
      // a strike arriving here is a blow it has already finished; refusing it (the reference's gate, which knows no
      // second clock) drew one blow in two at a high Speed, the second landing on an arm at rest. The wind-up and the
      // release are still never cut - the blow they carry has not landed.
      if (upper === UPPER_BODY.AttackEnd) endAttack();
      if (upper !== UPPER_BODY.WeaponEquipped) return null;
      // MW-D16: the SHOOT test is the weapon CLASS, not a flag the
      // caller passes:
      //   if (weapclass == Ranged || weapclass == Thrown)
      //       mAttackType = "shoot";            character.cpp:1676-1677
      // The arm already knows its weapon type, so asking the caller was
      // a second source of truth for a question the data answers - and
      // the port's own `isBow` would have missed MarksmanThrown, which
      // shoots without being a bow.
      const type = mwAttackType(strike, {
        bow: shootsRatherThanSwings(animWeaponType(built.mwType, sheathed)),
      });
      if (!type) return null;
      attackType = type;
      attackHand = hand === 'L' || hand === 'R' ? hand : leadHand;   // TWO-HANDS: the blow's hand - the clip's, or its mirror's
      attackStrength = 1;
      resetIdleOnAttackEnd = true;
      // `hold` is the caller's machine, not a guess about bows. The
      // port's in-game bow is DFU's BowDrawback-OFF instant shot
      // (playerWeapon.gesture:105-111), so it does NOT hold and does not
      // ask to; the drawn-and-holding StrikeUp state exists in the same
      // machine and the paperdoll viewer drives it. Coupling the hold to
      // `bow` would hang the arm at full draw waiting for a release the
      // game path never sends.
      holdWindUp = !!hold;
      upper = UPPER_BODY.AttackWindUp;
      // MS1: the backhand - the slash alone has a side. TWO-HANDS AUDIT: A BLOW THE BODY THROWS IN THE MIRROR (its
      // composition the whole body mirrored - a pair's left hand, the fist its clip does not throw with: mirrorFor, the
      // one law) KEEPS THE WAY THE PLAYER ASKED across the screen - the sprite lane's law (handsLaw.js mirrorStrike):
      // its clip is the MIRROR strike's, so a left hand's sweep to the left is the right hand's backhand in the glass.
      // The clip was picked for the strike unmirrored and then mirrored: every left-hand slash swept the other way.
      const inMirror = !!mirrorFor(viewMode, rig(), 0).full;
      attackReversed = type === 'slash' && strikeReversed(inMirror ? mirrorStrike(strike) : strike);
      const k = attackKeys(type, 1, { reversed: attackReversed });
      // MW-D42 (Nerd-Garden-Co: the arrow is not shown on the bow during the
      // animation): THE NOCK HAS A FLOOR AT THE DRAW. Rule 24's "shoot
      // attach" still drives it - the key is authoritative wherever the
      // data carries it - but the arrow may no longer DEPEND on that
      // key existing. It is a text key inside the user's own .kf, and
      // when it is absent or named otherwise, arrowShown stayed false
      // through the entire shot and the bow drew empty with nothing
      // anywhere saying why. That is the never-traps law: a missing
      // asset degrades, it does not silently delete the feature.
      // The floor is not a departure from the reference either. MW-D16
      // records the surprise as "a freshly drawn BOW is empty-handed
      // UNTIL YOU BEGIN TO DRAW IT", and this line is exactly that
      // moment - attack() IS the beginning of the draw. What it must
      // not do is nock a bow at rest, which is why it lives here and
      // not in the equip section, and why reloadCrossbow stays the
      // only other way in.
      if (type === MW_SHOOT_ATTACK && built.arrow) arrowShown = true;
      // BOW-CLOCK: and a release this draw has not reached is not this draw's. A shot the rig let go on its ceiling
      // leaves its own release key to land later, unasked - and the next draw's arrow took it and left at the click.
      if (type === MW_SHOOT_ATTACK) shootReleased = false;
      if (!playAction(k.windUp.start, k.windUp.stop, 0, attackReversed)) {
        upper = UPPER_BODY.WeaponEquipped;
        attackType = null;
        attackHand = null;
        holdWindUp = false;
        blowPlan = null;
        return null;
      }
      blowPlan = blowPace(blow, k);
      return type;
    },

    /** MW-D39: A SPELL IS READIED. The stance changes and the idle,
     *  the movement and the weapon group all re-compose to the
     *  spellcast family on the next frame - the same path a drawn
     *  sword takes. Idempotent; false when nothing changed, so a host
     *  may call it every frame. */
    /**
     * MW-D51: THE LIGHT FOLLOWS THE HAND, setWeapon's shape. weaponRig
     * hands over "is a Daggerfall torch lit" every frame; the fast path
     * is one boolean compare. A torch lit for the first time on a rig
     * built without one binds the LIGH record's mesh at the Shield
     * Bone of BOTH rigs (the slow path, archives reopened for the one
     * fetch, exactly as a weapon swap does); a torch doused keeps the
     * mesh and hides it (rule 57's hide-not-remove, the weapon's own
     * law here) and drops the "torch" state, so re-lighting is the fast
     * path from then on. Returns the slow path's promise, true on the
     * fast path, false when nothing changed or nothing stands.
     */
    /** CLIMB6: are the hands on the stone - the climb's pose holding them (its weight at least half), the first-person
     *  arms posed on the lip or the face this frame. The weapon rig keeps the arms ON the screen then (CLIMB4 lowered
     *  them out of it: an arm with no pose for the climb had nothing better to show). */
    climbPosed() { return climbHands && viewMode === 'first' && !held; },
    /** MAP3: HOLD THE SHEET. The travel map's holder calls this when it
     *  opens on a drawn Morrowind arm: the pose deltas go over the idle,
     *  the weapon/arrow/torch hide, and a parchment piece of `aspect`
     *  (the sheet's width over its height) is placed where the eye is
     *  looking. Answers false until the rig has been posed once (the eye
     *  is read off the last pose); the caller asks again next frame. A
     *  second call re-places the sheet (a new spec, a new aspect). */
    holdPaper(spec = null, { aspect = 1.6 } = {}) {
      if (!built || !built.ok || viewMode !== 'first') return false;   // AUDIT-MAP2: the third-person body holds nothing
      const node = built.arm.mats && built.arm.mats.get(built.cameraRef);
      if (!node) return false;
      const s = normaliseHeldPose(spec, held ? held.spec : HELD_POSE_DEFAULT);   // a partial spec changes only what it names
      const prev = held;
      held = { spec: s, piece: null, aspect, eye: null, built: prev?.built ?? null, reach0: prev?.reach0 ?? 0 };
      heldMemo = null;
      placeSheet(node);
      return true;
    },
    /** MAP3: the sheet goes and the arms return to whatever they were doing. */
    releasePaper() {
      if (!held) return false;
      if (built && built.ok) {
        built.arm.pieces = built.arm.pieces.filter((p) => p.slot !== 'paper');
        if (held.built === built) built.reach = held.reach0;   // the far plane is the arm's own again
      }
      held = null; heldMemo = null;
      if (built && built.ok) { releaseMesh(); packed = null; }
      return true;
    },
    /** AUDIT-MAP2: whether the last draw() call composed the arm - false
     *  after a draw that returned early (no canvas, no camera, no eye) and
     *  before any draw. weaponRig.armsDrawn() folds this in. */
    drewLast() { return drewLast; },
    /** MAP3: the pose in force (null when nothing is held), and the live
     *  tuning door (window.__heldPose) - a new spec re-places the sheet. */
    heldPose() { return held ? held.spec : null; },
    /** MAP-FIELD: whether a sheet is up - the draw seam asks, because a
     *  held map draws the arms whatever the WEAPON's own `shown()` says. */
    holdingPaper() { return !!held; },
    setHeldPose(spec) { return held ? api.holdPaper(spec, { aspect: held.aspect }) : false; },
    /** MAP3: the sheet's four corners on the composite, in CSS px of the
     *  canvas (top-left, top-right, bottom-right, bottom-left), through
     *  the model, view and projection the last draw composed with - or
     *  null before the first draw, without a sheet, or with a corner
     *  behind the lens. */
    paperCorners() {
      if (!held || !lastFrame || !mesh) return null;
      return projectPaperCorners(held.piece.positions, lastFrame, lastFrame.rect);
    },

    /** TWO-HANDS: how the hands are held this frame - 'single', 'fists' or 'dual'
     *  (combat/twoHands/handsLaw.js HANDS_MODE) - and the hand that leads. The rig says so every frame; two writes. */
    setHands({ mode = 'single', lead = 'R' } = {}) {
      handsMode = mode === 'fists' || mode === 'dual' ? mode : 'single';
      leadHand = lead === 'L' ? 'L' : 'R';
    },
    /** TWO-HANDS: the run's pump - wanted (handsLaw.js runHandsWanted: a run on the feet with nothing in either hand),
     *  the metres a second over the ground its stride walks by, and - when the rig has one - the stride's `phase` itself
     *  (the head bob's clock as the stroke's, handsLaw.js: one step one stroke, the right forward as the left foot falls),
     *  which the pump then takes as it stands instead of walking its own. Every frame; a frame without a phase walks. */
    setRunHands(wanted, { speed = 0, phase = null } = {}) {
      runPump.wanted = !!wanted;
      runPump.speed = Number.isFinite(speed) ? speed : 0;
      runPump.given = Number.isFinite(phase) ? phase : null;
    },
    /** TWO-HANDS: the first-person arms are posed on the run - the pump's weight on the hands, no sheet in them, no stone
     *  under them. The rig opens its draw gate on it (a sheathed run is the everyday one), as it does for the climb. */
    runPosed() { return viewMode === 'first' && runPump.w >= 0.5 && !held && !climbHands; },
    /** TWO-HANDS: the pins' read. */
    handsState() {
      const arm = built && built.ok ? built.arm : null;
      const plan = arm && arm.mats && arm.fns ? mirrorPlan(arm.skeleton, GRAPH_ROOT, arm.fns.skelMats) : null;
      const wrist = (s) => (plan && plan.hands[s] != null ? arm.mats.get(plan.hands[s])?.t?.slice() ?? null : null);
      return {
        mode: handsMode, lead: leadHand, attackHand, offKey, offWeapon: arm ? built.offWeapon ?? null : null,
        pair: pairHeld(),   // TWO-HANDS AUDIT: the pair in the hands - what the second arm's composition stands on
        composed: mirrorCarry[viewMode]?.key ?? null,   // TWO-HANDS AUDIT: the composition the view's rig was last posed with ('none', 'dual', 'dual:L', ...)
        guard: { ...pairGuard },   // TWO-HANDS AUDIT: each arm's guard weight (lowered while the other strikes)
        guardDrop: guardDipMemo && guardDipMemo.of === built ? { ...guardDipMemo.drop } : null,   // TWO-HANDS AUDIT 2: each hand's drop on the picture at full guard, once measured (guardDipNow)
        offPieces: arm ? arm.pieces.filter((p) => p.slot === 'offweapon').length : 0,
        offHidden: mesh && mesh.ranges ? mesh.ranges.filter((r) => r.slot === 'offweapon').map((r) => !!r.hidden) : [],
        mirrored: arm ? arm.mirrored ?? null : null,
        wrists: { L: wrist('L'), R: wrist('R') }, run: { ...runPump },
      };
    },
    /**
     * TWO-HANDS: THE LEFT HAND'S WEAPON FOLLOWS THE LEFT HAND - setWeapon's shape for the second hand: the rig hands the
     * left hand's item every frame (null unless a pair is held), the fast path is one key compare, and a change binds the
     * record's mesh on both rigs' Weapon Bone Left (resolveOffWeaponParts) - no equip section of its own: a pair is
     * drawn and sheathed by the right hand's stance, and the left shows exactly while it is drawn (offShown). A request
     * that arrives mid-build waits and goes when the build settles; a new rig binds afresh (build() clears the key).
     */
    setOffWeapon(item) {
      if (!built || !built.ok) return false;
      if (busy) { pendingOff = item ?? null; return false; }
      if (built.werewolf) return false;   // WEREWOLF1: the wolf holds nothing
      const key = item ? fpWeaponKey(item, false) : null;
      if (key === offKey) return false;
      if (key && built.offFailed === key) return false;   // a swap that failed on THIS rig is not asked again (setWeapon's law)
      busy = true;
      const token = built;
      token.offFailed = null;   // TWO-HANDS AUDIT: setWeapon's law whole - another weapon asks, and the one that failed may ask again after it
      return (async () => {
        try {
          const d = buildDeps || await import('../scenes/dataSource.js');
          const archives = await d.loadMorrowindArchives();
          if (built !== token) return false;
          const find = (p) => findLoaded(archives, p);
          if (item) await loadFromArchives(archives, weaponPartPaths({ weapon: item, hasAmmo: false, allWeapons: token.allWeapons, has: archiveHas(archives) }));
          // TWO-HANDS AUDIT: the left hand's node asked of each skeleton AS ASSEMBLED (the holster's law) - the one the mirror
          // made where the bytes have none (assembleFirstPersonArm's `offWeaponBone`)
          const boneOf = (r) => (n) => r.arm.skeleton.byName.has(String(n).toLowerCase());
          const res = resolveOffWeaponParts({ weapon: item, allWeapons: token.allWeapons, find, skeletonBytes: token.skeletonBytes, has: archiveHas(archives), hasBone: boneOf(token) });
          const t = thirdBuilt && thirdBuilt.ok ? thirdBuilt : null;
          const tRes = t ? resolveOffWeaponParts({ weapon: item, allWeapons: token.allWeapons, find, skeletonBytes: t.skeletonBytes, has: archiveHas(archives), hasBone: boneOf(t) }) : null;
          const gen = token.catalog?.gen ?? null;
          for (const [r, parts] of t ? [[token, res.parts], [t, tRes.parts]] : [[token, res.parts]]) {
            r.arm.pieces = r.arm.pieces.filter((p) => p.slot !== 'offweapon');
            bindPartsInto(r.arm, parts);
            const fresh = r.arm.pieces.filter((p) => p.slot === 'offweapon');
            await preloadArmTextures(fresh, archives, gen);
            for (const [file, tex] of collectArmTextures(fresh, archives, gen)) if (!r.textures.has(file)) r.textures.set(file, tex);
            r.pieces = armPieceRows(r.arm.pieces).length;
          }
          token.offWeapon = res.info;
          token.notes = [...(token.notes || []).filter((n) => !/^offweapon[ :@]/.test(n)), ...res.notes];
          if (t) {
            t.offWeapon = tRes.info;
            t.notes = [...(t.notes || []).filter((n) => !/^offweapon[ :@]/.test(n)), ...tRes.notes];   // TWO-HANDS AUDIT: the body's card says why too
            releaseThirdMesh(); thirdPacked = null;
          }
          releaseMesh();
          packed = null;
          offKey = key;
          if (lastBuildOpts) lastBuildOpts.offWeapon = item ?? null;
          return true;
        } catch (err) {
          const msg = err?.message ?? String(err);
          token.offFailed = key;
          token.notes = [...(token.notes || []).filter((n) => !/^offweapon: the swap /.test(n)), swapFailedNote('offweapon', msg)];   // TWO-HANDS
          console.warn(`[mw] left-hand weapon swap failed - ${msg}`);
          return false;
        } finally {
          busy = false;
          for (const fn of listeners) { try { fn(); } catch { /* see build() */ } }
          flushPending();
        }
      })();
    },
    /** WEAPON-GLOW1: the held weapon's glow (systems/weaponGlow.js meshGlow / glowFromWord), or null - a value read at
     *  the next draw, so its fast path is the assignment. */
    setWeaponGlow(spec, item = null) {
      weaponGlowSpec = spec ?? null;
      if (item !== glowItem) { glowItem = item; glowKey = fpWeaponKey(item, false); }   // AUDIT WEAPON-GLOW NET-1: the weapon it is OF
    },
    /** WEAPON-GLOW1: the glow the next draw lays on the weapon, for a pin. */
    weaponGlow() { return glowShown(); },
    /** TWO-HANDS: a pair's left blade's glow (setWeaponGlow's shape for the second hand), or null with no pair. */
    setOffWeaponGlow(spec, item = null) {
      offGlowSpec = item ? spec ?? null : null;
      if (item !== offGlowItem) { offGlowItem = item; offGlowKey = item ? fpWeaponKey(item, false) : null; }
    },
    /** TWO-HANDS: the glow the next draw lays on the left blade, for a pin. */
    offWeaponGlow() { return offGlowShown(); },

    setTorch(lit) {
      const want = !!lit;
      if (!built || !built.ok) return false;
      if (busy) { pendingTorch = want; return false; }   // AUDIT 68 S08-fparm-busy-queue-drops-latest: the latest light, before the compare
      if (built.werewolf) { if (lastBuildOpts) lastBuildOpts.torch = want; return false; }   // WEREWOLF1: the wolf holds no torch; kept for the way back
      if (torchLit === want) return false;
      torchLit = want;
      if (lastBuildOpts) lastBuildOpts.torch = want;   // AUDIT MW-TORCH F5: the equip-follow rebuild carries the light, not the build's stale flag
      // AUDIT MW-TORCH F3: a bind that failed once on this rig (the mesh
      // not attached, no Shield Bone) is remembered on it - or every
      // light-up reopened the archives and repacked both meshes for the
      // same refusal.
      if (!want || built.torch || built.torchTried || !pickTorchRecord(built.allLights)) {
        // Doused, the mesh already hanging there, or no LIGH record to
        // hang (the build's own note says so): the state and the hide
        // flag do the rest on the next frame - no archive reopens.
        refreshTorch(true);
        for (const fn of listeners) { try { fn(); } catch { /* see build() */ } }
        return true;
      }
      busy = true;
      const token = built;
      return (async () => {
        try {
          const d = buildDeps || await import('../scenes/dataSource.js');
          const archives = await d.loadMorrowindArchives();
          if (built !== token) return false;
          const find = (p) => findLoaded(archives, p);
          await loadFromArchives(archives, torchPartPaths({ torch: true, allLights: token.allLights, has: archiveHas(archives) }));
          const resolveFor = (rigBuilt) => resolveTorchPart({ torch: true, allLights: token.allLights, find, skeletonBytes: rigBuilt.skeletonBytes, has: archiveHas(archives) });
          // AUDIT 68 X7-fparm-swap-rejection-unhandled: both rigs resolve
          // (the reads that can throw) before either changes.
          const tRig = thirdBuilt && thirdBuilt.ok ? thirdBuilt : null;
          const fpResolved = resolveFor(token);
          const tpResolved = tRig ? resolveFor(tRig) : null;
          const gen = token.catalog?.gen ?? null;   // AUDIT 68 S08-fparm-gen-cache-leak: the build's decode memo
          const bindTorch = async (rigBuilt, resolved) => {
            rigBuilt.arm.pieces = rigBuilt.arm.pieces.filter((p) => p.slot !== 'torch');
            rigBuilt.arm.effects = (rigBuilt.arm.effects ?? []).filter((e) => e.slot !== 'torch');   // NGC-Q: the old flame goes with the old torch
            bindPartsInto(rigBuilt.arm, resolved.parts);
            const fresh = [...rigBuilt.arm.pieces.filter((p) => p.slot === 'torch'), ...rigBuilt.arm.effects.filter((e) => e.slot === 'torch')];
            await preloadArmTextures(fresh, archives, gen);
            for (const [file, tex] of collectArmTextures(fresh, archives, gen)) {
              if (!rigBuilt.textures.has(file)) rigBuilt.textures.set(file, tex);
            }
            rigBuilt.torch = resolved.torchInfo;
            rigBuilt.torchTried = true;   // AUDIT MW-TORCH F3: asked once per rig, whatever the answer
            rigBuilt.notes = [...(rigBuilt.notes || []).filter((n) => !/^torch[ :]/.test(n)), ...resolved.notes];
            rigBuilt.pieces = armPieceRows(rigBuilt.arm.pieces).length;
          };
          await bindTorch(token, fpResolved);
          if (tRig) await bindTorch(tRig, tpResolved);
          // The ranges the textures hang on are the piece list; a new
          // piece is a new list, so the meshes repack.
          releaseMesh(); packed = null;
          releaseThirdMesh(); thirdPacked = null;
          refreshTorch(true);
          return true;
        } catch (err) {
          // AUDIT 68 X7-fparm-swap-rejection-unhandled: setWeapon's catch -
          // the per-frame door drops this promise. The flag stays lit, so
          // that door does not ask again; a douse and re-light retries.
          const msg = err?.message ?? String(err);
          token.notes = [...(token.notes || []).filter((n) => !/^torch: the light /.test(n)), `torch: the light could not be hung - ${msg}`];
          console.warn(`[mw] torch bind failed - ${msg}`);
          return false;
        } finally {
          busy = false;
          for (const fn of listeners) { try { fn(); } catch { /* see build() */ } }
          flushPending();
        }
      })();
    },

    /**
     * HT-WAIST: THE LANTERN AT THE WAIST FOLLOWS THE LIGHT, setTorch's shape and its audit's fixes with it. weaponRig
     * hands over "is a lantern lit at the waist" every frame; the fast path is one boolean compare. A lantern lit
     * for the first time on a body built without one binds the LIGH record's mesh at the third-person body's
     * pelvis (the slow path, the archives reopened for the one fetch); put out, the mesh stays and hides. A bind
     * that failed on this body (no lantern record, its mesh not attached, no pelvis) is remembered on it
     * (`hipLightTried`, MW-TORCH F3); the light rides the opts an equip-follow rebuild spreads (F5); a light that
     * arrives mid-build is queued, never dropped (S08). Returns the slow path's promise, true on the fast path,
     * false when nothing changed or nothing stands.
     */
    setHipLight(lit) {
      const want = !!lit;
      if (!built || !built.ok) return false;
      if (busy) { pendingHipLight = want; return false; }
      if (built.werewolf) { if (lastBuildOpts) lastBuildOpts.hipLight = want; return false; }   // WEREWOLF1: nor a lantern at the hip
      if (hipLit === want) return false;
      hipLit = want;
      if (lastBuildOpts) lastBuildOpts.hipLight = want;
      if (want) { Object.assign(hipSwing, createLanternSwing()); hipYaw = null; }   // lit afresh: it hangs still, then swings
      const tRig = thirdBuilt && thirdBuilt.ok ? thirdBuilt : null;
      if (!want || !tRig || tRig.hipLight || tRig.hipLightTried || !pickLanternRecord(built.allLights)) {
        for (const fn of listeners) { try { fn(); } catch { /* see build() */ } }
        return true;
      }
      busy = true;
      const token = built;
      return (async () => {
        try {
          const d = buildDeps || await import('../scenes/dataSource.js');
          const archives = await d.loadMorrowindArchives();
          if (built !== token || thirdBuilt !== tRig) return false;
          const find = (p) => findLoaded(archives, p);
          await loadFromArchives(archives, hipLanternPartPaths({ hipLight: true, allLights: token.allLights, has: archiveHas(archives) }));
          const resolved = resolveHipLanternPart({ hipLight: true, allLights: token.allLights, find, skeletonBytes: tRig.skeletonBytes, has: archiveHas(archives), hasBone: (b) => tRig.arm.skeleton.byName.has(String(b).toLowerCase()) });   // the body's own skeleton, addons and all
          const gen = token.catalog?.gen ?? null;
          tRig.arm.pieces = tRig.arm.pieces.filter((p) => p.slot !== HIP_LIGHT_SLOT);
          tRig.arm.effects = (tRig.arm.effects ?? []).filter((e) => e.slot !== HIP_LIGHT_SLOT);
          bindPartsInto(tRig.arm, resolved.parts);
          tRig.hipHang = hangHipLight(tRig.arm);
          const fresh = [...tRig.arm.pieces.filter((p) => p.slot === HIP_LIGHT_SLOT), ...tRig.arm.effects.filter((e) => e.slot === HIP_LIGHT_SLOT)];
          await preloadArmTextures(fresh, archives, gen);
          for (const [file, tex] of collectArmTextures(fresh, archives, gen)) {
            if (!tRig.textures.has(file)) tRig.textures.set(file, tex);
          }
          tRig.hipLight = tRig.hipHang ? resolved.hipInfo : null;
          tRig.hipLightTried = true;
          tRig.notes = [...(tRig.notes || []).filter((n) => !/^hiplight[ :]/.test(n)), ...resolved.notes];
          tRig.pieces = armPieceRows(tRig.arm.pieces).length;
          releaseThirdMesh(); thirdPacked = null;   // a new piece is a new list: the body repacks
          return true;
        } catch (err) {
          const msg = err?.message ?? String(err);
          tRig.notes = [...(tRig.notes || []).filter((n) => !/^hiplight: the lantern /.test(n)), `hiplight: the lantern could not be hung - ${msg}`];
          console.warn(`[mw] hip lantern bind failed - ${msg}`);
          return false;
        } finally {
          busy = false;
          for (const fn of listeners) { try { fn(); } catch { /* see build() */ } }
          flushPending();
        }
      })();
    },

    readySpell(ready) {
      const want = !!ready;
      // WEREWOLF1 (AUDIT E6): "Werewolfs can not cast spells" - MechanicsManager::setWerewolf drops a readied spell
      // (mechanicsmanagerimp.cpp:1888-1890), and the wolf readies none
      if (!built || !built.ok || (want && built.werewolf)) return false;
      if (want) unreadyAfterCast = false;
      if (spellReady === want) return false;
      // MW-CAST1: A CAST IN FLIGHT FINISHES. Daggerfall clears the readied spell AT the release
      // (EntityEffectManager.PlayerSpellCasting_OnReleaseFrame :2136-2141), so this un-ready arrives mid-cast on every
      // spell that goes - and the arm used to take it for an abort and drop the cast there, two tenths of a second into
      // Morrowind's motion. A cast plays to its "<type> stop" in the reference whatever its spell did; the stance it
      // came from drops when it ends (stepUpper). An abort cannot reach here mid-cast: the cast is not begun until the
      // click, and from the click Daggerfall's own castInProgress holds the ready to the release.
      if (!want && upper === UPPER_BODY.Casting) { unreadyAfterCast = true; return false; }
      spellReady = want;
      refreshWeaponGroup();
      resetIdle();
      resetMovement();
      return true;
    },

    /** MWNPC4: A HIT RECOIL (character.cpp refreshHitRecoilAnims, the `recovery` arm): "hit" + one of the body's hitN
     *  (chooseRandomGroup, by `roll`), played start to stop, once. A body that carries none plays none (mCurrentHit
     *  cleared); the dead recoil from nothing. FEEL-GUIDE 5.3: it is added over whatever the body is doing, and a second
     *  blow starts it over (the reference let one playing refuse the next). */
    hurt(roll = 0) {
      if (!built || !built.ok || dead) return false;
      const g = chooseRandomGroup('hit', roll);
      const pick = g ? pickAnimSource(rig().sources, g, resetClip, {}) : null;
      if (!pick) return false;
      hitState = pick.state; hitSource = pick.source;
      return true;
    },

    /** MWNPC4: THE DEATH (playRandomDeath, playDeath): one of the body's deathN by `roll`, played once at
     *  Priority_Death and held at its last frame; every other state reset (movement, weapon, hit, idle, jump) and no
     *  longer refreshed. `startPoint` 1 stands a body already dead in its last frame - the reference's own startpoint,
     *  which a loaded game hands a corpse. A body that carries no death stops where it stood. */
    die(roll = 0, { startPoint = 0 } = {}) {
      if (!built || !built.ok) return false;
      const g = chooseRandomGroup('death', roll);
      const pick = g ? pickAnimSource(rig().sources, g, resetClip, { startPoint, loopCount: 0 }) : null;   // playDeath's loops: 0
      dead = true;
      actionState = null; actionSource = null; holdWindUp = false; attackType = null; blowPlan = null;
      upper = sheathed ? UPPER_BODY.None : UPPER_BODY.WeaponEquipped;
      movementState = null; movementSource = null; movementGroup = null;
      jumpState = null; jumpSource = null; jumpKind = null;
      hitState = null; hitSource = null;
      idleState = null; idleSource = null; idleGroup = null;
      deathState = pick ? pick.state : null; deathSource = pick ? pick.source : null;
      return !!pick;
    },

    /** MWNPC4: back from the dead - a body handed to a living actor (a spare, a pooled walker re-rolled in place). */
    revive() {
      if (!dead && !deathState) return;
      dead = false; deathState = null; deathSource = null; hitState = null; hitSource = null;
      refreshIdle(true);
    },

    /** MWNPC4: has this body died? */
    isDead: () => dead,

    /** MW-D39: THE SPELL GOES. The key pair is THE SPELL'S RANGE, not a
     *  single "cast": character.cpp:1618-1636 sets mAttackType from the
     *  first effect's range - self / touch / target - and plays
     *  "<type> start" ... "<type> stop" in the spellcast group. A first
     *  draft here guessed "cast start", which no Morrowind animation
     *  carries, and every cast would have been a silent note. The
     *  Daggerfall range byte maps onto the reference's three
     *  (spellcast.js TARGET_TYPES): CasterOnly and AreaAroundCaster are
     *  SELF, ByTouch is TOUCH, SingleTargetAtRange and AreaAtRange are
     *  TARGET. Lands back in the stance through the upper-body machine.
     *  Never a gate: a missing clip is a note on the card and the spell
     *  still flies.
     *
     *  CAST-SPEED: `rate` is the cast's own (systems/castSpeed.js - the live Speed and the castSpeed loot line), the
     *  speed its spellcast group plays at from "<type> start" to "<type> stop", as the classic frames step at it. */
    castSpell(rangeType = 2, rate = 1) {
      if (dead) return false;   // MWNPC4: the dead cast nothing
      // MWNPC9: a non-biped casts in one of its attacks ("No 'release' text key to use, so cast immediately" -
      // character.cpp:1459-1464: its spellcast group is a random attack, played start to stop)
      if (nonBiped()) return creatureAttack(++creatureCasts, null) !== null;
      // WEREWOLF1 (AUDIT E6): nor casts one - the turn back is cast in beast form, and on the wolf it latched a spell
      // stance the next frame's readySpell(false) tore down again
      if (!built || !built.ok || built.werewolf) return false;
      // AUDIT WORLD C2: a SHEATHED arm casts too. Sheathed the stance is None, which the gate below refused, so a
      // caster with nothing drawn - the peer whose wd is 0, and the player's own arm alike - never played a cast,
      // though animWeaponType composes the spellcast group for the stance regardless (the spell survives the
      // sheath). The cast plays from None and stepUpper hands the arm back to None when it ends.
      if (upper !== UPPER_BODY.WeaponEquipped && upper !== UPPER_BODY.Casting && !(upper === UPPER_BODY.None && sheathed)) return false;
      // AUDIT 36 F2 (severe): THE CAST LATCHES ITS OWN STANCE. A
      // CasterOnly spell is readied and cast in ONE synchronous call -
      // hostMagic's readySpell runs castInput immediately for
      // rangeType 0 - so no frame ticked between them, the rig had
      // never read spellArmed() as true, and spellReady was still
      // false here. The old gate refused outright; worse, had it not,
      // playAction would have played "self start" in the SWORD's group,
      // because weaponGroup is composed from the stance. Every instant
      // self-cast - the healing and buff spells a player casts most -
      // was silent. The cast is proof enough that a spell is going, so
      // it latches the stance and composes the group before it plays.
      if (!spellReady) { spellReady = true; refreshWeaponGroup(); resetIdle(); resetMovement(); }
      const type = spellAttackType(rangeType);
      attackType = type;
      castReleased = false;   // MW-CAST1: this cast's own release, not a stale one
      castRate = validCastRate(rate);
      unreadyAfterCast = false;
      attackReversed = false;   // MS1: a cast has no side
      attackStrength = 1;
      resetIdleOnAttackEnd = true;
      const from = upper;   // C2: None while sheathed
      upper = UPPER_BODY.Casting;
      if (!playAction(`${type} start`, `${type} stop`, 0)) {
        // no keys for this range in this group: the stance stands, and
        // the note on the card says which group could not answer.
        upper = from;
        attackType = null;
        return false;
      }
      return true;
    },

    /** MW-SPELLFX1: VFX_Hands for the cast that just started - the world's spell effects (scenes/mwMagicFx.js) hand
     *  the spell over at the cast's own start, which is where the reference adds it (character.cpp :1593-1613). Only
     *  while a cast is in flight: hands that did not start one do not glow. */
    castHands(spell) {
      if (!built || !built.ok || upper !== UPPER_BODY.Casting) return false;
      spawnCastHands(spell);
      return true;
    },

    /** MW-SPELLFX1: the catalog the world's spell effects draw with (scenes/mwMagicFx.js) - the build's archives, its
     *  decode memo and its magic records - or null for an arm with none. */
    mwMagicCatalog() { return built && built.ok && built.catalog?.magic?.effects?.size ? built.catalog : null; },
    /** MW-SPELLFX1: the glows running, for a pin. */
    castFxCount() { return castFx.length; },

    /** MW-CAST1: has the cast crossed its "<type> release" since last asked? CONSUMING, as takeShootRelease is. */
    takeCastRelease() {
      if (!castReleased) return false;
      castReleased = false;
      return true;
    },

    /** MW-CAST1: are the hands still in a cast - the section between "<type> start" and "<type> stop"? */
    castInFlight() { return !!built && built.ok && upper === UPPER_BODY.Casting; },

    /** The held bow comes up. Everything else releases itself. */
    /** MW-D42: has the arm crossed "shoot release" since last asked?
     *  CONSUMING, because the rig asks once per frame and a flag that
     *  is only ever set is a second shot waiting to happen. Answers
     *  false for an arm that is not driving, which is what lets the
     *  rig fall through to the classic frame rather than trap the
     *  shot (the never-traps law). */
    takeShootRelease() {
      if (!shootReleased) return false;
      shootReleased = false;
      return true;
    },

    /** BOW-CLOCK: the hands cannot begin a draw yet - the weapon still coming up, or the last shot still drawn or
     *  loosed ("shoot start" through "shoot release"; attack() takes only an idle or following-through arm). The rig
     *  starts no shot while it answers true, so one click is one draw and one arrow. Every state it names ends as its
     *  section plays out: a rig that waits on it waits for the arm, never for ever. */
    shotBusy() {
      if (!built || !built.ok) return false;
      return upper === UPPER_BODY.Equipping || upper === UPPER_BODY.AttackWindUp || upper === UPPER_BODY.AttackRelease;
    },

    release() {
      if (upper !== UPPER_BODY.AttackWindUp) return false;
      holdWindUp = false;
      if (actionState && actionState.playing) return true;   // still winding up; the machine takes it
      beginRelease();
      return true;
    },

    /** PER FRAME. Synchronous, no allocation after the first pack, no
     *  await and no dynamic import - a promise per frame in a rAF body
     *  is a stutter you cannot profile out.
     *
     *  PEER-CADENCE : `pose: false` steps the CLOCKS and
     *  not the SKIN - the four-slot machine advances, the movement
     *  refresh reads the camera, the keys fire - and the third-person
     *  frame stops short of poseAssembly, the mesh upload and the
     *  particle step, which are the frame's cost (PERF-RIG1: ~0.3 ms a
     *  body at 3,000 vertices, per body). A body posed from a 10 Hz
     *  wire and drawn as a 3-px sprite does not need its skin every
     *  frame; net/peer/peerBodies.js decides which frames, by distance. The
     *  particle systems are stepped by `effectsDt` on the frame that
     *  poses - the caller banks the skipped frames' dt and hands it
     *  over, so a puff's clock keeps wall time. The first-person arm
     *  never takes `pose: false` (the held sheet reads the posed
     *  camera node every frame). */
    update(dt, { pose = true, effectsDt = dt } = {}) {
      if (!built || !built.ok || !renderer) return;
      partClock += dt;   // MW-BOW1: frame time, an AutoPlay node's clock
      const cam = seatedCamera(camera && camera());   // WAGONS3: seated (a wagon's bench), the body plays no stride under the seat
      sneaking = !!(cam && cam.sneaking);
      // CLIMB6: the climb's limbs, every frame (a frame that does not pose still walks the gait: a peer's travel)
      const climbWorld = climbLaw.update(dt, (cam && cam.climb) || null);
      climbHands = climbWorld.w >= 0.5 && !!(cam && cam.climb);
      stepRunPump(dt);   // TWO-HANDS: the running hands' weight and stride
      stepPairGuard(dt);   // TWO-HANDS AUDIT: the pair's guard
      // refreshCurrentAnims' order, and it is not arbitrary: the weapon
      // state is stepped FIRST because the idle refresh below depends on
      // it - "idle handled last as it can depend on the other states"
      // (character.cpp:842) - and MW-D26's movement sits between them,
      // exactly where refreshMovementAnims runs (:842-845).
      // MW-D29: EACH clip advances against ITS OWN source's text keys -
      // a state minted from one .kf and stepped through another's key
      // list crosses the wrong markers the moment two sources serve
      // different groups (the base .kf plus a skeleton's own is the
      // everyday retail case for a female or beast actor).
      if (actionState) {
        // MW-D28: the weapon record's mSpeed scales EXACTLY the three
        // attack sections - wind-up, release, follow - and nothing else
        // (character.cpp:1718/:1786/:1811 pass weapSpeed as speedmult;
        // the equip/unequip plays at :1408/:1465 pass 1.0f). A dagger
        // swings fast and a warhammer slow, off the record, not a guess.
        const attacking = upper === UPPER_BODY.AttackWindUp
          || upper === UPPER_BODY.AttackRelease || upper === UPPER_BODY.AttackEnd;
        const weapSpeed = attacking && built.weapon && Number.isFinite(built.weapon.speed)
          ? built.weapon.speed : 1;
        // MW-PACE1: a blow with a schedule runs on the MACHINE's clock instead - the section's fitted rate, the
        // blow's own clock advanced beside it (blowPace). The record's pace is the fallback, unchanged.
        const paced = attacking && blowPlan;
        if (paced) blowPlan.clock += dt;
        // CAST-SPEED: a cast plays at its own rate, where OpenMW plays the spellcast group at 1
        const speed = paced ? blowPlan.rate : upper === UPPER_BODY.Casting ? castRate : weapSpeed;
        advanceClip(actionState, (actionSource || rig()).keys, dt * speed, onActionKey);
        noteWeaponClock();   // MW-BOW1: before stepUpper ends the section - the group's state keeps its last time
        stepUpper();
      }
      // MWNPC4: the recoil plays once and lets go (refreshHitRecoilAnims - the first of refreshCurrentAnims' refreshes:
      // `!isPlaying(mCurrentHit)` clears the hit state); the death plays once and HOLDS its last frame - playDeath's autodisable is false
      if (hitState) { advanceClip(hitState, (hitSource || rig()).keys, dt, null); if (!hitState.playing) { hitState = null; hitSource = null; } }
      if (deathState) advanceClip(deathState, (deathSource || rig()).keys, dt, null);
      // MW-D39: jump refreshes BEFORE movement, the reference's own
      // order (refreshCurrentAnims, character.cpp:841-844: hit recoil,
      // jump, movement, idle last), and its inJump is what gates the
      // movestate ladder this frame.
      const inJump = refreshJump((cam && cam.move) || null);
      refreshMovement(cam, dt, inJump);
      if (movementState) advanceClip(movementState, (movementSource || rig()).keys, dt * movementRate, null);
      // The jump plays at speedmult 1.0 (character.cpp:528-531 pass
      // 1.0f) - no rate scaling, unlike movement.
      if (jumpState) advanceClip(jumpState, (jumpSource || rig()).keys, dt, null);
      if (idleState) advanceClip(idleState, (idleSource || rig()).keys, dt, null);
      refreshIdle();
      // MW-D51: the torch's own clock, on its own keys - it is not the
      // frame's winner, it is the LEFT ARM's, and it plays through
      // whatever the four-slot winner does with the rest of the body.
      refreshTorch();
      if (torchState) advanceClip(torchState, (torchSource || rig()).keys, dt, null);
      aimFactor = aimingFactor(aimFactor, accurateAiming(upper), dt);
      if (!actionState && !movementState && !jumpState && !idleState && !hitState && !deathState) return;
      // THE WINNER, not a blend. See the two-slot note above: in first
      // person both animations are played on BlendMask_All, so the higher
      // priority takes every bone for as long as it is playing.
      // THE FOUR-SLOT WINNER (MW-D26, MW-D39): weapon action, then
      // movement, then jump, then idle - the reference's priority order
      // (character.hpp:30-43: Jump below Movement below Weapon) with
      // BlendMask_All everywhere. The jump wins the air because the
      // movement slot empties there, not by outranking it. The
      // per-bone-group vector is the recorded gap.
      const state = deathState || actionState || movementState || jumpState || idleState || hitState;   // MWNPC4: death over all; the recoil adds over the rest (FEEL-GUIDE 5.3) and wins only a body doing nothing else
      posedGroup = state.group;
      // MW-D14: and the TRACKS come from the same file as the clip. A
      // female actor can win her idle from xbase_anim_female.1st.kf and
      // her swing from the base xbase_anim.1st.kf, and posing one with
      // the other's tracks is a bind pose with no error.
      poseSource = deathState ? deathSource : actionState ? actionSource : movementState ? movementSource : jumpState ? jumpSource : idleState ? idleSource : hitSource;
      const winSlot = deathState ? 'death' : actionState ? 'action' : movementState ? 'move' : jumpState ? 'jump' : idleState ? 'idle' : 'hit';
      // Rule 54's neck: the camera node hangs off "bip01 neck", so the
      // pitch has to be in the pose before any matrix is composed - the
      // eye MOVES with the look, it is not a lens tilt.
      // MW-D24: THE THIRD-PERSON FRAME. One machine advanced the clip
      // above; which ASSEMBLY takes the pose is the view's question.
      // The body takes NO neck pitch and no sneak delta: rule 54's neck
      // rotation and rule 32(a)'s i1stPersonSneakDelta are first-person
      // laws by name (npcanimation.cpp:719 runs the pitch controller
      // only in VM_FirstPerson; the GMST is "1stPerson"), and vanilla's
      // visible body stands level however the player looks.
      if (viewMode === 'third') {
        const t = thirdBuilt;
        if (!t || !t.ok) return;
        // MW-D51: the torch overlay on the body's own LeftArm mask.
        const tLegs = (t.bodyHalves ??= bodyHalves(t.arm.skeleton)).legs;
        const tSplit = !!(actionState && movementState && !deathState && !hitState && tLegs.size);
        const tPicked = poseSource ? poseSource.trackMap : t.tracks;
        stepFade(state, winSlot, tPicked, dt, 'third');
        stepWalkLayer(tSplit ? movementSource : null, movementState, dt);
        stepHitLayer(hitState && state !== hitState && !deathState ? hitState : null, dt);
        const tBase = addedFor(maskedFor(tPicked, tLegs), hitLayer.state ? hitSource?.trackMap : null);
        const tOverlay = torchState && torchSource && !deathState && t.leftArm && t.leftArm.size;   // MWNPC4: the death takes the left arm too (Priority_Death over Priority_Torch)
        if (tOverlay) overlayClock = torchState.time;
        // HT-WAIST: the lantern at the waist swings on the frame's motion before the body is posed around it.
        if (hipVisible()) stepHipSwing(cam, dt);
        // PEER-CADENCE: a frame that does not pose keeps last frame's
        // skin, upload and bounds; the clips above advanced all the
        // same, so the next posing frame lands where the clock is.
        if (pose) {
          posePartClocks(t.arm, weaponClockValue(), { frameTime: partClock });   // MW-BOW1: the bow draws, the arrow with it
          poseAssembly(t.arm, {
            tracks: fadedFor(tOverlay ? overlayFor(tBase, t.leftArm) : tBase),
            sampleTrack: fadeSampler(tBase !== tPicked ? bodySample : (tOverlay ? overlaySample : sampleTrack)),
            time: poseTime(state),   // MS1: a backhand's window runs backwards
            accumRoot: t.accumRoot,
            climb: thirdClimb(climbWorld, cam),   // CLIMB6
            mirror: mirrorFor('third', t, dt),   // TWO-HANDS: the second hand - the pair's left arm, a left-hand blow
            skin: !thirdSkinReady(t),   // MWNPC1: the skin in the vertex shader - the pose is the skeleton alone
          });
          stepThirdFeet(t.arm, thirdFeet, { cam, race: built.raceScale, clock: partClock, unitsPerMetre: MW_UNITS_PER_METER,
            stride: movementState && (state === movementState || tSplit) && !inJump ? { base: movementBase, source: movementSource, group: movementGroup, rate: movementRate } : null });
          uploadThirdMesh(t);
          // NGC-Q: the body's particle systems, on the clock its parts ride
          stepRigEffects(t.arm, { dt: effectsDt, clock: tOverlay ? overlayClock : poseTime(state), renderer, mesh: thirdMesh, textures: t.textures, hidden: effectHidden });
          stepCastFx('third', t.arm, thirdMesh, effectsDt);   // MW-SPELLFX1: the casting hands' glow
          frames++;   // the POSED frames - a skipped one is not a frame the skin saw
        }
        if (!thirdMesh) return;   // never posed yet: nothing to hide
        // Rule 57 hides on the SAME flags: sheathed vanilla shows no
        // weapon on the body, and the arrow follows the shoot keys.
        for (const r of thirdMesh.ranges) {
          if (r.slot === 'weapon') r.hidden = !weaponInHand() || climbHands;   // CLIMB6: no weapon in hands on the stone; MW-CAST1: nor in casting ones
          else if (r.slot === 'offweapon') r.hidden = !offShown(t) || climbHands;   // TWO-HANDS: the left hand's, while a pair is drawn
          else if (r.slot === 'arrow') r.hidden = !arrowShown;
          else if (r.slot === 'torch') r.hidden = !torchVisible();   // MW-D51
          else if (r.slot === HIP_LIGHT_SLOT) r.hidden = !hipVisible();   // HT-WAIST: lit, and never the carried-left rule
          else if (HOLSTER_SLOTS.includes(r.slot)) r.hidden = holsterHidden(r.slot, weaponShown, { arrowShown, tag: r.piece?.tag });   // WS1: the holster while the hand is empty, the scabbard always, the quiver less the round on the string
        }
        return;
      }
      // MW-D51: RULES 25+26 FOR ONE MASK - the "torch" state wins the
      // left arm (Priority_Torch outranks every slot above) and the
      // frame's winner keeps the rest, through overlayTracks' track map
      // and the sampler that reads the overlay at the torch's own
      // clock. The arm's LeftArm set is rule 25's walk on THIS
      // skeleton; a rig without "Bip01 L Clavicle" overlays nothing.
      const fBase = poseSource ? poseSource.trackMap : built.tracks;
      stepFade(state, winSlot, fBase, dt, 'first');
      const fOverlay = torchState && torchSource && !deathState && built.leftArm && built.leftArm.size;   // MWNPC4: and here
      if (fOverlay) overlayClock = torchState.time;
      let fTracks = fadedFor(fOverlay ? overlayFor(fBase, built.leftArm) : fBase);
      let fSampler = fadeSampler(fOverlay ? overlaySample : sampleTrack);
      if (held) {
        // MAP3: a rebuild (an equip's follow) mints a piece list without
        // the sheet; it is put back where the eye is now. AUDIT-MAP2: the
        // eye MOVES (the neck's pitch and offset, the bob), and the sheet
        // follows it - its source is refreshed whenever the camera node's
        // translation moved since it was placed (last frame's pose: one
        // frame of lag on a node that moves a millimetre a frame). A rig
        // with no camera node cannot hold: the sheet is let go.
        const node = built.arm.mats && built.arm.mats.get(built.cameraRef);
        if (!node) { held = null; heldMemo = null; }
        else if (!built.arm.pieces.includes(held.piece)) placeSheet(node);
        else if (node.t[0] !== held.eye[0] || node.t[1] !== held.eye[1] || node.t[2] !== held.eye[2]) placeSheet(node);
      }
      if (held) {
        const hm = heldTracksFor(fTracks, fSampler);
        fTracks = hm.tracks; fSampler = hm.sampler;
      }
      const fClimb = held ? null : firstClimb(climbWorld, cam);   // CLIMB6: the hands reach the stone they hold (the sheet's hands are the sheet's)
      posePartClocks(built.arm, weaponClockValue(), { frameTime: partClock });   // MW-BOW1: the bow draws, the arrow with it
      poseAssembly(built.arm, {
        tracks: fTracks,
        sampleTrack: fSampler,
        time: poseTime(state),   // MS1: a backhand's window runs backwards
        climb: fClimb,
        // TWO-HANDS AUDIT: the running hands, UNDER the climb's request - the run solved at its weight, the climb over it
        // at its own, each wrist eased by the climb from where the run put it: (1 - c) . run + c . climb, so the run
        // weighs run.w . (1 - climb.w) and the climb climb.w; under a sheet raised, the run's weight alone, easing out.
        // No choosing: the slot took the climb OR the run, and the frame a climb started (a sheet came up) the run's
        // hands were dropped whole - a wrist 1.0 units in a frame where the stroke moves it 0.08 - and came back whole
        run: firstRun(cam),
        mirror: mirrorFor('first', built, dt),   // TWO-HANDS: the second hand - the pair's left arm, a left-hand blow
        // Rule 56's accum root is STICKY and rig-wide, so it does not
        // follow the source the way the tracks do.
        accumRoot: built.accumRoot,
        // NEGATED, and the sign is a real difference between the two
        // engines rather than a fudge: Morrowind's rot[0] counts pitch
        // DOWNWARD (the controller takes `Quat(rot[0] * 0.75, (-1,0,0))`
        // and a positive angle tips the rig's +Y forward axis toward
        // -Z), while this port's cam.pitch counts UPWARD - world.js
        // SUBTRACTS the mouse's y delta. Passed unconverted, the neck
        // rotates the arms the wrong way and DOUBLES the loss: measured,
        // a 0.25 look-up put every vertex out of frame instead of
        // sliding them a tenth of the way down it.
        // IG6c: in FIXED mode the look does not enter the arms pass AT
        // ALL - not here, not at the lens. The earlier glue relied on
        // the neck rotation and the lens rotation cancelling, which is
        // exact on the fixtures and was STILL moving on Nerd-Garden-Co's retail
        // data - a cancellation can only be as good as both of its
        // halves, and a half this bench cannot verify (the retail
        // skeleton's own bones) must not be load-bearing. Zero in, zero
        // out cannot move, on any data, by construction.
        neckPitch: (followCam || !cam) ? 0 : -(cam.pitch || 0),
        // MW-D13: and the factor that pitch is multiplied by, which is
        // not the constant 0.75 this passed before. Stepped HERE, once
        // per frame, because mAimingFactor is a decaying state.
        // IG4: glued arms hold the reference's own aiming glue (aim 1 is
        // rotateFactor 1.0) on EVERY frame; the law path still steps
        // aimFactor above so flipping the toggle lands mid-decay exactly
        // where the reference would be.
        neckAim: followCam ? 1 : aimFactor,
        // Rule 32(a): the whole body sinks by i1stPersonSneakDelta in -Z
        // while sneaking, through the neck - and IG1 adds the head bob
        // to the SAME vector, the reference's own channel (the module
        // head on fpOffset carries the citations). The lens adds this
        // offset a second time in draw(), per calculateFirstPersonPosition.
        neckOffset: (() => {
          // IG4: glued arms take NO offset at EITHER of its two
          // applications - zeroing one side alone would smuggle the
          // slide back in through the other.
          if (followCam) { fpOffset[0] = 0; fpOffset[1] = 0; fpOffset[2] = 0; return null; }
          const sneak = sneakOffset(sneaking, built.sneakDelta);
          const bobZ = cam && cam.bob ? (cam.bob[1] || 0) * MW_UNITS_PER_METER : 0;
          fpOffset = [sneak[0], sneak[1], sneak[2] + bobZ];
          return fpOffset;
        })(),
      });
      packed = packFpArm(built.arm.pieces, packed);
      if (!mesh) {
        mesh = renderer.createCharacterMesh(packed.packed, { uv: true });
        // MW-D11: the ranges are the piece list, and the textures are
        // resolved ONCE and hung on them - the per-frame path re-uploads
        // vertices and touches nothing else.
        mesh.ranges = packed.ranges;
        hangRangeTextures(mesh.ranges, built.textures);
      } else {
        renderer.updateCharacterMesh(mesh, packed.packed);
      }
      // NGC-Q: the arm's particle systems - the torch's flame - on the
      // same clock the pose took, placed on the rig that was just posed
      stepRigEffects(built.arm, { dt, clock: fOverlay ? overlayClock : poseTime(state), renderer, mesh, textures: built.textures, hidden: effectHidden });
      stepCastFx('first', built.arm, mesh, dt);   // MW-SPELLFX1: the casting hands' glow
      // NpcAnimation::showWeapons - the reference REMOVES the part
      // (removeIndividualPart(PRT_Weapon), npcanimation.cpp:981) and
      // re-adds it on show. This port keeps the vertices and flips a
      // per-range flag instead - a DECLARED mechanism divergence with
      // the same visible behaviour: repacking without the weapon would
      // change the buffer's length every time you drew or sheathed,
      // orphaning the ranges the textures hang on.
      for (const r of mesh.ranges) {
        if (r.slot === 'weapon') r.hidden = !weaponInHand();   // MW-CAST1: the casting hands are empty
        else if (r.slot === 'offweapon') r.hidden = !offShown(built);   // TWO-HANDS: the left hand's, while a pair is drawn
        else if (r.slot === 'arrow') r.hidden = !arrowShown;
        else if (r.slot === 'torch') r.hidden = !torchVisible();   // MW-D51: the same hide-not-remove, on the carried-left rule
        else if (r.slot === 'paper') r.hidden = !held;
        // MAP3: the hands hold the sheet and nothing else while it is up
        if (held && (r.slot === 'weapon' || r.slot === 'arrow' || r.slot === 'torch')) r.hidden = true;
        // CLIMB6: ...and the stone while they climb (WeaponManager's climbing return, ShowWeapons(false))
        if (climbHands && (r.slot === 'weapon' || r.slot === 'arrow' || r.slot === 'torch')) r.hidden = true;
        // TWO-HANDS: and the left hand's weapon with them - a sheet held, the stone
        if ((held || climbHands) && r.slot === 'offweapon') r.hidden = true;
      }
      frames++;
    },

    draw(canvas) {
      drewLast = false;   // AUDIT-MAP2: true again only past every early return below
      // MW-D24: in third person the first-person overlay does not exist
      // - the reference masks the whole FP root out of the scene
      // (Mask_FirstPerson, npcanimation.cpp:542-546 - setViewMode's
      // setNodeMask on the whole object root). active() is already false in that mode; the guard here
      // keeps the sentence readable at the call site.
      if (!active() || !canvas) return false;
      const cam = camera();
      if (!cam) return false;
      // MW-D43: the ARM's dial, not the sprite pass's. See MW_ARM_PIXEL.
      const wantW = canvas.clientWidth / MW_ARM_PIXEL;
      const wantH = canvas.clientHeight / MW_ARM_PIXEL;
      // DISC13-C: no pad to fit in the target - a moved frame needs one column and one row more at most (fpFrameWindow's note).
      const spare = screenTransform ? 1 : 0;
      const s = Math.min(1, (CHAR_SPRITE_RT_SIZE - spare) / wantW, (CHAR_SPRITE_RT_SIZE - spare) / wantH);
      const pw = Math.max(2, Math.round(wantW * s));
      const ph = Math.max(2, Math.round(wantH * s));

      // RULE 54: THE WHOLE PASS LIVES IN THE RIG'S OWN SPACE.
      //
      // The camera is a node of this rig, so the player's world position
      // and heading do not enter into it at all - turning your head does
      // not move your arms relative to your eyes. What is left is the
      // camera node's translation, the player's pitch, and the basis
      // change from the file's Z-up axes into this renderer's Y-up.
      const eye = firstPersonEye(built.arm.mats, built.cameraRef);
      if (!eye) return false;
      // IG1: calculateFirstPersonPosition adds the first-person offset
      // ON TOP of the tracked bone (camera.cpp:149-157) - the bone
      // already moved once with the neck, so the lens moves twice and
      // the arms visibly shift against the view: the sink you see when
      // you sneak, the bob you see when you walk. MW z is the pass's
      // up, MW y its -Z forward.
      eye[0] += fpOffset[0];
      eye[1] += fpOffset[2];
      eye[2] -= fpOffset[1];
      // The neck has already taken 0.75 of the pitch (poseAssembly), so
      // the eye has MOVED with the look; the lens takes all of it, which
      // is the lag you feel when you glance down at your hands.
      // IG6c: in FIXED mode the lens never pitches, matching the pose
      // that never pitched - the look is simply not an input to this
      // pass, so the picture cannot depend on it, on any skeleton. The
      // rotate-and-cancel glue this replaces was exact on the fixtures
      // and still moved on Nerd-Garden-Co's retail data; classic-sprite semantics
      // ("the weapon ignores the look") are now taken literally.
      const pitch = followCam ? 0 : (cam.pitch || 0);
      const fwd = [0, Math.sin(pitch), -Math.cos(pitch)];
      const lens = lookAt(eye, [eye[0] + fwd[0], eye[1] + fwd[1], eye[2] + fwd[2]], [0, 1, 0]);
      const view = lens;

      // MW-D23: NO MIRROR. THIS PASS IS ALREADY CHIRALITY-TRUE, and the
      // mirror MW-D9 borrowed from the world pass is what put Nerd-Garden-Co's
      // sword in the LEFT hand - the one object in the frame that can
      // betray a mirror, because a mirrored PAIR of hands looks exactly
      // like a correct pair.
      //
      // The measured law, through THIS pass's own composition
      // (NIF_TO_PASS is Rx(-90), det +1; this lookAt faces -Z with +Y
      // up; perspective is standard GL): a point one unit to the
      // ACTOR'S RIGHT (+X in Morrowind's basis - actors face +Y with
      // +Z up, right = forward x up) lands at POSITIVE NDC x, which is
      // SCREEN-RIGHT, with no mirror at all.
      //
      // MW-D9's contrary measurement built its probe camera looking
      // toward +Z while this pass looks toward -Z; through a +Z-facing
      // camera the viewer's right is -X, so its "one metre to the
      // player's right" test point was actually on the player's LEFT,
      // and the mirror it demanded flipped a correct pass. The world's
      // mirror belongs to the WORLD pass's own composition (Daggerfall
      // content, its own yaw convention - towns and signage verify it
      // visually); it was never a law about lookAt, and borrowing it
      // across compositions is how a fix becomes a bug.
      //
      // The planes are in RIG UNITS and come off the arm's own reach, so
      // a file authored at any scale is framed by its own geometry
      // rather than by a constant that assumes metres.
      // AUDIT 37 F1: the near plane off the IDLE reach, the far off the
      // swept one - see the build's note.
      const near = Math.max((built.idleReach ?? built.reach) / 200, 1e-4);
      // DISC13-C: the SCREEN's lens is the symmetric perspective it always
      // was (FP_FIELD_OF_VIEW vertical, pw/ph). Under a transform the pass
      // renders the pixels of that lens's grid the moved rect shows on the
      // screen (fpFrameWindow) - columns past the lens's edges where the
      // rect left the screen bare, none where it hangs off - through the
      // matching window of the same lens, so no frame edge is inside the
      // screen to cut the arm. A rect with no area shows nothing, as its
      // composite did.
      const far = built.reach * 4;
      const hh = near * Math.tan(FP_FIELD_OF_VIEW / 2);
      const hw = hh * (pw / ph);
      const W = canvas.clientWidth || canvas.width, H = canvas.clientHeight || canvas.height;
      const rect = screenTransform ? screenTransform({ x: 0, y: 0, w: W, h: H }) : null;
      if (rect && !(rect.w > 0 && rect.h > 0)) return false;
      const win = rect ? fpFrameWindow(rect, W, H, pw, ph) : null;
      const fw = win ? win.nx : pw, fh = win ? win.ny : ph;   // the frame the pass renders
      const px = (2 * hw) / pw, py = (2 * hh) / ph;   // one frame pixel on the near plane
      const proj = win ? frustum(-hw + win.k0 * px, -hw + (win.k0 + fw) * px, hh - (win.r0 + fh) * py, hh - win.r0 * py, near, far) : perspective(FP_FIELD_OF_VIEW, pw / ph, near, far);
      // NGC-P: the room's own light on the arm (render/renderer.js's
      // viewmodel borrow), off the SAME `flatLightAt` the classic sprites
      // take under NGC-I - one answer, both lanes. Null keeps the frame's
      // light exactly as it was, which is what the switch off means.
      const vmLight = fpLightingOn() ? (renderer.flatLightAt?.() ?? null) : null;
      // MAP3: what this frame composed with, so paperCorners() can put the
      // sheet's corners where the composite puts them. DISC13-C: through
      // the frame's own window, into the rect the composite lays it on.
      lastFrame = { model: NIF_TO_PASS, view, proj, rect: win ? win.dst : { x: 0, y: 0, w: W, h: H } };
      drewLast = true;
      mesh.offWeaponGlow = offGlowShown();   // TWO-HANDS: the left blade's own
      mesh.weaponGlow = glowShown();   // WEAPON-GLOW1
      mesh.glowUnit = glowUnit(ph);   // AUDIT WEAPON-GLOW MW-8: the LENS's rows - a Weapon Widget scale grows the outline with the arm
      const tex = renderer.renderCharacterSprite(mesh, NIF_TO_PASS, proj, view, fw, fh, { lensLocal: true, viewmodelLight: vmLight });   // VC5 review: lens-local - no cloud deck on the arm   // DISC13-C: fw x fh - the grid the screen shows
      // WW1: Weapon Widget's channels move the composite as they move the
      // classic sprite - a screen-space rect in place of the fullscreen
      // overlay when a transform is set, the same alpha cut either way
      // (the overlay samples v from 0 at the bottom; drawScreenQuad's dst
      // is top-left, so its v runs from the top: 1 - fh/RT down to 1).
      // DISC13-C: the rect is the frame window's, which covers the screen
      // and slides with the widget's own sub-pixel position.
      if (win) {
        renderer.drawScreenQuad(tex, win.dst, { u0: 0, v0: fh / CHAR_SPRITE_RT_SIZE, u1: fw / CHAR_SPRITE_RT_SIZE, v1: 0 });
        return true;
      }
      renderer.drawScreenOverlayQuad(tex, pw / CHAR_SPRITE_RT_SIZE, ph / CHAR_SPRITE_RT_SIZE);
      return true;
    },

    /**
     * MW-D24: THE VIEW SWITCH, the port's setViewMode + forceStateUpdate
     * (npcanimation.cpp:295-317; character.cpp:2798). The camera machine
     * only crosses the first-person boundary when upperBodyReady() - the
     * reference queues otherwise (camera.cpp:225-232) - so by the time
     * this runs the machine is in a stable state (None or
     * WeaponEquipped) and the re-derivation is exactly a force refresh:
     * the action slot empties ("Changing the view will stop all playing
     * animations"), the stance re-resolves on the NEW rig's sources, and
     * weaponShown/sheathed carry over untouched.
     */
    setViewMode(mode) {
      const want = mode === 'third' ? 'third' : 'first';
      if (want === viewMode) return true;
      if (want === 'third' && standIn) return false;   // BEAST-SELF: no Morrowind body for a beast - refused, and no refusal on the card
      if (want === 'first' && built && built.creature) return false;   // MWNPC9: a creature has no first person
      if (want === 'third' && !(thirdBuilt && thirdBuilt.ok)) {
        notes.push(`view: no third-person body - ${thirdBuilt ? `${thirdBuilt.stage}: ${thirdBuilt.error}` : 'not built'}`);
        return false;
      }
      viewMode = want;
      actionState = null; actionSource = null; attackType = null; holdWindUp = false;
      // TWO-HANDS AUDIT: each rig's carry starts afresh - the rig now drawn was not drawn in the other view, so there is
      // nothing on the screen for a composition change to carry from (a carry kept across the switch eased the arms in
      // from where they stood when the player LEFT this view); a fresh carry takes its first composition as it stands
      mirrorCarry.first = {}; mirrorCarry.third = {};
      resetMovement();
      resetJump();   // MW-D39: the clip state came from the OTHER rig's sources; the next frame re-derives
      if (upper !== UPPER_BODY.None && upper !== UPPER_BODY.WeaponEquipped) {
        upper = weaponShown ? UPPER_BODY.WeaponEquipped : UPPER_BODY.None;
      }
      refreshWeaponGroup();
      resetIdle();
      refreshTorch(true);   // MW-D51: the torch clip came from the OTHER rig's sources too
      return true;
    },
    viewMode: () => viewMode,
    /** IG4: follow-camera mode - the shipped default. See the module
     *  head above createFpArm; the pause card's toggle flips it live. */
    followCamera: () => followCam,
    /** WW1: the rig sets the weapon widget's transform over the composite (null: the fullscreen overlay). */
    setScreenTransform(fn) { screenTransform = typeof fn === 'function' ? fn : null; },
    screenTransform: () => screenTransform,
    setFollowCamera(v) {
      followCam = !!v;
      try { appStorage()?.setItem(FOLLOW_CAMERA_KEY, followCam ? 'true' : 'false'); } catch { /* a full store still keeps the in-session choice */ }
      return followCam;
    },
    thirdActive,
    /** TORCH-VIS: whether the carried light is REALLY in this arm's hand this frame - `torchVisible()`, which is
     *  the reference's own three conditions at once: a Light resolved into the carried-left slot (a rig with no
     *  LIGH record, no attached mesh or no Shield Bone has none), the light lit, and the stance's carried-left
     *  visible. The weapon rig's draw ladder asks it before it lets a sheathed player through on this lane: the
     *  ENTITY knowing a light is equipped is not the same question, and answering the wrong one paints empty
     *  hands (a lantern, whose held art is the classic lane's alone, is exactly that case). `status()` has carried
     *  this as `torchShown` all along - this is the same read without building a thirty-field card for it. */
    torchShown: () => torchVisible(),
    /** Animation::upperBodyReady (animation.cpp:1846-1857), which is
     *  what the camera's queued-mode gate consults (camera.cpp:135):
     *  a stable stance, no action section in flight, no build in
     *  flight. */
    upperBodyReady: () => !busy && !actionState
      && (upper === UPPER_BODY.None || upper === UPPER_BODY.WeaponEquipped),
    /** What the wheel may cross INTO: a body that refused keeps the
     *  player in first person with the reason on the card. */
    canThirdPerson: () => !standIn && !!(thirdBuilt && thirdBuilt.ok),
    /**
     * BEAST-SELF (Nerd-Garden-Co: "You dont see your self transform less your in paperdoll style (morrowind models
     * need their vampire/werewolf forms)"): STAND ASIDE. Morrowind's data holds no beast for a Daggerfall lycanthrope,
     * so while the player is transformed the arm and the body draw nothing and the wheel has no body to cross into:
     * the first person is the classic claws (the weapon rig's own draw), the third Eye Of The Beholder's lycanthrope
     * (player/mwView.js's other lane) - what the transformed player without Morrowind data sees, and what everyone
     * else already sees. The rig keeps stepping (ready() is untouched), so the arm is there again at once when the
     * player turns back. Set by the weapon rig from the curse every frame; answers whether it changed.
     * Bloodmoon's wolf is the one Morrowind beast (WEREWOLF1, setWerewolf) - while it is what
     * stands for a werewolf the rig does not stand aside; the weapon rig asks wolfStanding().
     */
    setStandIn(v) { const was = standIn; standIn = !!v; return was !== standIn; },
    standingIn: () => standIn,
    /** Whether the rig standing is Bloodmoon's wolf - built, and built as the wolf. */
    wolfStanding: () => !!(built && built.ok && built.werewolf),
    /** THE BODY'S BONES WHERE THEY STAND THIS FRAME - each named bone's origin in the third-person body's
     *  own frame, [right, up, forward] in metres from its feet (drawThird places that frame in the world by its feet and
     *  yaw: the rig's x is its right, y its forward and z up, the race's weight across and height up), null for a bone its
     *  skeleton lacks; null whole while no third-person body is posed (first person, a stand-in, nothing built). The pose
     *  it was last DRAWN in (drawnArm, drawnMats), so a host that poses again before its auras are drawn (the dungeon's) never
     *  hands a cape the next frame's. Do not keep it: the next pose answers anew. */
    thirdBones(names) {
      if (!thirdActive() || !thirdBuilt) return null;
      const arm = thirdBuilt.arm, drawn = drawnArm === arm ? drawnMats : null;   // the pose it was drawn in, while it is this arm's
      return armBonesInBody(drawn ? { skeleton: arm.skeleton, mats: drawn } : arm, names, built && built.raceScale);
    },

    /** MW-D34: the race's HEIGHT factor (adjustScale's z, npc.cpp:1127/
     *  1134), which is what the camera's focal height rides - the
     *  tracked node sits on the scaled actor. mwViewFrame passes it so
     *  no host re-derives the seam (MW-D25's law). */
    raceHeightScale: () => (built && built.ok && built.raceScale ? built.raceScale.height : 1),
    /** MWNPC9: a creature's own standing height in metres (its build's measure), null for a person - who is the capsule. */
    bodyHeight: () => (built && built.ok && built.creature && built.creature.height > 0 ? built.creature.height : null),

    /**
     * MW-D24: THE THIRD-PERSON DRAW - the body composited into the world
     * through the pixelize standard (drawRigSpriteBox, the same law the
     * voxel foes ride). The assembly is in Morrowind's Z-up units; the
     * model matrix stands it at the player's feet with the player's
     * heading and ONE scale, the reference's own unit bridge
     * (constants.hpp:10) - a Morrowind body is 1.83m tall in this
     * port's meters because that is what 128 units IS, not because it
     * was fitted to anything.
     *
     * Yaw: the port's world forward is [sin yaw, 0, cos yaw]; a
     * Morrowind actor faces +Y in model space, which Rx(-90) sends to
     * -Z... so the rig needs an extra half-turn to face the player's
     * forward, folded into the yaw term below and pinned by the probe's
     * facing layer rather than trusted.
     *
     * MW-D34, THE MEASURED CHIRALITY (mwArmProbe L5b, through the REAL
     * composite - MW-D23's law): this pass composites through the
     * WORLD's lens, which is mirrorProjectionX (dungeon.js:"const kb = keyboardLook" et al.),
     * and the port's world convention puts the player's RIGHT at +X at
     * yaw 0 (motor.js:"if (this.riding === was)") - a LEFT-handed convention the mirror turns
     * into correct screen imagery. A right-handed NIF actor placed with
     * a pure rotation therefore reads MIRRORED on screen (measured:
     * sword ink Δleft 1701 vs Δright -127 with the motor's +X anchor
     * projecting screen-right). The -u on the local x axis is the SAME
     * basis adaptation every Daggerfall asset already carries via that
     * mirror: it puts the actor's right hand at the motor's right
     * (+X), and through the lens, on SCREEN-RIGHT - where the FP pass
     * (chirality-true by MW-D23's measurement) already shows it.
     * Winding is safe: drawCharacter disables CULL_FACE.
     */
    drawThird(canvas, { proj, view, eye, feet, yaw, hitFlash = 0, conceal = null, grow = 1, up = null, fx = null, cast = false, anchored = false, horse = null }) {   // MWNPC5: `fx` a foe's tells (renderer.js drawCharacterSpriteQuad); MWNPC16: `cast` - the body's own shadow (AUDIT MWNPC16-18 A3: `anchored` one that never walks); COATS3D: `horse` the one under the body
      if (!thirdActive() || !canvas || !feet) return false;
      const t = thirdBuilt;
      // AUDIT OW3 J6: `grow` - the travel view's OW-BIG, the body drawn that many times its size ABOUT ITS FEET (the root
      // trs stands MW 0,0,0 on them at any scale), its box and so its picture with it; 1 everywhere else
      const u = thirdUnit(grow);
      // MW-D34: adjustScale on the rendered body (npc.cpp:1124-1135):
      // x,y take the race's WEIGHT, z its HEIGHT. In this frame the
      // local x/z pair is the MW horizontal (side/forward through
      // Rx(-90)) and local y is the MW vertical.
      const rs = (built && built.raceScale) || { weight: 1, height: 1 };
      const model = thirdModel(feet, yaw, grow);   // MWNPC16: one home with castThird's
      drawnArm = t.arm; drawnMats = t.arm.mats;   // AURA (AUDIT): the pose this body was drawn in
      // The box the sprite law needs, measured off the POSED pieces in
      // MW axes and mapped: MW z is world up, MW x/y are the horizontal
      // pair. The azimuth-safe half-width holds under yaw for free,
      // exactly as the voxel rigs' does.
      // AUDIT MWBODY A4: the POSED assembly's own bounds (poseAssembly sets
      // them every step) - the per-piece table walked every vertex again
      // per frame, and per body once the peers stood in the same pass.
      // PR-BOW1 (player report: "Equipping a bow enlarges
      // your character"): and only over what the pass DRAWS - the ranges
      // rule 57 left shown, off the per-range boxes the upload folded
      // (visibleRangeBounds). A sheathed blade, the holster twin, an
      // arrow off the string and an unlit torch are hidden, not removed,
      // and the assembly's fold still counted them. The assembly's fold
      // stands in when nothing drawn has a box.
      const box = thirdBox();   // AUDIT 68: poseAssembly's own fold, over the pieces, when nothing drawn has a box
      if (!box) return false;
      const { minX, minY, minZ, maxX, maxY, maxZ } = box;
      // WEAPON-GLOW1: the weapon's glow on the body's own picture; its outline's room is the picture's pad, in texels
      // (render/characterSprite.js drawRigSpriteBox `glowLook` - AUDIT WEAPON-GLOW MW-3)
      const glow = glowShown();
      thirdMesh.weaponGlow = glow;
      const glowLook = glow ? glow.look : null;
      // TWO-HANDS: the left blade's own, and the picture's pad room for both outlines (drawRigSpriteBox takes the larger)
      const offGlow = offGlowShown();
      thirdMesh.offWeaponGlow = offGlow;
      const padLooks = offGlow ? [glowLook, offGlow.look].filter(Boolean) : glowLook;
      const halfH = ((maxZ - minZ) * u * rs.height) / 2;
      const halfW = (Math.hypot(maxX - minX, maxY - minY) * u * rs.weight) / 2;
      const center = transformPoint(model, (minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
      // MWNPC16: the shape it casts, where it is asked (an NPC's lane - net/peer/peerBodies.js `casts`, which never asks it of a
      // body the travel view grows: OW-BIG's law, no giant's shadow), at its size (MWNPC10's boss stands larger, and casts
      // so); never a veiled body's - a concealed foe and a ghost cast nothing, as their flats never did
      if (cast && !conceal && renderer.recordShadowBody) castBody(model, center, halfW, halfH, anchored);
      // PR-BOW1: THE PICTURE IS OF THE BODY. The sprite is true world
      // size, so its size on screen is set by where its quad stands -
      // and that was the box centre, which is not the body: a longsword
      // on the weapon bone moved it a third of a metre off the actor,
      // away from a camera behind him, and drew him ~10% small; a bow,
      // gripped mid-stave, a few centimetres - so a bow "enlarged" the
      // character. The picture is now taken along the eye's ray to the
      // actor's own axis (MW x = y = 0, the root trs puts at `feet`) at
      // the BODY's mid-height - the drawn ranges less CARRIED_SLOTS, so
      // gear moves neither coordinate; the whole box when no body range
      // is drawn - and stood so that point lands on itself
      // (characterSprite.js drawRigSpriteBox's `anchor`): the box is the
      // window, never the size. Every host's body and every peer's draws
      // through here.
      const body = visibleRangeBounds(thirdMesh.ranges, thirdBodyBox, CARRIED_SLOTS);
      const anchor = transformPoint(model, 0, 0, body ? (body.minZ + body.maxZ) / 2 : (minZ + maxZ) / 2);
      // MW-D43b: the body is a Morrowind MESH, so it takes the arm's
      // dial, not the sprite standard - the same fix MW-D43 made for
      // the first-person pass and missed here.
      // INVIS-LOOK: `conceal` a concealed peer's draw (ECV1's visual, net/peer/peerBodies.js drawVeiled) - the quad blends.
      // AUDIT OW4 J6: `up` the travel view's leaned vertical (player/mwView.js, face.up) - the quad leans with the flats and
      // the sprite lane's body, so the picture taken down the pitched ray is not foreshortened a second time
      // COATS3D: ASTRIDE, ONE PICTURE. `horse` ({ mesh, model, box } - world/horseRig.js, stepped this frame) is drawn in
      // the body's own picture, under the same depth: the window grows to hold the horse's box as well, and the picture
      // is OF the horse - its middle is the anchor, so the figure is the rider on it, sized where the horse stands
      if (horse && horse.mesh && horse.model && horse.box) {
        const u = spriteBoxUnion({ center, halfW, halfH }, horse.box);
        drawRigSpriteBox(renderer, canvas, thirdMesh, model, { ...u, anchor: horse.box.anchor, hitFlash, conceal, up, fx, also: [{ mesh: horse.mesh, model: horse.model }], glowLook: padLooks }, proj, view, eye, MW_ARM_PIXEL);
        return true;
      }
      drawRigSpriteBox(renderer, canvas, thirdMesh, model, { center, halfW, halfH, anchor, hitFlash, conceal, up, fx, glowLook: padLooks }, proj, view, eye, MW_ARM_PIXEL);   // HITFLASH1: a struck peer's body flashes
      return true;
    },

    /** MWNPC16: A BODY OUT OF THE VIEW STILL CASTS INTO IT - SHADOW-REACH's law for the flats (an NPC's billboard the view
     *  cull rejected was recorded for the maps alone), kept for the body that stands where it stood: at `feet` facing
     *  `yaw`, in the pose its skin last took (a body out of the view skins nothing - WB9h), recorded only where its
     *  sphere reaches a map this frame draws (renderer.shadowReachSphere), `grow` times its size as drawThird's. Answers
     *  whether it was recorded. AUDIT MWNPC16-18 N3: asked first of a sphere about its FEET that holds the box's own
     *  wherever the yaw turns it (the box's reach plus its middle's distance from the feet) - the matrix and the middle
     *  are made only for a body that may reach, never a frame's garbage for each body standing out of every map.
     *  `anchored` drawThird's. */
    castThird({ feet, yaw, grow = 1, anchored = false }) {
      if (!thirdActive() || !feet || !renderer || !renderer.recordShadowBody) return false;
      const box = thirdBox();
      if (!box) return false;
      const rs = (built && built.raceScale) || { weight: 1, height: 1 };
      const u = thirdUnit(grow);
      const { minX, minY, minZ, maxX, maxY, maxZ } = box;
      const halfH = ((maxZ - minZ) * u * rs.height) / 2;
      const halfW = (Math.hypot(maxX - minX, maxY - minY) * u * rs.weight) / 2;
      const reach = renderer.shadowReachSphere;
      const mid = Math.hypot(((minX + maxX) / 2) * u * rs.weight, ((minY + maxY) / 2) * u * rs.weight, ((minZ + maxZ) / 2) * u * rs.height);
      if (reach && !renderer.shadowReachSphere(feet[0], feet[1], feet[2], Math.hypot(halfW, halfH) + mid)) return false;
      const model = thirdModel(feet, yaw, grow);
      const center = transformPoint(model, (minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
      if (reach && !renderer.shadowReachSphere(center[0], center[1], center[2], Math.hypot(halfW, halfH))) return false;
      castBody(model, center, halfW, halfH, anchored);
      return true;
    },

    /** MW-D38: THE ITEM ICON - a Daggerfall item's Morrowind GROUND
     *  mesh, the thing Morrowind itself draws for an icon and a dropped
     *  item, rendered under a three-quarter ortho camera as an image.
     *  Resolves through the ONE item map (weapon type + material, armor
     *  template + material, garment name + dye), so an icon and the
     *  worn piece are the same record. Synchronous: the catalog is the
     *  build's, the parse and the decode are in-memory, the render is
     *  one sprite pass - and the pack can ask per tile without an
     *  onReady dance. Null when no build stands or nothing resolves:
     *  the classic icon stands (never traps). Cached per record, size
     *  and dye per data generation. */
    itemIcon(item, { size = 96 } = {}) {
      if (!(built && built.ok && built.catalog && renderer) || !item) return null;
      const cat = built.catalog;
      // MW-LOAD: the door above. A lazily opened archive holds none of
      // what this getter reads until it is asked to; the first ask kicks
      // those loads and answers null, and the repaint the kick triggers
      // asks again with everything in hand.
      const askKey = `${cat.gen}:${item.group ?? ''}:${item.templateIndex}:${item.material ?? ''}:${item.dye ?? ''}`;
      if (archivesAreLazy(cat.archives) && !iconReady.has(askKey)) {
        preloadIcon(cat, item, askKey);
        return null;
      }
      const dye = (item.group === 'MensClothing' || item.group === 'WomensClothing') ? String(item.dye ?? 0) : '';
      const rec = iconRecordOf(cat, item);
      if (!rec || !rec.model) return null;
      const ckey = `${cat.gen}:${rec.id}:${size}:${dye}`;
      if (ITEM_ICON_CACHE.has(ckey)) return ITEM_ICON_CACHE.get(ckey);
      let img = null;
      try {
        // MW-LOAD: covered by preloadIcon above on a lazy archive, and
        // resident by construction on every other kind.
        const path = `meshes/${rec.model}`;
        const arc = cat.archives.find((a) => a.has(path));
        if (arc) img = renderGroundMesh(arc.get(path).slice(), cat.archives, cat.gen, size);
      } catch { img = null; }
      ITEM_ICON_CACHE.set(ckey, img);
      return img;
    },

    /** MW-MOUNT (Nerd-Garden-Co: "Morrowind models if activated should show" - the
     *  house's hung weapons and displayed armour): A DISPLAYED ITEM'S
     *  MORROWIND PICTURE. The icon's own record (the one item map:
     *  weapon type + material, armour template + material - so a
     *  Daedric cuirass is Morrowind's daedric one), its ground mesh
     *  rendered FACE-ON at its own size (mountFrame) rather than the
     *  icon's three-quarter view, since it hangs flat on a surface:
     *  `{ key, image, w, h }`, `w`/`h` in metres, or null - no build
     *  stands, nothing resolves, or the file will not read - and the
     *  classic picture stands. Asynchronous where the icon is not: it
     *  loads what a lazy archive has not (the mesh, then the textures
     *  the parse names) before it renders. Cached per record and size
     *  per data generation, with the icons. */
    async mountPicture(item, { px = 256 } = {}) {
      if (!(built && built.ok && built.catalog && renderer) || !item) return null;
      const cat = built.catalog;
      const stamp = api.mountPictureStamp();   // AUDIT DYE-ICON 4: what the picture is good for - the host's own question
      const rec = iconRecordOf(cat, item);
      if (!rec || !rec.model) return null;
      const ckey = `mount:${cat.gen}:${rec.id}:${px | 0}`;
      if (ITEM_ICON_CACHE.has(ckey)) return ITEM_ICON_CACHE.get(ckey);
      const path = `meshes/${rec.model}`;
      await loadFromArchives(cat.archives, [path]);
      const arc = cat.archives.find((a) => a.has(path));
      if (!arc || (typeof arc.loaded === 'function' && !arc.loaded(path))) return null;
      let pic = null;
      try {
        const bytes = arc.get(path).slice();
        const pieces = flattenNif(parseNif(bytes.slice()));
        await preloadArmTextures(pieces, cat.archives, cat.gen);   // what renderGroundMesh's collectArmTextures reads
        if (api.mountPictureStamp() !== stamp) return null;   // the build went, or another generation landed, under the load: the host asks again (AUDIT DYE-ICON 4: by the stamp - a rebuild on the same data leaves it, and this picture, good)
        // AUDIT DYE-ICON r3 2: a texture whose bytes never came (a read that failed) would be drawn as the warning and
        // was kept with the picture for the generation - one blip, a magenta mount until the data changed. None now,
        // nothing kept (the mesh's own failed load above answers so): the pack's picture hangs, the next ask loads again
        if (texturesUnread(pieces, cat.archives, cat.gen)) return null;
        pic = renderGroundMesh(bytes, cat.archives, cat.gen, px, { face: true });
      } catch { pic = null; }
      if (pic) pic.key = ckey;
      ITEM_ICON_CACHE.set(ckey, pic);
      return pic;
    },

    /** MW-MOUNT: the stamp a displayed item's picture is good for - the
     *  build's data generation while one stands, else null. A host that
     *  hangs pictures asks again when it changes (a build landed, the
     *  data went): the room's mounts turn Morrowind, or back. AUDIT
     *  DYE-ICON 4: the generation, as a string (a store without one - a
     *  test's deps - still stands a build), never the catalogue object:
     *  every build makes a new one, setWorn's rebuild on any change of
     *  armour or clothing among them, so the host re-hung every mount on
     *  each (a frame with none drawn), and kept the last catalogue - its
     *  records and archives - alive after Remove data. */
    mountPictureStamp() { return built && built.ok && built.catalog ? String(built.catalog.gen) : null; },

    /** MW-D36: THE FIGURE - the third-person body as an image for the
     *  enhanced inventory's panel. Same pieces, same textures, same
     *  race scale as drawThird, framed full-height under a front ortho
     *  camera at the yaw asked for (0 = facing the viewer). Returns
     *  {width, height, data} or null when no third-person body stands -
     *  the panel then keeps the classic doll (never traps). Display
     *  only by Nerd-Garden-Co's decision: unequip stays with the item list. */
    figure({ yaw = 0, height = 384 } = {}) {
      // AUDIT 33 F1: a built body, not an ACTIVE wheel - the inventory
      // is opened from first person, where the wheel is off.
      if (!(built && built.ok && thirdBuilt && thirdBuilt.ok && renderer)) return null;
      const t = thirdBuilt;
      // PX32 (Nerd-Garden-Co: the 3D paperdoll "sometimes shows in your last
      // animated state"): THE PORTRAIT POSES ITSELF. poseAssembly for
      // this body runs in ONE place - stepUpper's `viewMode === 'third'`
      // arm - and the inventory is opened from FIRST person, where that
      // arm never runs. So figure() uploaded whatever bone matrices
      // happened to be in t.arm from the last time the wheel was in
      // third person, or from the build if it never was. Not a stale
      // frame: a stale SESSION.
      //
      // MF1 (Nerd-Garden-Co: the model in the inventory "takes time to ... change
      // stances and is just overall clunky"): THE PORTRAIT STANDS.
      // PX32 posed the body at the wheel's live playhead, and in first
      // person that playhead is a FIRST-PERSON clip: idleSource is the
      // .1st.kf, its trackMap the ARM's tracks, its time the arm's
      // time. The body took those tracks by bone name and stood in the
      // arm's pose - the hands held up before a camera - shifting with
      // the arm's idle loop and jumping on every rebuild, which is what
      // "changes stances" looks like from the chair. The body is posed
      // with ITS OWN sources now: the stance's idle (the DRAWN stance,
      // since a paperdoll holds what it carries - PX26) at that clip's
      // START, the standing frame Morrowind's own inventory doll holds.
      // Deterministic, so the panel's cache is exact and two renders of
      // one wardrobe are one picture.
      const pose = portraitPose(t);
      thirdSkinReady(t);   // MWNPC1: posed on the CPU (its exact boxes frame it), drawn through the palette
      if (pose) {
        if (t.hipHang) t.hipHang.rot.set(PLUMB);   // HT-WAIST: a still portrait, a plumb lantern (stepHipSwing re-swings it)
        poseAssembly(t.arm, {
          tracks: pose.source.trackMap,
          sampleTrack,
          time: pose.state.startTime,
          accumRoot: t.accumRoot,
          mirror: portraitMirror(),   // TWO-HANDS AUDIT
        });
      }
      uploadThirdMesh(t);
      // PX26 F1 (Nerd-Garden-Co: weapons and shields are not on the menu sprite):
      // THE FIGURE IS A PORTRAIT, NOT THE WORLD. The wheel hides the
      // weapon when it is sheathed - rule 57, right for a body standing
      // in the world - and the inventory panel inherited that, so the
      // sword you just equipped was invisible because you had not drawn
      // it. A paperdoll shows what you carry. The arrow still follows
      // its own shoot keys: a nocked arrow on a portrait is a pose, not
      // an inventory.
      for (const r of thirdMesh.ranges) {
        if (r.slot === 'weapon') r.hidden = false;
        else if (r.slot === 'offweapon') r.hidden = !(handsMode === 'dual' && t.offWeapon);   // TWO-HANDS AUDIT: the left hand's, while a pair is carried - never the last world frame's flag
        else if (r.slot === 'arrow') r.hidden = !arrowShown;
        else if (r.slot === 'torch') r.hidden = !torchLit;   // MW-D51: a portrait shows what you carry - the lit light, whatever the hand holds
        else if (r.slot === HIP_LIGHT_SLOT) r.hidden = !hipLit;   // HT-WAIST: and the lantern at the waist, lit
        else if (HOLSTER_SLOTS.includes(r.slot)) r.hidden = holsterHidden(r.slot, true, { arrowShown, tag: r.piece?.tag });   // WS1: the weapon is in the hand here, so the holster is empty; the scabbard and quiver show
      }
      const u = 1 / MW_UNITS_PER_METER;
      const rs = (built && built.raceScale) || { weight: 1, height: 1 };
      // feet at the origin, facing the viewer: drawThird's +180 makes yaw
      // 0 face -Z in pass space, and the eye below sits on +Z.
      const yawDeg = (yaw * 180 / Math.PI) + 180;
      const model = multiply(trs(0, 0, 0, 0, yawDeg, 0, -u * rs.weight, u * rs.height, u * rs.weight), NIF_TO_PASS);
      // PR-BOW1b : FRAMED ON WHAT IT DRAWS, AT THE BODY'S
      // SCALE - after the flags above, off the per-range boxes the upload
      // just folded (portraitWindow). It framed meshBounds over EVERY
      // piece, the hidden ones included (AUDIT 68 had moved it off
      // arm.bounds for a swap's sake; the ranges are the swap's too), at
      // the box's azimuth-safe width - so a held weapon shrank the body
      // in its cell. The window is what is drawn at this yaw, and no wider.
      const win = portraitWindow(thirdMesh.ranges, model, figureBodyBox);
      if (!(win && win.halfW > 0 && win.halfH > 0)) return null;
      const halfH = win.halfH * 1.06;
      const halfW = win.halfW * 1.06;
      const center = win.center;
      const ph = Math.min(CHAR_SPRITE_RT_SIZE, Math.max(2, Math.round(height)));
      const pw = Math.min(CHAR_SPRITE_RT_SIZE, Math.max(2, Math.round(ph * halfW / halfH)));
      const eye = [center[0], center[1], center[2] + 4];
      const view = lookAt(eye, center, [0, 1, 0]);
      return renderer.renderCharacterSpriteImage(thirdMesh, model, ortho(halfW, halfH, 0.1, 8), view, pw, ph);
    },

    status() {
      return {
        active: active(),
        reason: active() ? 'built' : reason,
        skeletonPath: built && built.skeletonPath,
        pieces: built && built.ok ? built.pieces : 0,
        rows: built && built.rows,
        notes: built && built.notes,
        binding: built && built.binding,
        weapon: built && built.ok ? built.weapon : null,
        spellReady,                       // MW-D39
        casting: upper === UPPER_BODY.Casting,
        weaponInHand: weaponInHand(),     // MW-CAST1: the casting hands are empty
        unreadyAfterCast,                 // MW-CAST1: the spell went mid-cast - the stance drops at the cast's end
        raceScale: built && built.ok ? built.raceScale : null,
        worn: built && built.ok ? built.worn : null,
        face: built && built.ok ? built.face : null,
        esm: built && built.esm ? built.esm : null,
        cameraBone: built && built.ok ? built.cameraBone : null,
        reach: built && built.ok ? built.reach : null,
        idleReach: built && built.ok ? built.idleReach ?? null : null,   // MWNPC3: the near plane's - and a sweepless build's far plane too
        clip: built && built.ok ? { start: built.clip.startTime, stop: built.clip.stopTime } : null,
        // MW-D12: the card reports the ANIMATION state, because "built"
        // stopped being the whole question the moment there were two
        // clips and a machine between them. A frozen arm now has a name.
        idleGroup,
        weaponGroup,
        // MWNPC4: the reactions - the recoil playing, the death (held at its stop), and the frame's winner
        hit: hitState ? { group: hitState.group, time: hitState.time } : null,
        death: deathState ? { group: deathState.group, time: deathState.time, stop: deathState.stopTime } : null,
        dead,
        posedGroup,
        upper,
        upperName: UPPER_BODY_NAME[upper],
        weaponClock: weaponClockValue(),   // MW-BOW1: the time the weapon's own controllers read
        aimFactor,
        attackType,
        attackReversed: reversedNow(),   // MS1: the backhand in flight
        blow: blowPlan ? { ...blowPlan } : null,   // MW-PACE1: the machine's blow this one is paced to, and how far in
        sheathed,
        sneaking,
        sneakDelta: built && built.ok ? built.sneakDelta : null,
        weaponShown,
        arrowShown,
        arrow: built && built.ok ? built.arrow : null,
        // MW-D51: the carried light, on the card like the weapon.
        torch: built && built.ok ? built.torch : null,
        torchLit,
        torchShown: torchVisible(),
        torchGroup,
        torchSource: torchSource && torchSource.name,
        // HT-WAIST: the lantern at the waist, on the card beside the torch.
        hipLight: thirdBuilt && thirdBuilt.ok ? thirdBuilt.hipLight ?? null : null,
        hipLit,
        hipShown: hipVisible(),
        hipSwing: { fore: hipSwing.fore, side: hipSwing.side },
        loopsLeft: idleState && Number.isFinite(idleState.loopCount) ? idleState.loopCount : null,
        groups: built && built.ok ? built.groups : null,
        sources: built && built.ok ? built.sourcePaths : null,
        idleSource: idleSource && idleSource.name,
        actionSource: actionSource && actionSource.name,
        // MW-D26: the movement slot, on the card like the others.
        movementGroup,
        movementRate: movementState ? +movementRate.toFixed(3) : null,
        movementSource: movementSource && movementSource.name,
        // MW-D39: the jump slot, on the card like the others.
        jumpGroup,
        jumpKind,
        jumpSource: jumpSource && jumpSource.name,
        clipNotes: notes.slice(-6),
        time: actionState ? actionState.time : (idleState ? idleState.time : null),
        poseTime: actionState ? poseTime(actionState) : (idleState ? idleState.time : null),   // MS1: what the pose sampled
        frames,
        // MW-D24: which rig the machine is driving, and the body's own
        // build verdict - a refusal is a sentence on the card, exactly
        // like the arm's.
        viewMode,
        third: thirdBuilt
          ? (thirdBuilt.ok
            ? { ok: true, pieces: thirdBuilt.pieces, skeletonPath: thirdBuilt.skeletonPath,
                weapon: thirdBuilt.weapon, groups: thirdBuilt.groups ? thirdBuilt.groups.length : 0,
                offWeapon: thirdBuilt.offWeapon ?? null,   // TWO-HANDS AUDIT: the left hand's, on the body's own skeleton
                skin: thirdMesh ? (thirdMesh.skin ? 'gpu' : 'cpu') : null }   // MWNPC1: where the body's skin runs
            : { ok: false, stage: thirdBuilt.stage, error: thirdBuilt.error })
          : null,
      };
    },

    /** Probe readbacks. Every one runs THIS module's own code - a probe
     *  with its own copy measures the copy. */
    rows: () => (built && built.ok ? armPieceRows(built.arm.pieces).map((r) => ({ ...r })) : null),
    /** The GPU mesh, for the pins that have to see the RANGES - which
     *  piece is hidden, and that the list never changes length. */
    mesh: () => mesh,
    /** HT-WAIST: the third-person body's GPU mesh, mesh()'s twin - the pins that must see ITS ranges (the lantern
     *  at the waist is on this body alone). */
    thirdMesh: () => thirdMesh,
    /** The build result, for pins that must pose the REAL assembly
     *  rather than a re-implementation of it. A probe with its own copy
     *  measures the copy. */
    built: () => built,
    trace({ dt = 0.2, steps = 40, loopCount = 2, group = null } = {}) {
      if (!built || !built.ok) return null;
      const s2 = resetClip(built.keys, group || idleGroup, { loopCount, loopFallback: true });
      if (!s2.ok) return null;
      const out = [];
      for (let i = 0; i < steps && s2.playing; i++) {
        advanceClip(s2, built.keys, dt, null);
        poseAssembly(built.arm, {
          tracks: built.tracks, sampleTrack, time: s2.time, accumRoot: built.accumRoot,
        });
        const rh = armPieceRows(built.arm.pieces).find((r) => r.bone === 'right hand');
        out.push({
          time: s2.time,
          playing: s2.playing,
          loopStartTime: s2.loopStartTime,
          loopStopTime: Number.isFinite(s2.loopStopTime) ? s2.loopStopTime : null,
          rightHandMaxX: rh && rh.bounds ? rh.bounds.maxX : null,
        });
      }
      return out;
    },
  };
  return api;
}

export const fpArm = createFpArm();

