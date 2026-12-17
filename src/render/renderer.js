// @ts-check
// WebGL2 renderer for world geometry. Presentation layer - ours, not DFU's
// Semantics it must honor from the data side:
//   - UVs can be negative or > 1 (DFU relies on REPEAT wrapping).
//   - Textures arrive from TextureFile.getColor32 already bottom-up, which is
//     GL's native texel order; upload as-is with flipY off.
//   - Indexed color means hard pixels: NEAREST filtering.
//   - Alpha 0 texels are palette-index cutouts; the shader discards them.

import { CLOUD_SHADOW_GLSL } from './cloudShadow.js';   // EE5 / VC4: the cloud shadow's reader - VC6c's one home, shared with the air pass's shafts
import { BAYER_GLSL, DISSOLVE_GLSL } from './orderedDither.js';   // the mesh shader's dissolve over the port's one bayer4
import { lptDebugTexture, LPT_BRIGHT_GAIN } from './lptDebug.js';   // TEMPORARY: the black-tree diagnostic
import { LPT_FS_HEAD, LPT_FS_KEEP, LPT_FS_TEXEL } from './lowPolyTreesGlsl.js';   // a low-poly tree's fragment half, both lanes' billboard shaders
import { FOG_GLSL } from './fogGlsl.js';
import { WINDFALL_SWAY_GLSL, windfallLawOn, swayShare } from './windfallSway.js';   // Windfall's vertex wind - the flora's lean while the mod is on
import { COLUMN_GLSL } from './columnGlsl.js';   // the water column's share - a foe under Iliac Puddle No More's sea is in the depth texture its top reads   // fogFactorAt's one home, for all seven world programs
// Above the first shader text on purpose: every template below is built at module scope and the block it interpolates
// must already be in hand. The imports hoist, so it is guaranteed; the lines stand where they read as the rule.
import { buildProgram, startPrograms } from './glProgram.js';   // the one compile and link; a set's programs started together
import { realWindowsGlsl, RW_MAIN_DERIVS, RW_MAIN_CUTOUT, RW_MAIN_GLASS, RW_MAIN_ROOM, GLASS_NONE, GLASS_EXTERIOR, GLASS_INTERIOR, winModeFor, roomLightFor, sphereNdcRect, cropProjection, viewTargetSize, viewSkyFrom, viewRays, VIEW_BG_VS, VIEW_BG_FS, VIEW_PANES_MAX, VIEW_PANE_UNIT, VIEW_PANE_VS, VIEW_PANE_FS } from './realWindows.js';   // RW1: the real windows - the rooms, the glass, the view out
import { MESH_ALPHA_GLSL, samplerParams, samplerKey } from './meshAlpha.js';   // a translucent mesh draw, and a texture's own wrap and filter
import { frameTarget, setFrameTarget } from './renderTarget.js';   // RW1: the view out's pass hands the frame target back as it found it (EL4's restore)
import { CLIP_SENTINEL } from '../world/terrain/terrainSurface.js';   // FAR-CLIP1: the byte the terrain's clip variant discards - the TileMap format's module, already in this file's closure (waterCorners.js)

import { createClusterSpace, buildLightClusters, CLUSTER_GRID_W, CLUSTER_GRID_H, CLUSTER_LIST_W, CLUSTER_LIST_ROWS, CLUSTER_X, CLUSTER_Y, CLUSTER_NEAR, CLUSTER_Z_SCALE, CLUSTER_GRID_UNIT, CLUSTER_LIST_UNIT } from './lightClusters.js';   // LC1: the lantern loop's grid
import { ShadowPass, SHADOW_GLSL, SHADOW_VIEW_SCALE } from './shadowPass.js';   // EL7: the receiver block, for the water surface's lane program
import { boundsOf, spherePlanes, batchVisible, batchSphere, ZERO_ORIGIN, placementGrid, quadHalfDiagonal } from './bounds.js';   // and a batch's placement grid; the review: and the half-diagonal's one home
import { billboardKey, sortByKey } from './billboardKey.js';   // the batch's texture key - one home with the two replays; and the cutout pass's sort by it
import { cullDisabled } from './frustum.js';   // the billboard pass culls for every host, so no host can forget to
import { getPref } from '../systems/uiPrefs.js';   // the ground-sharpness dial, read where the tile array is built
import { multiply as mat4Multiply } from '../world/mat4.js';   // proj * view, for this call's planes
import { PerfMeter, perfOn, perfZones, perfCpu, setMeter } from './perfMeter.js';   // EL8: `?perf`   // EL5: the bounds every bundle carries for the replays' culling   // EL2: the lane's shadow maps - a leaf that compiles nothing until a lane asks
import { AirPass, AIR_ADAPT_UNIT as ADAPT_UNIT, AIR_CONTACT_UNIT as CONTACT_UNIT } from './airPass.js';   // EL3: the ambient occlusion, the bloom and the shafts - the same kind of leaf; EL4: the eye's unit; EL6: all of it off the frame's own depth, at the resolve
import { RetroPass } from './retroPass.js';   // DFU's retro mode - the world's small image, its effect and its present (a leaf, the air pass's kind)
import { decalIndices, DECAL_FLOATS_PER_VERTEX } from '../combat/blood/bloodDecals.js';   // BLOOD1a: the index winding and the vertex stride are the decal module's, so the writer and the buffer cannot disagree about the format
import { BLOOD_ABSORB_ENCODED, INK_DEPTH } from '../combat/blood/bloodArt.js';
import { glslFloat } from './airPass.js';   // AUDIT BLOOD3 F9: a dial at a whole number is an INT literal in GLSL, and vec3 * int does not compile   // BLOOD3: the film's absorption - the classic mark takes the depth, the lane takes the sheen too
import { SHADE_DARK } from '../systems/concealDraw.js';   // / the shade's pull toward black, interpolated into BB_FS below - the shader restated 0.12 as a second literal. The LEAF, not systems/combatVisuals.js, which re-exports it: that module's graph would take this file's closure from 13 modules to 69
import { FLAT_DISSOLVE_GLSL } from '../systems/dissolve.js';   // DISSOLVE: a sprite burnt away, or gathered through a portal (a leaf)
import { FLAT_CRACK_GLSL } from '../systems/veinCrack.js';   // a worked vein's cracks (a leaf)
import { HIT_FLASH_GLSL, ELITE_GLOW_GLSL, GLINT_GLSL, TELL_GLINT_PAD } from '../systems/hitFlash.js';   // the struck-red term, shared with the lane's billboard shader and the sprite quad (a LEAF, no imports)
import { TextureFile } from '../formats/textureFile.js';
import { VS, FS, WATER_VS, WATER_FS, TERRAIN_VS, TERRAIN_FS, terrainClipFs } from './renderer/lawSetupShaders.js';
import { CHAR_VS, CHAR_SKIN_VS, SPRITE_CLEAR, packSpriteTiles, skinNormalMatrix, skinFaceFs, PARTICLE_VS, PARTICLE_FS, nifBlendMode, WORLD_IDENTITY, CHAR_FS } from './renderer/lawSetupSprites.js';
import { BB_VS, bbVertexShader, BB_FS, ZERO_CONTACT, BB_CORNERS, bbCornerX, BB_ARENA_QUADS, BB_ARENA_MAX_QUADS, BB_ARENA_HOMES_MAX, BB_QUAD_VERT_BYTES, BB_QUAD_INDEX_BYTES, arenaTake, arenaGive, DECAL_VS, DECAL_FS } from './renderer/lawSetupBillboards.js';
import { NO_SCREEN_OFFSET, groundSamplerFor, groundSharpnessTier, gpuNameOf, CLASSIC_MAX_LIGHTS, DECAL_STRIDE, ZERO_FLAT_WIND, EMISSION_WHITE, isSpectralArchive, billboardBlended, holdBlendedBillboards, STUDIO_AMBIENT, STUDIO_KEY, studioLight, CHAR_SPRITE_RT_SIZE, color32Bytes, FLAT_LIGHT_FLOOR, SKY_CLEAR, VIEW_OUT_CLEAR, CLOUD_SHADOW_UNIT, BED_MASK, BB_SURFACE_UNIT, NO_COLUMN_LOCS, NO_LPT_LOCS, LPT_SUN_FULL, textureParams, screenQuadBlends, FOG_MODE_NAMES, PANEL_CLEAR_RGBA } from './renderer/lawSetupTables.js';
export { terrainClipFs } from './renderer/lawSetupShaders.js';
export { packSpriteTiles, skinNormalMatrix, skinFaceFs, NIF_BLEND_MODES, nifBlendMode } from './renderer/lawSetupSprites.js';
export { bbVertexShader, bbCornerX, BB_ARENA_QUADS, BB_ARENA_MAX_QUADS, BB_ARENA_HOMES_MAX, arenaTake, arenaGive } from './renderer/lawSetupBillboards.js';
export { anisotropyFor, groundSamplerFor, groundSharpnessTier, gpuNameOf, WORLD_FRAME, CHAR_PIXEL, billboardBlended, holdBlendedBillboards, STUDIO_AMBIENT, STUDIO_KEY, studioLight, CHAR_SPRITE_RT_SIZE, MW_ARM_PIXEL, asBytes, color32Bytes, FLAT_LIGHT_FLOOR, SKY_CLEAR, INTERIOR_CLEAR, VIEW_OUT_CLEAR, CLOUD_SHADOW_UNIT, BB_SURFACE_UNIT, LPT_SUN_FULL, textureParams, screenQuadBlends, PANEL_CLEAR_RGBA } from './renderer/lawSetupTables.js';

// c2/S6: the automap's water tint is UnderwaterFog's, not the shader's -
// see AUTOMAP_WATER_COLOR below for the seam DFU reads it across.
import { WATER_MAP_COLOR } from './underwaterFog.js';
import { WATER_SURFACE_VS, waterSurfaceFs } from './waterSurface.js';   // the enhanced water pass over the terrain grid
import { WATER_LAYER_UNITS, WATER_SCENE_UNIT, WATER_SCENE_DEPTH_UNIT, NO_BED_DEPTH, WATER_RIPPLE_UNIT, WATER_TRAIL_UNIT } from './waterSurface.js';   // FIELD BUGS (the sea) #4: WATER1's offset is the sea's surface film's; OCEAN-V2: the trail's unit
import { TRAIL_CELLS, TRAIL_SPAN } from '../world/water/waterTrail.js';   // the trail field's shape (its bytes ride the ripple field's object)
import { OCEAN_WAKE_BEAM } from './oceanV2.js';
import { WATER_BED_GLSL, waterBedMix } from './waterBedGlsl.js';   // WATER-NEXT 2: the ground under the water is a bed
import { packWaterMask, WATER_DRAW_MASK_TABLE } from '../world/water/waterCorners.js';   // the corner table's one home; the PASS takes the draw's table, not the feet's
import { pageParam } from '../systems/pageQuery.js';   // the page's query, parsed once a search
import { SKIN_PAL_ROW, SKIN_PALETTE_UNIT } from './skinPalette.js';   // MWNPC1: the GPU skin's palette shape
import { lightIdsOf, lightList, packLight } from './lightId.js';   // LIGHT-ID: each light's identity, lifted off its list for the shadow pass (and the flash packed through the seam)
import { ecotoneGlsl, ECO_UNITS } from './ecotoneGlsl.js';   // ECOTONE1: the ground's share of its neighbours - the chunk, and the units their tile sets bind on
import { SNOW_VS, snowTerrainFs, SNOW_UNITS, SNOW_LAYER, snowSurfaceRise } from './snowfallGlsl.js';   // SNOWFALL1: the mod's snow surface, lit as the ground is
import { GLOW_SPRITE_VS, GLOW_SPRITE_FS, GLOW_FIELD_VS, GLOW_FIELD_FS, GLOW_FIELDS_MAX, GLOW_REACH_MAX, glowFieldReach, GLOW_MESH_FS, GLOW_CLOCK_PERIOD, GLOW_CHARGE_PULL, GLOW_DRAWS_MAX, GLOW_DEPTH_FLOOR, glowUnit, glowMeshVs, glowRingDraws } from './weaponGlowGlsl.js';   // a weapon's element, drawn
const SNOW_UNIT_LIST = Object.entries(SNOW_UNITS);   // AUDIT ENVIRONS P1: the five pictures' units, listed once

/** The automap render panel, DFU's own rect on the 320x200 native
 *  screen (DaggerfallAutomapWindow's dummyPanelRenderAutomap /
 *  ExteriorAutomap's panelRenderAutomap: 1, 1, 318, 169). */
export const AUTOMAP_PANEL_NATIVE_RECT = Object.freeze({ x: 1, y: 1, w: 318, h: 169 });

/**
 * The six automap presentations are DFU's two SubShader passes crossed with RENDER_IN_GRAYSCALE. `Cutout` is
 * deliberately not a mode: DFU's cutout arm is `clip(-1.0)` ("draw the above-slice group not at all"), so the port
 * answers it by not issuing that group.
 */
export const AUTOMAP_MODE = Object.freeze({
  OFF: 0,
  BELOW_COLOUR: 1,
  BELOW_GRAY: 2,
  ABOVE_TRANSPARENT_COLOUR: 3,
  ABOVE_TRANSPARENT_GRAY: 4,
  ABOVE_WIREFRAME_COLOUR: 5,
  ABOVE_WIREFRAME_GRAY: 6,
});

import { RendererScreenPrograms as RendererBase } from './renderer/charactersQuadsScreenPrograms.js';
import { AUTOMAP_NO_WATER } from './renderer/constructorWorld.js';
export { AUTOMAP_NO_WATER, AUTOMAP_WATER_COLOR } from './renderer/constructorWorld.js';
export { glowSeconds } from './renderer/charactersQuadsDraw.js';

/**
 * c2/S6: TRIANGLE INDICES -> LINE INDICES, the pure half of the
 * wireframe substitution (see the drawMeshWire header for what it
 * stands in for and what the loss is).
 *
 * THREE EDGES PER TRIANGLE, and a shared edge therefore appears TWICE -
 * which is not waste, it is the fidelity: DFU's geometry shader computes
 * per-triangle barycentrics, so it too draws every triangle's own three
 * edges independently and shows the quad diagonals. De-duplicating
 * edges would make the port's wireframe *cleaner than the original*.
 *
 * The ranges come out per sub-mesh, in the sub-mesh order, so the line
 * draw can bind exactly the textures the triangle draw does (and so the
 * albedo alpha cutout that gates every fragment of this shader gates
 * the lines identically).
 */
export function buildWireIndices(triIndices, subMeshes) {
  let total = 0;
  for (const sm of subMeshes) total += sm.primitiveCount * 6;
  const indices = new Uint32Array(total);
  const ranges = [];
  let w = 0;
  for (const sm of subMeshes) {
    const start = w;
    for (let t = 0; t < sm.primitiveCount; t++) {
      const b = sm.startIndex + t * 3;
      const i0 = triIndices[b], i1 = triIndices[b + 1], i2 = triIndices[b + 2];
      indices[w++] = i0; indices[w++] = i1;
      indices[w++] = i1; indices[w++] = i2;
      indices[w++] = i2; indices[w++] = i0;
    }
    ranges.push({ start, count: w - start });
  }
  return { indices, ranges };
}


export class Renderer extends RendererBase {

  constructor(canvas) {
    super();
    this._construct(canvas);   // after every field, as the body ran before the class was layered
  }

  /** EL2: whether this draw is recorded for the shadow maps - a lane with
   *  shadows, outside a panel frame (a panel's draws are the automap's or
   *  a preview's, from its own camera, and cast nothing). */
  get _casting() { return !!this._shadows && !this._panelSaved; }   // !! - a bare prototype (the crash-report tests) has no pass at all

  /** TACT4: the foes' ground pass, loaded once - off the boot graph (AUDIT TACT, BOOT2's reach). PERF-COMPILE1: the
   *  warm asks it too, so the first wind-up of a fight does not compile it. */
  _loadFoeTelegraph() {
    this._foeTelegraphLoad ??= import('./foeTelegraph.js').then((m) => { this._foeTelegraph ??= new m.FoeTelegraphPass(this.gl); }).catch((e) => console.warn('[tact] the ground pass failed to load:', e?.message ?? e));
    return this._foeTelegraphLoad;
  }

  /** Upload a getColor32 result as a REPEAT/NEAREST texture, keyed and cached.
   *
   *  REPEAT/NEAREST is the law for GAME art and stays the default: classic
   *  textures tile, and NEAREST is what keeps a 320x200 IMG pixel-exact at
   *  the integer scales nativePanel picks. U21c adds an opt-in for art
   *  authored outside that world - our logo is a high-resolution banner
   *  drawn at a NON-integer scale, where NEAREST aliases the serifs and
   *  REPEAT lets a LINEAR tap at the border sample the opposite edge.
   *  { smooth: true } gives it LINEAR/CLAMP_TO_EDGE instead.
   *
   *  INCIDENT reworded AUDIT 62 F27: the '#opaque' variant in
   *  the key below is OUR device, not a DFU law. DFU's material cache is
   *  keyed by (archive, record, frame) plus a key GROUP and nothing else
   *  (MaterialReader.cs:961, hit at :387-392) - alphaIndex is not in the
   *  key, and it is the FIRST requester that fixes both the alpha
   *  treatment and the shader every later asker receives (:409, :429-432).
   *  A mesh (alphaIndex -1, :352) and a non-atlas flat (alphaIndex 0,
   *  DaggerfallBillboard.cs:289-296) therefore share ONE entry there; it
   *  never shows, because GetColor32 keeps RGB and only zeroes the alpha
   *  (BaseImageFile.cs:257-260) while DaggerfallDefault.shader:24 is
   *  Opaque with no clip, and the ordinary flat rides the separate atlas
   *  key group (:553). OUR two shaders DO read that alpha differently -
   *  the billboard shader discards on it - so one GL texture cannot carry
   *  both treatments and the -1 (mesh) and 0 (flat) uploads must key
   *  apart. The '#ui' variant is the same argument for the mip chain. */
  uploadTexture(archive, record, color32, opts = {}) {
    // (see textureParams below - the decision is pure and pinned there)
    // AUDIT 19 F10: the SAMPLING MODE is part of the key. The cache is
    // keyed by archive/record and returns early on a hit, so asking for
    // { smooth: true } under a key already uploaded NEAREST/REPEAT used to
    // hand back the wrong sampling silently. Only the logo asks for smooth
    // today and its key is unique, so nothing was broken - but a cache
    // that quietly ignores an argument is a trap, not a cache.
    const key = `${archive}_${record}${opts.smooth ? '#smooth' : ''}${opts.opaque ? '#opaque' : ''}${opts.mips === false ? (opts.variant ?? '#ui') : ''}${opts.alpha ? '#alpha' : ''}${opts.clamp && !opts.smooth ? '#clamp' : ''}${opts.sampler && !opts.smooth ? samplerKey(opts.sampler) : ''}`;   // POI-2: a sampler asked for keys apart too (render/meshAlpha.js samplerKey)   // INCIDENT: DFU caches materials per alphaIndex; REVIEW: the un-mipped UI variant of a world archive (item icons) keys apart too; AUDIT 61: `variant: ''` keeps the plain batch key for world art uploaded without a chain (a mod atlas built mipChain:false - SIB1)
    this._uploadSink?.(false, key);   // FIELD BUGS a hit is asked for too - the place asking holds it
    if (opts.cutout) this._markCutout(this.textures.get(key));   // RW1: a cutout ask cuts the picture the key already holds, too
    if (this.textures.has(key)) {
      // WD3 (AUDIT WD3 T3): a stand-in's clear placeholder (no picture at the time - a fetch that failed, a gate shut) is
      // never the key's for good: a real picture asked under it later takes its place
      if (!this._placeholders?.has(key) || opts.placeholder) return this.textures.get(key);
      this._placeholders.delete(key);
      const old = this.textures.get(key);
      this.textures.delete(key);
      if (old) this.gl.deleteTexture(old);
    }
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(
      gl.TEXTURE_2D, 0, gl.RGBA, color32.width, color32.height, 0,
      // Respect the view, not its backing buffer: reaching through `.buffer` discards byteOffset and length, so a
      // subarray (the video player hands a live view onto the reader's frame buffer) would upload the whole buffer
      // from zero.
      gl.RGBA, gl.UNSIGNED_BYTE, color32Bytes(color32, `uploadTexture(${archive}, ${record})`)   // WW3: the shape's own error, not a TypeError three frames down
    );
    const { wrap, filter } = textureParams(gl, opts);
    // a texture's own sampler (render/meshAlpha.js) - a wrap per axis and its filter, its mips world art's as ever
    const own = opts.sampler && !opts.smooth ? samplerParams(gl, opts.sampler, !opts.smooth && (opts.mips ?? (typeof archive === 'number'))) : null;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, own ? own.wrapS : wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, own ? own.wrapT : wrap);
    // Every classic texture DFU builds carries a mip chain and samples it point (nearest texel, nearest mip). Without
    // the chain a one-texel line keeps full contrast at every distance and shimmers; with it the line dissolves into
    // the wall a few metres out, as in DFU. The chain is world art's (numeric TEXTURE.nnn archives); UI art, automaps
    // and video keep a single nearest level, and the smooth (UI) upload keeps LINEAR.
    const mips = !opts.smooth && (opts.mips ?? (typeof archive === 'number'));
    if (mips) gl.generateMipmap?.(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, own ? own.min : mips ? (gl.NEAREST_MIPMAP_NEAREST ?? filter) : filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, own ? own.mag : filter);
    if (opts.replacement) { if (tex) this._replacements.add(tex); }   // AUDIT RETRO1 A4: TryImportTexture's - DFU's retro arm never reaches it (J7: a lost context's null is no key)
    else if (mips && !this._retroMips) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 0);   // RETRO1: loaded under retro mode without mip maps (_applyRetroMips)
    this.textures.set(key, tex);
    if (opts.placeholder) (this._placeholders ??= new Set()).add(key);
    if (opts.alpha && tex) (this._alphaArt ??= new WeakSet()).add(tex);   // OVH2: the texture's own treatment, read at every screen draw of it (AUDIT RETRO1 J7: a lost context's null is no key)
    if (opts.cutout) this._markCutout(tex);   // RW1: { cutout: true } - the texture's own treatment in every solid pass (a texel under half alpha is a hole)
    const base = `${archive}_${record}`;
    let keys = this._texKeysByBase.get(base);
    if (!keys) this._texKeysByBase.set(base, keys = new Set());
    keys.add(key);
    (this._texBaseOf ??= new Map()).set(key, base);   // FIELD BUGS PLACE-LRU (a bare prototype's too, as _placeholders)
    (this._texDims ??= new Map()).set(key, [color32.width, color32.height]);   // TEMPORARY whatIsThis probe: the size a read-back needs
    this._texGen++;   // cached sub-mesh lookups refresh
    return tex;
  }

  /** RW1: A CUTOUT PICTURE - `uploadTexture(archive, record, color32, { cutout: true })`. The property rides the
   *  texture (OVH2's `_alphaArt` shape), so every solid draw of it - drawMesh, a static batch's sub-mesh, the shadow
   *  casters - discards the texels whose alpha is under a half; every other picture keeps INCIDENT 's law
   *  (the mesh shader clips nothing). A hole in a room's wall shows what is behind it: in an interior with the view out
   *  live, the street. The sub-meshes stamped before the mark look again. */
  _markCutout(tex) {
    if (!tex || this._cutoutArt?.has(tex)) return;
    (this._cutoutArt ??= new WeakSet()).add(tex);
    this._texGen++;
  }

  /** FIELD BUGS LET GO OF ONE CACHE KEY - exactly that key, never a variant beside it
   *  (releaseTexture frees a whole "archive_record" and every variant under it). The data pipeline's eviction
   *  (scenes/placeHolds.js): a picture no standing or kept place holds and nothing pinned. A sub-mesh stamped with it
   *  looks again (the generation, AUDIT 39 F51's law), and a draw that still wants it asks `textureMiss`. */
  evictTexture(key) {
    const tex = this.textures.get(key);
    if (tex === undefined) return false;
    this.textures.delete(key);
    this._placeholders?.delete(key);
    const base = this._texBaseOf?.get(key);
    this._texBaseOf?.delete(key);
    const keys = base === undefined ? null : this._texKeysByBase.get(base);
    if (keys) { keys.delete(key); if (!keys.size) this._texKeysByBase.delete(base); }
    if (tex) this.gl.deleteTexture(tex);
    if (this._tex0Bound === tex) this._tex0Bound = null;
    this._texGen++;
    return true;
  }

  /** FIELD BUGS the same, for an emission map (keyed "archive_record" alone). */
  evictEmissionTexture(key) {
    if (!this.emissionTextures.has(key) && this.glassMasks?.has(key)) {   // RW1: an interior's declared glass rides the same `e:` key
      const glass = this.glassMasks.get(key);
      this.glassMasks.delete(key);
      if (glass) this.gl.deleteTexture(glass);
      if (this._tex1Bound === glass) this._tex1Bound = null;
      this._texGen++;
      return true;
    }
    const tex = this.emissionTextures.get(key);
    if (tex === undefined) return false;
    this.emissionTextures.delete(key);
    this.emissionWhite.delete(key);
    this.windowMasks?.delete(key);   // RW1
    if (tex) this.gl.deleteTexture(tex);
    if (this._tex1Bound === tex) this._tex1Bound = null;
    this._texGen++;
    return true;
  }

  /** FIELD BUGS a ground archive's tile array no standing or kept pixel holds. */
  releaseTileArray(archive) {
    const tex = this.tileArrays.get(archive);
    if (tex === undefined) return false;
    this.tileArrays.delete(archive);
    if (tex) this.gl.deleteTexture(tex);
    this._tArrayTex = null;   // the bound-array shadow let go with it: the next terrain draw binds its own
    (this._tEcoTex ??= [null, null, null]).fill(null);   // ECOTONE1: and the neighbours' shadows, which may have held it
    return true;
  }

  /** FIELD BUGS A DRAW'S MISS, MADE GOOD. A key the data pipeline let go that something still
   *  draws - a foe outdoors whose frames a dungeon uploaded, a flat whose place was dropped under it - is made again
   *  here, on unit 0, before the caller binds it, as the first upload made it. Null when nobody can make it (a picture
   *  never uploaded, or not the pipeline's): the draw skips it, as a miss always has. */
  _textureMissed(key) {
    if (!this.textureMiss) return null;
    this._activeTexture(this.gl.TEXTURE0);
    return this.textureMiss(key) ?? null;
  }

  /** AUDIT 17e F27 / EVERY ALLOCATION HAS AN OWNER: release one
   *  uploaded texture. uploadTexture memoizes by key and never freed,
   *  which is right for archive/record art (finite, reused) but wrong
   *  for the paperdoll, which mints a NEW versioned key per refresh -
   *  an ~81 KB RGBA texture leaked on every equip click. */
  releaseTexture(archive, record) {
    // AUDIT 19 F10: releases BOTH sampling variants. uploadTexture now
    // folds the mode into the key, so a caller that released only the
    // plain key would leave a smooth upload permanently unreachable -
    // fixing the cache bug by creating a leak.
    // every variant is the set
    // the upload recorded, not a suffix list (a custom `variant` or two
    // flags at once was never freed). No prefix scan: records carry '#'.
    const base = record === undefined ? archive : `${archive}_${record}`;
    const keys = this._texKeysByBase.get(base);
    let freed = false;
    if (keys) {
      this._texKeysByBase.delete(base);
      for (const key of keys) {
        this._texBaseOf?.delete(key);   // FIELD BUGS PLACE-LRU
        const tex = this.textures.get(key);
        if (!tex) continue;
        this.textures.delete(key);
        this.gl.deleteTexture(tex);
        freed = true;
      }
    }
    // AUDIT 39 F51: the EV2 generation covers BOTH directions of the
    // map. A sub-mesh stamps its resolved texture and re-reads it while
    // the generation holds, so a delete that did not bump left it
    // binding a deleted WebGLTexture (INVALID_OPERATION, incomplete
    // black) until some unrelated upload happened to bump.
    if (freed) this._texGen++;
    return freed;
  }

  /** Build a VAO bundle from meshReader output.
   *  `bounds` - { whole, subs } - is the spheres already
   *  measured (StaticBatchBuilder.finishSliced, a range at a time between
   *  frames, with boundsOf's own passes); given, the two walks below are
   *  not run again. Absent, nothing changes.
   *  @param {any} model
   *  @param {{ bounds?: ?{ whole: Float32Array, subs: Float32Array[] } }} [opts] */
  createMesh(model, { bounds: measured = null } = {}) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    this._bindVao(vao);

    const buffers = [];
    const buf = (target, data) => {
      const b = gl.createBuffer();
      gl.bindBuffer(target, b);
      gl.bufferData(target, data, gl.STATIC_DRAW);
      buffers.push(b);
      return b;
    };
    buf(gl.ARRAY_BUFFER, model.positions);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    buf(gl.ARRAY_BUFFER, model.normals);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    buf(gl.ARRAY_BUFFER, model.uvs);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
    // (Nerd-Garden-Co: "None of the 3D geometry that was built including the oblivion interior/exterior gate
    // are visible"): THE ONE INDEX TYPE. Every draw of a bundle - drawMesh, the shadow replays - reads its elements as
    // gl.UNSIGNED_INT, so the element buffer holds 32-bit indices whatever the model handed in. The gate's stone, the
    // Burning Court and the Deadlands' land were built with a Uint16Array (under 65,536 vertices each): half the bytes
    // their draws asked for, so WebGL refused every one ("Insufficient buffer size") and the stone was never there -
    // while the collider, which reads numbers and not bytes, stood the floor exactly where it should. Widened once,
    // here, at upload; `triIndices` stays the model's own array (the wireframe reads its values, not its bytes).
    buf(gl.ELEMENT_ARRAY_BUFFER, model.indices instanceof Uint32Array ? model.indices : Uint32Array.from(model.indices));
    // A1: a static batch's shadow cells (staticBatch.js shadowCells) - the same triangles by grid cell, in their
    // own index buffer on a second VAO over the same three vertex buffers (_ensureWireMesh's shape). Only the shadow
    // replays bind it; each cell's sphere is measured here, as the sub-meshes' are below.
    let shadowVao = null, shadowCells = null;
    if (model.shadowIndices) {
      shadowVao = gl.createVertexArray();
      this._bindVao(shadowVao);
      for (let a = 0; a < 3; a++) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[a]);
        gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(a, a === 2 ? 2 : 3, gl.FLOAT, false, 0, 0);
      }
      buf(gl.ELEMENT_ARRAY_BUFFER, model.shadowIndices);
      shadowCells = model.shadowCells.map((c) => ({ ...c, _bounds: boundsOf(model.positions, model.shadowIndices, c.startIndex, c.primitiveCount * 3) }));
    }

    this._bindVao(null);
    // EL5: the bounds the shadow replays cull by - the mesh's sphere and one
    // per sub-mesh (a static batch is a whole block in one mesh; its walls
    // are its sub-meshes). Local space; the record transforms them.
    const bounds = measured ? measured.whole : boundsOf(model.positions);
    const subMeshes = model.subMeshes.map((sm, i) => ({ ...sm, _bounds: measured ? measured.subs[i] : boundsOf(model.positions, model.indices, sm.startIndex, sm.primitiveCount * 3) }));
    // HOTFIX (field crash, Firefox): the sub-meshes are
    // COPIED, never shared with the model. drawMesh's EV2 texture
    // cache stamps `_evTex`/`_evGen`/... onto each sub-mesh, and the
    // windmill bake ships its sub-meshes as FROZEN module constants
    // (windmillMesh.js) - `sm._evTex = tex` on a frozen object is a
    // strict-mode TypeError, so the first mill drawn took the whole
    // frame loop down ("can't define property _evTex: Object is not
    // extensible"). The renderer may only stamp renderer-private
    // fields on objects it OWNS; a shallow copy at upload time makes
    // that true for every mesh, present and future, at build cost
    // only.
    // c2/S6: `triIndices` is a REFERENCE to the model's own index array,
    // never a copy - it is what drawMeshWire expands into edge pairs the
    // first time a mesh is drawn in the automap's wireframe mode. A
    // bundle built without it simply cannot be wireframed (drawMeshWire
    // draws nothing), which is the honest answer for a hand-built one.
    const bundle = /** @type {any} */ ({ vao, subMeshes, buffers, triIndices: model.indices, bounds });
    if (shadowVao) { bundle.shadowVao = shadowVao; bundle.shadowCells = shadowCells; }   // A1
    return bundle;
  }

  /** CSA-B: A MESH WHOSE VERTICES MOVE - Come Sail Away's baked sails, which FixDeformations re-bakes every tenth
   *  of a second (world/skinnedBake.js). The positions and normals are written over the two buffers createMesh
   *  made - a bake never changes the vertex count, so the sizes match - and the bounds the shadow replays cull by
   *  (EL5) follow them. */
  updateMeshVertices(mesh, positions, normals) {
    if (!mesh?.buffers || mesh._dead) return;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffers[0]);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, positions);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffers[1]);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, normals);
    boundsOf(positions).forEach((v, i) => { mesh.bounds[i] = v; });
    for (const sm of mesh.subMeshes) boundsOf(positions, mesh.triIndices, sm.startIndex, sm.primitiveCount * 3).forEach((v, i) => { sm._bounds[i] = v; });
    // AUDIT PRE-MERGE 0928 R1: a bake that moves a vertex is a new generation, a move to the lantern cache (shadowPass.js _reshaped) that its still matrix hid; a still sail's re-bake is none
    const was = mesh._vertWas;
    if (!was || was.length !== positions.length || !was.every((v, i) => v === positions[i])) {
      mesh._vertGen = (mesh._vertGen ?? 0) + 1;
      if (was && was.length === positions.length) was.set(positions); else mesh._vertWas = Float32Array.from(positions);
    }
  }

  /** INCIDENT: CameraClearManager.cs:23-25/:51-57 - inside,
   *  the camera clears to solid BLACK (cameraClearInterior =
   *  CameraClearFlags.Color, cameraClearColor = Color.black); outside
   *  it clears depth only behind the sky. The port cleared every host
   *  to the Iliac Bay's sky blue, so any crack in a dungeon read as a
   *  glowing line instead of nothing. Idempotent: the shadow decides. */
  setClearColor(rgba) {
    const cc = this._clearColor;   // a Float32Array: compare at its precision, or a 0.53 never matches itself
    if (cc[0] === Math.fround(rgba[0]) && cc[1] === Math.fround(rgba[1]) && cc[2] === Math.fround(rgba[2]) && cc[3] === Math.fround(rgba[3])) return;
    cc[0] = rgba[0]; cc[1] = rgba[1]; cc[2] = rgba[2]; cc[3] = rgba[3];
    this.gl.clearColor(rgba[0], rgba[1], rgba[2], rgba[3]);
  }

  beginFrame(proj, view, lightDir, opts = null) {
    this._close2D();   // the baseline back, before anything that needs it
    const s = this.stats;
    s.draws = 0; s.programBinds = 0; s.vaoBinds = 0; s.texBinds = 0; s.bbCulled = 0;   // PERF-CROWD2
    // VC4: the cloud shadow deck is a FRAME's, not the renderer's - a host
    // that wants one sets it after this (the exterior hosts do, per
    // pixel); an interior or a dungeon, which never does, gets none, and
    // never inherits the last exterior frame's map onto its walls.
    // `_deckOwed` keeps it one moment longer, for an image the air pass still owes this frame (airPass.setCloudShadow); `_beginLane` drops it the instant that resolve is done.
    if (this._cloudShadow) { this._deckOwed = this._cloudShadow; this._cloudShadow = null; this._csStamp++; }
    this._dwFog[0] = 0;   // DW-C: the sea's distance fog is a frame's too - no interior, dungeon or panel inherits it
    this._seaHaze[0] = 0;   // FAR-SEA1: and so is the far ring's haze on the sea - set by the host on a frame it draws the ring
    this._underWater = undefined;   // WATER-NEXT 2: a new copy
    if (!this._focusArmed && this._focus[3] !== 0) this._focus.fill(0);   // AUDIT TV B1: the travel view's focus too, unless set since the last beginFrame (setFocus)
    this._focusArmed = false;
    this._dwColumn = null;   // DW-F: and the water column's share over the flats
    // EV6: the shadows reset with the counters - whatever ran between
    // frames (UI passes, another context's work) is not trusted. The
    // cloud-shadow upload stamps are the same kind of claim (RS-3) and
    // reset here too, not only behind the conditional deck bump above.
    this._lastProgram = null;
    this._lastVao = null;
    this._csUploaded = {};
    const gl = this.gl;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    // The docked HUD's rect is consumed here, so the next frame must ask again (as ViewportChanger.Update does). The
    // gl.clear below is not viewport-clipped, so the strip the bar covers still clears, as in Unity.
    {
      const r = this._worldViewportPending;
      this._worldViewportPending = null;
      this._worldViewportFrame = r ? { ...r } : null;   // the record, for the 2D pass
      this._worldViewportPx = this._viewportPx(r);
      if (this._worldViewportPx) this._restoreWorldViewport();
    }
    this._beginLane(proj, view, lightDir, opts?.world === true);   // EL2/EL3/EL4: the maps, the images and the frame, before the clear
    // LC1: the lantern grid for this frame's lights, on a WORLD frame of the lane alone (a panel bracket's frame is another view and another viewport: every light)
    this._clustersLive = !!this._lane && opts?.world === true && !this._panelSaved && this._spriteDepth === 0 && this._studioDepth === 0 && this._buildClusters(proj, view);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this._use(this.program);
    gl.uniformMatrix4fv(this.uProj, false, proj);
    gl.uniformMatrix4fv(this.uView, false, view);
    gl.uniform3fv(this.uLightDir, lightDir);
    this._lightDir = lightDir;
    this._frameStamp++;   // PERF3
    this._ripples = null;   // AUDIT WATER-NEXT G12: no ripple field but the one a host hands over this frame
    this._snowRise = 0;   // SNOW-TELL: and the snow's height over the ground - drawSnow's, on a frame that draws it
    gl.uniform3fv(this.uAmbient, this._c3(this._ambient));   // every colour goes up as the installed set wants it (_c3)
    this._uploadTrilight();
    gl.uniform1f(this.uSunScale, this._sunScale);
    gl.uniform3fv(this.uSunColor, this._c3(this._sunColor));
    gl.uniform3fv(this.uMoonDir, this._moonDir);
    gl.uniform1f(this.uMoonScale, this._moonScale);
    gl.uniform3fv(this.uMoonColor, this._c3(this._moonColor));
    gl.uniform3fv(this.uLight3Dir, this._light3Dir);
    gl.uniform1f(this.uLight3Scale, this._light3Scale);
    gl.uniform3fv(this.uLight3Color, this._c3(this._light3Color));
    gl.uniform1i(this.uTex, 0);
    gl.uniform1i(this.uEmissionTex, 1);
    gl.uniform3fv(this.uEmissionColor, this._c3(this._windowEmission));
    this._emissionColorUp = this._windowEmission;   // F49: the per-sub-mesh shadow starts the frame true
    this._forgetTextureShadows();   // a frame's; the post passes (air, clouds) own the units between frames
    const count = this._pointLights.length / 4;
    gl.uniform1i(this.uPointCount, count);
    if (count > 0) gl.uniform4fv(this.uPointLights, this._pointLights);
    if (count > 0) gl.uniform3fv(this.uPointColors, this._pointColorData(count));
    gl.uniform4fv(this.uIndirect, this._indirect);
    gl.uniform3fv(this.uIndirectColor, this._c3(this._indirectColor));
    this._uploadEl('mesh');   // EL1
    // Camera position from the view matrix (view = R^T * T(-eye)).
    const v = view;
    this._camPos[0] = -(v[0] * v[12] + v[1] * v[13] + v[2] * v[14]);
    this._camPos[1] = -(v[4] * v[12] + v[5] * v[13] + v[6] * v[14]);
    this._camPos[2] = -(v[8] * v[12] + v[9] * v[13] + v[10] * v[14]);
    this._uploadFog(this._solidFog);
    this._activeTexture(gl.TEXTURE0);
    this._proj = proj;
    this._view = view;
    // A body batch no pass flushed is let go as the frame begins: its pictures are one frame's loss. Left open, every
    // later pass's begin joined it and its flush only stepped the depth down, so no Morrowind body drew again until a
    // reload.
    const sb = this._spriteBatch;
    if (sb?.open) {
      sb.open = false; sb.depth = 0; sb.items.length = 0;
      if (!this._spriteBatchLeft) { this._spriteBatchLeft = true; console.warn('[mw] a character batch was left open - shut at the frame\'s start'); }
    }
    this._rwFrame();   // RW1: the rooms and the glass are a frame's - an exterior host asks for rooms after this (setWindowRooms), an interior for its glass (setGlassView)
  }

  /**
   * ROAD-C c2/S2 - THE PANEL BRACKET. A second camera frame confined
   * to a rectangle of the real canvas, opened and CLOSED by the
   * renderer itself. EV6's law is that the renderer owns GL state, so
   * this lives here and not in a ui/ module holding its own
   * save/restore list one import away from a second copy: three such
   * copies already existed (both automap windows and the bank's model
   * preview) and every one of them leaked something.
   *
   * THE ORDER IS NOT FREE, and both halves of it are load-bearing:
   *  - the SCISSOR goes on BEFORE beginFrame, because SCISSOR_TEST
   *    also gates gl.clear (setScreenScissor's own warning) - the
   *    clear beginFrame issues must not escape the panel;
   *  - the VIEWPORT goes on AFTER it, because beginFrame's own
   *    gl.viewport is full-canvas (and beginFrame may resize the
   *    canvas first, which is also why the scissor is re-armed after).
   *
   * THE CLEAR IS DFU'S, not black. cameraAutomap.clearFlags is
   * SolidColor (Automap.cs:2012) and backgroundColor is never
   * assigned, so it is Unity's default (49,77,121,5)/255 - alpha
   * 5/255, TWO PERCENT - and the render texture is alpha-blended over
   * the panel. That near-transparent clear is exactly what lets
   * AMAP00I0's map-area art and the three alternative backgrounds
   * show through empty map space; an opaque black clear silently
   * deletes the feature. The port draws DIRECTLY over the background
   * already on the canvas, so the "clear" is a DEPTH-ONLY clear
   * (colorMask off across beginFrame's clear) plus a BLENDED
   * full-panel quad at that colour.
   *
   * `rect` is real canvas pixels, top-left origin - drawScreenQuad's
   * space, with the letterbox offset already applied by the caller.
   */
  beginPanelFrame(proj, view, lightDir, rect, clearRGBA = PANEL_CLEAR_RGBA, setup = null) {
    this._close2D();   // the baseline back, before anything that needs it
    if (this._panelSaved) throw new Error('beginPanelFrame: already inside a panel frame');
    // AUDIT RETRO1 B2: the world frame's image is shown BEFORE a panel draws over the canvas - a panel opened ahead of
    // the frame's first screen quad drew into the retro image (or the lane's frame) and the image was never shown
    if (this._retroOwed || this._air?.pending) { if (this._worldViewportPx) this.endWorldPass(); this._compositeAir(); }
    const gl = this.gl;
    // EVERY global this pass can touch, saved by name. A thirteenth
    // one added to the renderer later must be added HERE - the source
    // pin in test/ui/automap/roadc_panelframe.test.js is what enforces it.
    this._panelSaved = {
      screenOffset: this._screenOffset ? [...this._screenOffset] : [0, 0],
      clipY: this._clipY,
      automapMode: this._automapMode,
      automapWaterLevel: this._automapWaterLevel,
      automapWaterColor: [...this._automapWaterColor],
      fogMode: this._fogMode,
      fogDensity: this._fogDensity,
      fogRange: [this._fogRange[0], this._fogRange[1]],
      fogColor: this._fogColor,
      dwFog: Float32Array.from(this._dwFog),   // DW-C
      seaHaze: Float32Array.from(this._seaHaze),   // AUDIT FAR-SEA1 H1: the panel's own beginFrame clears it, and the open sea draws after a decorator's preview
      ambient: this._ambient,
      // H5: setLighting's fourth argument defaults to null and
      // forwards to setAmbientTrilight, so a restore that forgot the
      // trilight dropped the dungeon's BA1 sky/ground pair on every pass
      ambientTri: this._ambientTri ? { sky: Array.from(this._ambientTri.sky), ground: Array.from(this._ambientTri.ground) } : null,
      sunScale: this._sunScale,
      sunColor: this._sunColor,
      clockLit: this._clockLit,
      moonScale: this._moonScale,
      moonDir: [...this._moonDir],
      moonColor: [...this._moonColor],
      light3Scale: this._light3Scale,
      light3Dir: [...this._light3Dir],
      light3Color: [...this._light3Color],
      windowEmission: this._windowEmission,
      pointLights: this._pointLights,
      pointCarried: this._pointCarried,   // the hand's mask rides with the lights (a subarray has no `.carried`)
      pointIds: this._pointIds,   // LIGHT-ID: and their identities, for the same reason
      pointColor: this._pointColor,
      pointColors: this._pointColors,
      indirect: [this._indirect[0], this._indirect[1], this._indirect[2], this._indirect[3]],
      indirectColor: this._indirectColor,
      clearColor: [this._clearColor[0], this._clearColor[1], this._clearColor[2], this._clearColor[3]],
      proj: this._proj,
      view: this._view,
      lightDir: this._lightDir,
      camPos: [this._camPos[0], this._camPos[1], this._camPos[2]],
      // The world pass's reduced viewport is a global this pass takes too, and must come back or a window opened
      // mid-frame would hand the host a full canvas it never asked for. Nothing clears it here; beginFrame consumes
      // an empty pending slot, so the panel's own clear quad cannot be read as the 2D pass having begun.
      worldViewportPx: this._worldViewportPx,
      realWindows: this._rw ? { rooms: this._rw.rooms, watch: this._rw.watch, live: this._rw.live } : null,   // RW1: the frame's rooms and glass - the panel's beginFrame drops them, the world frame gets them back
      rect,
    };
    this.setScreenOffset(0, 0);
    // `setup` runs after the save and before beginFrame, the only window in which a pass can choose its own fog and
    // lighting (the setters only shadow; beginFrame uploads). Set before the bracket, a caller's overrides would be
    // saved as the entry state and restored on the way out, the leak this bracket exists to end.
    if (setup) setup();
    // AUDIT-EL F7: THE PANEL DRAWS ON THE CLASSIC SET. The automap's unlit
    // bracket and the bank's preview are pictures, not the world: under the
    // lane they came through the tonemap and the eye's multiplier, a map
    // whose brightness drifted with the dungeon the player had just stood
    // in. The lane is suspended for the bracket and put back after it.
    this._panelLane = this._lane;
    if (this._lane) { this._lane = null; this._installWorldSet(this._classicSet); }
    this.setScreenScissor(rect.x, rect.y, rect.w, rect.h);   // BEFORE beginFrame - SCISSOR_TEST gates gl.clear
    gl.colorMask(false, false, false, false);                // ...and the colour half of that clear must not land
    this.beginFrame(proj, view, lightDir);
    gl.colorMask(true, true, true, true);
    // beginFrame may have resized the canvas; re-arm the scissor and
    // take the viewport it just set to full-canvas.
    this.setScreenScissor(rect.x, rect.y, rect.w, rect.h);
    // the DFU clear, blended over whatever the panel already shows. AUDIT MENU-ORDER R1: drawn under the whole-canvas
    // viewport beginFrame left - a screen quad's rect is the canvas's own pixels, and under the panel's viewport it
    // was squeezed into a patch rect/canvas of its size, so every panel's ground was the world behind it (the bank's
    // preview, the decorator's, a model's and a ship's picture: the last tile's model behind the next); the scissor
    // keeps it to the rect
    if (clearRGBA) {
      this.drawScreenQuad(null, { x: rect.x, y: rect.y, w: rect.w, h: rect.h }, undefined,
        [clearRGBA[0], clearRGBA[1], clearRGBA[2], clearRGBA[3]]);
    }
    gl.viewport(
      Math.round(rect.x), Math.round(this.canvas.height - (rect.y + rect.h)),
      Math.max(0, Math.round(rect.w)), Math.max(0, Math.round(rect.h)),
    );
  }

  /** Close the bracket: every global back to its entry value, the
   *  viewport and scissor back to the host's, the draw state back to
   *  the renderer's baseline, and ONE markForeignPass - the pass ran
   *  its own programs and the shadows must not be trusted. */
  endPanelFrame() {
    this._close2D();   // the baseline back, before anything that needs it
    const s = this._panelSaved;
    if (!s) return;
    this._panelSaved = null;
    if (this._panelLane) { this._lane = this._panelLane; this._installWorldSet(this._laneSet); }   // AUDIT-EL F7: the lane back
    this._panelLane = null;
    const gl = this.gl;
    this.setClipY(s.clipY);
    this.setAutomapMode(s.automapMode);
    this.setAutomapWater(s.automapWaterLevel, s.automapWaterColor);
    this.setFog(FOG_MODE_NAMES[s.fogMode] ?? 'off', s.fogDensity, s.fogRange[0], s.fogRange[1], s.fogColor);
    this._dwFog.set(s.dwFog);   // DW-C
    this._seaHaze.set(s.seaHaze);   // AUDIT FAR-SEA1 H1
    this.setLighting(s.ambient, s.sunScale, s.sunColor);
    this.setAmbientTrilight(s.ambientTri);   // H5
    this._clockLit = s.clockLit;
    this.setMoonlight(s.moonScale ? { scale: s.moonScale, dir: s.moonDir, color: s.moonColor } : null);
    this._moonDir[0] = s.moonDir[0]; this._moonDir[1] = s.moonDir[1]; this._moonDir[2] = s.moonDir[2];
    this._moonColor[0] = s.moonColor[0]; this._moonColor[1] = s.moonColor[1]; this._moonColor[2] = s.moonColor[2];
    this.setThirdLight(s.light3Scale ? { scale: s.light3Scale, dir: s.light3Dir, color: s.light3Color } : null);
    this._light3Dir[0] = s.light3Dir[0]; this._light3Dir[1] = s.light3Dir[1]; this._light3Dir[2] = s.light3Dir[2];
    this._light3Color[0] = s.light3Color[0]; this._light3Color[1] = s.light3Color[1];
    this._light3Color[2] = s.light3Color[2];
    this.setWindowEmission(s.windowEmission);
    this.setPointLights(s.pointLights, s.pointColor, s.pointColors);
    this._pointCarried = s.pointCarried ?? null;   // AUDIT LIGHT-NEAR1: setPointLights read the mask off the array, and a snapshot's has none
    this._pointIds = s.pointIds ?? null;   // LIGHT-ID: nor its identities
    this.setIndirectLight([s.indirect[0], s.indirect[1], s.indirect[2]], s.indirect[3], s.indirectColor);
    this._proj = s.proj; this._view = s.view; this._lightDir = s.lightDir;
    this._frameStamp++;   // PERF3: a restored state is a new frame to the terrain block
    this._camPos[0] = s.camPos[0]; this._camPos[1] = s.camPos[1]; this._camPos[2] = s.camPos[2];
    this._clearColor[0] = s.clearColor[0]; this._clearColor[1] = s.clearColor[1];
    this._clearColor[2] = s.clearColor[2]; this._clearColor[3] = s.clearColor[3];
    gl.clearColor(s.clearColor[0], s.clearColor[1], s.clearColor[2], s.clearColor[3]);
    // the draw-state baseline every entry point in this file assumes
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    this.clearScreenScissor();
    this._worldViewportPx = s.worldViewportPx;   // E5: back to the host's world rect (null = full canvas)
    if (s.realWindows && this._rw) Object.assign(this._rw, s.realWindows);   // RW1
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    if (this._worldViewportPx) this._restoreWorldViewport();
    this.setScreenOffset(s.screenOffset[0], s.screenOffset[1]);
    this.markForeignPass();
  }

  /**
   * The only sanctioned way to run a panel pass: the return happens in a `finally`, so a throw cannot leave the
   * session's shared renderer holding a scissor, which silently blanks the next host frame's clear.
   */
  panelFrame({ proj, view, lightDir, rect, clear = PANEL_CLEAR_RGBA, setup = null }, body) {
    this.beginPanelFrame(proj, view, lightDir, rect, clear, setup);
    try { return body(); } finally { this.endPanelFrame(); }
  }

  // ===== RW1: THE REAL WINDOWS (render/realWindows.js carries the law; this is its GL) =====

  /** RW1: the frame's rooms and glass dropped - beginFrame's last line. */
  _rwFrame() {
    const rw = this._rw;
    if (!rw) return;
    rw.rooms = false; rw.watch = false; rw.live = false;
  }

  /** RW1: AN EXTERIOR FRAME ASKS FOR ITS ROOMS, after its beginFrame (the rooms are a frame's - an interior, a dungeon,
   *  a panel or a map never asks, so never draws one). `mode` is realWindowsMode()'s answer; 'off' asks none. The
   *  exterior's light, fog, lanterns and window style as they stand are kept for a building's view out. */
  setWindowRooms(mode) {
    const rw = this._rw;
    if (!rw) return;
    rw.rooms = !!mode && mode !== 'off';
    this._rwKeepExterior();
  }

  /** RW1: the exterior as the last exterior frame lit it - copied into buffers kept for the purpose (no allocation a
   *  frame), read by the view out's pass. */
  _rwKeepExterior() {
    const k = (this._rwExterior ??= {
      ambient: new Float32Array(3), sunColor: new Float32Array(3), lightDir: new Float32Array([0, 1, 0]), moonDir: new Float32Array(3),
      moonColor: new Float32Array(3), fogColor: new Float32Array(3), emission: new Float32Array(3), pointColor: new Float32Array(3),
      points: new Float32Array(4 * 64), colors: new Float32Array(3 * 64), n: 0, hasColors: false, tri: null,
      sunScale: 0, moonScale: 0, fogMode: 0, fogDensity: 0, fogStart: 0, fogEnd: 0, taken: false,
    });
    const c3 = (dst, src) => { if (src) { dst[0] = src[0]; dst[1] = src[1]; dst[2] = src[2]; } };
    c3(k.ambient, this._ambient); c3(k.sunColor, this._sunColor); c3(k.lightDir, this._lightDir);
    k.sunScale = this._sunScale; k.moonScale = this._moonScale; c3(k.moonDir, this._moonDir); c3(k.moonColor, this._moonColor);
    k.tri = this._ambientTri;   // replaced on every set, never written in place (setAmbientTrilight copies)
    k.fogMode = this._fogMode; k.fogDensity = this._fogDensity; k.fogStart = this._fogRange[0]; k.fogEnd = this._fogRange[1];
    c3(k.fogColor, this._fogColor); c3(k.emission, this._windowEmission); c3(k.pointColor, this._pointColor);
    const p = this._pointLights, n = Math.min(p?.length ?? 0, k.points.length);
    if (n) k.points.set(p.subarray ? p.subarray(0, n) : p.slice(0, n));
    k.n = n;
    const cols = this._pointColors, cn = Math.min(cols?.length ?? 0, k.colors.length, (n / 4) * 3);
    k.hasColors = !!cols && cn > 0;
    if (k.hasColors) k.colors.set(cols.subarray ? cols.subarray(0, cn) : cols.slice(0, cn));
    k.taken = true;
  }

  /** RW1: THE VIEW OUT'S TARGET - a colour texture and a depth renderbuffer, sized by the bucket and kept; the
   *  framebuffer is attached on the draw path (the upload law: creation binds no framebuffer). */
  _rwEnsureTarget(w, h) {
    let t = this._rwTarget;
    if (t && t.allocW >= w && t.allocH >= h) return t;   // RW1 (AUDIT): a pane that shrinks keeps the target it has (it reallocated at every 64 px step down, a pane sliding off-screen every few frames)
    // WAGONS2 (FINAL AUDIT): and one that grows on one side keeps what it had on the other - a wide pane and a tall one
    // looked between remade the texture, the depth and the framebuffer at every turn of the head
    if (t) { w = Math.max(w, t.allocW); h = Math.max(h, t.allocH); this.releaseOutsideView(); }
    const gl = this.gl;
    const tex = gl.createTexture();
    this._bindTex0(tex);   // unit 0 through its helper, the shadow kept true
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this._bindTex0(null);   // the target is never left on a unit: its pass draws into it
    const rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    // the panes' depth - a texture the street's fragments read (texelFetch: NEAREST, no compare), its own framebuffer
    const paneTex = gl.createTexture();
    this._bindTex0(paneTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this._bindTex0(null);
    t = this._rwTarget = { fbo: gl.createFramebuffer(), tex, rb, allocW: w, allocH: h, w, h, attached: false, proj: new Float32Array(16), pv: new Float32Array(16), planes: new Float32Array(24), fog: null,
      paneFbo: gl.createFramebuffer(), paneTex, paneAttached: false };
    return t;
  }

  /** WAGONS2 (FINAL AUDIT): the pixels the world is drawn at - the retro or render-scale image's (the last frame's, the
   *  view out being drawn before this frame's begin), else the canvas's share the world's viewport takes (a docked HUD's
   *  shrunk rect). The view out is sized by these, never by the canvas. */
  _worldImageSize() {
    const img = this._retroFrame;
    if (img?.width > 0 && img?.height > 0) return [img.width, img.height];
    const v = this._worldViewportFrame;
    return [this.canvas.width * (v?.w > 0 ? v.w : 1), this.canvas.height * (v?.h > 0 ? v.h : 1)];
  }

  /** RW1: the view out's target let go (EVERY ALLOCATION HAS AN OWNER - realWindows.js viewOutFrame frees it once no
   *  glass has wanted it for VIEW_RELEASE_MS). */
  releaseOutsideView() {
    const t = this._rwTarget;
    if (!t) return;
    this._rwTarget = null;
    const gl = this.gl;
    gl.deleteFramebuffer(t.fbo); gl.deleteTexture(t.tex); gl.deleteRenderbuffer(t.rb);
    gl.deleteFramebuffer(t.paneFbo); gl.deleteTexture(t.paneTex);   // PANE-CLIP
  }

  /**
   * The panes' depth: the last watched frame's glass and cutout sub-meshes, depth alone, under the view out's lens
   * and into its own texture (cleared to the far plane: no pane). Answers whether any drew. A pane whose mesh was let
   * go since (the room left) is passed over.
   */
  _rwDrawPanes(t, pv) {
    const n = this._rwPaneN;
    if (!n) return false;
    this._close2D();   // the baseline back (outsideViewFrame closed it already - the law is each drawer's own)
    const gl = this.gl;
    const P = (this._rwPaneProg ??= this._rwPaneProgram());
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.paneFbo);
    if (!t.paneAttached) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t.paneTex, 0); t.paneAttached = true; }
    gl.viewport(0, 0, t.w, t.h);
    gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    this._use(P.p);
    gl.uniformMatrix4fv(P.pv, false, pv);
    let drew = 0;
    for (let i = 0; i < n; i++) {
      const p = this._rwPanes[i];
      if (!gl.isVertexArray(p.vao)) continue;
      gl.uniformMatrix4fv(P.model, false, p.m);
      this._bindVao(p.vao);
      gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, p.start * 4);
      this.stats.draws++;
      drew++;
    }
    gl.enable(gl.CULL_FACE);
    return drew > 0;
  }

  /** the panes' program, built on the first view out that has panes. */
  _rwPaneProgram() {
    const p = this._buildProgram(VIEW_PANE_VS, VIEW_PANE_FS), gl = this.gl;
    return { p, pv: gl.getUniformLocation(p, 'uPV'), model: gl.getUniformLocation(p, 'uModel') };
  }

  /**
   * RW1: THE VIEW OUT, DRAWN - the street from the interior's own camera, cropped to the glass's rectangle `rect`
   * (NDC: the rectangle becomes the pass's whole clip space, so a small pane is a small pass), into the view out's
   * target at VIEW_SCALE of the world's pixels. Runs BEFORE the interior frame's beginFrame, as a bracket the panel's
   * shape: what it sets it puts back in a `finally`. The lane is suspended (a picture through glass is drawn on the
   * classic set - no shadow maps, no light grid, no air pass), the shadow pass records nothing, and the lane's frame
   * image is left alone. The light is the exterior's as its last frame kept it (setWindowRooms), with
   * `scene.setup(renderer)` over it before the frame begins (a host's clock); `scene.draw(info)` is the exterior
   * host's street, then every `outsideViewDraws` hook. The neighbours' windows show their rooms. Answers whether a
   * picture was made.
   * @param {number[]} rect @param {Float32Array} proj @param {Float32Array} view
   * @param {{ setup?: (r: Renderer) => (ArrayLike<number> | void), draw: (info: { renderer: Renderer, proj: Float32Array, view: Float32Array, pv: Float32Array, planes: Float32Array, eye: number[] }) => void }} scene
   */
  outsideViewFrame(rect, proj, view, scene) {
    this._close2D();   // the baseline back, before anything that needs it
    if (this._rwOutside || this._panelSaved || !this._rw || typeof scene?.draw !== 'function') return false;
    // AUDIT RETRO1 B2's order: a world image still owed is shown before a framebuffer of this pass's own is bound
    if (this._retroOwed || this._air?.pending) { if (this._worldViewportPx) this.endWorldPass(); this._compositeAir(); }
    const gl = this.gl;
    const [iw, ih] = this._worldImageSize();   // WAGONS2 (FINAL AUDIT): the world's own image - a retro 320 x 200 world on a 1080p canvas drew one pane at up to 960 x 540, more than the frame
    const size = viewTargetSize(rect, iw, ih);
    const t = this._rwEnsureTarget(size.allocW, size.allocH);
    t.w = size.w; t.h = size.h;
    const cropProj = cropProjection(proj, rect, t.proj);
    const was = this._rwOutside = {
      lane: this._lane, air: this._air, shadows: this._shadows, frameFbo: this._frameFbo, frameTarget: frameTarget(),
      ambient: this._ambient, ambientTri: this._ambientTri, sunScale: this._sunScale, sunColor: this._sunColor, clockLit: this._clockLit,
      moonScale: this._moonScale, moonDir: [...this._moonDir], moonColor: [...this._moonColor],
      fogMode: this._fogMode, fogDensity: this._fogDensity, fogRange: [this._fogRange[0], this._fogRange[1]], fogColor: this._fogColor,
      windowEmission: this._windowEmission, pointLights: this._pointLights, pointCarried: this._pointCarried, pointColor: this._pointColor, pointColors: this._pointColors,
      indirect: [this._indirect[0], this._indirect[1], this._indirect[2], this._indirect[3]], indirectColor: this._indirectColor,
      clearColor: [this._clearColor[0], this._clearColor[1], this._clearColor[2], this._clearColor[3]],
      proj: this._proj, view: this._view, lightDir: this._lightDir, camPos: [this._camPos[0], this._camPos[1], this._camPos[2]],
      worldViewportPx: this._worldViewportPx, rw: { rooms: this._rw.rooms, watch: this._rw.watch, live: this._rw.live },
    };
    let drew = false;
    try {
      if (this._lane) { this._lane = null; this._installWorldSet(this._classicSet); }
      this._air = null; this._shadows = null;
      const panes = this._rwDrawPanes(t, mat4Multiply(cropProj, view, t.pv));   // before the street's own target is bound
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
      if (!t.attached) {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.rb);
        t.attached = true;
      }
      this._frameFbo = t.fbo; setFrameTarget(t.fbo);
      const k = this._rwExterior;
      if (k?.taken) {
        this.setLighting(new Float32Array(k.ambient), k.sunScale, new Float32Array(k.sunColor), k.tri);
        this.setMoonlight(k.moonScale ? { scale: k.moonScale, dir: k.moonDir, color: k.moonColor } : null);
        this.setFog(FOG_MODE_NAMES[k.fogMode] ?? 'off', k.fogDensity, k.fogStart, k.fogEnd, new Float32Array(k.fogColor));
        this.setWindowEmission(new Float32Array(k.emission));
        this.setPointLights(k.points.slice(0, k.n), new Float32Array(k.pointColor), k.hasColors ? k.colors.slice(0, (k.n / 4) * 3) : null);
      }
      this.setIndirectLight([0, 0, 0], 0, new Float32Array(3));   // the player's indirect light is indoors with the player
      const sunDir = scene.setup?.(this);   // the host's light over the kept one - and the sun's direction, when it says
      if (!k?.taken) {   // no street frame kept yet (a save loaded indoors): the classic haze, as bright as the host's sun says
        const day = Math.min(1, Math.max(0, this._sunScale / 0.6)), f = 0.1 + 0.9 * day;
        this.setFog('linear', 0, 0, 2400, new Float32Array([SKY_CLEAR[0] * f, SKY_CLEAR[1] * f, SKY_CLEAR[2] * f]));
      }
      t.fog = Float32Array.from(this._fogColor);   // the background's sky stands under the same air
      this.setClearColor(VIEW_OUT_CLEAR);   // nothing drawn is the sky: the background paints it
      this.beginFrame(cropProj, view, sunDir ?? (k?.taken ? k.lightDir : this._lightDir));
      this._frameFbo = t.fbo; setFrameTarget(t.fbo);   // RW1 (AUDIT): again - the frame's own begin let the lane's target go, and a sprite pass restoring "the frame's" target would have drawn on the screen
      gl.viewport(0, 0, t.w, t.h);
      this._worldViewportPx = [0, 0, t.w, t.h];   // a pass that restores "the world's" viewport restores this one
      this._rw.rooms = true;   // the neighbours' windows show their rooms
      // nothing on the room's side of a pane - the building's own walls between the eye and the glass (a room
      // that reaches past its shell); its walls past the glass seen from inside are back faces, its other wing is drawn
      if (panes && this.rwLocs?.paneOn) {
        this._use(this.program);
        this._activeTexture(gl.TEXTURE0 + VIEW_PANE_UNIT); gl.bindTexture(gl.TEXTURE_2D, t.paneTex); this._activeTexture(gl.TEXTURE0);
        gl.uniform1i(this.rwLocs.pane, VIEW_PANE_UNIT);
        gl.uniform1f(this.rwLocs.paneOn, 1);
        this._rwPaneOn = true;
      }
      mat4Multiply(cropProj, view, t.pv);
      spherePlanes(t.pv, t.planes);
      const info = { renderer: this, proj: cropProj, view, pv: t.pv, planes: t.planes, eye: [this._camPos[0], this._camPos[1], this._camPos[2]] };
      scene.draw(info);
      for (const f of this.outsideViewDraws) f(info);
      this._rwViewDraws = this.stats.draws;
      drew = true;
    } catch (e) {
      console.warn('[real windows] the view out could not be drawn', e?.message ?? e);
    } finally {
      if (this._rwPaneOn) {   // the panes are the pass's alone: off, the sampler back on unit 0 (a picture is always bound there), the unit emptied
        this._use(this.program); gl.uniform1f(this.rwLocs.paneOn, 0); gl.uniform1i(this.rwLocs.pane, 0);
        this._activeTexture(gl.TEXTURE0 + VIEW_PANE_UNIT); gl.bindTexture(gl.TEXTURE_2D, null); this._activeTexture(gl.TEXTURE0);
        this._rwPaneOn = false;
      }
      // RW1 (AUDIT): the draw-state baseline every entry point assumes (endPanelFrame's) - a throw mid-pass in a blended
      // phase left the depth mask off, and the next frame's depth clear did nothing
      gl.colorMask(true, true, true, true); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
      this.clearScreenScissor();
      this._worldViewportPx = was.worldViewportPx;
      this._frameFbo = was.frameFbo; setFrameTarget(was.frameTarget);
      gl.bindFramebuffer(gl.FRAMEBUFFER, was.frameTarget ?? null);
      this._air = was.air; this._shadows = was.shadows;
      if (was.lane) { this._lane = was.lane; this._installWorldSet(this._laneSet); }
      this.setFog(FOG_MODE_NAMES[was.fogMode] ?? 'off', was.fogDensity, was.fogRange[0], was.fogRange[1], was.fogColor);
      this.setLighting(was.ambient, was.sunScale, was.sunColor);
      this.setAmbientTrilight(was.ambientTri);
      this._clockLit = was.clockLit;
      this.setMoonlight(was.moonScale ? { scale: was.moonScale, dir: was.moonDir, color: was.moonColor } : null);
      this._moonDir[0] = was.moonDir[0]; this._moonDir[1] = was.moonDir[1]; this._moonDir[2] = was.moonDir[2];
      this._moonColor[0] = was.moonColor[0]; this._moonColor[1] = was.moonColor[1]; this._moonColor[2] = was.moonColor[2];
      this.setWindowEmission(was.windowEmission);
      this.setPointLights(was.pointLights, was.pointColor, was.pointColors);
      this._pointCarried = was.pointCarried ?? null;
      this._pointIds = was.pointIds ?? null;   // LIGHT-ID
      this.setIndirectLight([was.indirect[0], was.indirect[1], was.indirect[2]], was.indirect[3], was.indirectColor);
      this.setClearColor(was.clearColor);
      this._proj = was.proj; this._view = was.view; this._lightDir = was.lightDir;
      this._camPos[0] = was.camPos[0]; this._camPos[1] = was.camPos[1]; this._camPos[2] = was.camPos[2];
      Object.assign(this._rw, was.rw);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      if (this._worldViewportPx) this._restoreWorldViewport();
      this.markForeignPass();
      this._rwOutside = null;
    }
    return drew;
  }

  /** RW1: is a drawMesh inside the view out's pass, and is this mesh one a context asked it to leave out (the
   *  building or the wagon the player stands in - `outsideViewSkip`)? */
  _rwSkips(mesh) { return !!this._rwOutside && !!this.outsideViewSkip?.has(mesh); }

  /**
   * RW1: THE INTERIOR FRAME'S GLASS, after its beginFrame. Arms the watch (this frame's glass and cutout holes are
   * measured, for the next frame's view out - takeGlassRect) and, given what realWindows.js viewOutFrame answered,
   * paints the background inside the glass's rectangle - the street (`view`) or the sky alone - and, with the street
   * in it, cuts the glass texels inside that rectangle. Null paints nothing and cuts nothing: the room as it was.
   * @param {{ rect: number[], view: boolean } | null} vo
   */
  setGlassView(vo) {
    const rw = this._rw;
    if (!rw) return;
    rw.watch = true;
    rw.live = false;
    this._rwPv = mat4Multiply(this._proj, this._view, this._rwPv ?? new Float32Array(16));
    if (!vo?.rect) return;
    this._close2D();   // the baseline back before the background draws
    const gl = this.gl;
    const vp = this._worldViewportPx ?? [0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight];
    rw.rect[0] = vp[0] + (vo.rect[0] + 1) / 2 * vp[2]; rw.rect[1] = vp[1] + (vo.rect[1] + 1) / 2 * vp[3];
    rw.rect[2] = vp[0] + (vo.rect[2] + 1) / 2 * vp[2]; rw.rect[3] = vp[1] + (vo.rect[3] + 1) / 2 * vp[3];
    rw.rectGen++;
    const t = this._rwTarget;
    const street = !!vo.view && !!t;
    const P = (this._rwBg ??= this._rwBgProgram());
    this._use(P.p);
    gl.uniform4f(P.rect, vo.rect[0], vo.rect[1], vo.rect[2], vo.rect[3]);
    const rays = viewRays(this._proj, this._view);
    gl.uniform3fv(P.rayX, rays.x); gl.uniform3fv(P.rayY, rays.y); gl.uniform3fv(P.rayZ, rays.z);
    const sky = viewSkyFrom((street ? t.fog : null) ?? (this._rwExterior?.taken ? this._rwExterior.fogColor : null));
    gl.uniform3fv(P.zenith, sky.zenith); gl.uniform3fv(P.horizon, sky.horizon);
    gl.uniform1f(P.has, street ? 1 : 0);
    gl.uniform2f(P.scale, street ? t.w / t.allocW : 1, street ? t.h / t.allocH : 1);
    gl.uniform1i(P.view, 0);
    this._bindTex0(street ? t.tex : null);   // unit 0 through its helper
    this._bindVao(this._rwEmptyVao ??= gl.createVertexArray());
    gl.disable(gl.DEPTH_TEST);   // the background: no depth of its own - the room draws over it
    gl.disable(gl.CULL_FACE);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.stats.draws++;
    gl.enable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    this._bindTex0(null);   // the view out is never left on a unit: its next pass draws into it
    this._bindVao(null);
    rw.live = street;
  }

  /** RW1: the background's program, built on the first interior that wants it. */
  _rwBgProgram() {
    const p = this._buildProgram(VIEW_BG_VS, VIEW_BG_FS), gl = this.gl;
    const u = (n) => gl.getUniformLocation(p, n);
    return { p, rect: u('uRect'), view: u('uView'), scale: u('uViewScale'), has: u('uHasView'), rayX: u('uRayX'), rayY: u('uRayY'), rayZ: u('uRayZ'), zenith: u('uZenith'), horizon: u('uHorizon') };
  }

  /** RW1: the rectangle (NDC) the last watched frame's glass and cutout holes covered, and whether any of it was a
   *  hole - then forgotten. Null when it met none. */
  takeGlassRect() {
    const a = this._rwAcc;
    // the frame's panes are the next view out's - the two lists trade places, nothing is minted
    if (a) { const kept = this._rwPanes; this._rwPanes = a.panes; this._rwPaneN = a.n ? a.np : 0; a.panes = kept; a.np = 0; }
    if (!a || !a.n) { if (a) a.holes = false; return null; }
    const out = { rect: [a.rect[0], a.rect[1], a.rect[2], a.rect[3]], holes: a.holes };
    a.n = 0; a.holes = false; a.rect[0] = 1; a.rect[1] = 1; a.rect[2] = -1; a.rect[3] = -1;
    return out;
  }

  /** RW1: one sub-mesh's window mode and its picture's cutout, sent only when they change (two uniforms, shadowed per
   *  installed program), and - in a watched frame - its glass measured. */
  _rwSubMesh(sm, modelMatrix, mesh = null) {
    const L = this.rwLocs;
    if (!L) return;
    const gl = this.gl, rw = this._rw;
    const kind = sm._evWin ?? GLASS_NONE, cut = sm._evCut ? 1 : 0;
    const mode = rw && kind !== GLASS_NONE ? winModeFor(kind, rw.rooms, rw.live) : 0;
    if (mode === 1) this._rwRoomLight();
    else if (mode === 3 && this._rwRectUp !== rw.rectGen) { gl.uniform4fv(L.rect, rw.rect); this._rwRectUp = rw.rectGen; }
    if (mode !== this._rwModeUp) { gl.uniform1f(L.mode, mode); this._rwModeUp = mode; }
    if (cut !== this._rwCutUp) { gl.uniform1f(L.cut, cut); this._rwCutUp = cut; }
    if (rw?.watch && (kind !== GLASS_NONE || cut)) this._rwWatch(sm, modelMatrix, !!cut, mesh);
  }

  /** RW1: the rooms' light for this frame's window style and ambient (realWindows.js roomLightFor), sent once per
   *  change on the installed program. */
  _rwRoomLight() {
    const e = this._windowEmission, a = this._ambient;
    if (this._rwLightE === e && this._rwLightA === a) return;
    this._rwLightE = e; this._rwLightA = a;
    const l = roomLightFor(e, a), L = this.rwLocs, gl = this.gl;
    const lamp = this._c3(l.lamp, this._decA);
    gl.uniform4f(L.lamp, lamp[0], lamp[1], lamp[2], l.night);
    gl.uniform3fv(L.day, this._c3(l.day, this._decB));
  }

  /** RW1: a glass or cutout sub-mesh in a watched frame - its spheres (a static batch's pieces, one a model, or the
   *  sub-mesh's own) through the frame's view-projection, into the rectangle the next view out is cropped to. */
  _rwWatch(sm, m, holes, mesh = null) {
    const a = this._rwAcc, pv = this._rwPv;
    if (!a || !pv) return;
    const n0 = a.n;
    const s = sm.pieces ?? sm._bounds;
    const sc = Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10]));
    const q = (this._rwQ ??= [0, 0, 0, 0]);
    for (let i = 0; i + 3 < (s ? s.length : 4); i += 4) {
      let r;
      if (s) {
        const x = s[i], y = s[i + 1], z = s[i + 2];
        r = sphereNdcRect(pv, m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], s[i + 3] * sc, q);
      } else { q[0] = -1; q[1] = -1; q[2] = 1; q[3] = 1; r = q; }   // no bounds: all of the screen
      if (!r) continue;
      if (r[0] < a.rect[0]) a.rect[0] = r[0]; if (r[1] < a.rect[1]) a.rect[1] = r[1];
      if (r[2] > a.rect[2]) a.rect[2] = r[2]; if (r[3] > a.rect[3]) a.rect[3] = r[3];
      a.n++;
      if (holes) a.holes = true;
    }
    // a sub-mesh on screen is kept for the view out's pane depth - its VAO, its range and its matrix
    if (a.n > n0 && mesh?.vao && a.np < VIEW_PANES_MAX) {
      const p = (a.panes[a.np] ??= { vao: null, start: 0, count: 0, m: new Float32Array(16) });
      p.vao = mesh.vao; p.start = sm.startIndex; p.count = sm.primitiveCount * 3; p.m.set(m);
      a.np++;
    }
  }

  /** RW1: AN INTERIOR'S GLASS, DECLARED - the one door for a room that is not ARENA2's own (the caravan's, a mod's)
   *  and for the data pipeline's detected glass (realWindows.js interiorGlassMask). `color32` is a mask in the
   *  emission maps' shape: white texels are glass. It rides the emission unit where the record has no emission map
   *  of its own and is never an emission (the glass wears no window style); in an interior frame with the view out
   *  live, its texels are cut to the street. A record that already has an emission map (a window of DFU's table) is
   *  glass already - nothing is declared, and null answers. Freed by evictEmissionTexture, under the same `e:` key. */
  uploadGlassMask(archive, record, color32, opts = {}) {
    const key = `${archive}_${record}`;
    if (this.glassMasks.has(key)) { this._uploadSink?.(true, key); return this.glassMasks.get(key); }
    if (this.emissionTextures.has(key)) return null;
    const tex = this.uploadEmissionTexture(archive, record, color32, { replacement: !!opts.replacement });   // the one mask door: its chain, its sampling, its sink
    this.emissionTextures.delete(key);
    this.emissionWhite.delete(key);
    this.windowMasks.delete(key);
    this.glassMasks.set(key, tex);
    this._texGen++;   // a sub-mesh stamped before the declaration looks again
    return tex;
  }

  /** RW1: back to the end of a mesh's sub-meshes - the window mode and the cutout off again, so no other pass that
   *  draws on the mesh program inherits either. */
  _rwRest() {
    const L = this.rwLocs;
    if (!L) return;
    if (this._rwModeUp !== 0) { this.gl.uniform1f(L.mode, 0); this._rwModeUp = 0; }
    if (this._rwCutUp !== 0) { this.gl.uniform1f(L.cut, 0); this._rwCutUp = 0; }
  }

  /** Active window style emission (windowEmissionRGB output). */
  setWindowEmission(rgb) {
    this._windowEmission = rgb;
  }

  /** the second directional term - the masser's key light. Takes
   *  moonlightTerm's output or null; null (day, classic sky, indoors)
   *  zeroes the scale and every shader's moon term is a no-op. */
  setMoonlight(moon) {
    this._frameStamp++;   // LA-COST1: the moon rides the billboard's tint, the decal's and the character's terms and the terrain's
    if (!moon) { this._moonScale = 0; return; }
    this._moonScale = moon.scale;
    this._moonDir[0] = moon.dir[0]; this._moonDir[1] = moon.dir[1]; this._moonDir[2] = moon.dir[2];
    this._moonColor[0] = moon.color[0]; this._moonColor[1] = moon.color[1]; this._moonColor[2] = moon.color[2];
  }

  /**
   * The third directional term, off in every pass but one: DFU's automap beacons are lit by three directional lights
   * where the world has two (sun and masser), and folding the back light into either would be a departure.
   */
  setThirdLight(light) {
    if (!light) { this._light3Scale = 0; return; }
    this._light3Scale = light.scale;
    this._light3Dir[0] = light.dir[0]; this._light3Dir[1] = light.dir[1]; this._light3Dir[2] = light.dir[2];
    this._light3Color[0] = light.color[0]; this._light3Color[1] = light.color[1];
    this._light3Color[2] = light.color[2];
  }

  /** The frame's key-light direction (the direction TOWARD the light).
   *  beginFrame takes it as an argument; this is for a pass that has to
   *  change it BETWEEN draws - see uploadLighting. */
  setLightDir(dir) {
    this._lightDir = dir;
    this._frameStamp++;   // PERF3: a pass that moves the light between draws re-uploads the terrain block too
  }

  /**
   * Push the directional lighting to the mesh program NOW. beginFrame is
   * normally the only uploader - the setters merely shadow - but the
   * automap's beacon group is LIT where the geometry group drawn just
   * before it is not (DaggerfallAutomap.shader has no light term at all;
   * the three automap lights carry `cullingMask = 1 << layerAutomap` and
   * reach only the Standard-material beacons), and both are draws inside
   * ONE panelFrame. Same immediate-upload seam setClipY and
   * setAutomapWater already have, for the same reason.
   */
  uploadLighting() {
    const gl = this.gl;
    this._use(this.program);
    gl.uniform3fv(this.uLightDir, this._lightDir);
    gl.uniform3fv(this.uAmbient, this._c3(this._ambient));
    this._uploadTrilight();
    gl.uniform1f(this.uSunScale, this._sunScale);
    gl.uniform3fv(this.uSunColor, this._c3(this._sunColor));
    gl.uniform3fv(this.uMoonDir, this._moonDir);
    gl.uniform1f(this.uMoonScale, this._moonScale);
    gl.uniform3fv(this.uMoonColor, this._c3(this._moonColor));
    gl.uniform3fv(this.uLight3Dir, this._light3Dir);
    gl.uniform1f(this.uLight3Scale, this._light3Scale);
    gl.uniform3fv(this.uLight3Color, this._c3(this._light3Color));
  }

  /** Time-of-day lighting: ambient color, sun scale, sun color. LA-AUDIT C2: kept, not copied (setPointLights'). */
  setLighting(ambient, sunScale, sunColor, trilight = null) {
    this._ambient = ambient;
    this._sunScale = sunScale;
    if (sunColor) this._sunColor = sunColor;
    this._clockLit = true;
    this.setAmbientTrilight(trilight);   // every other caller's light is Flat, so a dungeon's trilight cannot outlive the dungeon; and it moves the stamp, for the ambient and the sun above too
  }

  /** RenderSettings.ambientMode = Trilight with its three colours (FoggyDungeonsMod.cs:106-112), on
   *  the mesh program - walls, floors, the dungeon's models; a billboard's normal faces the camera and takes
   *  the equator, which is `setLighting`'s ambient (the caller hands the equator there). null is Flat again. */
  setAmbientTrilight(tri) {
    this._ambientTri = tri ? { sky: new Float32Array(tri.sky), ground: new Float32Array(tri.ground) } : null;
    this._frameStamp++;   // LA-COST1: the decal's block takes the trilight (BLOOD AUDIT 5)
  }
  _uploadTrilight() {
    const gl = this.gl;
    const tri = this._ambientTri;
    gl.uniform1f(this.uTrilight, tri ? 1 : 0);
    if (tri) { gl.uniform3fv(this.uAmbientSky, this._c3(tri.sky)); gl.uniform3fv(this.uAmbientGround, this._c3(tri.ground)); }
  }

  /** Distance fog for every world pass. mode 'off'|'linear'|'exp'|'exp2'
   *  (DS1: 'exp2' is Unity's ExponentialSquared, exp(-(density*d)^2) -
   *  Dynamic Skies ships its overcast, rainy and snowy fog in it). LA-AUDIT C2: `color` kept, not copied (setPointLights'). */
  /**
   * THE FOCUS the fog and the sun's cascades measure from - the travel view's
   * traveller, or null for the camera (render/fogGlsl.js FOCUS_GLSL). A FRAME'S (AUDIT TV B1): the host sets it every
   * frame BEFORE beginFrame (whose lane replay and sun maps read it), and a beginFrame no setFocus came before clears it;
   * it moves the frame stamp like the fog, so every block that carries it is re-sent.
   * @param {number[]|null} p
   */
  setFocus(p, wide = true) {
    this._focusArmed = true;   // AUDIT TV B1: this frame's
    this._focusWide = !!p && !!wide;   // AUDIT DEEP2 D7
    const f = this._focus;
    if (p) { f[0] = p[0]; f[1] = p[1]; f[2] = p[2]; f[3] = 1; }
    else if (f[3] === 0) return;
    else f.fill(0);
    this._frameStamp++;   // LA-COST1
  }
  /** the point the sun's cascades stand about - the focus while set, the camera otherwise. */
  _shadowEye() { return this._focus[3] > 0.5 ? this._focus.subarray(0, 3) : this._camPos; }

  /** RW1 (AUDIT): the fog's colour alone, its law as it stands - the view out's street re-lit by the clock. */
  setFogColor(color) { if (color) { this._fogColor = color; this._frameStamp++; } }

  setFog(mode, density, start, end, color) {
    this._fogMode = mode === 'linear' ? 1 : mode === 'exp' ? 2 : mode === 'exp2' ? 3 : 0;
    this._fogDensity = density;
    this._fogRange[0] = start;
    this._fogRange[1] = end;
    if (color) this._fogColor = color;
    this._frameStamp++;   // LA-COST1: the fog, and the lane's in-scatter gain folded with it, ride every frame block
  }

  /** DW-C: Iliac Puddle No More's distance fog for this frame - the twenty
   *  floats world/deepWater/deepWaterLook.js distanceFogUniforms packs, or null for
   *  none. After beginFrame, which clears it: it is a frame's.
   *
   *  (found by the audit of Nerd-Garden-Co's "a deep audit on the enhanced lighting system"): UNDER THE SEA,
   *  THE BUILDINGS HAD NO FOG. The mesh program takes its fog from beginFrame alone - and beginFrame CLEARS this (a
   *  frame's, as the deck is) and the world host sets it after, from the frame's own camera (beginDeepWatersFrame).
   *  The terrain, the flats and the rigs upload their fog at their draws, so they wore the sea's murk; every building,
   *  wall and model drew clear through it, a town standing sharp in the fog it was sunk in. So it goes to the mesh
   *  program here, at once - setClipY's seam, for the same reason (a value set after beginFrame that the mesh must
   *  see this frame) - and the stamp moves for the four blocks that carry it. */
  setWaterFog(u) {
    if (u) this._dwFog.set(u);
    else this._dwFog[0] = 0;
    this._frameStamp++;   // LA-COST1
    const loc = this._solidFog?.dwFog;   // null where the mesh program never reads it; a bare prototype has no table
    if (loc) { this._use(this.program); this.gl.uniform4fv(loc, this._dwFog); }
  }

  /** FAR-SEA1: the far ring's haze on the sea, for this frame's water - `hold` (render/farRing.js RING_HAZE_HOLD) and
   *  the sea's height in the scene; null for none (the world's fog alone, every water). After beginFrame, which clears
   *  it: the host sets it on a frame it draws the ring. AUDIT FAR-SEA1 P3: no rim - it never reaches the streamed sea
   *  (render/horizonHaze.js). A panel bracket keeps it (H1). */
  setSeaHaze(hold, seaY = 0) {
    if (hold == null) { this._seaHaze[0] = 0; return; }
    this._seaHaze[0] = hold; this._seaHaze[1] = seaY;
  }

  /** DW-F: the water column's share for this frame's flats - COLUMN_GLSL's
   *  frame ({seaY, topColor, topVision, surfaceScroll, surfaceTexture,
   *  origin}), or null for none. After beginFrame, which clears it. A batch
   *  takes it only when it is flagged `dwColumn` (the host's: a flat
   *  standing in a carved sea's column, which the mod's top covers by the
   *  depth texture it reads). */
  setWaterColumn(c) { this._dwColumn = c ?? null; this._frameStamp++; }   // the column rides the billboard block

  _uploadFog(prog) {
    const gl = this.gl;
    gl.uniform3fv(prog.fogColor, this._fogColor);
    gl.uniform1i(prog.fogMode, this._fogMode);
    gl.uniform1f(prog.fogDensity, this._fogDensity);
    gl.uniform2fv(prog.fogRange, this._fogRange);
    gl.uniform3fv(prog.camPos, this._camPos);
    if (prog.focus) gl.uniform4fv(prog.focus, this._focus);   // w 0 (no travel view) reads as the camera in the shader
    if (prog.dwFog) gl.uniform4fv(prog.dwFog, this._dwFog);   // DW-C: the sea's distance fog (off is [0].x = 0)
    if (prog.clipY) gl.uniform1f(prog.clipY, this._clipY);   // A1: only the mesh shader carries the slice
    if (prog.amMode) gl.uniform1f(prog.amMode, this._automapMode);   // A2: and the automap presentation
    if (prog.amWaterLevel) gl.uniform1f(prog.amWaterLevel, this._automapWaterLevel);   // c2/S6: with its water tint
    if (prog.amWaterColor) gl.uniform4fv(prog.amWaterColor, this._automapWaterColor);
  }

  /** A1: the automap slice plane - fragments of the SOLID mesh pass
   *  above this world-space Y discard (the global _SclicingPositionY,
   *  Automap.cs:1296-1303). 1e9 = off; the automap window sets
   *  playerY + eye height + bias and restores off after its pass.
   *  Uploads IMMEDIATELY when the solid program exists: fog uniforms
   *  otherwise ride beginFrame alone, and the window must lift the
   *  slice MID-pass for the beacon draws (the arrow is never sliced,
   *  A1 review). drawMesh binds this.program per call, so touching
   *  the binding here is safe. */
  setClipY(y) {
    this._clipY = y ?? 1e9;
    if (this._solidFog?.clipY) {
      const gl = this.gl;
      this._use(this.program);
      gl.uniform1f(this._solidFog.clipY, this._clipY);
    }
  }

  /** the share of the next meshes' fragments kept (1 = whole), uploaded at once - the boats'
   *  pool sets it about a fading ship's draws and puts it back to 1 after them. */
  setDissolve(v) {
    const k = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 1));
    if (k === (this._dissolve ?? 1)) return;
    this._dissolve = k;
    if (this.uDissolveCut) {
      this._use(this.program);
      this.gl.uniform1f(this.uDissolveCut, 1 - k);   // the share CUT: nought, a uniform's own start, is whole
    }
  }

  /**
   * A2 + c2/S6: the automap presentation mode for the SOLID mesh pass -
   * one of AUTOMAP_MODE. Immediate upload, same reason as setClipY: the
   * automap window flips it between draw groups MID-pass.
   *
   * THE MODE IS THE QUEUE, so this setter owns the blend flip too, and
   * that is not a convenience - it is the only way the two cannot drift.
   * DaggerfallAutomap.shader puts the below-slice pass in
   * `Queue = Geometry / RenderType = Opaque` (no Blend line at all) and
   * the above-slice pass in `Queue = Transparent` under
   * `Blend SrcAlpha OneMinusSrcAlpha` with `ZWrite On` and BlendOp Add.
   * ZWrite ON with NO sorting is deliberate on DFU's part: the
   * order-dependent artifacts of the transparent map ARE the classic
   * look, not a bug for a port to fix.
   */
  setAutomapMode(m) {
    this._automapMode = m ?? 0;
    const gl = this.gl;
    if (this._solidFog?.amMode) {
      this._use(this.program);
      gl.uniform1f(this._solidFog.amMode, this._automapMode);
    }
    if (this._automapMode >= AUTOMAP_MODE.ABOVE_TRANSPARENT_COLOUR) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    } else {
      gl.disable(gl.BLEND);
    }
    gl.depthMask(true);   // ZWrite On in BOTH passes - the transparent group still writes depth
  }

  /**
   * The automap water tint, set per block by AddWater and read by every automap fragment. `level` null is a dry block
   * (the shader's -10000 default). Immediate upload, since the draw loop changes it between blocks inside one pass.
   */
  setAutomapWater(level, rgba = null) {
    this._automapWaterLevel = level ?? AUTOMAP_NO_WATER;
    if (rgba) this._automapWaterColor.set(rgba);
    const f = this._solidFog;
    if (!f?.amWaterLevel && !f?.amWaterColor) return;
    const gl = this.gl;
    this._use(this.program);
    if (f.amWaterLevel) gl.uniform1f(f.amWaterLevel, this._automapWaterLevel);
    if (f.amWaterColor) gl.uniform4fv(f.amWaterColor, this._automapWaterColor);
  }

  /** Scene-space point lights as flat vec4s [x,y,z,range], max 16.
   *  `colors` is the optional per-light channel - flat vec3s of
   *  colour x intensity in the SAME order as `data` (AddLight's second
   *  switch, interiorLightProperties). Absent, every light wears the
   *  shared `color` - the exterior lantern path, unchanged.
   *  C2: the arrays are KEPT, not copied, and the lane's frame blocks read them when the stamp moves,
   *  so a host that writes one in place mid-frame must hand it here again - as every host does, with a fresh array. */
  setPointLights(data, color, colors = null) {
    const n = this.maxPointLights;   // EL1: the installed set's cap
    // NGC-T1: the carried mask is a property of the composed array, and `subarray` returns a fresh view without it -
    // so it is lifted FIRST, and cut to the same cap
    // LIGHT-ID: and the identities its composer packed beside each light (render/lightId.js), for the shadow pass - lifted
    // and cut as the mask is; an anonymous list (none) names its lights by their places, as the pass always had
    const ids = lightIdsOf(data);
    this._pointIds = ids ? ids.subarray(0, n) : null;
    const carried = data.carried ?? null;
    this._pointCarried = carried ? carried.subarray(0, n) : null;
    this._pointLights = data.subarray ? data.subarray(0, n * 4) : data;
    if (color) this._pointColor = color;
    this._pointColors = colors ? (colors.subarray ? colors.subarray(0, n * 3) : colors) : null;
    this._pointColorGen++;   // LA-COST1: the colours' decode is due again (the memo in _pointColorData)
    this._frameStamp++;      // LA-COST1: and every frame block carries the lights
  }

  /** THE LIGHTNING FLASH - Dynamic Skies' LightningFlash point light
   *  (a Unity point light over the player, colour x intensity, range
   *  500..1000, on for a fifth of a second). Takes {x, y, z, range,
   *  color} or null (off, which is every frame the storm is quiet).
   *  Called AFTER setPointLights on the frame - it composes the flash
   *  into the arrays that call just stored, as their FIRST entry, so
   *  the host's own lanterns, candle and torch keep their order behind
   *  it under the same cap of sixteen; the next setPointLights, on this
   *  host or any modal frame, stores its own arrays and the flash is
   *  gone with them - no per-frame state outlives the frame. */
  setFlashLight(light) {
    this._flashLight = light ?? null;
    if (!light) return;
    const data = this._pointLights, colors = this._pointColors, f = light;
    const keep = Math.min(this.maxPointLights - 1, Math.floor(data.length / 4));   // EL1: one slot under the installed cap
    const out = this._flashLightScratch;
    packLight(out, 0, f);   // LIGHT-ID: the flash into the list through the one seam (its range is past every caster's)
    out.set(data.subarray ? data.subarray(0, keep * 4) : data.slice(0, keep * 4), 4);
    this._pointLights = out.subarray(0, (keep + 1) * 4);
    // NGC-T1: the mask shifts with the arrays - the flash takes slot 0 unmarked, the hand's light keeps its bit
    if (this._pointCarried) {
      const m = this._flashCarriedScratch;
      m[0] = 0; m.set(this._pointCarried.subarray(0, keep), 1);
      this._pointCarried = m.subarray(0, keep + 1);
    }
    // LIGHT-ID: the identities shift with them, the flash's own in slot 0 - an anonymous list's stay none
    if (this._pointIds) {
      const m = out.ids;
      m.set(this._pointIds.subarray(0, keep), 1);
      this._pointIds = m.subarray(0, keep + 1);
    }
    const c = this._flashColorScratch;
    c[0] = f.color[0]; c[1] = f.color[1]; c[2] = f.color[2];
    if (colors) {
      c.set(colors.subarray ? colors.subarray(0, keep * 3) : colors.slice(0, keep * 3), 3);
    } else {
      for (let i = 0; i < keep; i++) { c[3 + i * 3] = this._pointColor[0]; c[4 + i * 3] = this._pointColor[1]; c[5 + i * 3] = this._pointColor[2]; }
    }
    this._pointColors = c.subarray(0, (keep + 1) * 3);
    this._pointColorGen++;   // LA-COST1: the flash's colour first - the memo's decode is due again (the scratch is written in place)
    this._frameStamp++;      // LA-COST1
  }

  /** the vec3 array a frame uploads - the host's per-light colours
   *  when given, else the shared colour splatted across the count.
   *
   *  (Nerd-Garden-Co: "a deep audit on the enhanced lighting system ... performance improvements"): DECODED
   *  ONCE PER CHANGE. On the lane every program's upload decoded the whole list again - three Math.pow a light, 144 for
   *  forty-eight - at beginFrame, every terrain block, and every billboard, decal and character call: an interior's
   *  eight flat calls and a hung weapon's decal each paid it for the array the frame had set once. The decode is kept
   *  (`_pointColorDec`, which it always wrote) under the colours' generation, which setPointLights, setFlashLight and
   *  setLightingLane move, and the lane it was decoded by; a later ask for no more lights than were decoded takes the
   *  prefix, as a light's colour decodes alone. The borrows (the studio, the viewmodel) swap the positions and never
   *  the colours, so they need no word here. */
  _pointColorData(count, raw = false) {
    const lane = this._lane;
    if (lane && !raw && this._pointColorDecGen === this._pointColorGen && this._pointColorDecLane === lane && this._pointColorDecCount >= count) {
      return this._pointColorDec.subarray(0, count * 3);   // the memo - decodeN's own view of the same buffer
    }
    let out;
    if (this._pointColors) out = count * 3 < this._pointColors.length ? this._pointColors.subarray(0, count * 3) : this._pointColors;   // AUDIT-EL F3: cut to the program's slots
    else {
      const s = this._pointColorScratch;
      for (let i = 0; i < count * 3; i += 3) {
        s[i] = this._pointColor[0]; s[i + 1] = this._pointColor[1]; s[i + 2] = this._pointColor[2];
      }
      out = s.subarray(0, count * 3);
    }
    if (!lane || raw) return out;   // `raw` for a classic-space program under the lane (the water)
    const dec = lane.decodeN(out, this._pointColorDec, count);   // linear for the lane
    this._pointColorDecGen = this._pointColorGen; this._pointColorDecLane = lane; this._pointColorDecCount = count;   // LA-COST1
    return dec;
  }

  /**
   * (Nerd-Garden-Co: "The classic sprite should react to
   * lighting (first person)"): THE LIGHT A FLAT WOULD TAKE AT A POINT.
   *
   * The first-person sprites are screen quads, so nothing in the world
   * pass ever touched them - a torch hand, a weapon and a pair of
   * casting hands drew at full albedo in a pitch-black dungeon while
   * every flat in the room went dark around them. DFU has the SEAM for
   * this and leaves it white: `FPSWeapon.Tint` (FPSWeapon.cs:108) is
   * passed to the draw (:182) and nothing in DFU core ever writes it -
   * it is the First-Person Lighting mod's channel. This is the port
   * writing it, off the light the scene's own flats take.
   *
   * IT IS THE BILLBOARD SHADER'S COMPOSITION, not a second lighting
   * model: the tint (ambient plus the moon's Lambert-average half), the
   * sun's half, every point light with the SAME squared-linear falloff
   * to its range, and the indirect term - the four terms of the flat
   * program's `lit` (the `uTint + uBBSun + pointAcc + iAtt * iAtt *
   * uIndirectColor` above), with no normal, because a flat has none and
   * a screen sprite has less than none.
   *
   * TWO THINGS ARE DELIBERATELY NOT IN IT.
   *  - THE CLOUD SHADOW. `cloudShadowAt` is a shader function over a
   *    shadow map; sampling it here would mean reading a texture back.
   *    So a cloud passing over darkens the land and not the hand, and
   *    that is a recorded departure rather than an oversight.
   *  - THE LANE'S DECODE. Every uniform above goes up through `_c3`,
   *    which linearises under the enhanced-lighting lane; this answer
   *    does NOT, because a screen quad is drawn by the 2D pass AFTER
   *    the lane's composite has resolved the frame to display space
   *    (`_compositeAir` on the first screen draw). Tinting in the space
   *    the 2D pass paints in is the same choice the water's own classic
   *    -space read makes (`_pointColorData(count, true)`).
   *
   * A clockless scene (no `setLighting` yet - the test room, a probe)
   * has no light to answer with and gets white, which is exactly what
   * the flats get there.
   *
   * @param {number[]|null} pos scene-space point; the camera by default,
   *        which is where a first-person sprite is
   * @returns {number[]} [r, g, b], each at or above FLAT_LIGHT_FLOOR
   */
  flatLightAt(pos = null, floor = FLAT_LIGHT_FLOOR) {
    if (!this._clockLit) return [1, 1, 1];
    const p = pos ?? this._camPos;
    const am = this._ambient, mc = this._moonColor, sc = this._sunColor;
    const out = [
      am[0] + mc[0] * this._moonScale * 0.5 + sc[0] * this._sunScale * 0.5,
      am[1] + mc[1] * this._moonScale * 0.5 + sc[1] * this._sunScale * 0.5,
      am[2] + mc[2] * this._moonScale * 0.5 + sc[2] * this._sunScale * 0.5,
    ];
    const count = this._pointLights.length >> 2;
    if (count > 0) {
      const colors = this._pointColorData(count, true);   // the classic-space read, as the water takes
      for (let i = 0; i < count; i++) {
        const dx = this._pointLights[i * 4] - p[0];
        const dy = this._pointLights[i * 4 + 1] - p[1];
        const dz = this._pointLights[i * 4 + 2] - p[2];
        const range = this._pointLights[i * 4 + 3];
        if (!(range > 0)) continue;
        const att = Math.max(0, Math.min(1, 1 - Math.hypot(dx, dy, dz) / range));
        const a2 = att * att;
        if (a2 <= 0) continue;
        out[0] += a2 * colors[i * 3]; out[1] += a2 * colors[i * 3 + 1]; out[2] += a2 * colors[i * 3 + 2];
      }
    }
    const iRange = this._indirect[3];
    if (iRange > 0) {
      const iAtt = Math.max(0, Math.min(1, 1 - Math.hypot(
        this._indirect[0] - p[0], this._indirect[1] - p[1], this._indirect[2] - p[2]) / iRange));
      const i2 = iAtt * iAtt;
      out[0] += i2 * this._indirectColor[0];
      out[1] += i2 * this._indirectColor[1];
      out[2] += i2 * this._indirectColor[2];
    }
    for (let i = 0; i < 3; i++) out[i] = Math.max(floor, Math.min(1, out[i]));
    return out;
  }

  /** R12: the player-following indirect point light (SunlightRig's
   *  IndirectLight). scaledColor = prefab color x intensity x the
   *  daylight scale; pass zeros (or range 0) to disable. */
  setIndirectLight(pos, range, scaledColor) {
    this._indirect[0] = pos[0]; this._indirect[1] = pos[1]; this._indirect[2] = pos[2];
    this._indirect[3] = range;
    this._indirectColor = scaledColor;
    this._frameStamp++;   // LA-COST1: every frame block carries the indirect light
  }

  /** Upload an emission mask for (archive, record): a getWindowColors32
   *  window mask, a spectral glow, or - with { white: true } - the
   *  ALBEDO of an auto-emissive record, which wears no window tint
   *  (MaterialReader.cs:448-453, EmissionColor = Color.white). */
  uploadEmissionTexture(archive, record, color32, opts = {}) {
    // an emission map keys with its albedo's sampler (render/meshAlpha.js samplerKey) - the sub-mesh finds both
    // under the one resolved key, and both are sampled alike (the shader subtracts one from the other)
    const key = `${archive}_${record}${opts.sampler ? samplerKey(opts.sampler) : ''}`;
    this._uploadSink?.(true, key);   // FIELD BUGS hit or miss, as uploadTexture's
    if (opts.white) this.emissionWhite.add(key);
    if (opts.window) (this.windowMasks ??= new Set()).add(key);   // RW1: DFU's window mask - the rooms' glass outdoors, the street's indoors
    if (this.emissionTextures.has(key)) return this.emissionTextures.get(key);
    const gl = this.gl;
    const tex = gl.createTexture();
    this._activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    this._forgetTextureShadows();   // an upload owns unit 1 and leaves it ACTIVE - no shadow may speak past it (through the one home, like the other six)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(
      gl.TEXTURE_2D, 0, gl.RGBA, color32.width, color32.height, 0,
      gl.RGBA, gl.UNSIGNED_BYTE, color32Bytes(color32, `uploadEmissionTexture(${archive}, ${record})`)   // AUDIT 19 F7: the view, not its buffer; named when the shape is wrong
    );
    const own = opts.sampler ? samplerParams(gl, opts.sampler, true) : null;   // its albedo's own sampling
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, own ? own.wrapS : gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, own ? own.wrapT : gl.REPEAT);
    // REVIEW: the emission map carries the same chain as the
    // albedo (TextureReader.cs:316/:328/:340 new Texture2D(..., MipMaps),
    // :306 reuses the mipped albedo) and is point-sampled over it
    // (MaterialReader.cs:448/:104). The shader subtracts one from the
    // other (:108-109): both samples must come from the same mip level.
    gl.generateMipmap?.(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, own ? own.min : (gl.NEAREST_MIPMAP_NEAREST ?? gl.NEAREST));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, own ? own.mag : gl.NEAREST);
    if (opts.replacement) { if (tex) this._replacements.add(tex); }   // AUDIT RETRO1 A4: a replacement albedo's map - neither is capped (J7: a lost context's null is no key)
    else if (!this._retroMips) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 0);   // RETRO1: the albedo's cap, so both samples still come from one level
    this._activeTexture(gl.TEXTURE0);
    this.emissionTextures.set(key, tex);
    this._texGen++;   // cached sub-mesh lookups refresh
    return tex;
  }

  /** an arena with room for `quads` - the first whose free ranges hold them (first fit), else a new one of
   *  BB_ARENA_QUADS, or of `quads` where one batch is bigger - with the range taken (its first quad `taken`). The new
   *  arena's VAO is a batch's own, attribute for attribute; its indices are every quad's six, written once. */
  _bbArenaFor(quads, key = null) {
    // A RECORD'S BATCHES TOGETHER. The main pass draws its flats sorted by texture key (billboardKey.js
    // sortByKey) - one key's batches in a run - so a batch goes first to the arena its key's last batch went to: a run
    // stays in one arena, and the pass binds where the key changes anyway. Then the first fit anywhere, then a new arena.
    if (this._bbArenaOfKey.size > BB_ARENA_HOMES_MAX) this._bbArenaOfKey.clear();   // AUDIT PERF-ARENA A5: a hint, never a law - and a key a doll (remotePlayers' doll_N) mints for good
    const home = key != null ? this._bbArenaOfKey.get(key) : undefined;
    if (home) {
      const at = arenaTake(home.free, quads);
      if (at >= 0) { home.taken = at; return home; }
    }
    for (const a of this._bbArenas) {
      if (a === home) continue;
      const at = arenaTake(a.free, quads);
      if (at >= 0) { a.taken = at; if (key != null) this._bbArenaOfKey.set(key, a); return a; }
    }
    const last = this._bbArenas.length ? this._bbArenas[this._bbArenas.length - 1].cap : 0;
    const gl = this.gl, cap = Math.max(last ? Math.min(BB_ARENA_MAX_QUADS, last * 2) : BB_ARENA_QUADS, quads);   // each arena twice the last
    const ib = this._bbArenaIndices(cap);   // AUDIT PERF-ARENA A4: the arenas' one index buffer, grown to this arena first
    const vao = gl.createVertexArray();
    this._bindVao(vao);
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, cap * BB_QUAD_VERT_BYTES, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    this._bindVao(null);
    const a = { vao, vb, cap, free: [0, cap], taken: 0 };
    this._bbArenas.push(a);
    a.taken = arenaTake(a.free, quads);
    if (key != null) this._bbArenaOfKey.set(key, a);
    return a;
  }

  /**
   * AUDIT PERF-ARENA A4 : ONE INDEX BUFFER FOR EVERY ARENA. Quad q's six indices (b, b+2, b+1, b, b+3, b+2
   * from its first corner b = 4q) are the same in every arena, so a smaller arena reads a prefix of a larger one's - and
   * each arena uploaded its own copy: 6.3 MB of GPU memory an arena of the most, and ~6 ms of the frame that opened it
   * filling the array (a streamed walk at Knightstale's density opened fourteen, ten of the most). The arenas share one
   * now, as large as the largest; an arena larger than it grows it - the new buffer is filled once, bound into every
   * standing arena's array (an element buffer is the bound array's state) and the old one let go. A deleted arena takes
   * nothing with it. The same indices at the same offsets: the same triangles.
   */
  _bbArenaIndices(cap) {
    const had = this._bbIndex;
    if (had && had.cap >= cap) return had.ib;
    const gl = this.gl;
    const indices = new Uint32Array(cap * 6);
    for (let q = 0; q < cap; q++) {
      const b = q * 4, io = q * 6;
      indices[io] = b; indices[io + 1] = b + 2; indices[io + 2] = b + 1;
      indices[io + 3] = b; indices[io + 4] = b + 3; indices[io + 5] = b + 2;
    }
    const ib = gl.createBuffer();
    this._bindVao(null);   // STRAY ARRAY STATE: the upload's bind goes to no arena's array
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    for (const a of this._bbArenas) { this._bindVao(a.vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); }
    this._bindVao(null);
    if (had) gl.deleteBuffer(had.ib);
    this._bbIndex = { ib, cap };
    return ib;
  }

  /**
   * One batch = all billboards of one (archive, record): 4 verts per flat
   * (center xyz + corner offsets in -0.5..0.5), indexed quads. Positions are
   * the billboard BASE; the shader lifts by half height (AlignToBase).
   *
   * @param {number} archive
   * @param {number} record
   * @param {{w: number, h: number}} size
   * @param {number[][]} centers   one [x, y, z] per flat, the BASE
   * @returns {import('./contract.js').BillboardBatch}
   */
  createBillboardBatch(archive, record, size, centers, { dynamic = false, scales = null } = {}) {
    const gl = this.gl;
    const count = centers.length;
    const verts = new Float32Array(count * 4 * 5);
    const indices = new Uint32Array(count * 6);
    const corners = BB_CORNERS;
    for (let f = 0; f < count; f++) {
      const [cx, cy, cz] = centers[f];
      const fs = scales ? scales[f] : 1;   // a flat's own share of the batch's size, carried on its corner (BB_VS)
      for (let c = 0; c < 4; c++) {
        const o = (f * 4 + c) * 5;
        verts[o] = cx;
        verts[o + 1] = cy;
        verts[o + 2] = cz;
        verts[o + 3] = bbCornerX(corners[c][0], fs);
        verts[o + 4] = corners[c][1];
      }
      const b = f * 4;
      const io = f * 6;
      indices[io] = b;
      indices[io + 1] = b + 2;
      indices[io + 2] = b + 1;
      indices[io + 3] = b;
      indices[io + 4] = b + 3;
      indices[io + 5] = b + 2;
    }

    // a still batch takes a range of an arena's quads - its corners written where the range starts, its
    // indices the arena's own (the same six a quad, written at the arena's birth) - and owns no buffer of its own
    let vao, buffers, arena = null, q0 = 0;
    if (!dynamic && count > 0 && this._bbArenas) {
      arena = this._bbArenaFor(count, `${archive}_${record}`);   // by its record, as the main pass sorts
      q0 = arena.taken;
      vao = arena.vao;
      buffers = [];
      gl.bindBuffer(gl.ARRAY_BUFFER, arena.vb);
      gl.bufferSubData(gl.ARRAY_BUFFER, q0 * BB_QUAD_VERT_BYTES, verts);
    } else {
      vao = gl.createVertexArray();
      this._bindVao(vao);
      const vb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      // a batch whose centres MOVE says so at birth, because the
      // hint is the buffer's and cannot be changed after. Everything else
      // in the tree is still STATIC_DRAW, which is what it is.
      gl.bufferData(gl.ARRAY_BUFFER, verts, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
      const ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      this._bindVao(null);
      buffers = [vb, ib];
    }

    // `frame` is null for a still flat and a frame INDEX for an
    // animated one, which the draw folds into the texture key. Still
    // flats keep the exact key they have always had, so nothing that
    // uploaded through uploadRecord has to change.
    // EL5: the batch's sphere about its origin - the centres' box, plus a
    // flat's own half-diagonal (a flat is drawn about its centre, any facing)
    const bounds = boundsOf(centers.flat());
    bounds[3] += quadHalfDiagonal(size);
    // (two players via Nerd-Garden-Co: "fps issues in the
    // exterior but fine in the interior", "me too my friend.. don't know
    // why. I got a RX6600"): A BATCH IS BORN WITH EVERY FIELD IT WILL EVER
    // CARRY. This literal minted eleven, and the rest arrived later in
    // whatever order a path first touched them - a producer's `_box`,
    // `sway`, `conceal`, `noShadow`, `selfCard`; the shadow record's ten
    // `_sh*` (AUDIT OW5 R4: thirteen - `_shAx`/`_shAy`/`_shAz`, the origin it last saw, doubles born NaN as `_shO*` are);
    // the key's four `_bbKey*` (five, its interned id); the signature's `_shId`; a move's
    // `_shMovedAt`; a gib's `_moveScratch`; a free's `_dead`. Every order is
    // its own hidden class to V8: three by day and five at night in the
    // synthetic town, twelve to fifteen with the game's mix of producers. So every
    // per-flat loop (the draw, its sort, the shadow record, the replay,
    // the static signature) read its batches through polymorphic property
    // lookups. Born with all of them, a batch keeps ONE shape for life.
    // They are born UNDEFINED, not with typed defaults: the readers take
    // undefined for "absent" (`_bbKey == null`, `_shSeen === true`,
    // `_shMovedAt != null`, `_shId ??=`), and nothing in the tree tells a
    // missing field from an undefined one. ALL BUT THREE (the review): the
    // shadow record's origin, `_shOx`/`_shOy`/`_shOz`, is born NaN. V8
    // keeps a field in the representation of the first value it holds,
    // and undefined is not a number - a field born undefined is a TAGGED
    // slot, and every fractional origin recordBillboards writes into it,
    // every batch every frame, was a fresh heap number (~40 bytes a batch
    // a frame, 3,000 flats about 120 KB of young garbage a frame, which
    // the base never made: its fields were born with their first double).
    // Born NaN they are DOUBLE slots, written in place. NaN is never read
    // as a place: every reader asks `_shSeen === true` first, and the
    // static signature folds only batches the record has written. What the
    // frame writes into the rest is Smis, booleans, strings or objects,
    // which need no box (`sway`'s fraction is written once, by the host).
    // A field a batch gains anywhere in src/ belongs here too -
    // test/render/perfextb.test.js sweeps the writes, and weighs the record.
    // (the same players): `_place`, the placements on
    // a grid (bounds.js placementGrid), for a static batch of more than one
    // flat - a pixel-wide wood's sphere reaches every shadow in its pixel,
    // its trees do not. Never for one built dynamic: its centres move.
    // DW-F: `dwColumn`, the host's - one flat standing in a carved sea's column (the water column's share).
    // `_scales`, each flat's own share of the size (a move keeps them); `lptProto`, the host's - the 3D tree a far
    // picture gives way to near the eye; `farH`, the host's - the height MAC1's far-ring rule reads (the classic flat's,
    // which a far picture stands for).
    // the shadow record's `_shAnim` (a flat animating in place, which the lo tier keeps) - a boolean, born
    // undefined as `_shMovedAt` (AUDIT PRE-MERGE 0929 E1: `_shPlacedAt`, the stillness it was once judged by, is gone).
    // `_shIdler`, a flat whose look changed where it stands - a mover for good (shadowPass.js), born undefined.
    // MWNPC5b: `castOnly` - a foe standing in its Morrowind body: the billboard draws nothing, born undefined (MWNPC16: and
    // casts nothing - the body casts its own shape, shadowPass.js recordCharacter).
    return {
      vao, indexCount: count * 6, archive, record, size, buffers, origin: null, frame: null, bounds, _quads: count, _dyn: !!dynamic,
      _arena: arena, _q0: q0, _ibOff: q0 * BB_QUAD_INDEX_BYTES,
      _scales: scales ?? null, lptProto: undefined, farH: undefined,
      _place: count > 1 && !dynamic ? placementGrid(centers) : null,
      _box: undefined, sway: undefined, windfall: undefined, tip: undefined, conceal: undefined, hitFlash: undefined, eliteGlow: undefined, eliteTime: undefined, elitePad: undefined, glint: undefined, dissolve: undefined, crack: undefined, tint: undefined, dye: undefined, noShadow: undefined, selfCard: undefined, _dead: undefined, _moveScratch: undefined, dwColumn: undefined, bloodNDirt: undefined,
      castOnly: undefined,
      _bbKey: undefined, _bbKeyId: undefined, _bbKeyRecord: undefined, _bbKeyFrame: undefined, _bbKeyArchive: undefined,
      _shGen: undefined, _shAx: NaN, _shAy: NaN, _shAz: NaN, _shSeen: undefined, _shOx: NaN, _shOy: NaN, _shOz: NaN, _shFrame: undefined,
      _shRec: undefined, _shFlip: undefined, _shDyn: undefined, _shSway: undefined, _shMovedAt: undefined, _shId: undefined,
      _shAnim: undefined, _shIdler: undefined,
    };
  }

  /**
   * MOVE A BATCH'S CENTRES, for the one thing in this tree
   * that flies: a gibbed body's chunks.
   *
   * The alternative was what `hitEffects.offsetAll` does - destroy the
   * batch and build another - and for a splash that moves once in a
   * recentre that is right. A chunk moves EVERY FRAME for four
   * seconds: ten of them at sixty frames is 2,400 batch rebuilds for
   * one death, each a VAO and two buffers. This writes the vertices
   * and nothing else.
   *
   * THE BOUNDS MOVE WITH THEM. `_bbVisible` culls on the batch's own
   * sphere, so a batch whose quads moved but whose bounds did not
   * would be culled while it is on screen - or, worse, kept while it
   * is not. Chunks fly far enough to leave the sphere they were born
   * in within a frame or two.
   */
  moveBillboardBatch(batch, centers) {
    const gl = this.gl;
    if (!batch?.vao || !centers) return false;
    const count = Math.min(centers.length, batch._quads ?? 0);
    if (!count) return false;
    const verts = (batch._moveScratch && batch._moveScratch.length >= count * 20)
      ? batch._moveScratch
      : (batch._moveScratch = new Float32Array(count * 20));
    const scales = batch._scales;   // each flat keeps its own scale where it moves
    for (let f = 0; f < count; f++) {
      const c = centers[f];
      const fs = scales ? scales[f] : 1;
      for (let k = 0; k < 4; k++) {
        const o = (f * 4 + k) * 5;
        verts[o] = c[0]; verts[o + 1] = c[1]; verts[o + 2] = c[2];
        verts[o + 3] = bbCornerX(BB_CORNERS[k][0], fs);
        verts[o + 4] = BB_CORNERS[k][1];
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, batch._arena ? batch._arena.vb : batch.buffers[0]);   // a still batch's corners are its arena's range
    gl.bufferSubData(gl.ARRAY_BUFFER, batch._arena ? batch._q0 * BB_QUAD_VERT_BYTES : 0, verts, 0, count * 20);
    // the placements the shadow pass asks are the ones it was
    // BORN with - moved, they speak for nothing, and a batch tested where
    // it was built casts nothing where it is (the draw lens's prover: a
    // gib's shadow gone in a cascade and three lantern faces). A batch that
    // moves is judged by its sphere, which follows it below.
    // AUDIT 30 A6: that is a DYNAMIC batch - a gib's, moved every frame. A
    // STATIC one moved once (a felled tree's flat sunk in its wood,
    // treeHost sinkFelled, and the day's turn standing it again) gets the
    // grid of where it is NOW: dropped for good, the pixel-wide wood was
    // judged by its sphere again - near every lantern in its pixel. And the
    // static signature is told it moved: it folds the batch's id and its
    // origin, neither of which a vertex move changes, so the cached shadow
    // kept the fallen tree's. A fresh id is a new signature.
    batch._place = !batch._dyn && count > 1 ? placementGrid(count === centers.length ? centers : centers.slice(0, count)) : null;
    if (!batch._dyn) batch._shId = undefined;
    // Walks the box and writes the sphere into the batch's own bounds, since this runs every frame of every flight
    // and `boundsOf` wants a packed list.
    let lo0 = Infinity, lo1 = Infinity, lo2 = Infinity;
    let hi0 = -Infinity, hi1 = -Infinity, hi2 = -Infinity;
    for (let f = 0; f < count; f++) {
      const c = centers[f];
      if (c[0] < lo0) lo0 = c[0]; if (c[0] > hi0) hi0 = c[0];
      if (c[1] < lo1) lo1 = c[1]; if (c[1] > hi1) hi1 = c[1];
      if (c[2] < lo2) lo2 = c[2]; if (c[2] > hi2) hi2 = c[2];
    }
    const cx = (lo0 + hi0) * 0.5, cy = (lo1 + hi1) * 0.5, cz = (lo2 + hi2) * 0.5;
    const bounds = (batch.bounds && batch.bounds.length === 4) ? batch.bounds : (batch.bounds = new Float32Array(4));
    bounds[0] = cx; bounds[1] = cy; bounds[2] = cz;
    bounds[3] = Math.hypot(hi0 - cx, hi1 - cy, hi2 - cz) + quadHalfDiagonal(batch.size);
    return true;
  }

  /** Free one billboard batch's GL objects (S2 pickup removes piles;
   *  the optional-chained call it replaced would have leaked). */
  destroyBillboardBatch(batch) {
    const gl = this.gl;
    if (!batch) return;
    batch._dead = true;   // EL2: a shadow record from the last frame may still hold it
    batch._place = null;   // PERF-EXT1: the placement grid is the batch's, and goes with it
    if (batch._arena) this._bbArenaFree(batch);   // its range back to its arena - the arena's VAO is not the batch's to delete
    else if (batch.vao) gl.deleteVertexArray(batch.vao);
    for (const b of batch.buffers || []) gl.deleteBuffer(b);
    batch.vao = null;
    batch.buffers = [];
  }

  /** a still batch's range given back to its arena, once - its VAO (the arena's) let go with it, so no
   *  second free and no replay can reach the range a later batch takes (every replay skips a batch with no VAO). */
  _bbArenaFree(batch) {
    const a = batch._arena;
    arenaGive(a.free, batch._q0, batch._quads);
    batch._arena = null;
    batch.vao = null;
    // an arena emptied whole (every batch in it freed) is let go - all but the first, which the next pixel fills - so a
    // long road through dense woods holds no more GPU memory than the woods it stands in now
    const at = this._bbArenas.indexOf(a);
    if (at > 0 && a.free.length === 2 && a.free[1] === a.cap) {   // AUDIT PERF-ARENA A6: an arena not standing (-1) is never spliced
      const gl = this.gl;
      this._bbArenas.splice(at, 1);
      for (const [k, home] of this._bbArenaOfKey) if (home === a) this._bbArenaOfKey.delete(k);   // PERF-ARENA2: no record homes in a deleted arena
      if (this._lastVao === a.vao) this._bindVao(null);
      gl.deleteVertexArray(a.vao); gl.deleteBuffer(a.vb);   // AUDIT PERF-ARENA A4: the index buffer is every arena's
    }
  }

  /** Release a createMesh bundle's GPU resources. */
  destroyMesh(mesh) {
    const gl = this.gl;
    mesh._dead = true;   // EL2: a shadow record from the last frame may still hold it
    for (const b of mesh.buffers) gl.deleteBuffer(b);
    gl.deleteVertexArray(mesh.vao);
    if (mesh.shadowVao) gl.deleteVertexArray(mesh.shadowVao);   // LA-AUDIT A1: its index buffer is one of mesh.buffers
    // c2/S6: the wireframe cache is the mesh's, and dies with it
    if (mesh._wire) {
      gl.deleteBuffer(mesh._wire.ebo);
      gl.deleteVertexArray(mesh._wire.vao);
    }
    mesh._wire = null;
  }

  /** Release a billboard batch's GPU resources. */
  destroyBatch(batch) {
    const gl = this.gl;
    batch._dead = true;   // EL2
    if (batch._arena) { this._bbArenaFree(batch); return; }   // PERF-ARENA: its range back to its arena
    for (const b of batch.buffers) gl.deleteBuffer(b);
    if (batch.vao) gl.deleteVertexArray(batch.vao);   // an arena's batch freed already has none
    batch.vao = null;   // AUDIT PERF-ARENA A7: as destroyBillboardBatch - a list still holding it skips it (no VAO), never draws a deleted one
    batch.buffers = [];
  }

  /** Lazily create the shared 129x129 terrain index buffer. */
  _terrainIndices(indices) {
    let entry = this._terrainIndexSets.get(indices);
    if (entry) return entry;
    const gl = this.gl;
    // EV6: this element bind happens OUTSIDE any VAO of its own, and a
    // drawn VAO may still be bound (drawMesh no longer unbinds) - an
    // unguarded bind here would capture this buffer into that VAO.
    this._bindVao(null);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    entry = { buffer, count: indices.length };
    this._terrainIndexSets.set(indices, entry);
    return entry;
  }

  /** Create one pixel's terrain surface (positions + normals grid). */
  createTerrainSurface(positions, normals, indices) {
    const gl = this.gl;
    const indexSet = this._terrainIndices(indices);
    const vao = gl.createVertexArray();
    this._bindVao(vao);
    const buffers = [];
    const buf = (data, loc) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 12, 0);
      buffers.push(b);
      return b;
    };
    buf(positions, 0);
    buf(normals, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexSet.buffer);
    this._bindVao(null);
    return { vao, buffers, indexCount: indexSet.count, bounds: boundsOf(positions) };   // EL5: the replays cull by it
  }

  /** (M4): a second surface over a terrain surface's OWN
   *  vertex buffers with an index set of its own (buildWaterIndices'
   *  water quads) - the water pass draws this, not the whole grid. Dies
   *  with the terrain it rides: destroy it before destroyMesh frees the
   *  buffers it points at. */
  createWaterSurface(terrain, indices) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    this._bindVao(vao);
    const [positions, normals] = terrain.buffers;
    gl.bindBuffer(gl.ARRAY_BUFFER, positions);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, normals);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 12, 0);
    const ebo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    this._bindVao(null);
    return { vao, ebo, indexCount: indices.length };
  }

  /** WATER-NEXT 2: THE WATER'S SHEET - the water pass's own surface: the grid AS IT STOOD before its bed was carved
   *  (world/water/waterBed.js; `positions`, uploaded here), the bed's depth under each vertex on attribute 1 (`depths`), and
   *  the water quads (`indices`). Without a bed (`positions` null: no vertex of the grid is under water - a one-tile
   *  stream) it rides the terrain's own position buffer and attribute 1 is the constant NO_BED_DEPTH: the water lies
   *  on the ground as WATER1's did, shallow. destroyWaterSurface frees what it owns. */
  createWaterSheet(indices, { terrain = null, positions = null, depths = null } = {}) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    this._bindVao(vao);
    const owned = [];
    const own = (data, loc, size) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, size * 4, 0);
      owned.push(b);
    };
    if (positions) own(positions, 0, 3);
    else {
      gl.bindBuffer(gl.ARRAY_BUFFER, terrain.buffers[0]);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    }
    if (positions && depths) own(depths, 1, 1);
    else gl.disableVertexAttribArray(1);
    const ebo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    this._bindVao(null);
    return { vao, ebo, buffers: owned, indexCount: indices.length };
  }

  destroyWaterSurface(water) {
    const gl = this.gl;
    gl.deleteBuffer(water.ebo);
    for (const b of water.buffers ?? []) gl.deleteBuffer(b);   // WATER-NEXT 2: a sheet's own
    gl.deleteVertexArray(water.vao);
  }

  /** WATER-NEXT 2: WHAT LIES UNDER THE WATER - the frame's colour and depth as they stand before the first water
   *  draw, once a frame (the lane's frame image only: the classic lane's frame has no depth to copy, and its water
   *  blends over the ground it draws). null without one. */
  captureUnderWater() {
    if (this._underWater !== undefined) return this._underWater;
    this._underWater = (this._air && this._frameFbo && !this.waterSimple) ? this._air.snapshotUnderWater() : null;
    if (this._underWater) this._forgetUnitShadows();   // AUDIT WATER-NEXT G11
    return this._underWater;
  }

  /** WATER-NEXT 4: THE RIPPLE FIELD the water reads this frame - world/water/waterRipples.js's (its `bytes`, `origin`,
   *  `version`), or null for none. The host hands it over each frame; the texture is written only when the field moved. */
  setWaterRipples(field, span = 48, cells = 96) {
    this._ripples = field ?? null;   // AUDIT WATER-NEXT P4: the field itself, a frame's handing no object
    this._rippleSpan = span; this._rippleCells = cells;
  }

  /** WATER-NEXT 4: the ripple field on its unit (uploaded when its version moved), or the switch off. */
  _bindRipples(L) {
    const gl = this.gl, r = this._ripples, cells = this._rippleCells;
    gl.uniform1i(L.rippleOn, r ? 1 : 0);
    gl.uniform1i(L.ripple, WATER_RIPPLE_UNIT);
    this._activeTexture(gl.TEXTURE0 + WATER_RIPPLE_UNIT);
    if (r) {
      if (!this._rippleTex) {
        this._rippleTex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this._rippleTex);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, cells, cells);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        this._rippleVersion = -1;
      } else gl.bindTexture(gl.TEXTURE_2D, this._rippleTex);
      const v = r.version();
      if (v !== this._rippleVersion) {
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cells, cells, gl.RED, gl.UNSIGNED_BYTE, r.bytes);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        this._rippleVersion = v;
      }
      gl.uniform3f(L.rippleRect, r.packed[0], r.packed[1], this._rippleSpan);   // AUDIT WATER-NEXT G13: where the bytes were packed - the field may have slid since
    } else gl.bindTexture(gl.TEXTURE_2D, this._blackTex);
    this._tex1Bound = null;   // unit 1 is the billboards' emission unit: its shadow is forgotten, the next flat binds its own
    this._activeTexture(gl.TEXTURE0);
  }

  /** the second law's uniforms - the switch, the steepness and the storm, the sun's glow, the nearest hulls'
   *  wakes (from the ripple field's object, where the stir keeps them) and the trail field on its own unit. Off: uOcean 0
   *  and the trail unit bound black, nothing else written. */
  _uploadOcean(L, o) {
    const gl = this.gl;
    gl.uniform1i(L.ocean, o ? 1 : 0);
    if (!o) {
      if (this._trailOn) { gl.uniform1i(L.trailOn, 0); this._trailOn = false; }
      gl.uniform1i(L.trail, WATER_TRAIL_UNIT);   // left at unit 0 it shares the terrain's array texture there, and every draw of the program is refused
      return;
    }
    const r = this._ripples;
    gl.uniform1i(L.oceanLod, this.waterSimple ? 0 : (o.lod ?? 1));
    gl.uniform1f(L.swellOpen, o.swellOpen);
    gl.uniform1f(L.steep, o.steep);
    gl.uniform1f(L.storm, o.storm);
    gl.uniform1f(L.oceanSteps, o.steps);
    gl.uniform4fv(L.skyGlow, o.glow);
    gl.uniform2f(L.sunAz, o.sunAz[0], o.sunAz[1]);
    gl.uniform1f(L.season, o.season);
    const wakes = r?.wakes, n = r?.wakeCount ?? 0;
    gl.uniform1i(L.wakeCount, wakes ? n : 0);
    if (wakes && n > 0) { gl.uniform4fv(L.wakes, wakes); gl.uniform1fv(L.wakeBeam, this._wakeBeams ??= new Float32Array(4).fill(OCEAN_WAKE_BEAM)); }
    const trail = r?.trail ?? null;
    gl.uniform1i(L.trail, WATER_TRAIL_UNIT);
    this._activeTexture(gl.TEXTURE0 + WATER_TRAIL_UNIT);
    if (trail) {
      if (!this._trailTex) {
        this._trailTex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this._trailTex);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, TRAIL_CELLS, TRAIL_CELLS);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        this._trailVersion = -1;
      } else gl.bindTexture(gl.TEXTURE_2D, this._trailTex);
      const v = trail.version();
      if (v !== this._trailVersion) {
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TRAIL_CELLS, TRAIL_CELLS, gl.RED, gl.UNSIGNED_BYTE, trail.bytes);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        this._trailVersion = v;
      }
      const on = !trail.asleep();
      gl.uniform1i(L.trailOn, on ? 1 : 0); this._trailOn = on;
      gl.uniform3f(L.trailRect, trail.packed[0], trail.packed[1], TRAIL_SPAN);
    } else { gl.bindTexture(gl.TEXTURE_2D, this._blackTex); gl.uniform1i(L.trailOn, 0); this._trailOn = false; }
    this._activeTexture(gl.TEXTURE0);
  }

  /** WATER-NEXT 2: the water program's frame block - the scene's copy on its two units, or none. */
  _bindUnderWater(L) {
    const gl = this.gl, uw = this.captureUnderWater();
    gl.uniform1i(L.sceneOn, uw ? 1 : 0);
    gl.uniform1i(L.scene, WATER_SCENE_UNIT);
    gl.uniform1i(L.sceneDepth, WATER_SCENE_DEPTH_UNIT);
    this._activeTexture(gl.TEXTURE0 + WATER_SCENE_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, uw?.color ?? this._blackTex);
    this._activeTexture(gl.TEXTURE0 + WATER_SCENE_DEPTH_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, uw?.depth ?? this._blackTex);
    this._activeTexture(gl.TEXTURE0);
    gl.uniform2f(L.sceneSize, uw?.w ?? 1, uw?.h ?? 1);
  }

  /** Upload a 128x128 tilemap byte texture (R8UI, NEAREST). */
  uploadTilemapTexture(bytes, dim) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8UI, dim, dim, 0, gl.RED_INTEGER, gl.UNSIGNED_BYTE, bytes);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    return tex;
  }
  /** DW-B: write a pixel's tilemap texture in place (Iliac Puddle No More's
   *  clip and repaint, or the TileMap back as it streamed). */
  writeTilemapTexture(tex, bytes, dim) {
    const gl = this.gl;
    this._activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, dim, dim, gl.RED_INTEGER, gl.UNSIGNED_BYTE, bytes);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }
  /** Upload/cache a ground archive as a 64x64 TEXTURE_2D_ARRAY. */
  uploadTileArray(archive, layers) {
    if (this.tileArrays.has(archive)) return this.tileArrays.get(archive);
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    const w = layers[0].width;
    const h = layers[0].height;
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA, w, h, layers.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (let i = 0; i < layers.length; i++) {
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(layers[i].colors.buffer, layers[i].colors.byteOffset, w * h * 4));
    }
    // (Nerd-Garden-Co: "distance terrian has a weird grain look"):
    // THE MIPMAP, AND WHY THE MAGNIFIER DOES NOT MOVE.
    //
    // MIN was NEAREST, so a distant pixel covering a dozen texels picked
    // ONE of them and picked a different one as the camera drifted: the
    // ground boiled. That is minification aliasing and a mipmap is its
    // only cure. The terrain shaders take textureGrad with the UNWRAPPED
    // gradient (see TERRAIN_FS), so the mip is chosen from the real
    // footprint and the fract() wrap cannot blur a line round every tile.
    //
    // MAG stays NEAREST, deliberately. Magnification is the ground under
    // the player's feet, where Daggerfall's texels are meant to be square
    // and visible; a mipmap has no say there (there is no mip above
    // level 0) and LINEAR would smear the one place the art is read at
    // full size. So this buys the distance and spends nothing on the
    // near field.
    //
    // A 2D ARRAY mipmaps each layer on its own, so no tile can bleed into
    // another the way an atlas would - which is the other reason atlases
    // ship unmipped and this need not.
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    // GRAIN1: and anisotropy where the driver has it. Terrain is read at
    // a grazing angle almost everywhere, and an isotropic mip has to take
    // the WIDER of the two footprints - so it over-blurs along the view
    // and still aliases across it. This is the one filtering term that
    // buys back the sharpness the mipmap costs.
    //
    // HOW MUCH OF IT IS THE MACHINE'S QUESTION. 4x was a
    // conservative guess and nothing more - it is paid in fill rate, on
    // the pass that covers the most screen, and this session cannot
    // measure that (its only GL is SwiftShader, whose cost profile is
    // nothing like a GPU's). So it is a dial rather than a number chosen
    // once for everybody: `groundSharpness` off / default / max, the
    // player's own online.
    //
    // GRAIN the tier is applied by ONE method, here at upload
    // and again over every cached array at each world load - the arrays
    // are cached for the life of the page, so a tier read only at upload
    // landed on a page reload and on no other occasion.
    this._setGroundSampler(groundSharpnessTier());
    // DFU's terrain texture array wraps Clamp (TextureReader) - keeps
    // the far edge texel at transformed-uv 1.0 boundary ties.
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (!this._retroMips) gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAX_LEVEL, 0);   // loaded under retro mode without mip maps (_applyRetroMips)
    this.tileArrays.set(archive, tex);
    return tex;
  }

  /** GRAIN the anisotropy extension, asked for ONCE - a driver
   *  without it is remembered as `false`, not re-asked per archive. */
  _anisoExtension() {
    if (this._anisoExt === null) {
      const gl = this.gl;
      this._anisoExt = gl.getExtension('EXT_texture_filter_anisotropic') ?? false;
      this._anisoMax = this._anisoExt ? (gl.getParameter(this._anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1) : 1;
    }
    return this._anisoExt;
  }

  /** GRAIN the ground tier onto the BOUND tile array - the min
   *  filter and the anisotropy, both set every time, so a cached array
   *  that was at 16x goes to 1x when the player asks for Off. */
  _setGroundSampler(tier) {
    const gl = this.gl;
    const ext = this._anisoExtension();
    const s = groundSamplerFor(tier, this._anisoMax);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl[s.minFilter]);
    if (ext) gl.texParameterf(gl.TEXTURE_2D_ARRAY, ext.TEXTURE_MAX_ANISOTROPY_EXT, s.aniso);
    this.groundTier = tier;
    return s;
  }

  /** GRAIN THE DIAL LANDS. `uploadTileArray` returns the cached
   *  array for any archive the page has seen, and the cache lives as long
   *  as the renderer - the whole page - so a tier read at upload time
   *  reached a player on a page reload, or on the first archive of a
   *  climate they had not visited, and left the world at two tiers when
   *  it did. Both exterior hosts call this at every world load: it walks
   *  the cached arrays and re-sets the sampler state, which is a bind and
   *  two parameter calls per archive and no upload. The row's "when the
   *  world next loads" is true because of this line. */
  applyGroundSharpness(tier = groundSharpnessTier()) {
    const gl = this.gl;
    let s = null;
    for (const tex of this.tileArrays.values()) {
      this._activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
      s = this._setGroundSampler(tier);
    }
    this._tArrayTex = null;   // PERF-TEX2's shadow: the next terrain draw binds its own array again
    return s;
  }

  /** the deck the terrain shadows under - {cover, soft, wind, time,
   *  amount} - or null. Numbers only; it binds nothing. */
  setCloudShadow(d) { d = d ?? null; if (d !== this._cloudShadow) { this._cloudShadow = d; this._csStamp++; } }   // VC4: the stamp moves only when the deck does (the hosts hand the same object per pixel)

  /** the wind the flats lean with, for this frame - [rate x, rate
   *  z, seconds, gust] (systems/wind/windDrive.js's windV and gust), or null
   *  for none. Numbers only; uploaded by drawBillboards. A batch leans by
   *  this times its own `sway` (0 for everything but the climate's flora,
   *  floraSwayOf), so an interior or a dungeon that never sets it draws
   *  as before whatever the last exterior frame left here. */
  /** WINDFALL1: `windfall` - Windfall's eight numbers (render/windfallSway.js windfallUniforms) while the mod's law
   *  stands, else null: the flora lean by its law instead of WIND3's (BB_VS takes one or the other). */
  setFlatWind(v, windfall = null) {
    const fw = this._flatWind ??= new Float32Array(4);
    if (v) { fw[0] = v[0] || 0; fw[1] = v[1] || 0; fw[2] = v[2] || 0; fw[3] = v[3] || 0; } else fw.fill(0);
    const wf = this._windfall ??= new Float32Array(8);
    if (windfall) { for (let i = 0; i < 8; i++) wf[i] = windfall[i] || 0; } else wf.fill(0);
  }

  /** VC4: bind the deck's shadow map (or nothing) on the reserved unit
   *  for one program, once per setCloudShadow - a draw-path step. */
  _uploadCloudShadow(key) {
    const loc = this._csLoc?.[key];   // a bare prototype (the crash-report tests) has no programs
    if (!loc || this._csUploaded[key] === this._csStamp) return;
    this._csUploaded[key] = this._csStamp;
    const gl = this.gl, cs = this._cloudShadow, [mapLoc, rectLoc] = loc;
    this._activeTexture(gl.TEXTURE0 + CLOUD_SHADOW_UNIT);   // AUDIT 65 RS-3: reserved, above every foreign pass's slots
    gl.bindTexture(gl.TEXTURE_2D, cs?.map ?? this._blackTex);
    gl.uniform1i(mapLoc, CLOUD_SHADOW_UNIT);
    const r = cs?.map ? cs.rect : null;
    this._csRect[0] = r ? r[0] : 0; this._csRect[1] = r ? r[1] : 0; this._csRect[2] = r ? r[2] : 0; this._csRect[3] = r ? r[3] : 0;
    gl.uniform4fv(rectLoc, this._csRect);
    this._activeTexture(gl.TEXTURE0);
  }

  /** FAR-CLIP1: the set's terrain CLIP program (terrainClipFs) - built
   *  from the set's own terrain shader the first time it is asked for, and
   *  kept with the set (PERF-WARM's on-demand kind: a page that never draws
   *  the carved sea never compiles it). */
  _ensureTerrainClip(set = this._worldSet) {
    return (set.terrainClip ??= this._buildProgram(TERRAIN_VS, terrainClipFs(set.terrainFs)));
  }

  /** build the installed set's terrain clip program NOW - the
   *  streaming host asks as Iliac Puddle No More mounts, beside the mod's own
   *  programs, so the first frame that draws a coast does not compile it. */
  prepareTerrainClip() { this._ensureTerrainClip(); }
  /** RenderSettings.ambientLight's stand-in: the ambient the world programs light by this frame (snow_status reads it - AUDIT ENVIRONS S6). */
  get ambientLight() { return this._ambient; }
  /** SNOWFALL1 (AUDIT ENVIRONS I5): the installed set's snow program, built when the snow's surface is made (scenes/
   *  snowfallHost.js) - not inside the first frame that draws snow; a fault here is the snow's own, which then stands nowhere. */
  prepareTerrainSnow() { this._ensureTerrainSnow(); }

  /** SNOWFALL1: the set's SNOW program - the mod's vertex law (SNOW_VS) over the set's own ground fragment program with
   *  its tile decode swapped for the mod's snow (snowTerrainFs) - and its tables, built the first time a snow surface is
   *  drawn and kept with the set (the clip variant's kind: a page that never stands snow never compiles it). */
  _ensureTerrainSnow(set = this._worldSet) {
    if (set.terrainSnow) return set.terrainSnow;
    const program = this._buildProgram(SNOW_VS, snowTerrainFs(set.terrainFs));
    const gl = this._locations(set);
    const loc = Object.fromEntries(['uProj', 'uView', 'uModel', 'uLightDir', 'uAmbient', 'uSunScale', 'uSunColor', 'uMoonDir', 'uMoonScale', 'uMoonColor',
      'uPointCount', 'uPointLights', 'uPointColors', 'uIndirect', 'uIndirectColor', 'uSnowDepths', 'uSnowLimits', 'uSnowDynMap', 'uSnowDynTexel',
      'uSnowStatMap', 'uSnowFarMap', 'uSnowFlags', 'uSnowRadius', 'uSnowInner', 'uSnowOuter', 'uSnowBoundaryFade', 'uSnowDarkening',
      'uSnowDynamic', 'uSnowStatic', 'uSnowContext', 'uSnowFar', 'uSnowAlbedo'].map((n) => [n, gl.getUniformLocation(program, n)]));
    const el = this._worldSet === set && this._elLocsOf ? this._elLocsOf(program) : null;
    return (set.terrainSnow = { program, loc, el, fog: this._fogLocs(program), cs: [gl.getUniformLocation(program, 'uCloudShadowMap'), gl.getUniformLocation(program, 'uCloudShadowRect')], frame: -1, units: false });
  }

  /**
   * SNOWFALL1: draw one snow surface (render/snowfallSurface.js) - `surface` its { vao, indexCount }, `u` its tier's
   * uniforms (systems/snowfallRuntime.js localUniforms / midUniforms / blanketUniforms, with `depths` and `limits`),
   * `tex` its five pictures { dynamic, static, context, far, albedo }. The installed set's snow program: the ground's
   * own light on the mod's snow - the sun and its shadow, the moon, the clouds' shadow, the lanterns, the fog. It casts
   * nothing (the mod's ShadowCastingMode.Off), writes depth as the ground does, stands over it by the mod's own 8 mm
   * surface offset and its pass's own Offset (SNOW_LAYER: a layer of the sea's one stack, under the film - AUDIT
   * ENVIRONS G2), and culls its back faces as the pass does (no Cull statement: Unity's Back; the grids wind as the
   * ground's - G5). A draw of this file's own (its program, its vertex array and unit 0 through the shadows; its
   * pictures on units no shadow keeps), so no seam is owed after it. Inside a pass (drawSnowBegin) the state the
   * pass's draws share is set once and handed back at its end.
   */
  drawSnow(surface, u, tex) {
    this._close2D();   // PERF-2D
    const gl = this.gl, S = this._ensureTerrainSnow(), L = S.loc, P = this._snowPass;
    if (!S.el && this._elLocsOf) S.el = this._elLocsOf(S.program);
    this._use(S.program);
    if (!S.units) {
      S.units = true;
      gl.uniform1i(L.uSnowDynamic, SNOW_UNITS.dynamic); gl.uniform1i(L.uSnowStatic, SNOW_UNITS.static); gl.uniform1i(L.uSnowContext, SNOW_UNITS.context);
      gl.uniform1i(L.uSnowFar, SNOW_UNITS.far); gl.uniform1i(L.uSnowAlbedo, SNOW_UNITS.albedo);
    }
    if (S.frame !== this._frameStamp) {   // the frame's block, as the ground's (drawTerrain's PERF3 block)
      S.frame = this._frameStamp;
      gl.uniformMatrix4fv(L.uProj, false, this._proj);
      gl.uniformMatrix4fv(L.uView, false, this._view);
      this._uploadFog(S.fog);
      gl.uniform3fv(L.uLightDir, this._lightDir);
      gl.uniform3fv(L.uAmbient, this._c3(this._ambient));
      gl.uniform1f(L.uSunScale, this._sunScale);
      gl.uniform3fv(L.uSunColor, this._c3(this._sunColor));
      gl.uniform3fv(L.uMoonDir, this._moonDir);
      gl.uniform1f(L.uMoonScale, this._moonScale);
      gl.uniform3fv(L.uMoonColor, this._c3(this._moonColor));
      const count = this._pointLights.length / 4;
      gl.uniform1i(L.uPointCount, count);
      if (count > 0) gl.uniform4fv(L.uPointLights, this._pointLights);
      if (count > 0) gl.uniform3fv(L.uPointColors, this._pointColorData(count));
      gl.uniform4fv(L.uIndirect, this._indirect);
      gl.uniform3fv(L.uIndirectColor, this._c3(this._indirectColor));
      if (S.el) { this._el.snow = S.el; this._uploadEl('snow'); }
    }
    this._csLoc.snow = S.cs;
    this._uploadCloudShadow('snow');
    if (!this._snowModel) this._snowModel = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);   // one matrix, its translation the tier's
    const m = this._snowModel, f = Math.fround;
    if (!P || !P.model || !Object.is(m[12], f(u.origin[0])) || !Object.is(m[13], f(u.origin[1])) || !Object.is(m[14], f(u.origin[2]))) {
      m[12] = u.origin[0]; m[13] = u.origin[1]; m[14] = u.origin[2];
      gl.uniformMatrix4fv(L.uModel, false, m);
      if (P) P.model = true;
    }
    this._snowU4(L.uSnowDepths, u.depths); this._snowU4(L.uSnowLimits, u.limits);
    this._snowRise = Math.max(this._snowRise, snowSurfaceRise(u));   // the deepest tier drawn - the foes' telegraphs lie over it (drawFoeTelegraphs)
    this._snowU4(L.uSnowDynMap, u.dynMap); this._snowU4(L.uSnowDynTexel, u.dynTexel); this._snowU4(L.uSnowStatMap, u.statMap);
    this._snowU4(L.uSnowFarMap, u.farMap ?? u.dynMap); this._snowU4(L.uSnowFlags, u.flags); this._snowU4(L.uSnowRadius, u.radius);
    this._snowU4(L.uSnowInner, u.inner); this._snowU4(L.uSnowOuter, u.outer);
    this._snowU1(L.uSnowBoundaryFade, u.boundaryFade); this._snowU1(L.uSnowDarkening, u.darkening);
    let bound = false;
    for (const [k, unit] of SNOW_UNIT_LIST) {   // through the selector's shadow, on units no texture shadow keeps
      if (P && P.tex[unit] === tex[k]) continue;   // AUDIT ENVIRONS P1: a pass's unit holding its picture already
      this._activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex[k]);
      if (P) P.tex[unit] = tex[k];
      bound = true;
    }
    if (bound) this._activeTexture(gl.TEXTURE0);
    // the tiers' missing channels read as their generic values (the local window's own context is Excluded) - a pass
    // sets a tier's set once, the last set's handed back first
    const generic = surface.generic ?? null;
    if (!P || generic !== P.generic) {
      if (P) for (const [loc] of P.generic ?? []) gl.vertexAttrib4f(loc, 0, 0, 0, 1);
      for (const [loc, v] of generic ?? []) gl.vertexAttrib4f(loc, v[0], v[1], v[2], v[3]);
      if (P) P.generic = generic;
    }
    this._bindVao(surface.vao);
    if (!P || !P.offset) {
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(SNOW_LAYER.factor, SNOW_LAYER.units);   // AUDIT ENVIRONS G2: the snow's layer in the sea's stack (render/snowfallGlsl.js SNOW_LAYER) - over the ground, under the film
      if (P) P.offset = true;
    }
    gl.drawElements(gl.TRIANGLES, surface.indexCount, gl.UNSIGNED_INT, 0);
    this.stats.draws++;
    if (P) return;   // the pass hands it back at its end
    gl.disable(gl.POLYGON_OFFSET_FILL);
    this._bindVao(null);
    for (const [loc] of generic ?? []) gl.vertexAttrib4f(loc, 0, 0, 0, 1);
  }

  /**
   * A snow pass: the state the draws share is set once (a uniform when the float GL would keep moves, a snow unit
   * when its picture moves, the generic channels when a set does, the layer's offset on once), and restored at the
   * end, so every draw sees the state a lone draw would make (a walking frame's 50 draws: 1,917 GL calls, 417 in a
   * pass).
   */
  drawSnowBegin() {
    let P = this._snowPassState;
    if (!P) P = this._snowPassState = { u: new Map(), tex: [], generic: null, offset: false, model: false };
    P.u.clear(); P.tex.length = 0; P.generic = null; P.offset = false; P.model = false;
    this._snowPass = P;
  }
  drawSnowEnd() {
    const P = this._snowPass, gl = this.gl;
    this._snowPass = null;
    if (!P?.offset) return;   // nothing drawn
    gl.disable(gl.POLYGON_OFFSET_FILL);
    this._bindVao(null);
    for (const [loc] of P.generic ?? []) gl.vertexAttrib4f(loc, 0, 0, 0, 1);
  }
  /** uniform4fv in a snow pass: skipped where GL holds these four floats already, bit for bit (AUDIT ENVIRONS P1). */
  _snowU4(loc, v) {
    const P = this._snowPass, f = Math.fround;
    if (P) {
      let s = P.u.get(loc);
      if (s && Object.is(s[0], f(v[0])) && Object.is(s[1], f(v[1])) && Object.is(s[2], f(v[2])) && Object.is(s[3], f(v[3]))) return;
      if (!s) P.u.set(loc, (s = new Float32Array(4)));
      s[0] = v[0]; s[1] = v[1]; s[2] = v[2]; s[3] = v[3];
    }
    this.gl.uniform4fv(loc, v);
  }
  /** uniform1f in a snow pass, the same. */
  _snowU1(loc, v) {
    const P = this._snowPass;
    if (P) {
      let s = P.u.get(loc);
      if (s && Object.is(s[0], Math.fround(v))) return;
      if (!s) P.u.set(loc, (s = new Float32Array(1)));
      s[0] = v;
    }
    this.gl.uniform1f(loc, v);
  }

  /** FAR-CLIP1: THE TERRAIN'S OTHER PROGRAM IN - the clip variant for a pixel
   *  the Deep Waters cap patched, the plain program for every other. A
   *  program's uniforms are its own, so the set is installed again with the
   *  asked variant: its tables through the one home, and every block, the
   *  tile size and the deck's pair forgotten, as at any install (the memo
   *  asks GL nothing - LA-COST7). The streaming host draws its patched pixels
   *  after the rest, so a frame swaps twice at most. */
  _terrainVariant(clip) {
    if (clip) this._ensureTerrainClip();
    this._terrainClip = clip;
    this._installWorldSet(this._worldSet);
  }

  /** Draw one terrain surface with its tilemap + tile array. FAR-CLIP1:
   *  `clip` draws it with the installed set's clip program - the ground of a
   *  pixel whose TileMap Iliac Puddle No More's cap patched, a clipped tile's
   *  fragment discarded (the mod's TilemapTextureArrayClipWater); without it
   *  the plain program, which discards nothing and keeps its early depth
   *  test. ECOTONE1: `eco` - the pixel's neighbours at a climate border
   *  (render/ecotoneGlsl.js): `tex` their tile sets for slots 1-3 (null an
   *  unused slot), `side` the W/E/S/N and `corner` the SW/SE/NW/NE slots
   *  (Int32Array 4 each; 0 the pixel's own set), `origin` its first world tile
   *  (Int32Array 3, the last 1). Null (every caller but the streaming world's
   *  border pixels) draws the pixel's own set alone. */
  drawTerrain(surface, modelMatrix, arrayTex, tilemapTex, tileSize, clip = false, eco = null) {
    this._close2D();   // the baseline back, before anything that needs it
    const gl = this.gl;
    if (!!clip !== this._terrainClip) this._terrainVariant(!!clip);   // FAR-CLIP1
    this._use(this.terrainProgram);
    if (this._casting) this._shadows.recordTerrain(surface, modelMatrix, arrayTex, tilemapTex, tileSize);   // EL2
    gl.uniformMatrix4fv(this.tUModel, false, modelMatrix);
    // the model matrix is a pixel's own; the TILE SIZE is the
    // world's, one number for all 121 of them at the default land view.
    // PERF3 left it out of the frame-constant block as "per-pixel", and
    // it is passed per pixel - but it is the same number every time, so
    // 120 of every 121 uploads set the uniform to what it already held.
    // Shadowed rather than hoisted: a caller that really does change it
    // still uploads, so this cannot be wrong, only cheaper.
    if (this._tTileSize !== tileSize) { gl.uniform1f(this.tUTileSize, tileSize); this._tTileSize = tileSize; }
    // EE5 / VC4: the deck's shadow map, or nothing at all
    this._uploadCloudShadow('terrain');
    // PERF3: THE FRAME-CONSTANT BLOCK, ONCE A FRAME. The mesh program has
    // always taken its lights from beginFrame alone (the setters merely
    // shadow - see uploadLighting); the terrain program re-uploaded the
    // same seventeen uniforms for every streamed pixel, forty-odd draws
    // a frame on an open road. They go up on the first terrain draw after
    // beginFrame (or a state restore, or a moved light) and are skipped
    // for the rest: the same values, the same picture.
    if (this._tFrameStamp !== this._frameStamp) {
      this._tFrameStamp = this._frameStamp;
      gl.uniformMatrix4fv(this.tUProj, false, this._proj);
      gl.uniformMatrix4fv(this.tUView, false, this._view);
      // WATER-NEXT 2: the ground under the enhanced water is a bed - the switch and the corner table, a frame's like the rest
      gl.uniform1f(this.tUWaterBed, this.waterBed ? 1 : 0);
      gl.uniform4uiv(this.tUBedMask, BED_MASK);
      this._uploadFog(this._terrainFog);
      gl.uniform3fv(this.tULightDir, this._lightDir);
      gl.uniform3fv(this.tUAmbient, this._c3(this._ambient));
      gl.uniform1f(this.tUSunScale, this._sunScale);
      gl.uniform3fv(this.tUSunColor, this._c3(this._sunColor));
      gl.uniform3fv(this.tUMoonDir, this._moonDir);
      gl.uniform1f(this.tUMoonScale, this._moonScale);
      gl.uniform3fv(this.tUMoonColor, this._c3(this._moonColor));
      const count = this._pointLights.length / 4;
      gl.uniform1i(this.tUPointCount, count);
      if (count > 0) gl.uniform4fv(this.tUPointLights, this._pointLights);
      if (count > 0) gl.uniform3fv(this.tUPointColors, this._pointColorData(count));
      gl.uniform4fv(this.tUIndirect, this._indirect);
      gl.uniform3fv(this.tUIndirectColor, this._c3(this._indirectColor));
      this._uploadEl('terrain');   // EL1
      gl.uniform1i(this.tUTileArr, 0);
      gl.uniform1i(this.tUTilemap, 2);
      for (let k = 0; k < ECO_UNITS.length; k++) gl.uniform1i(this.tEco.arr[k], ECO_UNITS[k]);   // ECOTONE1
    }
    // the TILEMAP is this pixel's own and always binds; the
    // tile ARRAY is the world's single atlas, the same object for every
    // pixel of the frame, so it is shadowed like unit 1's emission map.
    if (this._tArrayTex !== arrayTex) {
      this._activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, arrayTex);
      this._tArrayTex = arrayTex;
      this.stats.texBinds++;
    }
    this._activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, tilemapTex);
    // ECOTONE1: a border pixel's neighbours - their sets on units 3-5 (shadowed: a frame's border pixels share them) and
    // the three uniforms that say which wears which; any other pixel sets the one switch off, once while it stays off
    if (eco) {
      const shadow = (this._tEcoTex ??= [null, null, null]);
      for (let k = 0; k < ECO_UNITS.length; k++) {
        const tex = eco.tex[k];
        if (!tex || shadow[k] === tex) continue;
        this._activeTexture(gl.TEXTURE0 + ECO_UNITS[k]);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
        shadow[k] = tex;
        this.stats.texBinds++;
      }
      gl.uniform4iv(this.tEco.side, eco.side);
      gl.uniform4iv(this.tEco.corner, eco.corner);
      gl.uniform3iv(this.tEco.origin, eco.origin);
      this._tEcoOn = true;
    } else if (this._tEcoOn !== false) {
      gl.uniform3i(this.tEco.origin, 0, 0, 0);
      this._tEcoOn = false;
    }
    this._activeTexture(gl.TEXTURE0);
    this.stats.texBinds++;
    this._bindVao(surface.vao);
    gl.drawElements(gl.TRIANGLES, surface.indexCount, gl.UNSIGNED_INT, 0);
    this.stats.draws++;
    this._bindVao(null);
  }

  /**
   * Draw dungeon water planes. Call after all opaque geometry: alpha
   * blended, depth tested against the world but not written.
   * @param {Array<{x:number,z:number,size:number,y:number}>} quads
   * @param {number[]} color - rgba
   */
  drawWater(quads, color, waterTex, scrollTiles = 0) {
    this._close2D();   // the baseline back, before anything that needs it
    if (!quads.length) return;
    const gl = this.gl;
    this._use(this.waterProgram);
    gl.uniformMatrix4fv(this.waterUProj, false, this._proj);
    gl.uniformMatrix4fv(this.waterUView, false, this._view);
    gl.uniform4fv(this.waterUColor, color);
    this._activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, waterTex);
    this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
    gl.uniform1i(this.waterUTex, 0);
    gl.uniform1f(this.waterUScroll, scrollTiles);
    this._uploadFog(this._waterFog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    this._bindVao(this.waterVao);
    this.stats.texBinds++;
    for (const q of quads) {
      gl.uniform4f(this.waterURect, q.x, q.z, q.size, q.y);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      this.stats.draws++;
    }
    this._bindVao(null);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);
  }

  /**
   * draw one terrain surface's WATER - the same grid, lifted,
   * alpha-blended above the ground it was drawn on, depth-tested and
   * never depth-written, both faces (a river bank seen from below the
   * lift is still the surface). Call after every opaque pass of the
   * pixel and before the flats. `u` is waterUniforms' object.
   */
  /** WATER1's uniform table for one water-surface program (EL7: the classic and the lane's). */
  _waterLocs(P) {
    const gl = this.gl, u = (n) => gl.getUniformLocation(P, n);
    return {
      proj: u('uProj'), view: u('uView'), model: u('uModel'), lift: u('uLift'),
      tileArr: u('uTileArr'), tilemap: u('uTilemap'), tileSize: u('uTileSize'), tileDim: u('uTileDim'), mask: u('uWaterMask'),
      pointCount: u('uPointCount'), pointLights: u('uPointLights'), pointColors: u('uPointColors'), indirect: u('uIndirect'), indirectColor: u('uIndirectColor'),
      time: u('uTime'), windDir: u('uWindDir'), windStrength: u('uWindStrength'), rain: u('uRain'),
      lightDir: u('uLightDir'), ambient: u('uAmbient'), sunScale: u('uSunScale'), sunColor: u('uSunColor'),
      moonDir: u('uMoonDir'), moonScale: u('uMoonScale'), moonColor: u('uMoonColor'),
      zenith: u('uSkyZenith'), horizon: u('uSkyHorizon'), tint: u('uTint'), f0: u('uF0'), shoreSoft: u('uShoreSoft'),
      swell: u('uSwell'), absorb: u('uAbsorb'), open: u('uOpen'), openColor: u('uOpenColor'),   // WATER-NEXT 2
      sceneOn: u('uSceneOn'), scene: u('uScene'), sceneDepth: u('uSceneDepth'), sceneSize: u('uSceneSize'),
      rippleOn: u('uRippleOn'), ripple: u('uRipple'), rippleRect: u('uRippleRect'),   // WATER-NEXT 4
      // the second law's block - uOcean 0 and none of the rest is read
      ocean: u('uOcean'), oceanLod: u('uOceanLod'), swellOpen: u('uSwellOpen'), steep: u('uSteep'), storm: u('uStorm'), oceanSteps: u('uOceanSteps'),
      trailOn: u('uTrailOn'), trail: u('uTrail'), trailRect: u('uTrailRect'), wakeCount: u('uWakeCount'), wakes: u('uWakes'), wakeBeam: u('uWakeBeam'),
      skyGlow: u('uSkyGlow'), sunAz: u('uSunAz'), season: u('uSeason'),
      fog: { fogColor: u('uFogColor'), fogMode: u('uFogMode'), fogDensity: u('uFogDensity'), fogRange: u('uFogRange'), camPos: u('uCamPos'), focus: u('uFocus'), dwFog: u('uDwFog') },   // and the sea's; the focus
      seaHaze: u('uSeaHaze'),   // the far ring's haze on the sea
      // VC4 recorded that the deck's shadow reached neither the grass nor the water; WATER1 closes the water half
      cloud: [u('uCloudShadowMap'), u('uCloudShadowRect')],
      maskUploaded: false,
    };
  }

  /** the one-row list drawWaterSurface hands drawWaterSurfaces, emptied after each call */
  /** @type {Array<Array<any>>} */ _waterOne = [[null, null, null, null]];
  /** TEMPORARY whatIsThis probe: each uploaded texture's [width, height] by key (renderer.uploadTexture; render/whatIsThis.js reads it back) */
  /** @type {Map<string, number[]> | undefined} */ _texDims;
  /** TEMPORARY black-tree diagnostic: the low-poly trees' draw mode (render/lptDebug.js sets it; 'off' draws as shipped) */
  _lptDebugMode = 'off';

  /** WATER-NEXT 2: whether the ground under the enhanced water is drawn as a bed (render/waterBedGlsl.js) - the hosts
   *  that draw the enhanced water set it; the classic skin never does */
  waterBed = false;
  /** WATER-NEXT: the Water quality row's Simple - no copy under the water (the blend looks through it) */
  waterSimple = false;
  /** WATER-NEXT 2: the open sea's rows, reused a frame to the next (drawSeaSurfaces) */
  /** @type {Array<Array<any>>} */ _seaRows = [];
  /** @type {WeakMap<object, {vao: any, indexCount: number}>} */ _seaSheets = new WeakMap();

  /** WATER1's one surface - the town host's ground, the water lab's tiles: PERF-EXT13's list with one row. */
  drawWaterSurface(surface, modelMatrix, arrayTex, tilemapTex, tileSize, u, tileDim = 128) {
    const one = this._waterOne, row = one[0];
    row[0] = surface; row[1] = modelMatrix; row[2] = arrayTex; row[3] = tilemapTex;
    this.drawWaterSurfaces(one, 1, tileSize, u, tileDim);
    row[0] = row[1] = row[2] = row[3] = null;   // a scratch keeps nothing alive past the call
  }

  /**
   * (the players' "fps issues in the exterior but
   * fine in the interior"): EVERY VISIBLE PIXEL'S WATER IN ONE CALL. The
   * streaming host drew each water pixel through its own drawWaterSurface,
   * and each call sent the whole frame block again - the matrices, the
   * clock and the wind, the sky, the fog, the shadow maps, the sun, the
   * moon, the lamps, the samplers - and turned blend, depth-mask, cull,
   * polygon offset and depth func on and off around its one draw: about 71
   * GL calls a pixel, 2,415 for a city's 34, of which ~1,500 set a value
   * already held. None of it can change between two pixels of one frame
   * (the host hands every pixel the same `u`, and nothing runs between
   * them). So the block goes up ONCE and the state goes on ONCE; per row,
   * in the order given - the blend is order-dependent - only what is the
   * pixel's own: its matrix, its tilemap on unit 2, its VAO, and the tile
   * array on unit 0 when it differs from the row before (another climate's
   * ground array), always for the first. Every draw samples the state it
   * sampled before, in the same order. On Windows, where Chrome draws
   * through ANGLE's D3D11 backend and a uniform call dirties its stage's
   * whole block for the next draw (no value compare), the fragment stage's
   * block goes up once a frame instead of once a water pixel.
   * @param {Array<Array<any>>} rows  [surface, modelMatrix, arrayTex, tilemapTex] rows; the first `n` are drawn
   * @param {number} n
   */
  drawWaterSurfaces(rows, n, tileSize, u, tileDim = 128) {
    if (!n) return;   // no water in sight: not a GL call, as when no pixel called
    this._close2D();   // the baseline back, before anything that needs it
    const gl = this.gl;
    const laneWater = !!(this._lane?.shadows && this.waterSurfaceProgramLane && this._shadows);   // EL7: the lane's water receives the sun map
    const L = laneWater ? this._wsLane : this._ws;
    this._use(laneWater ? this.waterSurfaceProgramLane : this.waterSurfaceProgram);
    this._csLoc.water = L.cloud; this._waterSurfaceFog = L.fog;
    if (!L.maskUploaded) { gl.uniform4uiv(L.mask, packWaterMask(WATER_DRAW_MASK_TABLE)); L.maskUploaded = true; }   // WATER-DRAW1
    this._waterFrameBlock(L, u, 0);
    gl.uniform1f(L.tileSize, tileSize);
    gl.uniform1i(L.tileDim, tileDim);
    gl.uniform1i(L.tileArr, 0);
    gl.uniform1i(L.tilemap, 2);
    this._drawWaterRows(L, rows, n);
  }

  /** WATER-NEXT 2: the water program's frame block, the terrain's water and the open sea alike (`open` 1: no tilemap,
   *  the whole sheet water), on the program the caller bound (the lane's when it shadows) - AUDIT WATER-NEXT G15: it
   *  binds none itself. `lift` the sheet's height over its grid (the sea's own, else the frame's). */
  _waterFrameBlock(L, u, open, lift = u.lift) {
    const gl = this.gl;
    gl.uniformMatrix4fv(L.proj, false, this._proj);
    gl.uniformMatrix4fv(L.view, false, this._view);
    gl.uniform1f(L.lift, lift);
    gl.uniform1i(L.open, open);
    gl.uniform1f(L.time, u.time);
    gl.uniform2f(L.windDir, u.windDir[0], u.windDir[1]);
    gl.uniform1f(L.windStrength, u.windStrength);
    gl.uniform1f(L.swell, u.swell);
    gl.uniform3fv(L.absorb, u.absorb);
    gl.uniform1f(L.rain, u.rain);
    gl.uniform3fv(L.zenith, u.zenith);
    gl.uniform3fv(L.horizon, u.horizon);
    gl.uniform3fv(L.tint, u.tint);
    gl.uniform1f(L.f0, u.f0);
    gl.uniform1f(L.shoreSoft, u.shoreSoft);
    this._bindUnderWater(L);
    this._bindRipples(L);
    this._uploadOcean(L, u.ocean);   // OCEAN-V2
    // the ground's own light, term for term, so the surface sits in the
    // frame the land beside it is lit in
    this._uploadCloudShadow('water');
    this._uploadFog(this._waterSurfaceFog);
    gl.uniform2fv(L.seaHaze, this._seaHaze);   // off ([0] 0) unless the host drew the far ring this frame
    if (L === this._wsLane && this._shadows) this._shadows.upload(L.shadow);   // EL7: the maps and the receiver's uniforms - the lane's program
    gl.uniform3fv(L.lightDir, this._lightDir);
    gl.uniform3fv(L.ambient, this._ambient);
    gl.uniform1f(L.sunScale, this._sunScale);
    gl.uniform3fv(L.sunColor, this._sunColor);
    gl.uniform3fv(L.moonDir, this._moonDir);
    gl.uniform1f(L.moonScale, this._moonScale);
    gl.uniform3fv(L.moonColor, this._moonColor);
    // AUDIT-EL F3: the water surface is a CLASSIC-SPACE program with sixteen
    // slots (waterSurface.js uPointLights[16]) whatever lane is installed:
    // it takes the nearest sixteen of the lane's forty-eight, and the
    // colours as the host gave them - not decoded, which is what the lane's
    // own programs take (_pointColorData) and would have dimmed every
    // lantern's reflection on the water.
    const count = Math.min(this._pointLights.length / 4, CLASSIC_MAX_LIGHTS);
    gl.uniform1i(L.pointCount, count);
    if (count > 0) gl.uniform4fv(L.pointLights, this._pointLights.subarray ? this._pointLights.subarray(0, count * 4) : this._pointLights.slice(0, count * 4));
    if (count > 0) gl.uniform3fv(L.pointColors, this._pointColorData(count, true));
    gl.uniform4fv(L.indirect, this._indirect);
    gl.uniform3fv(L.indirectColor, this._indirectColor);
  }

  /** WATER-NEXT 2: the draw state every water sheet takes, and the rows - [surface, modelMatrix, arrayTex, tilemapTex]
   *  (the open sea's rows carry no textures). */
  _drawWaterRows(L, rows, n) {
    this._close2D();   // every draw hands the baseline back first (a no-op after the callers' own)
    const gl = this.gl;
    gl.vertexAttrib1f(1, -NO_BED_DEPTH);   // a sheet without a bed: attribute 1 is a shallow constant (createWaterSheet) - AUDIT WATER-NEXT H2: negative, no bed under it (world/water/waterCorners.js SHEET_NO_BED)
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    // The surface is the ground's own triangles a hand's breadth up, and a world-space lift is worth less depth
    // farther away: at 800 units a 24-bit buffer resolves about the lift itself and the sea beyond lost the test. A
    // polygon offset is the same nudge in window depth at every distance; where even that rounds to nothing, LEQUAL,
    // since the surface's depth is never farther than the ground's.
    // The constant term only: a slope factor at a grazing view of a lake is hundreds of units per pixel and pulled
    // water in front of a boat or far shore; the lift already carries the sloped case.
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(0, WATER_LAYER_UNITS.surface);   // FIELD BUGS (the sea) #4: the sea's layers, one table (render/waterSurface.js WATER_LAYER_UNITS)
    gl.depthFunc(gl.LEQUAL);
    let bound = null;
    for (let i = 0; i < n; i++) {
      const row = rows[i], surface = row[0], arrayTex = row[2], tilemapTex = row[3];
      gl.uniformMatrix4fv(L.model, false, row[1]);
      if (i === 0 || arrayTex !== bound) {
        this._activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, arrayTex);
        bound = arrayTex;
        this.stats.texBinds++;
      }
      // the open sea's rows carry no tilemap: unit 2 is emptied for them, never left holding another pass's texture
      // (WebGL refuses a draw whose usampler2D unit holds a float texture, read or not - the sea's first real boot)
      if (tilemapTex || i === 0 || rows[i - 1][3]) {
        this._activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, tilemapTex ?? null);
        this.stats.texBinds++;
      }
      this._bindVao(surface.vao);
      gl.drawElements(gl.TRIANGLES, surface.indexCount, gl.UNSIGNED_INT, 0);
      this.stats.draws++;
    }
    this._activeTexture(gl.TEXTURE0);
    this._bindVao(null);
    gl.depthFunc(gl.LESS);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.vertexAttrib4f(1, 0, 0, 0, 1);   // the constant back to GL's own, for whatever program next leaves attribute 1 off
    gl.enable(gl.CULL_FACE);
  }

  /**
   * WATER-NEXT 2: THE OPEN SEA - Iliac Puddle No More's surface sheets (world/deepWater/deepWaterSurface.js) drawn as water by
   * the water's own program (`uOpen`: no tilemap, no bed - its depth is the scene copy's, the floor it carved), in the
   * mod's own place in the frame (its Transparent queue). `list` the mod's surfaces ({h: {surface: {vao, count}},
   * model}), `liftY` its height over the pixel, `color` the mod's tint, `arrayTex` the ground tile array whose water
   * texel colours the sea (the camera's climate).
   */
  drawSeaSurfaces(list, liftY, u, color, arrayTex) {
    if (!list.length) return;
    this._close2D();
    const gl = this.gl;
    // AUDIT WATER-NEXT G2: the sea takes its own copy of the frame. It draws in the mod's Transparent queue, after the
    // flats and the people; reading the copy the terrain's water took before them, it painted over every one of them it
    // stood in front of - a wading foe's legs, a corpse in the shallows - and they came and went with a pond in view
    this._underWater = undefined;
    const laneWater = !!(this._lane?.shadows && this.waterSurfaceProgramLane && this._shadows);
    const L = laneWater ? this._wsLane : this._ws;
    this._use(laneWater ? this.waterSurfaceProgramLane : this.waterSurfaceProgram);
    this._csLoc.water = L.cloud; this._waterSurfaceFog = L.fog;
    this._waterFrameBlock(L, u, 1, liftY);   // AUDIT WATER-NEXT P4: the sea's height beside the frame's uniforms, no copy of them a frame
    gl.uniform3f(L.openColor, color[0], color[1], color[2]);
    gl.uniform1i(L.tileArr, 0);
    const rows = this._seaRows;
    let n = 0;
    for (const it of list) {
      const part = it.h?.surface;
      if (!part) continue;
      const row = rows[n++] ??= [null, null, null, null];
      row[0] = this._seaSheet(part); row[1] = it.model; row[2] = arrayTex;
    }
    this._drawWaterRows(L, rows, n);
    for (let i = 0; i < n; i++) rows[i].fill(null);
  }
  /** A Deep Waters part as a sheet row's surface: its own VAO and index count (attribute 1 off: the constant), kept
   *  beside the part, never written on it. */
  _seaSheet(part) {
    let sheet = this._seaSheets.get(part);
    if (!sheet) this._seaSheets.set(part, sheet = { vao: part.vao, indexCount: part.count });
    return sheet;
  }

  /** Draw billboard batches facing the camera. Call after solid geometry. */
  /**
   * LPT1: THE FRAME'S LOW-POLY TREES, or null for none - drawn by drawBillboards
   * after its opaque flats, on the billboard program. `eye` and `radius`/`band` are the handover (a far picture whose
   * batch's `lptProto` is in `cut` - a handle whose 3D trees this frame draws - gives way inside the radius); `gpu` the trees'
   * buffers (render/lowPolyTreesRender.js); `runs` one handle's instances each - `drawStart` and `drawCount` its visible
   * ones in the instance buffer, its root `scale`, its `size` (w, h) and `sway`, and its submeshes' `subs` ({ offset in
   * bytes, count, tex, alpha - uMeshAlpha, color - uMeshColor, cull - 2 front faces alone }).
   * @param {{eye:number[], radius:number, band:number, gpu:any, runs:any[], cut:Set<any>}|null} frame
   */
  setLowPolyTrees(frame) { this._lpt = frame && frame.gpu ? frame : null; }

  /** the handover's uniform - on (the eye and the radius) or off. */
  _uploadLptCut(on) {
    const f = this._lpt, gl = this.gl;
    const L = this.bbLpt ?? NO_LPT_LOCS;   // a set bound before LPT1 (a test's stub) declares none
    if (on && f) gl.uniform4f(L.uLptCut, f.eye[0], f.eye[1], f.eye[2], f.radius);
    else gl.uniform4f(L.uLptCut, 0, 0, 0, 0);
    if (on && f) gl.uniform1f(L.uLptBand, f.band);
  }

  /** the trees' instanced draws - one a prototype's submesh, its visible instances - and the program left in flat
   *  mode. A submesh brings its material: its atlas, its colour, its cut, and its faces (a front-only material culls
   *  its back faces as the world's meshes do - AUDIT LPT A6). */
  _drawLowPolyTrees() {
    this._close2D();   // a draw closes the 2D run first (drawBillboards has; this says so of itself)
    const gl = this.gl, f = this._lpt, L = this.bbLpt ?? NO_LPT_LOCS;
    this._lptLast = f;   // TEMPORARY lptDebug: drawBillboards clears _lpt at its end, so a console call between frames reads this
    gl.uniform1f(L.uMesh, 1);
    this._uploadLptCut(1);
    const ld = this._lightDir;   // the sun's direction, toward it (the mesh path's uLightDir); its share by its scale (AUDIT LPT A2)
    const sun = this._clockLit ? Math.min(1, Math.max(0, (this._sunScale ?? 0) / LPT_SUN_FULL)) : 0;
    gl.uniform4f(L.uLptSun, ld?.[0] ?? 0, ld?.[1] ?? 1, ld?.[2] ?? 0, sun);
    gl.uniform3f(this.bbUOrigin, 0, 0, 0);
    if (this._bbTipOn) { gl.uniform3f(this.bbUTip, 0, 0, 0); this._bbTipOn = false; }
    this._bindVao(f.gpu.vao);
    this._bindEmission(this._blackTex);   // a tree glows nowhere
    let lastAlpha = -1, lastCull = 0, lr = -1, lg = -1, lb = -1;
    const dbg = this._lptDebugMode !== 'off' && this._lptDebugMode !== 'bright' ? this._lptDebugMode : null;   // TEMPORARY black-tree diagnostic (render/lptDebug.js)
    const gain = this._lptDebugMode === 'bright' ? LPT_BRIGHT_GAIN : 1;
    for (const run of f.runs) {
      if (!run.drawCount) continue;
      f.gpu.pointInstances(run.drawStart);
      gl.uniform3f(L.uMeshScale, run.scale[0], run.scale[1], run.scale[2]);
      gl.uniform2f(this.bbUSize, run.size[0], run.size[1]);
      gl.uniform1f(this.bbUSway, swayShare(run, windfallLawOn(this._windfall)));   // the mod's mask under its law (the far picture's)
      for (const sub of run.subs) {
        if (!sub.tex && !dbg) continue;
        this._bindTex0(dbg === 'atlas' ? (sub.tex ?? lptDebugTexture(this, 'missing', null)) : dbg ? lptDebugTexture(this, dbg, sub.atlas ?? null) : sub.tex);   // PERF-TEX3: unit 0 through its helper, the shadow kept
        const alpha = dbg ? 0 : sub.alpha;   // debug: every card opaque, so the whole mesh shows
        if (alpha !== lastAlpha) { gl.uniform1f(L.uMeshAlpha, alpha); lastAlpha = alpha; }
        const [r, g, b] = dbg === 'color' || dbg === 'atlas' ? [1, 1, 1] : sub.color;
        if (r !== lr || g !== lg || b !== lb) { gl.uniform3f(L.uMeshColor, r * gain, g * gain, b * gain); lr = r; lg = g; lb = b; }
        if (sub.cull !== lastCull) { if (sub.cull === 2) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE); lastCull = sub.cull; }
        gl.drawElementsInstanced(gl.TRIANGLES, sub.count, gl.UNSIGNED_INT, sub.offset, run.drawCount);
        this.stats.draws++;
      }
    }
    if (lastCull === 2) gl.disable(gl.CULL_FACE);   // the flats' pass draws both faces
    gl.uniform1f(L.uMesh, 0);
    this._bindVao(null);
  }

  /** LPT1: A LOW-POLY TREE ATLAS'S TEXTURE - `levels` of a mip chain allocated, filled after by uploadAtlasRows a band
   *  at a time (the build breathes between), sampled as the mod's own (Point: nearest, its mips nearest - AUDIT LPT A4),
   *  wrapped (REPEAT), and kept with the world's textures under retro mode's mip switch (AUDIT LPT A5). */
  createAtlasTexture(width, height, levels) {
    const gl = this.gl, tex = gl.createTexture();
    this._activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
    for (let i = 0, w = width, h = height; i < levels; i++, w = Math.max(1, w >> 1), h = Math.max(1, h >> 1)) gl.texImage2D(gl.TEXTURE_2D, i, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, this._retroMips ? levels - 1 : 0);   // RETRO1: no chain read while retro mode says so
    gl.bindTexture(gl.TEXTURE_2D, null);
    this._tex0Bound = null;
    this.lptAtlases.add(tex);
    return tex;
  }

  /** rows of an atlas's level - `y` from the level's bottom (the port's texel order), `rows` RGBA bottom-up. */
  uploadAtlasRows(tex, level, y, width, rows) {
    const gl = this.gl;
    this._activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    this._tex0Bound = null;   // this path owns unit 0
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, level, 0, y, width, rows.length / (width * 4), gl.RGBA, gl.UNSIGNED_BYTE, rows);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this._tex0Bound = null;
  }

  /** / EVERY ALLOCATION HAS AN OWNER: an atlas given back. */
  releaseAtlasTexture(tex) {
    if (!this.lptAtlases.delete(tex)) return;
    if (this._tex0Bound === tex) this._tex0Bound = null;
    this.gl.deleteTexture(tex);
  }

  /** (FIELD BUGS): HOLD BACK `batches`' blended flats (holdBlendedBillboards, in place), for
   *  drawHeld to draw after the passes that would paint over them - the renderer's one list, emptied by each hold and
   *  each draw, so nothing a frame held reaches the next. */
  holdBlended(batches) { holdBlendedBillboards(batches, this._heldFlats); }
  /** DRAW WHAT holdBlended HELD, in a drawBillboards of its own - and let it go. */
  drawHeld(camRight, camUp) {
    const held = this._heldFlats;
    if (held.length) this.drawBillboards(held, camRight, camUp);
    held.length = 0;
  }

  drawBillboards(batches, camRight, camUp) {
    this._close2D();   // the baseline back, before anything that needs it
    const gl = this.gl;
    // the still flats share their arena's VAO, so consecutive flats skip the bind on the shadow's word - and
    // a pass that bound an array of its own behind the shadow's back (a foreign pass that forgot markForeignPass) would
    // have every flat after it draw from that array. The shadow is forgotten on entry: one bind a call, then trusted -
    // nothing inside the call binds an array but through it (the low-poly trees included)
    this._lastVao = undefined;
    if (this._casting) this._shadows.recordBillboards(batches, this._flatWind, camRight, camUp, this._windfall);   // EL2 (EL3: with the basis); WINDFALL1: and the mod's law
    // the frame's planes, once a CALL - after the shadow
    // record above, on purpose: everything still CASTS, only the drawing
    // is culled, so no shadow disappears because its caster went off
    // screen. The planes are recomputed rather than cached on the frame
    // stamp because the panel bracket swaps _proj/_view without bumping
    // it; one 4x4 multiply a call is nothing beside what it saves.
    // the planes are SPHERE planes - normalised.
    // `frustumPlanes` leaves them unnormalised on purpose (frustum.js's
    // own note: the box test only asks for the sign, and normalising
    // would spend four square roots on nothing), and `sphereInPlanes`
    // compares `dot + d < -r`, which is only a world-space distance
    // against a world-space radius once the normal is a unit vector.
    // Fed the raw planes, the radius counts for 1/|n| of what it should
    // and a flat whose centre is just past a plane is culled while its
    // quad is still on screen - sprites popping as the camera turns, and
    // a small flat (a campfire) gone entirely while the air pass's
    // emitter, which culls through `spherePlanes`, still drew its bloom.
    // A ghost campfire. `spherePlanes` is the one home for this and
    // every other sphere cull in the tree already goes through it.
    const bbCull = !this._bbCullOff && !!this._proj && !!this._view;
    if (bbCull) spherePlanes(mat4Multiply(this._proj, this._view, this._bbPv), this._bbPlanes);
    this._use(this.bbProgram);
    this._uploadCloudShadow('bb');   // VC4
    // THE CALL'S OWN - the basis the host hands this call (the peers', the lantern card's, each their own)
    // and the wind, which the host sets for its flats' call and not with the frame
    gl.uniform3fv(this.bbURight, camRight);
    gl.uniform3fv(this.bbUUp, camUp);
    if (this.bbUFlatWind) gl.uniform4fv(this.bbUFlatWind, this._flatWind ?? ZERO_FLAT_WIND);   // one upload a call; uSway is the batch's
    if (this.bbUWindfallAxis) { gl.uniform4fv(this.bbUWindfallSway, this._windfallSway); gl.uniform4fv(this.bbUWindfallAxis, this._windfallAxis); }   // the mod's law, one upload a call
    const wfLaw = windfallLawOn(this._windfall);   // a batch's share is its mask under the mod's law
    // (Nerd-Garden-Co: "a deep audit on the enhanced lighting system ... performance improvements"): THE
    // FRAME BLOCK, ONCE A STAMP - PERF3's terrain law on the billboard program. Every call re-sent the camera, the fog,
    // the tint and the sun, forty-eight lights and their colours (decoded again: 144 Math.pow), the indirect, and the
    // lane's block - the three shadow arrays, the sun's matrices, the caster table, the eye, the contact block and the
    // grid: sixty-odd GL calls, and an interior makes eight of these calls a frame (its flats, blood, torches, decor,
    // drops, foes, watch and spells), none of which moved a value in it. A uniform is the PROGRAM's and holds until the
    // next upload to it, so the block goes up on the first call after the stamp moves - a frame, a restore, a setter
    // that changes a value in it, a seam that forgets the units (_forgetTextureShadows) - and is skipped after.
    // DW-F: the water column's frame, when a flat may take it (the batch's `dwColumn` turns it on, below)
    const bc = this.bbColumn ?? NO_COLUMN_LOCS;   // a set bound before DW-F (a test's stub) declares none
    const dwc = this._dwColumn && bc.uColumnOn ? this._dwColumn : null;
    if (this._bbFrameStamp !== this._frameStamp) {
      this._bbFrameStamp = this._frameStamp;
      gl.uniformMatrix4fv(this.bbUProj, false, this._proj);
      gl.uniformMatrix4fv(this.bbUView, false, this._view);
      gl.uniform1i(this.bbUTex, 0);
      this._uploadFog(this._bbFog);
      // Billboards take the scene's time-of-day light (DFU's ambient-lit
      // billboards): ambient plus the Lambert-average half of the sun term.
      // Clockless scenes keep the pre-R5 full-bright flats.
      if (this._clockLit) {
        // the flats have no normals, so the moon takes the same
        // Lambert-average half the sun does - a scalar on the tint.
        // under the lane the two terms are decoded FIRST and added in
        // linear (_c3 on each, into the two scratch triples).
        // AUDIT PERF-SUN/FOG F4 (pre-existing): THREE COLOURS,
        // THREE SCRATCHES. `mc` and `sc` were both handed `_decB`, so they
        // were the SAME Float32Array - and `sc`'s decode overwrote `mc`'s
        // contents before the very next statement read `mc`. The billboard
        // tint's MOON term was therefore computed from the SUN's colour, on
        // every flat in the world. This is the only site in the file that
        // holds more than one decoded colour live at once, which is why it
        // is the only one that could have it; found by the audit that had
        // just pinned PERF-FOG's decoded fog (gone since EL-DISTANCE) against the same hazard one method away.
        const am = this._c3(this._ambient, this._decA), mc = this._c3(this._moonColor, this._decB), sc = this._c3(this._sunColor, this._decC);
        gl.uniform3f(
          this.bbUTint,
          am[0] + mc[0] * this._moonScale * 0.5,
          am[1] + mc[1] * this._moonScale * 0.5,
          am[2] + mc[2] * this._moonScale * 0.5
        );
        gl.uniform3f(this.bbUSun, sc[0] * this._sunScale * 0.5, sc[1] * this._sunScale * 0.5, sc[2] * this._sunScale * 0.5);   // VC4: the sun's half, shadowed in the shader
      } else {
        gl.uniform3f(this.bbUTint, 1, 1, 1);
        gl.uniform3f(this.bbUSun, 0, 0, 0);
      }
      const bbCount = this._pointLights.length >> 2;
      gl.uniform1i(this.bbUPointCount, bbCount);
      if (bbCount > 0) gl.uniform4fv(this.bbUPointLights, this._pointLights);
      if (bbCount > 0) gl.uniform3fv(this.bbUPointColors, this._pointColorData(bbCount));
      gl.uniform4fv(this.bbUIndirect, this._indirect);
      gl.uniform3fv(this.bbUIndirectColor, this._c3(this._indirectColor));
      this._uploadEl('bb');   // EL1
      gl.uniform1i(this.bbUEmissionTex, 1);
      // DW-F: the column's frame rides the block (setWaterColumn moves the stamp); its switch starts the frame off
      gl.uniform1f(bc.uColumnOn, 0);
      this._bbColumnOn = 0;
      gl.uniform3f(this.bbUTip, 0, 0, 0);   // every flat stands until a felled tree says otherwise
      this._bbTipOn = false;
      gl.uniform4f(this.bbUDissolve, 0, 0, 0, 0);   // DISSOLVE: every flat whole until a burning one says otherwise - the shadow below is only true if this is sent
      this._bbDissolveOn = false;
      gl.uniform2f(this.bbUCrack, 0, 0);   // VEIN-CRACKS: every flat whole until a worked vein's batch says otherwise
      this._bbCrackOn = false;
      gl.uniform4f(this.bbUGlint, 0, 0, 0, 0);   // no glint until a winding-up foe's batch says otherwise
      this._bbGlintOn = false;
      gl.uniform3f(this.bbUBatchTint, 1, 1, 1);   // ARENA5: every flat unwashed until a washed batch says otherwise
      gl.uniform1f(this.bbUBatchDye, 0);   // and undyed
      this._bbTintOn = false;
      // every flat a flat, and none giving way, until a far picture's batch or the trees say otherwise
      gl.uniform1f((this.bbLpt ?? NO_LPT_LOCS).uMesh, 0);   // flat mode, the handover off (a test's stub set declares neither)
      gl.uniform4f((this.bbLpt ?? NO_LPT_LOCS).uLptCut, 0, 0, 0, 0);
      this._bbLptCutOn = 0;
      if (this._dwColumn && bc.uColumnOn) {
        const dw = this._dwColumn, v = this._view;
        this._dwCamFwd[0] = -v[2]; this._dwCamFwd[1] = -v[6]; this._dwCamFwd[2] = -v[10];   // the camera's forward: minus the view's third row
        gl.uniform3fv(bc.uDwCamFwd, this._dwCamFwd);
        gl.uniform1f(bc.uSeaY, dw.seaY);
        gl.uniform4fv(bc.uTopColor, dw.topColor);
        gl.uniform1f(bc.uTopVision, dw.topVision);
        gl.uniform2fv(bc.uSurfaceScroll, dw.surfaceScroll);
        gl.uniform3fv(bc.uPixelOrigin, dw.origin);
      }
      if (bc.uSurfaceTex) gl.uniform1i(bc.uSurfaceTex, BB_SURFACE_UNIT);   // a sampler of its own, never the flat's picture's unit
    }
    // DW-F: the water column's surface, when a flat may take it - bound every call, since unit 6 is no frame block's
    // to trust (the block below the stamp carries the column's uniforms)
    if (dwc) {
      this._activeTexture(gl.TEXTURE0 + BB_SURFACE_UNIT);
      gl.bindTexture(gl.TEXTURE_2D, dwc.surfaceTexture ?? null);
      this._activeTexture(gl.TEXTURE0);
    }
    gl.disable(gl.CULL_FACE);
    // Two phases: opaque flats first (classic cutout), then SPECTRAL
    // batches blended with depth-writes off - ghosts keep their 180
    // alpha (~70% visible) and their emission map (red eyes + the
    // V^1.9 body glow). Rendering's last queue row, classic-visuals
    // direction (Nerd-Garden-Co).
    // PERF3: A BATCH'S TEXTURE KEY IS MINTED ONCE PER FRAME IT CHANGES,
    // and the two texture binds are skipped when the batch before wore
    // the same key. The cutout pass is order-free (depth written, alpha
    // discarded, no blend), so it is SORTED by key first: the same tree
    // record across forty pixels used to bind its textures forty times
    // and now binds them once. The blended pass keeps its back-to-front
    // order and only skips the repeats it happens to have.
    // order-free but for an exact depth TIE, where the first
    // drawn keeps the pixel - so the sort is by bucket now and gives the
    // very order the string sort gave (billboardKey.js sortByKey).
    let lastKey = null;
    let lastDark = false;   // CSA-B: the last flat's emissionOff
    let lastSway = null;   // WIND3
    let lastFlash = null;   // HITFLASH1
    let lastGlow = null;   // ELITE FOES
    // Size and origin are uploaded only when they change, as the sway and key's textures already were: the sort puts
    // one record's batches together and they share its size (783 size uploads a frame on the harness town, 65 after).
    // Exact, since a uniform is the program's and holds until the next upload; the lasts are this call's (NaN matches
    // nothing) and never carried to a call that may run another program. A flip is the sign of `w`.
    let lastW = NaN, lastH = NaN, lastOx = NaN, lastOy = NaN, lastOz = NaN;
    const drawOne = (b) => {
      const key = billboardKey(b);   // the key follows every field it is made of (billboardKey.js)
      const tex = this.textures.get(key) ?? this._textureMissed(key);   // FIELD BUGS a picture let go is made again
      if (!tex) return;
      // CSA-B: `emissionOff` - a flat whose material's _EmissionColor is black (Come Sail Away's SetLights on an
      // unlit lantern) binds no emission map; a change of it forgets the last key, so a lit and an unlit lantern of
      // one record never share a bind (and a pass with no such flat never rebinds for it)
      if (!!b.emissionOff !== lastDark) { lastDark = !!b.emissionOff; lastKey = null; }
      if (key !== lastKey) {
        this._activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        this._activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, (!b.emissionOff && this.emissionTextures.get(key)) || this._blackTex);
        this._tex0Bound = null;   // and unit 0 with it - this path binds its own and keeps its own `lastKey` skip
        this._tex1Bound = null;   // this path has skipped on `lastKey` since it was written, so it needs no shadow of its own - but it OWNS unit 1 while it runs, and the mesh loop's shadow cannot speak for it afterwards
        this.stats.texBinds += 2;
        lastKey = key;
      }
      const w = b.size.w, h = b.size.h;
      if (w !== lastW || h !== lastH) { gl.uniform2f(this.bbUSize, w, h); lastW = w; lastH = h; }   // PERF-EXT11
      const o = b.origin || ZERO_ORIGIN;
      if (o[0] !== lastOx || o[1] !== lastOy || o[2] !== lastOz) { gl.uniform3f(this.bbUOrigin, o[0], o[1], o[2]); lastOx = o[0]; lastOy = o[1]; lastOz = o[2]; }   // PERF-EXT11
      const sw = swayShare(b, wfLaw);   // the batch's share of the lean, uploaded when it changes between batches; its mask under the mod's law
      if (sw !== lastSway) { gl.uniform1f(this.bbUSway, sw); lastSway = sw; }
      const tp = b.tip;   // a felled tree's fall ([x, z, angle]); every other batch stands
      if (tp || this._bbTipOn) { gl.uniform3f(this.bbUTip, tp ? tp[0] : 0, tp ? tp[1] : 0, tp ? tp[2] : 0); this._bbTipOn = !!tp; }
      const col = dwc && b.dwColumn ? 1 : 0;   // DW-F: a flat in a carved sea takes the column's share
      if (col !== this._bbColumnOn) { gl.uniform1f(bc.uColumnOn, col); this._bbColumnOn = col; }   // the program's switch, sent when a flat changes it
      const hf = b.hitFlash || 0;   // a struck body's red, uploaded when it changes between batches
      if (hf !== lastFlash) { gl.uniform1f(this.bbUHitFlash, hf); lastFlash = hf; }
      const eg = b.eliteGlow || 0;   // ELITE FOES: the glow's pulse, uploaded when it changes between batches
      if (eg !== lastGlow) { gl.uniform1f(this.bbUEliteGlow, eg); lastGlow = eg; }
      const gt = b.glint;   // a wind-up's glint ([r, g, b, strength]); every other batch none - sent when a glinting batch comes or goes
      if (gt || this._bbGlintOn) { gl.uniform4f(this.bbUGlint, gt ? gt[0] : 0, gt ? gt[1] : 0, gt ? gt[2] : 0, gt ? gt[3] : 0); this._bbGlintOn = !!gt; }
      const ep = eg !== 0 ? b.elitePad : (gt ? TELL_GLINT_PAD : null);   // ELITE FOES: the widened quad (an elite's, or its corpse's) and the embers' clock; a glint's outline the room it needs
      if (ep || this._bbPadOn) { gl.uniform4f(this.bbUElitePad, ep ? ep[0] : 0, ep ? ep[1] : 0, ep ? ep[2] : 0, ep ? ep[3] : 0); this._bbPadOn = !!ep; }
      if (eg !== 0) gl.uniform1f(this.bbUEliteTime, (performance.now() / 1000) % 3600);   // the embers' and the corpses' pulse clock (one clock, every elite batch)
      const dv = b.dissolve;   // DISSOLVE: a body burning away or gathering through a portal ([share, r, g, b]); every other batch whole
      if (dv || this._bbDissolveOn) { gl.uniform4f(this.bbUDissolve, dv ? dv[0] : 0, dv ? dv[1] : 0, dv ? dv[2] : 0, dv ? dv[3] : 0); this._bbDissolveOn = !!dv; }
      const ck = b.crack;   // a worked vein's ([share, seed]); every other batch whole - sent when a cracked batch comes or goes
      if (ck || this._bbCrackOn) { gl.uniform2f(this.bbUCrack, ck ? ck[0] : 0, ck ? ck[1] : 0); this._bbCrackOn = !!ck; }
      const tn = b.tint;   // ARENA5: a batch's wash ([r, g, b]); every other batch white - sent when a washed batch comes or goes
      if (tn || this._bbTintOn) { gl.uniform3f(this.bbUBatchTint, tn ? tn[0] : 1, tn ? tn[1] : 1, tn ? tn[2] : 1); gl.uniform1f(this.bbUBatchDye, tn ? b.dye ?? 0 : 0); this._bbTintOn = !!tn; }   // its dye with it
      const lc = b.lptProto && this._lpt?.cut.has(b.lptProto) ? 1 : 0;   // a far picture gives way to its 3D tree near the eye - sent when that changes between batches
      if (lc !== this._bbLptCutOn) { this._uploadLptCut(lc); this._bbLptCutOn = lc; }
      this._bindVao(b.vao);
      gl.drawElements(gl.TRIANGLES, b.indexCount, gl.UNSIGNED_INT, b._ibOff | 0);   // PERF-ARENA: a still batch's range of its arena's indices
      this.stats.draws++;
    };
    gl.uniform1i(this.bbUSpectral, 0);
    gl.uniform4f(this.bbUConceal, 0, 0, 0, 0);   // plain unless a batch says otherwise
    const opaque = this._bbOpaque ??= [];
    opaque.length = 0;
    const bnd = this._bbBloodNDirt ??= [];
    bnd.length = 0;
    // a batch is keyed for the
    // sort below, which reads `b._bbKey`, and no longer for anyone else.
    // AUDIT PERF-CROWD2 F1 keyed every batch BEFORE the cull because the
    // shadow and air replays took `b._bbKey` as it stood; they re-key
    // through billboardKey themselves now, which also covers the batch
    // records without drawing (recordShadowBillboards) - the
    // one this pass never saw, and so never keyed.
    for (const b of batches) {
      if (b.castOnly) continue;   // MWNPC5b: a foe stood in its Morrowind body - its billboard draws nothing (recorded above, the shadow pass passes it over - MWNPC16: the body casts)
      if (isSpectralArchive(b.archive) || b.conceal) continue;
      if (bbCull && !this._bbVisible(b)) { this.stats.bbCulled++; continue; }   // PERF-CROWD2
      billboardKey(b);
      opaque.push(b);
      if (b.bloodNDirt) bnd.push(b);
    }
    sortByKey(opaque);   // LA-COST2: the key order the string sort gave (a depth tie keeps its first-drawn flat), by bucket (billboardKey.js)
    for (const b of opaque) drawOne(b);
    opaque.length = 0;
    // LPT1: THE LOW-POLY TREES, on this program with this frame's light - and the lasts forgotten, since they bind their
    // own atlases and send their own size and origin. Drawn ONCE: the frame's set is spent here, so a later call this
    // frame (a spell, the gibs) or a scene the host leaves for (an interior) draws none and gives no picture way
    if (this._lpt?.runs.length) {
      // AUDIT LPT A1: the trees take none of the last flat's own state - a struck peer sorted last flashed every tree
      if (lastFlash !== 0) { gl.uniform1f(this.bbUHitFlash, 0); lastFlash = 0; }
      if (lastGlow !== 0) { gl.uniform1f(this.bbUEliteGlow, 0); lastGlow = 0; }
      if (this._bbPadOn) { gl.uniform4f(this.bbUElitePad, 0, 0, 0, 0); this._bbPadOn = false; }
      if (this._bbDissolveOn) { gl.uniform4f(this.bbUDissolve, 0, 0, 0, 0); this._bbDissolveOn = false; }
      if (this._bbCrackOn) { gl.uniform2f(this.bbUCrack, 0, 0); this._bbCrackOn = false; }   // VEIN-CRACKS: the trees take no vein's seams
      if (this._bbTintOn) { gl.uniform3f(this.bbUBatchTint, 1, 1, 1); gl.uniform1f(this.bbUBatchDye, 0); this._bbTintOn = false; }
      if (this._bbColumnOn) { gl.uniform1f(bc.uColumnOn, 0); this._bbColumnOn = 0; }
      this._drawLowPolyTrees();
      lastKey = null; lastW = NaN; lastH = NaN; lastOx = NaN; lastOy = NaN; lastOz = NaN; lastSway = null;
      this._bbLptCutOn = -1;
    }
    this._lpt = null;
    if (bnd.length && this.drawBloodOverlays(bnd, camRight, camUp)) { this._use(this.bbProgram); lastKey = null; }
    bnd.length = 0;
    // The BLENDED phase: the spectral batches and the concealed
    // ones together, depth-writes off, drawn BACK TO FRONT by their
    // origin's distance from the camera so a translucent foe behind
    // another shows through it rather than over it. ECV1's batches
    // carry one uConceal each (the mode, the opacity, the host's clock,
    // the foe's phase); a spectral batch keeps its flag, which the
    // shader reads only when uConceal says plain.
    let blended = null;
    for (const b of batches) {
      if (!billboardBlended(b)) continue;   // MWNPC5b: nor in the blended phase (cast-only); GRASS-PORTAL: one test
      if (bbCull && !this._bbVisible(b)) { this.stats.bbCulled++; continue; }   // PERF-CROWD2: the ghosts and the concealed too
      (blended ??= []).push(b);
    }
    if (blended) {
      const cp = this._camPos;
      const d2 = (b) => { const o = b.origin || ZERO_ORIGIN; const dx = o[0] - cp[0], dy = o[1] - cp[1], dz = o[2] - cp[2]; return dx * dx + dy * dy + dz * dz; };
      blended.sort((a, b) => d2(b) - d2(a));
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      for (const b of blended) {
        const c = b.conceal;
        gl.uniform1i(this.bbUSpectral, isSpectralArchive(b.archive) ? 1 : 0);
        gl.uniform4f(this.bbUConceal, c ? c.mode : 0, c ? c.alpha : 0, c ? c.t : 0, c ? c.phase : 0);
        drawOne(b);
      }
      gl.uniform4f(this.bbUConceal, 0, 0, 0, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    this._activeTexture(gl.TEXTURE0);
    this._bindVao(null);
    gl.enable(gl.CULL_FACE);
    this._use(this.program);
  }

  /** Draw one placed mesh: bind per-submesh texture, indexed draw per range. */
  /**
   * @param {Map<string,string>|null} texRemap - optional
   *   "archive_record" -> "archive_record" texture substitution (climate
   *   swaps; UVs stay original-archive, the SetDungeonTextures pattern).
   */
  /** One warning per distinct shape, not one per frame. */
  _warnMissingMesh(mesh, modelMatrix = undefined) {
    this._missingMeshes ??= new Set();
    const why = mesh == null ? 'no mesh' : !mesh.vao ? 'no vao'
      : !mesh.subMeshes?.length ? 'no subMeshes' : 'no matrix';
    const key = `${why}:${mesh?.name ?? mesh?.modelId ?? '?'}`;
    if (this._missingMeshes.has(key)) return;
    this._missingMeshes.add(key);
    console.warn(`[renderer] drawMesh skipped a draw with ${why} - a model is missing from this scene, not from the frame loop`, mesh, modelMatrix);
  }

  /**
   * ROAD-C c2/S6: THE AUTOMAP'S WIREFRAME MODE, and a RECORDED
   * SUBSTITUTION stated at its true size.
   *
   * DFU draws wireframe with a GEOMETRY SHADER: `geom` hands each
   * fragment the triangle's barycentric distances and the fragment
   * shader keeps only `exp2(-4*d*d) >= 0.1`, writing a CONSTANT colour
   * on the kept fragments. WebGL2 has no geometry shader stage, so the
   * port draws `gl.LINES` over an edge index buffer instead.
   *
   * THE LOSS IS SMALL, and this is why: DFU's falloff is HARD-CLIPPED at
   * I < 0.1 and the kept fragments are a flat (0.9,0.9,0.7,0.6) /
   * (0.25,0.25,0.25,0.6) - there is no soft falloff to lose, only a
   * ~0.9 px hard band. The two real deltas are (a) WebGL2 caps
   * `lineWidth` at 1 px on every desktop driver, so the band is 1 px
   * rather than ~0.9, and (b) quad diagonals - which DFU's per-triangle
   * barycentrics draw as well, so they are parity, not a defect.
   * DO NOT "fix" this with a barycentric vertex variant: that needs a
   * de-indexed copy of every mesh (three unique vertices per triangle),
   * which doubles automap-eligible vertex memory for under a pixel.
   *
   * The line index buffer is built ONCE per mesh, on the first
   * wireframe draw, and freed with the mesh. It gets its OWN VAO over
   * the mesh's OWN vertex buffers - no vertex data is duplicated - and
   * that second VAO is not a nicety: a WebGL2 VAO captures its
   * ELEMENT_ARRAY_BUFFER binding, so drawing lines through the mesh's
   * VAO would have to swap the triangle EBO out and back on every
   * single draw, and one missed restore silently corrupts every later
   * triangle draw of that mesh with no error anywhere.
   */
  drawMeshWire(mesh, modelMatrix, texRemap = null) {
    this._drawMeshBundle(mesh, modelMatrix, texRemap, true);
  }

  /** Lazily expand a mesh's triangles into edge pairs, with a VAO of
   *  their own over the mesh's existing vertex buffers. Answers null
   *  for a bundle that kept no indices (nothing to line-draw). */
  _ensureWireMesh(mesh) {
    if (mesh._wire !== undefined) return mesh._wire;
    if (!mesh.triIndices || !mesh.buffers || mesh.buffers.length < 3) {
      mesh._wire = null;
      return null;
    }
    const gl = this.gl;
    const { indices, ranges } = buildWireIndices(mesh.triIndices, mesh.subMeshes);
    const vao = gl.createVertexArray();
    this._bindVao(vao);
    // the SAME three vertex buffers createMesh built, in its layout
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffers[0]);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffers[1]);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffers[2]);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
    const ebo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    this._bindVao(null);
    mesh._wire = { vao, ebo, ranges, indexCount: indices.length };
    return mesh._wire;
  }

  /** `noShadow` (AUDIT WAGON-HITCH B2): the draw casts nothing into the sun's cascades - a mesh drawn GROWN under the
   *  travel view (OW-BIG's law: a grown figure casts no giant's shadow, as the sprite's selfCard and peerRiders'
   *  noShadow are off). */
  drawMesh(mesh, modelMatrix, texRemap = null, { noShadow = false, translucent = 0 } = {}) {
    this._close2D();   // the baseline back, before anything that needs it
    if (this._rwOutside && this._rwSkips(mesh)) return;   // RW1: the view out leaves out what a context asked it to (outsideViewSkip)
    // (render/meshAlpha.js): A TRANSLUCENT DRAW - its texels' alpha times `translucent` over what is drawn, depth
    // tested and never written, no shadow cast; the caller draws it after the opaque world, back to front
    if (translucent > 0) { this._drawTranslucent(mesh, modelMatrix, texRemap, Math.min(translucent, 1)); return; }
    this._drawMeshBundle(mesh, modelMatrix, texRemap, false, noShadow);
  }

  /** the translucent draw's state, set and put back around the one bundle - blending straight alpha over (the
   *  destination's alpha kept at one: `ONE, ONE_MINUS_SRC_ALPHA` on alpha), the depth mask off, `uMeshAlpha` the share -
   *  so no draw after it inherits any of it. */
  _drawTranslucent(mesh, modelMatrix, texRemap, alpha) {
    const gl = this.gl;
    this._use(this.program);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.uniform1f(this.uMeshAlpha, alpha);
    try {
      this._drawMeshBundle(mesh, modelMatrix, texRemap, false, true);
    } finally {
      this._use(this.program);
      gl.uniform1f(this.uMeshAlpha, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  }

  _drawMeshBundle(mesh, modelMatrix, texRemap, wire, noShadow = false) {
    this._close2D();   // the baseline back, before anything that needs it
    // Never traps: an absent mesh or one whose subMeshes never arrived is missing game data, and missing data costs
    // the thing missing, never the run. `mesh.vao` on a null threw out of the frame loop and the whole scene died for
    // one absent model (a real Firefox player hit it). Warn once per key.
    if (!mesh?.vao || !mesh.subMeshes?.length || modelMatrix == null) {
      // THE MATRIX BELONGS IN THIS GUARD TOO, and the first version of
      // it did not have it: the crash from the field was a null
      // MATRIX, not a null mesh. `uniformMatrix4fv(uModel, false,
      // null)` throws because Float32List is a non-nullable WebIDL
      // union - one statement below the mesh check, inside the same
      // function, so the minified frame is identical and the guard
      // read as though it covered the reported crash while the real
      // producer walked straight past it.
      this._warnMissingMesh(mesh, modelMatrix);
      return;
    }
    const gl = this.gl;
    const wireMesh = wire ? this._ensureWireMesh(mesh) : null;
    if (wire && !wireMesh) return;
    // Every draw entry point owns its program binding (drawTerrain /
    // drawBillboards / drawWater already do) - R9 interleaved terrain
    // draws before the model loop, which silently ran meshes on the
    // terrain program and vanished every building (caught by Nerd-Garden-Co).
    // EV6: ownership now flows through the _use shadow - the bind is
    // still this call's to account for, it just costs nothing when the
    // program is already bound.
    this._use(this.program);
    this._uploadCloudShadow('mesh');   // VC4
    gl.uniformMatrix4fv(this.uModel, false, modelMatrix);
    if (!wire && !noShadow && this._casting) this._shadows.recordMesh(mesh, modelMatrix, texRemap, 1 - (this._dissolve ?? 1));   // EL2; AUDIT BAY A12: a fading ship's share of her shadow; AUDIT WAGON-HITCH B2: never a grown mesh's
    this._bindVao(wire ? wireMesh.vao : mesh.vao);
    for (let smi = 0; smi < mesh.subMeshes.length; smi++) {
      const sm = mesh.subMeshes[smi];
      // Resolved textures cache on the sub-mesh, stamped with the texture generation and the remap's identity: the
      // old body built a string key per sub-mesh, per placement, per frame and hashed it twice. A miss is
      // deliberately not stamped, since the texture may still be streaming in and caching the miss would blank the
      // model until the next upload bump.
      let tex;
      if (sm._evGen === this._texGen && sm._evRemap === texRemap) {
        tex = sm._evTex;
      } else {
        // The key is minted once per sub-mesh and kept: the stamp validates the remap by identity and the streaming
        // world mints a fresh texRemap per map pixel over shared GPU meshes, so an archetype in N pixels missed N
        // times a frame.
        const key = sm._evKey ?? (sm._evKey = `${sm.textureArchive}_${sm.textureRecord}`);
        const resolved = texRemap && texRemap.has(key) ? texRemap.get(key) : key;
        // FIELD BUGS a material let go is made again BEFORE the flat's cutout of the same record
        // can stand in for it (the INCIDENT slits)
        tex = this.textures.get(resolved + '#opaque') ?? this._textureMissed(resolved + '#opaque') ?? this.textures.get(resolved) ?? this._textureMissed(resolved);   // the mesh material (alphaIndex -1) first
        if (tex) {
          sm._evTex = tex;
          sm._evEmis = this.emissionTextures.get(resolved) || this._blackTex;
          sm._evEmisWhite = this.emissionWhite.has(resolved);
          // RW1: what the sub-mesh's glass is - DFU's window mask (the rooms' outdoors, the street's indoors), or an
          // interior's declared glass on the emission unit where no emission map is - and whether its picture is a cutout
          const glassMask = sm._evEmis === this._blackTex ? this.glassMasks?.get(resolved) : undefined;
          if (glassMask) sm._evEmis = glassMask;
          sm._evWin = glassMask ? GLASS_INTERIOR : this.windowMasks?.has(resolved) ? GLASS_EXTERIOR : GLASS_NONE;
          sm._evCut = !!this._cutoutArt?.has(tex);
          if (sm._evCut) mesh._evAnyCut = true;   // the shadow replay draws this mesh's sub-meshes one by one, the cut ones cut
          sm._evGen = this._texGen;
          sm._evRemap = texRemap;
        }
      }
      if (!tex) continue;
      // F49: an auto-emissive record's mask is its own albedo and wears
      // Color.white; only a window mask wears the window style.
      const emisColor = sm._evEmisWhite ? EMISSION_WHITE : this._windowEmission;
      if (this._emissionColorUp !== emisColor) {
        gl.uniform3fv(this.uEmissionColor, this._c3(emisColor));   // EL1
        this._emissionColorUp = emisColor;
      }
      if (sm._evWin || sm._evCut || this._rwModeUp !== 0 || this._rwCutUp !== 0) this._rwSubMesh(sm, modelMatrix, wire ? null : mesh);   // RW1: the window mode and the cutout, sent when they change
      this._bindEmission(sm._evEmis);   // skipped when it is already the one on the unit, which it usually is
      this._bindTex0(tex);   // a bundle whose sub-meshes repeat an archive re-bound the same texture every time
      if (wire) {
        const range = wireMesh.ranges[smi];
        gl.drawElements(gl.LINES, range.count, gl.UNSIGNED_INT, range.start * 4);
        this.stats.draws++;   // F50: every gl.draw* site carries its own count
      } else {
        gl.drawElements(gl.TRIANGLES, sm.primitiveCount * 3, gl.UNSIGNED_INT, sm.startIndex * 4);
        this.stats.draws++;
      }
    }
    if (this._rwModeUp > 0 || this._rwCutUp > 0) this._rwRest();   // RW1: no other draw on the mesh program inherits a window mode or a cutout
    // EV6: no trailing unbind - the sorted drawLists mean the next
    // drawMesh is very often the SAME mesh, and the shadow then skips
    // the whole bind. Everything that binds a VAO or an element buffer
    // in this file goes through _bindVao (or binds its own fresh VAO
    // first), so nothing can capture state into the one left bound.
  }
}
