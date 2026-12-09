// @ts-check
// The lighting lane's install and the doors of its passes (air, contact, shadows, clusters, exposure): the layer
// above the world set's, because a lane swap re-installs that set.
import { CLOUD_SHADOW_GLSL } from '../cloudShadow.js';
import { createClusterSpace, buildLightClusters, CLUSTER_GRID_W, CLUSTER_GRID_H, CLUSTER_LIST_W, CLUSTER_LIST_ROWS, CLUSTER_X, CLUSTER_Y, CLUSTER_GRID_UNIT, CLUSTER_LIST_UNIT } from '../lightClusters.js';
import { ShadowPass, SHADOW_GLSL } from '../shadowPass.js';
import { batchSphere } from '../bounds.js';
import { AirPass, AIR_ADAPT_UNIT as ADAPT_UNIT, AIR_CONTACT_UNIT as CONTACT_UNIT } from '../airPass.js';
import { VS, TERRAIN_VS } from './lawSetupShaders.js';
import { CHAR_VS, CHAR_SKIN_VS } from './lawSetupSprites.js';
import { BB_VS, ZERO_CONTACT } from './lawSetupBillboards.js';
import { CLASSIC_MAX_LIGHTS } from './lawSetupTables.js';
import { WATER_SURFACE_VS, waterSurfaceFs } from '../waterSurface.js';
import { SKIN_PALETTE_UNIT } from '../skinPalette.js';
import { lightList } from '../lightId.js';
import { RendererWorldSet } from './constructorWorldInstall.js';

/** @typedef {import('../renderer.js').Renderer} Renderer */

export class RendererLane extends RendererWorldSet {

  /**
   * Compiled once per lane key and kept, so mounting with, without and with the lane again compiles once; the classic
   * set is never rebuilt.
   */
  /** @this {Renderer} */
  setLightingLane(lane) {
    lane = lane ?? null;
    if (lane === this._lane) return;
    if (lane) {
      if (!this._laneSet || this._laneSet.key !== lane.key) this._laneSet = this._buildWorldSet(lane);
      this._installWorldSet(this._laneSet);
    } else {
      this._installWorldSet(this._classicSet);
    }
    this._lane = lane;
    // EL2: the shadow pass rides a lane that asks for it; built once, kept
    if (lane?.shadows) {
      this._shadows = this._shadowPass ??= new ShadowPass(this.gl, { build: (vs, fs) => this._buildProgram(vs, fs), vs: { mesh: VS, bb: BB_VS, terrain: TERRAIN_VS, char: CHAR_VS, charSkin: CHAR_SKIN_VS } });   // and a Morrowind body's skin
      this._shadows.cacheOn = this._shadowCacheWanted !== false;   // SC1   // EL7: the rigs cast
      // EL7: the water surface receives the lane's sun shadow - its own program with the receiver block, built once
      if (lane.shadows && !this.waterSurfaceProgramLane) {
        this.waterSurfaceProgramLane = this._buildProgram(WATER_SURFACE_VS, waterSurfaceFs(CLOUD_SHADOW_GLSL, SHADOW_GLSL));
        this._wsLane = this._waterLocs(this.waterSurfaceProgramLane);
        const p = this.waterSurfaceProgramLane, gl = this.gl;
        this._wsLane.shadow = {
          sunShadow: gl.getUniformLocation(p, 'uSunShadow'), sunVP: gl.getUniformLocation(p, 'uSunVP'), sunParams: gl.getUniformLocation(p, 'uSunShadowParams'), sunTexel: gl.getUniformLocation(p, 'uSunTexel'), sunOrigin: gl.getUniformLocation(p, 'uSunOrigin'),
          pointShadow: gl.getUniformLocation(p, 'uPointShadow'), pointParams: gl.getUniformLocation(p, 'uPointShadowParams'), shadowIndex: gl.getUniformLocation(p, 'uShadowIndex'),
          pointShadowLo: gl.getUniformLocation(p, 'uPointShadowLo'),   // declared by the block - on its own unit, or it would sit on the water's unit 0
        };
      }
    } else {
      this._shadows?.discard();
      this._shadows = null;
    }
    this._syncAir();
    if (lane) this._ensureClusters();   // LC1: the grid's textures, once - a lane program's usampler must always have an integer texture under it
    this.maxPointLights = lane ? lane.maxLights : CLASSIC_MAX_LIGHTS;
    const n = this.maxPointLights;
    if (this._flashLightScratch.length < n * 4) {
      this._flashLightScratch = lightList(n);   // LIGHT-ID
      this._flashColorScratch = new Float32Array(n * 3);
      this._flashCarriedScratch = new Uint8Array(n);
      this._pointColorScratch = new Float32Array(n * 3);
      this._pointColorDec = new Float32Array(n * 3);
    }
    // a light list stored under the other cap is re-cut to this one
    if (this._pointLights.length > n * 4) this._pointLights = this._pointLights.subarray ? this._pointLights.subarray(0, n * 4) : this._pointLights.slice(0, n * 4);
    if (this._pointColors && this._pointColors.length > n * 3) this._pointColors = this._pointColors.subarray ? this._pointColors.subarray(0, n * 3) : this._pointColors.slice(0, n * 3);
    // the colours re-cut and their decode's buffer maybe new - the memo is no lane's now. (The four frame
    // blocks were forgotten above: _installWorldSet forgets the units, and _syncAir moves the stamp.)
    this._pointColorGen++;
  }

  /** the installed lane (EL_LANE) or null - what a host hands the far
   *  ring and reads its lantern colour by. */
  // IIL2: a CLASSIC-LOOK lane (render/classicShadowLane.js - Improved Interior Lighting's shadows) is a lane to the
  // renderer and not to the hosts: they keep their classic colours, ambients and fog under it, so this answers null
  get lightingLane() { return this._lane?.classicLook ? null : this._lane; }
  /** the installed lane's key, whatever its look ('enhanced-lighting', 'classic-shadows'), or null. */
  get installedLaneKey() { return this._lane?.key ?? null; }
  /** the lane's exposure, for a foreign pass that lights on the lane (the far ring). */
  get exposure() { return this._exposure; }

  /** EL3: the page's air door (syncLightingLane reads `?air=off`): the
   *  AirPass rides a lane that asks for it AND this. */
  /** @this {Renderer} */
  setAir(on) { this._airWanted = !!on; this._syncAir(); }
  /** the contact shadows' door (`?contact=off`); on by default. the contact block is in every lane
   *  program's frame block, so the door moves the stamp. */
  setContact(on) { this._contactWanted = !!on; this._frameStamp++; }
  /** VOL1: the lanterns' glow marched through their shadows by the air pass (`?volumetrics=off` restores the lane's analytic glow per fragment). LA-COST1: the lane's own glow gain (uELScatter) follows the door - the stamp moves. */
  setVolumetrics(on) { this._volumetricsWanted = !!on; if (this._airPass) this._airPass.volOn = this._volumetricsWanted; this._frameStamp++; }
  /** the haze march's door - `?haze=off` (syncLightingLane reads it). */
  setHaze(on) { this._hazeWanted = !!on; if (this._airPass) this._airPass.hazeOn = this._hazeWanted; }
  /** the in-scatter gain folded with the fog's density (zero with the fog off, so clear air glows nowhere). */
  _scatterGain() { const lane = this._lane; return lane ? lane.scatter * Math.min(lane.scatterDensity(this._fogMode, this._fogDensity, this._fogRange[0], this._fogRange[1]), lane.scatterDensityMax ?? Infinity) : 0; }   // the glow's density capped (EL_SCATTER_DENSITY_MAX) - the haze's extinction (prepare's `haze`) is not
  /**
   * Does the air pass draw this frame's glow: a world frame the pass was prepared for and has not yet resolved
   * (`fresh`: a frame that is not the world's, the water lab's say, and a world draw after the resolve keep the
   * lane's own glow), with the door open, outside a sprite pass, a bake and a panel.
   */
  /** @this {Renderer} */
  _airGlows() { return !!this._air && !!this._air.programs.vol && this._air.fresh && this._volumetricsWanted !== false && this._spriteDepth === 0 && this._studioDepth === 0 && !this._panelSaved; }   // and the glow's shader BUILT - a GL that refused it (`vol: null`) marches nothing, and the lane's own glow zeroed here left the air with none at all
  /** LC1: the clustered loop's door - `?clusters=off` walks every light in every fragment (syncLightingLane reads it). */
  setClusters(on) { this._clustersWanted = !!on; }
  /** the static shadow cache's door - `?shadowcache=off` replays every caster at the cadence, as before (syncLightingLane reads it). */
  setShadowCache(on) { this._shadowCacheWanted = !!on; if (this._shadowPass) this._shadowPass.cacheOn = this._shadowCacheWanted; }
  /** THIS FRAME'S ROOM IS DRAWN WHOLE - every light in it keeps a shadow map (shadowPass.js's lo tier), so no
   *  lamp past the eight nearest lights through the ceiling, and none pops as the eight change. A host whose frame
   *  records every caster there is (a building's interior: nothing view-culled) calls it each frame before beginFrame;
   *  the world frame consumes it, so a host that does not ask never has it. */
  everyLightCasts() { this._everyLightNow = true; }
  /** the host's floating origin moved by `offset` - every remembered placement follows it (ShadowPass.shiftOrigin).
   *  C1 (lens C measured it): and the stamp moves - the air's held view-projection is one of the lane blocks'
   *  uploads (uPrevVP), so a shift between beginFrame and a draw left the billboard, decal, character and terrain
   *  blocks the pre-shift matrix for the rest of the frame, the march reprojecting 819 units off. The one host calls it
   *  before beginFrame today; the stamp makes the order not matter. */
  shadowOriginShift(offset) { this._shadowPass?.shiftOrigin(offset); this._air?.shiftOrigin(offset); this._frameStamp++; }   // and the air's held view-projections - the contact march reprojects the moved world by them
  /** would a caster whose world box is `box` (+ the translation) cast into this frame's shadow maps - a
   *  host asks for what its VIEW cull rejected, and records it (below) rather than drawing it. False with no pass. */
  /** @this {Renderer} */
  shadowReach(box, ox = 0, oy = 0, oz = 0) { return this._casting && this._shadows.reaches(box, ox, oy, oz); }
  /** the same for a flat batch, on the sphere the replays cull it by (batchVisible's). */
  /** @this {Renderer} */
  shadowReachBatch(b) {
    if (!this._casting) return false;
    const c = batchSphere(b, this._reachSphere);   // the lift's one home
    return !c || this._shadows.reachesSphere(c[0], c[1], c[2], c[3]);
  }
  /** the same for a sphere [x, y, z, r] - a Morrowind body out of the view (fpArm.js castThird). */
  /** @this {Renderer} */
  shadowReachSphere(x, y, z, r) { return this._casting && this._shadows.reachesSphere(x, y, z, r); }
  /** record a caster for the maps WITHOUT drawing it - the seams drawMesh, drawTerrain and drawBillboards
   *  record through, with none of their draw. The billboards take the frame's wind as drawBillboards does. */
  /** @this {Renderer} */
  recordShadowMesh(mesh, modelMatrix, texRemap = null) { if (this._casting && mesh?.vao) this._shadows.recordMesh(mesh, modelMatrix, texRemap, 1 - (this._dissolve ?? 1)); }   // AUDIT BAY A12: a fading ship's share
  /** @this {Renderer} */
  recordShadowTerrain(surface, modelMatrix, arrayTex, tilemapTex, tileSize) { if (this._casting && surface?.vao) this._shadows.recordTerrain(surface, modelMatrix, arrayTex, tilemapTex, tileSize); }
  /** @this {Renderer} */
  recordShadowBillboards(batches, camRight, camUp) { if (this._casting && batches?.length) this._shadows.recordBillboards(batches, this._flatWind, camRight, camUp, this._windfall); }
  /** A MORROWIND BODY'S OWN SHADOW - its mesh (GPU-skinned or packed), its world model matrix and a world
   *  sphere [x, y, z, r] about its posed box, for the maps alone: the body is drawn only through the sprite target,
   *  which records nothing (drawCharacter's `_spriteDepth`), so its draw (combat/fpArm.js drawThird) records it here. */
  /** @this {Renderer} */
  recordShadowBody(mesh, modelMatrix, sphere, anchored = false) { if (this._casting && mesh?.vao) this._shadows.recordCharacter(mesh, modelMatrix, sphere, true, anchored); }   // a body's record (A2), and whether it never walks (A3)
  /** the shadow pass's palette on SKIN_PALETTE_UNIT - `tex` a body's, null the identity - with the unit's word
   *  kept (`_skinUnitHolds`), so the lit draws after it bind what they need and a palette let go is never left on the
   *  unit. The pass selects its units raw, so the selector's shadow is forgotten before this one selects. */
  /** @this {Renderer} */
  _holdSkin(tex) {
    const want = tex ?? this._skinIdentityTex();
    if (this._skinUnitHolds === want) return;
    const gl = this.gl;
    this._activeUnit = null;
    this._activeTexture(gl.TEXTURE0 + SKIN_PALETTE_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, want);
    this._skinUnitHolds = want;
    this._activeTexture(gl.TEXTURE0);
  }
  /** LC1: the grid's two integer textures - the GRID (RG16UI: offset, count per cell) and the LIST (R8UI: light
   *  indices) - NEAREST, unfiltered, made once with the lane. Uploaded by texSubImage2D per world frame. */
  _ensureClusters() {
    if (this._clusterTex) return;
    const gl = this.gl;
    const make = (unit, internal, w, h, format, type) => {
      const tex = gl.createTexture();
      this._activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    };
    this._clusterTex = {
      grid: make(CLUSTER_GRID_UNIT, gl.RG16UI, CLUSTER_GRID_W, CLUSTER_GRID_H, gl.RG_INTEGER, gl.UNSIGNED_SHORT),
      list: make(CLUSTER_LIST_UNIT, gl.R8UI, CLUSTER_LIST_W, CLUSTER_LIST_ROWS, gl.RED_INTEGER, gl.UNSIGNED_BYTE),
    };
    this._activeTexture(gl.TEXTURE0);
    this._clusters = createClusterSpace();
  }
  /**
   * The build, at the top of a world frame on the lane: the frame's lights into the grid (lightClusters.js
   * buildLightClusters) and the two textures' used rows up; the shader's rect and z parameters set for the world
   * viewport this frame draws into. Answers whether the shader may walk the grid this frame.
   */
  _buildClusters(proj, view) {
    if (!this._clusters || !this._clustersWanted) return false;
    const count = this._pointLights.length >> 2;
    const ok = buildLightClusters(this._pointLights, count, view, proj, this._clusters);
    if (!ok) return false;
    const gl = this.gl, sp = this._clusters;
    this._activeTexture(gl.TEXTURE0 + CLUSTER_GRID_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, this._clusterTex.grid);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, CLUSTER_GRID_W, CLUSTER_GRID_H, gl.RG_INTEGER, gl.UNSIGNED_SHORT, sp.grid);
    if (sp.rows > 0) {
      this._activeTexture(gl.TEXTURE0 + CLUSTER_LIST_UNIT);
      gl.bindTexture(gl.TEXTURE_2D, this._clusterTex.list);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, CLUSTER_LIST_W, sp.rows, gl.RED_INTEGER, gl.UNSIGNED_BYTE, sp.list.subarray(0, sp.rows * CLUSTER_LIST_W));
    }
    this._activeTexture(gl.TEXTURE0);
    const vp = this._worldViewportPx ?? [0, 0, this.canvas.width, this.canvas.height];
    this._clusterRect[0] = vp[0]; this._clusterRect[1] = vp[1];
    this._clusterRect[2] = CLUSTER_X / Math.max(vp[2], 1); this._clusterRect[3] = CLUSTER_Y / Math.max(vp[3], 1);
    // a point's view depth is -(view row 2 . p + view[14]): the row negated, so the shader's dot() + w is the depth
    this._camFwd[0] = -view[2]; this._camFwd[1] = -view[6]; this._camFwd[2] = -view[10]; this._camFwd[3] = -view[14];
    return true;
  }
  /** LC1: one program's cluster uniforms and the two textures on their units - part of _uploadEl. `on` is the
   *  frame's word (the grid built, and this a world draw): 0 walks every light. */
  _uploadClusters(loc, on) {
    if (!loc?.grid || !this._clusterTex) return;
    const gl = this.gl;
    this._activeTexture(gl.TEXTURE0 + CLUSTER_GRID_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, this._clusterTex.grid);
    this._activeTexture(gl.TEXTURE0 + CLUSTER_LIST_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, this._clusterTex.list);
    this._activeTexture(gl.TEXTURE0);
    gl.uniform1i(loc.grid, CLUSTER_GRID_UNIT);
    gl.uniform1i(loc.list, CLUSTER_LIST_UNIT);
    gl.uniform4fv(loc.rect, this._clusterRect);
    gl.uniform2fv(loc.z, this._clusterZ);
    gl.uniform4fv(loc.fwd, this._camFwd);
    gl.uniform1i(loc.on, on ? 1 : 0);
  }
  /** @this {Renderer} */
  _syncAir() {
    const want = this._airWanted && !!this._lane?.air && !!this._shadows;   // the air pass replays the shadow pass's records
    if (want) {
      // VOL1: the glow's shader is built from the lane's own curve and integral and the shadow block, handed over - the air pass is a leaf and imports neither
      this._air = this._airPass ??= new AirPass(this.gl, { build: (vs, fs) => this._buildProgram(vs, fs), vs: { mesh: VS, bb: BB_VS }, glsl: { shadow: SHADOW_GLSL, tonemap: this._lane.tonemapGlsl, scatter: this._lane.scatterGlsl }, maxLights: this.maxPointLights });
      this._air.volOn = this._volumetricsWanted !== false;
      this._air.hazeOn = this._hazeWanted !== false;   // VC7b
    }
    else { if (this._air) { this._air.release(); this._frameFbo = null; } this._air = null; }
    this._frameStamp++;   // LA-COST1: the eye, the contact block and the glow's gate are the air pass's - a new or a gone one moves every block
  }
  /** EL4: the adaptation image, for a foreign pass that exposes on the lane (the far ring). */
  get adaptTexture() { return this._air?.adaptTexture ?? null; }
  /** EL3: the AirPass or null - a probe's read. */
  get air() { return this._air; }

  /** the lane's exposure - a scene-wide gain before the tonemap.
   *  Shadowed and uploaded with the frame; inert on the classic set. the stamp moves with it. */
  setExposure(v) { this._exposure = v > 0 ? v : 1; this._frameStamp++; }

  /** a host colour as the installed set wants it - the classic set
   *  takes it as given, the lane takes it decoded to linear (into one of
   *  the two scratch triples; every upload copies at the call). */
  _c3(src, scratch = this._decA) {
    return this._lane ? this._lane.decode3(src, scratch) : src;
  }

  /** the lane's own uniforms for one program, when a lane is on -
   *  the exposure, and the in-scatter gain folded with the fog's density
   *  (zero with the fog off, so clear air glows nowhere). */
  /** @this {Renderer} */
  _uploadEl(key) {
    const lane = this._lane;
    if (!lane) return;
    const gl = this.gl, [expLoc, scLoc] = this._el[key];
    gl.uniform1f(expLoc, this._exposure);
    // On a world frame the air pass glows for the lanterns (marched through their shadows, at the resolve), so the
    // lane's own analytic glow is 0 there, and stands where the air pass draws nothing (a panel, a sprite pass, a
    // bake, the door shut): the same gate the contact block and the grid take.
    gl.uniform1f(scLoc, this._airGlows() ? 0 : this._scatterGain());
    if (this._shadows) this._shadows.upload(this._el[key].shadow);   // EL2: the maps and the receiver's uniforms
    this._uploadAdapt(this._el[key].ao);   // EL6: the AO is the resolve's now (AUDIT-EL F2/F12's foreign-rect and unit-0 cases went with it)
    // the contact block - the previous frame's depth, for a WORLD frame's own draws alone (a sprite pass, a bake or a panel is another view: the march would read a stranger's depth)
    if (this._air) this._air.uploadContact(this._el[key].contact, this._contactWanted !== false && this._spriteDepth === 0 && this._studioDepth === 0 && !this._panelSaved);
    else this._uploadNoContact(this._el[key].contact);
    // LC1: the grid, under the contact block's own gate - a world draw of the frame the grid was built for; a sprite pass, a bake or a panel walks every light
    this._uploadClusters(this._el[key].cluster, this._clustersLive && this._spriteDepth === 0 && this._studioDepth === 0 && !this._panelSaved);
  }
  /** EL8: with the air off the contact sampler still needs a texture (AUDIT-EL F1's law) and the params say off. */
  _uploadNoContact(loc) {
    if (!loc?.prevDepth) return;
    const gl = this.gl;
    this._activeTexture(gl.TEXTURE0 + CONTACT_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, this._adaptOne());
    this._activeTexture(gl.TEXTURE0);
    gl.uniform1i(loc.prevDepth, CONTACT_UNIT);
    gl.uniform4fv(loc.contactParams, ZERO_CONTACT);
  }

  /** AUDIT-EL F1: THE EYE'S IMAGE IS ALWAYS BOUND. Every lane shader samples
   *  uAdapt; with the air off (`?air=off`) nothing bound it, the sampler sat
   *  at unit 0 and read the diffuse texture's centre texel as an exposure -
   *  a different exposure per material. A UI picture (the icon bake, the
   *  inventory's body - `_studioDepth`) takes no adaptation either: an item
   *  baked while the eye was open in a dungeon would be a brighter icon
   *  than one baked at noon. Both read a bare 1x1 image holding 1. */
  _uploadAdapt(loc) {
    if (!loc?.adapt) return;
    const gl = this.gl;
    const tex = this._air && this._studioDepth === 0 ? this._air.adaptTexture : this._adaptOne();
    this._activeTexture(gl.TEXTURE0 + ADAPT_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    this._activeTexture(gl.TEXTURE0);
    gl.uniform1i(loc.adapt, ADAPT_UNIT);
  }
  /** AUDIT-EL F12: THE AO SAMPLER IS ALWAYS ON ITS UNIT. With the air off
   *  (or before its images exist) uAO sat at unit 0 - and the TERRAIN
   *  program's unit 0 is uTileArr, a sampler2DArray: two samplers of
   *  different types on one unit, INVALID_OPERATION at every terrain draw,
   *  no ground under `?air=off`. A bare image on unit 12 and a zero rect. */
  _adaptOne() {
    if (this._adaptOneTex) return this._adaptOneTex;
    const gl = this.gl, tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));   // the log encoding's midpoint: a multiplier of 1
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
    return (this._adaptOneTex = tex);
  }

  /** AUDIT-EL F5: THE LANE'S FRAME START. A WORLD frame (the six host sites
   *  pass `{ world: true }`) replays and spends the records for its maps and
   *  images. Any other beginFrame - the enhanced travel map, a video, a menu
   *  raised mid-game, a panel - is a SECOND frame in one presented frame:
   *  it resolves the frame still owed (or the world's image would be lost
   *  under a map that then never reached the canvas), keeps the world's
   *  records for the world's next frame, and draws with the maps already
   *  made. Every non-panel frame draws into a frame image, resolved by its
   *  first screen draw or by resolveFrame(). */
  /** @this {Renderer} */
  _beginLane(proj, view, lightDir, world) {
    // Resolve the frame still owed first, under its own clock and counters; after the reset its perf line read `draws
    // 0` and its GPU clock began twice.
    if (this._retroOwed && !this._panelSaved) this._compositeAir();   // RETRO1: a retro image still owed is presented first, under its own frame's config (a lane image owed with it resolves into it on the way)
    if (this._perfOpen && !this._air?.pending) this._perfClose();   // AUDIT 68 S16-perf-no-resolve-leak: a world frame with no resolve owed (the classic lane, `?air=off`) that drew no screen quad
    if (this._air?.pending && !this._panelSaved) this._compositeAir();
    this._deckOwed = null;   // VC6c: whatever was owed is drawn; this frame's deck is its host's to set
    const retro = world && !this._panelSaved ? this._retroBegin() : null;   // RETRO1: after the owed present, which reads the frame it presents
    if (world && this._perf) { this._perf.begin(); this._perf.mark('shadow'); this.stats.draws = 0; this._perfOpen = true; }   // EL8: the frame's clock starts with its passes; VC6d: and its first span
    if (this._shadows && world) this._renderPasses(proj, view, lightDir);
    // EL4: THE FRAME IMAGE - the world pass draws into it, the clear included; a panel frame keeps the canvas
    this._frameFbo = this._air && !this._panelSaved ? this._air.beginFrameTarget(retro ? retro.width : this.canvas.width, retro ? retro.height : this.canvas.height, retro ? 'retro' : 'canvas') : null;
    // THE RETRO IMAGE. Under the lane its frame is the image's size (above) and its resolve writes into the
    // image; on the classic set the world pass draws into the image itself. Either way the frame's first screen
    // quad presents it (_compositeAir). AUDIT RETRO1 B5: the depth the sky test reads is this frame's, taken now -
    // the lane's frame's, or (null) the image's own
    if (retro && this._air) { this._air.resolveTo = this._retro.resolveTarget(retro.width, retro.height, this._frameFbo); retro.depth = this._air.frame?.depth ?? null; }
    else if (retro) this._frameFbo = this._retro.beginFrameTarget(retro.width, retro.height);
    else if (this._air) this._air.resolveTo = null;
    this._retroOwed = !!retro;
  }
}
