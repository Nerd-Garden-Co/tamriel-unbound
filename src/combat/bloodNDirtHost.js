// @ts-check
import { startOverlay, checkDue, combatCheck, moved, overlayValues, bobStep, overlayUniforms, facing, bob } from './bloodNDirt.js';
import { bloodNDirtOn, bloodSettings, GENERIC_MASK } from './bloodNDirtDoor.js';
import { areEnemiesNearby } from '../systems/encounters.js';
import { mobileTeamOf } from '../characters/enemy/enemyTargets.js';

const rollSeed = () => BigInt.asUintN(64, BigInt(Math.floor(Math.random() * 0x100000000) | 0));

/** @param {unknown} seed */
export function overlaySeed(seed) {
  if (typeof seed === 'bigint') return seed !== 0n ? BigInt.asUintN(64, seed) : null;
  if (Number.isSafeInteger(seed) && seed !== 0) return BigInt.asUintN(64, BigInt(/** @type {number} */ (seed)));
  return null;
}

/** @param {unknown} id */
export function seedOfId(id) {
  const s = String(id ?? '');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return BigInt(h || 1);
}

/**
 * @param {{ inDungeon?: boolean, on?: () => boolean, settings?: () => any, newSeed?: () => bigint, clock?: () => number }} [o]
 */
export function createBloodNDirtHost({ inDungeon = false, on = () => bloodNDirtOn(), settings = bloodSettings, newSeed = rollSeed, clock = () => performance.now() / 1000 } = {}) {
  /** @type {WeakMap<object, any>} */
  const states = new WeakMap();
  let frameNo = 0, live = false, s = null, eye = null, dt = 0, now = -1, gameNow = 0;
  /** @type {any[]|null} */
  let pool = null;
  /** @type {boolean|null} */
  let near = null;

  /** @param {number[]|null} frameEye @param {{ gameSeconds?: number, foes?: any[]|null }} [o] */
  function frame(frameEye, { gameSeconds = 0, foes = null } = {}) {
    frameNo++;
    const t = clock();
    dt = now < 0 ? 0 : Math.max(0, t - now);
    now = t;
    live = !!frameEye && on();
    s = live ? settings() : null;
    eye = frameEye;
    gameNow = gameSeconds;
    pool = foes;
    near = null;
  }
  const enemiesNear = () => (near ??= areEnemiesNearby(pool ?? []));

  /** @param {any} batch @param {any} foe */
  function stamp(batch, foe) {
    if (!batch) return null;
    if (!live || !foe?.key || !foe.feet || !eye) return (batch.bloodNDirt = null);
    let st = states.get(foe.key);
    if (!st) {
      st = startOverlay(overlaySeed(foe.seed) ?? newSeed(), { enemyId: foe.enemyId, bloodIndex: foe.bloodIndex ?? 0, affinity: foe.affinity }, GENERIC_MASK, { inDungeon });
      st.lastPos = [foe.feet[0], foe.feet[1], foe.feet[2]];
      st.lastKey = null;
      states.set(foe.key, st);
    }
    const p = foe.feet, lp = st.lastPos;
    const dx = p[0] - lp[0], dy = p[1] - lp[1], dz = p[2] - lp[2];
    const moving = moved(st, dx * dx + dy * dy + dz * dz, dt, now);
    lp[0] = p[0]; lp[1] = p[1]; lp[2] = p[2];
    if (checkDue(frameNo, st)) {
      const ally = !!foe.ally;
      const fighting = (foe.health ?? 0) > 0 && (!!foe.hunting || (ally && enemiesNear()));
      combatCheck(st, { now, gameNow, fighting, ally });
    }
    const values = overlayValues(s, st, /** @type {any} */ ({ health: foe.health, maxHealth: foe.maxHealth }));
    if (!values.show) return (batch.bloodNDirt = null);
    const phase = bobStep(st, { flying: !!foe.flying, moving, frameChanged: foe.frameKey !== st.lastKey });
    st.lastKey = foe.frameKey;
    const yaw = foe.yaw ?? 0;
    const u = overlayUniforms(s, st, values, facing(eye[0] - p[0], eye[2] - p[2], Math.sin(yaw), Math.cos(yaw)));
    return (batch.bloodNDirt = { ...u, detail: s.detail, bob: bob(phase) });
  }

  /** @param {any} batch @param {any} f @param {string} frameKey @param {unknown} [seed] */
  function stampFoe(batch, f, frameKey, seed = null) {
    const basics = f?.mobile?.basics ?? {};
    return stamp(batch, {
      key: f, seed, frameKey, enemyId: f?.mobileType, bloodIndex: basics.bloodIndex, affinity: basics.affinity,
      health: f?.entity?.health, maxHealth: f?.entity?.maxHealth, feet: f?.ai?.feet, yaw: f?.ai?.drawYaw ?? f?.ai?.yaw,
      flying: basics.behaviour === 'Flying', hunting: !!f?.ai?.detected, ally: mobileTeamOf(f?.entity) === 'PlayerAlly',
    });
  }

  return { frame, stamp, stampFoe, stateOf: (/** @type {object} */ key) => states.get(key) ?? null };
}
