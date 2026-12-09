// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the deep waters' world - the loot's pump, the seafloor and the build, the textures and the tilemap, the recarve, the surface and the clip, the frame's look and columns, the floors, decorations, fish and loot drawn, the locate, the settings, the swim's ground and the surfaces (the world.js split, WORLD-SPLIT section 3).
// makeLivingDeepWaters(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { getWorldClimateSettings } from '../../formats/mapsFile.js';
import { modSetting, modSettingsGeneration } from '../../systems/modSettings.js';
import { surfaceHeightAt, TERRAIN_TILE_DIM } from '../../world/terrain/terrainSurface.js';
import { buildWaterIndices } from '../../render/waterSurface.js';
import { bedFields, sheetDepthsOf } from '../../world/water/waterBed.js';
import { groundIsSnowy } from '../../world/climateSwaps.js';
import { decodedTextureTopDown, preloadTextureRecord } from '../../systems/textureReplacement.js';
import { CONTAINER_IMAGES } from '../../ui/targetIconPanel.js';
import { TERRAIN_SIZE } from '../../world/terrain/terrainSampler.js';
import { gridBed } from '../../world/terrain/terrainGen.js';
import { daylightScale, isNight } from '../../world/worldClock.js';
import { DEEP_WATERS_VENDOR } from '../deepWater/deepWatersHost.js';
import { DECORATION_CUTOFF, surfaceScrollAt } from '../../render/deepWatersRender.js';
import { clippedTerrainIndices } from '../../world/deepWater/deepWaterCap.js';
import { UNDERWATER_MURK } from '../../world/underwater/underwaterLook.js';
import { daylightFactor, distanceFogUniforms, horizonAmbientColor, lookSettings, sceneTint, seafloorAmbientBoost, seafloorPalette, seafloorTexture, seafloorTextureStrength, surfaceLook, underwaterFogColor } from '../../world/deepWater/deepWaterLook.js';
import { SURFACE_RENDER_Y_OFFSET } from '../../world/deepWater/deepWaterSurface.js';
import { fishIconArchive } from '../../systems/deepWater/deepWatersFishItems.js';
import { bedBytesOf } from './pixels.js';

export function makeLivingDeepWaters(cx) {
  const { DW_LOOT_OWNER, _dwFishT, dwLootPictureWarm, dwLootTrackVelocity, dwStandRubble, playerTravelPixel, renderer } = cx;

  /** the frame's loot work - the pending rubble stood, then UnderwaterLootSpawner.Pump (after PassiveFishBehaviour.PumpAll). */
  function pumpDeepWatersLoot(f, dt) {
    dwLootTrackVelocity(dt);
    for (const list of cx._dwRubble.values()) for (const r of list) if (!r.h) dwStandRubble(r);
    cx.dwLoot.pump(f);
  }
  /** TryGetRenderedSeafloorWorldY: the column's pixel's floor mesh at the point, else the column's own seafloor. */
  function dwRenderedSeafloorY(col, x, z) {
    const e = col?.entry;
    if (!e) return col?.seafloorY ?? 0;
    const t = cx.state.pixelTranslation(e.px, e.py, _dwFishT);
    const y = cx.deepWaters.renderedFloorLocalY(e, x - t[0], z - t[2]);
    return y == null ? col.seafloorY : t[1] + y;
  }
  /** DW-C: a pixel's floor and surface on the GPU, with the floor's material (DeepWaterFloorMaterial.GetMaterial) - its texture loads behind. */
  function dwCreate(entry, result) {
    const h = cx.dwRender.create(result);
    if (h.surface) _dwSurfaceBuilt = true;   // AUDIT DW-F: EnsureVisibleSurface's ApplyMaterialSettings - the underside's fog colour configured again
    // EV3: the pixel's culling box reaches down to its seafloor, or a floor looked down on would cull with the ground above it
    const pos = result.floor?.positions;
    if (pos && entry._box) for (let i = 1; i < pos.length; i += 3) if (pos[i] < entry._box[1]) entry._box[1] = pos[i];
    const climate = result.biomeClimateIndex;
    const settings = getWorldClimateSettings(climate);
    const tex = seafloorTexture(climate, settings, groundIsSnowy(settings, entry.season ?? cx.season));
    h.material = { texture: null, strength: seafloorTextureStrength(climate), palette: seafloorPalette(climate) };
    dwTexture(tex.archive, tex.record).then((t) => { if (h.material) h.material.texture = t; });
    return h;
  }
  const _dwTextures = new Map();
  /** DW-C: a TEXTURE.nnn record on the GPU as the mod reads it (GetTexture2D: point, repeat) - null when the archive cannot load. */
  function dwTexture(archive, record) {
    const k = `${archive}_${record}`;
    let t = _dwTextures.get(k);
    if (!t) {
      t = cx.getTexture(archive).then(() => { cx.uploadRecord(archive, record, { opaque: true }); return renderer.textures.get(`${archive}_${record}#opaque`) ?? null; }).catch(() => null);
      _dwTextures.set(k, t);
    }
    return t;
  }
  /** DW-B: the cap's TileMap into the pixel's texture - the ground's cull rebuilt from it (DW-C; FAR-CLIP1: the ground draws
   *  with the clip program while `_dwBytes` stands), and WATER1's index set (DW-F). */
  function dwSetTilemap(entry, bytes) {
    renderer.writeTilemapTexture(entry.tilemapTex, bytes, TERRAIN_TILE_DIM);
    entry._dwBytes = bytes === entry.tilemapBytes ? null : bytes;
    dwRecarve(entry);   // AUDIT WATER-NEXT H1: the bed by the TileMap the cap leaves, before the clip and the water read the ground
    dwClipTerrain(entry);
    dwWaterSurface(entry);
  }
  /** AUDIT WATER-NEXT H1 : A REPAINTED TILE IS GROUND. The cap repaints a water tile that stands above the
   *  sea with the ground beside it (world/deepWater/deepWaterCap.js) - and the bed had been carved by the pixel's own TileMap at
   *  the build, so every such tile was a pit four units deep, of grass or sand, with no water over it (Iliac Puddle No
   *  More is on by default: a river's mouth on a coast). When the cap's TileMap moves the bed, the ground is carved again
   *  from the grid as it stood (`_bed.sheet` and `_bed.normals`); the clip and the water's sheet are re-made after it by
   *  the caller. Once a cap (a coastal pixel's): one depth pass, and a carve and an upload where the bed moved. */
  function dwRecarve(p) {
    if (!cx.waterOn || !p._bed || !p.terrain) return;   // no vertex was under water: a cap only takes water away
    const stride = p._stride ?? 1;
    const halo = stride === 1 ? p._bed.halo : null;   // AUDIT WATER-NEXT F2: the seams' tiles the build read
    const fields = bedFields(bedBytesOf(p), { stride, halo });   // the ground's carve (`_bed.depths`) and the sheet's depths, one chamfer
    const g = 128 / stride + 1, same = (a, b) => a === b || (a && b && a.length === b.length && a.every((d, i) => d === b[i]));
    if (same(fields?.carve ?? null, p._bed.depths) && same(fields ? sheetDepthsOf(fields.depths, g, g) : null, p._bed.sheetDepths)) return;
    const grid = { positions: p._bed.sheet, normals: p._bed.normals };
    const bed = fields ? gridBed(grid, bedBytesOf(p), stride, halo) : null;
    renderer.destroyMesh(p.terrain);
    p.terrain = renderer.createTerrainSurface(bed?.positions ?? grid.positions, bed?.normals ?? grid.normals,
      stride === 1 ? cx.TERRAIN_INDICES : cx.TERRAIN_INDICES_LOD);
    p._bed = { sheet: grid.positions, normals: grid.normals, depths: bed?.depths ?? null, sheetDepths: bed?.sheetDepths ?? null, halo };   // the grid kept: a cap lifted carves it back
  }
  /** WATER-NEXT 2: a pixel's bed as the host keeps it - the grid AS IT STOOD (the water's sheet, and its normals for a
   *  re-carve) and the depths; the carved ground is uploaded and let go. null where no vertex is under water. */
  function hostBed(grid, bed) { return bed ? { sheet: grid.positions, normals: grid.normals, depths: bed.depths, sheetDepths: bed.sheetDepths, halo: bed.halo ?? null } : null; }

  // DW-F: WATER1 - the port's own water, drawn over the tiles whose art is water - reads the TileMap the cap
  // leaves: a texel the mod clips (the carved sea) or repaints from the ground beside it (raised water) takes
  // WATER1's sheet with it, as it takes the ground's water art, and the texture's water is the sheet's again
  // when the patch goes. Left on the original tiles, a coastal pixel wore a second sea a hand over the ground's
  // own height inside the carve - and water on the repainted ground - where a pure-ocean pixel, hidden whole,
  // wore none.
  function dwWaterSurface(p) {
    if (!cx.waterOn || !p.terrain) return;
    if (p.water) { renderer.destroyWaterSurface(p.water); p.water = null; }
    const idx = buildWaterIndices(p._dwBytes ?? p.tilemapBytes, p._stride ?? 1);
    p.water = idx ? renderer.createWaterSheet(idx, waterSheetOf(p._bed, p.terrain)) : null;   // WATER-NEXT 2: the bed the build carved
  }
  /** WATER-NEXT 2: a water sheet's source - the bed's grid and depths, or (no vertex under water) the terrain's own
   *  positions with no bed (renderer.createWaterSheet). */
  function waterSheetOf(bed, terrain) { return bed?.depths ? { positions: bed.sheet, depths: bed.sheetDepths } : { terrain }; }   // AUDIT WATER-NEXT H2: the sheet's own depths
  // DW-C: THE CLIP'S CULL - a quad, and at a far stride a skirt segment, whose every tile the cap clipped leaves the
  // ground's index set: the mod's discard exactly while a tile is a quad (stride 1). FAR-CLIP1: at EV4's far stride a
  // quad is sixteen tiles and a part-clipped one stands - its clipped tiles are the clip program's to discard
  // (render/renderer.js terrainClipFs), which draws the pixel's ground while the cap's TileMap stands on it (the drain below).
  function dwClipTerrain(p) {
    if (p.dwTerrain) { renderer.destroyWaterSurface(p.dwTerrain); p.dwTerrain._dead = true; p.dwTerrain = null; }
    const idx = p._dwBytes ? clippedTerrainIndices(p._dwBytes, p._stride ?? 1) : null;
    if (idx) { p.dwTerrain = renderer.createWaterSurface(p.terrain, idx); p.dwTerrain.bounds = p.terrain.bounds; }
  }
  // DW-C: THE FRAME'S LOOK - the mod's settings (read again only when the
  // store moves), its daylight factor, the sea's height in the scene.
  let _dwLookGen = -1, _dwLook = null;
  // AUDIT DW-F: the underside's _UnderwaterFogColor as its material was last configured - WaterSurfaceResources.
  // ApplyMaterialSettings at a settings change (LoadSettings) and at every surface built (EnsureVisibleSurface); the
  // frame's RefreshDynamicMaterialSettings never writes it, so it keeps the daylight of that moment
  let _dwUnderFogLatch = null, _dwSurfaceBuilt = false;

  function dwFrameLook(minute) {
    const g = modSettingsGeneration();
    if (g !== _dwLookGen) { _dwLookGen = g; _dwLook = lookSettings((k) => modSetting(DEEP_WATERS_VENDOR, k)); _dwUnderFogLatch = null; }
    const daylight = daylightFactor({ night: isNight(minute), daylightScale: daylightScale(minute), weatherScale: cx.wxNow.sun });
    if (!_dwUnderFogLatch || _dwSurfaceBuilt) { _dwUnderFogLatch = underwaterFogColor(daylight); _dwSurfaceBuilt = false; }   // AUDIT DW-F: ApplySharedWaterProperties
    const seaY = cx.deepWaters.oceanLocalY + cx.state.pixelTranslation(cx.state.current.x, cx.state.current.y, cx._dwT)[1];
    const camY = cx.cam.pos[1];
    // DW-C: the surfaces' _DeepWatersUnderwater is the distance fog's presentation (UnderwaterDistanceFog.LateUpdate
    // sets both from TryGetUnderwaterPresentation), not the swimmer's - a camera a quarter metre over the sea has neither face
    const underwater = !!cx._dwFogP?.under;
    // GetPlayerShallowWaterFactor: the water under the player object (TryGetWaterColumn's depth) sets the underside's fades
    const col = cx.walkMode && cx.dwPlayer ? cx.dwPlayer.rawColumnAt(cx.player.pos[0], cx.player.pos[2]) : null;
    const look = surfaceLook(_dwLook, { daylight, columnDepth: col ? col.depth : null, undersideFogColor: _dwUnderFogLatch });
    if (underwater) look.horizonColor = horizonAmbientColor(_dwLook, { daylight, cameraY: camY, oceanY: cx._dwFogP.oceanY });   // LateUpdate's SetHorizonColor, while under
    return { s: _dwLook, daylight, seaY, camY, underwater, look };
  }

  /** DW-C: the frame's look and its distance fog, after beginFrame (which clears the fog - it is a frame's). */
  function beginDeepWatersFrame(minute) {
    const f = cx._dwFrame = dwFrameLook(minute);
    if (f.underwater) renderer.setWaterFog(distanceFogUniforms(f.s, { daylight: f.daylight, cameraY: f.camY, oceanY: cx._dwFogP.oceanY, murk: UNDERWATER_MURK }, _dwFogU));   // the port's murk (world/underwater/underwaterLook.js)
    // DW-F: the column's frame for the flats - on while the top is drawn over the sea, as the floor's (dwColumnFrame)
    const cf = dwColumnFrame(f);
    _dwColumnNow = cf.columnOn && cf.surfaceTexture ? { seaY: cf.seaY, topColor: cf.topColor, topVision: cf.topVision, surfaceScroll: cf.surfaceScroll, surfaceTexture: cf.surfaceTexture, origin: cx.state.pixelTranslation(cx.state.current.x, cx.state.current.y, _dwColumnOrigin) } : null;
    renderer.setWaterColumn(_dwColumnNow);
  }
  let _dwColumnNow = null;
  const _dwColumnOrigin = [0, 0, 0];
  /**
   * DW-F: THE FLATS UNDER THE SEA. The mod's top reads the camera's depth texture, and DFU's Daggerfall/Billboard
   * (alphatest, addshadow - the Geometry queue) writes it, so a foe, a corpse or a dropped pile under the carved sea is
   * covered by the column over it as the floor is. The port's share is the flat's own (COLUMN_GLSL, per fragment), on
   * the flats that STAND in a carved column - one placement on its origin, over a point the sea is carved at - so a
   * bandit on a beach below the sea's line, which no surface covers, takes none.
   */
  function dwFlagColumnFlats(list) {
    const c = _dwColumnNow;
    for (const b of list) {
      let on = false;
      if (c && cx.dwPlayer && b._quads === 1) {   // one flat: its place is the batch's origin (a foe's feet) plus its one centre (a pile's spot)
        const o = b.origin, x = b.bounds[0] + (o ? o[0] : 0), y = b.bounds[1] + (o ? o[1] : 0), z = b.bounds[2] + (o ? o[2] : 0);
        on = y < c.seaY && !!cx.dwPlayer.rawColumnAt(x, z);
      }
      b.dwColumn = on;
    }
  }
  const _dwFloorList = [];
  function drawDeepWatersFloors(visible) {
    const f = cx._dwFrame;
    if (!f) return;
    _dwFloorList.length = 0;
    const boost = seafloorAmbientBoost(f.daylight);
    for (const p of visible) {
      const h = p.deepWaters?.gpu;
      if (!h?.floor) continue;
      h.material.ambientBoost = boost;
      _dwFloorList.push({ h, model: p._pixelMatrix, origin: cx.state.pixelTranslation(p.px, p.py, h.origin ??= [0, 0, 0]), material: h.material });
    }
    if (!_dwFloorList.length) return;
    cx.dwRender.drawFloors(_dwFloorList, dwColumnFrame(f));
  }
  /** The frame's scene tint and the top's share of what it covers - the floors' and the decorations' (COLUMN_GLSL). */
  function dwColumnFrame(f) {
    return {
      sceneTint: sceneTint(f.s.darker, f.daylight, f.camY > f.seaY),
      columnOn: f.s.spawnSurfaces && !f.underwater && !cx.waterOn,   // the top's share: none while its _DeepWatersUnderwater discards it - WATER-NEXT 2: and none under the enhanced water, which measures the column itself (the scene's depth) and would take it twice; the share's 128-tiled texture is moire under clear water
      seaY: f.seaY + SURFACE_RENDER_Y_OFFSET,
      topColor: f.look.topColor, topVision: f.look.topVision,
      surfaceScroll: surfaceScrollAt(cx._dwNowMs / 1000),   // the surface's own offset this frame - the column's colour is the texel the top draws
      surfaceTexture: cx._dwSurfaceTex,
      seconds: cx._dwNowMs / 1000,
    };
  }
  const _dwDecorList = [];
  /** the visible pixels' decoration batches, with the frame's scene tint (the mod's global _DeepWatersSceneTint) and the column's share. */
  function drawDeepWatersDecorations(visible) {
    const f = cx._dwFrame;
    if (!f) return;
    _dwDecorList.length = 0;
    for (const p of visible) {
      const h = cx.dwDecor.batchOf(p);
      if (h?.groups?.length) _dwDecorList.push({ h, model: p._pixelMatrix, origin: cx.state.pixelTranslation(p.px, p.py, h.origin ??= [0, 0, 0]) });
      for (const r of cx._dwRubble.get(p) ?? []) {   // the sunken loot's rubble on this terrain, the same factory's batches
        if (r.h?.groups?.length) _dwDecorList.push({ h: r.h, model: p._pixelMatrix, origin: cx.state.pixelTranslation(p.px, p.py, r.h.origin ??= [0, 0, 0]) });
      }
    }
    if (!_dwDecorList.length) return;
    cx.dwRender.drawDecorations(_dwDecorList, dwColumnFrame(f));
  }
  const _dwIdentity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const _dwFishOrigin = [0, 0, 0];
  /** The loot containers the one ray races as piles: the player's dropped piles, and (DW-E3) the fish. */
  function dwLootTargets() {
    const piles = cx.droppedLoot.lootTargets();
    if (!cx.dwFish?.count) return piles;
    const y = cx.cam.yaw, pch = cx.cam.pitch;
    const right = [Math.cos(y), 0, -Math.sin(y)];
    const back = [-Math.sin(y) * Math.cos(pch), -Math.sin(pch), -Math.cos(y) * Math.cos(pch)];
    const up = [back[1] * right[2] - back[2] * right[1], back[2] * right[0] - back[0] * right[2], back[0] * right[1] - back[1] * right[0]].map((c) => -c);
    return [...piles, ...cx.dwFish.lootTargets(right, up, back)];
  }
  const _dwFishIcons = new Map();
  /** DW-E3: what the loot window reads of a fish - DaggerfallLoot's defaults, and its icon (FishLootIcon) once the texture door has it. */
  function dwFishLootHooks(o) {
    return cx.dwFish.lootHooks(o, {
      containerImage: () => CONTAINER_IMAGES.Chest,
      iconImage: (sp) => {
        const a = fishIconArchive(sp.templateIndex);
        if (_dwFishIcons.has(a)) return _dwFishIcons.get(a);
        // UI art is uploaded TOP-DOWN (the panel's drawImgCrop samples row 0 at the top); the texture door holds color32, bottom-up
        const td = decodedTextureTopDown(a, 0);
        if (!td) { preloadTextureRecord(a, 0); return null; }
        const img = { tex: renderer.uploadTexture('img', `dwfish:${a}`, { width: td.width, height: td.height, colors: td.rgba }), w: td.width, h: td.height };
        _dwFishIcons.set(a, img);
        return img;
      },
    });
  }
  /** DW-E3: the visible fish, streamed - their centres are the world's, the model the identity; the surface's uv origin any pixel's (a repeat is a whole number of them). */
  function drawDeepWatersFish() {
    const f = cx._dwFrame;
    if (!f) return;
    const groups = cx.dwFish.drawGroups((s) => cx.dwFishPictures.texture(s));
    if (!groups.length) return;
    const h = cx.dwRender.streamDecorations(groups);
    cx.dwRender.drawDecorations([{ h, model: _dwIdentity, origin: cx.state.pixelTranslation(cx.state.current.x, cx.state.current.y, _dwFishOrigin) }], dwColumnFrame(f));
  }
  /**
   * The sunken piles, streamed as the fish are: each a DaggerfallBillboard in the decorations' underwater material
   * (BrightenUnderwaterBillboards: the texel x 1.12, the tint, the column's share, the distance fog; the billboard
   * shader's own 0.5 cut-out, which ConfigureUnderwaterDecorationMaterial copies), turned as a DaggerfallBillboard
   * turns (facing 1), its base on the pile's point (CreateLootContainer's adjustPosition), its size the billboard's
   * own (the record's scaled size, or a replacement's with its XML scale). A pile the window emptied is deactivated
   * and not drawn.
   */
  function drawDeepWatersLoot() {
    const f = cx._dwFrame;
    if (!f) return;
    const groups = new Map();
    for (const pile of cx.droppedLoot.undrawnPiles()) {
      if (pile.owner !== DW_LOOT_OWNER) continue;
      const rec = { archive: pile.archive, record: pile.record };
      const kind = cx.dwDecor.textures.kindOf(rec);
      const tex = cx.dwDecor.textures.texture(rec, kind);
      const size = kind === 'archive' ? cx.dwDecor.textures.scaledSize(rec) : cx.dwDecor.textures.replacement(rec)?.size;
      if (!tex || !size) { dwLootPictureWarm(rec.record); continue; }
      const k = `${rec.archive}_${rec.record}:${kind}`;
      let g = groups.get(k);
      if (!g) { g = { texture: tex, fps: 0, born: 0, facing: 1, cutoff: DECORATION_CUTOFF, billboards: [] }; groups.set(k, g); }
      g.billboards.push({ centre: [pile.pos[0], pile.pos[1] + size.h / 2, pile.pos[2]], width: size.w, height: size.h, start: 0 });
    }
    if (!groups.size) return;
    const h = cx.dwRender.streamDecorations([...groups.values()]);
    cx.dwRender.drawDecorations([{ h, model: _dwIdentity, origin: cx.state.pixelTranslation(cx.state.current.x, cx.state.current.y, _dwFishOrigin) }], dwColumnFrame(f));
  }

  // DW-D: the swimmer. `dwLocate` is heightAt's own arithmetic answering the pixel and its local point.
  const _dwLocT = [0, 0, 0];
  function dwLocate(x, z) {
    const c = cx.state.compensation;
    const px = cx.state.mapOrigin.x + Math.floor((x - c[0]) / TERRAIN_SIZE);
    const py = cx.state.mapOrigin.y - Math.floor((z - c[2]) / TERRAIN_SIZE);
    const p = cx.built.get(`${px},${py}`);
    if (!p) return null;
    const t = cx.state.pixelTranslation(p.px, p.py, _dwLocT);
    const lx = x - t[0], lz = z - t[2];
    if (lx < 0 || lz < 0 || lx >= TERRAIN_SIZE || lz >= TERRAIN_SIZE) return null;
    return { entry: p, lx, lz, baseY: t[1] };
  }
  let _dwSettingsGen = -1, _dwSettings = null;
  const dwSettings = () => {
    const g = modSettingsGeneration();
    if (g !== _dwSettingsGen) {
      _dwSettingsGen = g;
      const get = (k) => modSetting(DEEP_WATERS_VENDOR, k);
      _dwSettings = { ...lookSettings(get), swimSpeedMultiplier: Number(get('General.SwimSpeedMultiplier')), enableSwimStroke: get('General.EnableSwimStroke') === true, argonianInfiniteBreath: get('General.ArgonianInfiniteBreath') === true };
    }
    return _dwSettings;
  };

  /** DW-D: SuppressVanillaWaterEncounters' test (DeepWaters.Update - in or above the deep, 0.25 of margin): the one
   *  home of "the deep has its own, the land's rolls stand down". CAMP-SEA : the frame's flag write and the
   *  chunk-load camp roll both ask it - the roll ran BEFORE the frame set the flag, and the lone roll cleared it at its
   *  tail, so a pixel crossed at sea always read "no suppression" and stood land camps on the seabed. */
  /** (the pre-merge audit, P4): a spot over the deep's water - the bathymetry's column deeper than the margin the
   *  suppression reads (0.25) - where a land camp does not stand: the chunk roll asked only the PLAYER's feet, and the
   *  anchor's ground answered the carved seabed. */
  const _overDeepWater = (x, z) => { const c = cx.dwPlayer?.rawColumnAt?.(x, z); return !!c && c.depth >= 0.25; };
  // (FIELD BUGS a player: "Bounty packs can spawn inside rocks"): a spot on the terrain's floor
  // that stands INSIDE a World of Daggerfall rock or mountain (the collider's own point-in-solid, half a metre up off the
  // ground) - where a pack, a camp or a band was pitched, the ring law and the terrain both blind to it
  const _inRock = (x, y, z) => !!cx.collider?.insideSolid?.([x, y + 0.5, z]);
  const _deepSuppressesSpawns = () => !!cx.dwPlayer?.inOrAboveDeepWater(cx.walkMode && cx.playerSpawned ? cx.player.pos : cx.cam.pos, cx.cam.pos[1], 0.25);

  /** DW-D: TryGetSwimmableSeafloorWorldY at a world point, or null. */
  const dwSwimmableSeafloorY = (x, z) => { const at = dwLocate(x, z); return at && cx.deepWaters ? cx.deepWaters.swimmableSeafloorY(at.entry, at.lx, at.lz, at.baseY) : null; };
  /** DW-D: ClampAboveVanillaTerrain's ground - the drawn terrain (Terrain.SampleHeight) of a pixel with a distance field, else null. */
  const dwVanillaGroundY = (x, z) => {
    const at = dwLocate(x, z);
    if (!at || !cx.deepWaters?.tileOf(at.entry)?.hasDistanceField) return null;
    return surfaceHeightAt(at.entry.samples, at.lx, at.lz, at.entry._stride ?? 1) + at.baseY;
  };

  const _dwFogU = new Float32Array(20);

  const _dwSurfaceList = [];

  /** The ground archive whose water texel colours the open sea - the camera's climate's, else any built pixel's. AUDIT
   *  L1: one home - Iliac Puddle No More's sea and the far ring's sea beside it take the same body. */
  function seaGroundArchive() {
    const here = playerTravelPixel();
    let arch = here ? cx.built.get(`${here.x},${here.y}`)?.groundArchive : null;   // the sea's water is the camera's climate's
    if (arch == null) for (const p of cx.built.values()) if (p.groundArchive != null) { arch = p.groundArchive; break; }
    return arch;
  }
  function drawDeepWatersSurfaces(nowMs, cells = null) {
    const f = cx._dwFrame;
    if (!f || !f.s.spawnSurfaces) return;
    _dwSurfaceList.length = 0;
    for (const p of cells ?? cx.built.values()) {   // RW1 x WAGONS2 (FINAL AUDIT): `cells` the view out's own, culled by its own planes (the street frame's _visible is the street's)
      const h = p.deepWaters?.gpu;
      if ((cells || p._visible) && h?.surface) _dwSurfaceList.push({ h, model: p._pixelMatrix });
    }
    if (!_dwSurfaceList.length) return;
    // WATER-NEXT 2: from above, the sea is the water's own - the swell, the depth to the floor the mod carved, the
    // look through it - drawn by the water program over the mod's own sheets; from under it, the mod's underside
    if (cx.waterOn && !f.underwater && cx._waterU) {
      renderer.drawSeaSurfaces(_dwSurfaceList, cx.deepWaters.oceanLocalY + SURFACE_RENDER_Y_OFFSET, cx._waterU, f.look.topColor, renderer.tileArrays.get(seaGroundArchive()));   // its rgb read in place
      return;
    }
    cx.dwRender.drawSurfaces(_dwSurfaceList, { ...f.look, underwater: f.underwater, liftY: cx.deepWaters.oceanLocalY + SURFACE_RENDER_Y_OFFSET, surfaceScroll: surfaceScrollAt(nowMs / 1000), surfaceTexture: cx._dwSurfaceTex });
    renderer.markForeignPass();   // EV6: the surfaces' programs ran behind the shadows' back
  }

  return { pumpDeepWatersLoot, dwRenderedSeafloorY, dwCreate, dwTexture, dwSetTilemap, hostBed, waterSheetOf, dwClipTerrain, beginDeepWatersFrame, dwFlagColumnFlats, drawDeepWatersFloors, dwColumnFrame, drawDeepWatersDecorations, dwLootTargets, dwFishLootHooks, drawDeepWatersFish, drawDeepWatersLoot, dwLocate, dwSettings, _overDeepWater, _inRock, _deepSuppressesSpawns, dwSwimmableSeafloorY, dwVanillaGroundY, seaGroundArchive, drawDeepWatersSurfaces };
}
