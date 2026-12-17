// @ts-check
// Renderer's bottom layer: its two lazily minted fields and the constructor's body, which renderer.js's constructor
// still runs after every field; the body is a method because only a method can carry @this for TS.
import { CLOUD_SHADOW_GLSL } from '../cloudShadow.js';
import { installLptDebug } from '../lptDebug.js';   // TEMPORARY: the black-tree diagnostic's switch
import { pageParam } from '../../systems/pageQuery.js';
import { startPrograms } from '../glProgram.js';
import { CLUSTER_NEAR, CLUSTER_Z_SCALE } from '../lightClusters.js';
import { cullDisabled } from '../frustum.js';
import { PerfMeter, perfOn, perfZones, perfCpu, setMeter } from '../perfMeter.js';
import { FS, WATER_VS, WATER_FS, TERRAIN_FS } from './lawSetupShaders.js';
import { CHAR_FS } from './lawSetupSprites.js';
import { BB_FS, DECAL_FS } from './lawSetupBillboards.js';
import { gpuNameOf, CLASSIC_MAX_LIGHTS } from './lawSetupTables.js';
import { WATER_MAP_COLOR } from '../underwaterFog.js';
import { WATER_SURFACE_VS, waterSurfaceFs } from '../waterSurface.js';
import { lightList } from '../lightId.js';

/** @typedef {import('../renderer.js').Renderer} Renderer */

/** `_WaterLevel`'s shader default: below every dungeon floor, so a dry block tints nothing. */
export const AUTOMAP_NO_WATER = -10000;
/** `_WaterColor` AS THE AUTOMAP MATERIAL ACTUALLY CARRIES IT, which is
 *  NOT the shader's property default. DaggerfallAutomap.shader:27
 *  declares `_WaterColor = (0.0,0.3,0.5,0.4)`, but that value is dead:
 *  Automap.cs:2589-2590 mints the ONE automap material and immediately
 *  does `automapMaterial.SetColor("_WaterColor",
 *  PlayerEnterExit.UnderwaterFog.waterMapColor)` before the injection
 *  event is raised, and AutomapModel.cs:83 `Instantiate(automapMaterial)`
 *  copies that material onto every automap submesh - so every flooded
 *  fragment in the game lerps toward waterMapColor. AddWater
 *  (:1982-2001) sets only `_WaterLevel` and never touches the colour.
 *  ONE SOURCE OF TRUTH: the number lives in underwaterFog.js, where DFU
 *  keeps it (UnderwaterFog.cs:28, its only assignment in the tree), and
 *  the automap reads it off that object rather than re-declaring it. */
export const AUTOMAP_WATER_COLOR = WATER_MAP_COLOR;

export class RendererState {
  // two fields this class mints LAZILY, with `??=` at their point
  // of use, and so never declares anywhere a reader or a checker can see
  // them. Both are scratch the draw path reuses rather than reallocates;
  // declaring them costs nothing at runtime (the `??=` still does the
  // minting) and means a typo at either use site is an error instead of a
  // second, permanently-empty field.
  /** the billboard pass's reused opaque list, sorted per frame and emptied after (never a frame's allocation) */
  /** @type {Array<any>|null} */ _bbOpaque = null;
  /** @type {Array<any>|null} */ _bbBloodNDirt = null;
  /** _warnMissingMesh's one-warning-per-shape memory */
  /** @type {Set<string>|null} */ _missingMeshes = null;

  /** @this {Renderer} */
  _construct(canvas) {
    this.canvas = canvas;
    // `powerPreference: 'high-performance'` - on a machine with two GPUs (most gaming laptops)
    // the browser may otherwise draw the game on the integrated one; a player at 5 fps on every setting, playable only
    // at 800x600, is that shape. One GPU: no change. The desktop app asks Chromium the same at launch (app/main.cjs).
    const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 required');
    this.gl = gl;
    this._shadowCacheWanted = true;   // SC1: the static shadow cache's door (setShadowCache - the lane's install reads the page's, shadowPass.js shadowCacheOn); CACHE-COPY: on, as SC1 built it

    // THE WORLD PROGRAM SET - mesh, character, billboard, terrain -
    // is BUILT as a unit and INSTALLED as a unit, because the Enhanced
    // Lighting lane (render/enhancedLighting.js) replaces all four
    // fragment shaders at once (setLightingLane). The classic set is
    // built here and is all a classic page ever compiles.
    this._csLoc = {};   // EE5 / VC4: the cloud shadow map's uniforms, one pair per program that lights by the sun (the water pair joins below)
    this._lane = null;       // the installed lane, or null for classic
    this._laneSet = null;    // the lane's compiled set, kept across a swap back and forth
    this._exposure = 1;      // the lane's exposure; inert on the classic set
    this._shadows = null;    // EL2: the ShadowPass while a lane that asks for shadows is installed
    this._shadowPass = null; // ...built once and kept across swaps, like the lane's programs
    this._air = null;        // EL3: the AirPass while a lane that asks for it is installed AND the page's door is open
    this._airPass = null;
    this._sceneGrade = null;   // the frame's grade, taken by its resolve (setSceneGrade)
    this._airWanted = false;
    this._frameFbo = null;   // EL4: the frame image the world pass draws into while the air is on (null = the canvas)
    // DFU's retro mode (render/retroPass.js, systems/retroMode.js). The source is a function answering the
    // frame's retro config or null - main.js hands it systems/retroMode.js's retroFrameConfig, so this file never
    // reads the settings store; it is asked once per WORLD frame
    this._retro = null;         // the RetroPass, built on the first retro frame
    this._retroSource = null;
    this._retroFrame = null;    // the retro world frame in flight: its image, its effect, the rect it presents to, its depth
    this._retroOwed = false;    // a retro image is drawn and not yet presented
    this._retroMips = true;     // whether the world's textures read their mip chains (TextureReader's retro arm)
    // the render scale's source (systems/renderScale.js renderScaleSetting, handed over by main.js as the
    // retro source is) - a function answering the frame's scale, 1 the whole canvas. Null (every test's) is 1
    this._scaleSource = null;
    // the GPU the browser actually draws on, read ONCE here and never per frame - the FPS counter's line
    this.gpuName = gpuNameOf(gl);
    this._replacements = new WeakSet();   // AUDIT RETRO1 A4: replacement textures (TryImportTexture) - DFU's retro arm never reaches them
    this._scissor = null;       // AUDIT RETRO1 B3: the live screen scissor as gl.scissor took it, or null - the present lifts it and puts it back
    this._spriteDepth = 0;   // AUDIT-EL F2: inside renderCharacterSprite (a foreign rect: no AO)
    this._clusters = null;        // LC1: the grid's workspace, made with the lane's textures
    this._clusterTex = null;      // LC1: { grid, list } - the two integer textures the world shaders read
    this._clustersLive = false;   // LC1: this frame's grid is built and the shader may walk it
    this._clustersWanted = true;  // LC1: `?clusters=off` (setClusters)
    this._clusterRect = new Float32Array(4);
    this._clusterZ = new Float32Array([1 / CLUSTER_NEAR, CLUSTER_Z_SCALE]);
    this._camFwd = new Float32Array(4);
    this._panelLane = null;  // AUDIT-EL F7: the lane a panel bracket suspended
    this._studioDepth = 0;   // AUDIT-EL F1: inside the studio bake (a UI picture: no eye)
    this._adaptOneTex = null;
    this.maxPointLights = CLASSIC_MAX_LIGHTS;
    this._decA = new Float32Array(3); this._decB = new Float32Array(3); this._decC = new Float32Array(3);   // AUDIT F4: three, because one site decodes the ambient, the moon AND the sun and holds all three   // the decode scratch (two, for the billboard tint's two terms)
    this._pointColorDec = new Float32Array(CLASSIC_MAX_LIGHTS * 3);
    this.stats = { draws: 0, programBinds: 0, vaoBinds: 0, texBinds: 0, bbCulled: 0, spriteBinds: 0 };   // PERF-CROWD2: bbCulled, the billboards this frame did NOT submit; MWNPC2: spriteBinds, the body batch's binds of the sprite target; MWNPC1: made before the first world set is built - its character program is bound through _use there
    this._skinNrm = new Float32Array(9);   // MWNPC1: drawCharacter's normal-matrix scratch (skinNormalMatrix)
    this._spriteBatch = { items: [], open: false, depth: 0 };   // the body pass's pictures, queued for one bind (beginCharacterSpriteBatch)
    /** @type {WebGLTexture|null} */ this._skinIdentity = null;    // MWNPC1: the identity palette (_skinIdentityTex) - before the first set is built, which makes it
    /** @type {WebGLTexture|null} */ this._skinUnitHolds = null;   // MWNPC1: what SKIN_PALETTE_UNIT holds, by our own binds
    this._classicSet = this._buildWorldSet({ key: 'classic', meshFs: FS, bbFs: BB_FS, terrainFs: TERRAIN_FS, charFs: CHAR_FS, decalFs: DECAL_FS });   // W6: and the decal pass, its fifth
    this._installWorldSet(this._classicSet);
    this._ambientTri = null;

    this.textures = new Map(); // "archive_record" -> WebGLTexture
    installLptDebug(this, pageParam('lptdebug'));   // TEMPORARY: the black-tree diagnostic's switch (render/lptDebug.js)
    this.lptAtlases = new Set();   // the low-poly trees' atlases (createAtlasTexture) - their owner frees them; retro's mip switch reaches them
    this._alphaArt = new WeakSet();   // textures uploaded { alpha: true } - authored with real alpha, drawn blended
    // every key uploadTexture
    // minted under one "archive_record", so release frees what was made
    // instead of guessing suffixes ('#smooth#travelto' was never tried).
    this._texKeysByBase = new Map();   // "archive_record" -> Set<cache key>
    this._texBaseOf = new Map();   // FIELD BUGS cache key -> its "archive_record", so evictTexture leaves _texKeysByBase as it found it
    /** FIELD BUGS told every key an upload NAMES, hit or miss - the data pipeline's ear while a
     *  place asks (scenes/dataPipeline.js uploadsOf), which is how a place learns what it holds; null otherwise. */
    this._uploadSink = null;
    /** FIELD BUGS a draw's miss on a key - the data pipeline makes again a picture it let go
     *  (scenes/placeHolds.js) and answers it, or null. Null until a pipeline installs it. */
    this.textureMiss = null;
    /** @type {Set<string> | undefined} */
    this._placeholders = new Set();   // WD3 (AUDIT WD3 T3): keys holding a stand-in's clear placeholder - a real picture replaces one
    this.emissionTextures = new Map(); // "archive_record" -> window mask
    // Keys whose emission map is the auto-emissive albedo (white), not a window mask; the mesh path multiplies by
    // uEmissionColor so it needs the distinction.
    this.emissionWhite = new Set();
    // RW1 (render/realWindows.js): THE REAL WINDOWS' STATE. Which emission maps are DFU's window masks (the rooms'
    // glass - uploadEmissionTexture { window: true }), an interior's declared glass (uploadGlassMask), the cutout
    // pictures (uploadTexture { cutout: true }), the frame's switches (`_rw`: rooms asked, glass watched, the view out
    // live, its rectangle in window pixels), the glass the watched frame met (`_rwAcc`), and the hooks a context hangs
    // on the view out: draws the street pass also makes (`outsideViewDraws`), meshes it leaves out (`outsideViewSkip`).
    this.windowMasks = new Set();
    this.glassMasks = new Map();
    this._cutoutArt = new WeakSet();
    this._rw = { rooms: false, watch: false, live: false, rect: new Float32Array(4), rectGen: 0 };
    this._rwAcc = { n: 0, holes: false, rect: [1, 1, -1, -1], panes: [], np: 0 };   // and the glass's sub-meshes, for the view out's pane depth
    this.outsideViewDraws = new Set();
    this.outsideViewSkip = new Set();
    this._rwExterior = null; this._rwTarget = null; this._rwOutside = null; this._rwBg = null; this._rwEmptyVao = null;   // made on the first ask
    this._rwPv = null; this._rwQ = null; this._rwPanes = []; this._rwPaneN = 0; this._rwPaneOn = false; this._rwPaneProg = null; this._rwViewDraws = 0;
    // The value last uploaded to the solid program's uEmissionColor
    // (uniforms are program state, so this survives a program switch).
    this._emissionColorUp = null;
    /** ECOTONE1: the neighbours' tile sets the terrain's units 3-5 hold (renderer.drawTerrain's `eco`), and whether the
     *  installed terrain program's border switch is on - shadows, forgotten with the rest
     *  @type {(WebGLTexture|null)[]} */
    this._tEcoTex = [null, null, null];
    /** @type {boolean|null} */
    this._tEcoOn = null;
    this._forgetTextureShadows();   // nothing is bound yet, so nothing may be claimed
    // Sub-meshes cache their resolved textures, stamped with this generation and the remap's identity; any upload
    // bumps it. This avoids minting a string per sub-mesh per frame.
    this._texGen = 1;
    // Per-frame draw statistics, integer increments only so they stay on. Every pass counts, not drawMesh alone, or
    // the terrain culling they measure is invisible. Upload-time binds are creation cost, not frame cost.
    this._perf = perfOn() ? setMeter(gl, new PerfMeter(gl, perfZones(), perfCpu())) : null;   // EL8: `?perf` - a GPU-timed line every PERF_EVERY world frames; VC6d: `?perf=zones` per pass, and the meter is findable by its context (the sky's march marks its own span); PERF-CPU: `?perf=cpu` tiles the same zones on the MAIN THREAD's clock, which is the one a script-bound frame is losing
    this._perfOpen = false;   // a world frame's meter frame begun and not yet closed (_perfClose)
    this._frameStamp = 0;      // PERF3: bumped by beginFrame (and the state restores) - the terrain program's frame-constant block is uploaded once per stamp; LA-COST1: and the billboard's, the decal's and the character's, and bumped by every setter and seam that moves a value in any of the four (the law: test/render/la_cost.test.js)
    // The billboard pass culls here, so no host has to remember to: uncut submissions from each host were found one
    // at a time.
    /** the anisotropy extension and its ceiling, fetched once -
     *  not once an archive. GRAIN `null` is "not asked yet" and
     *  `false` is "asked, the driver has none" - the old `||=` re-asked on
     *  every archive on exactly the drivers it was written to protect,
     *  because the memo of an absent extension was null and null is falsy. */
    this._anisoExt = null;
    this._anisoMax = 1;
    this._bbPlanes = new Float32Array(24);
    this._reachSphere = new Float64Array(4);   // shadowReachBatch's scratch
    this._bbPv = new Float32Array(16);
    this._bbCullOff = cullDisabled();   // the ?cull=off door, read once
    this._tFrameStamp = -1;
    // the stamp each of the other three programs' frame blocks last went up under (drawBillboards,
    // drawDecals, drawCharacter) - PERF3's `_tFrameStamp`, three more times
    this._bbFrameStamp = -1;
    this._dFrameStamp = -1;
    this._cFrameStamp = -1;
    // the decoded point colours' memo - `_pointColorDec` holds the first `_pointColorDecCount` lights'
    // colours decoded under lane `_pointColorDecLane` while `_pointColorDecGen` is `_pointColorGen`, which every writer
    // of the colours bumps (setPointLights, setFlashLight, setLightingLane)
    this._pointColorGen = 0;
    this._pointColorDecGen = -1;
    this._pointColorDecCount = 0;
    this._pointColorDecLane = null;
    this._windowEmission = new Float32Array([0, 0, 0]);
    this._pointLights = new Float32Array(0); // vec4 per light [x,y,z,range]
    this._flashLight = null;   // the storm's flash, composed in by setFlashLight
    this._flashLightScratch = lightList(CLASSIC_MAX_LIGHTS);   // LIGHT-ID: a light list - the flash enters through the one seam, the identities beside it
    this._flashColorScratch = new Float32Array(CLASSIC_MAX_LIGHTS * 3);
    this._flashCarriedScratch = new Uint8Array(CLASSIC_MAX_LIGHTS);   // NGC-T1: the carried mask under the flash
    this._pointCarried = null;   // NGC-T1: per-light, 1 for the light in the player's hand (withPlayerLights' mask), else null
    this._pointIds = null;   // LIGHT-ID: per-light, its producer's identity (render/lightId.js - the list's `ids`), else null (an anonymous list)
    this._everyLightNow = false;    // this frame's host asked for the lo tier (everyLightCasts)
    this._everyLightPrev = false;   // DISC15: ...and the frame whose records the passes replay had asked too
    this._pointColor = new Float32Array([1, 1, 1]);
    // per-light colour x intensity (vec3 per light). null = every
    // light wears the shared _pointColor - the exterior lantern path,
    // bit-identical to the pre-LT1 scalar channel.
    this._pointColors = null;
    this._pointColorScratch = new Float32Array(CLASSIC_MAX_LIGHTS * 3);
    // R12: the player-following indirect light - zeroed = off (the
    // shader term contributes nothing), so unlit scenes stay exact.
    this._indirect = new Float32Array([0, 0, 0, 0]);
    this._indirectColor = new Float32Array([0, 0, 0]);
    this._fogMode = 0;
    this._fogDensity = 0;
    this._fogRange = new Float32Array([0, 1]);
    // DW-C: Iliac Puddle No More's distance fog - fogGlsl.js uDwFog, five vec4s
    // (world/deepWater/deepWaterLook.js distanceFogUniforms). A FRAME's, as the cloud
    // deck is: beginFrame clears it and the exterior host sets it after.
    this._dwFog = new Float32Array(20);
    this._seaHaze = new Float32Array(2);   // the hold and the sea's height (setSeaHaze)
    // the trail field's texture and the nearest hulls' beams (_uploadOcean)
    this._trailTex = null; this._trailVersion = -1; this._trailOn = false; this._wakeBeams = null;
    this._dwColumn = null;   // DW-F: the water column's frame for the flats (setWaterColumn), a frame's like the fog
    this._snowRise = 0;      // the snow's height over the ground this frame (drawSnow; beginFrame clears it)
    this._bbColumnOn = 0;   // x the billboard program's uColumnOn as last sent (the frame block resets it)
    this._bbTipOn = false;   // the billboard program's uTip as last sent - a falling tree's (the frame block resets it)
    this._bbDissolveOn = false;   // DISSOLVE: the billboard program's uDissolve as last sent (the frame block resets it)
    this._bbCrackOn = false;   // the billboard program's uCrack as last sent (the frame block resets it)
    this._bbGlintOn = false;   // the billboard program's uGlint as last sent - a glinting batch's (the frame block resets it to none)
    this._bbTintOn = false;   // ARENA5: the billboard program's uBatchTint as last sent - a washed batch's (the frame block resets it to white)
    this._heldFlats = [];   // the blended flats a host held back for a later call (holdBlended / drawHeld)
    this._dwCamFwd = new Float32Array(3);
    this._fogColor = new Float32Array([0, 0, 0]);
    this._camPos = new Float32Array(3);
    this._focus = new Float32Array(4);   // the travel view's focus, w 0 while there is none (setFocus)
    /** @type {any} the foes' ground pass (render/foeTelegraph.js), loaded on first use - off the boot graph */
    this._foeTelegraph = null;
    /** @type {Promise<void>|null} */
    this._foeTelegraphLoad = null;
    /** @type {any} */
    this._bloodOverlay = null;
    /** @type {Promise<void>|null} */
    this._bloodOverlayLoad = null;
    this._focusArmed = false;   // AUDIT TV B1: set since the last beginFrame
    this._focusWide = false;   // AUDIT DEEP2 D7: the cascades grown to the view's picture - from half way up, not the rise's first frame
    this._clipY = 1e9;   // A1: the automap slice, off by default
    this._automapMode = 0;   // A2/c2-S6: 0 off, 1/2 below-slice, 3/4 above-slice transparent, 5/6 above-slice wireframe
    // The automap water tint starts at the shader's own default (-10000, below every dungeon floor) and the value DFU
    // injects into the automap material.
    this._automapWaterLevel = AUTOMAP_NO_WATER;
    this._automapWaterColor = new Float32Array(AUTOMAP_WATER_COLOR);
    // Defaults reproduce the pre-R5 fixed lighting (0.45 + 0.55 * diff).
    this._ambient = new Float32Array([0.45, 0.45, 0.45]);
    this._sunScale = 0.55;
    this._sunColor = new Float32Array([1, 1, 1]);
    // the moon term defaults OFF - scale 0 is a no-op in every
    // shader, so classic scenes, interiors and dungeons (which never
    // call setMoonlight) keep DFU's hard-off night to the byte.
    this._moonDir = new Float32Array([0, 1, 0]);
    this._moonScale = 0;
    this._moonColor = new Float32Array([1, 1, 1]);
    // c2: the third directional term defaults off the same way -
    // the automap beacon group is the one pass that ever raises it.
    this._light3Dir = new Float32Array([0, 1, 0]);
    this._light3Scale = 0;
    this._light3Color = new Float32Array([1, 1, 1]);
    // Billboards stay full-bright until a scene installs the clock via
    // setLighting - the solid defaults above reproduce the pre-R5 solid
    // shading, but 0.45 + 0.55 * 0.5 would silently dim flats to 72.5%
    // in the clockless scenes (caught in the R5 audit: dungeon vine).
    this._clockLit = false;
    // 1x1 black bound for every non-window submesh (branchless shader).
    this._blackTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this._blackTex);
    this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
    gl.texImage2D(
      gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 255])
    );

    this._csStamp = 0; this._csUploaded = {}; this._csRect = new Float32Array(4);
    this.tileArrays = new Map(); // archive -> TEXTURE_2D_ARRAY
    /** the cloud deck the ground shadows under, handed over by the
     *  host from the SKY's own state. Null = no shadows, which is the
     *  classic skin and every interior. */
    this._cloudShadow = null;
    this._deckOwed = null;   // the deck a frame still owed an image is kept across beginFrame's clear
    // One shared index buffer per index set, keyed by the array's identity; a single-buffer cache drew every later
    // surface with the first set uploaded.
    this._terrainIndexSets = new Map(); // indices array -> { buffer, count }

    startPrograms(this.gl, [[WATER_VS, WATER_FS], [WATER_SURFACE_VS, waterSurfaceFs(CLOUD_SHADOW_GLSL)]]);   // both handed over before either is read
    this.waterProgram = this._buildProgram(WATER_VS, WATER_FS);
    // the exterior water surface - the terrain grid drawn again,
    // lifted, every non-water texel discarded (render/waterSurface.js).
    this.waterSurfaceProgram = this._buildProgram(WATER_SURFACE_VS, waterSurfaceFs(CLOUD_SHADOW_GLSL));
    this.waterSurfaceProgramLane = null; this._wsLane = null;   // EL7: built with the lane
    this._ws = this._waterLocs(this.waterSurfaceProgram);
    this._waterSurfaceFog = this._ws.fog;
    this._csLoc.water = this._ws.cloud;
    this._waterFog = {
      fogColor: gl.getUniformLocation(this.waterProgram, 'uFogColor'),
      fogMode: gl.getUniformLocation(this.waterProgram, 'uFogMode'),
      fogDensity: gl.getUniformLocation(this.waterProgram, 'uFogDensity'),
      fogRange: gl.getUniformLocation(this.waterProgram, 'uFogRange'),
      camPos: gl.getUniformLocation(this.waterProgram, 'uCamPos'),
      focus: gl.getUniformLocation(this.waterProgram, 'uFocus'),   // TV1
      dwFog: gl.getUniformLocation(this.waterProgram, 'uDwFog'),   // DW-C
    };
    this.waterUProj = gl.getUniformLocation(this.waterProgram, 'uProj');
    this.waterUView = gl.getUniformLocation(this.waterProgram, 'uView');
    this.waterURect = gl.getUniformLocation(this.waterProgram, 'uRect');
    this.waterUTex = gl.getUniformLocation(this.waterProgram, 'uWaterTex');
    this.waterUScroll = gl.getUniformLocation(this.waterProgram, 'uWaterScroll');
    this.waterUColor = gl.getUniformLocation(this.waterProgram, 'uWaterColor');
    {
      // Shared unit XZ quad for water planes.
      this.waterVao = gl.createVertexArray();
      this._bindVao(this.waterVao);
      const vb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER,
        new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
      this._bindVao(null);
    }
    this._flatWind = new Float32Array(4);   // rate x, z, clock, gust - zero until an exterior host sets it, and zero is still
    this._windfall = new Float32Array(8);   // WINDFALL1: the mod's law (render/windfallSway.js windfallUniforms) - zero is WIND3's
    this._windfallSway = this._windfall.subarray(0, 4);   // its two vec4s, viewed once (EVERY ALLOCATION HAS AN OWNER: none a call)
    this._windfallAxis = this._windfall.subarray(4, 8);
    this._proj = null;
    this._view = null;

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    // The projection mirrors NDC x, flipping screen winding, so only the world passes cull. Every pass not on the
    // mirrored projection must switch CULL_FACE off around its draw (screen-quad and sky passes learned this).
    gl.frontFace(gl.CW);   // MWNPC1: and the character program's uFrontCW says so (_charSkinProgram)
    gl.clearColor(0.53, 0.7, 0.92, 1.0); // pale Iliac Bay sky
    // EV6: the JS shadow of that clear colour - the sprite pass used
    // to gl.getParameter(COLOR_CLEAR_VALUE) it back, a synchronous
    // driver query per sprite frame (the class EV2 killed in
    // precipitation). Every borrower restores what it took, so the
    // shadow stays true.
    this._clearColor = new Float32Array([0.53, 0.7, 0.92, 1.0]);
    // EV6: GL STATE SHADOWS. Every program bind and VAO bind in this
    // file funnels through _use/_bindVao, which skip the call when the
    // shadow says it is already bound - a city frame ran ~1045
    // useProgram calls for a handful of distinct programs. The shadows
    // reset at beginFrame and at markForeignPass (the four passes
    // that change programs behind the renderer's back: both skies,
    // precipitation, and the lab's grass since GR1; the overworld map's
    // went with the relief map in MAP1 - the R9
    // law's other half: an entry point may only trust a binding it can
    // account for).
    this._lastProgram = null;
    this._lastVao = null;
    /** the still flats' shared buffers, each { vao, vb, ib, cap, free, taken } (_bbArenaFor) */
    this._bbArenas = [];
    /** a record's arena - `${archive}_${record}` -> the arena its last still batch went to */
    this._bbArenaOfKey = new Map();
    this._bbIndex = null;   // AUDIT PERF-ARENA A4: the arenas' one index buffer { ib, cap }, made with the first arena
    // One bindVao for the renderer's life: a closure minted every frame was a new call target at the shadow and air
    // passes' call site and deoptimized the replay in node.
    this._bindVaoFn = (/** @type {WebGLVertexArrayObject|null} */ vao) => this._bindVao(vao);
    this._holdSkinFn = (/** @type {WebGLTexture|null} */ tex) => this._holdSkin(tex);   // the shadow pass's door to the palette unit
    // The world pass's viewport: the pending normalized rect and the pixel rect it set; null in both is the full
    // canvas, as in DFU.
    this._worldViewportPending = null;
    this._worldViewportPx = null;
    // what the frame's world pass ACTUALLY used, kept
    // past `endWorldPass`. `_worldViewportPx` is GL STATE and is
    // cleared there on purpose (EV6: state the renderer owns must not
    // leak between passes); this is a RECORD, and the 2D pass needs it
    // because anything it draws in canvas pixels that has to line up
    // with the world has to be mapped through the rect the world was
    // drawn into. Normalized and bottom-left, exactly as it arrived.
    this._worldViewportFrame = null;
  }
}
