// @ts-check
// the enhanced sea's second law - Gerstner trains with
// a steepness bound, a storm swell, chop, the Jacobian that whitens crests, the Kelvin arms of the nearest hulls, the
// sun's glow in the sky it reflects, a lit crest's subsurface, posterised glints. One sum on the CPU (oceanAt, the pins'
// and the hulls') and in GLSL (OCEAN_GLSL, written from the same table). Behind `?ocean=v2` / the oceanV2 pref; with the
// switch off every v1 text is the one WATER-NEXT pinned.
// the v1 swell's numbers, held here too (waterSurface.js imports this leaf; the pins assert the two agree)
const SWELL_G = 9.8, SWELL_CALM = 0.05, SWELL_GALE = 0.34;
export const OCEAN_SWELL_V1 = Object.freeze({ g: SWELL_G, calm: SWELL_CALM, gale: SWELL_GALE });

/** The trains: angle off the wind, wavelength (units), share, whether the vertex stage lifts by it, the storm swell's
 *  flag (its share rises from 0 above OCEAN_STORM_FROM), and the slope-only chop's fade with distance. */
export const OCEAN_TRAINS = Object.freeze([
  Object.freeze({ angle: 0.0, length: 48.0, share: 0.40, lift: true, storm: false, fade: 0 }),
  Object.freeze({ angle: 0.54, length: 31.0, share: 0.22, lift: true, storm: false, fade: 0 }),
  Object.freeze({ angle: -0.75, length: 25.6, share: 0.13, lift: true, storm: false, fade: 0 }),
  Object.freeze({ angle: 0.18, length: 76.8, share: 0.25, lift: true, storm: true, fade: 0 }),
  Object.freeze({ angle: 0.95, length: 9.6, share: 0.6, lift: false, storm: false, fade: 0.02 }),
  Object.freeze({ angle: -1.20, length: 6.1, share: 0.4, lift: false, storm: false, fade: 0.04 }),
]);
/** The total Gerstner steepness (never 1: crests would loop) at a calm and at a gale. */
export const OCEAN_STEEP_CALM = 0.15;
export const OCEAN_STEEP_GALE = 0.65;
/** The open sea's heave at a gale; rivers, ponds and moats keep SWELL_GALE. */
export const OCEAN_SWELL_GALE_OPEN = 0.55;
/** The wind above which the storm swell grows in. */
export const OCEAN_STORM_FROM = 0.6;
/** The storm swell's lift fades over this reach of the eye (the 12-cell wave survives the first strided ring). */
export const OCEAN_STORM_REACH = Object.freeze([600, 1200]);
/** The Jacobian below which a crest whitens (hi: the start, lo: full foam). */
export const OCEAN_J_HI = 0.85;
export const OCEAN_J_LO = 0.45;
/** The whitecaps' wind gate. */
export const OCEAN_CREST_WIND = Object.freeze([0.35, 0.8]);
/** The wet margin behind the swash: its width in bands, its density. */
export const OCEAN_LINGER = 2.5;
export const OCEAN_LINGER_K = 0.35;
/** The lit crest's subsurface term. */
export const OCEAN_SSS = 0.35;
/** The posterise steps on Fresnel and the glints (0 = smooth). */
export const OCEAN_STEPS = 6;
/** The shallow water's brighter texel, mixed out over 1.5 units of depth. */
export const OCEAN_SHALLOW = 1.25;
/** A winter sea reads greyer. */
export const OCEAN_WINTER_TINT = Object.freeze([0.92, 0.96, 1.0]);
/** The swash sheet's tilt toward the eye (the wet film catching the sun). */
export const OCEAN_SWASH_TILT = 0.12;
/** The swell's clock stepped (12 / 6 = the DFU Animated Water mod's "choppy" feel); 0 = smooth. */
export const OCEAN_CHOPPY_HZ = 0;
/** The glint lobe at a gale (180 at a calm). */
export const OCEAN_GLINT_GALE = 60;
/** The sun's glow in the reflected sky, its strength. */
export const OCEAN_GLOW = 1.0;
/** The Kelvin arms: the wake's length in seconds of way, the arm's foam half-width (units), the arm half-angle. */
export const OCEAN_WAKE_S = 9;
export const OCEAN_WAKE_W = 0.9;
export const OCEAN_WAKE_ANGLE = Math.atan(1 / Math.sqrt(8));   // 19.47 degrees, the Kelvin half-angle at every speed
/** Come Sail Away's sprite wake under v2: the cut-out's share (1 = the mod's, 0 = none - the owner's lever after the showcase). */
export const OCEAN_CSA_WAKE = 0.5;
/** A hull's beam for the Kelvin V where the stir knows none (units). */
export const OCEAN_WAKE_BEAM = 3.0;
/** The far ring's whitecap speckle threshold on its noise. */
export const OCEAN_RING_SPECKLE = 0.86;
/** The storm's wind floor for the water. */
export const OCEAN_STORM_WIND = 0.8;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** The total steepness for a wind 0..1. */
export const oceanSteep = (wind) => OCEAN_STEEP_CALM + (OCEAN_STEEP_GALE - OCEAN_STEEP_CALM) * clamp01(wind);
/** The storm swell's share factor for a wind 0..1. */
export const oceanStorm = (wind) => sstep(OCEAN_STORM_FROM, 1, wind);
/** The heave for a wind 0..1, on the open sea or on a bedded water. */
export const oceanAmplitude = (wind, open) => SWELL_CALM + ((open ? OCEAN_SWELL_GALE_OPEN : SWELL_GALE) - SWELL_CALM) * clamp01(wind);
/** The lift trains' shares renormalised to one with the storm train's share at `storm`. */
export const oceanLiftNorm = (storm) => 1 / OCEAN_TRAINS.reduce((s, t) => s + (t.lift ? t.share * (t.storm ? storm : 1) : 0), 0);

export function oceanAt(x, z, t, windDir, amp, steep, storm, windK, dist = 0) {
  const norm = oceanLiftNorm(storm);
  let dx = 0, h = 0, dz = 0, gx = 0, qs = 0, gz = 0, jxx = 1, jzz = 1, jxz = 0;
  for (const tr of OCEAN_TRAINS) {
    const c = Math.cos(tr.angle), s = Math.sin(tr.angle);
    const ddx = c * windDir[0] - s * windDir[1], ddz = s * windDir[0] + c * windDir[1];
    const k = (2 * Math.PI) / tr.length, w = Math.sqrt(SWELL_G * k);
    const ph = k * (ddx * x + ddz * z) - w * t, S = Math.sin(ph), C = Math.cos(ph);
    if (tr.lift) {
      const share = tr.share * (tr.storm ? storm : 1) * norm, a = amp * share;
      const qak = steep * share, qa = qak / k, wa = a * k;
      dx += qa * ddx * C; h += a * S; dz += qa * ddz * C;
      gx += ddx * wa * C; gz += ddz * wa * C; qs += qak * S;
      jxx -= qak * ddx * ddx * S; jzz -= qak * ddz * ddz * S; jxz -= qak * ddx * ddz * S;
    } else {
      const a = amp * tr.share * windK * Math.exp(-dist * tr.fade), wa = a * k;
      gx += ddx * wa * C; gz += ddz * wa * C;
    }
  }
  const J = jxx * jzz - jxz * jxz;
  const nx = -gx, ny = 1 - qs, nz = -gz, nl = Math.hypot(nx, ny, nz) || 1;
  return { disp: [dx, h, dz], gx, qs, gz, J, n: [nx / nl, ny / nl, nz / nl] };
}

/** The Kelvin wake of a hull at `pos` on `yaw` at `speed` (units a second) for a world point: the transverse wave's
 *  height, the arm foam, and the slope's x/z - zero outside the V, past the wake's length or under way too slow. */
export function kelvinAt(x, z, pos, yaw, speed, beam, v0) {
  if (!(speed >= v0)) return { h: 0, arm: 0, gx: 0, gz: 0 };
  const fx = Math.sin(yaw), fz = Math.cos(yaw), px = Math.cos(yaw), pz = -Math.sin(yaw);
  const rx = x - pos[0], rz = z - pos[1];
  const s = -(rx * fx + rz * fz), q = rx * px + rz * pz;
  const L = speed * OCEAN_WAKE_S;
  if (s <= 0 || s >= L) return { h: 0, arm: 0, gx: 0, gz: 0 };
  const tanA = Math.tan(OCEAN_WAKE_ANGLE), halfV = s * tanA + beam * 0.5;
  if (Math.abs(q) > halfV + OCEAN_WAKE_W * 2) return { h: 0, arm: 0, gx: 0, gz: 0 };
  const age = Math.exp(-s / L);
  const kt = SWELL_G / (speed * speed);
  const Aw = Math.min(0.06 * speed, 0.22) * age;
  const inV = Math.abs(q) <= halfV ? 1 : 0;
  const h = Aw * Math.sin(kt * s) * inV;
  let gx = -fx * (Aw * kt * Math.cos(kt * s) * inV), gz = -fz * (Aw * kt * Math.cos(kt * s) * inV);
  const u = (Math.abs(q) - halfV) / OCEAN_WAKE_W;
  const armE = Math.exp(-u * u);
  const arm = armE * age * sstep(v0, v0 * 2, speed);
  const ridge = 0.5 * Aw * (-2 * u / OCEAN_WAKE_W) * armE;
  const sq = q >= 0 ? 1 : -1;
  const ax = sq * px - fx * tanA, az = sq * pz - fz * tanA, al = Math.hypot(ax, az) || 1;
  gx += ridge * ax / al; gz += ridge * az / al;
  return { h, arm, gx, gz };
}

const f6 = (v) => `(${v.toFixed(6)})`;
/** The same sums in GLSL - the vertex stage's lift and the fragment's slope, foam and arms, one text. */
export const OCEAN_GLSL = `
const float OCEAN_WAKE_TAN = ${Math.tan(OCEAN_WAKE_ANGLE).toFixed(6)};
const float OCEAN_WAKE_S = ${OCEAN_WAKE_S.toFixed(2)};
const float OCEAN_WAKE_W = ${OCEAN_WAKE_W.toFixed(3)};
const float OCEAN_WAKE_V0 = 1.5;
vec4 oceanAt(vec2 p, float t, vec2 wind, float amp, float steep, float storm, float windK, float dist, out vec3 disp) {
  float norm = 1.0 / (${f6(OCEAN_TRAINS.reduce((s, t) => s + (t.lift && !t.storm ? t.share : 0), 0))} + ${f6(OCEAN_TRAINS.reduce((s, t) => s + (t.lift && t.storm ? t.share : 0), 0))} * storm);
  vec3 d = vec3(0.0);
  float gx = 0.0, qs = 0.0, gz = 0.0, jxx = 1.0, jzz = 1.0, jxz = 0.0;
${OCEAN_TRAINS.map((tr) => {
    const k = (2 * Math.PI) / tr.length, w = Math.sqrt(SWELL_G * k);
    const dir = `vec2 dd = vec2(${f6(Math.cos(tr.angle))} * wind.x - ${f6(Math.sin(tr.angle))} * wind.y, ${f6(Math.sin(tr.angle))} * wind.x + ${f6(Math.cos(tr.angle))} * wind.y);`;
    const ph = `float ph = ${k.toFixed(6)} * dot(dd, p) - ${w.toFixed(6)} * t; float S = sin(ph), C = cos(ph);`;
    if (tr.lift) {
      return `  { ${dir}
    ${ph}
    float share = ${tr.share.toFixed(4)} * ${tr.storm ? 'storm' : '1.0'} * norm; float a = amp * share; float qak = steep * share; float qa = qak / ${k.toFixed(6)}; float wa = a * ${k.toFixed(6)};
    d += vec3(qa * dd.x * C, a * S, qa * dd.y * C);
    gx += dd.x * wa * C; gz += dd.y * wa * C; qs += qak * S;
    jxx -= qak * dd.x * dd.x * S; jzz -= qak * dd.y * dd.y * S; jxz -= qak * dd.x * dd.y * S; }`;
    }
    return `  { ${dir}
    ${ph}
    float wa = amp * ${tr.share.toFixed(4)} * windK * exp(-dist * ${tr.fade.toFixed(3)}) * ${k.toFixed(6)};
    gx += dd.x * wa * C; gz += dd.y * wa * C; }`;
  }).join('\n')}
  disp = d;
  return vec4(gx, qs, gz, jxx * jzz - jxz * jxz);
}
// the Kelvin wake of one hull: x = the transverse wave's height, y = the arm foam, zw = the slope it adds
vec4 kelvinAt(vec2 p, vec4 wake, float beam) {
  float yaw = wake.z, speed = wake.w;
  if (speed < OCEAN_WAKE_V0) return vec4(0.0);
  vec2 f = vec2(sin(yaw), cos(yaw)), pr = vec2(cos(yaw), -sin(yaw));
  vec2 r = p - wake.xy;
  float s = -dot(r, f), q = dot(r, pr);
  float L = speed * OCEAN_WAKE_S;
  if (s <= 0.0 || s >= L) return vec4(0.0);
  float halfV = s * OCEAN_WAKE_TAN + beam * 0.5;
  if (abs(q) > halfV + OCEAN_WAKE_W * 2.0) return vec4(0.0);
  float age = exp(-s / L);
  float kt = ${SWELL_G.toFixed(2)} / (speed * speed);
  float Aw = min(0.06 * speed, 0.22) * age;
  float inV = abs(q) <= halfV ? 1.0 : 0.0;
  float h = Aw * sin(kt * s) * inV;
  vec2 g = -f * (Aw * kt * cos(kt * s) * inV);
  float u = (abs(q) - halfV) / OCEAN_WAKE_W;
  float armE = exp(-u * u);
  float arm = armE * age * smoothstep(OCEAN_WAKE_V0, OCEAN_WAKE_V0 * 2.0, speed);
  float ridge = 0.5 * Aw * (-2.0 * u / OCEAN_WAKE_W) * armE;
  vec2 a = (q >= 0.0 ? pr : -pr) - f * OCEAN_WAKE_TAN;
  g += ridge * a / max(length(a), 1e-4);
  return vec4(h, arm, g);
}
float oceanPost(float x, float steps) { return steps > 0.0 ? floor(x * steps + 0.5) / steps : x; }
// the sun's glow in the reflected sky: the dome's horizon glow on the sun's side, near the horizon's reflection
vec3 oceanGlow(vec3 R, vec4 glow, vec2 sunAz) {
  float a = pow(max(dot(normalize(R.xz + vec2(1e-5)), sunAz), 0.0), 4.0) * max(1.0 - max(R.y, 0.0) * 3.0, 0.0);
  return glow.rgb * (glow.a * a * ${OCEAN_GLOW.toFixed(2)});
}`;
