// @ts-check
// Moved verbatim out of src/render/renderer.js's class Renderer: the decal batches - the blood marks and the foes' telegraphs - and their program's locations.
// One layer of the Renderer's chain (renderer.js's class extends the top layer), so `this` is the renderer and every call reads as it did.
import { decalIndices } from '../../combat/blood/bloodDecals.js';
import { DECAL_STRIDE } from './lawSetupTables.js';
import { RendererSpriteQuad } from './charactersQuadsSpriteQuad.js';
import { billboardKey } from '../billboardKey.js';
/** @typedef {import('../renderer.js').Renderer} Renderer */

export class RendererDecals extends RendererSpriteQuad {

  // ---- BLOOD1a: THE DECAL PASS ---------------------------------------
  //
  // A thousand marks in ONE draw call. `drawCharacterSpriteQuad` above
  // cannot serve them: it pins its up-axis to world Y (`cy +- halfH`),
  // so its quad is always vertical, and a decal's whole point is to lie
  // on the surface it landed on. These take a full surface basis -
  // right and up both in the plane - which combat/blood/bloodDecals.js works
  // out and writes as four vertices.
  //
  // THE BUFFER IS THE RING. One slot per decal, written in place when
  // that slot is placed or cleared (`writeDecalSlot`), never rebuilt:
  // the ring recycles oldest-first, so a placement touches exactly 40
  // floats (the tenth is the wet) and the draw touches nothing. An empty slot is a zero-area
  // quad rather than a gap, so the index buffer is built once at boot
  // and the draw is always the whole capacity.
  //
  // DEPTH TESTED, DEPTH NOT WRITTEN, and blended. A decal sits 2cm off
  // the surface it marks (bloodDecals.js SURFACE_LIFT) so it wins the
  // depth test against that surface; writing depth would make two
  // overlapping marks fight each other instead of layering, which is
  // what blood does.

  /** @param {number} capacity quads */
  createDecalBatch(capacity) {
    const gl = this.gl;
    const cap = Math.max(1, Math.floor(capacity));
    const vao = gl.createVertexArray();
    this._bindVao(vao);
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, cap * 4 * DECAL_STRIDE, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, DECAL_STRIDE, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, DECAL_STRIDE, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, DECAL_STRIDE, 20);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, DECAL_STRIDE, 36);   // BLOOD2f: the wet float
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, decalIndices(cap), gl.STATIC_DRAW);
    this._bindVao(null);
    return { vao, vb, ib, capacity: cap };
  }

  /** One slot's forty floats, in place - or a RUN of slots from the mirror (BLOOD AUDIT 4). `floats` is what
   *  `writeDecalQuad`/`clearDecalQuad` filled. */
  writeDecalSlot(batch, slot, floats) {
    if (!batch || slot < 0 || slot >= batch.capacity) return false;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, batch.vb);
    gl.bufferSubData(gl.ARRAY_BUFFER, slot * 4 * DECAL_STRIDE, floats);
    return true;
  }

  /** `ranges` (BLOOD1 AUDIT 3) is the pool's own list of half-open slot
   *  ranges in AGE order (bloodDecals.js `ranges()`): an unwrapped ring
   *  is one prefix and draws only the slots ever touched, a wrapped one
   *  is two so the oldest marks composite first. Without it the whole
   *  capacity is drawn, in slot order. */
  /** a hung PICTURE on the decal pass - the decorator's mounted weapons and armour. The
   *  pass's own program with its picture switch on, so a mount's texel is its colour and not a blood film's depth. */
  /** @this {Renderer} */
  drawDecalPicture(batch, tex) {
    this._decalPicture = true;
    try { this.drawDecals(batch, tex); } finally { this._decalPicture = false; }
  }

  /** the foes' telegraphed blows on the ground (render/foeTelegraph.js), under this frame's camera - each
   *  { blow, phase } of ai/foeBlows.js drawableBlows. lifted over the snow this frame drew (drawSnow's
   *  `_snowRise`), which stands on the bare ground they were fitted to and writes depth - drawn first, it hid them. */
  /** @this {Renderer} */
  drawFoeTelegraphs(list) {
    if (!list?.length || !this._proj || !this._view) return 0;
    // AUDIT TACT (BOOT2's reach): the pass is loaded on its first use, never on the boot graph - a wind-up runs 0.7 s
    // and more, so the frame or two its module takes to arrive is never a blow unseen
    if (!this._foeTelegraph) { this._loadFoeTelegraph(); return 0; }
    this._close2D();
    const n = this._foeTelegraph.draw(list, this._proj, this._view, { mode: this._fogMode, density: this._fogDensity, range: this._fogRange, camPos: this._camPos, focus: this._focus }, { snowRise: this._snowRise });   // AUDIT TACT D9: the frame's fog (and the travel view's focus); over the frame's snow
    this.markForeignPass();   // the pass bound its own program and VAO
    return n;
  }

  /** @this {Renderer} */
  drawBloodOverlays(batches, camRight, camUp) {
    if (!batches?.length || !this._proj || !this._view) return false;
    const pass = this._bloodOverlay;
    if (!pass) {
      this._bloodOverlayLoad ??= import('../bloodOverlay.js').then((m) => { this._bloodOverlay ??= m.createBloodOverlayPass(this.gl); }).catch((e) => console.warn('[blood-n-dirt] the overlay pass failed to load:', e?.message ?? e));
      return false;
    }
    const mask = this.textures.get(pass.maskKey);
    if (!mask) { pass.loadMask(this); return false; }
    this._close2D();
    const gl = this.gl;
    this._use(pass.program);
    pass.frame(this, camRight, camUp);
    this._activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, mask);
    this._tex1Bound = null;
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.DST_COLOR, gl.SRC_COLOR, gl.ZERO, gl.ONE);
    gl.depthMask(false);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(-1, -1);
    for (const b of batches) {
      const o = b.bloodNDirt;
      if (!o || b.dissolve) continue;
      const key = billboardKey(b);
      const tex = this.textures.get(key) ?? this._textureMissed(key);
      if (!tex) continue;
      this._bindTex0(tex);
      pass.batch(gl, b, o);
      this._bindVao(b.vao);
      gl.drawElements(gl.TRIANGLES, b.indexCount, gl.UNSIGNED_INT, b._ibOff | 0);
      this.stats.draws++;
      pass.drawnTotal++;
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(0, 0);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    return true;
  }

  /** @this {Renderer} */
  drawDecals(batch, tex, ranges = null) {
    if (!batch || !tex) return;
    this._close2D();   // the baseline back, before anything that needs it
    const gl = this.gl;
    this._use(this.decalProgram);
    this._uploadCloudShadow('decal');   // NGC-BUG W6 / BLOOD1 AUDIT 3: the mark takes the cloud's shadow as the flat beside it does, on both programs
    const d = this._decal;
    this._bindTex0(tex);   // PERF-TEX3
    gl.uniform1f(d.picture, this._decalPicture ? 1 : 0);   // WEAPON-MOUNT: a mount is a picture (drawDecalPicture); every mark is a film - the CALL's, beside the atlas (LA-COST1's block below is the frame's)
    // LA-COST1 (Nerd-Garden-Co: "performance improvements"): THE FRAME BLOCK, ONCE A STAMP (PERF3's law). Every call
    // re-sent the camera, the fog, the scene's light, forty-eight lights and their colours and the lane's block - and
    // an interior makes one call a hung weapon (DECOR2c's mounts) beside the blood pool's. The atlas above is the
    // call's own; everything below is the frame's.
    if (this._dFrameStamp !== this._frameStamp) {
      this._dFrameStamp = this._frameStamp;
      gl.uniformMatrix4fv(d.proj, false, this._proj);
      gl.uniformMatrix4fv(d.view, false, this._view);
      gl.uniform1i(d.tex, 0);
      this._uploadFog(this._decal);
      // The mark takes the flats' light term for term, so it is not darker than the floor it lies on; clockless
      // scenes stay full bright.
      if (this._clockLit) {
        // AUDIT PERF-SUN/FOG F4's lesson, honoured here rather than
        // rediscovered: THREE COLOURS, THREE SCRATCHES. Two decodes into
        // one scratch is the bug that pass carried for the whole world's
        // flats until an audit found it.
        const am = this._c3(this._ambient, this._decA);
        const mc = this._c3(this._moonColor, this._decB);
        const sc = this._c3(this._sunColor, this._decC);
        // BLOOD THE BARE AMBIENT - the moon is its own term by N.L
        // now, as the mesh has it (W4 folded the moon's Lambert half in
        // here, and a wall mark facing away from Masser glowed at night).
        gl.uniform3f(d.tint, am[0], am[1], am[2]);
        gl.uniform3f(d.moon, mc[0] * this._moonScale, mc[1] * this._moonScale, mc[2] * this._moonScale);
        // Blood takes the whole sun, not the flat's half: the shader takes N.L off the quad's own normal now, as the
        // mesh under the mark does (MESH_FS's uSunColor * (uSunScale * diff)).
        gl.uniform3f(d.sun, sc[0] * this._sunScale, sc[1] * this._sunScale, sc[2] * this._sunScale);
      } else {
        gl.uniform3f(d.tint, 1, 1, 1);
        gl.uniform3f(d.sun, 0, 0, 0);
        gl.uniform3f(d.moon, 0, 0, 0);
      }
      if (d.lightDir) gl.uniform3fv(d.lightDir, this._lightDir);   // BLOOD AUDIT 4
      if (d.moonDir) gl.uniform3fv(d.moonDir, this._moonDir);      // BLOOD AUDIT 5
      // BLOOD the trilight ambient, as drawMesh uploads it
      const tri = this._ambientTri;
      gl.uniform1f(d.trilight, tri ? 1 : 0);
      if (tri) { gl.uniform3fv(d.ambientSky, this._c3(tri.sky)); gl.uniform3fv(d.ambientGround, this._c3(tri.ground)); }
      // W4 pinned this as "a fifth classic program with no lane
      // twin", cutting to the classic sixteen under the lane's forty-eight.
      // W6 gave it the twin (enhancedLighting.js EL_DECAL_FS), so
      // the cap is the INSTALLED DECAL PROGRAM'S - sixteen on the classic
      // one, forty-eight on the lane's - and a mark under the seventeenth
      // lantern in a forty-eight-light hall is lit by all of them, as the
      // chunk above it is. BLOOD1 AUDIT 3: the program's cap and not the
      // lane's, because a lane that brings no twin runs the classic
      // program under forty-eight lanterns (the set's `decalLights`).
      const dCount = Math.min(this._pointLights.length >> 2, this._decalLights);
      gl.uniform1i(d.pointCount, dCount);
      if (dCount > 0) {
        gl.uniform4fv(d.pointLights, this._pointLights.subarray ? this._pointLights.subarray(0, dCount * 4) : this._pointLights.slice(0, dCount * 4));   // BLOOD1 AUDIT 3: drawTerrain's own guard - a host handing a plain array
        gl.uniform3fv(d.pointColors, this._pointColorData(dCount));   // already cut to the slot count (AUDIT-EL F3)
      }
      gl.uniform4fv(d.indirect, this._indirect);
      gl.uniform3fv(d.indirectColor, this._c3(this._indirectColor));
      this._uploadEl('decal');   // W6: the exposure, the in-scatter, the shadow maps and the eye - what makes the lane's mark the lane's (a no-op on the classic set)
    }
    this._bindVao(batch.vao);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);   // a mark on a ceiling is seen from behind its own normal
    if (ranges && ranges.length) {
      for (const [a, b] of ranges) {
        const lo = Math.max(0, a | 0), hi = Math.min(batch.capacity, b | 0);
        if (hi > lo) { gl.drawElements(gl.TRIANGLES, (hi - lo) * 6, gl.UNSIGNED_INT, lo * 6 * 4); this.stats.draws++; }   // four bytes an index
      }
    } else {
      gl.drawElements(gl.TRIANGLES, batch.capacity * 6, gl.UNSIGNED_INT, 0);
      this.stats.draws++;
    }
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    this._bindVao(null);
    // BLOOD AUDIT 4: no texBinds++ here - _bindTex0 above counts the bind
    // it makes, and this line counted it a second time on every draw.
  }

  destroyDecalBatch(batch) {
    if (!batch) return;
    const gl = this.gl;
    gl.deleteBuffer(batch.vb);
    gl.deleteBuffer(batch.ib);
    gl.deleteVertexArray(batch.vao);
  }

  _decalLocs(P) {
    const gl = this._locations();   // LA-COST7: the installed set's memo
    return {
      proj: gl.getUniformLocation(P, 'uProj'),
      view: gl.getUniformLocation(P, 'uView'),
      tex: gl.getUniformLocation(P, 'uTex'),
      tint: gl.getUniformLocation(P, 'uTint'),
      sun: gl.getUniformLocation(P, 'uDecalSun'),                 // W4
      lightDir: gl.getUniformLocation(P, 'uLightDir'),           // BLOOD the mark takes the sun by N.L, as the surface under it does
      moon: gl.getUniformLocation(P, 'uDecalMoon'),              // BLOOD and the moon by N.L
      moonDir: gl.getUniformLocation(P, 'uMoonDir'),
      trilight: gl.getUniformLocation(P, 'uTrilight'),           // BLOOD and the trilight ambient
      ambientSky: gl.getUniformLocation(P, 'uAmbientSky'),
      ambientGround: gl.getUniformLocation(P, 'uAmbientGround'),
      pointCount: gl.getUniformLocation(P, 'uPointCount'),
      pointLights: gl.getUniformLocation(P, 'uPointLights'),
      pointColors: gl.getUniformLocation(P, 'uPointColors'),
      indirect: gl.getUniformLocation(P, 'uIndirect'),
      indirectColor: gl.getUniformLocation(P, 'uIndirectColor'),
      picture: gl.getUniformLocation(P, 'uPicture'),              // a hung picture, not a blood film
      ...this._fogLocs(P),   // W6: the lane's decal wants the whole fog set too, and _fogLocs is the one table that knows it
    };
  }
}
