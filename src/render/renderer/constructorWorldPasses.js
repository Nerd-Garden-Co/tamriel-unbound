// @ts-check
// The world frame's passes - the retro and render-scale images, the lane's resolve and composite, the 2D brackets,
// the programs warmed ahead: the top layer of the constructor's section, the class renderer.js extends.
import { buildProgram } from '../glProgram.js';
import { SHADOW_VIEW_SCALE } from '../shadowPass.js';
import { RetroPass } from '../retroPass.js';
import { isSpectralArchive } from './lawSetupTables.js';
import { RendererLane } from './constructorWorldLane.js';

/** @typedef {import('../renderer.js').Renderer} Renderer */

export class RendererPasses extends RendererLane {

  /** RETRO1: this WORLD frame's retro frame, or null. With one, the world
   *  viewport becomes the retro image's whole and the canvas rect the host
   *  asked for (setWorldViewport - the docked bar's strip, or the aspect
   *  correction's pillarbox) is kept, NORMALIZED, as the rect the image is
   *  presented to (AUDIT RETRO1 B6: an owed present lands on the canvas as
   *  it is when it is shown, resized or not). AUDIT RETRO1 C3: the image is
   *  the _HUD twin when that rect is a docked strip - it starts above the
   *  bottom edge - so the texture follows the bar the host's lens and rect
   *  were taken from. The mip chains follow the config (a no-op unless it
   *  changed); retro mode off frees the palette's LUT (E2).
   *
   *  PERF-SCALE : THE ONE HOME FOR A WORLD DRAWN SMALLER AND
   *  SHOWN. With retro off and the render scale below 1, the frame is a
   *  `kind: 'scale'` one on this same path: the image is the host's world
   *  rect (the canvas when none) x the scale, rounded, and its present is
   *  LINEAR and effect-free (RetroPass.present `smooth`). Retro wins - its
   *  config is asked first and a retro frame never reads the scale. At a
   *  scale of 1 there is no frame: the world draws straight to the canvas
   *  (or the lane's canvas-sized frame) as it always did.
   *
   *  THE REVIEW: the world frame that goes back to no image (retro off, the
   *  scale back at 100%) frees the image the last one drew - the RetroPass's
   *  image and depth, and the lane's image-sized frame - so a session that
   *  once tried 75% does not hold its framebuffers at 100% (a 4K canvas at
   *  75% held 36 MiB classic, 89 MiB under the lane). The lane's frame is
   *  the KEPT pass's, freed even when the lane went off in between (AUDIT
   *  BRANCH-0925 PS-A2: `_air` is null then, the pass still holds its
   *  frames, and this is the one drop there will be). The lane's canvas-sized
   *  frame stays under a scale frame: a menu, a map or a video over the world
   *  draws into it. Every screen-space kernel (the bloom's blur, the bolts'
   *  pixel width) is sized in the image's pixels, as in any window of the
   *  image's size: X% of a canvas looks like 100% of a window X% as large
   *  (a 1080p window's glow is already twice a 4K one's on screen). */
  _retroBegin() {
    const cfg = this._retroSource?.() ?? null;
    this._applyRetroMips(cfg ? cfg.mipmaps : true);
    const view = this._worldViewportFrame, docked = !!view && view.y > 0;
    const scaled = cfg ? null : this._scaledImage();   // retro wins
    const width = scaled ? scaled.width : docked ? cfg?.hudWidth : cfg?.width, height = scaled ? scaled.height : docked ? cfg?.hudHeight : cfg?.height;
    if (!(cfg || scaled) || !(width > 0) || !(height > 0)) {
      if (this._retroFrame) this._restoreWorldViewport();   // the frame retro mode goes off on: an owed present just took the viewport to the full canvas
      if (this._retroFrame) this._dropWorldImage();   // (the review): and the image it drew into is freed, the present being made
      this._retroFrame = null;
      this._retro?.dropLut();
      return null;
    }
    this._retroPass();
    if (scaled) { this._retro.dropLut(); this._retroFrame = { kind: 'scale', scale: scaled.scale, width, height, post: 0, lutShift: 0, mipmaps: true, view: view ? { ...view } : null, depth: null }; }
    else this._retroFrame = { kind: 'retro', width, height, post: cfg.post, lutShift: cfg.lutShift, mipmaps: cfg.mipmaps, view: view ? { ...view } : null, depth: null };
    this._worldViewportPx = [0, 0, width, height];
    this._restoreWorldViewport();
    return this._retroFrame;
  }

  /** the render scale's image for this frame - { scale, width, height }, the host's world rect in canvas
   *  pixels (the whole canvas when it set none) x the scale, rounded - or null at 1 (or a source that answers no
   *  scale below it), or over an empty rect. */
  _scaledImage() {
    const scale = this._scaleOn();
    if (scale === null) return null;
    const p = this._worldViewportPx ?? [0, 0, this.canvas.width, this.canvas.height];
    if (!(p[2] > 0 && p[3] > 0)) return null;
    return { scale, width: Math.max(1, Math.round(p[2] * scale)), height: Math.max(1, Math.round(p[3] * scale)) };
  }

  /** THE ONE READING OF "THE SCALE IS ON" - the source's answer when it is a scale above 0 and below 1,
   *  else null (100%). The frame's image (_scaledImage) and the warm's program (_warmRetro) both ask it. */
  _scaleOn() {
    const scale = Number(this._scaleSource?.() ?? 1);
    return scale > 0 && scale < 1 ? scale : null;
  }

  /** PERF-SCALE (the review): free the world's image - the RetroPass's image and depth and the lane's image-sized
   *  frame - once a world frame draws without one. Reached after the owed present (_beginLane presents first).
   *  AUDIT BRANCH-0925 PS-A2: the frame is the KEPT pass's (`_airPass`, built once), not the installed one's - with
   *  the lane or the air off `_air` is null while the pass keeps its frames, and this is the one chance to free it. */
  _dropWorldImage() {
    this._retro?.dropTarget();
    this._airPass?.dropFrame('retro');
  }

  /** the RetroPass, built once. */
  _retroPass() { return (this._retro ??= new RetroPass(this.gl, { build: (vs, fs) => this._buildProgram(vs, fs) })); }

  /** A normalized bottom-left rect (null: the whole canvas) in the canvas's
   *  pixels as they stand - beginFrame's world rect arithmetic. */
  _viewportPx(r) {
    const W = this.canvas.width, H = this.canvas.height;
    return r
      ? [Math.round(r.x * W), Math.round(r.y * H), Math.max(0, Math.round(r.w * W)), Math.max(0, Math.round(r.h * H))]
      : null;
  }

  /** RETRO1: PRESENT the retro image to the canvas (RetroPass.present) - the
   *  classic lane's resolve, and the lane's second half once its own resolve
   *  has written the image. The present binds units 0..2 and a program and a
   *  VAO of its own, so the shadows are forgotten after it. AUDIT RETRO1 J1:
   *  both callers in _compositeAir call it BEFORE the frame's meter closes,
   *  so `?perf` shows the present - and the LUT's slice inside it - as the
   *  frame's last span, `retro` (the classic arm's line carries no comment:
   *  PERF-2D's pin reads that function's first 700 characters). */
  _presentRetroFrame() {
    if (this._perfOpen) this._perf?.mark('retro');
    this._retroOwed = false;
    this._close2D();
    const f = this._retroFrame;
    try {
      if (this._retro && f) {
        this._retro.present({
          depth: f.depth, rect: this._viewportPx(f.view) ?? [0, 0, this.canvas.width, this.canvas.height], canvasW: this.canvas.width, canvasH: this.canvas.height,
          post: f.post, lutShift: f.lutShift, clear: this._clearColor, scissor: this._scissor,
          smooth: f.kind === 'scale',   // the render scale's image, LINEAR and effect-free
        });
      } else this._retro?.release();
    } finally {   // AUDIT RETRO1 E3: whatever the present did, the frame is the canvas's and the shadows are forgotten
      this._forgetTextureShadows();
      this._frameFbo = null;
      this._lastProgram = null; this._lastVao = null;
    }
  }

  /** TextureReader's retro arm (:93, :123, :206, :468) - no mip
   *  chain in retro mode unless UseMipMapsInRetroMode. The port keeps the
   *  chains it built and caps the level they are read to (TEXTURE_MAX_LEVEL
   *  0 reads level 0 alone, which is a texture built without one), over
   *  every cached world texture, emission map and tile array - so the switch
   *  lands on what is loaded as well as what loads next, where DFU's lands
   *  on what loads next. A texture with no chain is unmoved by either cap. */
  _applyRetroMips(want) {
    if (want === this._retroMips) return;
    this._retroMips = want;
    const gl = this.gl, level = want ? 1000 : 0;   // 1000: GL's own default
    this._activeTexture(gl.TEXTURE0);
    // (AUDIT LPT A5): the low-poly trees' atlases with them (a renderer a test stubs may hold none)
    for (const tex of [...this.textures.values(), ...this.emissionTextures.values(), ...(this.lptAtlases ?? [])]) { if (this._replacements.has(tex)) continue; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, level); }
    gl.bindTexture(gl.TEXTURE_2D, null);
    this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
    for (const tex of this.tileArrays.values()) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAX_LEVEL, level); }
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    this._tArrayTex = null;   // the terrain's array shadow - its next draw binds its own again
  }

  /** where the renderer asks for each WORLD frame's retro config -
   *  systems/retroMode.js retroFrameConfig, handed over by main.js; null
   *  (the default, and every test's) is retro off. */
  setRetroSource(fn) { this._retroSource = typeof fn === 'function' ? fn : null; }
  /** where the renderer asks for each WORLD frame's render scale - systems/renderScale.js
   *  renderScaleSetting, handed over by main.js; null (the default, and every test's) is 1, today's frame. */
  setRenderScaleSource(fn) { this._scaleSource = typeof fn === 'function' ? fn : null; }
  /** THE FRAME'S SIZE, for the FPS counter - the world image it draws into ([w, h]: the scale's or
   *  retro's image, else the host's world rect, else the canvas), the canvas, the page's devicePixelRatio, the
   *  render scale the last world frame took (1 under retro or at 100%) and the GPU (read once, gpuNameOf). A
   *  property read or two: the counter asks once a second. */
  get frameInfo() {
    const f = this._retroFrame, c = this.canvas, p = this._worldViewportFrame ? this._viewportPx(this._worldViewportFrame) : null;
    return {
      gpu: this.gpuName,
      world: f ? [f.width, f.height] : p ? [p[2], p[3]] : [c.width, c.height],
      canvas: [c.width, c.height],
      dpr: Number(globalThis.devicePixelRatio) || 1,
      scale: f?.kind === 'scale' ? f.scale : 1,
      retro: f?.kind === 'retro',
    };
  }
  /** the retro world frame in flight or last presented - a probe's read. */
  get retroFrame() { return this._retroFrame ? { ...this._retroFrame } : null; }
  /** AUDIT RETRO1 C6: while a retro world pass is live, [the image's height, the canvas pixels it is shown over] - what
   *  a sprite sized in canvas pixels needs to be sized in the image's instead; null otherwise. PERF-SCALE: a scale
   *  frame's too - a 3-pixel texel drawn into a 75% image is 2.25 of its pixels, and a whole number of them is what
   *  keeps a sprite's texels even before the present smooths them. */
  get retroImageSpan() {
    const f = this._retroFrame;
    return this._retroOwed && f ? [f.height, Math.max(1, Math.round((f.view ? f.view.h : 1) * this.canvas.height))] : null;
  }
  /** the RetroPass or null - a probe's read. */
  get retro() { return this._retro; }
  /** the world projection's aspect (|proj[5] / proj[0]|) - what a
   *  canvas pixel mapped into the world must use, since a retro frame is
   *  projected at its image's shape and stretched to the rect it lands in. */
  get worldProjAspect() { const p = this._proj; return p && p[0] ? Math.abs(p[5] / p[0]) : null; }

  /** EL2/EL3: THE PASSES BEFORE THE FRAME, at the top of beginFrame - the
   *  shadow maps (render/shadowPass.js) and then the air's images
   *  (render/airPass.js: the depth image, the AO, the bloom source, the
   *  shafts), both from the LAST frame's records under THIS frame's light,
   *  eye and viewport; then the records are dropped. A panel frame drops
   *  the records it inherited and draws nothing. The passes bind their own
   *  programs, VAOs and viewports; the world viewport comes back here and
   *  beginFrame forgets the shadows right after, as it always did. */
  /** @this {Renderer} */
  _renderPasses(proj, view, lightDir) {
    const sp = this._shadows;   // AUDIT-EL F8: a panel frame never reaches here - it is no WORLD frame (F5) - so the world's records survive it (_casting keeps it from adding any)
    const v = view;
    this._camPos[0] = -(v[0] * v[12] + v[1] * v[13] + v[2] * v[14]);
    this._camPos[1] = -(v[4] * v[12] + v[5] * v[13] + v[6] * v[14]);
    this._camPos[2] = -(v[8] * v[12] + v[9] * v[13] + v[10] * v[14]);
    const bindVao = this._bindVaoFn;   // PERF-VAO1: the renderer's one, made with it
    // On the first frame through a door the replayed records are the street's, so they are dropped: with no records
    // nothing casts, rather than the street's walls shading the room.
    const everyLight = this._everyLightNow;
    const cut = this._everyLightNow !== this._everyLightPrev;   // a door crossed is a cut - nothing of the other side is held over it
    if (cut) sp.discard();   // AUDIT FLICKER R4: a door crossed EITHER way - the street's first frame replayed the room's records into its cascades (the room stands in world coordinates at its building), and the far cascade held them a frame more
    if (this._everyLightNow !== this._everyLightPrev) { this._air?.invalidatePrev(); } this._everyLightPrev = this._everyLightNow; this._everyLightNow = false;   // a door crossed either way is a cut - the air's contact march has no previous frame of this room (its prepare is below)
    sp.render({
      eye: this._shadowEye(), lightDir, sunScale: this._sunScale, pointLights: this._pointLights, carried: this._pointCarried,   // NGC-T1; TV1: the cascades about the focus
      ids: this._pointIds,   // LIGHT-ID: each light's identity - the pass knows a light that moved by it
      cascadeScale: this._focus[3] > 0.5 && this._focusWide ? SHADOW_VIEW_SCALE : 1,   // AUDIT DEEP R-3: and grown to the travel view's picture - AUDIT DEEP2 D7: once it is half risen (at the head the near cascade went from 1.2 cm texels to 4.7 in one frame, and back at the fall's end)
      textures: this.textures, isSpectral: isSpectralArchive, bindVao, everyLight, cut,
      holdSkin: this._holdSkinFn,   // MWNPC16: a body's palette for its replay (the unit's word kept - releaseCharacterSkin puts the identity back over one let go)
    });
    if (this._air) {
      const count = this._pointLights.length / 4;
      this._air.prepare({   // EL6: the inputs alone - the images are drawn at the resolve, off the frame's depth
        proj, view, lightDir, eye: this._camPos, sunScale: this._sunScale, sunColor: this._sunColor,
        pointLights: this._pointLights, pointColors: count > 0 ? this._pointColorData(count) : null, carried: this._pointCarried,   // NGC-T1
        viewport: this._worldViewportPx ?? [0, 0, this.canvas.width, this.canvas.height],
        shadows: sp, textures: this.textures, emissionTextures: this.emissionTextures, blackTex: this._blackTex,
        windowEmission: this._windowEmission, isSpectral: isSpectralArchive, bindVao, clearColor: this._clearColor,
        windowRooms: !!this._rw?.rooms,   // WAGONS2 (FINAL AUDIT): exterior glass shows its room (winModeFor) - the replay blooms a lit one's alone
        scatter: this._scatterGain(), exposure: this._exposure,   // VOL1: the glow's gain (the fog's) and the scene's exposure, for the march
        haze: this._lane ? this._lane.scatterDensity(this._fogMode, this._fogDensity, this._fogRange[0], this._fogRange[1]) : 0,   // the fog's extinction, for the sun's march through the haze
      });
    }
    this._perf?.mark('world');   // VC6d: the passes' work is submitted; everything until the sky or the resolve is the world's own draws
    sp.discard();
    this._restoreWorldViewport();
    this.markForeignPass();   // AUDIT-EL F19: the last replayed VAO is unbound for real (a shadow set to null over a live bind is a capture waiting to happen), and the shadows forgotten
  }

  /** EL3: the frame's first screen-space draw composites the bloom and
   *  the shafts over the world (the 2D pass has begun; the world pass and
   *  every foreign pass are done), then hands the 2D pass the full canvas. */
  /** AUDIT-EL F5: resolve the frame image to the canvas NOW - for a pass
   *  that opened its own beginFrame and draws no screen quad after it (the
   *  enhanced travel map's relief). A no-op with nothing owed. */
  resolveFrame() { this._compositeAir(); }
  /** THE SCENE'S GRADE for this frame - `{ adaptKey, adaptMax, bloom, vignette, contrast }` (render/
   *  airPass.js setGrade); its resolve takes it, and a frame that does not call this gets the lane's defaults. Nothing on
   *  the classic set: there is no resolve to grade - its contrast is the art's own. */
  setSceneGrade(g) { this._sceneGrade = g ?? null; }

  /** the ambient occlusion's depth taken NOW - the streaming host calls this just before the grass draws,
   *  so the AO reads the world without the field in it (AirPass.snapshotAoDepth says why). Changes the bound
   *  framebuffers and puts the frame's back; a no-op without the air pass or a world frame bound. */
  snapshotAoDepth() {
    if (!this._air || !this._frameFbo) return false;
    const took = this._air.snapshotAoDepth();
    this._forgetUnitShadows();   // AUDIT WATER-NEXT G11: the copy's first frame bound its texture on the active unit
    return took;
  }
  /** AUDIT WATER-NEXT G11: the air pass's snapshots allocate their copies on whatever unit is active, behind the
   *  bindings' shadows - the next `_bindTex0` of the texture the shadow still named skipped, and drew black. */
  _forgetUnitShadows() { this._tex0Bound = null; this._tex1Bound = null; }

  _compositeAir() {
    if (this._retroOwed && !this._air?.pending) this._presentRetroFrame();
    if (this._perfOpen && !this._air?.pending) this._perfClose();   // AUDIT 68 S16-perf-no-resolve-leak: no resolve owed - the frame's first screen draw closes its meter, as the resolve would
    if (!this._air?.pending) return;
    // AFTER the early return, and that ordering is the whole
    // saving. drawScreenQuad calls this at the head of EVERY quad, so a
    // close before the return would shut the run a hundred times a
    // frame and hand the per-quad bracket straight back. The air pass
    // only needs the baseline when it actually resolves.
    this._close2D();
    this._underWater = undefined;   // AUDIT WATER-NEXT G14: resolved - the frame's copy is no copy of what is drawn next
    this._air.setGrade?.(this._sceneGrade); this._sceneGrade = null;   // the frame's grade, or the lane's defaults back
    const sc = this._scissor;   // AUDIT RETRO1 F3: a screen scissor live at the first quad is not the passes' - lifted for them and the present, and put back
    if (sc) this.gl.disable(this.gl.SCISSOR_TEST);
    if (this._perfOpen) this._perf?.mark('air');   // VC6d: the AO, the bloom, the shafts and the resolve - a WORLD frame's (AUDIT RETRO1 J8: a menu's resolve, the meter closed, opened a span nothing closed)
    this._air.setCloudShadow(this._cloudShadow ?? this._deckOwed);   // VC6c: the FRAME's deck - the host sets it after beginFrame, so the shafts can only read it here
    this._air.composite();   // EL4: the resolve - the frame to the canvas
    // AUDIT-AIR1: THE RESOLVE IS A FOREIGN PASS, and this seam - alone of
    // the seven - never said so. `composite()` binds units 0..4 (VOL1: the glow on 4) and
    // leaves its own unit selected, exactly what `markForeignPass`
    // exists for; the first screen quad after it found `_activeUnit`
    // still claiming TEXTURE0 and `_tex0Bound` still naming the sprite
    // it wanted, so it skipped the bind (or bound to unit 3) and sampled
    // the RESOLVED FRAME BUFFER. On an unsheathe that is the weapon
    // sprite painted with a blurred picture of the room - the "weird
    // water texture". AFTER the composite, because the composite is what
    // invalidates them. (VC6c/VC6d pin the two lines above this one as
    // adjacent, which is why the reason is written here and not there.)
    this._forgetTextureShadows();
    if (this._retroOwed) this._presentRetroFrame();   // RETRO1: the lane resolved into the retro image - now the image to the canvas (J1: before the meter closes)
    this._perfClose();   // the clock stops at the resolve; the line, when it is due
    if (sc) { this.gl.enable(this.gl.SCISSOR_TEST); this.gl.scissor(sc[0], sc[1], sc[2], sc[3]); }
    this._frameFbo = null;
    this._lastProgram = null; this._lastVao = null;
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  /**
   * The `?perf` frame's close, the world frame's, not the air pass's. It lived inside the resolve alone, so with no
   * AirPass (the classic lane, `?air=off`) nothing closed a frame _beginLane opened: no line ever printed, and
   * `?perf=zones` piled up a GL query per mark that nothing polled or deleted.
   */
  _perfClose() {
    if (!this._perfOpen) return;
    this._perfOpen = false;
    this._perf.end();
    this._perf.stop();   // VC6d: the frame's last span
    const line = this._perf.frame({ draws: this.stats.draws, shadows: this._shadows ? { ...this._shadows.stats, casters: this._shadows.casters } : null, air: this._air ? { ...this._air.stats } : null });
    if (line) console.info(line);
    if (this._perf.frameLog) for (const l of this._perf.takeSpikeLines()) console.info(l);   // the frames the 120-frame mean hid
  }

  /** EL2: the ShadowPass or null - a probe's read. */
  get shadows() { return this._shadows; }

  /** THE BRACKET THAT WAS PER QUAD.
   *
   *  Every screen quad used to disable DEPTH_TEST and CULL_FACE, bind
   *  its VAO, draw, then re-enable both and unbind - four cap calls and
   *  two VAO binds a quad, for a HUD that draws a hundred-odd of them.
   *  Measured against a dungeon frame that is otherwise 3 batched level
   *  meshes and 25 loose models, that bracket alone was **43% of every
   *  GL call in the frame**, in every scene there is.
   *
   *  It is a RUN's state, not a quad's, so it is opened once and closed
   *  once. The renderer still OWNS it - this is not the contract change
   *  weighed and refused, where the world paths would have had
   *  to own their own caps. What changed is only WHEN the restore
   *  happens: on demand, at the head of everything that needs the
   *  baseline back, instead of eagerly after every quad.
   *
   *  The law, and `test/render/glstate.test.js` reads it out of the source:
   *  **every method in this file that issues a `gl.draw*` either is one
   *  of the three 2D primitives or calls `_close2D()` first**, and so
   *  does every seam where foreign GL can run (`beginFrame`,
   *  `endWorldPass`, `markForeignPass`, the panel frames). Miss one and
   *  a world draw runs with no depth test and no culling, which is the
   * "sky-blue screen" regression wearing the other face -
   *  so the pin is a source pin and cannot go vacuous. */
  _open2D(vao) {
    if (!this._2dVao) {
      const gl = this.gl;
      // FIELD (a player's online session raised the warning below and it named nobody): until the
      // warning has spoken, the run keeps WHERE it opened - an Error, its stack formatted only if a foreign pass
      // then lands inside it - so the one line a player sends names the draw that opened the run.
      if (!this._warned2dForeign) this._2dOpenedBy = new Error('PERF-2D: the 2D run opened here');
      gl.disable(gl.DEPTH_TEST);
      // A 2D blit has no facing, but with CULL_FACE left on the global frontFace(CW) swap culled every screen quad,
      // leaving only the clear colour.
      gl.disable(gl.CULL_FACE);
    }
    // The three primitives have three different VAOs, and switching
    // between them inside one run is a bind and NOT a cap toggle.
    this._bindVao(vao);
    this._2dVao = vao;
  }

  /** the host's own door onto `_close2D`, for a frame that has
   *  to run a foreign pass after a screen quad. Nothing needs it today;
   *  it exists so that the warning in `markForeignPass` names a remedy
   *  rather than a bug report. */
  endUiRun() { this._close2D(); }

  /** PERF-TEX3 / AUDIT-AIR1: FORGET EVERY TEXTURE SHADOW - ONE HOME.
   *
   *  The six fields below are a claim about what the GPU holds: which
   *  texture is on unit 0 and unit 1, which unit is SELECTED, the
   *  sampler-array and tile-size of the tilemap path, and the screen
   *  quad's uniform values. Every one of them is only true while this
   *  renderer is the only thing touching GL. The instant something else
   *  binds - a foreign pass, an upload, the air pass's resolve - the
   *  claim is a lie, and a shadow that speaks for a unit it no longer
   *  owns is a WRONG TEXTURE. That is the one thing a performance
   *  change may never cost.
   *
   *  WHY IT IS A FUNCTION (AUDIT-AIR1, Nerd-Garden-Co: "sometimes
   *  unsheathing, it spawns a weird water texture"). This block was
   *  COPIED at five seams and the sixth - `_compositeAir`, which runs
   *  the air pass and is as foreign as anything gets - was never given
   *  one. `airPass.composite()` binds units 0..4 (VOL1: the glow on 4) and ends on TEXTURE0, not
   *  selected, so the first screen quad after a resolve found
   *  `_activeUnit` still claiming TEXTURE0 and `_tex0Bound` still
   *  naming the sprite it wanted: it skipped the bind, or bound to unit
   *  3, and drew the RESOLVED FRAME BUFFER instead of its own art. On
   *  an unsheathe that is the weapon sprite painted with a blurred
   *  picture of the room - the "weird water texture". Six copies of a
   *  rule is five chances to miss one; this is the one home. */
  _forgetTextureShadows() {
    this._tex1Bound = null;
    this._tex0Bound = null; this._activeUnit = null;
    this._sq = {};
    this._tArrayTex = null;
    this._tTileSize = null;
    (this._tEcoTex ??= [null, null, null]).fill(null);   // ECOTONE1: the neighbours' sets on units 3-5
    this._tEcoOn = null;   // ECOTONE1: and the border switch, a frame's like the tile size
    // THE FOUR FRAME BLOCKS ARE A TEXTURE SHADOW TOO. Each binds the lane's images - the three
    // shadow arrays, the eye, the previous depth, the grid - on units 8 to 14 and then trusts them until the stamp
    // moves; a foreign pass binds its own there (the far ring its 1x1 on unit 11 when the air is off - LA-AUDIT C3: not
    // Dynamic Skies, whose 2D binds on 0 to 8 leave unit 8's 2D array, the lo tier, where it was) and the resolve
    // binds the eye's next image. Every seam that forgets the units forgets the blocks with them, so the next draw of
    // each program binds its images again. (Their UNIFORM values are the programs' own and survive any pass.)
    this._frameStamp++;
  }

  /** Hand the baseline back, if a run is open. Idempotent, and cheap
   *  enough to call at the head of anything: one property read. */
  _close2D() {
    if (!this._2dVao) return;
    const gl = this.gl;
    this._bindVao(null);
    gl.enable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    this._2dVao = null;
  }

  _buildProgram(vsSrc, fsSrc) { return buildProgram(this.gl, vsSrc, fsSrc); }

  /**
   * Programs built on demand, each its own step, so a caller can compile them at idle: a compile is a driver
   * operation of tens of milliseconds. Each step is idempotent and the draw path is unchanged for anyone who never
   * warms. The lab's programs are not warmed here; only the enhanced lane compiles them.
   */
  /** @this {Renderer} */
  warmSteps() {
    return [
      () => this._ensureScreenQuadProgram(),
      () => this._ensureScreenQuadRunProgram(),
      () => this._ensureCharQuadProgram(),
      () => this._ensureParticleProgram(),
      () => this._ensureOverlayProgram(),
      ...(this._retroSource || this._scaleSource ? [() => this._warmRetro()] : []),   // AUDIT RETRO1 E7; PERF-SCALE: the scale's present is the same program
    ];
  }

  /** PERF-COMPILE1 (stutter): the renderer's OTHER on-demand programs, warmed at idle the same way
   *  (warmPrograms) - kept apart from warmSteps, whose list its pins count: the foes' telegraph pass (built at the
   *  first wind-up a fight shows), the real windows' background (built at the first building with glass) and the weapon
   *  glow's two (WEAPON-GLOW1, built at the first glowing weapon in a hand). */
  /** @this {Renderer} */
  lazyWarmSteps() {
    return [
      () => { this._loadFoeTelegraph(); },
      () => { this._rwBg ??= this._rwBgProgram(); },
      () => this._ensureWeaponGlowMeshProgram(),   // AUDIT WEAPON-GLOW MW-6: the glow's two, before the first glowing weapon
      () => this._ensureWeaponGlowQuadProgram(),
    ];
  }
}
