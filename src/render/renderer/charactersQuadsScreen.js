// @ts-check
// Moved verbatim out of src/render/renderer.js's class Renderer: the screen quad, its offset and scissor, and the weapon glow drawn as a screen field.
// One layer of the Renderer's chain (renderer.js's class extends the top layer), so `this` is the renderer and every call reads as it did.
import { NO_SCREEN_OFFSET, screenQuadBlends } from './lawSetupTables.js';
import { GLOW_SPRITE_VS, GLOW_SPRITE_FS, GLOW_FIELD_VS, GLOW_FIELD_FS, GLOW_FIELDS_MAX, GLOW_REACH_MAX, glowFieldReach } from '../weaponGlowGlsl.js';
import { glowSeconds } from './charactersQuadsDraw.js';
import { RendererDecals } from './charactersQuadsDecals.js';
/** @typedef {import('../renderer.js').Renderer} Renderer */

export class RendererScreenQuads extends RendererDecals {

  /** Fullscreen overlay of a sprite-RT sub-rect: no depth, no fog,
   *  alpha-cut - the FP viewmodel composite (E3d). Classic draws the
   *  weapon over everything. */
  /** Screen-space translation applied to every drawScreenQuad dst -
   *  the overlay letterbox seam : classic windows lay out
   *  on a virtual 320x200*s screen and this centers that screen on
   *  the real canvas. Set, draw, reset - never leave it on. */
  setScreenOffset(x, y) {
    // Written in place: every reader copies the two numbers out (ui/uiScreen.js onUiScreen, chargenArt, the rig's
    // dip, the state snapshot), and a fresh pair a call was garbage on every frame retro mode's pillarbox or a
    // technique's dip draws.
    const o = this._screenOffset;
    if (o) { o[0] = x; o[1] = y; } else this._screenOffset = [x, y];
  }
  /**
   * Read the offset, never keep it: a full-canvas backdrop drawn inside an offset overlay must subtract it or it
   * lands displaced by the letterbox margin.
   */
  get screenOffset() { return this._screenOffset ?? NO_SCREEN_OFFSET; }

  /**
   * Positioned screen-space quad in pixels (origin top-left), with a source UV rect: textured (uv0/uv1) or solid
   * color (tex null). The UI arc's primitive: compass window + vitals bars.
   */
  /** the UI scissor bracket - DFU's MultiFormatTextLabel
   *  RestrictedRenderArea seam. Top-left-origin canvas pixels, the
   *  same space drawScreenQuad's dst lives in (the screen-shake
   *  offset applies here too, so clip and content move together).
   *  SCISSOR_TEST also gates gl.clear, so every set MUST be closed by
   *  clearScreenScissor before the bracket's caller returns. */
  setScreenScissor(x, y, w, h) {
    const gl = this.gl;
    const ox = this._screenOffset?.[0] ?? 0, oy = this._screenOffset?.[1] ?? 0;
    const yTop = Math.round(y + oy), hh = Math.max(0, Math.round(h));
    gl.enable(gl.SCISSOR_TEST);
    this._scissor = [Math.round(x + ox), gl.drawingBufferHeight - yTop - hh, Math.max(0, Math.round(w)), hh];   // AUDIT RETRO1 B3: the shadow a retro present puts back
    gl.scissor(this._scissor[0], this._scissor[1], this._scissor[2], this._scissor[3]);
  }

  clearScreenScissor() { this._scissor = null; this.gl.disable(this.gl.SCISSOR_TEST); }

  /**
   * ROAD-C c2/S10: THE SCISSOR-ONLY BRACKET, and it exists for the same
   * reason beginPanelFrame does - the renderer owns GL state, and a
   * leaked SCISSOR_TEST silently blanks the next host frame's clear
   * rather than erroring (see setScreenScissor's own warning).
   *
   * The exterior automap needs a clipped region but NOT a panel frame:
   * it is a CPU composition of screen quads drawn OVER the window art
   * that is already on the canvas, so beginPanelFrame's beginFrame -
   * which resizes the canvas and clears it - would wipe the chrome it
   * is composing into. This is the narrow bracket for that case: set,
   * run, clear, in a finally, so a throwing body cannot leave the
   * scissor on.
   */
  screenScissor(rect, body) {
    this.setScreenScissor(rect.x, rect.y, rect.w, rect.h);
    try { return body(); } finally { this.clearScreenScissor(); }
  }

  /** @this {Renderer} */
  drawScreenQuad(tex, dst, src = { u0: 0, v0: 0, u1: 1, v1: 1 }, color = [1, 1, 1, 1], opts = {}) {
    const gl = this.gl;
    // E5: THE 2D PASS ENDS THE WORLD PASS. This is the port's
    // only screen-space primitive, so the first one drawn after a
    // shrunk world pass is exactly where the full canvas has to come
    // back - the reduced rect is renderer-owned frame state, not a
    // call every host has to remember (and forget once).
    if (this._worldViewportPx) this.endWorldPass();
    this._compositeAir();   // EL3: a no-op unless a render is owed
    this._ensureScreenQuadProgram();
    this._use(this.screenQuadProgram);
    this._open2D(this._screenQuadVao);   // a RUN's bracket, not a quad's
    const ox = this._screenOffset?.[0] ?? 0, oy = this._screenOffset?.[1] ?? 0;
    gl.uniform4f(this._screenQuad.dst, dst.x + ox, dst.y + oy, dst.w, dst.h);
    // Canvas size and the textured/blend/rotation/colour uniforms are the same for every quad of a run, so they are
    // shadowed by value and uploaded only when one really changes.
    const q = this._sq;
    if (q.cw !== gl.drawingBufferWidth || q.ch !== gl.drawingBufferHeight) {
      gl.uniform2f(this._screenQuad.canvas, gl.drawingBufferWidth, gl.drawingBufferHeight);
      q.cw = gl.drawingBufferWidth; q.ch = gl.drawingBufferHeight;
    }
    gl.uniform4f(this._screenQuad.src, src.u0, src.v0, src.u1, src.v1);
    // (a player on Discord: "Weapon and torch are
    // blacked out"): `color` is the shader's vec4, but the light a flat
    // takes (`flatLightAt`, NGC-I) is an RGB triple, and the classic
    // weapon, the torch hand and the casting hands all hand it here as
    // it is. `color[3]` was then undefined, `uniform4f` takes an
    // unrestricted float and uploaded NaN, and the fragment's alpha
    // came out NaN - which ANGLE/D3D and most drivers store as 0 on the
    // premultiplied canvas, so the page's black showed through every
    // opaque texel: a solid silhouette with a perfect cutout, on THEIR
    // machine and not on ours. An absent alpha is 1, as the default is.
    const a = color[3] ?? 1;
    if (q.r !== color[0] || q.g !== color[1] || q.b !== color[2] || q.a !== a) {
      gl.uniform4f(this._screenQuad.color, color[0], color[1], color[2], a);
      q.r = color[0]; q.g = color[1]; q.b = color[2]; q.a = a;
    }
    const alphaArt = !!tex && !!this._alphaArt?.has(tex);   // a pack's soft-edged art blends wherever it is drawn
    const useTex = tex ? 1 : 0, blendTex = (tex && (opts.blend || alphaArt)) ? 1 : 0;
    if (q.useTex !== useTex) { gl.uniform1i(this._screenQuad.useTex, useTex); q.useTex = useTex; }
    if (q.blendTex !== blendTex) { gl.uniform1i(this._screenQuad.blendTex, blendTex); q.blendTex = blendTex; }
    // c2/S10: opts.rotate = { rad, px, py } - the pivot is in the SAME
    // space dst is (the screen offset applies to both, so a rotated
    // quad and its unrotated siblings letterbox together).
    const rot = opts.rotate ?? null;
    const rotOn = rot ? 1 : 0;
    if (q.rotOn !== rotOn) { gl.uniform1i(this._screenQuad.rotOn, rotOn); q.rotOn = rotOn; }
    if (rot) {
      gl.uniform4f(this._screenQuad.rot, Math.cos(rot.rad), Math.sin(rot.rad), rot.px + ox, rot.py + oy);
    }
    // The sampler binding went up with the program; only the texture is a
    // quad's own. (Not `_bindEmission`'s shadow: that one speaks for unit
    // 1, this is unit 0, and the 2D pass is the far side of endWorldPass.)
    if (tex) this._bindTex0(tex);   // a HUD draws ninety quads off one sheet
    // A solid quad's alpha was written with blending off, so translucent UI panels drew opaque. Textured quads keep
    // their discard-and-opaque law unless the caller opts in with `blend`.
    const blend = screenQuadBlends(tex, color, opts, alphaArt);
    if (blend) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    this.stats.draws++;
    if (blend) gl.disable(gl.BLEND);
    // the run stays open - _close2D hands the baseline back at
    // the head of whatever needs it next.
  }

  /**
   * WEAPON-GLOW1: THE FOURTH 2D PRIMITIVE - a classic weapon sprite's element outline,
   * drawn over the frame drawScreenQuad just drew, on the same rect (`dst`, before the screen offset, as drawScreenQuad
   * takes it) and source (`src`, its mirror). `glow` is systems/weaponGlow.js's spec (`win` render/weaponGlowGlsl.js
   * GLOW_SPRITE_WINDOW). `frame` measures the frame (AUDIT WEAPON-GLOW SPR-3/SPR-4): `art` its size in Daggerfall's
   * pixels - the cells the outline is measured in, so an HD frame's outline is a classic one's size (none: the rect's
   * own on a 320 x 200 screen) - and `view` the screen its rect is laid out on, a side flush with it CUT, as the bottom
   * always is (a first-person frame rises off the bottom of the view: its bottom row is the arm's cut, never its edge).
   * The quad grows by the window on every side that is not cut - its top by the rows a cell looks DOWN (a cell over the
   * frame finds the frame below it) - and reads the frame's FIELD (_glowField, baked the first time the frame is drawn
   * so; SPR-1). Premultiplied, blended ONE, ONE_MINUS_SRC_ALPHA; the run stays open, as drawScreenQuad's does.
   */
  /** @this {Renderer} */
  drawScreenQuadGlow(tex, dst, src = { u0: 0, v0: 0, u1: 1, v1: 1 }, glow = null, frame = null) {
    if (!tex || !glow?.ramp || !(glow.code > 0) || !glow.win) return;
    const gl = this.gl;
    if (this._worldViewportPx) this.endWorldPass();
    this._compositeAir();
    this._ensureScreenQuadProgram();   // its VAO is the quad this draws
    this._ensureWeaponGlowQuadProgram();
    this._open2D(this._screenQuadVao);
    const aw = Math.max(1, Math.round(frame?.art?.[0] ?? (dst.w * 320) / gl.drawingBufferWidth));
    const ah = Math.max(1, Math.round(frame?.art?.[1] ?? (dst.h * 200) / gl.drawingBufferHeight));
    const cutL = dst.x <= 0.5, cutR = dst.x + dst.w >= (frame?.view?.[0] ?? Infinity) - 0.5;
    const mirror = src.u1 < src.u0;   // the field is the TEXTURE's: a mirrored frame's screen-left is its right
    const field = this._glowField(tex, glow, aw, ah, mirror ? cutR : cutL, mirror ? cutL : cutR);
    const [wx, , down] = glow.win;
    this._use(this.weaponGlowQuadProgram);
    const u = this._wgq;
    const ox = this._screenOffset?.[0] ?? 0, oy = this._screenOffset?.[1] ?? 0;
    gl.uniform4f(u.dst, dst.x + ox, dst.y + oy, dst.w, dst.h);
    gl.uniform2f(u.canvas, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform4f(u.src, src.u0, src.v0, src.u1, src.v1);
    gl.uniform4f(u.pad, cutL ? 0 : wx, down, cutR ? 0 : wx, 0);
    gl.uniform2i(u.art, aw, ah);
    gl.uniform2i(u.fieldAt, wx, down);
    gl.uniform1i(u.look, glow.code);
    gl.uniform1f(u.level, glow.level);
    gl.uniform1f(u.time, glowSeconds());
    gl.uniform1f(u.dmax, glowFieldReach(glow.look));
    gl.uniform1f(u.reachMax, GLOW_REACH_MAX[glow.look]);
    gl.uniform3fv(u.ramp, glow.ramp);
    this._bindEmission(field);   // unit 1, the field; unit 0 left active
    this._bindTex0(tex);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    this.stats.draws++;
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.BLEND);
  }

  /** AUDIT WEAPON-GLOW SPR-1: THE FIELD a frame's outline reads (render/weaponGlowGlsl.js GLOW_FIELD_FS), its texture -
   *  baked the first time the frame is drawn with a look and its cut sides (the texture's own), then read as it stands:
   *  a frame never changes. One a frame, look and cut, a level's band moving over the same field; GLOW_FIELDS_MAX kept,
   *  the least recently drawn deleted first. The bake is drawn inside drawScreenQuadGlow's own 2D run (depth and culling
   *  off, as its quad needs them), into its own small target, and hands back the target and viewport a sprite pass
   *  hands back (renderCharacterSprite: the frame's, or the canvas, and the world's rect), a UI scissor lifted for it and
   *  put back, the blend off. */
  _glowField(tex, glow, aw, ah, cutL, cutR) {
    const gl = this.gl;
    let byTex = this._glowFields.get(tex);
    if (!byTex) { byTex = new Map(); this._glowFields.set(tex, byTex); }
    const key = glow.code + 8 * ((cutL ? 1 : 0) + (cutR ? 2 : 0)) + 32 * (aw * 4096 + ah);
    const hit = byTex.get(key);
    if (hit) { hit.used = ++this._glowFieldClock; return hit.tex; }
    const [wx, up, down] = glow.win;
    const fw = aw + 2 * wx, fh = ah + down;   // no pad below: the bottom is always a cut
    const ftex = gl.createTexture();
    this._activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, ftex);
    this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, fw, fh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (!this._glowFbo) this._glowFbo = gl.createFramebuffer();
    const sc = this._scissor;
    try {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this._glowFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ftex, 0);
      if (sc) gl.disable(gl.SCISSOR_TEST);
      gl.viewport(0, 0, fw, fh);
      gl.disable(gl.BLEND);
      this._use(this.weaponGlowFieldProgram);
      const u = this._wgf;
      gl.uniform2i(u.art, aw, ah);
      gl.uniform4i(u.fieldPad, wx, down, wx, 0);
      gl.uniform3i(u.win, wx, up, down);
      gl.uniform3i(u.cut, cutL ? 1 : 0, cutR ? 1 : 0, 1);
      gl.uniform1i(u.look, glow.code);
      gl.uniform1f(u.dmax, glowFieldReach(glow.look));
      this._bindTex0(tex);
      gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
      this.stats.draws++;
    } finally {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this._frameFbo ?? null);   // EL4: the frame, or the canvas
      this._restoreWorldViewport();
      if (sc) gl.enable(gl.SCISSOR_TEST);
    }
    const entry = { tex: ftex, used: ++this._glowFieldClock, byTex, key };
    byTex.set(key, entry);
    const list = this._glowFieldList;
    list.push(entry);
    if (list.length > GLOW_FIELDS_MAX) {
      let old = 0;
      for (let i = 1; i < list.length; i++) if (list[i].used < list[old].used) old = i;
      const gone = list.splice(old, 1)[0];
      gone.byTex.delete(gone.key);
      gl.deleteTexture(gone.tex);
    }
    return ftex;
  }

  /** the sprite outline's two programs (render/weaponGlowGlsl.js) - the outline and its field's bake -
   *  built on the first glowing frame, or warmed before it (lazyWarmSteps); the outline's frame on unit 0 for good, as the
   *  screen quad's is, and its field on unit 1. */
  _ensureWeaponGlowQuadProgram() {
    if (this.weaponGlowQuadProgram) return;
    const gl = this.gl;
    const p = this._buildProgram(GLOW_SPRITE_VS, GLOW_SPRITE_FS);
    const at = (n) => gl.getUniformLocation(p, n);
    this._wgq = {
      dst: at('uDst'), canvas: at('uCanvas'), src: at('uSrc'), pad: at('uPad'), art: at('uArt'), fieldAt: at('uFieldAt'),
      look: at('uLook'), level: at('uLevel'), time: at('uTime'), ramp: at('uRamp'), dmax: at('uDmax'), reachMax: at('uReachMax'),
    };
    this._use(p);
    gl.uniform1i(at('uTex'), 0);
    gl.uniform1i(at('uField'), 1);
    const f = this._buildProgram(GLOW_FIELD_VS, GLOW_FIELD_FS);
    const fat = (n) => gl.getUniformLocation(f, n);
    this._wgf = { art: fat('uArt'), fieldPad: fat('uFieldPad'), win: fat('uWin'), cut: fat('uCut'), look: fat('uLook'), dmax: fat('uDmax') };
    this._use(f);
    gl.uniform1i(fat('uTex'), 0);
    this.weaponGlowFieldProgram = f;
    this._glowFields = new WeakMap();   // the frame's texture -> its fields, by look, cut and size
    this._glowFieldList = [];
    this._glowFieldClock = 0;
    this.weaponGlowQuadProgram = p;
  }
}
