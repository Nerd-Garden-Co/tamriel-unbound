// @ts-check
// Moved verbatim out of src/render/renderer.js's module scope: the character programs, the particle quad, and the sprite and skin helpers they draw with.
// renderer.js imports these names back and re-exports its own, so a module that imports renderer.js reads what it read.
import { CLOUD_SHADOW_GLSL } from '../cloudShadow.js';
import { FOG_GLSL } from '../fogGlsl.js';
import { SKIN_PAL_ROW } from '../skinPalette.js';


const CHAR_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aColor;
layout(location=2) in vec3 aNormal;
// MW-D11: the OPTIONAL fourth channel. A VAO that never enables it reads
// the constant attribute, so every voxel caller draws exactly what it
// drew before - the layout is additive, not a variant.
layout(location=3) in vec2 aUV;
// MWT2: the OPTIONAL fifth channel, additive exactly as aUV is - a VAO
// that never enables it reads the constant attribute, which is zero, and
// zero emission is what every caller before this one had.
layout(location=4) in vec3 aEmissive;
uniform mat4 uProj;
uniform mat4 uView;
uniform mat4 uModel;
out vec3 vColor;
out vec3 vNormal;
out vec3 vWorldPos;
out vec2 vUV;
out vec3 vEmissive;
void main() {
  vColor = aColor;
  vEmissive = aEmissive;
  vNormal = mat3(uModel) * aNormal;
  vUV = aUV;
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorldPos = world.xyz;
  gl_Position = uProj * uView * world;
}`;

// MWNPC1 (Nerd-Garden-Co: "I wanna do everything and ensure that performance isnt affected"): THE WORLD'S
// CHARACTER VERTEX SHADER, AND THE SKIN IN IT. CHAR_VS above stays what it was and is the shadow pass's for every
// unskinned rig (its depth program reads none of what this one adds; drawCharacter records none under the sprite
// target) - a skinned body casts through THIS shader's depth program, recorded by its draw (recordShadowBody).
// This is CHAR_VS line for line, plus:
//   - the OPTIONAL skin channels 5-9, additive as aUV and aEmissive are: a VAO that never enables them reads
//     constants, and `uSkin` 0 never looks at them - every voxel rig and every CPU-skinned mesh draws exactly what
//     it drew;
//   - uSkin 1 (one influence pair) or 2 (two): the position is BLENDED here off the palette (formats/morrowind/mwGpuSkin.js -
//     its skinPoint is this function in JS, and the pins hold the two together): the influences' rows accumulated
//     in slot order, the post composed onto the sum once, the result applied to the stream position;
//   - `vNormalV` and `vRel`: the normal under its old name's job, and the posed position in the model's own axes
//     with no translation - the fragment shader takes the face normal off vRel's derivatives (skinFaceFs), which
//     are the world's (a translation has none) and stay small however far the floating origin has drifted;
//   - MW-SMOOTH x MWNPC1 (the arc's merge of main): a skinned corner's AUTHORED normal turned by the
//     same composed 3x3 that moves its position and renormalised (skinBatch's law - mwGpuSkin.js skinNormal is
//     this in JS), zero where it has none to light by; the fragment lights by it, and by the face where it is zero.
// The palette is RGBA32F, three texels an entry, SKIN_PAL_ROW entries a row; texelFetch reads it unfiltered.
const CHAR_SKIN_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aColor;
layout(location=2) in vec3 aNormal;
layout(location=3) in vec2 aUV;
layout(location=4) in vec3 aEmissive;
layout(location=5) in vec4 aSkinI0;
layout(location=6) in vec4 aSkinW0;
layout(location=7) in vec4 aSkinI1;
layout(location=8) in vec4 aSkinW1;
layout(location=9) in float aSkinPost;
uniform mat4 uProj;
uniform mat4 uView;
uniform mat4 uModel;
uniform float uSkin;
uniform highp sampler2D uSkinPalette;
out vec3 vColor;
out vec3 vNormalV;
out vec3 vRel;
out vec3 vWorldPos;
out vec2 vUV;
out vec3 vEmissive;
void skinEntry(float e, out vec4 r0, out vec4 r1, out vec4 r2) {
  int g = int(e + 0.5);
  int row = g / ${SKIN_PAL_ROW};
  int col = (g - row * ${SKIN_PAL_ROW}) * 3;
  r0 = texelFetch(uSkinPalette, ivec2(col, row), 0);
  r1 = texelFetch(uSkinPalette, ivec2(col + 1, row), 0);
  r2 = texelFetch(uSkinPalette, ivec2(col + 2, row), 0);
}
void skinRows(out vec4 c0, out vec4 c1, out vec4 c2) {
  vec4 a0 = vec4(0.0);
  vec4 a1 = vec4(0.0);
  vec4 a2 = vec4(0.0);
  vec4 r0; vec4 r1; vec4 r2;
  for (int k = 0; k < 4; k++) {
    float w = aSkinW0[k];
    skinEntry(aSkinI0[k], r0, r1, r2);
    a0 += r0 * w; a1 += r1 * w; a2 += r2 * w;
  }
  if (uSkin > 1.5) {
    for (int k = 0; k < 4; k++) {
      float w = aSkinW1[k];
      skinEntry(aSkinI1[k], r0, r1, r2);
      a0 += r0 * w; a1 += r1 * w; a2 += r2 * w;
    }
  }
  vec4 q0; vec4 q1; vec4 q2;
  skinEntry(aSkinPost, q0, q1, q2);
  c0 = q0.x * a0 + q0.y * a1 + q0.z * a2 + vec4(0.0, 0.0, 0.0, q0.w);
  c1 = q1.x * a0 + q1.y * a1 + q1.z * a2 + vec4(0.0, 0.0, 0.0, q1.w);
  c2 = q2.x * a0 + q2.y * a1 + q2.z * a2 + vec4(0.0, 0.0, 0.0, q2.w);
}
void main() {
  vec3 p = aPos;
  vec3 n = aNormal;
  if (uSkin > 0.5) {
    vec4 c0; vec4 c1; vec4 c2;
    skinRows(c0, c1, c2);
    p = vec3(dot(c0.xyz, aPos) + c0.w, dot(c1.xyz, aPos) + c1.w, dot(c2.xyz, aPos) + c2.w);
    vec3 m = vec3(dot(c0.xyz, aNormal), dot(c1.xyz, aNormal), dot(c2.xyz, aNormal));
    float l2 = dot(m, m);
    n = l2 > 1e-24 ? m * inversesqrt(l2) : vec3(0.0);
  }
  vColor = aColor;
  vEmissive = aEmissive;
  vNormalV = mat3(uModel) * n;
  vRel = mat3(uModel) * p;
  vUV = aUV;
  vec4 world = uModel * vec4(p, 1.0);
  vWorldPos = world.xyz;
  gl_Position = uProj * uView * world;
}`;

/**
 * Shelf packing: a row as tall as its tallest, a texel of gutter so a NEAREST sample at a tile's far edge never reads
 * its neighbour. At least one always fits, alone if it must.
 */
/** a tile's clear, transparent black - the lone pass's clear colour, written by value (clearBufferfv). */
const SPRITE_CLEAR = new Float32Array([0, 0, 0, 0]);

export function packSpriteTiles(items, start, size, gutter = 1) {
  let x = 0, y = 0, row = 0, n = 0;
  for (let i = start; i < items.length; i++) {
    const it = items[i];
    if (x > 0 && x + it.pw > size) { x = 0; y += row + gutter; row = 0; }
    if (n > 0 && y + it.ph > size) break;
    it.tx = x; it.ty = y;
    x += it.pw + gutter;
    if (it.ph > row) row = it.ph;
    n++;
  }
  return n;
}

/**
 * MWNPC1: the skinned body's normal matrix for a model matrix (column-major mat4): sign(det M) x M x M^T over its
 * 3x3 - the matrix that takes the world's face normal back to the packed path's mat3(uModel) x n (skinFaceFs).
 * Symmetric, so its column-major upload is its row-major one. Written into `out`.
 */
export function skinNormalMatrix(m, out = new Float32Array(9)) {
  const a = m[0], b = m[4], c = m[8];    // row 0 of the 3x3
  const d = m[1], e = m[5], f = m[9];    // row 1
  const g = m[2], h = m[6], k = m[10];   // row 2
  const det = a * (e * k - f * h) - b * (d * k - f * g) + c * (d * h - e * g);
  const sg = det < 0 ? -1 : 1;
  out[0] = sg * (a * a + b * b + c * c); out[3] = sg * (a * d + b * e + c * f); out[6] = sg * (a * g + b * h + c * k);
  out[1] = out[3]; out[4] = sg * (d * d + e * e + f * f); out[7] = sg * (d * g + e * h + f * k);
  out[2] = out[6]; out[5] = out[7]; out[8] = sg * (g * g + h * h + k * k);
  return out;
}

/**
 * MWNPC1: A LANE'S CHARACTER FRAGMENT SHADER, TAUGHT THE SKINNED BODY'S FACE NORMAL. packFpArm writes each
 * triangle's normal as the cross product of its POSED corners (times the mirror's flip), and the vertex shader
 * cannot know a triangle's other corners. The fragment can: vRel is linear across its triangle, so
 * cross(dFdx(vRel), dFdy(vRel)) is that triangle's plane normal exactly - its SIGN set by the triangle's winding on
 * the screen, which gl_FrontFacing reports against the renderer's front face (CW - the projection mirrors x). For a
 * corner winding a, b, c counter-clockwise on the screen, cross(b - a, c - a) = 2 x area x the derivatives' cross,
 * whatever the lens does, so `ccw ? d : -d` IS the posed corners' cross in the world's axes.
 *
 * The CPU path then drew mat3(uModel) x n_model, and the world cross is cof(M) x n_model = det(M) M^-T n_model - so
 * n_model = M^T n_world / det(M), and the CPU's normal is sign(det M) x M M^T x n_world. `uSkinNrm` is exactly that
 * matrix (drawCharacter, per draw) and `uSkinFlip` the range's mirror (rigid left-side parts, packFpArm's `flip`):
 * with them the skinned body is lit as the packed one was, a race's unequal weight and height included.
 *
 * The edit is to the SOURCE, once per lane set: the vNormal input becomes a global the top of main() fills -
 * before any discard, so the derivatives run in uniform control flow - and every line after reads it as it read
 * the input. A lane without exactly one `in vec3 vNormal;` and one `void main() {` throws: a silent no-op here is a
 * body lit by a zero normal.
 */
export function skinFaceFs(fs) {
  const decl = 'in vec3 vNormal;';
  const main = 'void main() {';
  const n = (needle) => fs.split(needle).length - 1;
  if (n(decl) !== 1 || n(main) !== 1) {
    throw new Error(`MWNPC1: a character fragment shader needs one "${decl}" and one "${main}" (has ${n(decl)} and ${n(main)})`);
  }
  return fs.replace(decl, SKIN_FACE_DECL).replace(main, `${main}\n  vNormal = charFaceNormal();`);
}
const SKIN_FACE_DECL = `in vec3 vNormalV;
in vec3 vRel;
uniform float uSkin;
uniform mat3 uSkinNrm;
uniform float uSkinFlip;
uniform float uFrontCW;
vec3 vNormal;
vec3 charFaceNormal() {
  vec3 d = cross(dFdx(vRel), dFdy(vRel));
  if (uSkin < 0.5) return vNormalV;
  if (dot(vNormalV, vNormalV) > 1e-20) return vNormalV;
  bool ccw = gl_FrontFacing != (uFrontCW > 0.5);
  vec3 nw = ccw ? d : -d;
  if (dot(nw, nw) < 1e-36) return vec3(0.0, 1.0, 0.0);
  return normalize(uSkinFlip * (uSkinNrm * nw));
}`;

// THE PARTICLE QUAD, osgParticle's own (ParticleSystem
// .cpp:360-403): a camera-facing quad of half-extent `size` on the view's
// x and y axes, textured, times the particle's colour with its alpha. The
// billboard is built HERE, off the rows of the model-view rotation, so the
// stream a rig packs is view-independent and the same buffer serves the
// first-person pass and the third-person body. Unlit by construction: a
// Morrowind flame is a LightMode_Emissive material, and the reference's
// emissive arm leaves nothing but the emission (MWT2's own note) - the
// colour is the light.
const PARTICLE_VS = `#version 300 es
layout(location=0) in vec3 aCenter;
layout(location=1) in vec2 aCorner;
layout(location=2) in vec2 aUV;
layout(location=3) in vec4 aColor;
layout(location=4) in float aSize;
uniform mat4 uProj;
uniform mat4 uView;
uniform mat4 uModel;
out vec2 vUV;
out vec4 vColor;
void main() {
  mat3 mv = mat3(uView * uModel);
  // the view's x and y axes, expressed in the model's space: the ROWS of the model-view rotation
  vec3 right = normalize(vec3(mv[0][0], mv[1][0], mv[2][0]));
  vec3 up = normalize(vec3(mv[0][1], mv[1][1], mv[2][1]));
  vec3 p = aCenter + (right * aCorner.x + up * aCorner.y) * aSize;
  vUV = aUV;
  vColor = aColor;
  gl_Position = uProj * uView * uModel * vec4(p, 1.0);
}`;
const PARTICLE_FS = `#version 300 es
precision highp float;
in vec2 vUV;
in vec4 vColor;
uniform sampler2D uTex;
uniform float uUseTex;
uniform float uAlphaCut;
out vec4 outColor;
void main() {
  vec4 texel = uUseTex > 0.5 ? texture(uTex, vUV) : vec4(1.0);
  vec4 c = texel * vColor;
  if (uAlphaCut > 0.0 && c.a < uAlphaCut) discard;
  outColor = c;
}`;

/** NiAlphaProperty's blend-mode index to GL (nifloader.cpp getBlendMode,
 *  :1899-1929) - the reference's table, one for one, with its own
 *  fallback of SRC_ALPHA for an index it does not know. */
export const NIF_BLEND_MODES = Object.freeze([
  'ONE', 'ZERO', 'SRC_COLOR', 'ONE_MINUS_SRC_COLOR', 'DST_COLOR', 'ONE_MINUS_DST_COLOR',
  'SRC_ALPHA', 'ONE_MINUS_SRC_ALPHA', 'DST_ALPHA', 'ONE_MINUS_DST_ALPHA', 'SRC_ALPHA_SATURATE',
]);
export const nifBlendMode = (mode) => NIF_BLEND_MODES[mode] ?? 'SRC_ALPHA';
/** the model a world-space stream is drawn with. */
const WORLD_IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);   // a typed array cannot be frozen; nothing writes it

// The reference adds emission into the lighting sum and its Emissive mode blacks out diffuse and ambient, so a
// self-illuminated surface has only that term; dropping it drew a torch with a black flame.
const CHAR_FS = `#version 300 es
precision highp float;
in vec3 vColor;
in vec3 vNormal;
in vec3 vWorldPos;
in vec2 vUV;
in vec3 vEmissive;
uniform sampler2D uTex;
uniform float uUseTex;      // MW-D11: 0 for the voxel rigs, 1 for a textured mesh
uniform float uAlphaCut;    // 0 = opaque; above it, discard below this alpha
uniform vec3 uLightDir;
uniform vec3 uAmbient;
uniform float uSunScale;
uniform vec3 uSunColor;
uniform vec3 uMoonDir;    // EV5: the second directional term - the masser
uniform float uMoonScale; // 0 = no moon (classic, indoors, daytime)
uniform vec3 uMoonColor;
uniform int uPointCount;
uniform vec4 uPointLights[16];
uniform vec3 uPointColors[16]; // LT1: per-light colour x intensity (AddLight's second switch)
uniform vec4 uIndirect;       // R12: xyz player pos, w range (0 = off)
uniform vec3 uIndirectColor;  // color x intensity x daylight scale
uniform vec3 uFogColor;
uniform int uFogMode;
uniform float uFogDensity;
uniform vec2 uFogRange;
uniform vec3 uCamPos;
${CLOUD_SHADOW_GLSL}
out vec4 outColor;
${FOG_GLSL}
void main() {
  vec3 n = normalize(vNormal);
  // MW-D11: the texture MULTIPLIES the vertex colour, which is how a
  // Morrowind body part gets its skin - the pack writes white there for
  // a textured piece, so the product is the texel.
  vec4 texel = uUseTex > 0.5 ? texture(uTex, vUV) : vec4(1.0);
  if (uAlphaCut > 0.0 && texel.a < uAlphaCut) discard;
  vec3 albedo = vColor * texel.rgb;
  float diff = max(dot(n, uLightDir), 0.0);
  diff *= cloudShadowAt(vWorldPos);   // VC4: the cloud's shadow on the sun term
  float mdiff = max(dot(n, uMoonDir), 0.0);
  vec3 lit = albedo * (uAmbient + uSunColor * (uSunScale * diff) + uMoonColor * (uMoonScale * mdiff));
  vec3 pointAcc = vec3(0.0);
  for (int i = 0; i < 16; i++) {
    if (i >= uPointCount) break;
    vec3 L = uPointLights[i].xyz - vWorldPos;
    float d = length(L);
    float att = clamp(1.0 - d / uPointLights[i].w, 0.0, 1.0);
    pointAcc += att * att * max(dot(n, L / max(d, 1e-4)), 0.0) * uPointColors[i];
  }
  lit += albedo * pointAcc;
  // R12: the player-following indirect light (see the mesh FS).
  vec3 iL = uIndirect.xyz - vWorldPos;
  float iD = length(iL);
  float iAtt = clamp(1.0 - iD / max(uIndirect.w, 1e-4), 0.0, 1.0);
  lit += albedo * (iAtt * iAtt * max(dot(n, iL / max(iD, 1e-4)), 0.0)) * uIndirectColor;
  // MWT2: the EMISSION, times the texel and nothing else. The reference
  // adds it into the lighting sum before the texture multiply, so an
  // emissive surface keeps its picture and owes the room nothing - which
  // is the whole of what "self-illuminated" means. It is the one term
  // above that the vertex colour does NOT gate: LightMode_Emissive has
  // already forced that colour to black.
  lit += vEmissive * texel.rgb;
  outColor = vec4(dwWaterFog(mix(uFogColor, lit, fogFactorAt(vWorldPos)), vWorldPos), 1.0);   // DW-C
}`;

export { CHAR_VS, CHAR_SKIN_VS, SPRITE_CLEAR, PARTICLE_VS, PARTICLE_FS, WORLD_IDENTITY, CHAR_FS };
