// The rig assembly (src/combat/fpArm.js's lines 112-3373 but its host head): one door for fpArm.js and its host.
export { ITEM_ICON_CACHE, MEASURE_LANES, NIF_COPY_CAP, acquireCharacterTexture, armRecordsOf,
  clothingColourOf, esmLoadOrder, findLoaded, inLanes, loadFromArchives, nifBytes,
  preloadArmTextures, prepareClothingColours, releaseCharacterTexture } from './assemblyLoad.js';
export { BLOW_LEFT_MIN, BLOW_RATE_MAX, BLOW_RATE_MIN, FP_CLIP_PATH, FP_IDLE_BASE,
  FP_IDLE_LOOPS, FP_IDLE_SNEAK, TORCH_GROUP, UPPER_BODY, UPPER_BODY_NAME, WOLFSKIN,
  WOLFSKIN_1ST, accurateAiming, animWeaponType, blowRate, carriedLeftVisible,
  clipCompletion, fpSkeletonPath, idleBaseFor, releaseSkip, spellAttackType,
  strideOppositeTime, tpSkeletonPath } from './assemblyWords.js';
export { CARRIED_SLOTS, FP_FIELD_OF_VIEW, FP_FLOATS, NIF_TO_PASS, armReach, firstPersonEye,
  foldRangeBoxes, fpFrameWindow, frustum, nifParseCount, packFpArm, parseNifOnce, pieceLanes,
  portraitWindow, spriteBoxUnion, visibleRangeBounds } from './assemblyLens.js';
export { _memoEntryCount, adoptMemoGeneration, headBounds, headFrame, headPortrait,
  headPortraitModel, memoGenOf } from './assemblyHeads.js';
export { HIP_LANTERN_HOOK, HIP_LIGHT_BONE, HIP_LIGHT_SLOT, LIGHT_ATTITUDE, PLUMB,
  TORCH_BONE, archiveHas, armBonesInBody, fitThirdPersonCloak, fpWeaponKey, hangHipLight,
  hasAmmoFor, hasDaggerfallArrows, hipLanternPartPaths, iconFrame, matchFaceFor, mountFrame,
  resolveHipLanternPart, resolveTorchPart, rigPointToBody, torchPartPaths, weaponPartPaths,
  weaponRestSide, wornEquipKeyOf, wornVerdicts } from './assemblyParts.js';
export { GUARD_LENS_DROP, OFF_WEAPON_BONE, bareHeadRows, bladePictureHeight, guardLensDrop,
  ownBodyPart, ownBodyPaths, pairGuardDip, resolveOffWeaponParts, resolveWeaponParts,
  swapFailedNote } from './assemblyWeapon.js';
export { buildFpArm } from './assemblyBuild.js';
export { VFX_HAND_BONES, collectArmTextures, effectPlacement, esmDiagnosis, gpuSkinOn,
  loadMwEffectMesh, loadMwEffectTextures, mwSpellPlan, mwVisualModel, stepRigEffects,
  texturesUnread } from './assemblyRig.js';
