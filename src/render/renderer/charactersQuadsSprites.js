// @ts-check
// Moved verbatim out of src/render/renderer.js's class Renderer: the character sprite's render target, its studio-lit renders, the batch and the tiles.
// One layer of the Renderer's chain (renderer.js's class extends the top layer), so `this` is the renderer and every call reads as it did.
import { SPRITE_CLEAR, packSpriteTiles } from './lawSetupSprites.js';
import { STUDIO_AMBIENT, STUDIO_KEY, studioLight, CHAR_SPRITE_RT_SIZE } from './lawSetupTables.js';
import { RendererCharacterDraw } from './charactersQuadsDraw.js';
/** @typedef {import('../renderer.js').Renderer} Renderer */

export class RendererCharacterSprites extends RendererCharacterDraw {

  /**
   * Characters render into a low-resolution offscreen target and composite as a camera-facing quad, chunky and
   * depth-tested like a classic billboard. The FBO is allocated lazily and only when the pixel size steps.
   */
  _charSpriteRT() {
    // AUDIT FIX (engine pass): one FIXED CHAR_SPRITE_RT_SIZE^2 target,
    // allocated once. The old cache keyed on exact (pw, ph) and
    // reallocated FBO+texture+renderbuffer EVERY frame per character
    // once foes at differing distances shared it (N reallocations/
    // frame). Sprites now render into a viewport sub-rect and the
    // quad samples the scaled UV extent; the full-target clear keeps
    // out-of-rect texels transparent, so NEAREST boundary sampling
    // just discards.
    const gl = this.gl;
    let cs = this._csRT;
    if (!cs) {
      const S = CHAR_SPRITE_RT_SIZE;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      // (the owner: "The models also clip through geometry"): THE PICTURE'S DEPTH IS A TEXTURE,
      // not a renderbuffer - the composite quad reads it back (drawCharacterSpriteQuad `depth`), so a body is tested
      // against the world where each of its texels stands, never as one flat card through its middle
      const depth = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, depth);
      this._tex0Bound = null;   // unit 0 again, this path's own
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT16, S, S, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this._frameFbo ?? null);   // EL4: minted mid-frame, the frame comes back
      cs = this._csRT = { fbo, tex, depth };
    }
    // Every caller draws into the target next, and its depth texture may not stand on unit 1, where the quad left it,
    // while it is drawn into (a program that samples unit 1 would read a texture its own framebuffer writes: a
    // feedback loop, and WebGL refuses the draw), so unit 1 is let go and its shadow with it.
    if (this._depthOnUnit1) { this._activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); this._activeTexture(gl.TEXTURE0); this._tex1Bound = null; this._depthOnUnit1 = false; }
    return cs;
  }

  /** @this {Renderer} */
  renderCharacterSprite(mesh, modelMatrix, proj, view, pw, ph, { lensLocal = false, viewmodelLight = null, also = null } = {}) {
    const gl = this.gl;
    // (Nerd-Garden-Co: "morrowind's first person view also doesn't
    // receive lighting and is consistently dark"): THE VIEWMODEL'S LIGHT.
    //
    // He is right, and the reason is the space this pass runs in. A
    // lens-local arm sits at the ORIGIN of a camera-local space while
    // `_pointLights` are in WORLD space, so every torch, lantern and
    // interior lamp in the room misses it by exactly the player's distance
    // from the world origin - the arm has only ever had the ambient and the
    // sun's N.L. In a dungeon that is a dark arm holding a lit torch.
    //
    // The answer is the STUDIO's shape (a key light at the eye, which is
    // what makes a viewmodel's form read) SCALED by the room's own light at
    // the camera - the same `flatLightAt` answer NGC-I gives the classic
    // sprites, so the two lanes darken together. At full daylight the tint
    // is [1,1,1] and this is exactly the studio the pass used to install,
    // byte for byte; it only ever takes light AWAY, where the room has
    // none to give. Borrow-and-return, the same shape the UI read-back's
    // studio has had since PX23.
    const vmSaved = viewmodelLight ? {
      lightDir: this._lightDir, ambient: this._ambient, sunScale: this._sunScale,
      sunColor: this._sunColor, pointLights: this._pointLights, indirect: this._indirect,
      moonScale: this._moonScale,
    } : null;
    if (viewmodelLight) {
      const st = studioLight(view);
      this._lightDir = st.lightDir;
      this._ambient = new Float32Array([
        STUDIO_AMBIENT * viewmodelLight[0], STUDIO_AMBIENT * viewmodelLight[1], STUDIO_AMBIENT * viewmodelLight[2]]);
      this._sunScale = STUDIO_KEY;
      this._sunColor = new Float32Array([viewmodelLight[0], viewmodelLight[1], viewmodelLight[2]]);
      this._pointLights = st.pointLights;   // world-space lights have no meaning at this origin
      this._indirect = st.indirect;
      this._moonScale = 0;
    }
    try {
      return this._renderCharacterSprite(mesh, modelMatrix, proj, view, pw, ph, { lensLocal, also });
    } finally {
      if (vmSaved) {
        this._lightDir = vmSaved.lightDir; this._ambient = vmSaved.ambient; this._sunScale = vmSaved.sunScale;
        this._sunColor = vmSaved.sunColor; this._pointLights = vmSaved.pointLights; this._indirect = vmSaved.indirect;
        this._moonScale = vmSaved.moonScale;
      }
    }
  }

  /** The pass itself - NGC-P's light borrow wraps it above. COATS3D: `also`, more meshes in the same picture ({ mesh,
   *  model } each) - a rider and the horse under them are one figure, taken under one depth (each its own quad,
   *  composited apart, would cut the horse's neck by the rider's plane). */
  /** @this {Renderer} */
  _renderCharacterSprite(mesh, modelMatrix, proj, view, pw, ph, { lensLocal = false, also = null } = {}) {
    const gl = this.gl;
    const cs = this._charSpriteRT();
    gl.bindFramebuffer(gl.FRAMEBUFFER, cs.fbo);
    gl.viewport(0, 0, CHAR_SPRITE_RT_SIZE, CHAR_SPRITE_RT_SIZE);
    // AUDIT 26 F034: BORROWED and returned. The clear colour is global
    // GL state, and beginFrame (:1104) clears without setting one - so
    // leaving this transparent black behind repainted EVERY later
    // frame's uncovered pixels, visible before the sky panorama loads
    // and in skyless scenes.
    // EV6: the restore now reads the JS shadow (_clearColor, kept true
    // by the constructor and every borrower) instead of a synchronous
    // gl.getParameter round-trip per sprite frame; and the clear is
    // SCISSORED to the sprite's own pw x ph corner instead of wiping
    // the full 1024x1024 target - the quad only ever samples that
    // corner.
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, pw, ph);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, pw, ph);
    // AUDIT 39 F47/F48: THE FOG IS BORROWED OFF, the same borrow-and-
    // return shape as the clear colour and the studio light. Two things
    // make an offscreen fog wrong. The composite quad
    // (drawCharacterSpriteQuad) fogs the finished sprite at the rig's
    // own world point, so fogging inside the RT too darkened a
    // character as f^2 while the wall behind it went as f. And _camPos
    // is the WORLD camera - beginFrame is its only producer - while
    // this pass takes a private camera: the callers that draw at the
    // origin in a lens-local space (the FP viewmodel, the inventory
    // figure, the item icons) were fogged by the player's absolute
    // distance from the world origin, and the icon read-back baked that
    // darkness into its cache.
    // review: THE CLOUD DECK IS BORROWED OFF for a lens-local pass,
    // for the fog's second reason - the map is world-space and this
    // geometry sits at the origin, so the FP arm read the cloud over the
    // corner of the player's pixel, up to a kilometre away, and stepped
    // in brightness at every recenter while nothing else did. The
    // world-space callers (the rig sprite box, the third-person arm)
    // keep the deck: they are characters in the world.
    const sp = this._proj, sv = this._view, sf = this._fogMode;
    const sw = this._dwFog[0];   // DW-C: the sea's fog is borrowed off with the rest - the sprite fogs where it composites
    const sd = lensLocal ? this._cloudShadow : null;
    if (sd) { this._cloudShadow = null; this._csStamp++; }
    this._proj = proj; this._view = view; this._fogMode = 0; this._dwFog[0] = 0;
    this._spriteDepth++;   // AUDIT-EL F2
    // LA-COST1: the character block this draw uploads is the SPRITE's - its camera, no fog, its light (NGC-P's
    // viewmodel, PX23's studio, both set before this), the contact and the grid off - so the block the world's
    // rigs uploaded is forgotten on the way in, and this one on the way out (the finally). Only the character
    // program draws in here, and the borrows are all put back, so the other three blocks stand.
    this._cFrameStamp = -1;
    // AUDIT 65 RS-2: EVERY borrow above is returned in ONE finally, the
    // GL state first and the JS caches after. drawCharacter dereferences
    // the mesh (`mesh.vao`, `mesh.ranges`), so it can throw, and the
    // icon path SWALLOWS the throw (fpArm.js's `catch { img = null; }`)
    // - so a restore left below this block never runs and the session
    // carries on over it: the 1024x1024 sprite FBO stays bound for the
    // rest of the frame, the world rect stays at the sprite's corner,
    // and the clear colour stays transparent black FOREVER, because
    // setClearColor (:1953) is idempotent against the `_clearColor`
    // shadow this path no longer matches - AUDIT 26 F034's bug back,
    // permanently, off one caught exception.
    this._glowVpW = pw; this._glowVpH = ph; this._glowOx = 0; this._glowOy = 0;   // the pass's pixels and its corner (read inside a sprite pass alone)
    try {
      this.drawCharacter(mesh, modelMatrix);
      if (also) for (const o of also) this.drawCharacter(o.mesh, o.model);   // COATS3D: a rider's horse, in the rider's picture
    }
    finally {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this._frameFbo ?? null);   // EL4: the frame, or the canvas
      // E5: the viewport is BORROWED here too. This pass runs in
      // the middle of the world pass (every voxel character composites
      // through it), so returning a hardcoded full canvas would undo a
      // docked large HUD's reduced rect for every draw after the first
      // character - the same borrow-and-return the clear colour above
      // has had since AUDIT 26 F034. With no world rect live it is the
      // full drawing buffer, exactly as before.
      this._restoreWorldViewport();
      const cc = this._clearColor;
      gl.clearColor(cc[0], cc[1], cc[2], cc[3]);
      this._proj = sp; this._view = sv; this._fogMode = sf; this._dwFog[0] = sw;
      this._spriteDepth--;   // AUDIT-EL F2
      this._cFrameStamp = -1;   // LA-COST1: the sprite's block is no world rig's
      if (sd) { this._cloudShadow = sd; this._csStamp++; }
    }
    return cs.tex;
  }

  /**
   * MWNPC2 (the MW-NPC arc's second slice, `04-Characters/Morrowind-NPCs.md` section 7): ONE OFFSCREEN BIND
   * FOR EVERY SEEN BODY. Every Morrowind body is a picture taken into the shared sprite target and composited as a
   * quad (render/characterSprite.js drawRigSpriteBox) - and every one took its own pass: the target bound, a corner
   * cleared, the body drawn, the frame's framebuffer and viewport put back, the character block re-sent. Two
   * framebuffer switches a body a frame - on a tiler, each a resolve - which a crowd multiplies (WB9h, MW-CROWD:
   * "batching every seen body into one bind of the target ... is the next slice").
   *
   * A host opens a batch around its body pass. While it is open, drawRigSpriteBox measures each body exactly as
   * before and QUEUES its picture - its mesh and model, its camera, its size, its quad - and the flush takes them all
   * in one bind: each body packed into its own tile of the target (packSpriteTiles, a shelf a row, a texel of gutter),
   * cleared and drawn there under its own camera and its own character block (the lone pass's block, so each picture
   * is the one it was), then the frame's framebuffer back ONCE, and every quad drawn sampling its own tile. A batch
   * the target cannot hold is taken in as many binds as it needs. Nothing a body's picture reads can move between its
   * queueing and the flush: each body's mesh, palette and range flags are its own rig's, set by its update before its
   * draw. Answers the binds it took.
   */
  beginCharacterSpriteBatch() {
    const b = this._spriteBatch;
    // AUDIT MW-NPC II: A BATCH OPENED INSIDE AN OPEN ONE JOINS IT - opened again, the outer pass's queue was dropped
    // unseen (its bodies' quads never drawn); the inner flush is the outer's to make
    if (b.open) { b.depth++; return; }
    b.items.length = 0;
    b.open = true;
    b.depth = 0;
  }

  /** true between begin and flush - drawRigSpriteBox's question. */
  get characterSpriteBatchOpen() { return this._spriteBatch.open; }

  /**
   * A size that is not a finite texel count is refused at this door: the flush packs every tile after it, so one NaN
   * blanked every body queued after it.
   */
  queueCharacterSprite(item) {
    if (!Number.isFinite(item?.pw) || !Number.isFinite(item?.ph)) {
      if (!this._spriteRefusedSaid) { this._spriteRefusedSaid = true; console.warn(`[mw] a body's picture could not be measured (${item?.pw} x ${item?.ph}) - left out of the batch`); }
      return false;
    }
    this._spriteBatch.items.push(item);
    return true;
  }

  /** @this {Renderer} */
  flushCharacterSpriteBatch() {
    const b = this._spriteBatch;
    if (!b.open) return 0;
    if (b.depth > 0) { b.depth--; return 0; }   // a nested batch's flush: the outer one draws them all
    b.open = false;
    const items = b.items;
    let at = 0, binds = 0;
    try {
      while (at < items.length) {
        const n = packSpriteTiles(items, at, CHAR_SPRITE_RT_SIZE);
        const tex = this._renderCharacterSpriteTiles(items, at, at + n);
        binds++;
        for (let i = at; i < at + n; i++) {
          const it = items[i], q = it.quad;
          this.drawCharacterSpriteQuad(tex, q.at, q.halfW, q.halfH, q.right, it.pw / CHAR_SPRITE_RT_SIZE, it.ph / CHAR_SPRITE_RT_SIZE,
            q.hitFlash, q.conceal, q.up, [it.tx / CHAR_SPRITE_RT_SIZE, it.ty / CHAR_SPRITE_RT_SIZE], q.fx, q.depth);   // and its tells; and where its texels stand
        }
        at += n;
      }
    } finally {
      items.length = 0;
    }
    this.stats.spriteBinds += binds;
    return binds;
  }

  /** the tiles items[from..to) were packed into, drawn in ONE bind of the sprite target - each cleared and
   *  drawn as _renderCharacterSprite draws its corner (the fog borrowed off, its own camera, its own block), every
   *  borrow returned in one finally. The clear is by value (clearBufferfv), so the clear colour is not borrowed at all. */
  /** @this {Renderer} */
  _renderCharacterSpriteTiles(items, from, to) {
    const gl = this.gl;
    const cs = this._charSpriteRT();
    gl.bindFramebuffer(gl.FRAMEBUFFER, cs.fbo);
    gl.enable(gl.SCISSOR_TEST);
    const sp = this._proj, sv = this._view, sf = this._fogMode;
    const sw = this._dwFog[0];
    this._fogMode = 0; this._dwFog[0] = 0;
    this._spriteDepth++;
    try {
      for (let i = from; i < to; i++) {
        const it = items[i];
        gl.viewport(it.tx, it.ty, it.pw, it.ph);
        gl.scissor(it.tx, it.ty, it.pw, it.ph);
        gl.clearBufferfv(gl.COLOR, 0, SPRITE_CLEAR);   // transparent, by value: the clear colour (AUDIT 26 F034's borrow) is never touched
        gl.clear(gl.DEPTH_BUFFER_BIT);
        this._proj = it.proj; this._view = it.view;
        this._cFrameStamp = -1;   // LA-COST1: its own camera's block, as the lone pass sends it
        this._glowVpW = it.pw; this._glowVpH = it.ph; this._glowOx = it.tx; this._glowOy = it.ty;   // the tile's pixels and its corner
        this.drawCharacter(it.mesh, it.model);
        if (it.also) for (const o of it.also) this.drawCharacter(o.mesh, o.model);   // COATS3D: a rider's horse, in the rider's picture
      }
    } finally {
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this._frameFbo ?? null);
      this._restoreWorldViewport();
      this._proj = sp; this._view = sv; this._fogMode = sf; this._dwFog[0] = sw;
      this._spriteDepth--;
      this._cFrameStamp = -1;
    }
    return cs.tex;
  }

  /**
   * Read back as pixels because the inventory figure is DOM, not a world quad; Y is flipped (GL rows run bottom-up)
   * and the target is returned as found.
   */
  /** @this {Renderer} */
  renderCharacterSpriteImage(mesh, modelMatrix, proj, view, pw, ph, { studio = true } = {}) {
    this._close2D();   // the baseline back, before anything that needs it
    const gl = this.gl;
    // The UI image is lit by a studio, not the world: a dungeon's ambient or a night's sun is wrong for a panel
    // picture. The frame's light state is borrowed and returned.
    const saved = studio ? {
      lightDir: this._lightDir, ambient: this._ambient, sunScale: this._sunScale,
      sunColor: this._sunColor, pointLights: this._pointLights, indirect: this._indirect,
      moonScale: this._moonScale,   // no moonlight on a UI panel
      cloudShadow: this._cloudShadow,   // VC4: no cloud shadow on lens-local geometry
    } : null;
    if (studio) {
      if (this._cloudShadow) { this._cloudShadow = null; this._csStamp++; }   // VC4
      const st = studioLight(view);
      this._lightDir = st.lightDir; this._ambient = st.ambient; this._sunScale = st.sunScale;
      this._sunColor = st.sunColor; this._pointLights = st.pointLights; this._indirect = st.indirect;
      this._moonScale = 0;
    }
    if (studio) this._studioDepth++;   // AUDIT-EL F1: a UI picture takes no eye
    try {
      this.renderCharacterSprite(mesh, modelMatrix, proj, view, pw, ph);
    } finally {
      if (saved) {
        this._lightDir = saved.lightDir; this._ambient = saved.ambient; this._sunScale = saved.sunScale;
        this._sunColor = saved.sunColor; this._pointLights = saved.pointLights; this._indirect = saved.indirect;
        this._moonScale = saved.moonScale;
        if (saved.cloudShadow) { this._cloudShadow = saved.cloudShadow; this._csStamp++; }   // VC4: the frame's deck back
      }
      if (studio) this._studioDepth--;   // AUDIT-EL F1: the eye back after the light
      // LA-COST1: the bake bound the bare image on the eye's unit (AUDIT-EL F1) - a UNIT, every lane program's - so
      // every frame block binds the eye's own image again at its next draw
      if (studio) this._frameStamp++;
    }
    const cs = this._charSpriteRT();
    gl.bindFramebuffer(gl.FRAMEBUFFER, cs.fbo);
    const raw = new Uint8Array(pw * ph * 4);
    // The read-back's own bind is returned in a finally for the same reason the sprite pass's is: this one runs under
    // itemIcon's catch too.
    try { gl.readPixels(0, 0, pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, raw); }
    finally { gl.bindFramebuffer(gl.FRAMEBUFFER, this._frameFbo ?? null); }   // EL4
    const out = new Uint8ClampedArray(pw * ph * 4);
    for (let y = 0; y < ph; y++) out.set(raw.subarray(y * pw * 4, (y + 1) * pw * 4), (ph - 1 - y) * pw * 4);
    return { width: pw, height: ph, data: out };
  }
}
