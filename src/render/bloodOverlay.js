// @ts-check
import { buildProgram } from './glProgram.js';
import { FOG_FACTOR_GLSL } from './labGrass.js';
import { decodePng } from '../systems/textureReplacement.js';
import { toColor32 } from '../formats/color32Order.js';
import { maskUrl, GENERIC_MASK } from '../combat/bloodNDirtDoor.js';
import { BLOOD_N_DIRT_VENDOR, maskRows } from '../combat/bloodNDirt.js';

export const MASK_KEY = `${BLOOD_N_DIRT_VENDOR}_${GENERIC_MASK.name}#smooth`;

export const BLOOD_OVERLAY_VS = `#version 300 es
layout(location=0) in vec3 aCenter;
layout(location=1) in vec2 aCorner;
uniform mat4 uProj;
uniform mat4 uView;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uOrigin;
uniform vec2 uSize;
uniform float uQuadSign;
out vec2 vUV;
out vec2 vQuad;
out vec3 vWorld;
vec3 quadPoint(vec2 cu) {
  float fs = abs(aCorner.x) * 2.0;
  vec2 cn = vec2(cu.x * fs, (cu.y + 0.5) * fs - 0.5);
  return aCenter + uOrigin + uRight * (cn.x * uSize.x) + uUp * ((cn.y + 0.5) * uSize.y);
}
void main() {
  vec2 cu = vec2(aCorner.x < 0.0 ? -0.5 : 0.5, aCorner.y);
  vWorld = quadPoint(cu);
  vUV = cu + 0.5;
  vQuad = vec2(uQuadSign * sign(uSize.x) * cu.x + 0.5, cu.y + 0.5);
  gl_Position = uProj * uView * vec4(vWorld, 1.0);
}`;

export const BLOOD_OVERLAY_FS = `#version 300 es
precision highp float;
in vec2 vUV;
in vec2 vQuad;
in vec3 vWorld;
uniform sampler2D uMainTex;
uniform sampler2D uMask;
uniform float uDamage;
uniform float uDirt;
uniform float uCell;
uniform float uRow;
uniform float uRows;
uniform float uMode;
uniform float uDirtMode;
uniform float uBloodOpacity;
uniform float uDirtOpacity;
uniform float uDetail;
uniform float uBob;
uniform float uLinear;
uniform int uFogMode;
uniform float uFogDensity;
uniform vec2 uFogRange;
uniform vec3 uCamPos;
out vec4 outColor;
${FOG_FACTOR_GLSL}
const float CUTOFF = 0.5;
const vec3 DIRT = vec3(0.3, 0.21, 0.12);
const vec3 DIRT_TINT = vec3(0.5, 0.38, 0.26);
const vec3 BLOOD = vec3(0.6, 0.04, 0.03);
const vec3 BLOOD_DEEP = vec3(-0.32, -0.03, -0.02);
const vec3 BLOOD_TINT = vec3(0.18, -0.37, -0.4);
const vec3 BLOOD_TINT_DEEP = vec3(-0.23, -0.08, -0.05);
const vec3 LUMA = vec3(0.299, 0.587, 0.114);
vec3 paintOver(float mode, vec3 base, vec3 paint) {
  if (mode < 1.5) return paint;
  if (mode < 2.5) return base * paint;
  vec3 times = 2.0 * base * paint;
  vec3 screen = 1.0 - 2.0 * (1.0 - base) * (1.0 - paint);
  if (mode < 3.5) return mix(times, screen, step(0.5, base));
  if (mode < 4.5) return base * base * (1.0 - 2.0 * paint) + 2.0 * paint * base;
  if (mode < 5.5) return mix(times, screen, step(0.5, paint));
  return clamp(paint + dot(base - paint, LUMA), 0.0, 1.0);
}
vec3 toLinear(vec3 c) { return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }
void main() {
  vec4 sprite = texture(uMainTex, vUV);
  if (sprite.a < CUTOFF) discard;
  vec2 pixels = uDetail * max(vec2(textureSize(uMainTex, 0)), vec2(1.0));
  float bob = uBob * uDetail / max(1.0, pixels.y);
  vec2 q = clamp(vQuad - vec2(0.0, bob), 0.0, 1.0);
  q = (min(floor(q * pixels), pixels - 1.0) + 0.5) / pixels;
  vec2 texel = 1.0 / vec2(textureSize(uMask, 0));
  vec2 inset = vec2(texel.x * 4.0, texel.y * uRows * 0.5);
  q = min(max(q, inset), 1.0 - inset);
  vec4 m = texture(uMask, vec2((q.x + uCell) * 0.125, (q.y + uRow) / uRows));
  vec3 c = max(sprite.rgb, vec3(0.0));
  float dirtA = clamp((uDirt - m.b) * 33.3333359, 0.0, 1.0) * uDirtOpacity;
  vec3 c1 = mix(c, uDirtMode < 0.5 ? c * DIRT_TINT : paintOver(uDirtMode, c, DIRT), dirtA);
  float bloodK = clamp((uDamage - m.r) * 33.3333359, 0.0, 1.0);
  float depth = clamp((0.5 - m.g) * 0.6 + (uDamage - m.r) * 2.5, 0.0, 1.0);
  float bloodA = (depth * 0.25 + 0.75) * uBloodOpacity * bloodK;
  vec3 res = uMode < 0.5 ? 2.0 * c1 * (0.5 + bloodA * (BLOOD_TINT + depth * BLOOD_TINT_DEEP)) : mix(c1, paintOver(uMode, c1, BLOOD + depth * BLOOD_DEEP), bloodA);
  vec3 ratio = uLinear > 0.5 ? toLinear(res) / max(toLinear(c), vec3(0.001)) : res / max(c, vec3(0.001));
  outColor = vec4(mix(vec3(0.5), clamp(ratio * 0.5, 0.0, 1.0), fogFactorAt(vWorld)), 1.0);
}`;

export const BLOOD_OVERLAY_UNIFORMS = Object.freeze(['uProj', 'uView', 'uRight', 'uUp', 'uOrigin', 'uSize', 'uQuadSign', 'uMainTex', 'uMask',
  'uDamage', 'uDirt', 'uCell', 'uRow', 'uRows', 'uMode', 'uDirtMode', 'uBloodOpacity', 'uDirtOpacity', 'uDetail', 'uBob', 'uLinear',
  'uFogMode', 'uFogDensity', 'uFogRange', 'uCamPos', 'uFocus']);

const NO_FOG_RANGE = new Float32Array([0, 1]);
const ZERO3 = new Float32Array(3);
const ZERO4 = new Float32Array(4);

/** @param {WebGL2RenderingContext} gl */
export function createBloodOverlayPass(gl) {
  const program = buildProgram(gl, BLOOD_OVERLAY_VS, BLOOD_OVERLAY_FS, 'bloodOverlay');
  /** @type {Record<string, WebGLUniformLocation|null>} */
  const u = {};
  for (const n of BLOOD_OVERLAY_UNIFORMS) u[n] = gl.getUniformLocation(program, n);
  /** @type {Promise<void>|null} */
  let loading = null;
  let failed = false;
  return {
    program, u, maskKey: MASK_KEY, drawnTotal: 0,
    /** @param {any} r @param {Float32Array|number[]} camRight @param {Float32Array|number[]} camUp */
    frame(r, camRight, camUp) {
      const gl = r.gl, v = r._view;
      gl.uniformMatrix4fv(u.uProj, false, r._proj);
      gl.uniformMatrix4fv(u.uView, false, v);
      gl.uniform3fv(u.uRight, camRight);
      gl.uniform3fv(u.uUp, camUp);
      gl.uniform1f(u.uQuadSign, camRight[0] * v[0] + camRight[1] * v[4] + camRight[2] * v[8] >= 0 ? 1 : -1);
      gl.uniform1f(u.uLinear, r._lane ? 1 : 0);
      gl.uniform1i(u.uFogMode, r._fogMode ?? 0);
      gl.uniform1f(u.uFogDensity, r._fogDensity ?? 0);
      gl.uniform2fv(u.uFogRange, r._fogRange ?? NO_FOG_RANGE);
      gl.uniform3fv(u.uCamPos, r._camPos ?? ZERO3);
      if (u.uFocus) gl.uniform4fv(u.uFocus, r._focus ?? ZERO4);
      gl.uniform1i(u.uMainTex, 0);
      gl.uniform1i(u.uMask, 1);
    },
    /** @param {WebGL2RenderingContext} gl @param {any} b @param {any} o */
    batch(gl, b, o) {
      const org = b.origin || ZERO3;
      gl.uniform3f(u.uOrigin, org[0], org[1], org[2]);
      gl.uniform2f(u.uSize, b.size.w, b.size.h);
      gl.uniform1f(u.uDamage, o.damage);
      gl.uniform1f(u.uDirt, o.dirt);
      gl.uniform1f(u.uCell, o.cell);
      gl.uniform1f(u.uRow, o.row);
      gl.uniform1f(u.uRows, o.rows);
      gl.uniform1f(u.uMode, o.bloodMode);
      gl.uniform1f(u.uDirtMode, o.dirtMode);
      gl.uniform1f(u.uBloodOpacity, o.bloodOpacity);
      gl.uniform1f(u.uDirtOpacity, o.dirtOpacity);
      gl.uniform1f(u.uDetail, o.detail);
      gl.uniform1f(u.uBob, o.bob);
    },
    /** @param {{ uploadTexture: Function }} r @param {{ fetchBytes?: (url: string) => Promise<Uint8Array>, decode?: typeof decodePng }} [o] */
    loadMask(r, { fetchBytes = fetchMask, decode = decodePng } = {}) {
      if (failed || loading) return loading;
      loading = fetchBytes(maskUrl())
        .then((bytes) => decode(bytes))
        .then((img) => {
          if (maskRows(img.width, img.height) !== GENERIC_MASK.rows) throw new Error(`${GENERIC_MASK.name} is ${img.width}x${img.height}, not ${GENERIC_MASK.width}x${GENERIC_MASK.height}`);
          r.uploadTexture(BLOOD_N_DIRT_VENDOR, GENERIC_MASK.name, toColor32(img), { smooth: true });
        })
        .catch((e) => { failed = true; console.warn('[blood-n-dirt] the mask would not load; no overlay is drawn:', e?.message ?? e); })
        .finally(() => { loading = null; });
      return loading;
    },
  };
}

/** @param {string} url */
async function fetchMask(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}
