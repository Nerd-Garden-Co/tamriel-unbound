// @ts-check
// Moved verbatim out of src/render/renderer.js's class Renderer: the character sprite's quad in the world, and its program.
// One layer of the Renderer's chain (renderer.js's class extends the top layer), so `this` is the renderer and every call reads as it did.
import { FOG_GLSL } from '../fogGlsl.js';
import { SHADE_DARK } from '../../systems/concealDraw.js';
import { HIT_FLASH_GLSL, ELITE_GLOW_GLSL, GLINT_GLSL } from '../../systems/hitFlash.js';
import { GLOW_DEPTH_FLOOR } from '../weaponGlowGlsl.js';
import { RendererCharacterSprites } from './charactersQuadsSprites.js';
/** @typedef {import('../renderer.js').Renderer} Renderer */

export class RendererSpriteQuad extends RendererCharacterSprites {

  /** Composite the sprite into the world: camera-facing quad at the
   *  character's position, alpha-cut, fogged, depth-tested. */
  /** INVIS-LOOK : `conceal`, optional - ECV1's visual ({ mode, alpha, t, phase }, systems/combatVisuals.js)
   *  for a CONCEALED peer's Morrowind body (net/peer/peerBodies.js drawVeiled): the billboard shader's own look on this
   *  quad (the blend's ripple and opacity, the shade's dark), BLENDED with no depth write, as the billboards' concealed
   *  phase draws a concealed foe. None, and the quad is the opaque cut-out it always was. */
  /** AUDIT OW4 J6: `up`, optional - the quad's vertical when it leans (the travel view's leaned up, characterSprite.js
   *  drawRigSpriteBox); none, world up - every vertex exactly where it stood. */
  /** `fx`, optional - a foe's tells on its body ({ glint: [r, g, b, a] | null, elite: pulse (0 none; negative a
   *  corpse's rim), time: seconds, dissolve: [share, r, g, b] | null }); none, the quad draws as it did. */
  /** @this {Renderer} */
  drawCharacterSpriteQuad(tex, center, halfW, halfH, right, u1 = 1, v1 = 1, hitFlash = 0, conceal = null, up = null, origin = null, fx = null, depth = null) {
    this._close2D();   // the baseline back, before anything that needs it
    const gl = this.gl;
    this._ensureCharQuadProgram();
    const [cx, cy, cz] = center, [rx, , rz] = right;
    const ux = up ? up[0] * halfH : 0, uy = up ? up[1] * halfH : halfH, uz = up ? up[2] * halfH : 0;
    const v = new Float32Array([
      cx - rx*halfW - ux, cy - uy, cz - rz*halfW - uz, 0, 0,
      cx - rx*halfW + ux, cy + uy, cz - rz*halfW + uz, 0, v1,
      cx + rx*halfW + ux, cy + uy, cz + rz*halfW + uz, u1, v1,
      cx + rx*halfW - ux, cy - uy, cz + rz*halfW - uz, u1, 0,
    ]);
    this._use(this.charQuadProgram);
    const c = this._charQuad;
    gl.uniformMatrix4fv(c.proj, false, this._proj);
    gl.uniformMatrix4fv(c.view, false, this._view);
    this._bindTex0(tex);   // PERF-TEX3
    gl.uniform1i(c.tex, 0);
    gl.uniform1f(c.hitFlash, hitFlash > 0 ? hitFlash : 0);   // a struck Morrowind body's red (0 for every other sprite)
    this._uploadFog(this._charQuad);
    gl.uniform4f(c.conceal, conceal ? conceal.mode : 0, conceal ? conceal.alpha : 0, conceal ? conceal.t : 0, conceal ? conceal.phase : 0);   // INVIS-LOOK: plain unless a concealed body says otherwise
    gl.uniform2f(c.span, u1, v1);   // INVIS-LOOK: the RT's sub-rect, so the ripple is the sprite's own
    gl.uniform2f(c.origin, origin ? origin[0] : 0, origin ? origin[1] : 0);   // and where it starts
    const g = fx?.glint, d = fx?.dissolve;   // the tells - none for every body without them
    gl.uniform4f(c.glint, g ? g[0] : 0, g ? g[1] : 0, g ? g[2] : 0, g ? g[3] : 0);
    gl.uniform2f(c.elite, fx?.elite || 0, fx?.time || 0);
    gl.uniform4f(c.dissolve, d ? d[0] : 0, d ? d[1] : 0, d ? d[2] : 0, d ? d[3] : 0);
    // the target's depth on unit 1 whenever the target stands (unit 1's one door and its shadow - the sampler
    // never reads a texture the frame is drawing into), read only when this picture says where its texels stand
    const dtex = this._csRT?.depth ?? null;
    if (dtex) { this._bindEmission(dtex); this._depthOnUnit1 = true; }   // let go before the target is drawn into (_charSpriteRT)
    gl.uniform1i(c.depthTex, 1);
    const dp = dtex && depth ? depth : null;
    gl.uniform4f(c.depthK, dp ? dp.near : 0, dp ? dp.range : 0, dp ? dp.base : 0, dp ? 1 : 0);
    gl.uniform3f(c.depthDir, dp ? dp.dir[0] : 0, dp ? dp.dir[1] : 0, dp ? dp.dir[2] : 0);
    this._bindVao(this._charQuadVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this._charQuadVBO);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, v);
    gl.disable(gl.CULL_FACE);
    if (conceal) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }   // INVIS-LOOK: the billboards' blended phase, its state
    gl.drawArrays(gl.TRIANGLE_FAN, 0, 4);
    if (conceal) { gl.depthMask(true); gl.disable(gl.BLEND); }
    this.stats.texBinds++; this.stats.draws++;
    gl.enable(gl.CULL_FACE);
    this._bindVao(null);
  }

  /** build the character-sprite quad's program and VAO -
   *  the block that stood at the head of drawCharacterSpriteQuad,
   *  unchanged, so the first classic sprite does not compile it. */
  _ensureCharQuadProgram() {
    const gl = this.gl;
    if (!this.charQuadProgram) {
      const vs = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec2 aUV;
uniform mat4 uProj, uView;
out vec2 vUV; out vec3 vWorld;
void main() { vUV = aUV; vWorld = aPos; gl_Position = uProj * uView * vec4(aPos, 1.0); }`;
      const fs = `#version 300 es
precision highp float;
in vec2 vUV; in vec3 vWorld;
uniform sampler2D uTex;
uniform vec3 uFogColor;
uniform int uFogMode;
uniform float uFogDensity;
uniform vec2 uFogRange;
uniform vec3 uCamPos;
uniform vec4 uConceal;   // INVIS-LOOK: ECV1's record - the mode, the opacity, the clock, the phase (0: plain)
uniform vec2 uSpan;      // INVIS-LOOK: the sub-rect of the RT the picture fills
uniform vec2 uOrigin;    // MWNPC2: where that sub-rect starts - a batched body's tile (0,0 for the corner every lone pass draws in)
uniform float uHitFlash;   // HITFLASH1: a Morrowind body struck
// MWNPC5 (the design notes): A FOE'S TELLS ON ITS BODY - the three the billboard shader
// draws on a foe that this quad did not: the wind-up's glint (TELL2), the elite's glow, outline and embers (ELITE FOES),
// and the burn or the portal's gathering (DISSOLVE). The colour terms are the billboards' own (GLINT_GLSL,
// ELITE_GLOW_GLSL); the texel reads - the outline, the embers, the grain - are their twins inside the picture's TILE, so
// a batched body's outline never reads its neighbour's (MWNPC2's tiles stand a texel apart; the box is padded for the
// room the outline and the embers take - characterSprite.js bodyFxPad)
uniform vec4 uGlint;      // TELL2: rgb the blow's colour, a its strength (0 off)
uniform vec2 uElite;      // ELITE FOES: x the glow's pulse (0 off; negative an elite's corpse - the rim alone), y seconds
uniform vec4 uDissolve;   // DISSOLVE: x the share gone (0 whole, 1 gone), yzw the edge's colour
// BODY-DEPTH: the picture's depth (the sprite target's own) and how to read it - x the ortho's near, y its far - near, z
// the quad's own distance along the picture's ray, w 1 when this picture says where its texels stand (0: the quad's depth)
uniform sampler2D uDepthTex;
uniform vec4 uDepthK;
uniform vec3 uDepthDir;   // the picture's ray, unit
uniform mat4 uProj, uView;
out vec4 outColor;
${FOG_GLSL}
${HIT_FLASH_GLSL}
${ELITE_GLOW_GLSL}
${GLINT_GLSL}
ivec2 tileLo() { return ivec2(floor(uOrigin * vec2(textureSize(uTex, 0)) + 0.5)); }
ivec2 tileSize() { return ivec2(floor(uSpan * vec2(textureSize(uTex, 0)) + 0.5)); }
// eliteAlphaAt's twin: the base texel's alpha, 0 outside the TILE (not the target)
float tileAlpha(ivec2 p) {
  ivec2 lo = tileLo(), hi = lo + tileSize();
  if (p.x < lo.x || p.y < lo.y || p.x >= hi.x || p.y >= hi.y) return 0.0;
  return texelFetch(uTex, p, 0).a;
}
// BODY-DEPTH: the window depth of a texel whose picture depth is d - the quad's point moved along the picture's ray to
// where the texel stands, as the world's camera sees it; the quad's own where the picture says nothing (or the point is
// behind the eye)
float bodyDepth(float d) {
  if (uDepthK.w < 0.5) return gl_FragCoord.z;
  if (d >= ${GLOW_DEPTH_FLOOR.toFixed(8)}) return gl_FragCoord.z;   // AUDIT WEAPON-GLOW MW-1: a weapon glow's ring stands at the back of its picture - its texel the quad's own, never a reach behind the body
  vec4 c = uProj * uView * vec4(vWorld + uDepthDir * (uDepthK.x + d * uDepthK.y - uDepthK.z), 1.0);
  return c.w > 1e-4 ? clamp(c.z / c.w * 0.5 + 0.5, 0.0, 1.0) : gl_FragCoord.z;
}
// eliteRim's twin: a texel within 2 of the silhouette (dx*dx + dy*dy <= 4) - BODY-DEPTH: answered as the nearest such
// silhouette texel's picture depth, so the outline stands where the body does; -1.0 where there is none
float bodyRim(ivec2 p) {
  float best = -1.0;
  for (int dy = -2; dy <= 2; dy++) {
    for (int dx = -2; dx <= 2; dx++) {
      if ((dx == 0 && dy == 0) || dx * dx + dy * dy > 4) continue;
      ivec2 q = p + ivec2(dx, dy);
      if (tileAlpha(q) >= 0.5) { float d = texelFetch(uDepthTex, q, 0).r; best = best < 0.0 ? d : min(best, d); }
    }
  }
  return best;
}
// eliteEmber's twin: its column the tile's own (a column of the picture, wherever the tile stands this frame)
float bodyEmber(ivec2 p, float secs) {
  int col = p.x - tileLo().x;
  float c = float(col);
  float d = -1.0;
  for (int i = 1; i <= 18; i++) {
    int y = p.y - i;
    if (y < tileLo().y) break;
    if (tileAlpha(ivec2(p.x, y)) >= 0.5) { d = float(i); break; }
  }
  if (d < 3.0) return 0.0;
  float speed = 5.0 + 7.0 * eliteHash(vec2(c, 1.7));
  float cyc = secs * speed / ELITE_RISE + eliteHash(vec2(c, 9.1));
  float n = floor(cyc);
  if (eliteHash(vec2(c, n + 3.0)) > 0.3) return 0.0;
  float h = 3.0 + floor(fract(cyc) * ELITE_RISE);
  if (d != h) return 0.0;
  return 1.0 - fract(cyc);
}
// FLAT_DISSOLVE_GLSL's grain, in the tile's own texels (two-texel grains) and its height (v 0 the feet: they go first)
float bodyGrain(ivec2 p, float v) {
  vec2 cell = floor(vec2(p - tileLo()) * 0.5);
  float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
  return h * 0.72 + v * 0.28;
}
vec4 bodyFogged(vec3 c) { return vec4(dwWaterFog(mix(uFogColor, c, fogFactorAt(vWorld)), vWorld), 1.0); }
// the target texel under the fragment - asked only by a body with a tell, so a plain body reads exactly what it did
ivec2 bodyTexel(vec2 uv) { return ivec2(floor((uOrigin + uv) * vec2(textureSize(uTex, 0)))); }
void main() {
  // INVIS-LOOK: the billboard shader's ripple (BB_FS), measured in the picture's own span of the RT
  vec2 uv = vUV;
  if (uConceal.x == 1.0) {
    vec2 n = vUV / max(uSpan, vec2(1e-6));
    uv.x += sin(n.y * 28.0 + uConceal.z * 7.0 + uConceal.w) * 0.008 * uSpan.x;
    if (uv.x < 0.0 || uv.x > uSpan.x) discard;
  }
  vec4 t = texture(uTex, uOrigin + uv);
  if (t.a < (uConceal.x > 0.0 ? 0.1 : 0.5)) {
    // MWNPC5: the outline and the embers stand where the body does not - never on a concealed body nor one burning away
    if (uConceal.x == 0.0 && uDissolve.x <= 0.0) {
      float rim = uGlint.a > 0.0 || uElite.x != 0.0 ? bodyRim(bodyTexel(uv)) : -1.0;   // BODY-DEPTH: and where it stands
      if (uGlint.a > 0.0 && rim >= 0.0) { gl_FragDepth = bodyDepth(rim); outColor = bodyFogged(glintRimColor(uGlint)); return; }
      if (uElite.x != 0.0) {
        ivec2 p = bodyTexel(uv);
        if (rim >= 0.0) { gl_FragDepth = bodyDepth(rim); outColor = bodyFogged(eliteRimColor(eliteRimK(uElite.x, uElite.y))); return; }
        float em = uElite.x > 0.0 ? bodyEmber(p, uElite.y) : 0.0;
        if (em > 0.0) { gl_FragDepth = gl_FragCoord.z; outColor = bodyFogged(eliteRimColor(uElite.x) * (0.55 + 0.6 * em)); return; }
      }
    }
    discard;
  }
  gl_FragDepth = uDepthK.w > 0.5 ? bodyDepth(texelFetch(uDepthTex, bodyTexel(uv), 0).r) : gl_FragCoord.z;   // BODY-DEPTH: the texel where it stands (no read for a card)
  float edge = 0.0;
  if (uDissolve.x > 0.0) {   // MWNPC5: burnt away, the feet first - and the edge it burns along (dissolveEdge)
    float g = bodyGrain(bodyTexel(uv), uv.y / max(uSpan.y, 1e-6)) - (uDissolve.x * 1.1 - 0.05);   // dissolveCutAt
    if (g < 0.0) discard;
    edge = (1.0 - smoothstep(0.0, 0.09, g)) * min(1.0, uDissolve.x * 8.0);
  }
  vec3 rgb = t.rgb;
  if (uConceal.x == 2.0) rgb *= ${SHADE_DARK};   // INVIS-LOOK: a shade, ECV1's dark
  rgb = eliteGlowLit(rgb, t.rgb, max(uElite.x, 0.0));   // MWNPC5: the elite's warmth (never a corpse)
  rgb = glintLit(rgb, t.rgb, uGlint);   // MWNPC5: lifted toward the blow's colour as it winds up
  rgb = hitFlashLit(rgb, t.rgb, uHitFlash);   // HITFLASH1: over any concealment, never instead of it (the billboards' law)
  if (edge > 0.0) rgb = mix(rgb, uDissolve.yzw * 1.6, edge);   // MWNPC5: the edge blazes (dissolveLit)
  outColor = vec4(dwWaterFog(mix(uFogColor, rgb, fogFactorAt(vWorld)), vWorld), uConceal.x > 0.0 ? t.a * uConceal.y : 1.0);   // DW-C
}`;
      this.charQuadProgram = this._buildProgram(vs, fs);
      const P = this.charQuadProgram;
      this._charQuad = {
        proj: gl.getUniformLocation(P, 'uProj'),
        view: gl.getUniformLocation(P, 'uView'),
        tex: gl.getUniformLocation(P, 'uTex'),
        fogColor: gl.getUniformLocation(P, 'uFogColor'),
        fogMode: gl.getUniformLocation(P, 'uFogMode'),
        fogDensity: gl.getUniformLocation(P, 'uFogDensity'),
        fogRange: gl.getUniformLocation(P, 'uFogRange'),
        camPos: gl.getUniformLocation(P, 'uCamPos'),
        focus: gl.getUniformLocation(P, 'uFocus'),   // TV1
        dwFog: gl.getUniformLocation(P, 'uDwFog'),   // DW-C
        conceal: gl.getUniformLocation(P, 'uConceal'),   // INVIS-LOOK
        span: gl.getUniformLocation(P, 'uSpan'),   // INVIS-LOOK
        origin: gl.getUniformLocation(P, 'uOrigin'),   // the tile
        hitFlash: gl.getUniformLocation(P, 'uHitFlash'),   // HITFLASH1
        glint: gl.getUniformLocation(P, 'uGlint'),   // a foe's tells on its body
        elite: gl.getUniformLocation(P, 'uElite'),
        dissolve: gl.getUniformLocation(P, 'uDissolve'),
        depthTex: gl.getUniformLocation(P, 'uDepthTex'),   // where the picture's texels stand
        depthK: gl.getUniformLocation(P, 'uDepthK'),
        depthDir: gl.getUniformLocation(P, 'uDepthDir'),
      };
      const vao = gl.createVertexArray();
      this._bindVao(vao);
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, 4 * 5 * 4, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
      this._bindVao(null);
      this._charQuadVAO = vao; this._charQuadVBO = vbo;
    }
  }
}
