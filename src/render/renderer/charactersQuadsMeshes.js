// @ts-check
// Moved verbatim out of src/render/renderer.js's class Renderer: the character meshes, skins and textures, and the particle effects.
// One layer of the Renderer's chain (renderer.js's class extends the top layer), so `this` is the renderer and every call reads as it did.
import { boundsOf } from '../bounds.js';
import { PARTICLE_VS, PARTICLE_FS, nifBlendMode, WORLD_IDENTITY } from './lawSetupSprites.js';
import { SKIN_PALETTE_UNIT } from '../skinPalette.js';
import { RendererPasses } from './constructorWorldPasses.js';

export class RendererCharacterMeshes extends RendererPasses {

  /** AUDIT RETRO1 E7: the retro present's program, built by the warm when retro mode is on at load rather than inside
   *  the first retro frame. The build binds a program and a VAO of its own, so the shadows are dropped after it. */
  _warmRetro() {
    if (!this._retroSource?.() && this._scaleOn() === null) return;
    this._retroPass()._program();
    this._lastProgram = null; this._lastVao = null;
  }

  /**
   * `opts.uv` adds a UV pair per vertex and attribute 3 on the same path: a second path is how the two ports of one
   * rule drifted apart.
   */
  createCharacterMesh(packed, opts = {}) {
    const gl = this.gl;
    const uv = !!opts.uv;
    // the emission rides with the UV - a Morrowind mesh has both or
    // neither, and the voxel rigs have neither. `floats` is what the pack
    // wrote, so it is derived here rather than guessed at.
    const emissive = uv && opts.emissive !== false;
    const floats = uv ? (emissive ? 14 : 11) : 9;
    const vao = gl.createVertexArray();
    this._bindVao(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, packed, gl.STATIC_DRAW);
    const stride = floats * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);
    if (uv) {
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 2, gl.FLOAT, false, stride, 36);
    }
    if (emissive) {
      gl.enableVertexAttribArray(4);
      gl.vertexAttribPointer(4, 3, gl.FLOAT, false, stride, 44);
    }
    this._bindVao(null);
    // EL7: the rig's sphere, for the shadow replays' cull. MW-CROWD (FIELD BUGS #8): `bounds: false` for a mesh
    // drawn only through the sprite target, which never casts (drawCharacter records none under _spriteDepth) - its
    // sphere was walked over every corner at every pose (updateCharacterMesh below), twice, for nothing
    return { vao, count: packed.length / floats, buffers: [vbo], vbo, floats, bounds: opts.bounds === false ? null : boundsOf(packed, null, 0, -1, floats) };
  }

  /**
   * MWNPC1: A GPU-SKINNED CHARACTER MESH - formats/morrowind/mwGpuSkin.js packSkinStream's static stream, uploaded ONCE, and
   * its palette texture (RGBA32F, `width` x `height`, three texels an entry). A pose re-uploads the palette alone
   * (updateSkinPalette); drawCharacter blends the stream in CHAR_SKIN_VS. `pairs` is the influence pairs a corner
   * carries (1 or 2). No sphere: the body is drawn only through the sprite target, which never casts (MW-CROWD) - an NPC's
   * body casts through recordShadowBody, under the sphere of its posed box (MWNPC16).
   */
  createSkinnedCharacterMesh(stream, { floats, pairs, width, height }) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    this._bindVao(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, stream, gl.STATIC_DRAW);
    const stride = floats * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);    // position
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);   // diffuse
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);   // the authored normal (MW-SMOOTH x MWNPC1)
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, stride, 36);   // UV
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 3, gl.FLOAT, false, stride, 44);   // emission
    gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, stride, 56);   // the first pair's entries
    gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, stride, 72);   // and weights
    if (pairs > 1) {
      gl.enableVertexAttribArray(7); gl.vertexAttribPointer(7, 4, gl.FLOAT, false, stride, 88);
      gl.enableVertexAttribArray(8); gl.vertexAttribPointer(8, 4, gl.FLOAT, false, stride, 104);
    }
    gl.enableVertexAttribArray(9); gl.vertexAttribPointer(9, 1, gl.FLOAT, false, stride, (floats - 1) * 4);   // the post
    this._bindVao(null);
    return { vao, count: stream.length / floats, buffers: [vbo], vbo, floats, bounds: null,
      skin: this.createSkinPalette({ pairs, width, height }) };
  }

  /** MWNPC1: a skin's palette texture (RGBA32F, `width` x `height`), uploaded by updateSkinPalette. COATS3D: its own
   *  door, so meshes that share one stream - every 3D horse is the one horse - each pose on a palette of their own:
   *  a picture queued in a sprite batch (MWNPC2) is drawn at the flush, so two horses on one palette would both stand
   *  in the last one's pose. Let go by releaseCharacterSkin. */
  createSkinPalette({ pairs, width, height }) {
    const gl = this.gl;
    const tex = gl.createTexture();
    this._activeTexture(gl.TEXTURE0 + SKIN_PALETTE_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, height, 0, gl.RGBA, gl.FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this._skinUnitHolds = tex;
    this._activeTexture(gl.TEXTURE0);
    return { tex, pairs, width, height };
  }

  /** MW-BOW1 x MWNPC1: a part that moved on its own clock - its corners alone put back into the static stream at
   *  `offset` floats (formats/morrowind/mwGpuSkin.js restreamMovedRows). Nothing else of the body is re-sent. */
  updateSkinStream(mesh, offset, data) {
    const gl = this.gl;
    if (!mesh || !mesh.skin || !mesh.vbo) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, offset * 4, data);
    mesh._poseGen = (mesh._poseGen ?? 0) + 1;   // AUDIT MWNPC16-18 A2: a new shape - the shadow pass's body look (shadowPass.js recordCharacter)
  }

  /** MWNPC1: a pose - the palette re-uploaded, and nothing else (`data` is the layout's palette, width x height
   *  texels of four floats). */
  updateSkinPalette(mesh, data) {
    const gl = this.gl;
    const skin = mesh && mesh.skin;
    if (!skin) return;
    this._activeTexture(gl.TEXTURE0 + SKIN_PALETTE_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, skin.tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, skin.width, skin.height, gl.RGBA, gl.FLOAT, data);
    this._skinUnitHolds = skin.tex;
    this._activeTexture(gl.TEXTURE0);
    mesh._poseGen = (mesh._poseGen ?? 0) + 1;   // AUDIT MWNPC16-18 A2: a new pose - the shadow pass's body look (shadowPass.js recordCharacter)
  }

  /** MWNPC1: the palette's owner lets it go - with the identity put back on the unit first, so no draw after it
   *  reads a deleted texture. (The VAO, buffers and range textures go through the mesh's own release.) */
  releaseCharacterSkin(mesh) {
    const skin = mesh && mesh.skin;
    if (!skin || !skin.tex) return;
    const gl = this.gl;
    if (this._skinUnitHolds === skin.tex) {
      this._activeTexture(gl.TEXTURE0 + SKIN_PALETTE_UNIT);
      gl.bindTexture(gl.TEXTURE_2D, this._skinIdentityTex());
      this._skinUnitHolds = this._skinIdentity;
      this._activeTexture(gl.TEXTURE0);
    }
    gl.deleteTexture(skin.tex);
    skin.tex = null;
  }

  /** MWNPC1: the one-entry identity palette every unskinned character draw leaves on the unit. Lazy, kept. */
  _skinIdentityTex() {
    if (this._skinIdentity) return this._skinIdentity;
    const gl = this.gl;
    const tex = gl.createTexture();
    this._activeTexture(gl.TEXTURE0 + SKIN_PALETTE_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 3, 1, 0, gl.RGBA, gl.FLOAT, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this._skinIdentity = tex;
    this._skinUnitHolds = tex;
    return tex;
  }

  createCharacterTexture(mips, { wrapS = 0x812f, wrapT = 0x812f } = {}) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
    for (let i = 0; i < mips.length; i++) {
      const m = mips[i];
      gl.texImage2D(gl.TEXTURE_2D, i, gl.RGBA, m.width, m.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, m.rgba);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, mips.length - 1);
    // NEAREST magnification: Morrowind's textures are small and the port
    // draws the world with the same nearest-neighbour look everywhere
    // else - a smoothed arm against a pixelated world reads as a bug.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER,
      mips.length > 1 ? gl.NEAREST_MIPMAP_LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
    return tex;
  }

  /** Re-upload a character mesh's vertex stream in place (per-frame
   *  animation). `packed` must match the original layout/length. */
  createParticleEffect(capacity, state = {}) {
    const gl = this.gl;
    const floats = 12;
    const vao = gl.createVertexArray();
    this._bindVao(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, Math.max(1, capacity) * 6 * floats * 4, gl.DYNAMIC_DRAW);
    const stride = floats * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 20);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride, 28);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, stride, 44);
    this._bindVao(null);
    return {
      vao, vbo, capacity: Math.max(1, capacity), count: 0, floats, hidden: false,
      tex: null,
      blend: !!state.blend, srcBlend: state.srcBlend ?? 6, dstBlend: state.dstBlend ?? 7,
      alphaCut: state.alphaCut ?? 0, depthTest: state.depthTest !== false, depthWrite: state.depthWrite !== false,
    };
  }

  /** The frame's quads into the effect. `count` is in VERTICES. */
  updateParticleEffect(effect, packed, count) {
    const gl = this.gl;
    const cap = effect.capacity * 6;
    effect.count = Math.min(count, cap);
    if (!effect.count) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, effect.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, packed.subarray ? packed.subarray(0, effect.count * effect.floats) : packed);
  }

  /** free a texture createCharacterTexture made - render/vfxGpu.js owns its effects' textures and frees
   *  them here, forgetting the one the unit-0 shadow may still be speaking for. */
  releaseCharacterTexture(tex) {
    if (!tex) return;
    if (this._tex0Bound === tex) this._tex0Bound = null;
    this.gl.deleteTexture(tex);
  }

  /** MORROWIND'S SPELL EFFECTS IN THE WORLD PASS (scenes/mwMagicFx.js) - particle effects whose streams
   *  are already in world space (formats/morrowind/mwVfx.js), drawn with the identity model through the character path's own
   *  particle draw: the NIF's blend function and depth flags, depth-tested against the world. Both faces, as the
   *  impact pass draws them (render/spellImpactFx.js): an effect's shells are seen from inside and out, and the
   *  Morrowind-to-world mirror turns every triangle over. The baseline's CULL_FACE comes back after. */
  drawWorldParticleEffects(list) {
    if (!list || !list.length) return;
    const gl = this.gl;
    gl.disable(gl.CULL_FACE);
    this._drawParticleEffects({ effects: list }, WORLD_IDENTITY);
    gl.enable(gl.CULL_FACE);
  }

  releaseParticleEffect(effect) {
    const gl = this.gl;
    if (!effect) return;
    if (effect.vao) gl.deleteVertexArray(effect.vao);
    if (effect.vbo) gl.deleteBuffer(effect.vbo);
    if (effect.tex) gl.deleteTexture(effect.tex);
    effect.vao = null; effect.vbo = null; effect.tex = null; effect.count = 0;
  }

  /**
   * Effects use the NIF's own blend and depth flags, depth-tested against the body and never writing over it; state
   * returns to the character pass's baseline.
   */
  _drawParticleEffects(mesh, modelMatrix) {
    this._close2D();   // the baseline back, before anything that needs it
    const gl = this.gl;
    const list = mesh.effects;
    if (!list || !list.length) return;
    this._ensureParticleProgram();
    let any = false;
    for (const e of list) {
      if (!e || e.hidden || !e.count) continue;
      if (!any) {
        any = true;
        this._use(this.particleProgram);
        const u = this._particle;
        gl.uniformMatrix4fv(u.proj, false, this._proj);
        gl.uniformMatrix4fv(u.view, false, this._view);
        gl.uniformMatrix4fv(u.model, false, modelMatrix);
        this._activeTexture(gl.TEXTURE0);
        gl.uniform1i(u.tex, 0);
        gl.depthMask(false);
      }
      const u = this._particle;
      gl.uniform1f(u.useTex, e.tex ? 1 : 0);
      gl.uniform1f(u.alphaCut, e.alphaCut || 0);
      gl.bindTexture(gl.TEXTURE_2D, e.tex || this._blackTex);
      this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
      if (e.blend) { gl.enable(gl.BLEND); gl.blendFunc(gl[nifBlendMode(e.srcBlend)], gl[nifBlendMode(e.dstBlend)]); }
      else gl.disable(gl.BLEND);
      if (e.depthTest) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST);
      if (e.depthWrite) gl.depthMask(true); else gl.depthMask(false);
      this._bindVao(e.vao);
      gl.drawArrays(gl.TRIANGLES, 0, e.count);
      this.stats.draws++;
    }
    if (any) {
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindTexture(gl.TEXTURE_2D, null);
      this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
      this._bindVao(null);
      this._use(this.charProgram);   // the pass's own program back, for the caller's next draw
    }
  }

  /** Its own step so warmSteps() can compile it at idle instead of on the frame the first spell effect drew. */
  _ensureParticleProgram() {
    const gl = this.gl;
    if (!this.particleProgram) {
      this.particleProgram = this._buildProgram(PARTICLE_VS, PARTICLE_FS);
      const pp = this.particleProgram;
      this._particle = {
        proj: gl.getUniformLocation(pp, 'uProj'), view: gl.getUniformLocation(pp, 'uView'), model: gl.getUniformLocation(pp, 'uModel'),
        tex: gl.getUniformLocation(pp, 'uTex'), useTex: gl.getUniformLocation(pp, 'uUseTex'), alphaCut: gl.getUniformLocation(pp, 'uAlphaCut'),
      };
    }
  }

  updateCharacterMesh(mesh, packed) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, packed);
    mesh._poseGen = (mesh._poseGen ?? 0) + 1;   // AUDIT MWNPC16-18 A2: a new pose - the shadow pass's body look (shadowPass.js recordCharacter)
    if (mesh.bounds) boundsOf(packed, null, 0, -1, mesh.floats).forEach((v, i) => { mesh.bounds[i] = v; });   // EL7: an animated rig's sphere follows it
  }
}
