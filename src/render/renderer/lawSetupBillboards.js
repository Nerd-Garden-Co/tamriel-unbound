// @ts-check
// Moved verbatim out of src/render/renderer.js's module scope: the flat and decal programs, and the still flats' shared arenas.
// renderer.js imports these names back and re-exports its own, so a module that imports renderer.js reads what it read.
import { CLOUD_SHADOW_GLSL } from '../cloudShadow.js';
import { BAYER_GLSL } from '../orderedDither.js';
import { LPT_FS_HEAD, LPT_FS_KEEP, LPT_FS_TEXEL } from '../lowPolyTreesGlsl.js';
import { FOG_GLSL } from '../fogGlsl.js';
import { WINDFALL_SWAY_GLSL } from '../windfallSway.js';
import { COLUMN_GLSL } from '../columnGlsl.js';
import { BLOOD_ABSORB_ENCODED, INK_DEPTH } from '../../combat/blood/bloodArt.js';
import { glslFloat } from '../airPass.js';
import { SHADE_DARK } from '../../systems/concealDraw.js';
import { FLAT_DISSOLVE_GLSL } from '../../systems/dissolve.js';
import { FLAT_CRACK_GLSL } from '../../systems/veinCrack.js';
import { HIT_FLASH_GLSL, ELITE_GLOW_GLSL, GLINT_GLSL } from '../../systems/hitFlash.js';


const BB_VS = `#version 300 es
layout(location=0) in vec3 aCenter;
layout(location=1) in vec2 aCorner;
uniform mat4 uProj;
uniform mat4 uView;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uOrigin;
uniform vec2 uSize;
uniform vec4 uFlatWind;   // WIND3: the wind's rate x, z (m/s, the lab's rate from systems/wind/windDrive.js), the clock, the gust
uniform float uSway;      // WIND3: this batch's share of the lean (0 = stands still); WINDFALL1: its wind mask while the mod's law stands
${WINDFALL_SWAY_GLSL}
uniform vec3 uTip;        // PROF4: a felled tree's fall - x, z the way it falls, the angle it has leaned (0 = stands)
uniform vec4 uFacePoint;  // DISC29-E: a lamp's position (w = 1) - each flat turns to face it; w = 0 in every other pass
uniform vec4 uElitePad;   // ELITE FOES: the quad widened past the sprite (left, bottom, right, top, as fractions of it) - 0 in every other pass
uniform sampler2D uTex;   // ELITE FOES: the sprite's own size, for the pad's floor in texels (the fragment shader's same sampler)
// LPT1 (the design notes): A LOW-POLY TREE IS DRAWN BY THIS PROGRAM TOO, so it is lit, fogged and
// shadowed as the flats are, under either lane. uMesh 1: aCenter is its mesh's vertex, aCorner its uv; the instance's
// root and turn ride aInst, its scale aScale (render/lowPolyTreesRender.js). uLptCut: the eye (xyz) and the radius
// (w, 0 off) inside which the 3D tree stands for its far picture, uLptBand the crossfade past it. A submesh's material:
// uMeshColor (its _Color), uMeshAlpha (0 an opaque card; else what its alpha is multiplied by so its cut lands on the
// flats' 0.5 - 0.5 / its _Cutoff).
layout(location=2) in vec3 aNormal;
layout(location=3) in vec4 aInst;
layout(location=4) in float aScale;
uniform float uMesh;
uniform vec3 uMeshScale;
uniform vec3 uMeshColor;
uniform float uMeshAlpha;
uniform vec4 uLptCut;
uniform float uLptBand;
uniform vec4 uLptSun;   // the sun's direction (xyz) and its share of the faces' light (w, 0..1 - the far picture's own light the rest)
out vec2 vUV;
out vec3 vBBWorld;
out vec3 vBBBase;   // EL2: the flat's placement base, where the lane's shadow is read for the whole sprite (the classic FS declares it not, which GLSL allows)
out vec3 vShade;    // LPT1: a tree's light on its own faces times its material's colour (1 on a flat)
out float vAlpha;   // LPT1: what a texel's alpha is multiplied by (1 on a flat; 0 an opaque card, which no cut takes)
out float vFade;    // LPT1: the crossfade - 1 whole; below 1 a far picture's share; 2..3 a tree's, 2 plus its share
void main() {
  // Bottom-anchored: centre sits half a height above the placement base.
  vBBBase = aCenter + uOrigin;
  // DISC29-E (Kristian B on Discord: interior light flickering, worst in the Mages Guild): A LAMP'S REPLAY TURNS EACH
  // FLAT TO FACE IT FROM ITS OWN CENTRE. One uRight a batch faced the lamp from the batch's origin - and a batch whose
  // centres are baked into its vertices has none (every interior flat: createBillboardBatch, origin null), so each card
  // faced the lamp from the world's origin, often edge-on, and shadowed its own base: the sprite went dark for that
  // lamp. right = up x (lamp - flat), as the replay's own per-batch law; the lamp straight overhead keeps uRight.
  vec3 right = uRight;
  if (uFacePoint.w > 0.5) {
    vec2 toLamp = uFacePoint.xz - vBBBase.xz;
    float lampDist = length(toLamp);
    if (lampDist > 1e-4) right = vec3(toLamp.y, 0.0, -toLamp.x) / lampDist;
  }
  // ELITE FOES: an elite's quad reaches past its sprite on every side (room for the outline and the embers); the UVs run
  // past 0..1 with it and the fragment shader reads that margin as empty. Zero pad is the plain quad, exactly.
  // A small sprite (a rat, a bat) still gets room: at least 2 texels round it and 20 above for the embers to climb.
  vec4 ep = uElitePad;
  if (ep.x > 0.0) { vec2 ts = vec2(textureSize(uTex, 0)); ep = max(ep, vec4(2.0, 2.0, 2.0, ep.w > 0.1 ? 20.0 : 2.0) / vec4(ts, ts)); }   // a corpse's pad (top 0.03) needs no room for embers   // a corpse's pad (top 0.03) needs no room for embers
  // LPT1: A FLAT'S OWN SCALE RIDES ON ITS CORNER - |x| twice over is its share of the batch's size: 1 for every flat
  // but a low-poly tree's far picture, whose batch is sized for the tallest tree it stands (renderer
  // createBillboardBatch scales). The quad grows about its base; the picture's uv does not.
  float fs = abs(aCorner.x) * 2.0;
  vec2 ac = vec2(aCorner.x < 0.0 ? -0.5 : 0.5, aCorner.y);
  vec2 cu = vec2(mix(-0.5 - ep.x, 0.5 + ep.z, ac.x + 0.5), mix(-0.5 - ep.y, 0.5 + ep.w, ac.y + 0.5));
  vec2 cn = vec2(cu.x * fs, (cu.y + 0.5) * fs - 0.5);
  vec3 world = aCenter + uOrigin
    + right * (cn.x * uSize.x)
    + uUp * ((cn.y + 0.5) * uSize.y);
  // WIND3: THE FLATS LEAN WITH THE WIND. The lab's grass law (labGrass.js:
  // a steady push plus a gust that travels ACROSS the field as a wave, the
  // phase carrying the position along the wind), on the crown: the offset
  // is weighted by the height up the quad, squared, so the root stands and
  // the crown moves, and the per-flat phase keeps a wood from moving as a
  // sheet. A tree's lean is a few percent of its height at most - the
  // grass's 0.055 scaled to a trunk - and uSway is 0 for every batch that
  // is not the climate's flora, which is the shader's off switch.
  // WINDFALL1 (render/windfallSway.js): WHILE WINDFALL IS ON, ITS LAW IN WIND3'S PLACE - the top corners alone move,
  // by the flat's height (its own share of the batch's, LPT1) and its record's mask (uSway).
  if (uSway > 0.0 && windfallLaw()) {
    world += windfallLean((aCenter + uOrigin).xz, right) * (uSway * uSize.y * fs * (aCorner.y + 0.5));
  } else if (uSway > 0.0) {
    vec2 wv = uFlatWind.xy;
    float wl = length(wv);
    vec2 wdir = wl > 1e-4 ? wv / wl : vec2(1.0, 0.0);
    vec3 root = aCenter + uOrigin;
    float along = dot(root.xz, wdir);
    float ph = fract(root.x * 0.37 + root.z * 0.91) * 6.2832;
    float gust = sin(uFlatWind.z * 1.7 - along * 0.35 + ph) * 0.5 + 0.5;
    float push = wl * (0.55 + gust * 0.75) * 0.0015 * uSway;
    push *= fs;   // LPT1: a smaller tree leans less
    float top = aCorner.y + 0.5;
    world.xz += wdir * push * top * top * uSize.y;
  }
  // PROF4 (the design notes 25): A FELLED TREE TIPS OVER. The quad turns about its root, the height
  // up it laid along the fall's way by the angle; 0 for every batch but a falling tree's.
  if (uTip.z != 0.0) {
    float up = (cn.y + 0.5) * uSize.y;
    world = aCenter + uOrigin + uRight * (cn.x * uSize.x)
      + vec3(uTip.x * sin(uTip.z) * up, cos(uTip.z) * up, uTip.y * sin(uTip.z) * up);
  }
  // Textures are bottom-up (v=0 = image bottom), so the quad top
  // (aCorner.y = +0.5) samples v = 1 - matching the mesh path's negated-V
  // convention. The previous 0.5 - aCorner.y flipped every billboard.
  vUV = vec2(cu.x + 0.5, cu.y + 0.5);
  vShade = vec3(1.0);
  vAlpha = 1.0;
  vFade = 1.0;
  bool gone = false;
  // LPT1: A FAR PICTURE NEAR THE EYE GIVES WAY to its 3D tree: none inside the radius, crossfading across the band
  if (uLptCut.w > 0.0 && uMesh < 0.5) {
    vFade = clamp((distance(vBBBase.xz, uLptCut.xz) - uLptCut.w) / max(uLptBand, 1e-3), 0.0, 1.0);
    gone = vFade <= 0.0;
  }
  // LPT1: A LOW-POLY TREE - its vertex turned about +Y and scaled at its root, its uv, its light and its share
  if (uMesh > 0.5) {
    float tc = cos(aInst.w), tsn = sin(aInst.w);
    vec3 p = aCenter * uMeshScale * aScale;
    vec3 nm = normalize(aNormal / uMeshScale);
    world = vec3(tc * p.x + tsn * p.z, p.y, -tsn * p.x + tc * p.z) + aInst.xyz;
    vec3 wn = vec3(tc * nm.x + tsn * nm.z, nm.y, -tsn * nm.x + tc * nm.z);
    if (uSway > 0.0 && windfallLaw()) {   // WINDFALL1: the mod's lean, as the tree's far picture takes it - up the tree linearly, as up its quad
      world += windfallLean(aInst.xz, uRight) * (uSway * uSize.y * aScale * clamp(p.y / max(uSize.y * aScale, 1e-3), 0.0, 1.0));
    } else if (uSway > 0.0) {
      vec2 wv = uFlatWind.xy;
      float wl = length(wv);
      vec2 wdir = wl > 1e-4 ? wv / wl : vec2(1.0, 0.0);
      float along = dot(aInst.xz, wdir);
      float ph = fract(aInst.x * 0.37 + aInst.z * 0.91) * 6.2832;
      float gust = sin(uFlatWind.z * 1.7 - along * 0.35 + ph) * 0.5 + 0.5;
      float lean = clamp(p.y / max(uSize.y * aScale, 1e-3), 0.0, 1.0);   // AUDIT LPT A3: up THIS tree's height, as its far picture's quad
      world.xz += wdir * wl * (0.55 + gust * 0.75) * 0.0015 * uSway * lean * lean * uSize.y * aScale;
    }
    vBBBase = aInst.xyz;
    vUV = aCorner;
    // its faces' light (AUDIT LPT A2): the far picture's own - from above and the eye's side, LPT_IMPOSTOR_LIGHT turned to
    // face the eye - crossfaded to the sun's by its share, so at night and at the handover the two are one picture
    vec2 toEye = uLptCut.xz - aInst.xz;
    vec2 fe = length(toEye) > 1e-4 ? normalize(toEye) * 0.8 : vec2(0.0, 0.8);
    float faceEye = clamp(0.72 + 0.28 * dot(wn, vec3(fe.x, 0.6, fe.y)), 0.5, 1.0);
    float faceSun = clamp(0.72 + 0.28 * dot(wn, uLptSun.xyz), 0.5, 1.0);
    vShade = uMeshColor * mix(faceEye, faceSun, uLptSun.w);
    vAlpha = uMeshAlpha;
    vFade = uLptCut.w > 0.0 ? 3.0 - clamp((distance(aInst.xz, uLptCut.xz) - uLptCut.w) / max(uLptBand, 1e-3), 0.0, 1.0) : 3.0;
  }
  vBBWorld = world;
  gl_Position = uProj * uView * vec4(world, 1.0);
  if (gone) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);   // LPT1: wholly given way - off the clip volume, no fragment
}`;

/** LA-COST3 (Nerd-Garden-Co: "a deep audit on the enhanced lighting system ... performance improvements"): BB_VS
 *  WITH A LANE'S ADDITIONS - `ext.head` (declarations) before main, `ext.main` (statements) at main's end, after every
 *  line that places the vertex - or BB_VS itself with none. A lane computes a per-QUAD term where the quad is
 *  (enhancedLighting.js EL_BB_VS_EXT: the flat's sun, once a corner instead of once a fragment) and the vertex lands
 *  exactly where BB_VS lands it: EL1's law that the vertex shaders are the renderer's own stands, text and all. The
 *  shadow and air passes take BB_VS itself.
 *  @param {{ head: string, main: string }|null} [ext] */
export function bbVertexShader(ext = null) {
  if (!ext) return BB_VS;
  const at = BB_VS.indexOf('void main() {'), end = BB_VS.lastIndexOf('}');
  return `${BB_VS.slice(0, at)}${ext.head}\n${BB_VS.slice(at, end)}${ext.main}\n${BB_VS.slice(end)}`;
}

const BB_FS = `#version 300 es
precision highp float;
in vec2 vUV;
in vec3 vBBWorld;
${LPT_FS_HEAD}
${BAYER_GLSL}
uniform sampler2D uTex;
uniform sampler2D uEmissionTex;
uniform int uSpectral;
uniform vec4 uConceal;  // ECV1: x mode (0 plain, 1 chameleon, 2 shade, 3 hit reveal), y opacity, z seconds, w phase
uniform float uHitFlash;  // HITFLASH1: a body struck, 0..1 (batch.hitFlash)
uniform float uEliteGlow;  // ELITE FOES: the glow's pulse, 0 off (batch.eliteGlow)
uniform float uEliteTime;  // ELITE FOES: seconds, for the embers
uniform vec4 uGlint;  // TELL2: a wind-up's glint - rgb the blow's colour, a its strength (0 off; batch.glint)
uniform vec4 uDissolve;  // DISSOLVE: x the share gone (0 whole, 1 gone), yzw the edge's colour (systems/dissolve.js)
uniform vec2 uCrack;  // VEIN-CRACKS: x the share worked (0 whole), y the pattern's seed (systems/veinCrack.js)
uniform vec3 uBatchTint;  // ARENA5: the batch's own wash (batch.tint), white for every flat but the arena crowd's half in a banner's colours
uniform float uBatchDye;  // VEIN-HUE: how far the wash is the flat's colour rather than a multiply (batch.dye, 0..1; 0 for every flat but an ore's)
uniform vec3 uTint; // time-of-day: ambient (+ the moon's half); VC4: the sun's half rides uBBSun so a cloud's shadow can take it
uniform vec3 uBBSun;
uniform int uPointCount;
uniform vec4 uPointLights[16]; // xyz scene-space, w range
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
${COLUMN_GLSL}
${HIT_FLASH_GLSL}
${ELITE_GLOW_GLSL}
${GLINT_GLSL}
${FLAT_DISSOLVE_GLSL}
${FLAT_CRACK_GLSL}
void main() {
  // ECV1: a chameleoned foe ripples - a slow horizontal wobble across
  // the sprite, phased per foe - so it reads as blending in, not as a
  // faded sprite.
  vec2 uv = vUV;
  if (uConceal.x == 1.0) uv.x += sin(vUV.y * 28.0 + uConceal.z * 7.0 + uConceal.w) * 0.008;
  // SPRITE-GRAD (FIELD BUGS Discord: "Black boxes around sprites in newer builds ... on a Mac M3"):
  // BOTH MAPS ARE SAMPLED HERE, before any branch or discard. A flat's texture carries its whole mip chain, and
  // texture() picks the level off the 2x2 quad's derivatives - which GLSL ES 3.00 leaves undefined inside non-uniform
  // control flow. ELITE FOES sampled under a ?: (the widened quad's margin), and the quads along a sprite's edge, half
  // their lanes past it, took the other arm: where a GPU does not keep those lanes' uv (Apple's, under Metal), the level
  // was garbage, a tiny mip of dark RGB and middling alpha passed the cut, and every flat wore a dark box. The same
  // for the emission map, read after the cut's discard.
  vec4 tex = texture(uTex, uv);
  vec3 emissionTexel = texture(uEmissionTex, uv).rgb;
${LPT_FS_KEEP}  // ELITE FOES: an elite's widened quad reaches past its sprite - the margin is empty, never a wrapped texel; ECV1: nor
  // is the chameleon's ripple past the edge (the texture wraps REPEAT: never pull the far edge onto this one)
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) tex = vec4(0.0);
${LPT_FS_TEXEL}  // Spectral flats keep their 180-alpha translucency (blended pass);
  // opaque flats keep the classic 0.5 cutout. ECV1's concealed pass is
  // blended too and takes the spectral threshold.
  if (tex.a < ((uSpectral == 1 || uConceal.x > 0.0) ? 0.1 : 0.5)) {
    // TELL2: a wind-up's glint outlines the sprite in its blow's colour - over an elite's halo while it lasts
    if (uGlint.a > 0.0 && uConceal.x == 0.0 && uDissolve.x <= 0.0 && eliteRim(uTex, uv) > 0.0) { outColor = vec4(mix(uFogColor, glintRimColor(uGlint), fogFactorAt(vBBWorld)), 1.0); return; }
    // ELITE FOES: the rim - a cut-out texel beside the silhouette is the halo's - and the embers rising off it
    if (uEliteGlow != 0.0 && uConceal.x == 0.0 && uDissolve.x <= 0.0) {   // negative: an elite's corpse - the rim alone; DISSOLVE: none round a body burning away or through a portal
      if (eliteRim(uTex, uv) > 0.0) { outColor = vec4(mix(uFogColor, eliteRimColor(eliteRimK(uEliteGlow, uEliteTime)), fogFactorAt(vBBWorld)), 1.0); return; }
      float em = uEliteGlow > 0.0 ? eliteEmber(uTex, uv, uEliteTime) : 0.0;
      if (em > 0.0) { outColor = vec4(mix(uFogColor, eliteRimColor(uEliteGlow) * (0.55 + 0.6 * em), fogFactorAt(vBBWorld)), 1.0); return; }
    }
    discard;
  }
  if (dissolveGone(uv)) discard;   // DISSOLVE: burnt away, or not yet through its portal
  // Point lights on flats: billboards have no normal, so the term is
  // attenuation-only (squared linear falloff) - documented equivalence
  // to Unity's vertex-lit billboards.
  vec3 pointAcc = vec3(0.0);
  for (int i = 0; i < 16; i++) {
    if (i >= uPointCount) break;
    float d = length(uPointLights[i].xyz - vBBWorld);
    float att = clamp(1.0 - d / uPointLights[i].w, 0.0, 1.0);
    pointAcc += att * att * uPointColors[i];
  }
  // spectral eyes/body glow, or an auto-emissive flat's own albedo (black
  // tex otherwise). AUDIT 39r R17: DaggerfallBillboard.shader:56-58 lights
  // albedo.rgb - emission and adds the emission back - "Emission cancels
  // out other lights" - so a self-lit flat draws at exactly its albedo in
  // any light. Adding it on top of the exterior tint (~1.31 at noon) put
  // every missile, impact flash and fire daedra at ~2.3x albedo, clipped
  // to white. The clamp is ours; a negative albedo has no meaning here.
  vec3 emission = emissionTexel;   // SPRITE-GRAD: sampled above the cut
  vec3 albedo = max(tex.rgb - emission, vec3(0.0)) * veinCrackShade(uv);   // VEIN-CRACKS: a worked vein's seams, lit as the ore is
  // R12: the indirect term, attenuation-only like the lantern term
  // (billboards have no normal).
  float iD = length(uIndirect.xyz - vBBWorld);
  float iAtt = clamp(1.0 - iD / max(uIndirect.w, 1e-4), 0.0, 1.0);
  vec3 lit = albedo * (uTint + uBBSun * cloudShadowAt(vBBWorld) + pointAcc + iAtt * iAtt * uIndirectColor) + emission;   // VC4
  // ARENA5: the batch's wash, multiplied in after both maps were sampled above the cut (SPRITE-GRAD's law) and once the
  // flat is lit - white leaves every other flat as it was
  float undyed = dot(lit, vec3(0.299, 0.587, 0.114));   // VEIN-HUE: the lit flat's brightness, before its wash
  lit *= uBatchTint;
  // VEIN-HUE (FIELD BUGS): a dyed batch's wash is its colour - the flat's brightness in the wash's hue - where
  // a multiply keeps the picture's own hue (a brown lump times a blue wash is a brown lump)
  if (uBatchDye > 0.0) lit = mix(lit, undyed * uBatchTint, uBatchDye);
  // ECV1: a shade is its silhouette - the lit colour pulled to black;
  // every concealed draw takes the visual's opacity over the texel's.
  // AUDIT 65 PN-3: SHADE_DARK itself (keep it a decimal - GLSL will not
  // multiply a vec3 by an int literal).
  if (uConceal.x == 2.0) lit *= ${SHADE_DARK};
  if (uConceal.x == 5.0) lit = mix(lit, vec3(0.95, 0.06, 0.04), uConceal.z);   // PEERFX3: a player struck flashes red for a moment (z the strength, fading)
  lit = eliteGlowLit(lit, albedo + emission, max(uEliteGlow, 0.0));   // ELITE FOES: the sprite warmed toward gold (never a corpse)
  lit = glintLit(lit, albedo + emission, uGlint);   // TELL2: the body lifted toward its blow's colour as it winds up
  lit = hitFlashLit(lit, albedo + emission, uHitFlash);   // HITFLASH1: over any concealment, never instead of it
  lit = dissolveLit(lit, uv, uDissolve.yzw);   // DISSOLVE: the edge it burns along blazes
  if (uConceal.x == 4.0) lit = vec3(0.0);   // EOTB-IL: Eye Of The Beholder's shade - Color.black at the batch's alpha (UpdateMaterial, IL_4f69)
  float alpha = uSpectral == 1 ? tex.a : 1.0;
  if (uConceal.x > 0.0) alpha = tex.a * uConceal.y;
  // DW-F: the column's share for a flat the host found in a carved sea (the batch's switch), as the floor takes it
  outColor = vec4(dwWaterFog(dwColumn(mix(uFogColor, lit, fogFactorAt(vBBWorld)), vBBWorld), vBBWorld), alpha);   // DW-C
}`;

const ZERO_CONTACT = new Float32Array(4);   // the contact params with the air off
/** a billboard quad's four corners, ONE copy. `createBillboardBatch`
 *  bakes them and `moveBillboardBatch` rewrites them, and the two disagreeing
 *  about the winding would tear every moved quad. */
const BB_CORNERS = Object.freeze([
  Object.freeze([-0.5, -0.5]),
  Object.freeze([-0.5, 0.5]),
  Object.freeze([0.5, 0.5]),
  Object.freeze([0.5, -0.5]),
]);
/** a flat's corner x with its own scale on it (BB_VS reads it back: |x| twice over) - the corner times its share
 *  of the batch's size, 0..1; a whole flat's corner is its own. */
export const bbCornerX = (x, scale = 1) => x * scale;

// (Nerd-Garden-Co: "Exterior performance is really bad" - "Interior is fine. It's exterior that's the
// issue"): THE STILL FLATS SHARE THEIR BUFFERS. Every billboard batch was born with a vertex array, a vertex buffer and
// an index buffer of its own, so every draw of one bound its VAO - the real game at Knightstale (tools/frameProbe.mjs over
// the freeware ARENA2): 942 bindVertexArray a frame by day, 905 by night, for ~1,000 draws, and the costliest WebGL
// call the frame makes (1.5 us each on the main thread, 1.4 ms a frame - more than the draws themselves). A town's
// flats are all one shape (a quad: four corners, six indices, the same twenty bytes a corner), so a batch built still
// takes a RANGE of quads in an arena - one VAO and one vertex buffer for thousands of batches, and one index buffer
// for every arena (AUDIT PERF-ARENA A4, _bbArenaIndices) - and its draw names its range by the index offset. The
// indices are written ONCE, every quad's the very six createBillboardBatch writes for its own (b, b+2, b+1, b, b+3, b+2 from the quad's first corner), and
// a batch's corners are the very floats it wrote: the same triangles, in the same order, from the same vertices. A
// batch built DYNAMIC (a gib, a blood drop: its centres move every frame) keeps buffers of its own, as before.
/** Quads in the first arena (1.3 MB of corners, 393 KB of indices); each arena after it holds twice the last, to
 *  BB_ARENA_MAX_QUADS. */
export const BB_ARENA_QUADS = 16384;
/** the most quads a grown arena holds (21 MB of corners; the arenas' one index buffer is 6 MB at
 *  this size). Knightstale's stream
 *  stood 620,000 quads in 38 arenas of BB_ARENA_QUADS each - the real game read back through `window.__renderer` - and
 *  the main pass, its batches sorted by texture, hopped between them on nearly every draw; doubling to this, a town that
 *  size stands in six. An interior's few hundred flats stay in the first. */
export const BB_ARENA_MAX_QUADS = 262144;
/** AUDIT PERF-ARENA A5: the record homes kept before they start over (a home is a placement hint; a doll mints a key for good). */
export const BB_ARENA_HOMES_MAX = 4096;
/** The bytes a quad's four corners take (five floats a corner) and its six indices take. */
const BB_QUAD_VERT_BYTES = 4 * 5 * 4, BB_QUAD_INDEX_BYTES = 6 * 4;
/**
 * Free ranges ascending by start, never touching: the first that fits is taken from its front, and a given-back range
 * joins its neighbours. Plain numbers, so a suite holds it without GL.
 */
export function arenaTake(free, quads) {
  for (let i = 0; i < free.length; i += 2) {
    if (free[i + 1] < quads) continue;
    const at = free[i];
    if (free[i + 1] === quads) free.splice(i, 2); else { free[i] += quads; free[i + 1] -= quads; }
    return at;
  }
  return -1;
}
export function arenaGive(free, at, quads) {
  let i = 0;
  while (i < free.length && free[i] < at) i += 2;
  const joinsPrev = i > 0 && free[i - 2] + free[i - 1] === at;
  const joinsNext = i < free.length && at + quads === free[i];
  if (joinsPrev && joinsNext) { free[i - 1] += quads + free[i + 1]; free.splice(i, 2); } else if (joinsPrev) free[i - 1] += quads;
  else if (joinsNext) { free[i] = at; free[i + 1] += quads; } else free.splice(i, 0, at, quads);
}
/** The classic world programs' point-light cap (uPointLights[16] in every shader above); a lane brings its own. */
/** BLOOD1a - THE DECAL PASS, the port's own blood marks. The vertex shader
 *  is shared by the classic program and the lane's twin (NGC-BUG W6):
 *  a decal's corners are baked in world space by bloodDecals.js, so it
 *  has no model matrix and no basis to carry. */
const DECAL_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec2 aUV;
layout(location=2) in vec4 aColor;
layout(location=3) in float aWet;   // BLOOD2f: one fresh, zero dried - the lane's glint, nothing to the classic set
uniform mat4 uProj, uView;
out vec2 vUV; out vec4 vColor; out vec3 vWorld; out float vWet;
void main() { vUV = aUV; vColor = aColor; vWorld = aPos; vWet = aWet; gl_Position = uProj * uView * vec4(aPos, 1.0); }`;
/**
 * The classic decal shader, term for term with the billboard one. Under the lane every colour arrives decoded to
 * linear, so the lane has its own twin; this one runs only on the classic set.
 */
const DECAL_FS = `#version 300 es
precision highp float;
in vec2 vUV; in vec4 vColor; in vec3 vWorld;
uniform sampler2D uTex;
uniform vec3 uTint;
// NGC-BUG W4: the SAME terms the billboard pass gives a flat, and
// spelled the same way on purpose - a mark on a floor and a chunk in
// the air above it are the same blood, and they were lit by different
// amounts of the scene.
uniform vec3 uDecalSun;
uniform int uPointCount;
uniform vec4 uPointLights[16];   // xyz scene-space, w range
uniform vec3 uPointColors[16];
uniform vec4 uIndirect;
uniform vec3 uIndirectColor;
uniform vec3 uFogColor;
uniform int uFogMode;
uniform float uFogDensity;
uniform vec2 uFogRange;
uniform vec3 uCamPos;
uniform vec3 uLightDir;
uniform vec3 uDecalMoon;   // BLOOD AUDIT 5: the moon by N.L, as the mesh takes it - W4 folded its Lambert half into the ambient, so a mark on a wall facing away from Masser glowed at night
uniform vec3 uMoonDir;
uniform float uTrilight;   // BLOOD AUDIT 5: and the trilight ambient (BA1), as the mesh takes it
uniform vec3 uAmbientSky;
uniform vec3 uAmbientGround;
uniform float uPicture;   // WEAPON-MOUNT: a mounted PICTURE (the decorator's hung weapons and armour), not a film of blood
${CLOUD_SHADOW_GLSL}
out vec4 outColor;
${FOG_GLSL}
void main() {
  vec4 t = texture(uTex, vUV);
  // A DEGENERATE SLOT still rasterises nothing, but a live one whose
  // texel is fully clear must not draw a black square either.
  if (t.a < 0.01) discard;
  // NGC-BUG W4 (Nerd-Garden-Co: "Also blood is black"). THIS TOOK AMBIENT AND
  // NOTHING ELSE, and the line that set it said what it was for - "the
  // scene's own light, so a mark on a dungeon floor is as dark as the
  // floor". It was darker than the floor by every term it left out: the
  // floor is a mesh lit by ambient AND the sun AND the point lights,
  // and a dungeon's ambient is 0.12, so a red mark came out at about
  // two units of red. Black. Worse, the GIBS from the same kill go
  // through drawBillboards and were lit in full, so one hit put lit
  // chunks over a black smear.
  //
  // BLOOD AUDIT 4: A DECAL HAS A NORMAL - IT LIES ON A SURFACE. W4 gave
  // it the billboard's model, "a decal has no normal, exactly as a
  // billboard has none", and that was the inconsistency Nerd-Garden-Co saw
  // outdoors: the mark on a sunlit floor and the mark on a shaded wall
  // took the same Lambert-average half of the sun, while the floor and
  // the wall under them took N.L - so blood was one brightness on
  // every surface of a world that was not. The quad's own normal is in
  // its derivatives (the lane's twin has read it since AUDIT 3), and
  // the mark takes THE SURFACE'S terms now, as MESH_FS spells them: the
  // sun by N.L, the lanterns and the indirect by N.L on the same
  // squared falloff. The ambient stays the flat's (no trilight on a
  // quad that is not a mesh). A quad seen edge-on has no derivative to
  // speak of, so it takes up rather than NaN.
  vec3 c = cross(dFdx(vWorld), dFdy(vWorld));
  vec3 n = dot(c, c) > 1e-12 ? normalize(c) : vec3(0.0, 1.0, 0.0);
  if (dot(n, uCamPos - vWorld) < 0.0) n = -n;
  float diff = max(dot(n, uLightDir), 0.0);
  float mdiff = max(dot(n, uMoonDir), 0.0);
  vec3 ambient = uTrilight > 0.5 ? (n.y >= 0.0 ? mix(uTint, uAmbientSky, n.y) : mix(uTint, uAmbientGround, -n.y)) : uTint;   // BA1: Trilight, as MESH_FS has it
  vec3 pointAcc = vec3(0.0);
  for (int i = 0; i < 16; i++) {
    if (i >= uPointCount) break;
    vec3 L = uPointLights[i].xyz - vWorld;
    float d = length(L);
    float att = clamp(1.0 - d / uPointLights[i].w, 0.0, 1.0);
    pointAcc += att * att * max(dot(n, L / max(d, 1e-4)), 0.0) * uPointColors[i];
  }
  vec3 iL = uIndirect.xyz - vWorld;
  float iD = length(iL);
  float iAtt = clamp(1.0 - iD / max(uIndirect.w, 1e-4), 0.0, 1.0);
  // BLOOD1 AUDIT 3: the CLOUD'S SHADOW on the sun term, as every other
  // classic world shader has it (BB_FS's sun term, under cloudShadowAt). The
  // deck rides the Environments pref and this program rides the
  // Lighting one being OFF, so a player with the deck and the classic
  // set watched the ground go dark under a cloud while the blood on it
  // stayed bright - W4's fault with the sign reversed.
  vec3 lightAcc = ambient + uDecalSun * (diff * cloudShadowAt(vWorld)) + uDecalMoon * mdiff + pointAcc + (iAtt * iAtt * max(dot(n, iL / max(iD, 1e-4)), 0.0)) * uIndirectColor;
  // BLOOD3 (Nerd-Garden-Co: "the blood is too shiny and flat"): THE MARK IS A
  // FILM here too. The atlas's alpha is a thickness and the ink over it
  // is white, so a mark was one flat red; Beer-Lambert through the film
  // brightens a thinning rim toward orange and leaves the body the
  // maroon it was (at full thickness the factor is exactly 1). The
  // LANE's twin carries the rest of the slice - the meniscus normal and
  // the sheen's Fresnel - because a classic mark has no glint to temper
  // and no lantern rig to catch a rim with. See combat/blood/bloodArt.js.
  // AUDIT BLOOD3 F1: the ink is the thickness INVERTED (bloodArt.js), so
  // the film reads it out rather than taking it for a density - BLOOD3
  // had this running backwards over every shape in the sheet. And the
  // ink is no longer an albedo factor: it WAS the shape's depth painted
  // as a grey darkening, and the film is that darkening done properly,
  // per channel. AUDIT BLOOD3 F3: the absorption is the ENCODED one,
  // because this set has no decode and no encode - it works in display
  // space end to end, where a gain of G shows as G and not G^(1/2.2).
  // The same constant in both lanes made a thin rim up to 1.7x brighter
  // here than on the lane, which is W6's fault with the sign reversed.
  float thick = t.a * clamp((1.0 - t.r) / ${glslFloat(INK_DEPTH)}, 0.0, 1.0);
  vec3 rgb = vColor.rgb * exp(vec3(${glslFloat(BLOOD_ABSORB_ENCODED[0])}, ${glslFloat(BLOOD_ABSORB_ENCODED[1])}, ${glslFloat(BLOOD_ABSORB_ENCODED[2])}) * (1.0 - thick)) * lightAcc;
  // WEAPON-MOUNT (Nerd-Garden-Co: "weapons dont show in houses properly"): a picture's colour IS its texel. The
  // film above reads the texel's red as a blood thickness and paints the tint through it, so a hung sword came out
  // a pale lit silhouette of itself - the pack's picture with its colours thrown away.
  if (uPicture > 0.5) rgb = t.rgb * vColor.rgb * lightAcc;
  float a = t.a * vColor.a;
  float f = fogFactorAt(vWorld);
  outColor = vec4(dwWaterFog(mix(uFogColor, rgb, f), vWorld), a);   // DW-C
}`;

export { BB_VS, BB_FS, ZERO_CONTACT, BB_CORNERS, BB_QUAD_VERT_BYTES, BB_QUAD_INDEX_BYTES, DECAL_VS, DECAL_FS };
