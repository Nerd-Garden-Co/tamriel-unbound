// First-Person-Lighting 1.0.1 (DunnyOfPenwick), FirstPersonLightingMod's light measurement and tint, off the IL
// (vendor/first-person-lighting/il/First-Person-Lighting.il.txt). The host reads the sun, the ambient and the lights
// off the renderer; the law is what this file answers from them.
import { modSetting, modLatchedOn } from '../systems/modSettings.js';

export const FPL_VENDOR = 'first-person-lighting';
export const FPL_TINT_EVERY_FRAMES = 5;
export const FPL_GATHER_EVERY_FRAMES = 20;
export const FPL_GATHER_RANGE = 50;
export const FPL_OCCLUDER_MIN_DISTANCE = 0.35;
export const FPL_SHADOW_TINT = Object.freeze([0.1, 0.1, 0.1, 0.5]);
export const FPL_BLEND_ALPHA_BASE = 0.05;
export const FPL_BLEND_ALPHA_SWING = 0.07;
export const FPL_BLEND_RATE = 8;
export const FPL_INVISIBLE_ALPHA = 0.075;
export const FPL_GRAY = Object.freeze([0.5, 0.5, 0.5]);
export const LIGHT_TYPE = Object.freeze({ Spot: 0, Directional: 1, Point: 2 });

export const fplOn = () => (modLatchedOn(FPL_VENDOR) ?? modSetting(FPL_VENDOR, 'Enabled')) === true;

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const f32 = Math.fround;

/** GatherLights: every live point or spot light within 50 of the player; a hidden one (hideFlags 2) is not a light. */
export function gatherLights(lights, playerPos) {
  const out = [];
  for (const l of lights ?? []) {
    if (!l || l.active === false) continue;
    if (l.type !== LIGHT_TYPE.Point && l.type !== LIGHT_TYPE.Spot) continue;
    if (l.hidden) continue;
    if (!(dist(l.pos, playerPos) < FPL_GATHER_RANGE)) continue;
    out.push(l);
  }
  return out;
}

/** CheckInSpotlight: Vector3.Angle(forward, toPoint) <= spotAngle / 2 - Unity's Angle answers 0 for a zero vector,
 *  so the light's own spot is inside its cone. */
export function inSpotlight(light, point) {
  const d = [point[0] - light.pos[0], point[1] - light.pos[1], point[2] - light.pos[2]];
  const ld = Math.hypot(d[0], d[1], d[2]);
  const f = light.forward;
  const lf = Math.hypot(f[0], f[1], f[2]);
  if (!(ld > 0) || !(lf > 0)) return !(0 > light.spotAngle / 2);
  const cos = Math.max(-1, Math.min(1, (d[0] * f[0] + d[1] * f[1] + d[2] * f[2]) / (ld * lf)));
  const angle = (Math.acos(cos) * 180) / Math.PI;
  return !(angle > light.spotAngle / 2);
}

/** One RaycastAll hit between a light and the point: the light's own body, the entity's and a billboard pass;
 *  anything else at 0.35 or more from the light shades it. */
export const hitOccludes = (hit) => !hit.isLight && !hit.isEntity && !hit.isBillboard && hit.distance >= FPL_OCCLUDER_MIN_DISTANCE;
export const occludedBy = (hits) => (hits ?? []).some(hitOccludes);

const mul = (c, k) => [f32(c[0] * k), f32(c[1] * k), f32(c[2] * k)];
const lerp3 = (a, b, t) => { const k = Math.max(0, Math.min(1, t)); return [f32(a[0] + (b[0] - a[0]) * k), f32(a[1] + (b[1] - a[1]) * k), f32(a[2] + (b[2] - a[2]) * k)]; };

/** GetAmbientLight: PlayerAmbientLight's colour for where the player stands, Color.gray when nowhere. */
export function ambientLight(c) {
  const k = c.colors;
  if (!c.inside && !c.dungeon) return lerp3(mul(k.exteriorNight, c.nightScale), k.exteriorNoon, f32(c.daylightScale * c.scaleFactor));
  if (c.inside && !c.dungeon) {
    if (c.night) return c.ambientLitInteriors ? k.interiorNightAmbientOnly : k.interiorNight;
    return c.ambientLitInteriors ? k.interiorAmbientOnly : k.interior;
  }
  if (c.inside && c.dungeon) {
    if (c.castle) return k.castle;
    if (c.specialArea) return k.specialArea;
    return mul(k.dungeon, c.dungeonScale);
  }
  return [...FPL_GRAY];
}

/** MeasureLight(point): the sun (or the indirect light when the point is shaded from it) or the ambient, plus every
 *  gathered light in range and in its cone and not occluded, scaled by (range - d) / range; each channel capped at 1. */
export function measureLight(point, m) {
  let c;
  if (m.inSunlight) c = m.sunShadowed ? mul(m.indirect.color, m.indirect.intensity) : mul(m.sun.color, m.sun.intensity);
  else c = [f32(m.ambient[0]), f32(m.ambient[1]), f32(m.ambient[2])];
  for (const l of m.lights ?? []) {
    if (!l || l.active === false) continue;
    const d = f32(dist(point, l.pos));
    if (d > l.range) continue;
    if (l.type === LIGHT_TYPE.Spot && !inSpotlight(l, point)) continue;
    if (l.occluded) continue;
    const k = f32((l.range - d) / l.range);
    const lc = mul(mul(l.color, l.intensity), k);
    c = [f32(c[0] + lc[0]), f32(c[1] + lc[1]), f32(c[2] + lc[2])];
  }
  return [Math.min(1, c[0]), Math.min(1, c[1]), Math.min(1, c[2]), 1];
}

/** GetPlayerTint: the measured light, or white / the shadow tint for a concealed player, its alpha by the arm. */
export function playerTint(lighting, { concealed = false, shade = false, blending = false, invisible = false, time = 0 } = {}) {
  let t = [lighting[0], lighting[1], lighting[2], lighting[3] ?? 1];
  if (concealed) {
    t = shade ? [...FPL_SHADOW_TINT] : [1, 1, 1, 1];
    if (blending) t[3] = f32(FPL_BLEND_ALPHA_BASE + Math.cos(f32(time * FPL_BLEND_RATE)) * FPL_BLEND_ALPHA_SWING);
    else if (invisible) t[3] = FPL_INVISIBLE_ALPHA;
  }
  return t;
}

/** Update's cadence: the lights every 20th frame, the tint every 5th, each measure cached for the frame it was taken. */
export class FplTintClock {
  constructor() { this.tint = [1, 1, 1, 1]; this.lighting = [...FPL_GRAY, 1]; this.lights = []; }
  tick(frame, { gather, measure, arms }) {
    if (frame % FPL_GATHER_EVERY_FRAMES === 0) this.lights = gather();
    if (frame % FPL_TINT_EVERY_FRAMES !== 0) return this.tint;
    this.lighting = measure(this.lights);
    this.tint = playerTint(this.lighting, arms?.() ?? {});
    return this.tint;
  }
}

const FLAT_RENDERER_KEYS = ['_pointLights', '_pointColorData', '_ambient', '_sunColor', '_sunScale'];
/** The renderer's own lights and sun as the law's inputs (the flats' terms, which flatLightAt reads the same way). */
export function fplInputsFromRenderer(renderer, pos) {
  if (!renderer || FLAT_RENDERER_KEYS.some((k) => renderer[k] == null)) return null;
  const pl = renderer._pointLights;
  const count = pl.length >> 2;
  const colors = count > 0 ? renderer._pointColorData(count, true) : null;
  const lights = [];
  for (let i = 0; i < count; i++) {
    lights.push({ type: LIGHT_TYPE.Point, pos: [pl[i * 4], pl[i * 4 + 1], pl[i * 4 + 2]], range: pl[i * 4 + 3], intensity: 1, color: [colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2]], occluded: false });
  }
  const sunScale = renderer._sunScale ?? 0;
  return { inSunlight: sunScale > 0, sunShadowed: false, sun: { color: [...renderer._sunColor], intensity: sunScale }, indirect: { color: [...renderer._sunColor], intensity: sunScale * 0.5 }, ambient: [...renderer._ambient], lights: gatherLights(lights, pos) };
}

/** The tint the first-person sprites take this frame, or null when the mod is off or the renderer has no lights. */
export function fplTintAt(renderer, pos, { frame = 0, clock = null, arms = null } = {}) {
  if (!fplOn()) return null;
  const p = pos ?? renderer?._camPos;
  if (!p) return null;
  const c = clock ?? (renderer._fplClock ??= new FplTintClock());
  return c.tick(frame, {
    gather: () => fplInputsFromRenderer(renderer, p)?.lights ?? [],
    measure: (lights) => { const m = fplInputsFromRenderer(renderer, p); return m ? measureLight(p, { ...m, lights }) : [...FPL_GRAY, 1]; },
    arms,
  });
}
