// MB-L3b: The Penwick Papers' Wind Walk, the law off the IL [WindWalk::Start, ::StartFlying, ::ConstantEffect,
// ::CheckCollision, ::AddState, ::End, ::Reset]: the flight's velocity from the steer, the drag, the ceiling's ease, the
// wall's bounce and its hurt, the landing's sound. The capsule cast, the levitate motor, the wind loop and the
// controller's Move are the host's. The vectors run in doubles (Unity's are single) - a recorded departure.
import { PENWICK_TUNABLES } from './penwickTunables.js';

const T = PENWICK_TUNABLES;

export const WINDWALK_KEY = 'Wind-Walk';
/** The IL's MagicSkill 26, the duration costs 16/80 and the magnitude costs 6/30. */
export const WINDWALK_SKILL = 26;
export const WINDWALK_COSTS = Object.freeze({ duration: [16, 80, 0], magnitude: [6, 30, 0] });
export const WIND_ASSET = 21;
/** InputManager.Actions: FloatUp 8, FloatDown 9, Jump 10, Crouch 11. */
export const ACTION = Object.freeze({ FloatUp: 8, FloatDown: 9, Jump: 10, Crouch: 11 });
export const SOUND = Object.freeze({ landing: 310, hardLanding: 92, wall: 15, crash: 30 });
export const WIND_TEXT = Object.freeze({ MustBeOutside: 'MustBeOutside' });

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mag = (a) => Math.sqrt(dot(a, a));

/** The cast [::Start]: the player alone, outside. */
export function windWalkStart({ isPlayer, inside, magnitude, levitateSpeed, position }) {
  if (!isPlayer) return { fly: false, why: 'not-player', messages: [], refund: false, rounds: 0, state: null };
  if (inside) return { fly: false, why: 'inside', messages: [WIND_TEXT.MustBeOutside], refund: true, rounds: 0, state: null };
  return { fly: true, why: null, messages: [], refund: false, rounds: null, state: startFlying(magnitude, levitateSpeed, position) };
}

/** Taking wing [::StartFlying]: the magnitude kept, the levitate speed saved and zeroed, a breath of lift. */
export function startFlying(magnitude, levitateSpeed, position) {
  return { spellMagnitude: magnitude, originalLevitateSpeed: levitateSpeed, levitateSpeed: 0, lastPlayerPosition: [0, 0, 0], velocity: [0, T['penwick.wind.liftOff'], 0], exitLocationCountdown: 0, wind: WIND_ASSET, levitating: true, startPosition: position };
}

/**
 * A frame [::ConstantEffect]. input: {inside, submerged, swimming, position, horizontal, vertical, limitDiagonal,
 * camera: {right, up, forward}, actions: [ids], floorDistance, deltaTime}. Returns the state after and what the host does.
 */
export function windWalkFrame(state, input) {
  const s = { ...state, velocity: [...state.velocity], lastPlayerPosition: [...state.lastPlayerPosition] };
  const mute = input.inside || input.submerged;
  if (input.inside) {
    s.velocity = [0, 0, 0];
    s.exitLocationCountdown = T['penwick.wind.exitFrames'];
    return { state: s, mute, levitating: false, move: null, steer: null };
  }
  if (input.swimming) return { state: s, mute, levitating: null, move: null, steer: null };
  const delta = sub(input.position, s.lastPlayerPosition);
  if (mag(delta) < T['penwick.wind.teleportJump']) s.velocity = delta;
  s.lastPlayerPosition = [...input.position];
  if (s.exitLocationCountdown > 0) {
    s.exitLocationCountdown -= 1;
    return { state: s, mute, levitating: true, move: null, steer: null };
  }
  const diag = input.horizontal !== 0 && input.vertical !== 0 && input.limitDiagonal ? T['penwick.wind.diagonal'] : 1;
  const local = [input.horizontal * diag, 0, input.vertical * diag];
  const c = input.camera;
  let dir = add(add(scale(c.right, local[0]), scale(c.up, local[1])), scale(c.forward, local[2]));
  const has = (a) => input.actions.includes(a);
  if (has(ACTION.Jump) || has(ACTION.FloatUp)) dir = add(dir, [0, 1, 0]);
  else if (has(ACTION.Crouch) || has(ACTION.FloatDown)) dir = add(dir, [0, -1, 0]);
  if (dir[1] > 1) dir[1] *= 1 - input.floorDistance / T['penwick.wind.ceilingSpan'];
  dir = scale(dir, input.deltaTime);
  dir = scale(dir, 1 / T['penwick.wind.thrustDivisor']);
  dir = sub(dir, scale(s.velocity, 1 / (s.spellMagnitude * T['penwick.wind.dragMagnitudeScale'])));
  s.velocity = add(s.velocity, dir);
  return { state: s, mute, levitating: true, move: [...s.velocity], steer: dir };
}

/**
 * The wall [::CheckCollision]. hit: null | {normal, point, entity}; the capsule cast is the host's. Returns the state
 * after and {nudge, damage, flash, foeDamage, sound}.
 */
export function windWalkCollision(state, { hit, deltaTime, feet, radius }) {
  if (!hit) return { state, nudge: null, damage: 0, flash: false, foeDamage: 0, sound: null };
  const n = hit.normal;
  const v = state.velocity;
  const along = scale(n, dot(v, n) / dot(n, n));
  const s = { ...state, velocity: sub(v, along), lastPlayerPosition: [0, 0, 0] };
  const nudge = scale(n, T['penwick.wind.bounceOff']);
  const impact = mag(along) / deltaTime - T['penwick.wind.softImpact'];
  let damage = 0, flash = false, foeDamage = 0;
  if (impact > 0) {
    damage = Math.trunc(impact * impact);
    if (impact > T['penwick.wind.flashOver']) flash = true;
    if (hit.entity) foeDamage = damage;
  }
  let sound;
  if (mag(sub(feet, hit.point)) <= radius + T['penwick.wind.feetSlack']) sound = impact < 0 ? SOUND.landing : SOUND.hardLanding;
  else sound = SOUND.wall;
  if (impact > T['penwick.wind.hardOver']) sound = SOUND.crash;
  return { state: s, nudge, damage, flash, foeDamage, sound };
}

/** A second cast [::AddState]: the rounds added, the magnitude the rounds-weighted mean. */
export function windWalkStack(own, incoming) {
  const total = own.rounds * own.magnitude + incoming.rounds * incoming.magnitude;
  const rounds = incoming.rounds + own.rounds;
  return { rounds, magnitude: total / rounds };
}

/** The end [::End] and the reset [::Reset]: the levitate speed back, the levitation off, the wind gone. */
export const windWalkEnd = (state) => ({ levitateSpeed: state.originalLevitateSpeed, levitating: false, wind: null });
export const windWalkReset = (resuming, windAlive) => (!resuming && windAlive ? { destroyWind: true, levitateSpeed: T['penwick.wind.resetLevitateSpeed'] } : { destroyWind: false, levitateSpeed: null });
