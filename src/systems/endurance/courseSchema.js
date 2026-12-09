// @ts-check
// ER-5: `tuo-course v1` - the ONE course record a built-in row and a Raven Wright file both are, read by
// the one law ('s two placers). Points are ordered fractional map pixels of a frame (the Daggerfall grid
// today; an atlas row names its own and stays held); legs are the pairs between them; gates, holds and the signposts
// ride on the points. The reader validates, never repairs: a record it refuses is refused by name.
import { tune } from './raceTunables.js';

export const COURSE_FORMAT = 'tuo-course';
export const COURSE_VERSION = 1;
export const TIERS = Object.freeze(['street', 'ld', 'classic', 'hundred', 'staged', 'grand']);
export const POINT_KINDS = Object.freeze(['start', 'through', 'gate', 'finish']);
export const FORMAT_KINDS = Object.freeze(['endurance', 'staged', 'ride-and-sail', 'derby-relay', 'ride-and-tie', 'match', 'war-games', 'great-race', 'courier']);
export const PLACERS = Object.freeze(['builtin', 'rw']);
export const FRAMES = Object.freeze(['daggerfall', 'atlas']);
export const SIGN_KINDS = Object.freeze(['turn', 'interval', 'gate', 'finish']);
/** The signpost's art: Daggerfall's own arrowed signpost flat (TEXTURE.212 record 6, the arena's streets stand it); never new art. */
export const SIGNPOST_ART = Object.freeze({ archive: 212, record: 6 });

/** The one function every distance consumer reads: kilometres a map pixel spans (the frame's spread rides this row). */
export const pixelKm = () => tune('endurance.course.PIXEL_KM');

/** @typedef {{ x: number, y: number, kind: string, name?: string, hold_min?: number, water?: boolean, ground?: string, terrain?: string, heat_c?: number, grade_deg?: number }} CoursePoint */
/** @typedef {{ x: number, y: number, leg: number, km: number, kind: string, heading_deg: number, text: string }} Signpost */
/** @typedef {{ format: string, version: number, id: string, name: string, placed_by: string, frame: string, points: CoursePoint[], tier: string, format_kind: string, permadeath: boolean, signposts?: Signpost[], held?: string|null, nominal_km?: number, water?: {x:number,y:number}[], shortcuts?: any[], sea_legs?: any[], desert?: boolean }} CourseRecord */

/** @param {CoursePoint} a @param {CoursePoint} b */
export const legKm = (a, b) => Math.hypot(b.x - a.x, b.y - a.y) * pixelKm();

/** Every leg's length in order (one per consecutive pair). @param {CoursePoint[]} points */
export function legKms(points) {
  const out = [];
  for (let i = 1; i < points.length; i++) out.push(legKm(points[i - 1], points[i]));
  return out;
}

/** @param {CoursePoint[]} points */
export const courseKm = (points) => legKms(points).reduce((a, b) => a + b, 0);

/** The ladder's tier for a length, or null outside every band. */
export function tierOfKm(km) {
  for (const t of TIERS) if (km >= tune(`endurance.course.TIER_KM.${t}.0`) && km <= tune(`endurance.course.TIER_KM.${t}.1`)) return t;
  return null;
}

/** Whether a declared tier stands for a length: inside its band, or within TIER_SLACK of it. */
export function tierHolds(tier, km) {
  if (!TIERS.includes(tier)) return false;
  const lo = tune(`endurance.course.TIER_KM.${tier}.0`), hi = tune(`endurance.course.TIER_KM.${tier}.1`), s = tune('endurance.course.TIER_SLACK');
  return km >= lo * (1 - s) && km <= hi * (1 + s);
}

/** The heading in degrees from a to b, map-pixel axes (x east, y south), 0 = east, clockwise positive. */
export function headingDeg(a, b) {
  const d = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
  return ((d % 360) + 360) % 360;
}

/** The turn at a point: the smallest angle between the leg in and the leg out. */
export function turnDeg(prev, at, next) {
  const d = Math.abs(headingDeg(at, next) - headingDeg(prev, at)) % 360;
  return d > 180 ? 360 - d : d;
}

/** The point `km` along the course from its start, with the leg it is on and the heading there. @param {CoursePoint[]} points */
export function pointAlong(points, km) {
  const legs = legKms(points);
  let left = Math.max(0, km);
  for (let i = 0; i < legs.length; i++) {
    if (left <= legs[i] || i === legs.length - 1) {
      const a = points[i], b = points[i + 1], f = legs[i] > 0 ? Math.min(1, left / legs[i]) : 0;
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, leg: i, heading_deg: headingDeg(a, b) };
    }
    left -= legs[i];
  }
  const a = points[0];
  return { x: a.x, y: a.y, leg: 0, heading_deg: 0 };
}

/** Validate a record: `ok` with the course, or the errors by name. Atlas rows and any row carrying a held id the caller lists are refused as `held`. @param {any} rec @param {{ held?: readonly string[] }} [o] */
export function readCourse(rec, o = {}) {
  const errors = [];
  if (!rec || typeof rec !== 'object') return { ok: false, errors: ['not-a-record'], course: null, why: 'shape' };
  if (rec.format !== COURSE_FORMAT) errors.push('format');
  if (rec.version !== COURSE_VERSION) errors.push('version');
  if (typeof rec.id !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(rec.id)) errors.push('id');
  if (typeof rec.name !== 'string' || !rec.name) errors.push('name');
  if (!PLACERS.includes(rec.placed_by)) errors.push('placed_by');
  if (!FRAMES.includes(rec.frame)) errors.push('frame');
  if (!TIERS.includes(rec.tier)) errors.push('tier');
  if (!FORMAT_KINDS.includes(rec.format_kind)) errors.push('format_kind');
  if (typeof rec.permadeath !== 'boolean') errors.push('permadeath');
  if (rec.held != null && (o.held ?? []).includes(rec.held)) return { ok: false, errors: [], course: null, why: 'held' };
  if (rec.frame === 'atlas') return { ok: false, errors: [], course: null, why: 'atlas' };
  const pts = Array.isArray(rec.points) ? rec.points : [];
  if (pts.length < 2) errors.push('points');
  else {
    if (pts[0].kind !== 'start') errors.push('start-first');
    if (pts[pts.length - 1].kind !== 'finish') errors.push('finish-last');
    pts.forEach((p, i) => {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) errors.push(`point-${i}-xy`);
      if (!POINT_KINDS.includes(p.kind)) errors.push(`point-${i}-kind`);
      if (p.kind === 'gate' && !(Number.isFinite(p.hold_min) && p.hold_min >= 0)) errors.push(`point-${i}-hold`);
      if (i > 0 && i < pts.length - 1 && (p.kind === 'start' || p.kind === 'finish')) errors.push(`point-${i}-end-inside`);
    });
  }
  if (rec.signposts != null) {
    if (!Array.isArray(rec.signposts)) errors.push('signposts');
    else rec.signposts.forEach((s, i) => { if (!SIGN_KINDS.includes(s.kind) || !Number.isFinite(s.x) || !Number.isFinite(s.y)) errors.push(`signpost-${i}`); });
  }
  if (errors.length === 0 && rec.frame === 'daggerfall' && !tierHolds(rec.tier, courseKm(pts))) errors.push('tier-length');
  if (errors.length) return { ok: false, errors, course: null, why: 'invalid' };
  return { ok: true, errors, course: /** @type {CourseRecord} */ (rec), why: null };
}

/** The gates in course order: each gate point with its hold, the finish last (its hold the tunable). @param {CourseRecord} c */
export function gatesOf(c) {
  const out = [];
  c.points.forEach((p, i) => {
    if (p.kind === 'gate') out.push({ at: i, hold_min: p.hold_min ?? 0, km: courseKm(c.points.slice(0, i + 1)), finish: false });
    else if (p.kind === 'finish') out.push({ at: i, hold_min: tune('endurance.gate.FINISH_HOLD_MIN'), km: courseKm(c.points.slice(0, i + 1)), finish: true });
  });
  return out;
}

/** The legs between gates (a loop each): their km, the hold after, the ground and heat the points name. @param {CourseRecord} c */
export function loopsOf(c) {
  const gates = gatesOf(c);
  const out = [];
  let from = 0, fromKm = 0;
  for (const g of gates) {
    const pts = c.points.slice(from, g.at + 1);
    const first = c.points[from];
    out.push({ from, to: g.at, km: g.km - fromKm, hold_min: g.hold_min, finish: g.finish, ground: first.ground ?? 'turf', terrain: first.terrain ?? first.ground ?? 'turf', heat_c: first.heat_c ?? 20, grade_deg: first.grade_deg ?? 0, points: pts.length });
    from = g.at; fromKm = g.km;
  }
  return out;
}

/** The signpost placer: one at every junction where the route turns by JUNCTION_TURN_DEG, one every SIGN_EVERY_M of the tier, one at each gate and the finish. The same law the editor runs; a record whose `signposts` were dragged keeps them (signpostsOf). @param {CourseRecord} c */
export function autoSignposts(c) {
  /** @type {Signpost[]} */
  const out = [];
  const pts = c.points, legs = legKms(pts), total = courseKm(pts);
  const text = (kind, km, i) => kind === 'finish' ? `${c.name} - finish` : kind === 'gate' ? `${c.name} - gate ${i}` : kind === 'turn' ? `${c.name} -> ${km.toFixed(1)} km` : `${c.name} ${km.toFixed(1)} km`;
  let km = 0, gate = 0;
  for (let i = 1; i < pts.length; i++) {
    km += legs[i - 1];
    const p = pts[i];
    if (p.kind === 'finish') { out.push({ x: p.x, y: p.y, leg: i - 1, km, kind: 'finish', heading_deg: headingDeg(pts[i - 1], p), text: text('finish', km, 0) }); continue; }
    if (p.kind === 'gate') { gate++; out.push({ x: p.x, y: p.y, leg: i - 1, km, kind: 'gate', heading_deg: headingDeg(p, pts[i + 1]), text: text('gate', km, gate) }); continue; }
    if (turnDeg(pts[i - 1], p, pts[i + 1]) >= tune('endurance.course.JUNCTION_TURN_DEG')) out.push({ x: p.x, y: p.y, leg: i, km, kind: 'turn', heading_deg: headingDeg(p, pts[i + 1]), text: text('turn', km, 0) });
  }
  const everyM = tune(`endurance.course.SIGN_EVERY_M.${c.tier}`);
  if (everyM > 0) {
    for (let at = everyM / 1000; at < total; at += everyM / 1000) {
      const near = out.some((s) => Math.abs(s.km - at) < everyM / 2000);
      if (near) continue;
      const p = pointAlong(pts, at);
      out.push({ x: p.x, y: p.y, leg: p.leg, km: at, kind: 'interval', heading_deg: p.heading_deg, text: text('interval', at, 0) });
    }
  }
  out.sort((a, b) => a.km - b.km || SIGN_KINDS.indexOf(a.kind) - SIGN_KINDS.indexOf(b.kind));
  return out;
}

/** One law, two placers: the record's own signposts (the editor's dragged set) when it carries any, the placer's else. @param {CourseRecord} c */
export const signpostsOf = (c) => (c.signposts && c.signposts.length ? c.signposts : autoSignposts(c));

/** Kilometres a signpost is read at: the base scaled by Wayfinding. */
export const signSightKm = (wayfinding) => tune('endurance.course.SIGN_SIGHT_KM') * (1 + Math.min(100, Math.max(0, wayfinding ?? 0)) / 100 * tune('endurance.course.SIGHT_WAYFINDING_MULT'));

/** The nearest point of the route to `pos`, as km off it, the leg and how far along the course. @param {CoursePoint[]} points @param {{x:number,y:number}} pos */
export function nearestOnRoute(points, pos) {
  let best = { offKm: Infinity, leg: 0, alongKm: 0 };
  const legs = legKms(points);
  let before = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? Math.min(1, Math.max(0, ((pos.x - a.x) * dx + (pos.y - a.y) * dy) / l2)) : 0;
    const px = a.x + dx * t, py = a.y + dy * t;
    const off = Math.hypot(pos.x - px, pos.y - py) * pixelKm();
    if (off < best.offKm) best = { offKm: off, leg: i - 1, alongKm: before + legs[i - 1] * t };
    before += legs[i - 1];
  }
  return best;
}

/** Off course: past the tier's tolerance (an unmarked tier is never off - it only costs kilometres); a skipped gate disqualifies. @param {CourseRecord} c @param {{x:number,y:number}} pos @param {{ gatesPassed?: number, gateReached?: number }} [r] */
export function offCourse(c, pos, r = {}) {
  const n = nearestOnRoute(c.points, pos);
  const tol = tune(`endurance.course.OFF_COURSE_KM.${c.tier}`);
  const skipped = (r.gateReached ?? 0) > (r.gatesPassed ?? 0);
  return { off: tol > 0 && n.offKm > tol, offKm: n.offKm, toleranceKm: tol, leg: n.leg, alongKm: n.alongKm, costKm: n.offKm * tune('endurance.course.WRONG_TURN_MULT'), disqualified: skipped, why: skipped ? 'skipped-gate' : tol > 0 && n.offKm > tol ? 'off-course' : null };
}
