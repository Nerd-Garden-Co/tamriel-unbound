// @ts-check
// Moved verbatim out of src/render/renderer.js's class Renderer: the character draw and the weapon glow over its mesh, with the glow's clock.
// One layer of the Renderer's chain (renderer.js's class extends the top layer), so `this` is the renderer and every call reads as it did.
import { CHAR_SKIN_VS, skinNormalMatrix } from './lawSetupSprites.js';
import { SKIN_PALETTE_UNIT } from '../skinPalette.js';
import { GLOW_MESH_FS, GLOW_CLOCK_PERIOD, GLOW_CHARGE_PULL, GLOW_DRAWS_MAX, glowUnit, glowMeshVs, glowRingDraws } from '../weaponGlowGlsl.js';
import { RendererCharacterMeshes } from './charactersQuadsMeshes.js';
/** @typedef {import('../renderer.js').Renderer} Renderer */

/** the glow's seconds, wrapped where every rate in it is whole (render/weaponGlowGlsl.js). A wall clock,
 *  as the elite foes' glow is: a look, and the same look in every pass that draws one. */
export const glowSeconds = (now = globalThis.performance?.now?.() ?? Date.now()) => (now / 1000) % GLOW_CLOCK_PERIOD;
/** the Morrowind outline's draws per look, built once. */
const _glowDraws = new Map();
const glowDrawsFor = (look) => { let d = _glowDraws.get(look); if (!d) { d = glowRingDraws(look); _glowDraws.set(look, d); } return d; };

export class RendererCharacterDraw extends RendererCharacterMeshes {

  /** Rig faces have inconsistent winding, so back-face culling is off for the draw and restored after. */
  /** @this {Renderer} */
  drawCharacter(mesh, modelMatrix) {
    this._close2D();   // the baseline back, before anything that needs it
    const gl = this.gl;
    const c = this._char;
    if (this._casting && this._spriteDepth === 0 && this._studioDepth === 0) this._shadows.recordCharacter(mesh, modelMatrix);   // EL7: the rigs cast - never from the sprite target or the studio bake
    this._use(this.charProgram);
    this._uploadCloudShadow('char');   // VC4
    gl.uniformMatrix4fv(c.model, false, modelMatrix);
    // The frame block is sent once per frame stamp, not once per rig (about sixty calls a body). The sprite pass
    // draws under its own camera and light, so it forgets the block on the way in and out.
    if (this._cFrameStamp !== this._frameStamp) {
      this._cFrameStamp = this._frameStamp;
      gl.uniformMatrix4fv(c.proj, false, this._proj);
      gl.uniformMatrix4fv(c.view, false, this._view);
      gl.uniform3fv(c.lightDir, this._lightDir);
      gl.uniform3fv(c.ambient, this._c3(this._ambient));
      gl.uniform1f(c.sunScale, this._sunScale);
      gl.uniform3fv(c.sunColor, this._c3(this._sunColor));
      gl.uniform3fv(c.moonDir, this._moonDir);
      gl.uniform1f(c.moonScale, this._moonScale);
      gl.uniform3fv(c.moonColor, this._c3(this._moonColor));
      const count = this._pointLights.length / 4;
      gl.uniform1i(c.pointCount, count);
      if (count > 0) gl.uniform4fv(c.pointLights, this._pointLights);
      if (count > 0) gl.uniform3fv(c.pointColors, this._pointColorData(count));
      gl.uniform4fv(c.indirect, this._indirect);
      gl.uniform3fv(c.indirectColor, this._c3(this._indirectColor));
      this._uploadFog(this._charFog);
      this._uploadEl('char');   // EL1
    }
    gl.disable(gl.CULL_FACE);
    this._bindVao(mesh.vao);
    // MWNPC1: THE SKIN, per skinned draw - and nothing for any other (LA-COST1). The palette sampler always reads a
    // complete RGBA32F texture on its own unit - this body's palette for its draw, the identity every other draw finds
    // there (put back after each skinned one) - because a sampler is used whether or not its branch runs (the MW-D11
    // lesson below). `uSkin` is the program's, 0 until a skinned draw sets it and back to 0 after. A skinned body's
    // normal matrix is sign(det M) M M^T (skinFaceFs: the packed path's mat3(uModel) x n, from the world's face normal).
    const skin = mesh.skin || null;
    if (skin) {
      gl.uniform1f(c.skin, skin.pairs);
      this._activeTexture(gl.TEXTURE0 + SKIN_PALETTE_UNIT);
      gl.bindTexture(gl.TEXTURE_2D, skin.tex);
      this._skinUnitHolds = skin.tex;
      this.stats.texBinds++;
      gl.uniformMatrix3fv(c.skinNrm, false, skinNormalMatrix(modelMatrix, this._skinNrm));
    } else if (this._skinUnitHolds !== this._skinIdentity) {
      this._activeTexture(gl.TEXTURE0 + SKIN_PALETTE_UNIT);   // never on a frame of ours: a skinned draw puts it back
      gl.bindTexture(gl.TEXTURE_2D, this._skinIdentityTex());
      this._skinUnitHolds = this._skinIdentity;
    }
    // a textured mesh carries RANGES - one per piece, each with
    // its own texture - because a Morrowind arm is several meshes with
    // several textures and this path issues drawArrays. Without ranges
    // it is the one untextured draw the voxel rigs have always made.
    // A SAMPLER IS "USED" WHETHER OR NOT THE BRANCH RUNS, so unit 0 must
    // always hold a complete texture: with nothing bound, the driver drops
    // the whole draw. Measured the moment this landed - the arm's
    // offscreen target went from 203 lit texels to 0 with no error, no
    // warning and a program that links clean.
    this._activeTexture(gl.TEXTURE0);
    gl.uniform1i(c.tex, 0);
    const glow = !!(mesh.weaponGlow || mesh.offWeaponGlow) && this._spriteDepth > 0 && this._studioDepth === 0 && this._glowVpH > 0 && !!mesh.ranges;
    if (glow) this._drawWeaponGlows(mesh, modelMatrix, skin, false);
    if (mesh.ranges && mesh.ranges.length) {
      for (const r of mesh.ranges) {
        // a HIDDEN range still owns its vertices and its texture
        // - Morrowind's showWeapons hides the node, it does not delete it
        // (rule 57), and a sheathed weapon has to come back without a
        // repack.
        if (r.hidden) continue;
        if (skin) gl.uniform1f(c.skinFlip, r.piece && r.piece.mirrored ? -1 : 1);   // MWNPC1: packFpArm's flip, per piece
        gl.uniform1f(c.useTex, r.tex ? 1 : 0);
        gl.uniform1f(c.alphaCut, r.alphaCut || 0);
        gl.bindTexture(gl.TEXTURE_2D, r.tex || this._blackTex);
        this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
        gl.drawArrays(gl.TRIANGLES, r.first, r.count);
        this.stats.texBinds++; this.stats.draws++;
      }
    } else {
      gl.uniform1f(c.useTex, 0);
      gl.uniform1f(c.alphaCut, 0);
      gl.bindTexture(gl.TEXTURE_2D, this._blackTex);
      this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
      this.stats.texBinds++; this.stats.draws++;
    }
    if (glow) this._drawWeaponGlows(mesh, modelMatrix, skin, true);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
    gl.uniform1f(c.useTex, 0);
    gl.uniform1f(c.alphaCut, 0);
    if (skin) {
      // MWNPC1: the identity back on the unit - this body's palette may be deleted before the next character draws
      gl.uniform1f(c.skin, 0);
      this._activeTexture(gl.TEXTURE0 + SKIN_PALETTE_UNIT);
      gl.bindTexture(gl.TEXTURE_2D, this._skinIdentityTex());
      this._skinUnitHolds = this._skinIdentity;
    }
    this._activeTexture(gl.TEXTURE0);
    this._bindVao(null);
    // the rig's particle effects, over the body, in the same pass -
    // never recorded for the shadows (a flame casts none in the reference
    // either: osgParticle draws in the transparent bin)
    if (mesh.effects && mesh.effects.length) this._drawParticleEffects(mesh, modelMatrix);
    gl.enable(gl.CULL_FACE);
  }

  /**
   * The weapon glow runs inside the sprite pass: the outline is drawn first (shifted copies, behind the body) and the
   * charge after, additive at the body's depth. Both restore every state they touch.
   */
  /** @this {Renderer} */
  _drawWeaponGlow(mesh, modelMatrix, skin, charge, slot = 'weapon', g = mesh.weaponGlow) {
    this._close2D();   // drawCharacter's own baseline - closed already, said where the draw is
    if (!g) return;
    let any = false;
    for (const r of mesh.ranges) if (r.slot === slot && !r.hidden) { any = true; break; }
    if (!any || !g.ramp || !(g.code > 0)) return;
    const gl = this.gl;
    this._ensureWeaponGlowMeshProgram();
    this._use(this.weaponGlowMeshProgram);
    const u = this._wgm;
    gl.uniformMatrix4fv(u.proj, false, this._proj);
    gl.uniformMatrix4fv(u.view, false, this._view);
    gl.uniformMatrix4fv(u.model, false, modelMatrix);
    gl.uniform1f(u.skin, skin ? skin.pairs : 0);
    gl.uniform1i(u.look, g.code);
    gl.uniform1f(u.level, g.level);
    gl.uniform1f(u.time, glowSeconds());
    gl.uniform3fv(u.ramp, g.ramp);
    // the glow's unit: the arm's lens's (fpArm.js `glowUnit`, so a Weapon Widget scale grows it with the arm), else
    // this picture's own rows (AUDIT WEAPON-GLOW MW-3/MW-8); its place counted from the picture's corner (MW-4)
    const unit = mesh.glowUnit > 0 ? mesh.glowUnit : glowUnit(this._glowVpH);
    gl.uniform1f(u.unit, unit);
    gl.uniform2f(u.origin, this._glowOx || 0, this._glowOy || 0);
    this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
    let n = 1;
    if (!charge) {
      // AUDIT WEAPON-GLOW MW-5: every ring and ember an instance - its row the shift in NDC, its depth, its band
      const draws = glowDrawsFor(g.look);
      const sx = (2 * unit) / this._glowVpW, sy = (2 * unit) / this._glowVpH;
      if (!this._glowDrawRows) this._glowDrawRows = new Float32Array(GLOW_DRAWS_MAX * 4);   // built once, filled a draw
      const rows = this._glowDrawRows;
      n = Math.min(draws.length, GLOW_DRAWS_MAX);
      for (let i = 0; i < n; i++) {
        const d = draws[i];
        rows[i * 4] = d.shift[0] * sx; rows[i * 4 + 1] = d.shift[1] * sy; rows[i * 4 + 2] = d.far; rows[i * 4 + 3] = d.ring;
      }
      gl.uniform4fv(u.draws, rows, 0, n * 4);
      gl.uniform1i(u.instanced, 1);
      gl.uniform1f(u.pull, 0);
      gl.uniform1f(u.mode, 0);
    } else {
      gl.uniform1i(u.instanced, 0);
      gl.uniform1f(u.pull, GLOW_CHARGE_PULL);
      gl.uniform1f(u.mode, 1);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.colorMask(true, true, true, false);
      gl.depthMask(false);
      gl.depthFunc(gl.LEQUAL);
    }
    for (const r of mesh.ranges) {
      if (r.slot !== slot || r.hidden) continue;
      gl.uniform1f(u.useTex, r.tex ? 1 : 0);
      gl.uniform1f(u.alphaCut, r.alphaCut || 0);
      gl.bindTexture(gl.TEXTURE_2D, r.tex || this._blackTex);
      this._tex0Bound = null;   // this path owns unit 0 - the shadow may not speak for it
      if (charge) { gl.drawArrays(gl.TRIANGLES, r.first, r.count); this.stats.draws++; }
      else { gl.drawArraysInstanced(gl.TRIANGLES, r.first, r.count, n); this.stats.draws++; }   // every ring and ember, one draw
    }
    if (charge) {
      gl.depthFunc(gl.LESS);
      gl.depthMask(true);
      gl.colorMask(true, true, true, true);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.BLEND);
    }
    this._use(this.charProgram);
  }

  /** every weapon's glow on this mesh - the held weapon's, and a pair's left blade's with its
   *  own element - each its own pass over its own ranges (an outline before the body, a charge after). */
  /** @this {Renderer} */
  _drawWeaponGlows(mesh, modelMatrix, skin, charge) {
    if (mesh.weaponGlow) this._drawWeaponGlow(mesh, modelMatrix, skin, charge, 'weapon', mesh.weaponGlow);
    if (mesh.offWeaponGlow) this._drawWeaponGlow(mesh, modelMatrix, skin, charge, 'offweapon', mesh.offWeaponGlow);
  }

  /** the Morrowind glow's program - the character program's skinned vertex shader with the glow's shift
   *  (render/weaponGlowGlsl.js glowMeshVs), built on the first glowing weapon. Its samplers are constants: the range's
   *  texture on unit 0, the skin's palette on its own. */
  _ensureWeaponGlowMeshProgram() {
    if (this.weaponGlowMeshProgram) return;
    const gl = this.gl;
    const p = this._buildProgram(glowMeshVs(CHAR_SKIN_VS), GLOW_MESH_FS);
    const at = (n) => gl.getUniformLocation(p, n);
    this._wgm = {
      proj: at('uProj'), view: at('uView'), model: at('uModel'), skin: at('uSkin'), draws: at('uGlowDraw'), instanced: at('uGlowInstanced'),
      pull: at('uGlowPull'), useTex: at('uUseTex'), alphaCut: at('uAlphaCut'), look: at('uLook'), level: at('uLevel'), time: at('uTime'),
      ramp: at('uRamp'), mode: at('uMode'), unit: at('uUnit'), origin: at('uGlowOrigin'),
    };
    this._use(p);
    gl.uniform1i(at('uTex'), 0);
    gl.uniform1i(at('uSkinPalette'), SKIN_PALETTE_UNIT);
    this.weaponGlowMeshProgram = p;
  }
}
