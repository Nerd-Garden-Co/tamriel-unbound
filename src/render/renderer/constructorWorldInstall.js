// @ts-check
// The world program set's build and install and the GL state shadows every pass binds through: a layer of the
// Renderer class, so TS still infers each field these methods assign from its own `this.x =` line.
import { startPrograms } from '../glProgram.js';
import { batchVisible } from '../bounds.js';
import { VS, TERRAIN_VS } from './lawSetupShaders.js';
import { CHAR_SKIN_VS, skinFaceFs } from './lawSetupSprites.js';
import { bbVertexShader, DECAL_VS, DECAL_FS } from './lawSetupBillboards.js';
import { CLASSIC_MAX_LIGHTS } from './lawSetupTables.js';
import { SKIN_PALETTE_UNIT } from '../skinPalette.js';
import { ECO_UNITS } from '../ecotoneGlsl.js';
import { RendererState } from './constructorWorld.js';

/** @typedef {import('../renderer.js').Renderer} Renderer */

export class RendererWorldSet extends RendererState {

  /**
   * ROAD-E E5 - the docked large HUD SHRINKS the world pass instead of
   * covering it. ViewportChanger.Update (:52-67) sets the game
   * camera's rect every frame from the HUD's height; this is that
   * rect, in Unity's own normalized BOTTOM-LEFT space, which is also
   * gl.viewport's - so `{ x: 0, y: hudHeight, w: 1, h: 1 - hudHeight }`
   * ports digit for digit (ui/hud/hudLarge.js owns the arithmetic).
   *
   * CONSUMED BY THE NEXT beginFrame, exactly as DFU recomputes the
   * rect every frame ("Check size every frame as HUD height can
   * change"). A host that does not set one gets the standard viewport,
   * so a menu, the video player or the travel map can never inherit a
   * world frame's shrunk rect - the EV6 law: the renderer owns GL
   * state, and state it owns must not leak between scenes.
   */
  setWorldViewport(rect) {
    this._worldViewportPending = rect && (rect.x !== 0 || rect.y !== 0 || rect.w !== 1 || rect.h !== 1)
      ? { x: rect.x, y: rect.y, w: rect.w, h: rect.h } : null;
  }

  /** The pixel rect the frame's world pass is drawing into, or null
   *  for the full canvas. Cleared by `endWorldPass` - it is the GL
   *  viewport, and it stops being true the moment the 2D pass starts. */
  get worldViewportPx() { return this._worldViewportPx ? [...this._worldViewportPx] : null; }

  /**
   * FIELD-GUN19: the NORMALIZED rect this frame's world pass used, and
   * it OUTLIVES `endWorldPass` because it is a record rather than GL
   * state. Null is the full canvas.
   *
   * The 2D pass draws in canvas pixels; the world pass draws into a
   * rect the docked large HUD shrinks (ROAD-E E5). Anything drawn in
   * the first that has to line up with something in the second must be
   * mapped through this, and `player/tapRay.js` is the one home for
   * that arithmetic (`worldRectPx`). The crosshair and the tap pick
   * were converted when E5 shipped; the viewmodel's muzzle was not,
   * and its shot came out of the barrel high up the screen.
   */
  get worldViewportRect() { return this._worldViewportFrame ? { ...this._worldViewportFrame } : null; }

  _restoreWorldViewport() {
    const gl = this.gl, p = this._worldViewportPx;
    if (p) gl.viewport(p[0], p[1], p[2], p[3]);
    else gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
  }

  /**
   * The 2D passes need the FULL canvas back: drawScreenQuad lays out
   * in canvas pixels, so a reduced viewport would squash the HUD into
   * the strip the world just drew into. Idempotent, and called by
   * drawScreenQuad itself, so no host has to remember it - the bar,
   * the viewmodel and every window land at their own scale whatever
   * the world pass did.
   */
  /** @this {Renderer} */
  endWorldPass() {
    this._close2D();   // the baseline back, before anything that needs it
    if (!this._worldViewportPx) return;
    this._forgetTextureShadows();   // the 2D path and the post passes own the units past here, and this is the 2D pass's own door
    this._worldViewportPx = null;
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  /** PERF-TEX: bind `tex` to unit 1 - the emission map - unless the
   *  shadow says it already is, and leave unit 0 active, which every
   *  draw path expects on entry and on exit. EV6's `_use`, for a
   *  texture unit.
   *
   *  WHY IT IS FREE. `_evEmis` is `_blackTex` for everything that is not
   *  a window or an auto-emissive record, so the mesh loop was binding
   *  the texture already on the unit for all but a handful of the
   *  scene's sub-meshes: measured over the batched static path, HALF of
   *  every bindTexture in it - 239 of 481 over 240 draws - set a unit to
   *  what it already held. Binding a texture that is already bound is a
   *  no-op by definition, so removing it cannot move a pixel; this is
   *  not a quality trade, it is deleted work. `drawBillboards` has
   *  skipped it on `lastKey` since it was written - this is the same
   *  skip, shared, so the two paths cannot disagree about the unit.
   *
   *  The shadow is cleared wherever something else may own unit 1 or
   *  leave another unit active: the frame's start, the world/2D bracket,
   *  a texture upload, and a context rebuild. */
  _bindEmission(tex) {
    if (this._tex1Bound === tex) return;
    const gl = this.gl;
    this._activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    this._activeTexture(gl.TEXTURE0);
    this._tex1Bound = tex;
    this.stats.texBinds++;
  }

  /** THE UNIT THAT WAS ALREADY ACTIVE.
   *
   *  Measured over a frame of 25 loose models, 3 batched meshes and a
   *  hundred-odd HUD quads: **97% of every `activeTexture` call set the
   *  unit that was already selected** (117 of 121). It is not an
   *  accident - every path in this file that reaches for a unit above 0
   *  puts unit 0 back the moment it is done (`_bindEmission`, the
   *  contact and adapt uploads, the cloud-shadow slot, the terrain's
   *  tilemap), so unit 0 is what is active almost always, and almost
   *  every call re-selects it.
   *
   *  `activeTexture` is a pure selector - it has no effect but to say
   *  which unit the next `bindTexture` means - so this shadow cannot
   *  change a picture on its own. What it CAN do is go stale, which is
   *  why the funnel law (`test/render/glstate.test.js`) allows exactly one raw
   *  `gl.activeTexture` in this file, inside here. */
  _activeTexture(unit) {
    if (this._activeUnit === unit) return;
    this.gl.activeTexture(unit);
    this._activeUnit = unit;
  }

  /** THE TEXTURE THAT WAS ALREADY ON UNIT 0 - `_bindEmission`
   *  for the unit every pass shares. 55% of the frame's `bindTexture`
   *  calls re-bound the texture already on the unit: a mesh bundle whose
   *  sub-meshes repeat an archive, and a HUD drawing ninety quads off
   *  one sheet.
   *
   *  Cleared wherever something else may own unit 0 - the same points
   *  `_tex1Bound` is cleared at, and for the same reason: a shadow that
   *  speaks for a unit it no longer owns is a WRONG TEXTURE, which is
   *  the one thing a performance change may never cost. */
  _bindTex0(tex) {
    if (this._tex0Bound === tex) return;
    this._activeTexture(this.gl.TEXTURE0);
    this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
    this._tex0Bound = tex;
    this.stats.texBinds++;
  }

  /** EV6: bind `program` unless the shadow says it already is. */
  _use(program) {
    if (this._lastProgram === program) return;
    this.gl.useProgram(program);
    this._lastProgram = program;
    this.stats.programBinds++;
  }

  /** EV6: bind `vao` (or null) unless the shadow says it already is. */
  /**
   * The test is batchVisible's: a hand-rolled copy answered differently from the shadow replay and air pass, leaving
   * the bloom of a sprite that never drew. A batch with no bounds is always drawn.
   */
  _bbVisible(b) {
    return batchVisible(this._bbPlanes, b);
  }

  _bindVao(vao) {
    if (this._lastVao === vao) return;
    this.gl.bindVertexArray(vao);
    this._lastVao = vao;
    if (vao) this.stats.vaoBinds++;
  }

  /** EV6: a pass outside this renderer (the skies, precipitation) has
   *  changed program/VAO state behind the shadows' back - forget them
   *  and unbind the VAO for real, so the next entry point rebinds.
   *  AUDIT 65 RS-3: the cloud-shadow upload stamps go with them. A
   *  foreign pass may have moved any TEXTURE UNIT - the Dynamic Skies
   *  pass binds nine of them - and `_csUploaded` is the same kind of
   *  claim as `_lastProgram`: a binding this renderer can account for.
   *  Across this seam it cannot, so it forgets and re-uploads. The
   *  cost is one upload per program key per seam; no draw, program or
   *  VAO count moves. */
  /** @this {Renderer} */
  markForeignPass() {
    // THE ONE GAP THIS CHANGE CANNOT GUARD, MADE LOUD.
    //
    // Every path inside this file closes the 2D run before it needs the
    // baseline, and `test/render/glstate.test.js` reads that law out of the
    // source. The SKY, the rain, the wisps, the sand and the grass are
    // not inside this file: the hosts hand them `renderer.gl` at
    // construction and call `draw` on them directly, so nothing here can
    // stand in front of those. They assume the baseline - precipitation's
    // draw, for one, sets BLEND and depthMask and never touches
    // DEPTH_TEST, so an open run would give it rain that draws through
    // walls.
    //
    // Today they cannot collide: in both hosts every foreign pass runs in
    // the world section and the first screen quad is what ENDS it
    // (ROAD-E E5). But that is the hosts' running order, not a law, and
    // the two regressions this bracket already caused (the 
    // sky-blue screen; the `gl.enable(gl.CULL_FACE)` a mutation campaign
    // deleted with the whole suite still green) were both silent.
    //
    // So: a host calls this AFTER its foreign pass. If the run is still
    // open when it does, a foreign pass just drew inside one - the exact
    // bug - and it says so, once, instead of rendering wrong all session.
    if (this._2dVao && !this._warned2dForeign) {
      this._warned2dForeign = true;
      console.warn('PERF-2D: a foreign pass ran inside an open 2D run - it drew with DEPTH_TEST and CULL_FACE off. Call renderer.endUiRun() before the pass.',
        `\n  the pass that found it: ${new Error().stack?.split('\n').slice(2, 6).join(' <- ') ?? '?'}`,
        `\n  the run it found: ${this._2dOpenedBy?.stack?.split('\n').slice(2, 8).join(' <- ') ?? '?'}`);
    }
    this._close2D();
    this.gl.bindVertexArray(null);
    this._lastProgram = null;
    this._lastVao = null;
    this._csUploaded = {};
    // A foreign pass binds its own textures and leaves its own unit active, so every texture shadow is forgotten: a
    // shadow speaking for a unit it no longer owns is a wrong texture.
    this._forgetTextureShadows();
  }

  /** compile one world program set from its four fragment shaders
   *  (the vertex shaders are the renderer's own - a lane changes how a
   *  fragment is lit, never how a vertex lands; a lane may ADD a
   *  per-quad term to the billboard's, bbVertexShader, and places nothing). */
  /** @this {Renderer} */
  _buildWorldSet(src) {
    // every program of the set is handed to the driver before the first status read, so the compiles overlap on
    // drivers that compile in parallel (ANGLE's workers) - read one at a time after each link they waited in series
    startPrograms(this.gl, [[VS, src.meshFs], [CHAR_SKIN_VS, skinFaceFs(src.charFs)], [bbVertexShader(src.bbVs), src.bbFs], [TERRAIN_VS, src.terrainFs], [DECAL_VS, src.decalFs ?? DECAL_FS]]);
    return {
      key: src.key,
      mesh: this._buildProgram(VS, src.meshFs),
      char: this._charSkinProgram(src.charFs),   // MWNPC1: the skin in the world's character program
      bb: this._buildProgram(bbVertexShader(src.bbVs), src.bbFs),   // a lane may add to the billboard VS (its flat's sun, once a quad)
      terrain: this._buildProgram(TERRAIN_VS, src.terrainFs),
      // and the terrain's CLIP variant (terrainClipFs, above), built from this set's own terrain shader the
      // first time it is asked for (_ensureTerrainClip: the streaming host's Deep Waters mount, or the draw of a pixel
      // the cap patched) and kept with the set - a page that never draws the carved sea never compiles it
      terrainFs: src.terrainFs,
      terrainClip: null,
      terrainSnow: null,   // SNOWFALL1: and its SNOW variant (snowTerrainFs), built the first time a snow surface is drawn (_ensureTerrainSnow)
      // The decal is the set's fifth program; a foreign lane with no twin falls back to the classic one, the state in
      // which marks drew too dark.
      decal: this._buildProgram(DECAL_VS, src.decalFs ?? DECAL_FS),
      // BLOOD1 AUDIT 3: and the cap that program DECLARES. A foreign lane
      // with no twin gets the classic program under its own forty-eight,
      // and an upload of forty-eight into a vec4[16] is an INVALID_OPERATION
      // and an unlit mark - so the cut is the program's, never the lane's.
      decalLights: src.decalFs ? (src.maxLights ?? CLASSIC_MAX_LIGHTS) : CLASSIC_MAX_LIGHTS,
      locate: null,   // LA-COST7: its programs' uniform locations, looked up once (_locations)
    };
  }

  /** MWNPC1: A SET'S CHARACTER PROGRAM - CHAR_SKIN_VS over the lane's shader taught the face normal (skinFaceFs) -
   *  and its two constants, set ONCE at link and held by the program for its life: the palette's unit, and the front
   *  face gl_FrontFacing is read against (1: the constructor's gl.frontFace(gl.CW), the renderer's for its life - the
   *  projection mirrors x). Set here, so a draw sends neither (LA-COST1: a character call sends its own and nothing
   *  of the frame's); and the identity palette goes onto its unit, where every unskinned draw leaves it. Bound through
   *  _use (EV6: every program bind funnels through the shadow) - the stats it counts into are made before any set. */
  /** @this {Renderer} */
  _charSkinProgram(fs) {
    const gl = this.gl;
    const program = this._buildProgram(CHAR_SKIN_VS, skinFaceFs(fs));
    this._use(program);
    gl.uniform1i(gl.getUniformLocation(program, 'uSkinPalette'), SKIN_PALETTE_UNIT);
    gl.uniform1f(gl.getUniformLocation(program, 'uFrontCW'), 1);
    this._skinIdentityTex();
    this._activeTexture(gl.TEXTURE0);
    return program;
  }

  /** LA-COST7 (Nerd-Garden-Co: "performance improvements"): THE SET'S LOCATIONS, LOOKED UP ONCE. _installWorldSet
   *  runs on every lane swap and TWICE in every panel frame - AUDIT-EL F7 puts the classic set in for the automap's
   *  bracket or the bank's preview and the lane's back after it - and each time it asked GL again for 270 uniform
   *  locations (a string lookup and a fresh WebGLUniformLocation apiece) whose answers could not have changed: a
   *  program's locations are fixed when it links, and a world set's five programs are linked once, when the set is
   *  built, and kept for its life (nothing re-links them; a new lane key builds a new set). So the tables are read
   *  through this: gl.getUniformLocation behind a memo per (program, name), kept ON the set - it goes with the set,
   *  and a new set brings its own - so every table line reads exactly as it did, and only the first install of a set
   *  asks GL anything. `set` is the one being installed (_fogLocs and _decalLocs, called from the install alone,
   *  take the installed one). */
  _locations(set = this._worldSet) {
    if (set.locate) return set.locate;
    const gl = this.gl, byProgram = new Map();
    return (set.locate = {
      getUniformLocation(program, name) {
        let byName = byProgram.get(program);
        if (!byName) byProgram.set(program, (byName = new Map()));
        let loc = byName.get(name);
        if (loc === undefined) byName.set(name, (loc = gl.getUniformLocation(program, name)));   // null (undeclared) is an answer too, and kept
        return loc;
      },
    });
  }

  _fogLocs(program) {
    const gl = this._locations();   // LA-COST7: the installed set's memo
    return {
      fogColor: gl.getUniformLocation(program, 'uFogColor'),
      fogMode: gl.getUniformLocation(program, 'uFogMode'),
      clipY: gl.getUniformLocation(program, 'uClipY'),
      amMode: gl.getUniformLocation(program, 'uAutomapMode'),
      amWaterLevel: gl.getUniformLocation(program, 'uAutomapWaterLevel'),
      amWaterColor: gl.getUniformLocation(program, 'uAutomapWaterColor'),
      fogDensity: gl.getUniformLocation(program, 'uFogDensity'),
      fogRange: gl.getUniformLocation(program, 'uFogRange'),
      camPos: gl.getUniformLocation(program, 'uCamPos'),
      focus: gl.getUniformLocation(program, 'uFocus'),   // the travel view's focus (render/fogGlsl.js FOCUS_GLSL)
      dwFog: gl.getUniformLocation(program, 'uDwFog'),   // DW-C: the sea's distance fog - null where a program never calls it
    };
  }

  /** EL1: make `set` the renderer's world programs - every uniform
   *  location the draw paths read is looked up again here, and every
   *  "already uploaded" claim (the terrain's frame block, the cloud
   *  shadow stamps, the emission colour shadow, the bound-program
   *  shadow) is dropped, because they were the OLD set's. (LA-COST7: looked
   *  up through the set's memo - GL is asked on the set's first install
   *  only, and every later one reads the same answers back.) FAR-CLIP1: the
   *  terrain program is the set's plain one, or its clip variant while the
   *  last terrain draw asked for that (_terrainVariant installs the set
   *  again to swap it - this is the one home of every table, so the two
   *  terrain programs' tables cannot drift); an install never compiles one. */
  /** @this {Renderer} */
  _installWorldSet(set) {
    const gl = this._locations(set);   // LA-COST7: every lookup below, memoized on the set
    this._worldSet = set;
    this.program = set.mesh;
    this.uProj = gl.getUniformLocation(this.program, 'uProj');
    this.uView = gl.getUniformLocation(this.program, 'uView');
    this.uModel = gl.getUniformLocation(this.program, 'uModel');
    this.uLightDir = gl.getUniformLocation(this.program, 'uLightDir');
    this.uAmbient = gl.getUniformLocation(this.program, 'uAmbient');
    this.uAmbientSky = gl.getUniformLocation(this.program, 'uAmbientSky');       // BA1
    this.uAmbientGround = gl.getUniformLocation(this.program, 'uAmbientGround');
    this.uTrilight = gl.getUniformLocation(this.program, 'uTrilight');
    this.uSunScale = gl.getUniformLocation(this.program, 'uSunScale');
    this.uSunColor = gl.getUniformLocation(this.program, 'uSunColor');
    this.uMoonDir = gl.getUniformLocation(this.program, 'uMoonDir');
    this.uMoonScale = gl.getUniformLocation(this.program, 'uMoonScale');
    this.uMoonColor = gl.getUniformLocation(this.program, 'uMoonColor');
    this.uLight3Dir = gl.getUniformLocation(this.program, 'uLight3Dir');
    this.uLight3Scale = gl.getUniformLocation(this.program, 'uLight3Scale');
    this.uLight3Color = gl.getUniformLocation(this.program, 'uLight3Color');
    this.uTex = gl.getUniformLocation(this.program, 'uTex');
    this.uEmissionTex = gl.getUniformLocation(this.program, 'uEmissionTex');
    this.uEmissionColor = gl.getUniformLocation(this.program, 'uEmissionColor');
    this.uPointCount = gl.getUniformLocation(this.program, 'uPointCount');
    this.uPointLights = gl.getUniformLocation(this.program, 'uPointLights');
    this.uPointColors = gl.getUniformLocation(this.program, 'uPointColors');
    this.uIndirect = gl.getUniformLocation(this.program, 'uIndirect');
    this.uIndirectColor = gl.getUniformLocation(this.program, 'uIndirectColor');
    this._solidFog = this._fogLocs(this.program);
    this.uDissolveCut = gl.getUniformLocation(this.program, 'uDissolveCut');   // SHIP-FADE: the installed mesh program's dissolve
    this.uMeshAlpha = gl.getUniformLocation(this.program, 'uMeshAlpha');   // the installed mesh program's translucency (render/meshAlpha.js)
    this.rwLocs = {   // RW1: the real windows' uniforms on the installed mesh program - and what this program holds of them is not known yet
      mode: gl.getUniformLocation(this.program, 'uWinMode'), cut: gl.getUniformLocation(this.program, 'uCutout'),
      rect: gl.getUniformLocation(this.program, 'uGlassRect'), lamp: gl.getUniformLocation(this.program, 'uRoomLamp'),
      day: gl.getUniformLocation(this.program, 'uRoomDay'),
      pane: gl.getUniformLocation(this.program, 'uPaneDepth'), paneOn: gl.getUniformLocation(this.program, 'uPaneOn'),   // PANE-CLIP
    };
    this._rwModeUp = -1; this._rwCutUp = -1; this._rwRectUp = -1; this._rwLightE = null; this._rwLightA = null;
    // Character program (C4b): rig vertex-color path, same scene
    // lighting/fog model as the mesh program.
    this.charProgram = set.char;
    const cp = this.charProgram;
    this._char = {
      proj: gl.getUniformLocation(cp, 'uProj'),
      view: gl.getUniformLocation(cp, 'uView'),
      model: gl.getUniformLocation(cp, 'uModel'),
      lightDir: gl.getUniformLocation(cp, 'uLightDir'),
      ambient: gl.getUniformLocation(cp, 'uAmbient'),
      sunScale: gl.getUniformLocation(cp, 'uSunScale'),
      sunColor: gl.getUniformLocation(cp, 'uSunColor'),
      moonDir: gl.getUniformLocation(cp, 'uMoonDir'),
      moonScale: gl.getUniformLocation(cp, 'uMoonScale'),
      moonColor: gl.getUniformLocation(cp, 'uMoonColor'),
      pointCount: gl.getUniformLocation(cp, 'uPointCount'),
      pointLights: gl.getUniformLocation(cp, 'uPointLights'),
      pointColors: gl.getUniformLocation(cp, 'uPointColors'),
      indirect: gl.getUniformLocation(cp, 'uIndirect'),
      indirectColor: gl.getUniformLocation(cp, 'uIndirectColor'),
      tex: gl.getUniformLocation(cp, 'uTex'),
      useTex: gl.getUniformLocation(cp, 'uUseTex'),
      alphaCut: gl.getUniformLocation(cp, 'uAlphaCut'),
      skin: gl.getUniformLocation(cp, 'uSkin'),   // MWNPC1: the GPU skin's three a draw (the palette's unit and the front face are the program's, _charSkinProgram)
      skinNrm: gl.getUniformLocation(cp, 'uSkinNrm'),
      skinFlip: gl.getUniformLocation(cp, 'uSkinFlip'),
    };
    this._charFog = this._fogLocs(cp);
    this.bbProgram = set.bb;
    this._terrainClip = !!(this._terrainClip && set.terrainClip);   // a set whose clip program is not built yet installs its plain one
    this.terrainProgram = this._terrainClip ? set.terrainClip : set.terrain;
    this.tUProj = gl.getUniformLocation(this.terrainProgram, 'uProj');
    this.tUView = gl.getUniformLocation(this.terrainProgram, 'uView');
    this.tUModel = gl.getUniformLocation(this.terrainProgram, 'uModel');
    // EE5 / VC4: the cloud shadow map's uniforms, one pair per program that lights by the sun
    this._csLoc.terrain = [gl.getUniformLocation(this.terrainProgram, 'uCloudShadowMap'), gl.getUniformLocation(this.terrainProgram, 'uCloudShadowRect')];
    this._csLoc.mesh = [gl.getUniformLocation(this.program, 'uCloudShadowMap'), gl.getUniformLocation(this.program, 'uCloudShadowRect')];
    this._csLoc.char = [gl.getUniformLocation(this.charProgram, 'uCloudShadowMap'), gl.getUniformLocation(this.charProgram, 'uCloudShadowRect')];
    this._csLoc.bb = [gl.getUniformLocation(this.bbProgram, 'uCloudShadowMap'), gl.getUniformLocation(this.bbProgram, 'uCloudShadowRect')];
    // W6: the decal pass is the set's, so its program, its table and its cloud-shadow pair are re-looked-up with the rest
    this.decalProgram = set.decal;
    this._decal = this._decalLocs(set.decal);
    this._decalLights = set.decalLights ?? CLASSIC_MAX_LIGHTS;   // BLOOD1 AUDIT 3: the installed decal program's own cap
    this._csLoc.decal = [gl.getUniformLocation(set.decal, 'uCloudShadowMap'), gl.getUniformLocation(set.decal, 'uCloudShadowRect')];
    this.tUTileArr = gl.getUniformLocation(this.terrainProgram, 'uTileArr');
    this.tUTilemap = gl.getUniformLocation(this.terrainProgram, 'uTilemap');
    this.tUTileSize = gl.getUniformLocation(this.terrainProgram, 'uTileSize');
    this.tUWaterBed = gl.getUniformLocation(this.terrainProgram, 'uWaterBed');   // WATER-NEXT 2: the bed under the water
    this.tUBedMask = gl.getUniformLocation(this.terrainProgram, 'uBedMask');
    // ECOTONE1 (render/ecotoneGlsl.js): the neighbours' tile sets' samplers, which set each neighbour wears, and the
    // pixel's first world tile - the installed terrain program's own, so what the last draw set them to is forgotten
    this.tEco = {
      arr: ECO_UNITS.map((_, k) => gl.getUniformLocation(this.terrainProgram, `uEcoArr${k + 1}`)),
      side: gl.getUniformLocation(this.terrainProgram, 'uEcoSide'),
      corner: gl.getUniformLocation(this.terrainProgram, 'uEcoCorner'),
      origin: gl.getUniformLocation(this.terrainProgram, 'uEcoOrigin'),
    };
    this._tEcoOn = null;
    this.tULightDir = gl.getUniformLocation(this.terrainProgram, 'uLightDir');
    this.tUAmbient = gl.getUniformLocation(this.terrainProgram, 'uAmbient');
    this.tUSunScale = gl.getUniformLocation(this.terrainProgram, 'uSunScale');
    this.tUSunColor = gl.getUniformLocation(this.terrainProgram, 'uSunColor');
    this.tUMoonDir = gl.getUniformLocation(this.terrainProgram, 'uMoonDir');
    this.tUMoonScale = gl.getUniformLocation(this.terrainProgram, 'uMoonScale');
    this.tUMoonColor = gl.getUniformLocation(this.terrainProgram, 'uMoonColor');
    this.tUPointCount = gl.getUniformLocation(this.terrainProgram, 'uPointCount');
    this.tUPointLights = gl.getUniformLocation(this.terrainProgram, 'uPointLights');
    this.tUPointColors = gl.getUniformLocation(this.terrainProgram, 'uPointColors');
    this.tUIndirect = gl.getUniformLocation(this.terrainProgram, 'uIndirect');
    this.tUIndirectColor = gl.getUniformLocation(this.terrainProgram, 'uIndirectColor');
    this._bbFog = this._fogLocs(this.bbProgram);
    this._terrainFog = this._fogLocs(this.terrainProgram);
    this.bbUProj = gl.getUniformLocation(this.bbProgram, 'uProj');
    this.bbUView = gl.getUniformLocation(this.bbProgram, 'uView');
    this.bbURight = gl.getUniformLocation(this.bbProgram, 'uRight');
    this.bbUUp = gl.getUniformLocation(this.bbProgram, 'uUp');
    this.bbUSize = gl.getUniformLocation(this.bbProgram, 'uSize');
    this.bbUOrigin = gl.getUniformLocation(this.bbProgram, 'uOrigin');
    this.bbUTex = gl.getUniformLocation(this.bbProgram, 'uTex');
    this.bbUEmissionTex = gl.getUniformLocation(this.bbProgram, 'uEmissionTex');
    this.bbUSpectral = gl.getUniformLocation(this.bbProgram, 'uSpectral');
    this.bbUConceal = gl.getUniformLocation(this.bbProgram, 'uConceal');   // ECV1
    this.bbUHitFlash = gl.getUniformLocation(this.bbProgram, 'uHitFlash');   // HITFLASH1
    this.bbUDissolve = gl.getUniformLocation(this.bbProgram, 'uDissolve');   // DISSOLVE
    this.bbUCrack = gl.getUniformLocation(this.bbProgram, 'uCrack');   // VEIN-CRACKS
    this.bbUEliteGlow = gl.getUniformLocation(this.bbProgram, 'uEliteGlow');   // ELITE FOES
    this.bbUGlint = gl.getUniformLocation(this.bbProgram, 'uGlint');   // a wind-up's glint
    this.bbUEliteTime = gl.getUniformLocation(this.bbProgram, 'uEliteTime');   // ELITE FOES: the embers' clock
    this.bbUElitePad = gl.getUniformLocation(this.bbProgram, 'uElitePad');   // ELITE FOES: the widened quad
    this.bbUTint = gl.getUniformLocation(this.bbProgram, 'uTint');
    this.bbUBatchTint = gl.getUniformLocation(this.bbProgram, 'uBatchTint');   // ARENA5: a batch's own wash
    this.bbUBatchDye = gl.getUniformLocation(this.bbProgram, 'uBatchDye');   // and how far it is the flat's colour
    this.bbUSun = gl.getUniformLocation(this.bbProgram, 'uBBSun');   // VC4
    this.bbUPointCount = gl.getUniformLocation(this.bbProgram, 'uPointCount');
    this.bbUPointLights = gl.getUniformLocation(this.bbProgram, 'uPointLights');
    this.bbUPointColors = gl.getUniformLocation(this.bbProgram, 'uPointColors');
    this.bbUIndirect = gl.getUniformLocation(this.bbProgram, 'uIndirect');
    this.bbUIndirectColor = gl.getUniformLocation(this.bbProgram, 'uIndirectColor');
    this.bbUFlatWind = gl.getUniformLocation(this.bbProgram, 'uFlatWind');   // WIND3
    this.bbUSway = gl.getUniformLocation(this.bbProgram, 'uSway');   // WIND3
    this.bbUWindfallSway = gl.getUniformLocation(this.bbProgram, 'uWindfallSway');   // WINDFALL1
    this.bbUWindfallAxis = gl.getUniformLocation(this.bbProgram, 'uWindfallAxis');   // WINDFALL1
    this.bbUTip = gl.getUniformLocation(this.bbProgram, 'uTip');   // a felled tree's fall
    // a low-poly tree's mesh mode and the far pictures' handover (BB_VS)
    this.bbLpt = Object.fromEntries(['uMesh', 'uMeshScale', 'uMeshColor', 'uMeshAlpha', 'uLptCut', 'uLptBand', 'uLptSun'].map((n) => [n, gl.getUniformLocation(this.bbProgram, n)]));
    // DW-F: COLUMN_GLSL's (both lanes' flats declare it)
    this.bbColumn = Object.fromEntries(['uColumnOn', 'uSurfaceTex', 'uDwCamFwd', 'uSeaY', 'uTopColor', 'uTopVision', 'uSurfaceScroll', 'uPixelOrigin'].map((n) => [n, gl.getUniformLocation(this.bbProgram, n)]));
    // the lane's own uniforms, per program (null on the classic set, which never declares them)
    // EL2: the shadow receiver's six ride the same table (null on the classic set)
    const elLocs = (p) => {
      /** @type {any[] & { shadow?: object, ao?: object, contact?: object, cluster?: object }} */
      const a = [gl.getUniformLocation(p, 'uELExposure'), gl.getUniformLocation(p, 'uELScatter')];
      a.shadow = {
        sunShadow: gl.getUniformLocation(p, 'uSunShadow'), sunVP: gl.getUniformLocation(p, 'uSunVP'), sunParams: gl.getUniformLocation(p, 'uSunShadowParams'), sunTexel: gl.getUniformLocation(p, 'uSunTexel'), sunOrigin: gl.getUniformLocation(p, 'uSunOrigin'),
        pointShadow: gl.getUniformLocation(p, 'uPointShadow'), pointParams: gl.getUniformLocation(p, 'uPointShadowParams'), shadowIndex: gl.getUniformLocation(p, 'uShadowIndex'),
        casterOf: gl.getUniformLocation(p, 'uCasterOf'),   // EL8
        pointShadowLo: gl.getUniformLocation(p, 'uPointShadowLo'),   // the lo tier's array
      };
      a.ao = { adapt: gl.getUniformLocation(p, 'uAdapt') };   // EL4: the eye (EL6: the AO left the world shaders - the resolve applies it off the frame's depth)
      a.cluster = { grid: gl.getUniformLocation(p, 'uClusterGrid'), list: gl.getUniformLocation(p, 'uClusterList'), rect: gl.getUniformLocation(p, 'uClusterRect'), z: gl.getUniformLocation(p, 'uClusterZ'), fwd: gl.getUniformLocation(p, 'uCamFwd'), on: gl.getUniformLocation(p, 'uClusterOn') };   // LC1
      a.contact = { prevDepth: gl.getUniformLocation(p, 'uPrevDepth'), prevVP: gl.getUniformLocation(p, 'uPrevVP'), prevProjInfo: gl.getUniformLocation(p, 'uPrevProjInfo'), prevRect: gl.getUniformLocation(p, 'uPrevRect'), contactParams: gl.getUniformLocation(p, 'uContactParams') };   // EL8
      return a;
    };
    this._el = { mesh: elLocs(set.mesh), char: elLocs(set.char), bb: elLocs(set.bb), terrain: elLocs(this.terrainProgram), decal: elLocs(set.decal) };   // W6: the decal's lane uniforms ride the same table; the terrain's are the installed variant's
    this._elLocsOf = elLocs;   // SNOWFALL1: the snow program's lane table is looked up the same way, with its program (_ensureTerrainSnow)
    this._tFrameStamp = -1;
    this._bbFrameStamp = -1; this._dFrameStamp = -1; this._cFrameStamp = -1;   // the other three blocks were the old set's programs'
    this._csUploaded = {};
    this._emissionColorUp = null;
    this._forgetTextureShadows();   // the set is rebuilt, so every unit it bound is the new set's to claim
    this._lastProgram = null;
  }
}
