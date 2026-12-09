// @ts-check
// Moved verbatim out of src/render/renderer.js's module scope: the constant tables and the pure helpers the Renderer reads at setup and per draw.
// renderer.js imports these names back and re-exports its own, so a module that imports renderer.js reads what it read.
import { getPref } from '../../systems/uiPrefs.js';
import { DECAL_FLOATS_PER_VERTEX } from '../../combat/blood/bloodDecals.js';
import { TextureFile } from '../../formats/textureFile.js';
import { packWaterMask, WATER_DRAW_MASK_TABLE } from '../../world/water/waterCorners.js';
import { pageParam } from '../../systems/pageQuery.js';

/** the screen offset before any is set - one, frozen (Renderer `screenOffset`). */
const NO_SCREEN_OFFSET = Object.freeze([0, 0]);

/**
 * (Nerd-Garden-Co: "Why dont we crank it to 16?"): the
 * ground-sharpness tier as a max-anisotropy value, against what the
 * driver actually allows.
 *
 * The honest answer to the question is that 4 was a conservative guess.
 * Anisotropy is paid in fill rate on the pass that covers the most
 * screen, and this session cannot measure that - its only GL is
 * SwiftShader, a software rasteriser whose cost profile is nothing like
 * a GPU's, and the "16" it reports is its own. So the number is a DIAL
 * and the default is the safe end of it, not a claim.
 *
 * `1` is the extension's own word for no anisotropy, which is why `off`
 * answers it rather than 0; an unknown tier is the default, so a stored
 * pref from a future build cannot turn the ground to mush.
 */
export function anisotropyFor(tier, driverMax = 1) {
  const cap = Math.max(1, driverMax || 1);
  if (tier === 'off') return 1;
  if (tier === 'max') return cap;
  return Math.min(4, cap);
}
/**
 * GRAIN AUDIT 1 (Nerd-Garden-Co: "audit the filtering enhancement
 * ensuring it doesnt degrade performance"): THE TIER IS SAMPLER STATE,
 * AND THE FILTER IS PART OF IT.
 *
 * GRAIN1's `off` turned the anisotropy off and kept LINEAR_MIPMAP_LINEAR
 * - trilinear, eight texel fetches a fragment on the pass that covers
 * the most screen, where the ground had cost ONE before GRAIN1. So the
 * cheapest tier on the dial was still eight times the old fetch count,
 * and there was no way back to the old cost for the machine that felt
 * it. The mipmap is what cures the grain, not the filter within a
 * level: NEAREST_MIPMAP_NEAREST is one fetch, the boil is still gone,
 * the texels stay square at every distance, and it is the filter every
 * numeric archive in this renderer already uses (FilterMode.Point over
 * a chain, MaterialReader.cs:104). `off` is that. `default` and `max`
 * keep trilinear, because anisotropy wants a linear filter within the
 * level to have anything to spread its taps over.
 */
export function groundSamplerFor(tier, driverMax = 1) {
  return { aniso: anisotropyFor(tier, driverMax), minFilter: tier === 'off' ? 'NEAREST_MIPMAP_NEAREST' : 'LINEAR_MIPMAP_LINEAR' };
}
/** the tier in force: `?ground=off|default|max` over the pref. The door
 *  exists so the one real-GPU instrument this port has (tools/perfProbe
 *  .mjs, a fresh browser with an empty shelf every run) can be pointed
 *  at each tier - without it the dial could not be measured at all. */
export function groundSharpnessTier(search = globalThis.location?.search ?? '') {
  return pageParam('ground', search) ?? getPref('groundSharpness');   // PERF-URL
}
/** THE GPU THE BROWSER DRAWS ON, as its driver names it - WEBGL_debug_renderer_info's
 *  UNMASKED_RENDERER_WEBGL where the browser hands it out, gl.RENDERER otherwise (a browser that masks it answers
 *  a generic name there). A laptop's browser on its integrated GPU, or on SwiftShader, is the first thing a report
 *  of "fps issues in the exterior but fine in the interior" has to rule out, and nothing on screen said which it
 *  was. Read ONCE, by the Renderer's constructor: a getParameter is a round trip to the GPU process, never a
 *  per-frame call. Null when neither answers a string. */
export function gpuNameOf(gl) {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const v = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null;
    if (typeof v === 'string' && v) return v;
    const r = gl.getParameter(gl.RENDERER);
    return typeof r === 'string' && r ? r : null;
  } catch { return null; }
}
/** AUDIT-EL F5: what a WORLD host passes beginFrame - the lane replays its records for this frame and not for a map's, a video's or a menu's. */
export const WORLD_FRAME = Object.freeze({ world: true });
const CLASSIC_MAX_LIGHTS = 16;
/** BLOOD1a: pos3 + uv2 + rgba4 (+ wet1, BLOOD2f), in bytes. */
const DECAL_STRIDE = DECAL_FLOATS_PER_VERTEX * 4;
const ZERO_FLAT_WIND = new Float32Array(4);   // a bare prototype (the crash-report tests) has no wind
// MaterialReader.cs:448-453: the auto-emissive arm's EmissionColor.
const EMISSION_WHITE = new Float32Array([1, 1, 1]);

const isSpectralArchive = TextureFile.isSpectralArchive;   // single source (the formats layer owns the archive list)

export const CHAR_PIXEL = 9;

/** (FIELD BUGS): WHETHER A BILLBOARD BATCH IS DRAWN IN drawBillboards' BLENDED PHASE - concealed
 *  (a portal's vortex, a veiled foe) or spectral, and drawn (never cast-only). Blended, it writes no depth: whatever a
 *  later pass draws behind it paints over it. The phase's own test, and the one a host asks to hold such a batch back. */
export const billboardBlended = (b) => !!b && !b.castOnly && !!(b.conceal || isSpectralArchive(b.archive));
/** the blended batches taken out of `batches` (in place, the rest kept in order) into `out` - emptied
 *  first, so a frame that never reached its late draw leaves nothing for the next - to be drawn in a drawBillboards of
 *  their own, after the passes that would otherwise paint over them (the grass). */
export function holdBlendedBillboards(batches, out = []) {
  out.length = 0;
  let keep = 0;
  for (let i = 0; i < batches.length; i++) {
    const b = batches[i];
    if (billboardBlended(b)) out.push(b); else batches[keep++] = b;
  }
  batches.length = keep;
  return out;
}

/** The shared character-sprite render target's fixed edge (the pass
 *  clamps pw/ph to this; sprites render into a viewport sub-rect). */
/** THE STUDIO. The light state a UI read-back of a character or
 *  an item is drawn under - a bright even ambient and a key light that
 *  sits AT the eye (the shader takes uLightDir as the direction TOWARD
 *  the light; a view matrix's third row is the camera's back vector in
 *  world space, i.e. toward the eye). No point lights, no indirect:
 *  nothing from the world the panel happens to be open in. Tunable by
 *  eye - AMBIENT and KEY are the two dials. */
export const STUDIO_AMBIENT = 0.6;
export const STUDIO_KEY = 0.7;
export function studioLight(view) {
  const back = [view[2], view[6], view[10]];
  const bl = Math.hypot(back[0], back[1], back[2]) || 1;
  return {
    lightDir: new Float32Array([back[0] / bl, back[1] / bl, back[2] / bl]),
    ambient: new Float32Array([STUDIO_AMBIENT, STUDIO_AMBIENT, STUDIO_AMBIENT]),
    sunScale: STUDIO_KEY,
    sunColor: new Float32Array([1, 1, 1]),
    pointLights: new Float32Array(0),
    indirect: new Float32Array([0, 0, 0, 0]),
  };
}
export const CHAR_SPRITE_RT_SIZE = 1024;   // raised for the FP viewmodel frame (E3d), and again at MW-D43 for MW_ARM_PIXEL

/** (Nerd-Garden-Co: the first person and third person views are extremely
 *  pixelized): THE MORROWIND ARM IS NOT A SPRITE, and CHAR_PIXEL is
 *  the SPRITE standard. Nine is Nerd-Garden-Co's locked look for Daggerfall's 2D
 *  characters, whose source art is already chunky - running a
 *  Morrowind MESH through the same dial throws away detail that was
 *  there, which is what "extremely pixelized" is. Its own dial, so the
 *  sprite standard stays exactly where he put it (9 -> 12 -> 9 over
 *  three revisions; the comment above CHAR_PIXEL still describes the
 *  first of those and is stale, left alone here rather than edited on
 *  the way past). TUNABLE BY EYE, like STUDIO_AMBIENT and STUDIO_KEY -
 *  raise it toward 9 for chunkier arms, drop it toward 1 for none. */
export const MW_ARM_PIXEL = 3;

/**
 * AUDIT 19 F6: the smooth/blend opt-ins used to be pinned by SOURCE REGEX,
 * which cannot see whether a computed value is USED - and a regex pin let a
 * completely dead memo ship in music.js the same day. The DECISIONS are pure,
 * so they live here and are pinned behaviourally; the GL calls that consume
 * them are the only part the suite cannot reach.
 *
 * REPEAT/NEAREST is the law for GAME art: classic textures tile, and NEAREST
 * keeps a 320x200 IMG pixel-exact at the integer scales nativePanel picks.
 * { smooth: true } is for art authored outside that world - a high-resolution
 * banner at a NON-integer scale, where NEAREST aliases and REPEAT lets a
 * linear tap at the border sample the opposite edge.
 */
/** A typed array as the BYTES it actually spans - offset and length
 *  respected. `new Uint8Array(view.buffer)` silently ignores both. */
export function asBytes(view) {
  return new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
}

/** (Nerd-Garden-Co's live crash): the upload path's ONE contract,
 *  said out loud. Every image that reaches the GL here is in the port's
 *  color32 shape - `{ width, height, colors }` (formats/color32Order.js
 *  toColor32) - and a door that hands a decoded PNG's `{ width, height,
 *  data }` instead used to die three frames down inside `asBytes` with
 *  `can't access property "buffer"`, naming neither the caller nor the
 *  texture. It throws HERE now, with the key and the cure in the
 *  sentence; the behaviour is unchanged (it threw before and it throws
 *  now), only what the console says. */
export function color32Bytes(color32, where) {
  if (!color32?.colors) {
    const shape = color32 ? `{ ${Object.keys(color32).map((k) => (k === 'colors' ? 'colors: undefined' : k)).join(', ')} }` : String(color32);
    throw new Error(`${where}: the image carries no \`colors\` (got ${shape}) - a decoded PNG's { width, height, data } crosses toColor32 (formats/color32Order.js) on the way in`);
  }
  return asBytes(color32.colors);
}

/** The two clear colours: the sky behind an exterior frame, and
 *  CameraClearManager's black behind an interior one. */
/**
 * The floor under flatLightAt: a hand that goes black is a hole in the screen and a drawn weapon reads as sheathed.
 * DFU never tints the viewmodel, so the number is the port's: a quarter of the albedo.
 */
export const FLAT_LIGHT_FLOOR = 0.25;

export const SKY_CLEAR = Object.freeze([0.53, 0.7, 0.92, 1.0]);
export const INTERIOR_CLEAR = Object.freeze([0, 0, 0, 1.0]);
/** RW1: the view out's clear - nothing at all, so the background paints its sky wherever the street drew nothing. */
export const VIEW_OUT_CLEAR = Object.freeze([0, 0, 0, 0]);

/** AUDIT 65 RS-3: the texture unit the cloud-shadow map is RESERVED on
 *  (_uploadCloudShadow). It used to be 7, which is also where the
 *  Dynamic Skies pass lands `_MoonTex`: that mod binds its nine
 *  TEXTURE_SLOTS as `TEXTURE0 + i` (dynamicSkiesRenderer.js:"for (let i = 0; i < TEXTURE_SLOTS.length; i++)",
 *  over systems/dynamicSkies/dynamicSkies.js:"export const TEXTURE_SLOTS"'s nine names),
 *  so unit 7 was written by a foreign pass while the renderer's
 *  per-program stamp still said the shadow map was there. 15 sits
 *  above the mod's nine and above every other pass in the tree (none
 *  goes past unit 4 - the grass's tuft sheet, GRASS-PX), and WebGL2 guarantees
 *  MAX_TEXTURE_IMAGE_UNITS >= 16, so 15 always exists. The shaders
 *  bind it by uniform name, so the number lives only here. */
export const CLOUD_SHADOW_UNIT = 15;

/** WATER-NEXT 2: the bed's corner table, packed once (the water's own, WATER-DRAW1's draw half) */
const BED_MASK = packWaterMask(WATER_DRAW_MASK_TABLE);

/** DW-F: the unit the billboard programs read Iliac Puddle No More's
 *  surface texture on, for the water column's share (COLUMN_GLSL's
 *  uSurfaceTex) - bound by drawBillboards before every call that needs it,
 *  never trusted to persist. 6 sits inside Dynamic Skies' nine slots and
 *  under the lane's own (8 and up), and no billboard program samples it
 *  otherwise: units 0 and 1 are the flat's picture and emission, 15 the
 *  cloud shadow. */
export const BB_SURFACE_UNIT = 6;
/** @type {Readonly<Record<string, WebGLUniformLocation | null>>} */
const NO_COLUMN_LOCS = Object.freeze({});
const NO_LPT_LOCS = Object.freeze({ uMesh: null, uMeshScale: null, uMeshColor: null, uMeshAlpha: null, uLptCut: null, uLptBand: null, uLptSun: null });   // a set bound before the trees declares none
/** (AUDIT LPT A2): the sun scale at which a 3D tree's faces take the sun's light whole - below it they cross to the
 *  far picture's own light, which is all they take at night. */
export const LPT_SUN_FULL = 0.25;

export function textureParams(gl, opts = {}) {
  if (opts.smooth) return { wrap: gl.CLAMP_TO_EDGE, filter: gl.LINEAR };
  // (the owner: "the spellcasting still has the lines"): a classic sprite drawn as ONE screen quad
  // that never tiles - the casting hands - stays pixel-exact (NEAREST) but does not wrap. Under REPEAT the column of
  // fragments on the quad's u=1 edge (the left hand's inner edge, and the mirrored right hand's) sampled a hair past 1
  // on some GPUs (ANGLE/D3D's interpolation, a large magnified quad) and wrapped onto the art's FIRST column - the glow
  // strokes at the hands' outer edge - drawing a thin dotted line up the middle of the screen beside each hand.
  if (opts.clamp) return { wrap: gl.CLAMP_TO_EDGE, filter: gl.NEAREST };
  return { wrap: gl.REPEAT, filter: gl.NEAREST };
}

/**
 * Does this screen quad blend? A SOLID quad blends when it carries alpha
 * (U10: sixteen translucent UI panels were drawing opaque). A TEXTURED quad
 * takes the 1-bit cutout unless the caller opts in - classic art IS a 1-bit
 * cutout, and only ui/titleScreen.js asks for anything else.
 *
 * `alphaArt` - the TEXTURE was uploaded as art authored with real
 * alpha (`uploadTexture(..., { alpha: true })`: a UI pack's hi-res PNG,
 * soft-edged where the classic IMG it stands in for was a 1-bit cutout).
 * That is the texture's property, like its sampling, so it rides the
 * texture to every draw of it - a caller that draws the pack's panel
 * never has to know it is the pack's.
 */
export function screenQuadBlends(tex, color, opts = {}, alphaArt = false) {
  return (!tex && (color[3] ?? 1) < 1) || Boolean(tex && (opts.blend || alphaArt));   // an absent alpha is 1, the upload's own law
}

/** setFog takes a STRING mode and shadows an int; the panel bracket
 *  has to spell the round trip. */
const FOG_MODE_NAMES = ['off', 'linear', 'exp', 'exp2'];   // 3 = Unity's ExponentialSquared

/**
 * c2/S2: Unity's DEFAULT camera background, which is what
 * `cameraAutomap` clears to - `clearFlags = SolidColor`
 * (Automap.cs:2012) with `backgroundColor` never assigned anywhere in
 * the file. (49, 77, 121, 5) / 255. The ALPHA IS THE POINT: at 5/255
 * the automap's render texture is ~98% transparent over empty map
 * space, which is how AMAP00I0's map-area art and the three
 * alternative backgrounds show through. Clear this to opaque black
 * and that whole feature disappears with no error anywhere.
 */
export const PANEL_CLEAR_RGBA = Object.freeze([49 / 255, 77 / 255, 121 / 255, 5 / 255]);

export { NO_SCREEN_OFFSET, CLASSIC_MAX_LIGHTS, DECAL_STRIDE, ZERO_FLAT_WIND, EMISSION_WHITE, isSpectralArchive, BED_MASK, NO_COLUMN_LOCS, NO_LPT_LOCS, FOG_MODE_NAMES };
