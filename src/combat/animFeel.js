// @ts-check
// The 3D bodies' playback feel: how long a clip change fades, and the clamp on the rate a
// locomotion clip plays at against the ground it covers, and the foot lock's. G rows - the ruleset's; the Rust twin declares
// the same keys (tuo-characters mobile/feel.rs; the laws in tuo-mw anim/feel.rs and anim/foot_lock.rs). A row is read at
// each use, so the server ruleset moves it on an online page while an offline game keeps the table's.
import { hotRulesetRows, hotRows } from '../systems/rulesetRows.js';

export const ANIM_FEEL_TUNABLES = Object.freeze({
  'feel.anim.FADE.loco': 0.2,         // one gait into another
  'feel.anim.FADE.startstop': 0.15,   // standing into walking and back
  'feel.anim.FADE.attack': 0.06,      // a swing in or out: a slow fade-in reads as input lag
  'feel.anim.FADE.hit': 0.05,
  'feel.anim.FADE.death': 0.1,
  'feel.anim.FADE.idle': 0.3,         // settling into an idle
  'feel.anim.RATE_CLAMP.min': 0.5,    // a stride slower than half its clip's skates; faster than double it blurs
  'feel.anim.RATE_CLAMP.max': 2.0,
  'feel.anim.FOOT_LOCK.on': 1,        // the planted foot held where it landed (combat/footLock.js); 0 is the clip's own feet
  'feel.anim.FOOT_LOCK.vel': 0.1,     // m/s: a foot the clip moves slower than this against its own ground is planted
  'feel.anim.FOOT_LOCK.speed': 1.2,   // a body outrunning its played stride by more than this would drag a planted leg
  'feel.anim.FOOT_LOCK.release': 0.1, // s: a lifted toe eases its foot off the plant and back onto the clip
});

/** Each row's window: a fade no longer than half a second (a longer one reads as input lag), the rate clamp's two ends
 *  either side of the clip's own pace, the foot lock's switch 0 or 1 and its speeds and release near the shipped ones. A
 *  server row outside it is held to its edge, so no typo freezes a body or skates its feet. */
export const ANIM_FEEL_BOUNDS = Object.freeze({
  'feel.anim.FADE.loco': [0, 0.5],
  'feel.anim.FADE.startstop': [0, 0.5],
  'feel.anim.FADE.attack': [0, 0.5],
  'feel.anim.FADE.hit': [0, 0.5],
  'feel.anim.FADE.death': [0, 0.5],
  'feel.anim.FADE.idle': [0, 0.5],
  'feel.anim.RATE_CLAMP.min': [0.25, 1],
  'feel.anim.RATE_CLAMP.max': [1, 4],
  'feel.anim.FOOT_LOCK.on': [0, 1],
  'feel.anim.FOOT_LOCK.vel': [0, 0.5],
  'feel.anim.FOOT_LOCK.speed': [1, 2],
  'feel.anim.FOOT_LOCK.release': [0, 0.5],
});

const bodyRows = hotRows(ANIM_FEEL_TUNABLES, ANIM_FEEL_BOUNDS);
let _over = null;
/** A row by its key: a test's overlay first, then the server ruleset's on an online page held to its window, else the
 *  table's. @param {string} key @param {Readonly<Record<string, number>>|null} [tunables] */
export function animTune(key, tunables = hotRulesetRows()) {
  const o = _over?.[key];
  if (o != null) return o;
  const v = bodyRows(tunables).get(key);
  if (v === undefined) throw new Error(`anim feel: no tunable ${key}`);
  return v;
}
/** Run `fn` with some rows overridden. @template T @param {Record<string, number>} overrides @param {() => T} fn @returns {T} */
export function withAnimTune(overrides, fn) {
  const prev = _over;
  _over = { ...(prev ?? {}), ...overrides };
  try { return fn(); } finally { _over = prev; }
}

/** The fade (seconds) from the frame's winning slot `from` to `to` - 'death', 'action', 'hit', 'move', 'jump',
 *  'idle'. @param {string|null} from @param {string} to */
export function fadeFor(from, to) {
  if (to === 'death') return animTune('feel.anim.FADE.death');
  if (to === 'hit' || from === 'hit') return animTune('feel.anim.FADE.hit');
  if (to === 'action' || from === 'action') return animTune('feel.anim.FADE.attack');
  if ((from === 'idle' && to === 'move') || (from === 'move' && to === 'idle')) return animTune('feel.anim.FADE.startstop');
  if (to === 'idle') return animTune('feel.anim.FADE.idle');
  return animTune('feel.anim.FADE.loco');
}

/** A locomotion clip's rate kept inside the clamp; a rate that is not a number plays at 1. @param {number} rate */
export function clampRate(rate) {
  if (!Number.isFinite(rate)) return 1;
  return Math.min(animTune('feel.anim.RATE_CLAMP.max'), Math.max(animTune('feel.anim.RATE_CLAMP.min'), rate));
}

/** A track map that answers, for every bone the two share, both tracks - the clip faded from and the clip shown -
 *  for blendSampler to mix; a bone only one keys stays that one's, and a bone a mask's overlay holds (the torch's arm)
 *  keeps its overlay whole. @param {Map<string, any>|null} to @param {Map<string, any>|null} from */
export function blendTracks(to, from) {
  const out = new Map(to ?? []);
  if (from) {
    for (const [name, t] of from) {
      const b = out.get(name);
      if (b && t && !b.__overlay) out.set(name, { __blend: t, __to: b });
    }
  }
  return out;
}

const lerpArr = (a, b, w) => a.map((x, i) => x + (b[i] - x) * w);
/** Rotations nlerped (the shorter way), translations and scales lerped: the horse's law. */
function mix(a, b, w) {
  if (!a) return b;
  if (!b) return a;
  let rotation = b.rotation;
  if (a.rotation && b.rotation) {
    const dot = a.rotation.reduce((s, x, i) => s + x * b.rotation[i], 0);
    const sb = dot < 0 ? -1 : 1;
    const q = a.rotation.map((x, i) => x + (sb * b.rotation[i] - x) * w);
    const l = Math.hypot(...q) || 1;
    rotation = q.map((x) => x / l);
  } else if (a.rotation && !b.rotation) rotation = a.rotation;
  const translation = a.translation && b.translation ? lerpArr(a.translation, b.translation, w) : (b.translation ?? a.translation);
  const scale = a.scale != null && b.scale != null ? a.scale + (b.scale - a.scale) * w : (b.scale ?? a.scale);
  return { rotation, translation, scale };
}

/** The sampler blendTracks' map is read through: a blended bone samples the faded clip at its frozen `fromTime()` and
 *  the shown clip at the frame's time, mixed by `weight()` (0 the old pose, 1 the new); every other track as `sampleTrack`
 *  reads it. @param {(t: any, time: number) => any} sampleTrack @param {() => number} fromTime @param {() => number} weight */
export function blendSampler(sampleTrack, fromTime, weight) {
  return (track, time) => (track && track.__blend
    ? mix(sampleTrack(track.__blend, fromTime()), sampleTrack(track.__to, time), weight())
    : sampleTrack(track, time));
}

/** A layer over the base on a mask (the walk on the legs under a swing): a track map whose `bones` answer the layer's
 *  clip over the base's, for maskSampler to mix at the layer's weight; every other bone is the base's.
 *  @param {Map<string, any>|null} base @param {Map<string, any>|null} layer @param {Set<string>|null} bones */
export function maskTracks(base, layer, bones) {
  const out = new Map(base ?? []);
  if (layer && bones) {
    for (const [name, t] of layer) if (t && bones.has(name)) out.set(name, { __layer: t, __under: out.get(name) ?? null });
  }
  return out;
}

/** The sampler maskTracks' map is read through: a masked bone mixes the base clip at the frame's time with the layer's
 *  clip at `clock()` by `weight()` (0 the base alone, 1 the layer alone); every other track as `sampleTrack` reads it.
 *  @param {(t: any, time: number) => any} sampleTrack @param {() => number} clock @param {() => number} weight */
export function maskSampler(sampleTrack, clock, weight) {
  return (track, time) => {
    if (!track || !track.__layer) return sampleTrack(track, time);
    const over = sampleTrack(track.__layer, clock());
    const w = weight();
    if (!track.__under || w >= 1) return over;
    return mix(sampleTrack(track.__under, time), over, w);
  };
}

const qMul = (a, b) => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
];
const qConj = (q) => [q[0], -q[1], -q[2], -q[3]];
const Q_ID = Object.freeze([1, 0, 0, 0]);

/** A recoil added over the pose instead of taking the body: a track map whose bones the recoil keys answer the base's
 *  track with the recoil's own beside it, for addSampler. @param {Map<string, any>|null} base @param {Map<string, any>|null} recoil */
export function addTracks(base, recoil) {
  const out = new Map(base ?? []);
  if (recoil) for (const [name, t] of recoil) if (t) out.set(name, { __add: t, __under: out.get(name) ?? null });
  return out;
}

/** addTracks' sampler: a recoil bone is the base's pose turned by how far the recoil has turned since its first key
 *  (and moved by how far it has moved), at `weight()` - the recoil read at `clock()` against `start()`; a bone only the
 *  recoil keys is the recoil's. Rotations are [w, x, y, z]. @param {(t: any, time: number) => any} sampleTrack
 *  @param {() => number} clock @param {() => number} start @param {() => number} weight */
export function addSampler(sampleTrack, clock, start, weight) {
  return (track, time) => {
    if (!track || !track.__add) return sampleTrack(track, time);
    const now = sampleTrack(track.__add, clock());
    if (!track.__under) return now;
    const under = sampleTrack(track.__under, time);
    const w = weight();
    if (!(w > 0)) return under;
    const first = sampleTrack(track.__add, start());
    let rotation = under.rotation;
    if (under.rotation && now.rotation && first.rotation) {
      const d = qMul(qConj(first.rotation), now.rotation);
      rotation = qMul(under.rotation, mix({ rotation: Q_ID }, { rotation: d }, Math.min(1, w)).rotation);
    }
    let translation = under.translation;
    if (under.translation && now.translation && first.translation) {
      translation = under.translation.map((x, i) => x + (now.translation[i] - first.translation[i]) * Math.min(1, w));
    }
    return { rotation, translation, scale: under.scale };
  };
}
