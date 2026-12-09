// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the pixel's build - the landform's lift, the ground frame, the restand, the terrain's stride and the travel lookahead, the build and its waits, the pixel's people, the restrides, the low-poly trees and the destroy (the world.js split, WORLD-SPLIT section 3).
// makeLivingDeepPixel(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { armFlatAnim } from '../../render/flatAnimation.js';
import { MAP_HEIGHT, MAP_WIDTH } from '../../formats/woodsFile.js';
import { buildWaterIndices } from '../../render/waterSurface.js';
import { flatBatchAabb } from '../../render/frustum.js';
import { billboardSize } from '../../world/rmbFlats.js';
import { setupExteriorQuestStaticNpcs } from '../../characters/exteriorNpcs.js';
import { makeInteriorPersonHost as makeStaticNpcHost } from '../interiorContext.js';
import { FOREST_STAMP } from '../treeHost.js';
import { buildTreeSet } from '../../world/lowPolyTrees.js';
import { landformLiftField } from '../../world/landforms.js';
import { HEIGHTMAP_DIMENSION, STREAMING_TERRAIN_SCALE, TERRAIN_SIZE } from '../../world/terrain/terrainSampler.js';
import { gridBed, restrideGrid } from '../../world/terrain/terrainGen.js';
import { setLocationTiles } from '../../world/terrain/terrainTiles.js';
import { FELLED } from '../../ai/cover.js';
import { MAX_FRAME_DT } from '../../player/motor.js';
import { travelLookaheadFor } from '../../systems/travel/travelAutopilot.js';
import { locationLoadBegan as dwLocationLoadBegan, locationLoadEnded as dwLocationLoadEnded } from '../../world/deepWater/deepWaterRuntime.js';
import { bedBytesOf } from './pixels.js';

export function makeLivingDeepPixel(cx) {
  const { _liftLocationAt, _locationToBuild, blocks, carryWodSite, dwClipTerrain, dwFreeRubble, heightAt, hostBed, landform, landformsHere, maps, renderer, terrainGen, waterSheetOf } = cx;

  const _lptSets = [];   // the frame's near pixels' tree sets (a scratch)

  const _lptOpts = { skip: (set, i) => FELLED.has(set.centers[i]), swayOf: (proto) => cx._lptSway.get(proto) ?? 0, windfallOf: (proto) => cx._lptWindfall.get(proto) ?? 0, stamp: 0, planes: null };   // the frame's, made once (a wind that is off is the flats' call's, uFlatWind zero)

  /** LANDFORM1: how far the landforms move DFU's ground at a scene point, in world units (world/landforms.js
   *  landformLift - the kernel's own shaped ground less DFU's over the network this thread holds, the cuts with the
   *  lift (AUDIT LANDFORMS B2), over the location rect of the pixel's build, so a town's levelled ground is exact).
   *  What the row puts there, read while it is on. A pixel's field is kept for the next record a save or a load stands
   *  on it - the last LIFT_FIELDS_KEPT pixels asked, the longest unasked let go first (AUDIT LANDFORMS II F3: dropped
   *  whole past eight, a save whose records stood on nine pixels made every field again - a town's is a kernel pass,
   *  146 ms for nine on the main thread and 0.4-0.6 s for sixteen - at every save, online every two-minute checkpoint).
   *  AUDIT LANDFORMS B1: the rect is the build's for a pixel not built yet too - the one setLocationTiles will stamp
   *  (tvTownRects' own fallback). A load stands records before their pixels stream in (its camps anywhere in the world, a
   *  neighbour's piles), and the wild lift it took there was up to 203 m off a location's levelled ground (Tamarilyn
   *  Coven; 1,036 of 15,251 locations over a metre at the rect's centre), into a camp that is never stood again. */
  const LIFT_FIELDS_KEPT = 32;   // a town's field is 129 x 129 floats (66 KB): 2 MB at the most
  const _liftFields = new Map();
  /** ...and the rect that build will stamp, kept per pixel while the same place stands there (a spawn's clone is made
   *  afresh at each ask, so a spawn's is asked again - 50 us, against its field's kernel pass) */
  const _liftRects = new Map();
  const landformLiftAt = (x, z) => {
    const c = cx.state.compensation;
    const px = cx.state.mapOrigin.x + Math.floor((x - c[0]) / TERRAIN_SIZE);
    const py = cx.state.mapOrigin.y - Math.floor((z - c[2]) / TERRAIN_SIZE);
    if (!cx.woods || px < 0 || py < 0 || px >= MAP_WIDTH || py >= MAP_HEIGHT) return 0;
    const t = cx.state.pixelTranslation(px, py);
    const at = cx.built.get(`${px},${py}`);
    let rect = at ? at.locationRect ?? null : null;
    if (!at) {
      const loc = _liftLocationAt(px, py), had = _liftRects.get(`${px},${py}`);
      if (had && had.loc === loc) rect = had.rect;
      else {
        if (loc?.exterior?.exteriorData && loc.mapTableData) rect = setLocationTiles(loc, maps, blocks, new Uint8Array(128 * 128)) ?? null;
        _liftRects.delete(`${px},${py}`);
        if (_liftRects.size >= LIFT_FIELDS_KEPT) _liftRects.delete(_liftRects.keys().next().value);   // the longest unasked
        _liftRects.set(`${px},${py}`, { loc, rect });
      }
    }
    // AUDIT LANDFORMS B2: the field follows the cuts, so it is the network's too - made again once the network lands
    const key = `${px},${py},${rect ? `${rect.xMin},${rect.xMax},${rect.yMin},${rect.yMax}` : '-'},${terrainGen.roads() ? 1 : 0}`;
    let field = _liftFields.get(key);
    if (field) _liftFields.delete(key);   // asked again: the last to be let go
    else {
      if (_liftFields.size >= LIFT_FIELDS_KEPT) _liftFields.delete(_liftFields.keys().next().value);   // the longest unasked
      field = landformLiftField(cx.woods, px, py, rect, HEIGHTMAP_DIMENSION, landformsHere());
    }
    _liftFields.set(key, field);
    return field((x - t[0]) / cx.heightCell, (z - t[2]) / cx.heightCell) * STREAMING_TERRAIN_SCALE;
  };
  /** AUDIT LANDFORMS C1/B4: A HEIGHT GOES INTO A RECORD IN DFU'S FRAME. With the row on the ground at (x, z) stands
   *  `landformLiftAt(x, z)` over DFU's, and every exterior height a record carries (the save, the scene cache, the ship's
   *  deck, an anchor, a dungeon's outer camps) is written without it - so a build without the row reads it as it always
   *  read one, and this one puts the lift back on (restandHeight). Written on the landforms' own ground (LANDFORM1's
   *  stamp), a record stood the lift over its ground on any build before: a save loaded on a desktop copy that has not
   *  updated, or after a revert, dropped its character - a fall of over 100 HP from 30% of the land. `y` is
   *  compensation-free, (x, z) scene coordinates. */
  const groundFrameHeight = (y, x, z) => (landform && Number.isFinite(y) ? y - landformLiftAt(x, z) : y);
  /** ...for a record in NATIVE coordinates (a pile, a foe, a guard). */
  const groundFrameNative = (nx, nz, y) => {
    if (!landform) return y;
    const [x, z] = cx.state.localFromWorld(nx, nz);
    return groundFrameHeight(y, x, z);
  };

  // TERRAIN-SCALE1: A HEIGHT WRITTEN UNDER ANOTHER TERRAIN SCALE, STOOD
  // AGAIN ON TODAY'S GROUND. Every exterior height a save (or a scene
  // cache, or an anchor) carries is compensation-free and stood on
  // ground drawn at the scale it was written under - the prefab's 1.5
  // for anything written before the game scene's 1.25 was found. The
  // terrain is linear in the scale (sample * 1539 * scale, a location's
  // levelled ground included), so a point `off` above the ground it was
  // measured on keeps its `off`:
  //     y' = y - ground'(x, z) * (was / now - 1)
  // exact for a body on a hillside, a pile on a floor, a player on a
  // roof or up a tower's stair, wherever the ground under (x, z) is
  // built. Where it is not yet, the ratio stands in (y * now / was),
  // exact for anything that stood ON its ground and a sixth of any
  // height above it off. (x, z) are scene coordinates; `was` absent or
  // equal to today's scale is today's ground, untouched.
  //
  // LANDFORM1: and every record's height is DFU's frame (AUDIT LANDFORMS
  // C1: groundFrameHeight writes it so), so while the Landforms row is on
  // it takes the lift at its own spot (landformLiftAt) back on, beside the
  // scale's arm: on today's ground it is the ground's height there plus
  // its own `off`.
  const restandHeight = (y, x, z, was) => {
    if ((!(was > 0) || was === STREAMING_TERRAIN_SCALE) && !landform) return y;
    if (!Number.isFinite(y)) return y;
    const now = landform ? landformLiftAt(x, z) : 0;
    const r = was > 0 ? was / STREAMING_TERRAIN_SCALE : 1;
    const h = heightAt(x, z);
    if (Number.isFinite(h)) return y - (h - cx.state.compensation[1] - now) * (r - 1) + now;
    return y * (was > 0 ? STREAMING_TERRAIN_SCALE / was : 1) + now;
  };

  const LOD_NEAR = 3;   // chebyshev distance where the far ring starts

  const strideFor = (px, py) => ((cx.lodOn
    && Math.max(Math.abs(px - cx.state.current.x), Math.abs(py - cx.state.current.y)) >= LOD_NEAR)
    ? cx.LOD_STRIDE : 1);

  // AUDIT EV F-SIM1 : ONE build per pixel, ever in
  // flight. EV7 stretched a build across a worker round trip, which
  // opened an old microtask-thin window wide: a teleport (or a
  // leave-and-return crossing) re-enqueues a pixel whose build is
  // already flying - state.init marks the whole destination grid
  // loaded at enqueue time, so the in-flight publish survives the
  // audit-24 recheck AND the queue entry builds it again. The second
  // built.set overwrote the first entry: its terrain VAO, tilemap
  // texture and billboard batches leaked on the GPU for the session,
  // the collider bucket and door registry doubled, and a mill's hum
  // could orphan into an unstoppable loop. The cache answers a
  // finished pixel; the in-flight map answers a flying one with the
  // SAME promise, so every caller - pump, boot, teleport - shares one
  // build.
  /** how far ahead of the traveller the ground must exist
   *  before the journey's drive goes through - about ten tiles, far less
   *  than a map pixel, so the wait is a stutter at the edge of the built
   *  world rather than a stop.
   *
   *  F7: A FLOOR, NOT THE WHOLE DISTANCE. The first cut
   *  called 64 "more than the fastest accelerated step", which is true
   *  of a fixed physics STEP and false of a FRAME: the motor moves
   *  `speed * min(dt, MAX_FRAME_DT) * scale` in one go (motor.js:"if (!this.levitating)"),
   *  and the frame that hitches is exactly the frame in which the
   *  streamer is behind. A horse at the shipped default limit of sixty
   *  covers ~65 units in a 10 fps frame and ~120 at the mod's ceiling of
   *  a hundred - past a 64-unit probe, off the built world, and once the
   *  motor is airborne `airControl` is false (motor.js:"a Jump-buffed player") so zeroing
   *  the drive on the NEXT frame no longer steers: the fall is already
   *  paid for. `travelLookahead` measures the frame that is about to
   *  run instead, and keeps 64 as its floor. */
  const TRAVEL_LOOKAHEAD = 64;
  const TRAVEL_LOOKAHEAD_MARGIN = 1.5;
  const travelLookahead = (dt, scale) => travelLookaheadFor({
    speed: cx.player?.speed ?? 0, dt, scale, maxFrameDt: MAX_FRAME_DT,
    floor: TRAVEL_LOOKAHEAD, margin: TRAVEL_LOOKAHEAD_MARGIN,
  });

  async function buildPixel(px, py) {
    const key = `${px},${py}`;
    if (cx.built.has(key)) return cx.built.get(key);
    let flying = cx.inFlight.get(key);
    if (flying) return flying;
    const _dwLoc = !!_locationToBuild(px, py);   // AUDIT OW5b D2   // DW-D: DeepWaterRuntime's activeLocationLoads - OnCreateLocationGameObject ...
    if (_dwLoc) dwLocationLoadBegan(performance.now() / 1000);
    flying = cx.buildPixelNow(px, py)
      .catch((e) => { releaseFailedBuild(key); throw e; })   // BUILD-FAIL1
      .finally(() => cx.inFlight.delete(key))
      .finally(() => { if (_dwLoc) dwLocationLoadEnded(); });   // ... OnUpdateLocationGameObject (the build settled, either way)
    cx.inFlight.set(key, flying);
    return flying;
  }

  async function awaitedBuild(px, py) {
    cx._awaitedBuilds++;
    try { return await buildPixel(px, py); }
    finally { cx._awaitedBuilds--; }
  }

  function releaseFailedBuild(key) {
    const m = cx._building.get(key);
    cx._building.delete(key);
    if (cx.built.has(key)) return;
    if (m) {   m.placeHold?.release();   // FIELD BUGS the build's hold goes as a published pixel's does in destroyPixel
      if (m.water) renderer.destroyWaterSurface(m.water);
      if (m.terrain) renderer.destroyMesh(m.terrain);
      if (m.staticBatch) renderer.destroyMesh(m.staticBatch);
      if (m.tilemapTex) renderer.gl.deleteTexture(m.tilemapTex);
      for (const b of m.batches ?? []) renderer.destroyBatch(b);
      for (const h of m.lptHandles ?? []) cx.lowPolyTrees?.release(h);   // (AUDIT LPT B5): the far pictures' handles it held
      for (const w of m.windmills ?? []) { w.hum?.stop(); w.hum = null; }
      if (m.personBatches) for (const b of m.personBatches.values()) renderer.destroyBatch(b);
      // a gate's bucket goes in a step before its record does, so the one past the last record goes too
      for (let i = 0; i <= (m.cityGates?.length ?? 0); i++) cx.collider.removeBucket(`${key}:gate:${i}`);
    }
    cx.collider.removeBucket(key);
    for (let i = cx.buildingDoors.length - 1; i >= 0; i--) {
      if (cx.buildingDoors[i].pixelKey === key) { cx.buildingDoors.splice(i, 1); cx.doorGeneration += 1; }
    }
  }

  /** E3 - THE EXTERIOR QUEST STATIC-NPC PASS
   *  (RMBLayout.cs:377 / :453, the block-flat and subrecord-flat sites).
   *
   *  DFU's layout does three things to a flat with a non-zero FactionID
   *  and this is the third: `QuestMachine.Instance
   *  .SetupIndividualStaticNPC(go, obj.FactionID)`, inline, at the
   *  GameObject it has just stood. Two observable halves:
   *    - the AWAY ARM. An individual a live quest has placed somewhere
   *      else answers false and its home copy is `SetActive(false)` -
   *      gone from the draw and gone from the ray, because a disabled
   *      GameObject has no collider either. That is why the pass runs
   *      HERE and not at click time: the billboard has to be missing
   *      from the batch, and a center already inside a built batch
   *      cannot leave one.
   *    - the BOOTSTRAP BEHAVIOUR. Every other individual gets a
   *      QuestResourceBehaviour whatever the quest state is, because
   *      DoClick's individual broadcast (:243-248) is what lets a
   *      questor hand out the FOLLOW-UP quest - it walks the live
   *      quests at CLICK time, so a behaviour minted with no resource
   *      is not inert.
   *
   *  The port's one difference from C# is WHEN a machine exists.
   *  QuestMachine is a scene singleton, so DFU's layout can always ask;
   *  this host builds its start pixel during scene init, before
   *  `questBridge` is constructed. So the pass is idempotent and runs
   *  again over the already-laid pixels the moment the bridge lands
   *  (below, at the bridge's own construction) - and no frame is drawn
   *  in between, both being init statements. It is not a "re-run when
   *  quests change" seam and must not become one: DFU has no such
   *  thing, and a quest that starts while you stand in the town leaves
   *  the home copy standing there until the block is laid again.
   *
   *  A restore is already in DFU's order - SaveLoadManager.LoadGame
   *  restores the quest machine (:1437) BEFORE it puts the player back
   *  in the world (:1477), and `worldQuickLoad` likewise restores the
   *  session before `_teleportToPixel` rebuilds every pixel.
   */
  async function standPixelNpcs(entry) {
    if (!entry?.npcs?.length) return;
    const machine = cx.questBridge?.machine ?? null;
    // The host is the interior person's, unchanged: above ground a StaticNPC is the same GameObject with the same one
    // act on it (SetActive), and DFU's second caller, UpdateNpcPresence, is DaggerfallInterior's alone, so nothing
    // flips this one after layout and the hookless (flag-only) shape is the whole story.
    if (!entry.npcQuestPass) {
      entry.npcQuestPass = setupExteriorQuestStaticNpcs(entry.npcs, machine, makeStaticNpcHost);
    }
    // The stand: one batch per archive/record over the active NPCs, appended to the pixel's own list so the frame
    // walk draws them, the culling test carries them and destroyPixel frees them with everything else.
    for (const b of entry.npcBatches ?? []) {
      const i = entry.batches.indexOf(b);
      if (i >= 0) entry.batches.splice(i, 1);
      entry.flatAnims.remove(b);
      renderer.destroyBatch(b);
    }
    entry.npcBatches = [];
    // MWNPC8b: ONE BATCH A PERSON - it was one per archive/record
    // over the active NPCs; a person's own lets their Morrowind body take their place and their billboard cast alone.
    // The pixel's list, its cull and its teardown carry them as they carried the groups.
    for (const pn of entry.npcs) {
      pn.standBatch = null;
      if (!pn.active) continue;
      const archive = pn.drawArchive ?? pn.textureArchive, record = pn.drawRecord ?? pn.textureRecord;   // the picture the build chose
      const t = await cx.getTexture(archive);
      if (cx.built.get(`${entry.px},${entry.py}`) !== entry) return;   // (49faf853) B2: torn down during the await - a batch made now would be nobody's
      if (!t || record >= t.recordCount) continue;
      (entry.placeHold ?? cx.pipeline).uploadRecord(archive, record);   // FIELD BUGS the street's people are the pixel's to hold
      const size = billboardSize(t, record);
      const centers = [[pn.x, pn.y, pn.z]];
      const batch = renderer.createBillboardBatch(archive, record, size, centers);
      batch._box = flatBatchAabb(centers, size);   // EV3
      armFlatAnim(batch, t, archive, record, entry.flatAnims, (entry.placeHold ?? cx.pipeline).uploadRecordFrame);
      pn.standBatch = batch;
      entry.npcBatches.push(batch);
      entry.batches.push(batch);
    }
  }

  /** How many stride-1 grids the frame loop will build in one frame. One
   *  is 3.12 ms; two would be most of a 60 Hz budget on its own. */
  const RESTRIDE_PER_FRAME = 1;

  /**
   * Spend the queue, nearest pixel first: the near ring is what the player is walking into. A pixel whose class
   * changed back while it waited is dropped without building anything.
   */
  function spendRestrides() {
    if (!cx.restridePending.size) return;
    // (the players: "fps issues in the exterior but
    // fine in the interior", "me too my friend.. don't know why. I got a
    // RX6600"): WITH THE TERRAIN WORKER UP, EVERY PROMOTION GOES TO IT AT
    // ONCE. A crossing promotes five pixels, and this queue paid them one a
    // frame here - ~1.8 ms of grid a frame for five frames, for every
    // enhanced-skin player. The worker already runs this very grid for
    // every build (terrainGen.js restrideGrid), so it answers the same
    // bytes; the surface swaps when the reply lands. Without a worker (none
    // in the host, `?terrainthread=off`, one that died) the queue below is
    // what it always was.
    if (terrainGen.threaded) {
      for (const p of cx.restridePending.values()) promoteOffThread(p);
      cx.restridePending.clear();
      return;
    }
    let budget = RESTRIDE_PER_FRAME;
    const want = [...cx.restridePending.values()]
      .sort((a, b) => (Math.abs(a.px - cx.state.current.x) + Math.abs(a.py - cx.state.current.y))
        - (Math.abs(b.px - cx.state.current.x) + Math.abs(b.py - cx.state.current.y)));
    for (const p of want) {
      if (budget <= 0) break;
      cx.restridePending.delete(`${p.px},${p.py}`);
      if (!cx.built.has(`${p.px},${p.py}`)) continue;        // evicted while it waited
      const s = strideFor(p.px, p.py);
      if (s === p._stride) continue;                       // walked back out of the near ring
      restrideTerrain(p, s);
      budget--;
    }
  }

  /**
   * A promotion's grid, built on the terrain worker. The reply swaps the surface only if the pixel it was asked for
   * still stands and still wants stride 1: an eviction, a rebuild or a walk back out while it was away drops it, and
   * a pixel already promoted keeps what it has. Nothing is made for a dropped reply, so nothing is left to free.
   */
  function promoteOffThread(p) {
    const key = `${p.px},${p.py}`;
    if (cx.built.get(key) !== p) return;                  // evicted while it waited
    if (strideFor(p.px, p.py) === p._stride) return;   // walked back out of the near ring
    const bedBytes = cx.waterOn ? bedBytesOf(p) : null;   // AUDIT WATER-NEXT P1: the bed carved on the worker with the grid
    terrainGen.grid({ px: p.px, py: p.py, stride: 1, samples: p.samples, landform, bed: bedBytes }).then((grid) => {   // LANDFORM1-3: the ghost rows the build took
      if (cx.built.get(key) !== p) return;                              // evicted, or rebuilt, while the worker built it
      if (strideFor(p.px, p.py) !== 1 || p._stride === 1) return;   // walked back out, or promoted meanwhile
      if (cx.waterOn && bedBytesOf(p) !== bedBytes) grid = { ...grid, bed: gridBed(grid, bedBytesOf(p), 1, grid.bed?.halo ?? null) };   // the cap's TileMap moved meanwhile: carved by the one that stands
      restrideTerrain(p, 1, grid);
    }).catch((e) => console.error(`[terrain] promotion of ${key} failed:`, e));
  }

  function restrideTerrain(p, stride, grid = restrideGrid({ woods: cx.woods, px: p.px, py: p.py, stride, samples: p.samples, landform, roads: terrainGen.roads(), sites: cx._landformSites, climates: cx._landformClimates, bed: cx.waterOn ? bedBytesOf(p) : null })) {   // PERF-EXT26: or the grid the worker built; LANDFORM1-3: the build's ghost rows; LANDFORM4/6: the same sites and climates; AUDIT WATER-NEXT P1: the bed with it
    if (p.water) { renderer.destroyWaterSurface(p.water); p.water = null; }
    if (p.dwTerrain) { renderer.destroyWaterSurface(p.dwTerrain); p.dwTerrain._dead = true; p.dwTerrain = null; }   // DW-C
    renderer.destroyMesh(p.terrain);
    const bed = cx.waterOn ? hostBed(grid, grid.bed) : null;   // WATER-NEXT 2: the bed at the new ring class - AUDIT WATER-NEXT P1/H1: the kernel's, by the TileMap the water draws from
    p._bed = bed;
    p.terrain = renderer.createTerrainSurface(grid.bed?.positions ?? grid.positions, grid.bed?.normals ?? grid.normals,
      stride === 1 ? cx.TERRAIN_INDICES : cx.TERRAIN_INDICES_LOD);
    const waterIndices = cx.waterOn ? buildWaterIndices(p._dwBytes ?? p.tilemapBytes, stride) : null;   // DW-F: the cap's TileMap, where it patched one
    p.water = waterIndices ? renderer.createWaterSheet(waterIndices, waterSheetOf(bed, p.terrain)) : null;
    p._stride = stride;
    p.groundNormals = cx.labGrass && stride === 1 ? grid.normals : null;   // GRASS-LIT2: the grass's slope, at the ring class it stands on; AUDIT B1: only with grass
    if (p._dwBytes) dwClipTerrain(p);   // DW-C: the clip, at the new ring class
    // PERF-EXT21: a promotion is the other way a pixel joins the grass
    // (its near pieces are the stride-1 ones), and the crossing no longer
    // rebuilds the field behind it - so the cells over it re-read it.
    if (stride === 1 && cx.labGrassField) {
      const t = cx.state.pixelTranslation(p.px, p.py);
      cx.labGrassField.invalidate(t[0], t[2], t[0] + TERRAIN_SIZE, t[2] + TERRAIN_SIZE);
    }
  }

  /** the frame's near 3D trees - the eye's pixel's and its neighbours' sets, each at its translation this frame,
   *  gathered (when the eye or they moved, or a tree was felled), culled to the view (`planes`, the frame's normalised
   *  ones - null when culling is off) and handed to the renderer for the flats' call. A set is made as its pixel comes
   *  into the eye's 3x3 and let go once it is past the 5x5 (AUDIT LPT B10). and the yards' placed trees. */
  function lowPolyTreesFrame(planes) {
    _lptSets.length = 0;
    for (let i = 0; i < cx._pixelOrder.length; i++) {
      const p = cx._pixelOrder[i], set = p.lowPolyTrees;
      if (!set) continue;
      if (p._dist2 > 2) { if (p._dist2 > 8 && set.trees) { set.trees = null; set.centers = null; } continue; }   // past the eye's eight neighbours no tree is in reach
      if (!p._t) continue;
      if (!set.trees) { const made = buildTreeSet(set.px, set.py, set.groups); set.trees = made.trees; set.centers = made.centers; }
      set.ox = p._t[0]; set.oy = p._t[1]; set.oz = p._t[2];
      _lptSets.push(set);
    }
    for (const set of cx.yards?.treeSets() ?? []) _lptSets.push(set);   // DECOR-LPT: the yards' placed trees, where their yards stand now
    _lptOpts.stamp = FOREST_STAMP.n;
    _lptOpts.planes = planes;
    cx.lowPolyTrees.frame(_lptSets, cx.cam.pos[0], cx.cam.pos[1], cx.cam.pos[2], _lptOpts);
  }

  /** @param {{collectLoose?:boolean}} [opts] - A1: a season re-skin
   *  tears the pixel down and builds it again, but the reference never
   *  UNLOADS terrain for a season change (DaggerfallLocation re-skins
   *  what already stands), so the loose-object sweep below - which is
   *  the unload's CollectLooseObjects and nothing else - sits out. */
  function destroyPixel(px, py, { collectLoose = true } = {}) {
    const key = `${px},${py}`;
    const p = cx.built.get(key);
    if (!p) return;
    if (p.water) { renderer.destroyWaterSurface(p.water); p.water = null; }   // before the buffers it rides go
    renderer.destroyMesh(p.terrain);
    if (p.staticBatch) { renderer.destroyMesh(p.staticBatch); p.staticBatch = null; }   // PERF4
    renderer.gl.deleteTexture(p.tilemapTex);
    cx.gatherHost?.onDestroyed(p);   // PROF1/PROF2: its nodes' batches are in its list, freed on the next line
    for (const b of p.batches) renderer.destroyBatch(b);
    for (const w of p.windmills ?? []) { w.hum?.stop(); w.hum = null; }   // the mill's hum leaves with its pixel
    if (p.lowPolyTrees) for (const h of p.lowPolyTrees.handles) cx.lowPolyTrees?.release(h);   // (AUDIT LPT B5): the far pictures' handles it held
    if (cx.deepWaters) cx.deepWaters.destroyed(p);   // DW-B: the seafloor, its walls and the surface leave with the pixel
    if (cx.dwDecor) cx.dwDecor.destroyed(p);   // and its decorations (the terrain's DeepWaters_DecorationBatch child)
    if (cx.oceanHoles) cx.oceanHoles.destroyed(p);   // OH-B: and its pit (the terrain's OceanHole_Pit child)
    if (collectLoose) for (const r of [...(cx._dwRubble.get(p) ?? [])]) dwFreeRubble(r);   // The sunken loot's rubble goes with an unload
    else if (cx._dwRubble.has(p)) { cx._dwRubbleCarry.set(key, cx._dwRubble.get(p)); cx._dwRubble.delete(p); }   // AUDIT DW-F: ...and outlives the port's own rebuilds, as the piles do
    if (!collectLoose && p.samples) {   // AUDIT LANDFORMS II G1: the ground the rebuild will carry the pools off
      cx._groundBefore.delete(key);
      if (cx._groundBefore.size >= 64) cx._groundBefore.delete(cx._groundBefore.keys().next().value);
      cx._groundBefore.set(key, p.samples);
    }
    if (collectLoose && cx._dwGuards.has(key)) { for (const h of cx._dwGuards.get(key)) h.destroy(); cx._dwGuards.delete(key); }   // AUDIT DW-F: and the wrecks' guards, their terrain's children
    if (p.dwTerrain) { renderer.destroyWaterSurface(p.dwTerrain); p.dwTerrain._dead = true; p.dwTerrain = null; }   // DW-C: the clip's own index set and VAO (the ground's buffers it read went above)
    if (p.personBatches) for (const b of p.personBatches.values()) renderer.destroyBatch(b);   // T2
    cx.collider.removeBucket(key);
    // AUDIT 64 F14: a gate's own collider bucket leaves with its pixel.
    for (const g of p.cityGates ?? []) cx.collider.removeBucket(g.bucketKey);
    // T3d fix: the pixel's doors leave with it - they accumulated
    // across every rebuild (duplicate E-targets + unbounded growth
    // on long streams; the directory's dedup had been masking it).
    for (let i = cx.buildingDoors.length - 1; i >= 0; i--) {
      if (cx.buildingDoors[i].pixelKey === key) { cx.buildingDoors.splice(i, 1); cx.doorGeneration += 1; }   // WORLD-HOVER: ...and leaving
    }
    // WOD3/WOD4: an unload takes the Hold's foes with the block; a
    // rebuild the reference never makes carries the markers and the Hold.
    // AUDIT BRANCH (WoD) L1-3: an unload POOLS the site - its markers, the
    // captive it stood and its piles (lifted out of the pool of piles, as
    // the inactive terrain's children are out of the world) - for as long
    // as DFU's array keeps the slot; the next placement that takes the
    // slot drops it (the crossing's step, below).
    if (collectLoose) {
      if (p.wodSpawners && cx.wodSlots.has(key)) {
        const t = cx.state.pixelTranslation(px, py, cx._wodT);
        const piles = cx.droppedLoot.takePixel(key, (pile) => pile.unsaved && !pile.owner).map((pile) => ({ items: pile.items, local: [pile.pos[0] - t[0], pile.pos[1] - t[1], pile.pos[2] - t[2]], archive: pile.archive, record: pile.record }));   // the site's own piles - a spawner's (the sunken loot's) die with the pixel below
        carryWodSite(p, key, { piles });
      }
    } else {
      if (p.wodSpawners || p.privateersHold) carryWodSite(p, key, { hold: p.privateersHold?.state ?? null });
    }
    // P2-slice (items-2): a loose pile dies WITH its pixel - the
    // reference's mid-session collection sweep (CollectLooseObjects);
    // only the F9 envelope brings one back.
    if (collectLoose) cx.droppedLoot.collectPixel(key);
    if (collectLoose) cx.droppedTorches.collectPixel(key);   // HT1: a dropped torch is a loose object too
    // Not a camp: a placed structure is not a dropped pile. The streaming sweep took it with the pixel and only a
    // teleport's scene cache brought it back, so a walk away lost the tent; the pool is the truth now and the save
    // envelope carries it (camps.snapshot below). The same goes for an exterior corpse, which is the same kind of
    // loose object (GameObjectHelper.cs:836-839 tracks the marker) and was the half of :1040-1052 the port never
    // wired: nothing removed a corpse batch, so both pools drew every kill of the session for ever. The teleport core
    // tears down every built pixel through this function, which is exactly ClearStreamingWorld's
    // CollectLooseObjects(true).
    if (collectLoose) { cx.cityGuards.collectPixel(key); cx.exteriorFoes.collectPixel(key); }
    if (collectLoose && p.privateersHold) { p.privateersHold.state.gone = true; for (const f of p.privateersHold.state.foes) cx.exteriorFoes.removeFoe(f); }   // WOD4: the Hold's foes go with the block
    cx.built.delete(key); p.placeHold?.release();   // FIELD BUGS LAST, after its own batches went - what it shared is kept a view's worth of pixels and then freed if no other place holds it (scenes/placeHolds.js)
  }

  return { groundFrameHeight, groundFrameNative, restandHeight, strideFor, travelLookahead, buildPixel, awaitedBuild, standPixelNpcs, spendRestrides, restrideTerrain, lowPolyTreesFrame, destroyPixel };
}
