// The rig assembly's text, moved verbatim out of src/combat/fpArm.js (its lines 2480-3093); fpArm.js re-exports
// what it exported, so every importer reads the same names. Imports and the closing export list are the move's own.
import { resetClip, sampleTrack } from '../../formats/morrowind/mwAnim.js';
import { accumRootRef } from '../../formats/morrowind/mwSkin.js';
import { ARM_PARTS, FP_BASE_MODEL, GMST_SNEAK_DELTA, animSourceName,
  armMeshPaths, armPieceRows, armReport, armorRecords,
  assembleFirstPersonArm, bindPartsInto, blendMaskBones, bodyParts,
  clipSweepTimes, clipUnionBounds, clothingRecords,
  composeStanceGroup, facePools, firstPersonCameraRef, fpAnimSources,
  gmstValue, lightRecords, magicEffectRecords, pickAnimSource,
  poseAssembly, raceRecords, resolveBodyParts, vfxStaticRecords,
  weaponRecords } from '../../formats/morrowind/mwFirstPerson.js';
import { PART_BONES } from '../../formats/morrowind/mwNpc.js';
import { composeWornArmor, composeWornModest, firstPersonPartGroup,
  fpWornAdds, shadowSkinRows, werewolfRobeOf } from '../../formats/morrowind/mwItemMap.js';
import { showNudity } from '../../characters/nudeFlats.js';
import { getPref } from '../../systems/uiPrefs.js';
import { correctActorModelPath } from '../../formats/morrowind/mwTexture.js';
import { isOutfitSlot } from '../../characters/ownModels/ownClothingModels.js';
import { t } from '../../systems/textManager.js';
import { buildCreatureBody, buildTpBody } from './assemblyBodies.js';
import { adoptMemoGeneration, faceMatchOf } from './assemblyHeads.js';
import { armReach, firstPersonEye, parseNifOnce } from './assemblyLens.js';
import { ESM_WALK_CACHE, armRecordsOf, cachedClipReport, clothingColourOf, esmLoadOrder,
  findLoaded, loadFromArchives, mwNow, nifBytes, preloadArmTextures, prepareClothingColours } from './assemblyLoad.js';
import { archiveHas, resolveTorchPart, torchPartPaths, weaponPartPaths, weaponRestSide,
  wornVerdicts } from './assemblyParts.js';
import { collectArmTextures, esmDiagnosis } from './assemblyRig.js';
import { resolveOffWeaponParts, resolveWeaponParts } from './assemblyWeapon.js';
import { FP_IDLE_BASE, animWeaponType, fpSkeletonPath } from './assemblyWords.js';

export async function buildFpArm({
  race, female = false, beast = null, faceIndex = 0, weapon = null, hasAmmo = false, armor = null, deps = null,
  torch = false,   // a lit Daggerfall torch in hand at the build
  sheathing = true, ammoCount = null,   // the holster on the third-person body, and the quiver's count
  hipLight = false,   // a lit lantern hung at the waist at the build (the third-person body's alone)
  werewolf = false,   // WEREWOLF1: the transformed werewolf - Bloodmoon's wolf, in both views
  reachSweep = true,   // PX27's every-clip reach sweep - the first-person far plane's; false for a rig that never draws first person
  creature = null,   // a CREA id, or the match's candidates in order - a creature's body instead (buildCreatureBody)
  vampire = false,   // a vampire's face - the race's vampire head
  flies = false,   // AUDIT MW-NPC II K5: a creature body that must fly (its CREA record's Flies flag)
  npcFace = null,   // an NPC's head and hair, each walked off its seed ({ head, hair } - characters/wardrobe.js npcFaceOf): no portrait to match
  ownHeads = false,   // a player's body - the local player's (weaponRig.js armBuildOptsOf) and a peer's (net/peer/peerBodies.js playerBuildOpts) - wears the port's own heads; every other the data's
  offWeapon = null,   // a pair's left-hand weapon, bound in the build on both rigs - the rig's own rebuilds hand the one it holds (setOffWeapon records it)
} = {}) {
  if (creature) return buildCreatureBody({ creature, flies, deps });   // MWNPC9
  const d = deps || await import('../../scenes/dataSource.js');
  // WEREWOLF1: THE WOLF HOLDS NOTHING. setWerewolf's unequipAll empties both hands and every slot
  // (mechanicsmanagerimp.cpp:1896-1901), and the player's items are refused while transformed - so no weapon, no
  // arrow, no torch, no lantern at the hip and no holster, whatever the build was asked for.
  if (werewolf) { weapon = null; hasAmmo = false; ammoCount = null; torch = false; hipLight = false; sheathing = false; }
  if (werewolf) offWeapon = null;   // nor a second weapon
  let settingsSkeleton = null;
  let skeletonPath = null;
  // THE STAGE CLOCK. Nerd-Garden-Co's question was "where does the time
  // go", and a single number cannot answer it. Four disjoint spans and
  // their total, in milliseconds, printed once at the end of a build
  // that succeeded and carried on the result as `timings` so a probe or
  // a pin can read them:
  //   archives - opening every stored .bsa (the ranged directory reads)
  //   esm      - reading the .esm bytes and walking their records
  //   meshes   - loading and parsing the skeleton, the body parts, the
  //              weapon, the .kf sources and the third-person body (the
  //              face match's own reads ride here)
  //   textures - loading and decoding every texture the arm's pieces
  //              name (the face match's and the garment colour
  //              measures' own decodes ride the mesh stage, where the
  //              records that need them are resolved)
  // ONE line, never per file: a log per entry is what makes a slow boot
  // slower and a console unreadable.
  const t0 = mwNow();
  const spans = { archives: 0, esm: 0, meshes: 0, textures: 0, sweep: 0 };
  let stageMark = t0;
  const stage = (name) => { const n = mwNow(); spans[name] += n - stageMark; stageMark = n; };
  try {
    const archives = await d.loadMorrowindArchives();
    stage('archives');
    if (!archives.length) return { ok: false, stage: 'data', error: 'no Morrowind .bsa attached' };

    // EVERY .esm, not the first one.
    //
    // THE DEFECT THIS REPLACES, reported by Nerd-Garden-Co with three archives
    // attached: `.find()` took whichever .esm the store listed first. An
    // expansion carries no base-race BODY records, so if Tribunal.esm or
    // Bloodmoon.esm sorted ahead of Morrowind.esm every arm slot came
    // back "no record for this actor" and the card had nothing more to
    // say. loadMorrowindArchives (dataSource.js) already RANKS the .bsa
    // files by name for exactly this reason; the .esm door simply never
    // got the same treatment.
    //
    // Reading all of them is also what the engine does - later masters
    // add to and override earlier ones - so this is the load order
    // rather than a workaround for it. AUDIT MW-NPC D6: in that order - the store answers alphabetically.
    const esmNames = esmLoadOrder((await d.storedMorrowindNames()).filter((n) => /\.esm$/i.test(n)));
    if (!esmNames.length) {
      return { ok: false, stage: 'data', error: 'no Morrowind .esm attached - the body records live there, not in the .bsa' };
    }
    // THE RECORDS COME THROUGH THE DERIVED DOOR when the deps
    // carry it - dataSource's loadMorrowindArmRecords: one pass of the
    // master, kept in the derived store, the master's bytes never read
    // again on a later boot. A deps without the door (a test's), or a
    // file the store cannot answer for, reads the bytes and walks them
    // as before, so every pin on the walk still runs the walk.
    const esmBytes = [];
    for (const n of esmNames) {
      const records = typeof d.loadMorrowindArmRecords === 'function' ? await d.loadMorrowindArmRecords(n) : null;
      esmBytes.push(records ? { name: n, records } : { name: n, bytes: await d.loadMorrowindFile(n) });
    }
    // MW-D32 / IG2: the ESM WALK MEMO, hoisted above every record scan
    // so ALL of them ride it - the records do not change between two
    // rebuilds of the same data, only the pieces do. Keyed on the
    // store's generation stamp, so a re-attached archive is a fresh
    // walk and never a stale one. IG2 routed the race, GMST and weapon
    // scans through it too: with the body following the equip table,
    // every swap re-walked tens of megabytes of .esm five ways.
    // A test's deps carry no generation: gen stays NULL there and the
    // clip/texture memos stand down (the walk memo below keys on the
    // byte length too, so it is collision-safe either way). Only the
    // real store's monotonic stamp turns the swap caches on.
    const gen = adoptMemoGeneration(d.morrowindDataGeneration);
    const walk = (e, kind, fn) => {
      // a derived record set answers by kind and never walks.
      if (e.records) return armRecordsOf(e.records, kind);
      // No generation (a test's deps) = no memo: two fixtures of the
      // same name AND length but different bytes are an everyday test
      // arrangement, and the byteLength fingerprint cannot tell them
      // apart - the mSpeed pin proved it the day the weapon walk
      // joined this memo.
      if (gen === null) return fn(e.bytes);
      const key = `${gen}:${e.name}:${e.bytes.byteLength}:${kind}`;
      let hit = ESM_WALK_CACHE.get(key);
      if (hit === undefined) { hit = fn(e.bytes); ESM_WALK_CACHE.set(key, hit); }
      return hit;
    };
    const raceKey = String(race || '').toLowerCase();
    // AUDIT MW-A F1: BEAST COMES FROM THE DATA. The skeleton switch
    // and the tail row both read this flag, and no production caller
    // ever set it - an Argonian player built on the human skeleton
    // with the tail silently skipped. The RACE record's own RADT bit
    // decides now, last esm wins (load order); an explicit option
    // still overrides, which is what the fixtures use.
    if (beast === null) {
      beast = false;
      for (const e of esmBytes) {
        const rrec = walk(e, 'races', raceRecords).get(raceKey);
        if (rrec && rrec.radt) beast = rrec.beast;   // raceBeastFlag's own rule, off the memo
      }
    }
    // Npc::adjustScale (npc.cpp:1102-1136) - the race record's
    // RADT carries per-gender height and weight, and the rendered body
    // scales x,y by WEIGHT and z by HEIGHT (:1124-1135). The player's
    // own FIRST-person meshes take uniform HEIGHT only - "Race weight
    // should not affect 1st-person meshes, otherwise it will change
    // hand proportions and can break aiming" (:1112-1121); in this
    // port's FP composition (rule 54: camera and rig share one space)
    // a uniform scale of both cancels exactly, so the carve-out is the
    // no-op the reference's comment wants. Collision never scales
    // (:1104-1106) - the classic motor's collider is untouched. Last
    // .esm wins, the load order as everywhere else.
    let raceScale = { weight: 1, height: 1 };
    for (const e of esmBytes) {
      const rrec = walk(e, 'races', raceRecords).get(raceKey);
      if (rrec && rrec.radt) {
        raceScale = { weight: rrec.weight[female ? 1 : 0], height: rrec.height[female ? 1 : 0] };
      }
    }
    // MW-D14 / RULE 18: the settings name is not the final name. The
    // x-form is used only when its .kf is in the archive, which for a
    // male is never (the entry is already x-form, so the insert yields
    // "xx") and for a female or a beast is the whole question - and
    // the beast answer now exists, which is why the skeleton resolves
    // HERE and not before the data (AUDIT MW-A F1).
    settingsSkeleton = fpSkeletonPath({ female, beast, werewolf });
    skeletonPath = correctActorModelPath(settingsSkeleton, (p) => archives.some((a) => a.has(p)));
    // bodyParts(), not loadMorrowindEsm(). The store's parseEsm door
    // returns mwEsmFile's body shape; armReport wants bodyParts' shape;
    // there is no adapter and writing one by guess inside this slice is
    // exactly how MW7 died. Raw bytes through the pinned path instead.
    const parts = esmBytes.flatMap((e) => walk(e, 'parts', bodyParts));
    // the ARMO records ride the same esm walk, load order and
    // all - the composer resolves DF pieces against them by token.
    const armors = esmBytes.flatMap((e) => walk(e, 'armors', armorRecords));
    const clothes = esmBytes.flatMap((e) => walk(e, 'clothes', clothingRecords));
    // THE WEAPON RECORDS. MW-LOAD hoisted them here, beside the
    // other three walks, because weaponPartPaths needs them to name the
    // weapon and arrow meshes BEFORE resolveWeaponParts reads them -
    // and because one stage of the clock should hold every esm walk.
    const allWeapons = esmBytes.flatMap((e) => walk(e, 'weapons', weaponRecords));
    // THE LIGHT RECORDS, the same walk - a lit torch's mesh is
    // named by a LIGH record the way a blade's is by a WEAP.
    const allLights = esmBytes.flatMap((e) => walk(e, 'lights', lightRecords));
    // THE MAGIC EFFECTS AND THE STATICS THEIR VISUALS ARE, the same walk - a later master's record of an
    // index or an id replaces an earlier one's, which is the load order
    const magic = { effects: new Map(), statics: new Map() };
    for (const e of esmBytes) {
      for (const m of walk(e, 'magicEffects', magicEffectRecords)) magic.effects.set(m.index, m);
      for (const st of walk(e, 'statics', vfxStaticRecords)) magic.statics.set(st.id, st.model);
    }
    // RULE 32(a)'s GMST, read from the player's own data. Later masters
    // override earlier ones, so the LAST .esm that carries it wins -
    // which is the load order, not a preference.
    let sneakDelta = null;
    for (const e of esmBytes) {
      const g = walk(e, 'gmst-sneak', (b) => ({ v: gmstValue(b, GMST_SNEAK_DELTA) }));
      if (typeof g.v === 'number') sneakDelta = g.v;
    }

    stage('esm');
    // `find` asserts the bytes are in hand now. Every read it
    // serves below - the skeleton here, the skin parts, the worn adds,
    // the .kf sources, and the weapon inside resolveWeaponParts - has a
    // load ahead of it in this function, and findLoaded is what says so
    // out loud if one ever stops having one.
    const find = (p) => findLoaded(archives, p);
    // covers the skeleton read on the next line.
    await loadFromArchives(archives, [skeletonPath]);
    const skelArc = find(skeletonPath);
    if (!skelArc) return { ok: false, stage: 'skeleton', error: `${skeletonPath} is not in your archives` };
    const skeletonBytes = nifBytes(skelArc, skeletonPath);

    // ONE COMPOSITION for both rigs. The worn arbitration runs
    // here, once, and the third person receives the verdicts instead
    // of re-arguing them - one seam, one law, two views.
    // the garments' measured colours, so the dye can choose -
    // lazily, one candidate at a time (AUDIT 34 F1).
    const colourOf = (c) => clothingColourOf(c, parts, archives, gen);
    // WEREWOLF1: THE WOLF WEARS ITS ROBE AND NOTHING ELSE - the CLOT "werewolfrobe" in the Robe slot, its part
    // references the whole body (getBodyParts answers nothing for a werewolf, npcanimation.cpp:1200-1203). No
    // Daggerfall piece is composed and no garment's colour is measured.
    const robe = werewolf ? werewolfRobeOf(clothes) : null;
    // THE STEEL HELM SWITCH (systems/features.js, pref `mwSteelHelm`) - closed or open, read here where the
    // worn set is composed, so the player's own figure and every peer's are drawn by the viewer's switch, as Show
    // Nudity's weld below is. A switch thrown rebuilds the player (ui/enhanced/enhancedMenu.js TILE_AFTER); a peer, its next build.
    const helmStyle = getPref('mwSteelHelm');
    // covers clothingColourOf's two synchronous reads (a
    // garment's part mesh and its texture) for every candidate the
    // resolver will hand it - the pool is discovered by running the
    // very same composition with a recording probe, so this file does
    // not carry a second copy of mwClothingRecord's pool law.
    if (!werewolf) {
      await prepareClothingColours(
        (probe) => composeWornArmor({ pieces: armor ?? [], armors: armors ?? [], clothes: clothes ?? [], bodyPool: parts, female, colourOf: probe, helmStyle }),
        parts, archives, gen);
    }
    // and a woman's bare chest wears the upper weld while Show Nudity is off - this body is the
    // player's own figure and every peer's, each drawn by the viewer's setting as the classic doll is.
    const worn = werewolf
      ? composeWornArmor({ pieces: robe ? [{ kind: 'record', record: robe, reserve: 'robe' }] : [], armors: [], clothes: [], bodyPool: parts, female })
      : composeWornModest({ pieces: armor ?? [], armors: armors ?? [], clothes: clothes ?? [], bodyPool: parts, female, colourOf, helmStyle }, showNudity());
    // AUDIT C7: which of the two it is - Bloodmoon.esm not attached, or attached and naming no robe (a mod's master)
    if (werewolf && !robe) {
      worn.notes.push(esmNames.some((n) => /^bloodmoon\.esm$/i.test(n))
        ? 'werewolfrobe: Bloodmoon.esm is attached and no CLOT record here names it'
        : 'werewolfrobe: no CLOT record carries it - Bloodmoon.esm does, and it is not attached');
    }
    const pools = werewolf || npcFace ? null : facePools(parts, race, female, { has: archiveHas(archives), own: ownHeads });
    const faceMatch = await faceMatchOf({ race, female, faceIndex, werewolf, npcFace, pools, archives, gen, d });   // PORTRAIT3D: one seam, the head portrait's too

    // WEREWOLF1: no race rows - getBodyParts answers nothing for a werewolf, in first person too
    const rows = werewolf ? [] : armReport(parts, race, female);
    const wanted = armMeshPaths(rows);
    // updateParts sweeps EVERY slot in first person too
    // (npcanimation.cpp:682, PRT_Neck..PRT_Count with
    // getBodyParts(firstPerson=true)) - non-hand slots take .1st
    // records only (:1258), which retail does not carry, so on vanilla
    // data this adds nothing; a mod's .1st neck now appears exactly as
    // the reference shows it. A missing non-arm slot is NOT noted -
    // the reference leaves those null silently.
    const fpAll = werewolf ? new Map() : resolveBodyParts(parts, race, female, { firstPerson: true });
    for (const [slot, rec] of fpAll) {
      if (ARM_PARTS.includes(slot)) continue;
      if (rec && rec.model) wanted.push({ slot, record: rec.id, firstPerson: true, path: `meshes/${rec.model}` });
    }
    const partBytes = [];
    const missing = [];
    // The fp skin wears the same shadows: a right gauntlet hides the
    // right 1st-person hand exactly as it hides the right skin hand on
    // the body. MW-FIT1: less what a part the fp does not draw would
    // hide - a pauldron's upper arm stays the skin's here.
    const fpRows = shadowSkinRows(
      wanted.filter((w) => w.path).map((w) => ({ slot: w.slot, bones: PART_BONES[w.slot] ?? [], path: w.path })),
      worn.fpShadows ?? worn.shadows);
    for (const w of wanted) {
      if (!w.path) { missing.push(`${w.slot}: no record for this actor`); continue; }
    }
    // the SOURCE LIST, in push order, existence-filtered exactly
    // as addSingleAnimSource filters it. MW-LOAD resolved it here, one
    // block early, so its files ride the same round of ranged reads as
    // the meshes rather than costing a second round trip of their own.
    const sourcePaths = fpAnimSources(skeletonPath, (p) => archives.some((a) => a.has(p)), { werewolf });   // WEREWOLF1: the wolf's .kf alone
    // WEREWOLF1: THE ROBE IN FIRST PERSON, by addPartGroup's own ladder - a part's ".1st" record, else the plain one
    // for a hand, wrist, forearm or upper arm, else the slot reserved with nothing in it (mwItemMap
    // firstPersonPartGroup). A human's worn adds keep the arm-bone filter (fpWornAdds).
    // the steel gauntlets ship skinned to the arm's own bones, as a retail gauntlet does, so the first
    // person binds them by those bones' names like any other add - nothing of the third person is read for them.
    const fpAdds = werewolf ? firstPersonPartGroup(robe, parts, female).adds : fpWornAdds(worn.adds);
    // ONE ROUND OF RANGED READS, concurrent, for every
    // synchronous read in the rest of this build - the first-person
    // skin parts (the fpRows loop), the worn adds the fp camera keeps
    // (the fpWornAdds loop), the weapon and its arrow (read inside
    // resolveWeaponParts, named by weaponPartPaths), and the .kf
    // animation sources (read by sourceBytes). Forty entries in
    // sequence is forty round trips; forty at once is one wait.
    await loadFromArchives(archives, [
      ...fpRows.map((w) => w.path),
      ...fpAdds.map((add) => `meshes/${add.model}`),
      ...weaponPartPaths({ weapon, hasAmmo, allWeapons, has: archiveHas(archives) }),   // MW-D50
      ...(offWeapon ? weaponPartPaths({ weapon: offWeapon, allWeapons, has: archiveHas(archives) }) : []),   // the left hand's, bound below on both rigs
      ...torchPartPaths({ torch, allLights, has: archiveHas(archives) }),   // MW-D51
      ...sourcePaths,
    ]);
    for (const w of fpRows) {
      const arc = find(w.path);
      if (!arc) { missing.push(`${w.slot}: ${w.path} is not in your archives`); continue; }
      partBytes.push({ slot: w.slot, bones: w.bones, bytes: nifBytes(arc, w.path) });
    }
    // And the fp camera sees what the reference shows it: gauntlets,
    // sleeves, the shield - fpWornAdds' filter - never a helmet in
    // your face.
    missing.push(...worn.notes);
    for (const add of fpAdds) {
      const path = `meshes/${add.model}`;
      const arc = find(path);
      if (!arc) { missing.push(`${add.slot}: ${path} is not in your archives`); continue; }
      partBytes.push({ slot: add.slot, partName: add.partName, bones: add.bones, bytes: nifBytes(arc, path) });
    }
    // THE WEAPON - resolveWeaponParts above, the one home MW-D19
    // gave it so a live weapon swap resolves through the very same door
    // as the build. Its two reads are covered by the preload above,
    // through weaponPartPaths.
    const resolvedWeapon = resolveWeaponParts({ weapon, hasAmmo, allWeapons, find, skeletonBytes, has: archiveHas(archives) });   // MW-D50
    partBytes.push(...resolvedWeapon.parts);
    // the held torch, at the first-person rig's Shield Bone -
    // the fp camera sees a shield (fpWornAdds keeps 'shield bone'), so
    // it sees the torch in the same hand.
    const resolvedTorch = resolveTorchPart({ torch, allLights, find, skeletonBytes, has: archiveHas(archives) });
    partBytes.push(...resolvedTorch.parts);
    const weaponNotes = [...resolvedWeapon.notes, ...resolvedTorch.notes];
    const weaponInfo = resolvedWeapon.weaponInfo;
    const arrowInfo = resolvedWeapon.arrowInfo;
    const mwType = resolvedWeapon.mwType;

    const sourceBytes = sourcePaths.map((p) => ({ name: p, bytes: find(p).get(p).slice() }));

    if (!partBytes.length) {
      // "no record for this actor" is a dead end for whoever reads it.
      // MW-D4's pattern: report the MEASUREMENT - what was asked for, and
      // what the data actually offers - so the next step is obvious
      // instead of a guess.
      return {
        ok: false,
        stage: 'parts',
        error: werewolf ? 'no werewolf arm mesh resolved - its robe is Bloodmoon\'s' : `no arm mesh resolved for race "${race}"`,
        notes: missing,
        rows: wanted,
        esm: esmDiagnosis(esmNames, parts, race),
      };
    }
    const arm = await assembleFirstPersonArm({ skeletonBytes, parts: partBytes, parseNif: parseNifOnce, offWeaponBone: true });   // one parse a mesh, every body; TWO-HANDS AUDIT: the left hand's weapon bone
    stage('meshes');
    // the textures the assembled pieces NAME, resolved through
    // rule 36's path law and decoded now - while the archives are still
    // open. The release moved below this for that reason: which textures
    // a mesh wants is not knowable until the mesh is parsed, and parsing
    // twice to keep the release where it was would cost seconds.
    // and for the same reason the texture LOAD can only happen
    // here - preloadArmTextures covers every read collectArmTextures
    // makes, walking rule 36's ladder with `has` alone.
    // NGC-Q: the particle systems' textures ride the same catalog as the pieces'
    if (arm.ok) await preloadArmTextures([...arm.pieces, ...(arm.effects ?? [])], archives, gen);
    const textures = arm.ok ? collectArmTextures([...arm.pieces, ...(arm.effects ?? [])], archives, gen) : new Map();
    stage('textures');
    // THE CATALOG the item icons resolve against - the same
    // archives and records this build used, kept on the result so an
    // icon never re-walks an esm.
    const catalog = { archives, parts, armors, clothes, weapons: allWeapons, gen };
    catalog.magic = magic;   // and the magic the world's spell effects draw with
    // the THIRD-PERSON BODY, while the same archives are open.
    // Its refusal is a note on the card, never the arm's refusal.
    const tpBody = (wornNow) => buildTpBody({ race, female, beast, faceIndex, faceMatch, weapon, hasAmmo, worn: wornNow, archives, parts, allWeapons, find, gen, torch, allLights, sheathing, ammoCount, hipLight, werewolf, vampire: !!vampire, walk: npcFace, ownHeads: !!ownHeads });   // (the wolf's rows read no face)   // MW-D51; WS1; HT-WAIST; WEREWOLF1; MWNPC14; MWNPC17
    let third = arm.ok ? await tpBody(worn) : null;
    // AN OUTFIT THAT BOUND NOTHING HIDES NOTHING AND DRESSES NOTHING. Its `hides` took the skin
    // under it and its `covers` stood the modesty shirt down at the composition, before its mesh was read; one whose mesh
    // was not in the archives (the port's own, its chunk not loaded), did not parse or bound no shape left the body with
    // holes where it hid - and a woman's chest bare with Show Nudity off. Composed again without it, and built again:
    // the skin it hid stands, the weld asks its shirt, and the card says why (wornVerdicts reads `outfit <id>:`).
    let wornBuilt = worn;
    const lost = third?.ok ? worn.adds.filter((a) => isOutfitSlot(a.slot) && !third.arm.pieces.some((p) => p.slot === a.slot)) : [];
    if (lost.length) {
      const without = composeWornModest({ pieces: (armor ?? []).filter((p) => !lost.some((a) => a.piece === p)), armors: armors ?? [], clothes: clothes ?? [], bodyPool: parts, female, colourOf, helmStyle }, showNudity());
      without.notes.push(...lost.map((a) => `outfit ${a.recordId}: ${t('body.outfit.unbound', 'none of it bound - drawn without it')}`));   // the label outside the language, as the composer's notes
      const again = await tpBody(without);
      if (again.ok) { third = again; wornBuilt = without; }
    }
    // A PAIR'S LEFT BLADE IS BOUND IN THE BUILD the rig's own rebuilds ask for (setWorn's equip follow,
    // the curse's face): the left hand's weapon the rig held (`offWeapon`, recorded by setOffWeapon), hung on each rig's
    // Weapon Bone Left AS ASSEMBLED (the made one where the bytes have none) through the part loop's own door - the swap's
    // way, the archives still open. Left to the next frame's swap, a rebuild cleared it and the pair stood one-bladed
    // until the archives reopened (23 frames at a 600 ms reopen).
    const offBound = { first: null, third: null };
    if (offWeapon && arm.ok) {
      for (const [key, r] of /** @type {const} */ ([['first', { arm, textures, skeletonBytes }], ['third', third?.ok ? third : null]])) {
        if (!r) continue;
        const res = resolveOffWeaponParts({ weapon: offWeapon, allWeapons, find, skeletonBytes: r.skeletonBytes, has: archiveHas(archives), hasBone: (n) => r.arm.skeleton.byName.has(String(n).toLowerCase()) });
        bindPartsInto(r.arm, res.parts);
        const fresh = r.arm.pieces.filter((p) => p.slot === 'offweapon');
        await preloadArmTextures(fresh, archives, gen);
        for (const [file, tex] of collectArmTextures(fresh, archives, gen)) if (!r.textures.has(file)) r.textures.set(file, tex);
        offBound[key] = res;
      }
      if (third?.ok && offBound.third) {
        third.offWeapon = offBound.third.info;
        third.notes = [...(third.notes || []), ...offBound.third.notes];
        third.pieces = armPieceRows(third.arm.pieces).length;
      }
    }
    stage('meshes');
    // the mapped archives are NO LONGER truncated here - they are
    // dataSource's generation-keyed cache now (the same array every
    // build gets), and emptying it made the NEXT swap re-read and
    // re-index every .bsa blob, which is exactly the seconds Nerd-Garden-Co felt.
    // Residency is the stated cost of instant swaps; an attach drops it.
    if (!arm.ok) {
      return { ok: false, stage: arm.stage || 'assembly', error: arm.error, notes: [...missing, ...(arm.notes || [])], rows: wanted };
    }
    // the report is asked for the BASE idle, and its `clip` is
    // not what drives the arm any more. Rule 9 composes the real group
    // from the drawn weapon's short suffix, and the drawn weapon changes
    // while the game runs - so the group is resolved LIVE, below, and
    // what the build needs from here is the key list and the group list.
    if (!sourceBytes.length) {
      return {
        ok: false, stage: 'clip',
        // AUDIT C7: the wolf takes no base .kf - its own is the one to name
        error: werewolf ? `no werewolf animation file - ${animSourceName(skeletonPath)} is not in your archives`
          : `no first-person animation file - neither ${animSourceName(FP_BASE_MODEL)} `
          + `nor ${animSourceName(skeletonPath)} is in your archives`,
        notes: [...missing, ...(arm.notes || [])], rows: wanted,
      };
    }
    const sources = [];
    for (const sb of sourceBytes) {
      const one = await cachedClipReport(gen, skeletonPath, sb.name, () => sb.bytes, arm.skeleton);
      if (!one.ok) {
        return {
          ok: false, stage: 'clip', error: `${sb.name}: ${one.error}`,
          notes: [...missing, ...(arm.notes || [])], rows: wanted,
        };
      }
      sources.push({
        name: sb.name, keys: one.keys, groups: one.groups, groupSet: new Set(one.groups),
        trackMap: one.trackMap, binding: one.binding,
        // What THIS source would choose. The Animation's actual accum
        // root is picked below, and it is not per-source.
        wouldAccumRoot: accumRootRef(arm.skeleton, one.trackMap),
      });
    }
    // hasAnimation: ANY source. The reverse search below picks WHICH.
    const groupSet = new Set(sources.flatMap((so) => so.groups));
    // THE REFUSAL MOVES WITH THE RULE. MW-D8 refused when "Idle" did not
    // reset; that group need not exist at all in a first-person .kf that
    // only carries idle1h and friends. What must exist is SOME idle this
    // actor's stance can reach, and composeStanceGroup is the reference's
    // own ladder for finding it - asked group, short-group fallback, bare
    // base. Nothing below that: the reverted arc's "any idle in the file"
    // tail is what let it draw a plausible wrong animation.
    const idleProbe = composeStanceGroup(FP_IDLE_BASE, animWeaponType(mwType, true), (n) => groupSet.has(n));
    if (!idleProbe.group) {
      return {
        ok: false, stage: 'clip',
        error: `this .kf names no "${FP_IDLE_BASE}" group and no weapon-suffixed variant of one`,
        notes: [...missing, ...(arm.notes || [])], rows: wanted,
      };
    }
    const idlePick = pickAnimSource(sources, idleProbe.group, resetClip, { loopFallback: true });
    if (!idlePick) {
      return {
        ok: false, stage: 'clip',
        error: `no source gives group "${idleProbe.group}" a start and a stop key`,
        notes: [...missing, ...(arm.notes || [])], rows: wanted,
      };
    }
    const idleCheck = idlePick.state;
    const tracks = idlePick.source.trackMap;
    // RULE 56's STICKINESS. `if (!mAccumRoot)` guards the whole block in
    // addAnimSource, so the accum root is chosen by the FIRST source
    // that resolves one - in PUSH order - and later sources do not
    // re-pick it. It is ONE value for the whole rig, not one per clip:
    // a per-source accum root would move the extraction bone when the
    // player swung, which is a rig that walks away mid-blow.
    const accumRoot = sources.reduce((acc, so) => (acc ?? so.wouldAccumRoot), null) ?? null;
    for (const so of sources) so.accumRoot = accumRoot;
    const poseAt = (t) => poseAssembly(arm, { tracks, sampleTrack, time: t, accumRoot });
    // THE
    // REACH IS SWEPT OVER EVERY CLIP THE ARM WILL EVER PLAY, not the
    // idle alone. `reach` sets the fp camera's near and far planes
    // (reach/200 and reach*4), and the idle is the SHORTEST pose the
    // arm ever holds - an attack extends it forward, a bow draw pulls
    // it back past the camera, and either can leave a box measured on
    // a resting hand. The far plane then cut the swing off mid-arm:
    // "your full arms don't show", exactly. Sweeping every source's
    // every clip costs one build-time pass over poses already
    // computable, and cannot under-measure a pose the rig can reach.
    stage('meshes');   // MF1: the sweep below is posing, not loading - it gets its own span
    // A BODY NO ONE LOOKS OUT OF SWEEPS NOTHING. The sweep poses the first-person arm at nine samples of every
    // clip of every source - the build's one pure-posing span (MF1's `sweep`), and it frames only the first-person
    // lens. A peer's body, the family's, the card table's and every NPC's are drawn in third person alone, so their
    // builds (`reachSweep: false` - peerBuildOpts) take the idle's reach for both planes and skip the sweep.
    const sweep = reachSweep ? clipSweepTimes(sources, idleCheck) : null;
    const union = sweep ? clipUnionBounds(arm, poseAt, sweep) : null;
    const c = idleCheck;
    const idleTimes = Array.from({ length: 25 }, (_, i) => c.startTime + ((c.stopTime - c.startTime) * i) / 24);
    poseAt(c.startTime);

    // RULE 54. No third fallback, and no invented camera: a rig with
    // neither node has no first-person view, and saying so is the whole
    // difference between this and the mapper it replaces.
    const cameraRef = firstPersonCameraRef(arm.skeleton);
    if (cameraRef < 0) {
      return {
        ok: false,
        stage: 'camera',
        error: 'this skeleton has no "Camera" bone and no "Head" bone - '
          + 'rule 54 has nothing to track',
        notes: [...missing, ...(arm.notes || [])],
        rows: wanted,
      };
    }
    // AUDIT 37 F1: TWO REACHES, because the two planes want opposite
    // answers. PX27 swept every clip so the FAR plane could not cut a
    // swing short - and both planes hang off the same number, so the
    // same change pushed the NEAR plane out with it (near = reach/200).
    // A rig whose widest pose is four times its idle would have started
    // clipping the knuckles off the camera to fix the elbow. The far
    // plane takes the SWEEP; the near plane keeps the IDLE's reach,
    // which is the pose it was tuned against and the one the arm holds
    // closest to the eye.
    const eye = firstPersonEye(arm.mats, cameraRef);
    const idleReach = armReach(eye, clipUnionBounds(arm, poseAt, idleTimes));
    const reach = union ? armReach(eye, union) : idleReach;   // no sweep, the idle's
    poseAt(c.startTime);
    if (weaponInfo) weaponInfo.side = weaponRestSide(arm, weaponInfo.bone);
    if (arrowInfo) arrowInfo.side = weaponRestSide(arm, arrowInfo.bone);

    stage('sweep');
    // the one line, at the end of a build that succeeded.
    // `sweep` is PX27's every-clip reach sweep (and the idle's),
    // which rode inside `meshes` and is pure posing - every equip
    // rebuilds, and "where does the time go" needs it on its own.
    const timings = {
      archives: Math.round(spans.archives),
      esm: Math.round(spans.esm),
      meshes: Math.round(spans.meshes),
      textures: Math.round(spans.textures),
      sweep: Math.round(spans.sweep),
      total: Math.round(mwNow() - t0),
    };
    console.log(`[mw] arm built in ${timings.total} ms - archives ${timings.archives}, `
      + `esm ${timings.esm}, meshes ${timings.meshes}, textures ${timings.textures}, sweep ${timings.sweep}`);

    return {
      ok: true,
      arm,
      tracks,
      accumRoot,
      keys: idlePick.source.keys,
      // THE WORN VERDICTS, ON THE CARD. Nerd-Garden-Co's report - clothing
      // and armor not showing - arrived with nothing on screen saying
      // WHY, which is the reverted rig's defining failure wearing new
      // clothes. Every piece the equip table handed over, and what
      // became of it: the record it resolved to and the parts it
      // dressed, or the reason it kept its sprite.
      worn: wornVerdicts(armor ?? [], wornBuilt),   // the composition the body was built from
      face: faceMatch,
      catalog,
      // every source, in PUSH order, each with its own keys AND
      // its own tracks - because the source that wins a group is the one
      // whose tracks must pose it.
      sources,
      sourcePaths,
      clip: c,
      // the file's own answer to "does this animation exist",
      // which rules 9 and 10 both consult. A Set, because
      // composeStanceGroup calls it up to three times per stance change
      // and composeWeaponGroup twice more.
      groups: [...groupSet].sort(),
      groupSet,
      // The Morrowind weapon type this arm was built holding. Rule 8's
      // ANIMATION type is derived from it live (animWeaponType), because
      // sheathing changes the answer without rebuilding anything.
      mwType,
      textures,
      cameraRef,
      reach,
      idleReach,
      skeletonPath,
      settingsSkeleton,
      sneakDelta,
      // MW-D4's PATTERN, applied forward: report the bone the NEXT slice
      // needs rather than guessing it. Rule 54 says the first-person
      // camera tracks a node named "Camera", falling back to "Head". This
      // slice does not implement that - it uses the port mapper above -
      // but it says whether the data would support it, so MW-D9 starts
      // from a measurement. A missing bone is REPORTED, never worked
      // around.
      cameraBone: arm.skeleton.byName.has('camera') ? 'Camera'
        : arm.skeleton.byName.has('head') ? 'Head (rule 54 fallback)' : null,
      rows: wanted,
      weapon: weaponInfo,
      arrow: arrowInfo,
      // what a live weapon swap needs without re-walking the
      // .esm - the parsed WEAP records and the skeleton bytes the arrow
      // branch tests bones against. The archives are NOT retained (they
      // are the memory cost); setWeapon reopens them for one fetch.
      allWeapons,
      // the torch's record and the LIGH set a live light swap
      // resolves against, allWeapons' twins; and rule 25's LeftArm mask
      // on this skeleton, which the "torch" overlay poses.
      torch: resolvedTorch.torchInfo,
      allLights,
      leftArm: blendMaskBones(arm.skeleton),
      skeletonBytes,
      esm: esmDiagnosis(esmNames, parts, race),
      notes: [...missing, ...weaponNotes, ...(offBound.first?.notes ?? []), ...(arm.notes || [])],
      offWeapon: offBound.first?.info ?? null,   // the left hand's, bound in the build (setOffWeapon's `offWeapon`)
      binding: idlePick.source.binding,
      pieces: armPieceRows(arm.pieces).length,
      // adjustScale's factors for the drawn body and the
      // camera's focal height.
      raceScale,
      // this rest pose's matrices (the idle's first frame), which the pair's guard is measured on - once
      // per bound blade, the first time a pair guards (the rig's guardDipNow), never per build: an NPC's never holds a pair
      restMats: arm.mats,
      // the third-person body, or its named refusal.
      third,
      werewolf: !!werewolf,   // WEREWOLF1: this rig is the wolf
      // the stage clock's own numbers, in milliseconds, so a
      // probe or a pin reads exactly what the log line printed.
      timings,
    };
  } catch (err) {
    return { ok: false, stage: 'build', error: err && err.message ? err.message : String(err) };
  }
}
