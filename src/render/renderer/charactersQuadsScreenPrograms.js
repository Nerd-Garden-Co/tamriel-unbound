// @ts-check
// Moved verbatim out of src/render/renderer.js's class Renderer: the screen quad's programs, the quad runs and the overlay quad.
// One layer of the Renderer's chain (renderer.js's class extends the top layer), so `this` is the renderer and every call reads as it did.
import { RendererScreenQuads } from './charactersQuadsScreen.js';
/** @typedef {import('../renderer.js').Renderer} Renderer */

export class RendererScreenPrograms extends RendererScreenQuads {

  /** build the screen-quad program, its sampler binding and
   *  its VAO - the block that stood at the head of drawScreenQuad,
   *  unchanged. This is the 2D blit every UI surface goes through. */
  _ensureScreenQuadProgram() {
    const gl = this.gl;
    if (!this.screenQuadProgram) {
      const vs = `#version 300 es
layout(location=0) in vec2 aPos;
uniform vec4 uDst;      // x, y, w, h in pixels (top-left origin)
uniform vec2 uCanvas;
uniform vec4 uSrc;      // u0, v0, u1, v1
uniform vec4 uRot;      // cos, sin, pivotX, pivotY (screen pixels)
uniform int uRotOn;
out vec2 vUV;
void main() {
  vec2 p = aPos * 0.5 + 0.5;                     // 0..1
  vUV = mix(uSrc.xy, uSrc.zw, vec2(p.x, p.y));
  vec2 px = uDst.xy + p * uDst.zw;
  // ROAD-C c2/S10: the ONE new GL of the exterior automap. DFU's town
  // map is a world quad seen by an orthographic camera that is rotated
  // about -up, so its layout texture, its arrow and its stamp all draw
  // TURNED. This is that turn, in the screen-quad's own space: a plain
  // 2D rotation about a pixel pivot, applied AFTER uDst places the
  // rect. It deliberately does NOT touch mirrorProjectionX - screen
  // quads run with CULL_FACE disabled and have no facing to mirror.
  if (uRotOn == 1) {
    vec2 d = px - uRot.zw;
    px = uRot.zw + vec2(d.x * uRot.x - d.y * uRot.y, d.x * uRot.y + d.y * uRot.x);
  }
  vec2 ndc = vec2(px.x / uCanvas.x * 2.0 - 1.0, 1.0 - px.y / uCanvas.y * 2.0);
  gl_Position = vec4(ndc, 0.0, 1.0);
}`;
      const fs = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uTex;
uniform int uUseTex;
uniform int uBlendTex;
uniform vec4 uColor;
out vec4 outColor;
void main() {
  if (uUseTex == 1) {
    vec4 t = texture(uTex, vUV);
    // U21c: the opt-in arm. Classic art is a 1-BIT cutout (palette index
    // 0 transparent, every other index fully opaque), so the default
    // discards and forces alpha 1 - correct for every IMG/CIF/texture in
    // the game. Art authored OUTSIDE that palette (our logo) carries real
    // partial alpha: anti-aliased edges and a soft shadow, which the
    // threshold would turn into jagged gold and a hard silhouette.
    if (uBlendTex == 1) { outColor = vec4(t.rgb * uColor.rgb, t.a * uColor.a); }
    else { if (t.a < 0.5) discard; outColor = vec4(t.rgb, 1.0) * uColor; }
  }
  else outColor = uColor;
}`;
      this.screenQuadProgram = this._buildProgram(vs, fs);
      this._screenQuad = {
        dst: gl.getUniformLocation(this.screenQuadProgram, 'uDst'),
        canvas: gl.getUniformLocation(this.screenQuadProgram, 'uCanvas'),
        src: gl.getUniformLocation(this.screenQuadProgram, 'uSrc'),
        tex: gl.getUniformLocation(this.screenQuadProgram, 'uTex'),
        useTex: gl.getUniformLocation(this.screenQuadProgram, 'uUseTex'),
        blendTex: gl.getUniformLocation(this.screenQuadProgram, 'uBlendTex'),
        color: gl.getUniformLocation(this.screenQuadProgram, 'uColor'),
        rot: gl.getUniformLocation(this.screenQuadProgram, 'uRot'),
        rotOn: gl.getUniformLocation(this.screenQuadProgram, 'uRotOn'),
      };
      // The sampler is constant for the program's life, so it is uploaded once; the shadow starts empty so the next
      // quad uploads everything.
      this._sq = {};
      this._use(this.screenQuadProgram);
      gl.uniform1i(this._screenQuad.tex, 0);
      const vao = gl.createVertexArray();
      this._bindVao(vao);
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
      this._bindVao(null);
      this._screenQuadVao = vao;
    }
  }

  /** @this {Renderer} */
  drawScreenQuadRun(tex, quads, color = [1, 1, 1, 1]) {
    const gl = this.gl;
    const n = quads?.length ?? 0;
    if (!tex || !n) return;
    // The same law drawScreenQuad opens with (ROAD-E E5): the first 2D
    // primitive after a shrunk world pass is where the canvas returns.
    if (this._worldViewportPx) this.endWorldPass();
    this._compositeAir();   // EL3: a no-op unless a render is owed
    this._ensureScreenQuadRunProgram();
    if (this._screenQuadRunData.length < n * 8) this._screenQuadRunData = new Float32Array(n * 8);
    const a = this._screenQuadRunData;
    const ox = this._screenOffset?.[0] ?? 0, oy = this._screenOffset?.[1] ?? 0;
    for (let i = 0; i < n; i++) {
      const { dst, src } = quads[i], o = i * 8;
      a[o] = dst.x + ox; a[o + 1] = dst.y + oy; a[o + 2] = dst.w; a[o + 3] = dst.h;
      a[o + 4] = src.u0; a[o + 5] = src.v0; a[o + 6] = src.u1; a[o + 7] = src.v1;
    }
    this._use(this.screenQuadRunProgram);
    this._open2D(this._screenQuadRunVao);   // PERF-2D
    gl.bindBuffer(gl.ARRAY_BUFFER, this._screenQuadRunVbo);
    if (this._screenQuadRunCap < n) { gl.bufferData(gl.ARRAY_BUFFER, a.byteLength, gl.STREAM_DRAW); this._screenQuadRunCap = a.length / 8; }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, a, 0, n * 8);
    gl.uniform2f(this._screenQuadRun.canvas, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform4f(this._screenQuadRun.color, color[0], color[1], color[2], color[3]);
    this._bindTex0(tex); gl.uniform1i(this._screenQuadRun.tex, 0);   // PERF-TEX3
    gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0, n);
    this.stats.draws++;
  }

  /** build the instanced screen-quad program and its two
   *  VAO streams - the block that stood at the head of
   *  drawScreenQuadRun, unchanged. */
  _ensureScreenQuadRunProgram() {
    const gl = this.gl;
    if (!this.screenQuadRunProgram) {
      const vs = `#version 300 es
layout(location=0) in vec2 aPos;
layout(location=1) in vec4 aDst;   // x, y, w, h in pixels (top-left origin), per INSTANCE
layout(location=2) in vec4 aSrc;   // u0, v0, u1, v1, per INSTANCE
uniform vec2 uCanvas;
out vec2 vUV;
void main() {
  vec2 p = aPos * 0.5 + 0.5;                     // 0..1
  vUV = mix(aSrc.xy, aSrc.zw, vec2(p.x, p.y));
  vec2 px = aDst.xy + p * aDst.zw;
  vec2 ndc = vec2(px.x / uCanvas.x * 2.0 - 1.0, 1.0 - px.y / uCanvas.y * 2.0);
  gl_Position = vec4(ndc, 0.0, 1.0);
}`;
      // The 1-BIT CUTOUT law, verbatim from the fragment stage above -
      // a run is always the default (non-blend) arm, because the only
      // caller is text and text is classic art.
      const fs = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uTex;
uniform vec4 uColor;
out vec4 outColor;
void main() {
  vec4 t = texture(uTex, vUV);
  if (t.a < 0.5) discard;
  outColor = vec4(t.rgb, 1.0) * uColor;
}`;
      this.screenQuadRunProgram = this._buildProgram(vs, fs);
      this._screenQuadRun = {
        canvas: gl.getUniformLocation(this.screenQuadRunProgram, 'uCanvas'),
        tex: gl.getUniformLocation(this.screenQuadRunProgram, 'uTex'),
        color: gl.getUniformLocation(this.screenQuadRunProgram, 'uColor'),
      };
      const vao = gl.createVertexArray();
      this._bindVao(vao);
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
      // the per-instance stream: eight floats a quad, grown in place
      this._screenQuadRunVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this._screenQuadRunVbo);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0);
      gl.vertexAttribDivisor(1, 1);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16);
      gl.vertexAttribDivisor(2, 1);
      this._bindVao(null);
      this._screenQuadRunVao = vao;
      this._screenQuadRunData = new Float32Array(0);
      this._screenQuadRunCap = 0;
    }
  }

  /** @this {Renderer} */
    drawScreenOverlayQuad(tex, u1, v1) {
    const gl = this.gl;
    // AUDIT RETRO1 C2 (and its second pass, F8/G4): a retro world is PRESENTED before the first-person overlay, on
    // either lane - the lane's shaders end in elEncode, display bytes, and the Weapon Widget's path (drawScreenQuad)
    // has always drawn the arm after the resolve - so the arm lands on the canvas at its own resolution, as DFU's
    // OnGUI weapon does, and where retro off puts it: the docked strip's rows across the whole width (the
    // pillarbox is the world's alone). It was drawn into the image - pixelated, posterized, squeezed to the rect.
    let strip = null;
    if (this._retroOwed) {
      const v = this._worldViewportFrame;
      if (this._worldViewportPx) this.endWorldPass();
      this._compositeAir();
      strip = v && v.y > 0 ? this._viewportPx({ x: 0, y: v.y, w: 1, h: v.h }) : null;
      if (strip) gl.viewport(strip[0], strip[1], strip[2], strip[3]);
    }
    this._ensureOverlayProgram();
    this._use(this.overlayProgram);
    this._activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
    gl.uniform1i(this._overlay.tex, 0);
    gl.uniform2f(this._overlay.uv1, u1, v1);
    this._open2D(this._overlayVAO);   // PERF-2D
    gl.drawArrays(gl.TRIANGLE_FAN, 0, 4);
    this.stats.texBinds++; this.stats.draws++;
    if (strip) gl.viewport(0, 0, this.canvas.width, this.canvas.height);   // the 2D pass's whole canvas back
  }

  /** build the full-screen overlay program and its VAO -
   *  the block that stood at the head of drawScreenOverlayQuad,
   *  unchanged. */
  _ensureOverlayProgram() {
    const gl = this.gl;
    if (!this.overlayProgram) {
      const vs = `#version 300 es
layout(location=0) in vec2 aPos;
uniform vec2 uUV1;
out vec2 vUV;
void main() { vUV = (aPos * 0.5 + 0.5) * uUV1; gl_Position = vec4(aPos, 0.0, 1.0); }`;
      const fs = `#version 300 es
precision highp float;
in vec2 vUV;
uniform sampler2D uTex;
out vec4 outColor;
void main() { vec4 t = texture(uTex, vUV); if (t.a < 0.5) discard; outColor = vec4(t.rgb, 1.0); }`;
      this.overlayProgram = this._buildProgram(vs, fs);
      this._overlay = {
        tex: gl.getUniformLocation(this.overlayProgram, 'uTex'),
        uv1: gl.getUniformLocation(this.overlayProgram, 'uUV1'),
      };
      const vao = gl.createVertexArray();
      this._bindVao(vao);
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this._bindVao(null);
      this._overlayVAO = vao;
    }
  }
}
