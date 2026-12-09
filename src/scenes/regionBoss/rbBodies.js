// @ts-check
// REGION BOSSES B3: THE BODIES - the boss as one enlarged foe of the exterior pool (scenes/exteriorFoes.js spawnFoe, the
// row's numbers on it through rbBody.js), driven where the relay says it stands each frame; the adds as the pool's
// own foes of the row's kin, their walk and bite the pool's AI (the design: adds strike on the client, the relay keeps
// their hp ledger). A body's health here is a MIRROR of the relay's fraction: a blow of mine shows as a local drop,
// goes out as the wire's `hit`/`ahit` (whole points, my blow's sequence), and the mirror is set back - no body dies
// on this machine but by the relay's word. Every seam in `deps`, so it runs in Node under the tests.
import { HIT_KINDS } from '../../net/gate/gateBrain.js';
import { applyRegionBossFoe, applyRegionBossAdd } from './rbBody.js';
import { rbBodyAt } from './rbLink.js';

/** A body's blow kind on the wire: the pool says only that its health fell, so a blow is the melee kind (the relay's
 *  cap is the same for every kind but the Spell, which the drink alone reads). */
export const RB_BODY_HIT_KIND = HIT_KINDS.Melee;
/** A body is spawned this far above the floor so the pool's own ground snap lands it (m). */
export const RB_SPAWN_LIFT = 0.1;

/**
 * @param {{ foes: { spawn: (type: number, feet: number[], o: any) => any, kill: (f: any) => void },
 *   send: (word: any) => boolean, level: () => number, blowQ?: (who: string) => number }} deps
 *   `send` the host's door to the cell (the wire's word less its `t`/`g`/`s`, which the host stamps).
 */
export function createRbBodies({ foes, send, level = () => 1, blowQ = null }) {
  /** the boss's foe (null while none, a promise while it is being built), the adds by their number */
  let body = null, bodyFor = '', bodyLocal = 0;
  const adds = new Map();
  let seq = 0;
  const q = blowQ ?? (() => ++seq);
  const stand = (type, feet, yaw, o = {}) => {
    try { return foes.spawn(type, [feet[0], feet[1] + RB_SPAWN_LIFT, feet[2]], { yaw, loose: true, transient: true, managed: true, ...o }); } catch { return null; }
  };
  const put = (f) => { if (f && typeof f.then !== 'function') { try { foes.kill(f); } catch { /* gone already */ } } };
  /** A foe's mirror: the local drop since the last frame is my blow (sent), then the health is the relay's fraction. */
  function mirror(f, frac, word, warded) {
    const e = f?.entity;
    if (!e || f.dead) return 0;
    const was = f._rbLocal ?? e.health;
    const dealt = Math.round(was - e.health);
    if (dealt >= 1 && !warded) send(word(dealt));
    e.health = Math.max(1, Math.round(e.maxHealth * Math.max(0, Math.min(1, frac))));
    f._rbLocal = e.health;
    return dealt;
  }
  function placeFoe(f, origin, x, z, yaw) {
    const ai = f?.ai;
    if (!ai?.feet) return;
    ai.feet[0] = origin[0] + x; ai.feet[1] = origin[1]; ai.feet[2] = origin[2] + z;
    if (Number.isFinite(yaw)) ai.yaw = yaw;
  }
  return {
    /**
     * One frame: the boss stood (once a fight) and driven to rbBodyAt, its mirror kept; each add of the state stood
     * where it rose, its mirror kept; the adds no longer said put away; the boss put away at its fall.
     * @param {any} s the link's state @param {number} now @param {number[]} origin the ring's centre in the scene @param {{base: number, level: number}|null} row
     */
    frame(s, now, origin, row) {
      if (!s || s.g === null || !row) { this.leave(); return; }
      const key = `${s.g}:${s.s}`;
      if (bodyFor !== key) { this.leave(); bodyFor = key; }
      if (s.fell) { if (body) { put(body); body = null; } for (const f of adds.values()) put(f); adds.clear(); return; }
      if (!body) {
        const at = rbBodyAt(s, now);
        const p = stand(row.base, [origin[0] + at[0], origin[1], origin[2] + at[1]], s.yaw, { level: row.level });
        if (p && typeof p.then === 'function') { body = p; p.then((f) => { if (body === p) { body = f ?? null; if (f) { applyRegionBossFoe(f.entity, row); bodyLocal = f.entity.health; } } }, () => { if (body === p) body = null; }); }
        else { body = p; if (p) { applyRegionBossFoe(p.entity, row); bodyLocal = p.entity.health; } }
      } else if (typeof body.then !== 'function') {
        const [x, z] = rbBodyAt(s, now);
        placeFoe(body, origin, x, z, s.yaw);
        mirror(body, s.max > 0 ? s.hp / s.max : 1, (d) => ({ k: 'hit', q: q('b'), d, r: RB_BODY_HIT_KIND }), now < s.shieldUntil);
      }
      const live = new Set();
      for (const a of s.ads) {
        live.add(a.i);
        let f = adds.get(a.i);
        if (!f) {
          const p = stand(a.t, [origin[0] + a.x, origin[1], origin[2] + a.z], Math.atan2(-a.x, -a.z));
          if (!p) continue;
          adds.set(a.i, p);
          if (typeof p.then === 'function') p.then((g) => { if (adds.get(a.i) === p) { if (g) { applyRegionBossAdd(g.entity, a); adds.set(a.i, g); } else adds.delete(a.i); } }, () => { if (adds.get(a.i) === p) adds.delete(a.i); });
          else applyRegionBossAdd(p.entity, a);
          continue;
        }
        if (typeof f.then === 'function') continue;
        mirror(f, a.m > 0 ? a.h / a.m : 1, (d) => ({ k: 'ahit', i: a.i, q: q(`a${a.i}`), d, r: RB_BODY_HIT_KIND }), false);
      }
      for (const [i, f] of adds) if (!live.has(i)) { put(f); adds.delete(i); }
    },
    /** The boss's foe (the crosshair's name, the tests), or null. */
    body: () => (body && typeof body.then !== 'function' ? body : null),
    adds: () => [...adds.entries()].filter(([, f]) => typeof f.then !== 'function').map(([i, f]) => ({ i, f })),
    state: () => ({ body: !!body, built: !!(body && typeof body.then !== 'function'), adds: [...adds.keys()], bodyLocal }),
    level,
    /** Out of the ring: every body put away. */
    leave() {
      if (body) { put(body); body = null; }
      for (const f of adds.values()) put(f);
      adds.clear(); bodyFor = ''; bodyLocal = 0;
    },
  };
}
