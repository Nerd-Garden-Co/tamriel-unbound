// A laid trap has no volume of its own (SetTrigger only hangs the detection on the loot's collider), so here the
// pile's loot box is the trigger: a capsule entering it springs the trap once per entry and a fired trap's pile is
// gone.
import { PENWICK_TUNABLES } from '../../systems/penwick/penwickTunables.js';

const T = PENWICK_TUNABLES;
// the mod's floats are single: every step rounds as C# would
const f = Math.fround;
/** Vector3.normalized's floor. */
const NORMAL_EPSILON = 1e-5;

/** [Vector3.Distance] in singles. */
export function snareDistance(anchor, feet) {
  const dx = f(anchor[0] - feet[0]), dy = f(anchor[1] - feet[1]), dz = f(anchor[2] - feet[2]);
  return f(Math.sqrt(f(f(f(dx * dx) + f(dy * dy)) + f(dz * dz))));
}

/** [Vector3.normalized] of the pull from the feet to the anchor; zero under Unity's epsilon. */
export function snareDirection(anchor, feet) {
  const d = [f(anchor[0] - feet[0]), f(anchor[1] - feet[1]), f(anchor[2] - feet[2])];
  const m = snareDistance(anchor, feet);
  if (!(m > NORMAL_EPSILON)) return [0, 0, 0];
  return [f(d[0] / m), f(d[1] / m), f(d[2] / m)];
}

/** The player motor's push for a knockback: the pull's x/z at its speed (motor.blowPush). */
export const pushOf = (dir, speed) => [f(dir[0] * speed), f(dir[2] * speed)];

/** A capsule standing on `feet` (its hemisphere centres `radius` in from each end) against the pile's loot box. */
export function overlapsPile(pile, body) {
  const r = body.radius;
  const lo = body.feet[1] + Math.min(r, body.height / 2);
  const hi = body.feet[1] + Math.max(body.height - r, body.height / 2);
  const half = T['penwick.trap.pileHalfWidth'];
  const dx = Math.max(pile.pos[0] - half - body.feet[0], 0, body.feet[0] - (pile.pos[0] + half));
  const dz = Math.max(pile.pos[2] - half - body.feet[2], 0, body.feet[2] - (pile.pos[2] + half));
  const dy = Math.max(pile.pos[1] - hi, 0, lo - (pile.pos[1] + T['penwick.trap.pileHeight']));
  return dx * dx + dy * dy + dz * dz <= r * r;
}

export function createTrapHost(deps) {
  let acts = [];
  const emit = (a) => { acts.push(a); return a; };
  const st = { inside: new Set(), sprung: new Set(), anchors: new Map(), clocks: new Map() };
  const key = (pile, body) => `${pile}|${body}`;
  const free = (id) => { st.anchors.delete(id); st.clocks.delete(id); };

  /** [OnTriggerEnter] for every capsule that entered a pile's box this frame; a fired pile takes no second body. */
  function springs(piles, bodies) {
    const now = new Set();
    const present = new Set();
    for (const p of piles) {
      present.add(p.id);
      if (st.sprung.has(p.id)) continue;
      for (const b of bodies) {
        if (!overlapsPile(p, b)) continue;
        const k = key(p.id, b.id);
        now.add(k);
        if (st.inside.has(k)) continue;
        const r = deps.pickers.spring(p.id, p.stockedDate, p.items, b.id, b.victim);
        emit({ act: 'sprung', pile: p.id, body: b.id, fired: r.fired, why: r.why });
        if (!r.fired) continue;
        if (r.effect && r.effect.kind === 'snare') { st.anchors.set(b.id, [p.pos[0], p.pos[1], p.pos[2]]); st.clocks.set(b.id, T['penwick.trap.snareTick']); }
        st.sprung.add(p.id);
        break;
      }
    }
    st.inside = now;
    for (const id of [...st.sprung]) if (!present.has(id)) st.sprung.delete(id);
  }

  /** [<Snare>d__21]: each snared body's coroutine, a step per tick elapsed, the pull as a direction. */
  function snares(dt, bodies) {
    const tick = T['penwick.trap.snareTick'];
    for (const b of bodies) {
      const anchor = st.anchors.get(b.id);
      if (!anchor) continue;
      let clock = st.clocks.get(b.id) + dt;
      while (clock >= tick) {
        clock -= tick;
        const r = deps.pickers.snareFrame(b.id, snareDistance(anchor, b.feet), b.strength);
        if (!r) { free(b.id); break; }
        if (r.knockback) emit({ act: 'knockback', id: b.id, dir: snareDirection(anchor, b.feet), speed: r.knockback.speed });
        if (!r.holds) { free(b.id); break; }
      }
      if (st.anchors.has(b.id)) st.clocks.set(b.id, clock);
    }
    for (const id of [...st.anchors.keys()]) if (!bodies.some((b) => b.id === id)) free(id);
  }

  return {
    drain() { const a = acts; acts = []; return a; },
    state: st,
    /** One frame over the live piles [{id, pos, stockedDate, items}] and the bodies [{id, feet, height, radius, strength, victim}]. */
    frame(dt, piles, bodies) {
      springs(piles, bodies);
      snares(dt, bodies);
    },
  };
}
