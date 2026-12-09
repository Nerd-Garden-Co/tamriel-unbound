// The rig assembly's text, moved verbatim out of src/combat/fpArm.js (its lines 1925-2224); fpArm.js re-exports
// what it exported, so every importer reads the same names. Imports and the closing export list are the move's own.
import { resetClip, sampleTrack } from '../../formats/morrowind/mwAnim.js';
import { accumRootRef } from '../../formats/morrowind/mwSkin.js';
import { CREA_FLAG, MW_UNITS_PER_METER, MW_WEAPON_TYPE, TP_BASE_MODEL,
  animSourceName, armPieceRows, assembleCreature,
  assembleFirstPersonArm, blendMaskBones, composeStanceGroup,
  creatureAnimSources, creatureRecords, pickAnimSource,
  playerBodyRows, poseAssembly, tpAnimSources, werewolfHeadRows } from '../../formats/morrowind/mwFirstPerson.js';
import { PART_BONES } from '../../formats/morrowind/mwNpc.js';
import { shadowSkinRows } from '../../formats/morrowind/mwItemMap.js';
import { correctActorModelPath } from '../../formats/morrowind/mwTexture.js';
import { boneSourcesFor, holsterPartPaths, resolveHolsterParts } from '../../systems/weaponSheathing.js';
import { adoptMemoGeneration } from './assemblyHeads.js';
import { parseNifOnce } from './assemblyLens.js';
import { ESM_WALK_CACHE, armRecordsOf, boneProbe, cachedClipReport, esmLoadOrder, findLoaded,
  loadFromArchives, nifBytes, preloadArmTextures } from './assemblyLoad.js';
import { archiveHas, fitThirdPersonCloak, hangHipLight, hipLanternPartPaths,
  resolveHipLanternPart, resolveTorchPart, torchPartPaths, weaponPartPaths } from './assemblyParts.js';
import { collectArmTextures } from './assemblyRig.js';
import { bareHeadRows, capsHead, ownBodyPart, ownBodyPaths, resolveWeaponParts } from './assemblyWeapon.js';
import { FP_IDLE_BASE, animWeaponType, tpSkeletonPath } from './assemblyWords.js';

/**
 * THE THIRD-PERSON BODY, built through the very same doors as
 * the arm - rule 6's other skeleton column (tpSkeletonPath), rules 1-3's
 * third-person BODY records (playerBodyRows), the one assembly seam
 * (assembleFirstPersonArm -> bindPartsInto), rule 8's weapon column on
 * THIS skeleton's own bones, and the third-person animation sources
 * (xbase_anim.kf first, npcanimation.cpp:529-533). Runs INSIDE the
 * arm's build while the archives are still open, because a second
 * multi-second walk for the same bytes is pure waste.
 *
 * A body that refuses does NOT refuse the arm: the player keeps first
 * person and the card names the reason the wheel cannot leave it.
 */
async function buildTpBody({
  race, female, beast, faceIndex, faceMatch, weapon, hasAmmo, worn, archives, parts, allWeapons, find, gen = null,
  torch = false, allLights = [],   // MW-D51
  sheathing = true, ammoCount = null,   // the holster, and the quiver's count (null: a full quiver when there is ammunition)
  hipLight = false,   // a lit lantern at the waist
  werewolf = false,   // WEREWOLF1: the transformed werewolf - the wolf's skeleton, head, hair and robe, and its own .kf
  vampire = false,   // a vampire - the race's vampire head (getVampireHead)
  walk = null,   // an NPC's own head and hair, walked off its seed ({ head, hair } - playerBodyRows)
  ownHeads = false,   // a player's body - the port's own heads where its race has them
}) {
  const exists = (p) => archives.some((a) => a.has(p));
  const settingsSkeleton = tpSkeletonPath({ female, beast, werewolf });
  const skeletonPath = correctActorModelPath(settingsSkeleton, exists);
  try {
    // covers the skeleton read on the next line.
    await loadFromArchives(archives, [skeletonPath]);
    const skelArc = find(skeletonPath);
    if (!skelArc) return { ok: false, stage: 'skeleton', error: `${skeletonPath} is not in your archives` };
    const skeletonBytes = nifBytes(skelArc, skeletonPath);

    // WEREWOLF1: the wolf's head and hair, by id - every other skin slot is empty, the robe is the body
    const rows = werewolf ? werewolfHeadRows(parts) : playerBodyRows(parts, race, female, { beast, faceIndex, faceMatch, vampire, walk, has: exists, ownHeads });   // a vampire's head; MWNPC17: an NPC's own; AUDIT MW-HEADS1: the port's own heads where these archives carry them
    const missing = [];
    // MW-D29/D31: the worn verdicts arrive COMPOSED - one arbitration
    // in buildFpArm serves both rigs. shadowSkinRows applies the
    // shadows to the skin rows' bone lists so a right gauntlet hides
    // the right hand and leaves the left on the body. Never-traps:
    // every miss is a note and the skin stands.
    missing.push(...worn.notes);
    let skinRows = shadowSkinRows(
      rows.filter((r) => r.record).map((r) => ({ slot: r.slot, bones: PART_BONES[r.slot] ?? [], model: r.record.model })),
      worn.shadows);
    // WEREWOLF1: the wolf's hair only while its head is the skin's (npcanimation.cpp:654 - PRT_Head's priority <= 1)
    if (werewolf && worn.shadows.includes('head')) skinRows = skinRows.filter((r) => r.slot !== 'hair');
    for (const row of rows) {
      if (!row.record) missing.push(werewolf ? `${row.slot}: no Werewolf${row.slot === 'head' ? 'Head' : 'Hair'} BODY record - Bloodmoon.esm carries it` : `${row.slot}: no third-person record for this actor`);
    }
    // ONE round of ranged reads for everything the block below
    // reads synchronously - every third-person skin part and worn add
    // (the loop's own `meshes/${row.model}`), and the weapon and arrow
    // meshes resolveWeaponParts reads further down.
    // the body a worn model is skinned from - the player's own skin parts for the slots it names, SHADOWED
    // OR NOT (the cuirass hides the very chest it copies; hidden is not drawn, and the skin is still the body's).
    const bodyUnder = (add) => ownBodyPaths(add, rows);
    await loadFromArchives(archives, [
      ...[...skinRows, ...worn.adds].map((row) => `meshes/${row.model}`),
      ...worn.adds.flatMap(bodyUnder).map((b) => b.path),   // MW-BRIG2
      ...weaponPartPaths({ weapon, hasAmmo, allWeapons, has: archiveHas(archives) }),   // MW-D50
      ...torchPartPaths({ torch, allLights, has: archiveHas(archives) }),   // MW-D51
      ...hipLanternPartPaths({ hipLight, allLights, has: archiveHas(archives) }),   // HT-WAIST
    ]);
    const partBytes = [];
    for (const row of [...skinRows, ...worn.adds]) {
      const path = `meshes/${row.model}`;
      const arc = find(path);
      if (!arc) { missing.push(`${row.slot}: ${path} is not in your archives`); continue; }
      // partName rides along: a worn add's slot is a label carrying its
      // record id, and the binder's part rules key on the part itself.
      partBytes.push({ slot: row.slot, partName: row.partName, bones: row.bones, bytes: nifBytes(arc, path),
        ...ownBodyPart(row, rows, find) });   // the body under it; MW-BRIG3: the part it is fitted onto
    }
    if (!partBytes.length) {
      return { ok: false, stage: 'parts', error: werewolf ? 'no werewolf body mesh resolved - its robe, head and hair are Bloodmoon\'s' : `no third-person body mesh resolved for race "${race}"`, notes: missing, rows };
    }
    // Rule 8 on THIS skeleton: the third-person rig carries its own
    // Weapon Bone (vanilla parents it under Bip01 R Hand), so the same
    // record hangs off the same column with no new law.
    const resolvedWeapon = resolveWeaponParts({ weapon, hasAmmo, allWeapons, find, skeletonBytes, has: archiveHas(archives) });   // MW-D50
    partBytes.push(...resolvedWeapon.parts);
    // the held torch, at THIS rig's Shield Bone.
    const resolvedTorch = resolveTorchPart({ torch, allLights, find, skeletonBytes, has: archiveHas(archives) });
    partBytes.push(...resolvedTorch.parts);
    // THE BONE ADDONS and THE HOLSTER. Every .nif under the base
    // model's and this skeleton's animations/ folders joins the skeleton
    // (injectSkeletonNodes, inside the assembly); the sheathed weapon,
    // its scabbard and its quiver resolve against the skeleton AS IT
    // WILL BE, through a dry injection over the same bytes.
    // WEREWOLF1: the addons are the BASE model's and the wolf's own - and the wolf takes none: OpenMW reads a
    // skeleton's animations/ folder only under `use additional anim sources`, default off, and the base model is
    // not the wolf's (npcanimation.cpp:503-510)
    const boneSourcePaths = werewolf ? [] : boneSourcesFor(TP_BASE_MODEL, skeletonPath, archives);
    await loadFromArchives(archives, [...boneSourcePaths, ...holsterPartPaths({ weaponModel: resolvedWeapon.weaponInfo?.model })]);
    const boneSources = boneSourcePaths.map((path) => ({ name: path, bytes: nifBytes(find(path), path) })).filter((b) => b.bytes);
    const resolvedHolster = sheathing
      ? resolveHolsterParts({
        mwType: resolvedWeapon.mwType, weaponModel: resolvedWeapon.weaponInfo?.model,
        weaponBytes: resolvedWeapon.parts.find((p) => p.slot === 'weapon')?.bytes ?? null,
        ammo: resolvedWeapon.arrowInfo ? { bytes: resolvedWeapon.parts.find((p) => p.slot === 'arrow')?.bytes ?? null, type: resolvedWeapon.arrowInfo.type } : null,
        ammoCount: ammoCount ?? (hasAmmo ? Number.MAX_SAFE_INTEGER : 0),
        find, hasBone: boneProbe(skeletonBytes, boneSources), parseNif: parseNifOnce,
      })
      : { parts: [], info: null, notes: [] };
    partBytes.push(...resolvedHolster.parts);
    // the lantern at the waist, at THIS rig's pelvis - the third-person body alone - asked of the
    // skeleton AS IT WILL BE (the addons joined), as the holster is.
    const resolvedHip = resolveHipLanternPart({ hipLight, allLights, find, skeletonBytes, has: archiveHas(archives), hasBone: boneProbe(skeletonBytes, boneSources) });
    partBytes.push(...resolvedHip.parts);

    let arm = await assembleFirstPersonArm({ skeletonBytes, parts: partBytes, boneSources, parseNif: parseNifOnce, offWeaponBone: true });   // one parse a mesh, every body; TWO-HANDS AUDIT: the left hand's weapon bone
    if (!arm.ok) {
      return { ok: false, stage: arm.stage || 'assembly', error: arm.error, notes: [...missing, ...(arm.notes || [])], rows };
    }
    // a helm that bound nothing gives back the head and hair it hid - assembled again with them, never headless
    const bare = bareHeadRows(rows, worn, arm.pieces, werewolf);
    if (bare.length) {
      await loadFromArchives(archives, bare.map((r) => `meshes/${r.model}`));
      const back = bare.flatMap((r) => {
        const path = `meshes/${r.model}`, arc = find(path);
        return arc ? [{ slot: r.slot, bones: r.bones, bytes: nifBytes(arc, path) }] : [];
      });
      const again = back.length ? await assembleFirstPersonArm({ skeletonBytes, parts: [...partBytes, ...back], boneSources, parseNif: parseNifOnce, offWeaponBone: true }) : null;
      if (again?.ok) {
        arm = again;
        skinRows.push(...bare);
        const cap = worn.adds.find(capsHead);
        missing.push(`${cap?.partName === 'outfit' ? cap.slot : 'helm'}: none of it bound - the ${bare.map((r) => r.slot).join(' and ')} drawn bare`);   // a hood's outfit by its own name
      }
    }
    hangHipLight(arm);   // the hook and the anchor, once, on the assembled skeleton
    const cloakFit = fitThirdPersonCloak(arm, new Set([...skinRows, ...worn.adds].map((row) => row.slot)));   // MW-CLOAK1
    // covers collectArmTextures' synchronous reads - rule 36's
    // ladder over the names the assembled pieces carry, which are only
    // knowable now that the NIFs are parsed.
    await preloadArmTextures([...arm.pieces, ...(arm.effects ?? [])], archives, gen);   // NGC-Q: and the flame's
    const textures = collectArmTextures([...arm.pieces, ...(arm.effects ?? [])], archives, gen);

    const sourcePaths = tpAnimSources(skeletonPath, exists, { werewolf });   // WEREWOLF1: the wolf's .kf alone
    if (!sourcePaths.length) {
      return {
        ok: false, stage: 'clip',
        error: werewolf ? `no werewolf animation file - ${animSourceName(skeletonPath)} is not in your archives`
          : `no third-person animation file - neither ${animSourceName(TP_BASE_MODEL)} `
          + `nor ${animSourceName(skeletonPath)} is in your archives`,
        notes: missing, rows,
      };
    }
    // covers cachedClipReport's bytesOf below - the .kf
    // animation sources, read synchronously inside the callback.
    await loadFromArchives(archives, sourcePaths);
    const sources = [];
    for (const p of sourcePaths) {
      const one = await cachedClipReport(gen, skeletonPath, p, () => find(p).get(p).slice(), arm.skeleton);
      if (!one.ok) return { ok: false, stage: 'clip', error: `${p}: ${one.error}`, notes: missing, rows };
      sources.push({
        name: p, keys: one.keys, groups: one.groups, groupSet: new Set(one.groups),
        trackMap: one.trackMap, binding: one.binding,
        wouldAccumRoot: accumRootRef(arm.skeleton, one.trackMap),
      });
    }
    const groupSet = new Set(sources.flatMap((so) => so.groups));
    const idleProbe = composeStanceGroup(FP_IDLE_BASE, animWeaponType(resolvedWeapon.mwType, true), (n) => groupSet.has(n));
    if (!idleProbe.group) {
      return { ok: false, stage: 'clip', error: `this .kf names no "${FP_IDLE_BASE}" group and no weapon-suffixed variant of one`, notes: missing, rows };
    }
    const idlePick = pickAnimSource(sources, idleProbe.group, resetClip, { loopFallback: true });
    if (!idlePick) {
      return { ok: false, stage: 'clip', error: `no source gives group "${idleProbe.group}" a start and a stop key`, notes: missing, rows };
    }
    const accumRoot = sources.reduce((acc, so) => (acc ?? so.wouldAccumRoot), null) ?? null;
    for (const so of sources) so.accumRoot = accumRoot;
    poseAssembly(arm, { tracks: idlePick.source.trackMap, sampleTrack, time: idlePick.state.startTime, accumRoot });

    return {
      ok: true,
      arm,
      tracks: idlePick.source.trackMap,
      accumRoot,
      keys: idlePick.source.keys,
      sources,
      sourcePaths,
      clip: idlePick.state,
      groups: [...groupSet].sort(),
      groupSet,
      mwType: resolvedWeapon.mwType,
      textures,
      skeletonPath,
      settingsSkeleton,
      weapon: resolvedWeapon.weaponInfo,
      arrow: resolvedWeapon.arrowInfo,
      torch: resolvedTorch.torchInfo,   // MW-D51
      hipLight: resolvedHip.hipInfo,   // HT-WAIST
      hipLightTried: !!hipLight,   // asked at the build - a refusal here is not asked again (MW-TORCH F3's law)
      holster: resolvedHolster.info,   // WS1
      boneSources: boneSourcePaths,   // the addons this skeleton took
      sheathing,
      werewolf: !!werewolf,   // WEREWOLF1
      leftArm: blendMaskBones(arm.skeleton),   // rule 25's LeftArm mask on THIS skeleton
      rows,
      notes: [...missing, ...resolvedWeapon.notes, ...resolvedTorch.notes, ...resolvedHip.notes, ...resolvedHolster.notes, ...cloakFit.notes, ...(arm.notes || [])],   // and the cloak's
      pieces: armPieceRows(arm.pieces).length,
      // the live weapon swap re-resolves against THIS skeleton's
      // bones, exactly as the arm's swap does against its own.
      skeletonBytes,
    };
  } catch (err) {
    return { ok: false, stage: 'build', error: err && err.message ? err.message : String(err) };
  }
}

/**
 * MWNPC9: A CREATURE'S BODY, BUILT. The CREA record by id (the
 * last master that carries it wins - the load order), its model through rule 18's actor path (the "x" variant when
 * its .kf is there), assembled as its own skeleton and body (formats/morrowind/mwFirstPerson.js assembleCreature), textured as a
 * body is, and animated from its sources - xbase_anim first for a Bipedal one, then its own (creatureanimation.cpp).
 * Nothing is worn, held, hung or faced, and there is no first person: the answer is the third-person body, shaped as
 * buildTpBody's so the rig, the GPU skin and the sprite take it unchanged, standing also as `built` (no arm), with the
 * record (`creature`) and XSCL as a uniform scale (Creature::adjustScale - weight and height alike).
 */
async function buildCreatureBody({ creature, flies = false, deps = null }) {
  const ids = [].concat(creature).map((c) => String(c || '').toLowerCase());   // the candidates, in the match's order (characters/creatureBodies.js)
  try {
    const d = deps || await import('../../scenes/dataSource.js');
    const archives = await d.loadMorrowindArchives();
    if (!archives.length) return { ok: false, stage: 'data', error: 'no Morrowind .bsa attached' };
    const esmNames = esmLoadOrder((await d.storedMorrowindNames()).filter((n) => /\.esm$/i.test(n)));   // AUDIT MW-NPC D6
    if (!esmNames.length) return { ok: false, stage: 'data', error: 'no Morrowind .esm attached - the creature records live there' };
    const gen = adoptMemoGeneration(d.morrowindDataGeneration);
    const found = new Map();
    for (const n of esmNames) {
      const records = typeof d.loadMorrowindArmRecords === 'function' ? await d.loadMorrowindArmRecords(n) : null;
      let list;
      if (records) list = armRecordsOf(records, 'creatures');
      else {
        const bytes = await d.loadMorrowindFile(n);
        const key = gen === null ? null : `${gen}:${n}:${bytes.byteLength}:creatures`;
        list = key ? ESM_WALK_CACHE.get(key) : undefined;
        if (list === undefined) { list = creatureRecords(bytes); if (key) ESM_WALK_CACHE.set(key, list); }
      }
      for (const c of list) if (ids.includes(c.id)) found.set(c.id, c);   // the last record wins - a later one in a master, a later master
    }
    const rec = ids.map((i) => found.get(i)).find(Boolean) ?? null;   // the first candidate the masters carry
    if (!rec) return { ok: false, stage: 'record', error: `no CREA record ${ids.map((i) => `"${i}"`).join(' or ')} in ${esmNames.join(', ')}` };
    // AUDIT MW-NPC II K5: A FLYER STANDS ONLY IN A CREATURE THAT FLIES - D4's law asked of the data itself: a walker's legs
    // paddle its walk cycle where the flyer hangs (the transformed Seducer flies, mobileUnit.js), so a record without
    // CREA's Flies flag is refused at the record, and the sprite stands
    if (flies && (rec.flags & CREA_FLAG.Flies) === 0) return { ok: false, stage: 'record', error: `"${rec.id}" does not fly - a flyer keeps its sprite` };
    const exists = (p) => archives.some((a) => a.has(p));
    const find = (p) => findLoaded(archives, p);
    const modelPath = correctActorModelPath(`meshes/${rec.model}`, exists);
    await loadFromArchives(archives, [modelPath]);
    const arc = find(modelPath);
    if (!arc) return { ok: false, stage: 'model', error: `${modelPath} is not in your archives` };
    const modelBytes = nifBytes(arc, modelPath);
    const arm = await assembleCreature({ modelBytes, parseNif: parseNifOnce });   // one parse a mesh, every body
    if (!arm.ok) return { ok: false, stage: arm.stage || 'assembly', error: arm.error, notes: arm.notes || [] };
    await preloadArmTextures([...arm.pieces, ...(arm.effects ?? [])], archives, gen);
    const textures = collectArmTextures([...arm.pieces, ...(arm.effects ?? [])], archives, gen);
    const bipedal = (rec.flags & CREA_FLAG.Bipedal) !== 0;
    const sourcePaths = creatureAnimSources(modelPath, exists, { bipedal });
    if (!sourcePaths.length) return { ok: false, stage: 'clip', error: `no animation file - ${animSourceName(modelPath)} is not in your archives`, notes: arm.notes };
    await loadFromArchives(archives, sourcePaths);
    const sources = [];
    for (const p of sourcePaths) {
      const one = await cachedClipReport(gen, modelPath, p, () => find(p).get(p).slice(), arm.skeleton);
      if (!one.ok) return { ok: false, stage: 'clip', error: `${p}: ${one.error}`, notes: arm.notes };
      sources.push({ name: p, keys: one.keys, groups: one.groups, groupSet: new Set(one.groups), trackMap: one.trackMap, binding: one.binding,
        wouldAccumRoot: accumRootRef(arm.skeleton, one.trackMap) });
    }
    const groupSet = new Set(sources.flatMap((so) => so.groups));
    const idlePick = groupSet.has(FP_IDLE_BASE) ? pickAnimSource(sources, FP_IDLE_BASE, resetClip, { loopFallback: true }) : null;
    if (!idlePick) return { ok: false, stage: 'clip', error: `no source gives "${FP_IDLE_BASE}" a start and a stop key`, notes: arm.notes };
    const accumRoot = sources.reduce((acc, so) => (acc ?? so.wouldAccumRoot), null) ?? null;
    for (const so of sources) so.accumRoot = accumRoot;
    poseAssembly(arm, { tracks: idlePick.source.trackMap, sampleTrack, time: idlePick.state.startTime, accumRoot });
    const third = {
      ok: true, arm, tracks: idlePick.source.trackMap, accumRoot, keys: idlePick.source.keys, sources, sourcePaths,
      clip: idlePick.state, groups: [...groupSet].sort(), groupSet, mwType: MW_WEAPON_TYPE.None, textures,
      skeletonPath: modelPath, settingsSkeleton: modelPath,
      weapon: null, arrow: null, torch: null, hipLight: null, hipLightTried: false, holster: null, boneSources: [], sheathing: false,
      werewolf: false, leftArm: new Set(), rows: [], notes: [...(arm.notes || [])], pieces: armPieceRows(arm.pieces).length, skeletonBytes: modelBytes,
    };
    const scale = Number.isFinite(rec.scale) && rec.scale > 0 ? rec.scale : 1;
    // its standing height, metres: the idle's first frame over its feet (Z up, the model's origin its feet), scaled - what
    // a host culls and labels it by, where a person is the capsule (PeerBodies)
    const bb = arm.bounds;
    const height = bb ? ((bb.maxZ - Math.min(bb.minZ, 0)) * scale) / MW_UNITS_PER_METER : null;
    return {
      ...third, third,
      creature: { id: rec.id, name: rec.name, flags: rec.flags, bipedal, scale, height },
      raceScale: { weight: scale, height: scale },
      catalog: null, cameraRef: -1, reach: 0, idleReach: 0, allWeapons: [], allLights: [], worn: [], face: null,
    };
  } catch (err) {
    return { ok: false, stage: 'build', error: err && err.message ? err.message : String(err) };
  }
}

export { buildCreatureBody, buildTpBody };
