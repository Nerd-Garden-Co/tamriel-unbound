// Pure: no GL, no scene. The mod's pictures are the dungeon's own (a plate wears the floor under the trap, iron or
// wooden parts the wall beside it); the port has no tint and makes no new art. A hidden trap hides only its trigger,
// as Trap.ShowTrigger does.
import { KIND, BOULDER_STATE } from '../../systems/dungeon/traps/rules.js';
import { add, sub, scale, norm, cross, lookFrame, pose, toWorld, IDENTITY, UP, DOWN } from '../../systems/dungeon/traps/vec.js';
import { PLATE_SIZE, SHOT_HEIGHT } from '../../systems/dungeon/traps/floor.js';
import { CRUSHER_SIZE, LOG_RADIUS } from '../../systems/dungeon/traps/fits.js';
import { CRUSHER_THICKNESS, crusherPillar } from '../../systems/dungeon/traps/moving.js';
import { GAS_VENT_SIZE, SPIKE_HEIGHT } from '../../systems/dungeon/traps/plates.js';
import { SPEAR_HOLES } from '../../systems/dungeon/traps/shooters.js';
import { RADIUS as BOULDER_RADIUS } from '../../systems/dungeon/traps/runs.js';
import { SLAB, slabSize, wallSlabs, CEILING_STATE } from '../../systems/dungeon/traps/ceilings.js';

export const FLOOR = 'floor', WALL = 'wall', BILLBOARD = 'billboard';
const PLATE_THICKNESS = 0.03, SLOT = [0.3, 0.08, 0.03], DART_SLOT = [0.06, 0.06, 0.03];
const JAW_LENGTH = 0.62, JAW_WIDTH = 0.2, JAW_TURN = 80, TEETH = 6;
// FindWall's own reach (floor.js findWall): the wall a part takes its picture from is one a shot could come from.
const WALL_REACH = 9;

const turn = (axis, deg) => {
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
  if (axis === 'x') return { right: [1, 0, 0], up: [0, c, s], forward: [0, -s, c] };
  if (axis === 'y') return { right: [c, 0, -s], up: [0, 1, 0], forward: [s, 0, c] };
  return { right: [c, s, 0], up: [-s, c, 0], forward: [0, 0, 1] };
};
/** Quaternion.LookRotation(forward, up) as a frame. */
const lookUp = (forward, up) => { const fw = norm(forward), right = norm(cross(up, fw)); return { right, up: cross(fw, right), forward: fw }; };
/** Transform.Rotate(axis, deg, Space.World) as a frame (Rodrigues). */
function aroundAxis(axis, deg) {
  const k = norm(axis), a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const r = (v) => { const kv = k[0] * v[0] + k[1] * v[1] + k[2] * v[2], kx = cross(k, v); return [0, 1, 2].map((i) => v[i] * c + kx[i] * s + k[i] * kv * (1 - c)); };
  return { right: r([1, 0, 0]), up: r([0, 1, 0]), forward: r([0, 0, 1]) };
}
const dirIn = (f, v) => add(add(scale(f.right, v[0]), scale(f.up, v[1])), scale(f.forward, v[2]));
const then = (f, g) => ({ right: dirIn(f, g.right), up: dirIn(f, g.up), forward: dirIn(f, g.forward) });

const at = (center, f, size) => ({ center, f, size });

export function fixtureMatrix(p, out = new Float32Array(16)) {
  const { center, f, size } = p;
  out.set([f.right[0] * size[0], f.right[1] * size[0], f.right[2] * size[0], 0, f.up[0] * size[1], f.up[1] * size[1], f.up[2] * size[1], 0,
    f.forward[0] * size[2], f.forward[1] * size[2], f.forward[2] * size[2], 0, center[0], center[1], center[2], 1]);
  return out;
}

const part = (name, shape, cls, place, { trigger = false, on = () => true } = {}) => ({ name, shape, cls, place, trigger, on });

/** Trap.SetupPlate. */
const plate = () => part('plate', 'box', FLOOR, (t) => at(add(t.at, [0, PLATE_THICKNESS / 2, 0]), IDENTITY, [PLATE_SIZE, PLATE_THICKNESS, PLATE_SIZE]), { trigger: true });

const slot = (size) => part('slot', 'box', WALL, (t) => at(add(t.wallPoint, scale(norm(t.direction), 0.01)), lookFrame(t.direction), size));

function spikesParts() {
  return [
    part('holes', 'holes', FLOOR, (t) => at(add(t.at, [0, 0.004, 0]), IDENTITY, [1, 1, 1]), { trigger: true }),
    part('spikes', 'spikes', WALL, (t, s) => at(add(t.at, [0, s.spikesY, 0]), IDENTITY, [1, 1, 1]), { on: (t, s) => s.spikesShown }),
  ];
}

function bladeParts() {
  const swing = (t, s) => pose(t.swingDirection, s.angle);
  return [
    part('mount', 'box', WALL, (t) => at(sub(t.pivot, [0, 0.05, 0]), IDENTITY, [0.3, 0.1, 0.3])),
    part('arm', 'box', WALL, (t, s) => at(toWorld(swing(t, s), t.pivot, [0, -t.armLength / 2, 0]), swing(t, s), [0.07, t.armLength, 0.07])),
    part('blade', 'blade', WALL, (t, s) => at(toWorld(swing(t, s), t.pivot, [0, -t.armLength, 0]), swing(t, s), [1, 1, 1])),
  ];
}

function crusherParts() {
  return [
    part('platform', 'box', FLOOR, (t, s) => at([t.at[0], s.top - CRUSHER_THICKNESS / 2, t.at[2]], IDENTITY, [CRUSHER_SIZE, CRUSHER_THICKNESS, CRUSHER_SIZE]), { trigger: true }),
    part('pillar', 'box', WALL, (t, s) => { const h = crusherPillar({ ...t, top: s.top }).height; return at([t.at[0], t.floorY + h / 2, t.at[2]], IDENTITY, [0.8, h, 0.8]); }, { on: (t, s) => crusherPillar({ ...t, top: s.top }).raised }),
  ];
}

function logParts() {
  const swing = (t, s) => pose(t.swingDirection, s.angle);
  const chain = (side) => part(`chain${side < 0 ? 0 : 1}`, 'box', WALL, (t, s) => at(toWorld(swing(t, s), t.pivot, [0, -t.armLength / 2, side * 0.35 * t.logLength]), swing(t, s), [0.04, t.armLength, 0.04]));
  return [
    plate(),
    part('beam', 'box', WALL, (t) => at(sub(t.pivot, [0, 0.05, 0]), pose(t.swingDirection, 0), [0.12, 0.1, t.logLength])),
    chain(-1), chain(1),
    part('log', 'cyl', WALL, (t, s) => at(toWorld(swing(t, s), t.pivot, [0, -t.armLength, 0]), then(swing(t, s), turn('x', 90)), [LOG_RADIUS * 2, t.logLength / 2, LOG_RADIUS * 2])),
  ];
}

function glyphParts() {
  return [part('glyph', 'quad', FLOOR, (t) => at(add(t.at, [0, 0.006, 0]), turn('x', 90), [PLATE_SIZE, PLATE_SIZE, 1]), { trigger: true })];
}

function gasParts() {
  const half = GAS_VENT_SIZE / 2;
  const out = [part('pit', 'quad', FLOOR, (t) => at(add(t.at, [0, 0.004, 0]), turn('x', 90), [GAS_VENT_SIZE - 0.1, GAS_VENT_SIZE - 0.1, 1]), { trigger: true })];
  [[0, half], [0, -half], [half, 0], [-half, 0]].forEach(([x, z], i) => out.push(part(`frame${i}`, 'box', WALL, (t) => at(add(t.at, [x, 0.02, z]), IDENTITY, i < 2 ? [GAS_VENT_SIZE + 0.08, 0.04, 0.08] : [0.08, 0.04, GAS_VENT_SIZE + 0.08]), { trigger: true })));
  for (let i = 0; i < 6; i++) out.push(part(`slat${i}`, 'box', WALL, (t) => at(add(t.at, [-half + (i + 1) * GAS_VENT_SIZE / 7, 0.015, 0]), IDENTITY, [0.05, 0.03, GAS_VENT_SIZE - 0.04]), { trigger: true }));
  return out;
}

function bearParts() {
  const out = [part('pan', 'cyl', WALL, (t) => at(add(t.at, [0, 0.012, 0]), IDENTITY, [0.16, 0.01, 0.16]), { trigger: true })];
  for (const side of [1, -1]) {
    const hinge = (s) => turn('x', -side * JAW_TURN * s.jawsShut);
    const hingeAt = (t) => add(t.at, [0, 0.02, 0]);
    out.push(part(`jaw${side > 0 ? 0 : 1}`, 'box', WALL, (t, s) => at(toWorld(hinge(s), hingeAt(t), [0, 0, side * JAW_WIDTH]), hinge(s), [JAW_LENGTH, 0.025, 0.035]), { trigger: true }));
    for (let i = 0; i < TEETH; i++) {
      const local = [-JAW_LENGTH / 2 + 0.06 + i * (JAW_LENGTH - 0.12) / 5, 0.045, side * JAW_WIDTH];
      out.push(part(`tooth${side > 0 ? 0 : 1}${i}`, 'box', WALL, (t, s) => at(toWorld(hinge(s), hingeAt(t), local), then(hinge(s), turn('y', 45)), [0.025, 0.07, 0.025]), { trigger: true }));
    }
  }
  return out;
}

function netParts() {
  return [
    part('wire', 'box', WALL, (t) => at(add(t.at, [0, 0.15, 0]), IDENTITY, t.alongX ? [PLATE_SIZE, 0.01, 0.01] : [0.01, 0.01, PLATE_SIZE]), { trigger: true, on: (t) => !t.dropped && !t.disarmed }),
    part('net', 'net', WALL, (t) => at(add(t.at, [0, 0.04, 0]), IDENTITY, [1, 1, 1]), { on: (t, s) => s.netShown }),
  ];
}

function flameParts() {
  return [
    plate(),
    part('soot', 'quad', WALL, (t) => at(add(t.wallPoint, scale(t.direction, 0.01)), lookFrame(scale(t.direction, -1)), [0.6, 0.5, 1])),
    part('nozzle', 'cyl', WALL, (t) => at(add(t.wallPoint, scale(t.direction, 0.06)), then(lookFrame(t.direction), turn('x', 90)), [0.12, 0.06, 0.12])),
  ];
}

function spearParts() {
  const side = (t) => cross(UP, t.direction);
  const hole = (t, h) => add(add(t.wallPoint, scale(side(t), h[0])), [0, h[1], 0]);
  // Built fully out (tips the reach from the wall), then the bundle rides from home to the wall and back.
  const shift = (t, s) => scale(t.direction, -(1 - s.spearsK) * (t.reach + 0.1));
  const out = [plate()];
  SPEAR_HOLES.forEach((h, i) => {
    out.push(part(`hole${i}`, 'quad', WALL, (t) => at(add(hole(t, h), scale(t.direction, 0.01)), lookFrame(scale(t.direction, -1)), [0.1, 0.1, 0.1])));
    out.push(part(`shaft${i}`, 'cyl', WALL, (t, s) => at(add(add(hole(t, h), scale(t.direction, t.reach / 2 - 0.1)), shift(t, s)), then(lookFrame(t.direction), turn('x', 90)), [0.08, t.reach / 2, 0.08]), { on: (t, s) => s.spearsShown }));
    out.push(part(`tip${i}`, 'box', WALL, (t, s) => at(add(add(hole(t, h), scale(t.direction, t.reach - 0.05)), shift(t, s)), then(lookFrame(t.direction), turn('z', 45)), [0.12, 0.12, 0.32]), { on: (t, s) => s.spearsShown }));
  });
  return out;
}

function leverParts() {
  const face = (t) => lookFrame(scale(t.switchNormal, -1));
  const base = (t) => add(t.switchPoint, scale(t.switchNormal, 0.02));
  return [
    part('switchPlate', 'box', WALL, (t) => at(base(t), face(t), [0.1, 0.15, 0.02]), { on: (t) => !!t.hasSwitch }),
    part('switchLever', 'box', WALL, (t) => at(toWorld(face(t), base(t), [0, 0.03, -0.05]), then(face(t), turn('x', -30)), [0.025, 0.025, 0.09]), { on: (t) => !!t.hasSwitch }),
  ];
}

function ceilingParts() {
  const frame = (t) => ({ right: t.room.axisX, up: UP, forward: t.room.axisZ });
  return [
    part('slab', 'box', FLOOR, (t, s) => at([t.room.center[0], s.slabY, t.room.center[2]], frame(t), slabSize(t.room))),
    part('ceilingSpikes', (t) => `spikeGrid:${t.room.halfX - 0.15}:${t.room.halfZ - 0.15}`, WALL, (t, s) => at([t.room.center[0], s.slabY, t.room.center[2]], frame(t), [1, 1, 1]), { on: (t, s) => s.spikesShown }),
    ...leverParts(),
  ];
}

function wallsParts() {
  const frame = (t) => lookFrame(t.moveAxis);
  const out = [];
  [0, 1].forEach((i) => {
    const sgn = i === 0 ? 1 : -1;
    out.push(part(`wall${i}`, 'box', WALL, (t, s) => at(wallSlabs({ ...t, d: s.d })[i], frame(t), [t.halfSide * 2 - 0.08, t.wallHeight, SLAB])));
    out.push(part(`wallSpikes${i}`, (t) => `spikeGrid:${t.halfSide - 0.2}:${t.wallHeight / 2 - 0.25}`, WALL, (t, s) => at(wallSlabs({ ...t, d: s.d })[i], lookUp(UP, scale(t.moveAxis, sgn)), [1, 1, 1]), { on: (t, s) => s.spikesShown }));
  });
  return [...out, ...leverParts()];
}

function boulderParts() {
  const side = (t) => cross(UP, t.run.direction);
  return [
    part('ball', 'sphere', WALL, (t, s) => at(s.ball, then(aroundAxis(side(t), s.spin), then(turn('y', t.ballTilt[1]), turn('x', t.ballTilt[0]))), [BOULDER_RADIUS * 2, BOULDER_RADIUS * 2, BOULDER_RADIUS * 2]), { on: (t) => t.state !== BOULDER_STATE.Broken }),
    part('strand', 'box', WALL, (t) => at(t.wireMiddle, lookFrame(side(t)), [0.015, 0.015, t.wireLength]), { trigger: true, on: (t) => t.state === BOULDER_STATE.Waiting }),
    ...[-1, 1].map((sg, i) => part(`peg${i}`, 'box', WALL, (t) => at(add(t.wireMiddle, scale(side(t), sg * (t.wireLength / 2 - 0.03))), lookFrame(side(t)), [0.06, 0.06, 0.06]), { trigger: true, on: (t) => t.state === BOULDER_STATE.Waiting })),
  ];
}

function doorParts() {
  return [0, 1].map((i) => part(`doorWire${i}`, 'box', WALL, (t) => {
    const w = t.wires[i];
    return at(w.at, IDENTITY, t.thinX ? [0.01, 0.01, w.length] : [w.length, 0.01, 0.01]);
  }, { trigger: true, on: (t) => !t.disarmed }));
}

const PARTS = {
  [KIND.Spikes]: spikesParts, [KIND.Arrows]: () => [plate(), slot(SLOT)], [KIND.Dart]: () => [plate(), slot(DART_SLOT)],
  [KIND.Blade]: bladeParts, [KIND.Crusher]: crusherParts, [KIND.Rockfall]: () => [plate()], [KIND.Log]: logParts,
  [KIND.Glyph]: glyphParts, [KIND.Gas]: gasParts, [KIND.BearTrap]: bearParts, [KIND.Alarm]: () => [plate()],
  [KIND.Net]: netParts, [KIND.FlameJet]: flameParts, [KIND.SpearWall]: spearParts,
  [KIND.SquareCeiling]: ceilingParts, [KIND.RectCeiling]: ceilingParts, [KIND.ClosingWalls]: wallsParts,
  [KIND.Boulder]: boulderParts, [KIND.TrappedDoor]: doorParts,
  [KIND.Chest]: () => [],
};

// The chest stands on the dungeon's own treasure pile, whose flat the level already draws: its class is that billboard.
export function kindClasses(kind) {
  if (kind === KIND.Chest) return [BILLBOARD];
  return [...new Set((PARTS[kind]?.() ?? []).map((p) => p.cls))].sort();
}

export function layState(trap) {
  return {
    spikesY: -SPIKE_HEIGHT, spikesShown: false, jawsShut: trap.shut ? 1 : 0, spearsK: 0, spearsShown: false,
    angle: trap.kind === KIND.Blade ? 0 : trap.angle ?? 0, top: trap.top ?? 0, ball: trap.ball ? [...trap.ball] : null, spin: 0,
    slabY: trap.slabY ?? 0, d: trap.d ?? 0, netShown: !!trap.dropped, netY: trap.y ?? 0,
    texture: {}, lit: {}, glint: false, tweens: [],
  };
}

export function trapFixture(trap) {
  const parts = (PARTS[trap.kind]?.() ?? []).map((p) => ({ ...p }));
  const s = layState(trap);
  if (trap.kind === KIND.SquareCeiling || trap.kind === KIND.RectCeiling || trap.kind === KIND.ClosingWalls) s.spikesShown = trap.state === CEILING_STATE.Moving;
  return { seed: trap.seed, kind: trap.kind, trap, parts, state: s };
}

// Trap.ShowTrigger: noticing shows the trigger renderers only.
export const partShown = (fix, p) => !!p.on(fix.trap, fix.state) && (!p.trigger || !!fix.trap.detected);

export const placeParts = (fix) => fix.parts.map((p) => p.place(fix.trap, fix.state));

export function pictureRays(trap) {
  const spot = trap.kind === KIND.Boulder ? trap.run.top : trap.at;
  const floor = { origin: add(spot, [0, 0.5, 0]), dir: DOWN, max: 6 };
  if (trap.wallPoint && trap.direction) {
    const to = sub([trap.wallPoint[0], trap.at[1] + SHOT_HEIGHT, trap.wallPoint[2]], add(trap.at, [0, SHOT_HEIGHT, 0]));
    return { floor, walls: [{ origin: add(trap.at, [0, SHOT_HEIGHT, 0]), dir: norm(to), max: WALL_REACH }] };
  }
  if (trap.kind === KIND.Boulder) return { floor, walls: [{ origin: add(trap.run.top, UP), dir: norm(cross(UP, trap.run.direction)), max: 3 }] };
  const f = trap.frame3 ?? trap.frame ?? IDENTITY;
  const fw = f.forward ?? [0, 0, 1], rt = f.right ?? [1, 0, 0];
  const origin = add(spot, [0, SHOT_HEIGHT, 0]);
  return { floor, walls: [fw, rt, scale(fw, -1), scale(rt, -1)].map((dir) => ({ origin, dir, max: WALL_REACH })) };
}

// No wall in reach (a plate in a wide hall): the mod would still need a material, and the floor's is the one it has.
export function fixturePictures(trap, ray) {
  const rays = pictureRays(trap);
  const f = ray(rays.floor.origin, rays.floor.dir, rays.floor.max);
  let best = null;
  for (const w of rays.walls) {
    const h = ray(w.origin, w.dir, w.max);
    if (h?.material != null && Math.abs(h.normal?.[1] ?? 0) < 0.5 && (!best || h.distance < best.distance)) best = h;
  }
  const floor = f?.material ?? null;
  return { [FLOOR]: floor, [WALL]: best?.material ?? floor };
}

const TWEEN_ENDS = { home: 0, wall: 1 };

export function applyPartEvent(fix, e) {
  const s = fix.state;
  if (e.show === 'spikes') s.spikesShown = true;
  else if (e.show === 'spears') s.spearsShown = true;
  if (e.hide === 'spikes') s.spikesShown = false;
  else if (e.hide === 'spears') s.spearsShown = false;
  if (e.move) {
    const [name, from, to, seconds] = e.move;
    const key = name === 'spikes' ? 'spikesY' : name === 'jaws' ? 'jawsShut' : name === 'spears' ? 'spearsK' : null;
    if (key) {
      const a = TWEEN_ENDS[from] ?? from, b = TWEEN_ENDS[to] ?? to;
      s.tweens = s.tweens.filter((w) => w.key !== key);
      s.tweens.push({ key, from: a, to: b, seconds, t: 0 });
      s[key] = a;
    }
  }
  if (e.texture) s.texture[e.texture[0]] = e.texture[1];
  if (e.light) s.lit[e.light] = true;
  if (e.unlight) s.lit[e.unlight] = false;
  if (e.glint != null) s.glint = !!e.glint;
  if (e.net != null) { s.netShown = true; s.netY = e.net; }
  if (e.top != null) s.top = e.top;
  if (e.angle != null) s.angle = e.angle;
  if (e.ball) { s.ball = [...e.ball]; s.spin += e.spin ?? 0; }
  if (e.slabY != null) { s.slabY = e.slabY; s.spikesShown = true; }
  if (e.d != null) { s.d = e.d; s.spikesShown = true; }
  if (e.rising && e.done) s.spikesShown = false;
}

/** The tweens a move started (SpikeTrap.Move, BearTrap's jaws, the spear bundle), stepped by the frame's dt. */
export function stepTweens(fix, dt) {
  const s = fix.state;
  for (const w of s.tweens) {
    w.t += dt;
    s[w.key] = w.t >= w.seconds ? w.to : w.from + (w.to - w.from) * (w.t / w.seconds);
  }
  s.tweens = s.tweens.filter((w) => w.t < w.seconds);
}
