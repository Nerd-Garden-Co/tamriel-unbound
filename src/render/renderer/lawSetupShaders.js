// @ts-check
// Moved verbatim out of src/render/renderer.js's module scope: the world programs - the mesh, the classic water and the terrain - and the terrain's clip variant.
// renderer.js imports these names back and re-exports its own, so a module that imports renderer.js reads what it read.
import { CLOUD_SHADOW_GLSL } from '../cloudShadow.js';
import { BAYER_GLSL, DISSOLVE_GLSL } from '../orderedDither.js';
import { FOG_GLSL } from '../fogGlsl.js';
import { realWindowsGlsl, RW_MAIN_DERIVS, RW_MAIN_CUTOUT, RW_MAIN_GLASS, RW_MAIN_ROOM } from '../realWindows.js';
import { MESH_ALPHA_GLSL } from '../meshAlpha.js';
import { CLIP_SENTINEL } from '../../world/terrain/terrainSurface.js';
import { WATER_BED_GLSL, waterBedMix } from '../waterBedGlsl.js';
import { ecotoneGlsl } from '../ecotoneGlsl.js';


const VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
uniform mat4 uProj;
uniform mat4 uView;
uniform mat4 uModel;
out vec3 vNormal;
out vec2 vUV;
out vec3 vWorldPos;
void main() {
  vNormal = mat3(uModel) * aNormal;
  vUV = aUV;
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorldPos = world.xyz;
  gl_Position = uProj * uView * world;
}`;

// EE5 / VC4: THE CLOUD SHADOW, one block for every program that lights by
// the sun - declared INSIDE each shader that interpolates it (a GLSL
// declaration is visible only to its own compilation unit; the first
// attempt put it outside every shader and the renderer threw on boot).
// The text itself lives in render/cloudShadow.js, because the air pass's shafts read the same field and cannot import from here.

const FS = `#version 300 es
precision highp float;
in vec3 vNormal;
in vec2 vUV;
in vec3 vWorldPos;
uniform sampler2D uTex;
uniform sampler2D uEmissionTex;
uniform vec3 uLightDir;
uniform vec3 uAmbient;
uniform vec3 uAmbientSky;     // BA1: Unity's AmbientMode.Trilight - sky for a normal facing up, ground facing down,
uniform vec3 uAmbientGround;  //      uAmbient (the equator) sideways, blended by n.y; uTrilight 0 is the flat ambient
uniform float uTrilight;
uniform float uSunScale;
uniform vec3 uSunColor;
uniform vec3 uMoonDir;    // EV5: the second directional term - the masser
uniform float uMoonScale; // 0 = no moon (classic, indoors, daytime)
uniform vec3 uMoonColor;
// ROAD-C c2: the THIRD directional term, and the only pass in the game
// that lights it - DFU's automap beacons take THREE directional lights
// (CreateLightsForAutomapGeometry, Automap.cs:2025-2076) where the world
// has two. 0 = off, which is every other pass.
uniform vec3 uLight3Dir;
uniform float uLight3Scale;
uniform vec3 uLight3Color;
uniform vec3 uEmissionColor;
uniform int uPointCount;
uniform vec4 uPointLights[16]; // xyz scene-space, w range
uniform vec3 uPointColors[16]; // LT1: per-light colour x intensity (AddLight's second switch)
uniform vec4 uIndirect;       // R12: xyz player pos, w range (0 = off)
uniform vec3 uIndirectColor;  // color x intensity x daylight scale
uniform vec3 uFogColor;
uniform int uFogMode; // 0 off, 1 linear, 2 exp, 3 exp2 (DS1: Unity's ExponentialSquared, which Dynamic Skies' fog presets use)
uniform float uFogDensity;
uniform vec2 uFogRange; // start, end
uniform vec3 uCamPos;
uniform float uClipY;  // A1: the automap slice plane (_SclicingPositionY's law) - fragments above it discard; 1e9 = off
// A2 + ROAD-C c2/S6: the SIX automap presentations, which are DFU's two
// SubShader passes crossed with RENDER_IN_GRAYSCALE
// (Assets/Shaders/DaggerfallAutomap.shader):
//   0            off - the world
//   1 / 2        BELOW the slice, colour / grayscale        (pass 1)
//   3 / 4        ABOVE the slice, TRANSPARENT (alpha 0.75)  (pass 2)
//   5 / 6        ABOVE the slice, WIREFRAME constant colour (pass 2)
// Cutout is not a mode: DFU's #else clip(-1.0) arm means "draw the
// above-slice group not at all", and the port simply does not issue it.
// The EVEN modes are the grayscale halves, which is why the tests below
// read amMode % 2 == 0.
uniform float uAutomapMode;
uniform float uAutomapWaterLevel;   // _WaterLevel: AddWater's per-block level (:1982-2001); the shader's own default is -10000
uniform vec4 uAutomapWaterColor;    // _WaterColor: UnderwaterFog.waterMapColor, which Automap.cs:2590 injects into the one automap material
${CLOUD_SHADOW_GLSL}
${BAYER_GLSL}
${DISSOLVE_GLSL}
${realWindowsGlsl('c')}
${MESH_ALPHA_GLSL}
out vec4 outColor;
${FOG_GLSL}
void main() {
${RW_MAIN_DERIVS}
  int amMode = int(uAutomapMode + 0.5);
  // A1: the ceiling cut (Automap.cs UpdateSlicingPositionY). c2/S6: the
  // above-slice pass INVERTS it - DFU's second pass keeps exactly the
  // fragments the first one threw away (if worldPos.y > slice {...}
  // else discard), so the two passes are a partition of the geometry
  // and never draw the same fragment twice.
  if (amMode >= 3) { if (vWorldPos.y <= uClipY) discard; }
  else if (vWorldPos.y > uClipY) discard;
  dissolveCut();   // SHIP-FADE: a ship sailing into the world or out of it, her share of her fragments (orderedDither.js)
  vec4 tex = texture(uTex, vUV);
  // INCIDENT: no alpha clip here - DaggerfallDefault.shader is
  // RenderType Opaque with no clip(); the mortar runs of a wall texture
  // are palette index 0 and were being discarded as cutouts.
${RW_MAIN_CUTOUT}
  vec3 n = normalize(vNormal);
  float diff = max(dot(n, uLightDir), 0.0);
  diff *= cloudShadowAt(vWorldPos);   // VC4: the cloud's shadow on the sun term
  float mdiff = max(dot(n, uMoonDir), 0.0);
  float l3diff = max(dot(n, uLight3Dir), 0.0);
  // AUDIT 39r R17: DaggerfallDefault.shader:83-85 - "Emission cancels out
  // other lights". The lit term runs on albedo.rgb - emission, NOT on
  // the raw albedo, so an auto-emissive record (whose mask IS its albedo,
  // TextureReader.cs:301-308, worn at EmissionColor = Color.white) lands
  // at exactly its albedo whatever the scene light is. Adding on top of
  // full lighting put a lantern at ~2.3x albedo outdoors. The clamp is
  // ours: a window mask can be brighter than the glass texel under it,
  // and a negative albedo has no honest meaning here.
  vec3 emission = texture(uEmissionTex, vUV).rgb * uEmissionColor;
${RW_MAIN_GLASS}
  vec3 albedo = max(tex.rgb - emission, vec3(0.0));
  vec3 ambient = uTrilight > 0.5 ? (n.y >= 0.0 ? mix(uAmbient, uAmbientSky, n.y) : mix(uAmbient, uAmbientGround, -n.y)) : uAmbient;   // BA1: Trilight
  vec3 lit = albedo * (ambient + uSunColor * (uSunScale * diff) + uMoonColor * (uMoonScale * mdiff)
    + uLight3Color * (uLight3Scale * l3diff));
  // Point lights (city lanterns): N.L with a squared linear falloff to the
  // range - documented equivalence to the Unity point light this replaces.
  vec3 pointAcc = vec3(0.0);
  for (int i = 0; i < 16; i++) {
    if (i >= uPointCount) break;
    vec3 L = uPointLights[i].xyz - vWorldPos;
    float d = length(L);
    float att = clamp(1.0 - d / uPointLights[i].w, 0.0, 1.0);
    pointAcc += att * att * max(dot(n, L / max(d, 1e-4)), 0.0) * uPointColors[i];
  }
  lit += albedo * pointAcc;
  // R12: the player-following indirect point light (SunlightRig's
  // IndirectLight) - same falloff shape as the lantern lights; the
  // zeroed default color makes this a no-op in unlit scenes.
  vec3 iL = uIndirect.xyz - vWorldPos;
  float iD = length(iL);
  float iAtt = clamp(1.0 - iD / max(uIndirect.w, 1e-4), 0.0, 1.0);
  lit += albedo * (iAtt * iAtt * max(dot(n, iL / max(iD, 1e-4)), 0.0)) * uIndirectColor;
${RW_MAIN_ROOM}
  // The emission (window style from getWindowColors32, or an auto-emissive
  // record's own albedo at Color.white) goes back on top of the lighting
  // its subtraction above paid for - o.Emission = emission.
  outColor = vec4(dwWaterFog(mix(uFogColor, lit + emission, fogFactorAt(vWorldPos)), vWorldPos), meshAlphaOf(tex.a));   // DW-C: the sea's distance fog over the finished colour; POI-2: alpha 1 but in a translucent draw
  // A2: the Daggerfall/Automap shader's presentation, verbatim
  // (DaggerfallAutomap.shader:102-110): brightness falls with vertical
  // distance from the slice plane (floored at 40%), then the
  // RENDER_IN_GRAYSCALE variant collapses to the 0.3/0.59/0.11
  // luminance. A maxed-out slice (1e9) dims everything to the 40%
  // floor - DFU's own AlwaysMaxOutSliceLevel behavior, bug for bug.
  if (amMode > 0) {
    // c2/S6: THE WATER TINT, which both DFU passes carry and the port
    // omitted. It lands BEFORE the dim and before the mode's own
    // colour decision, so wireframe's constant overwrites it exactly as
    // the C# does (the tint is only ever visible above the slice in
    // TRANSPARENT mode - that is DFU, not an omission).
    if (vWorldPos.y <= uAutomapWaterLevel) {
      outColor.rgb = mix(outColor.rgb, uAutomapWaterColor.rgb, uAutomapWaterColor.a);
    }
    // the above-slice arms, in the C#'s own order: WIREFRAME replaces
    // the fragment outright, TRANSPARENT only rewrites the alpha.
    if (amMode >= 5) outColor = (amMode >= 6) ? vec4(0.25, 0.25, 0.25, 0.6) : vec4(0.9, 0.9, 0.7, 0.6);
    else if (amMode >= 3) outColor.a = 0.75;
    // THE ABOVE-SLICE PASS NEVER DIMS, and this expression is why:
    // DFU's second pass writes distance(min(worldPos.y, slice),
    // slice), which is IDENTICALLY ZERO for every fragment it keeps
    // (they are all above the slice, so the min IS the slice). Below
    // the slice min(y, slice) == y and this is the first pass's
    // distance(worldPos.y, slice) unchanged. One expression, both
    // passes, bug for bug - a port that dims the above-slice group is
    // wrong.
    float sliceDist = distance(min(vWorldPos.y, uClipY), uClipY);
    outColor.rgb *= 1.0 - clamp(sliceDist / 20.0, 0.0, 0.6);
    if (amMode % 2 == 0) {
      float grayValue = dot(outColor.rgb, vec3(0.3, 0.59, 0.11));
      outColor.rgb = vec3(grayValue);
    }
  }
}`;

const WATER_VS = `#version 300 es
layout(location=0) in vec2 aXZ; // unit quad 0..1
uniform mat4 uProj;
uniform mat4 uView;
uniform vec4 uRect; // x0, z0, size, y
out vec2 vWaterXZ;
out vec3 vWaterWorld;
void main() {
  vec3 world = vec3(uRect.x + aXZ.x * uRect.z, uRect.w, uRect.y + aXZ.y * uRect.z);
  vWaterXZ = world.xz;
  vWaterWorld = world;
  gl_Position = uProj * uView * vec4(world, 1.0);
}`;

const WATER_FS = `#version 300 es
precision highp float;
in vec2 vWaterXZ;
in vec3 vWaterWorld;
uniform vec4 uWaterColor; // rgb tint (1,1,1 for plain classic), a = blend
uniform sampler2D uWaterTex; // classic water tile (ground record 0)
uniform float uWaterScroll; // slow classic flow, in tiles
uniform vec3 uFogColor;
uniform int uFogMode;
uniform float uFogDensity;
uniform vec2 uFogRange;
uniform vec3 uCamPos;
out vec4 outColor;
${FOG_GLSL}
void main() {
  // World xz -> classic tile UVs: 6.4 units per 64px tile, REPEAT wrap,
  // scrolled diagonally.
  vec2 uv = vWaterXZ / 6.4 + vec2(uWaterScroll);
  vec3 tex = texture(uWaterTex, uv).rgb;
  outColor = vec4(dwWaterFog(mix(uFogColor, tex * uWaterColor.rgb, fogFactorAt(vWaterWorld)), vWaterWorld), uWaterColor.a);   // DW-C
}`;

// Terrain tilemap pass (R9): verbatim Daggerfall/TilemapTextureArray
// decode - tileIndex = data >> 2, transform = data & 3 with the shader's
// rotation/translation tables (flip rides as 180 degrees, as shipped).
// Sampling is NEAREST without mips (repo texel convention; DFU's mip
// bias is presentation-side). Lighting matches the solid program minus
// window emission.
const TERRAIN_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
uniform mat4 uProj;
uniform mat4 uView;
uniform mat4 uModel;
out vec3 vNormal;
out vec3 vWorldPos;
out vec2 vLocalXZ;
void main() {
  vNormal = mat3(uModel) * aNormal;
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorldPos = world.xyz;
  vLocalXZ = aPos.xz;
  gl_Position = uProj * uView * world;
}`;

// CLOUD SHADOWS - the sky's own deck, read by the ground. The
// hash, the value noise and the fbm are the sky's TERM FOR TERM (the
// same per-octave (17.1, 9.7) offsets), so the ground reads the field
// the sky drew and not a lookalike of it. Interpolated INSIDE the
// terrain fragment shader below: the first attempt put these outside
// every shader, the terrain shader used uniforms it never declared,
// and the renderer's constructor threw on boot. A GLSL declaration is
// visible only to the compilation unit that contains it.


const TERRAIN_FS = `#version 300 es
precision highp float;
precision highp usampler2D;
precision highp sampler2DArray;
in vec3 vNormal;
in vec3 vWorldPos;
in vec2 vLocalXZ;
uniform sampler2DArray uTileArr;
uniform usampler2D uTilemap;
uniform float uTileSize; // world units per tile (6.4)
uniform vec3 uLightDir;
uniform vec3 uAmbient;
uniform float uSunScale;
uniform vec3 uSunColor;
uniform vec3 uMoonDir;    // EV5: the second directional term - the masser
uniform float uMoonScale; // 0 = no moon (classic, indoors, daytime)
uniform vec3 uMoonColor;
${CLOUD_SHADOW_GLSL}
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
out vec4 outColor;
${FOG_GLSL}
${ecotoneGlsl()}
${WATER_BED_GLSL}
// DFU's HLSL float2x2 initializers are row-major; GLSL mat2 is
// column-major, so these are the TRANSPOSES of the shader source
// (caught in R9 build: rotated tiles sampled the wrong direction).
const mat2 ROT[4] = mat2[4](
  mat2(1.0, 0.0, 0.0, 1.0),
  mat2(0.0, -1.0, 1.0, 0.0),
  mat2(-1.0, 0.0, 0.0, -1.0),
  mat2(0.0, 1.0, -1.0, 0.0));
const vec2 TRANS[4] = vec2[4](
  vec2(0.0, 0.0), vec2(0.0, 1.0), vec2(1.0, 1.0), vec2(1.0, 0.0));
void main() {
  vec2 unwrapped = vLocalXZ / uTileSize;
  ivec2 cell = clamp(ivec2(floor(unwrapped)), ivec2(0), ivec2(127));
  uint data = texelFetch(uTilemap, cell, 0).r;
  int layer = int(data >> 2u);
  int t = int(data & 3u);
  vec2 tileUV = fract(unwrapped);
  vec2 tuv = ROT[t] * tileUV + TRANS[t];
  // GRAIN1 (Nerd-Garden-Co: "distance terrian has a weird grain look"):
  // THE TILE ARRAY IS MIPMAPPED, AND THE GRADIENT IS THE UNWRAPPED ONE.
  //
  // The grain is minification aliasing: past a few tiles out a screen
  // pixel covers many texels and NEAREST picks one of them, so the ground
  // boils as the camera moves. The cure is a mipmap - and the reason
  // there was none is right here. tileUV is fract(unwrapped), so it
  // jumps 1 -> 0 at every tile edge, and texture() picks its mip from
  // the screen-space derivative of the coordinate it is handed: at each
  // of those jumps the derivative is a whole tile wide, the hardware
  // reads that as "this pixel covers the entire texture", and it samples
  // the coarsest mip. That is a blurred line drawn around all 16,384
  // tiles of every pixel - far worse than the grain.
  //
  // unwrapped does not jump. Its derivative is the true footprint, and
  // ROT[t] is constant across the fragment, so rotating it gives the
  // footprint in the rotated tile's own frame. textureGrad takes that
  // directly and the seams cannot happen. One sample either way.
  vec2 gx = ROT[t] * dFdx(unwrapped);
  vec2 gy = ROT[t] * dFdy(unwrapped);
  vec3 tex = textureGrad(uTileArr, vec3(tuv, float(layer)), gx, gy).rgb;
  tex = ecotone(tex, vLocalXZ, vec3(tuv, float(layer)), gx, gy);   // ECOTONE1: a border's ground, its neighbours' share
  ${waterBedMix()}
  vec3 n = normalize(vNormal);
  float diff = max(dot(n, uLightDir), 0.0);
  // EE5: the deck's field, sampled where this ground's ray to the sun
  // crosses the cloud plane - so a bank overhead drags its shadow across
  // the land, and the shadow and the cloud that casts it are ONE field.
  // A cloud dims the SUN and leaves the ambient alone, which is what a
  // cloud does; the shadow moves with the weather (the one drift
  // integral) and with the bank overhead, which VC4 made one field.
  // uCloudShadowRect.w is 0 for the classic skin and every interior: the
  // branch does not run and classic draws exactly what it drew. VC4: the
  // shadow is the slab's own transmittance off the map, not a noise.
  diff *= cloudShadowAt(vWorldPos);
  float mdiff = max(dot(n, uMoonDir), 0.0);
  vec3 lit = tex * (uAmbient + uSunColor * (uSunScale * diff) + uMoonColor * (uMoonScale * mdiff));
  vec3 pointAcc = vec3(0.0);
  for (int i = 0; i < 16; i++) {
    if (i >= uPointCount) break;
    vec3 L = uPointLights[i].xyz - vWorldPos;
    float d = length(L);
    float att = clamp(1.0 - d / uPointLights[i].w, 0.0, 1.0);
    pointAcc += att * att * max(dot(n, L / max(d, 1e-4)), 0.0) * uPointColors[i];
  }
  lit += tex * pointAcc;
  // R12: the player-following indirect light (see the mesh FS).
  vec3 iL = uIndirect.xyz - vWorldPos;
  float iD = length(iL);
  float iAtt = clamp(1.0 - iD / max(uIndirect.w, 1e-4), 0.0, 1.0);
  lit += tex * (iAtt * iAtt * max(dot(n, iL / max(iD, 1e-4)), 0.0)) * uIndirectColor;
  outColor = vec4(dwWaterFog(mix(uFogColor, lit, fogFactorAt(vWorldPos)), vWorldPos), 1.0);   // DW-C
}`;

// (a player's report through Nerd-Garden-Co: "paneling in the
// ocean and geometry just being hard squares"): ILIAC PUDDLE NO MORE'S
// CLIP IS A PROGRAM, NOT AN INDEX SET. The mod (1.2.2, jet082) clips the
// carved sea out of a coastal terrain per TEXEL, in the terrain's own
// shader: DeepWaterTerrainCapRenderer.ApplyWaterTexelClip swaps the
// terrain's material to the clip variant of its shader (ResolveClipShader:
// Daggerfall/TilemapTextureArray and its Animated Water twin to
// DeepWaters/TilemapTextureArrayClipWater, Daggerfall/Tilemap to
// DeepWaters/TilemapClipWater; an Animated Water material is copied first,
// "<name> (Deep Waters clipped)"), then ApplyTilemapTextureClip marks the
// clipped texels (255, 0, 255, 0) in the tilemap it hands that shader. A
// shader with no variant is logged and left alone: "no water-texel clip
// variant available, so the sea-level water cap stays visible on mixed
// land/water map pixels".
//
// The port's mark is the byte CLIP_SENTINEL (world/terrain/terrainSurface.js).
// DW-C left a clipped tile's QUAD out of the pixel's index set instead
// (world/deepWater/deepWaterCap.js clippedTerrainIndices) - the discard exactly while
// a tile is a quad, at stride 1. EV4's far ground draws at stride 4,
// sixteen tiles a quad, and kept every quad not clipped whole; no terrain
// program tested the byte, so a kept quad drew its clipped tiles as tile
// layer 63, which GL clamps to the ground archive's last record (55, a
// road's grass edge): tan and grey squares on the quad's chord, over the
// far sea. The index set stays as the cull of what is clipped whole; the
// rest is this variant's. It is made from any terrain program - the
// classic TERRAIN_FS above, the lane's EL_TERRAIN_FS - so each world set
// builds its own (_ensureTerrainClip), and only a pixel whose TileMap the
// cap patched draws with it (scenes/world.js): every other keeps the plain
// program and its early depth test.

/** The line both terrain programs end their tile decode with - the
 *  gradient textureGrad takes. The discard goes AFTER it, as WATER1's two
 *  go after its own (GRAIN AUDIT 1): a derivative taken where a
 *  neighbouring fragment may already have been discarded is undefined in
 *  GLSL ES 3.00, and this one chooses the mip of every texel kept beside
 *  a clipped one. */
const CLIP_AFTER = 'vec2 gy = ROT[t] * dFdy(unwrapped);\n';

/**
 * a terrain fragment program's clip variant -
 * DeepWaters/TilemapTextureArrayClipWater over the lane it belongs to: the
 * same program, and a fragment on a clipped tile discarded.
 * @param {string} fs - a terrain fragment shader
 * @returns {string}
 */
export function terrainClipFs(fs) {
  const at = fs.indexOf(CLIP_AFTER);
  if (at < 0 || fs.indexOf(CLIP_AFTER, at + 1) >= 0) throw new Error('FAR-CLIP1: a terrain program ends its tile decode with ONE gradient line, which the clip goes after');
  const cut = at + CLIP_AFTER.length;
  return `${fs.slice(0, cut)}  if (data == ${CLIP_SENTINEL}u) discard;   // FAR-CLIP1: the cap's clipped tile (TilemapTextureArrayClipWater)\n${fs.slice(cut)}`;
}

export { VS, FS, WATER_VS, WATER_FS, TERRAIN_VS, TERRAIN_FS };
