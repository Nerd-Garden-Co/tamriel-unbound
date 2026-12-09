// @ts-check
// REGION BOSSES B3: WHAT THE RING'S FLOOR SHOWS of every RB_ATTACKS shape (net/regionBoss/rbMechanics.js) - the gate's
// telegraph pass (render/gate/gateTelegraph.js, its floor one disc of RB_RING_R about the ring's centre) for the shapes
// cast from the body: the heavy's cone, the charge's and the line's lanes, the slam's disc, the donut's and the
// signature's rings, the leap's landing; the foe telegraph pass (render/foeTelegraph.js - one quad at a mark's feet,
// a technique's own numbers) for the shapes laid on PLAYERS: the circles, the stack's one disc, the spread's many, the
// buster's. The body's mark under its feet, the burning ground after the circles, and the slam's push as the motor
// takes it. Pure where it can be; the driver holds the two passes.
import { TELEGRAPH_KIND, TELEGRAPH_EDGE, TELEGRAPH_EDGE_DAGON, TELEGRAPH_STYLE, TELEGRAPH_POOL, TELEGRAPH_FLASH_MS, TELEGRAPH_POINTS_MAX, GateTelegraphRenderer, markShape, poolShapes, telegraphStyle } from '../gate/gateTelegraph.js';
import { FoeTelegraphPass } from '../foeTelegraph.js';
import { WARD_COLOR } from '../../world/gate/gateBoss.js';
import { BLOW_PUSH_DECAY } from '../../player/motor.js';
import { RB_ATTACKS, RB_ATTACK_BY_ID, rbWindupOf } from '../../net/regionBoss/rbMechanics.js';
import { rbAttackOf, rbTelegraphAt, rbChargeHead } from '../../net/regionBoss/rbStrike.js';
import { RB_RING_R } from '../../net/regionBoss/rbLaw.js';

/** The ring as the gate pass's floor: one disc, its centre the frame's origin. */
export const RB_TELEGRAPH_FLOOR = Object.freeze({ r: RB_RING_R, courts: Object.freeze([Object.freeze([0, 0])]) });
/** Each mechanic's colour on the floor (render-only): the beasts' blows in the gate's embers, the raid marks apart -
 *  the stack's gathering gold, the spread's scattering violet, the buster's executioner red, the ruin's fire. */
export const RB_TELEGRAPH_COLORS = Object.freeze({
  heavy: Object.freeze([1.0, 0.3, 0.12]), charge: Object.freeze([1.0, 0.16, 0.08]), slam: Object.freeze([1.0, 0.52, 0.1]), line: Object.freeze([1.0, 0.36, 0.2]),
  donut: Object.freeze([1.0, 0.8, 0.28]), circles: Object.freeze([1.0, 0.64, 0.14]), stack: Object.freeze([1.0, 0.84, 0.3]), spread: Object.freeze([0.78, 0.42, 1.0]),
  buster: Object.freeze([0.95, 0.08, 0.1]), drink: Object.freeze([0.4, 0.9, 0.5]), sig: Object.freeze([1.0, 0.9, 0.5]), leap: Object.freeze([1.0, 0.46, 0.12]),
});
/** The body's mark: the ring's gold (ui/regionBoss/rbMapMark.js MARK_INK) as a colour, the ward's gold while it stands. */
export const RB_MARK_COLOR = Object.freeze([0.78, 0.64, 0.23]);
/** A mark on a player's feet: its wind-up's last stretch brightens as a foe's blow does (render/foeTelegraph.js nowShare). */
export const RB_MARK_NEAR_FLOOR = 0.35;
/** The marks laid on players are drawn in the shapes the foe pass has: a disc at the mark's own point. */
const PLAYER_MARKED = new Set([RB_ATTACKS.circles, RB_ATTACKS.stack, RB_ATTACKS.spread, RB_ATTACKS.buster]);

const clamp01 = (v) => Math.max(0, Math.min(1, v));
/** The grain the floor draws a mechanic in: its element's (the circles burn in the boss's), the gate's weight otherwise. */
export const rbTelegraphStyleOf = (A, el = null) => telegraphStyle(A, { atk: { [A.key]: { el: A.el === 'fire' && el ? el : A.el } } });
const shapeOf = (kind, body, o) => ({
  kind, origin: [0, 0], yaw: 0, r: 0, halfArc: 0, body, end: [0, 0], halfW: 0, r0: 0, r1: 0, points: [], n: 0,
  t: 1, flash: 0, alpha: 1, color: RB_TELEGRAPH_COLORS.heavy, edge: TELEGRAPH_EDGE, court: 0, style: TELEGRAPH_STYLE.weight,
  since: 0, span: 1, after: -1, runS: 0, pool: TELEGRAPH_POOL.blow, ...o,
});

/** The wind-up's clock for a word: its share, the flash from the landing, the fade after its span - null once gone. */
function clockOf(atk, s, now) {
  const A = rbAttackOf(atk);
  const tel = A ? rbTelegraphAt(atk, s.phase, now, s.enr) : null;
  if (!A || !tel) return null;
  const span = Math.max(A.active, 1);
  if (tel.since >= span + TELEGRAPH_FLASH_MS) return null;
  const w = rbWindupOf(A, s.phase, s.enr);
  return { A, t: tel.t, flash: tel.since >= 0 ? 1 : 0, alpha: tel.since > span ? clamp01(1 - (tel.since - span) / TELEGRAPH_FLASH_MS) : 1, since: Math.max(0, (now - (atk.at - w)) / 1000), span: Math.max(0.001, w / 1000), after: tel.since >= 0 ? tel.since / 1000 : -1, runS: A === RB_ATTACKS.charge ? span / 1000 : 0 };
}

/**
 * THE GATE PASS'S SHAPES for the word in flight (the ring's frame), pushed onto `out`: the body-cast ones. A charge's
 * lane follows its head down the lane (`runS`); the leap's disc stands at its point. Pure.
 * @param {any} atk @param {{phase: number, enr: number, el: string|null, body: {r: number}}} s @param {number} now @param {any[]} [out]
 */
export function rbTelegraphShapes(atk, s, now, out = []) {
  const c = atk ? clockOf(atk, s, now) : null;
  if (!c) return out;
  const { A } = c;
  if (PLAYER_MARKED.has(A) || A.shape === 'none') return out;
  const body = s.body?.r ?? 1.5;
  const common = { origin: [atk.x, atk.z], yaw: atk.yw, t: c.t, flash: c.flash, alpha: c.alpha, since: c.since, span: c.span, after: c.after, runS: c.runS, color: RB_TELEGRAPH_COLORS[A.key] ?? RB_TELEGRAPH_COLORS.heavy, style: rbTelegraphStyleOf(A, s.el), edge: A === RB_ATTACKS.sig ? TELEGRAPH_EDGE_DAGON : TELEGRAPH_EDGE };
  switch (A.shape) {
    case 'cone': out.push(shapeOf(TELEGRAPH_KIND.cone, body, { ...common, r: A.r, halfArc: ((A.arc ?? 0) / 2) * (Math.PI / 180) })); break;
    case 'lane': { const e = atk.tg?.[0] ?? [atk.x, atk.z]; out.push(shapeOf(TELEGRAPH_KIND.lane, body, { ...common, end: [e[0], e[1]], halfW: Math.max((A.width ?? 0) / 2, body) })); break; }
    case 'disc':
      if (A.aim === 'self') out.push(shapeOf(TELEGRAPH_KIND.disc, body, { ...common, r: A.r }));
      else { const p = atk.tg?.[0]; if (p) out.push(shapeOf(TELEGRAPH_KIND.discs, body, { ...common, r: A.r, points: [[p[0], p[1]]] })); }
      break;
    case 'ring': out.push(shapeOf(TELEGRAPH_KIND.ring, body, { ...common, r0: A.r0, r1: A.r1 })); break;
    default: break;
  }
  return out;
}

/**
 * THE MARKS ON PLAYERS, for the foe telegraph pass: one disc per spot of a circles/stack/spread/buster word - the
 * stack's and the buster's at the marked body's CURRENT feet (`spots`, the host's peers), the rest at the word's own.
 * Each `{ blow, phase, nearFloor }` in the pass's own shape (a technique blow: its numbers its own). `groundAt(x, z)`
 * the floor under a spot in the scene; `centre` the ring's in the scene. Pure.
 * @param {any} atk @param {{phase: number, enr: number}} s @param {number} now @param {number[][]|null} spots
 * @param {(x: number, z: number) => number} groundAt @param {number[]} centre @param {any[]} [out]
 */
export function rbFoeMarks(atk, s, now, spots, groundAt, centre, out = []) {
  const c = atk ? clockOf(atk, s, now) : null;
  if (!c || !PLAYER_MARKED.has(c.A)) return out;
  const { A } = c;
  const at = (Array.isArray(spots) && spots.length && c.flash === 0 ? spots : atk.tg ?? []).slice(0, TELEGRAPH_POINTS_MAX);
  const land = atk.at, start = atk.at - rbWindupOf(A, s.phase, s.enr);
  for (const p of at) {
    const x = centre[0] + p[0], z = centre[2] + p[1];
    out.push({
      blow: { kind: 'slam', technique: true, r: A.r, ahead: 0, origin: [x, groundAt(x, z), z], yaw: 0, color: RB_TELEGRAPH_COLORS[A.key], start, land, guard: A === RB_ATTACKS.buster ? 'iron' : null },
      phase: { t: c.t, flash: c.flash * c.alpha, cut: 0, shatter: 0 }, nearFloor: RB_MARK_NEAR_FLOOR,
    });
  }
  return out;
}

/** The body's mark on the floor: where it stands and faces, the ward's gold while warded. `at` the ring's frame. */
export const rbMarkShape = (at, yaw, warded, bodyR) => markShape(at, yaw, warded ? WARD_COLOR : RB_MARK_COLOR, bodyR);
/** The burning ground after the circles (net/regionBoss/rbStrike.js rbLandingPools), in the boss's element's grain. */
export function rbPoolShapes(pools, now, el = 'fire') {
  return poolShapes(pools, now, RB_TELEGRAPH_COLORS.circles, TELEGRAPH_STYLE[el] ?? TELEGRAPH_STYLE.fire);
}
/** The slam's push as the motor takes it (player/motor.js blowPush, decaying at BLOW_PUSH_DECAY): the speed that
 *  carries a body `m` metres before the decay stops it - the distance is the law, the motor's decay the span. */
export const rbPushVelocity = (m, decay = BLOW_PUSH_DECAY) => Math.sqrt(2 * Math.max(0, decay) * Math.max(0, m));
/** The charge's head this frame, for the host's sweep and the pass's run. */
export { rbChargeHead, RB_ATTACK_BY_ID };

/**
 * The driver: the two passes built lazily (a pass that will not build costs the marks, never the game), the frame's
 * shapes kept, drawn in the exterior's world pass over the ring laid at `centre` (the scene's).
 * @param {{ gl?: any }} deps
 */
export function createRbTelegraph({ gl = null } = {}) {
  let gate = null, foe = null, tried = false;
  let shapes = [], marks = [];
  const build = () => {
    if (tried || !gl) return;
    tried = true;
    try { gate = new GateTelegraphRenderer(gl); } catch (e) { console.warn('[rboss] the telegraph would not build', e?.message ?? e); gate = null; }
    try { foe = new FoeTelegraphPass(gl); } catch (e) { console.warn('[rboss] the marks would not build', e?.message ?? e); foe = null; }
  };
  return {
    /** The frame's shapes: the body's mark, the word in flight, the burning ground; the marks on players. */
    frame(s, now, { spots = null, groundAt = () => 0, centre = [0, 0, 0], pools = [], at = [s.x, s.z] } = {}) {
      const out = [];
      if (s && s.g !== null && !s.fell) {
        out.push(rbMarkShape(at, s.yaw, now < s.shieldUntil, s.body?.r ?? 1.5));
        rbTelegraphShapes(s.atk, s, now, out);
      }
      for (const p of rbPoolShapes(pools, now, s?.el ?? 'fire')) out.push(p);
      shapes = out;
      marks = s && s.g !== null && !s.fell ? rbFoeMarks(s.atk, s, now, spots, groundAt, centre, []) : [];
      return shapes.length + marks.length;
    },
    shapes: () => shapes,
    marks: () => marks,
    warm: build,
    /** Answers whether anything drew (the host marks the renderer's foreign pass). */
    drawPass(proj, view, eye, seconds, fog = null, centre = [0, 0, 0], { contrast = undefined, snowRise = 0 } = {}) {
      if (!shapes.length && !marks.length) return false;
      build();
      let drew = false;
      if (gate) for (const sh of shapes) { gate.draw(sh, proj, view, eye, seconds, fog, centre, null, RB_TELEGRAPH_FLOOR); drew = drew || gate.drawn > 0; }
      if (foe && marks.length) drew = (foe.draw(marks, proj, view, fog, contrast === undefined ? { snowRise } : { contrast, snowRise }) > 0) || drew;
      return drew;
    },
    leave() { shapes = []; marks = []; },
  };
}
