// The grappling hook's host over systems/penwick/grapplingHook.js: a ledge activated in Grab mode answered by the
// collider's probes, the rope set with its hook picture and the widened collider the climbing motor finds as a wall.
// The climb seam is consumed, never edited: the scene stands the `climbWall` act as a named collider box.
import * as G from '../../systems/penwick/grapplingHook.js';

export function createRopeHost(deps) {
  let acts = [];
  const emit = (a) => { acts.push(a); return a; };
  const st = { phase: 'idle', anchor: null, length: 0, plan: null, windUp: null, flight: null, waitUntil: 0, rope: null, lastCreak: 0 };
  const DOWN = [0, -1, 0];

  function setHook() {
    const g = G.setHookGeometry(st.anchor, st.length, deps.hookPixels, deps.ropePixels, deps.hiRes);
    st.rope = { pos: [st.anchor[0], st.anchor[1] + g.ropeLocalY, st.anchor[2]], height: g.ropeSize[1] };
    st.phase = 'set';
    emit({ act: 'setHook', hookTexture: g.hookTexture, hookSize: g.hookSize, hookPos: g.hookPos, ropeTexture: g.ropeTexture, ropeSize: g.ropeSize, ropeLocalY: g.ropeLocalY, ropeTextureScale: g.ropeTextureScale, flyingSize: g.flyingSize });
    emit({ act: 'climbWall', pos: st.rope.pos, size: g.colliderSize });
    emit({ act: 'sound', clip: g.landSound });
  }

  return {
    state: st,
    drain() { const a = acts; acts = []; return a; },
    /** [::AttemptHook]: hit {point, normal, isStatic, actionObject}; true when the act is the hook's. */
    attempt(hit) {
      const p = deps.player();
      const roll = deps.roll();
      const r = G.attemptHook({ staticHit: !!hit?.isStatic, actionObject: !!hit?.actionObject, throwing: st.phase !== 'idle' && st.phase !== 'set', handAnimation: p.handAnimation, hasHook: p.hasHook, hasSkulduggeryHook: p.hasSkulduggeryHook, condition: p.condition, playerPos: p.pos }, hit ? { point: hit.point, normal: hit.normal } : null, deps.probe, G.rollsOf([roll]));
      if (!r.ok) { emit({ act: 'refused', why: r.why }); return false; }
      emit({ act: 'wear', condition: r.condition, wear: r.wear });
      if (!r.thrown) { emit({ act: 'worn' }); return true; }
      if (st.rope) this.unset();
      st.anchor = r.anchor;
      st.length = r.length;
      st.plan = G.throwPlan(r.anchor, r.length, p.pos);
      if (st.plan.immediate) { setHook(); return true; }
      emit({ act: 'sound', clip: G.HOOK_SOUNDS.throw, volume: st.plan.volume });
      st.windUp = G.windUpStart(st.plan.distance, deps.frameSeconds());
      st.phase = 'windUp';
      emit({ act: 'hand', text: G.HOOK_TEXT.hand });
      return true;
    },
    /** The frames: the wind-up drawn, the flight or the wait, the set, the creaks. */
    frame() {
      const now = deps.now();
      if (st.phase === 'windUp') {
        st.windUp = G.windUpStep(st.windUp);
        emit({ act: 'windUp', value: st.windUp.windUp });
        if (st.windUp.windingUp) return;
        if (st.plan.throwUp) { st.flight = st.plan.flight; st.phase = 'flying'; emit({ act: 'flying', text: G.HOOK_TEXT.flying, pos: st.flight.pos }); }
        else { st.waitUntil = now + st.plan.waitSeconds; st.phase = 'waiting'; }
        return;
      }
      if (st.phase === 'flying') {
        st.flight = G.flyingHookStep(st.flight, deps.frameSeconds());
        emit({ act: 'hookFly', pos: st.flight.pos });
        if (st.flight.done) { emit({ act: 'flyingDone' }); setHook(); }
        return;
      }
      if (st.phase === 'waiting') {
        if (now >= st.waitUntil) setHook();
        return;
      }
      if (st.phase === 'set') {
        const p = deps.player();
        if (p.paused || !p.climbing) {
          const c = G.ropeCreak({ paused: p.paused, climbing: p.climbing, ropePos: st.rope.pos, ropeHeight: st.rope.height, playerPos: p.pos, radius: p.radius, time: now, lastCreak: st.lastCreak }, G.rollsOf([]));
          if (c.stopAudio) emit({ act: 'stopAudio' });
          return;
        }
        // the rolls are drawn ahead of the law (two a climbing frame) so the Rust twin reads the stream alike
        const rolls = [deps.roll(), deps.roll()];
        const c = G.ropeCreak({ paused: p.paused, climbing: p.climbing, ropePos: st.rope.pos, ropeHeight: st.rope.height, playerPos: p.pos, radius: p.radius, time: now, lastCreak: st.lastCreak }, G.rollsOf(rolls));
        st.lastCreak = c.lastCreak;
        if (c.creak) emit({ act: 'creak', clip: c.creak, volume: c.volume });
      }
    },
    /** The rope taken back (the item used again, a scene change): the pictures and the wall gone. */
    unset() {
      if (st.phase === 'idle') return false;
      st.phase = 'idle';
      st.rope = null;
      st.anchor = null;
      emit({ act: 'unsetHook' });
      return true;
    },
  };
}
