// Wind Walk's HOST [WindWalk::Start, ::ConstantEffect, ::CheckCollision, ::AddState, ::End, ::Reset] over
// systems/penwick/windWalk.js: the flight's state kept across the effect's life, the frame read off the player's
// motor and camera, the capsule cast along the move answered by the collider, and the acts landed on the motor
// (levitation, the levitate speed, the move, the nudge), the player (the hurt, the flash), a struck foe, the sounds and
// the wind loop. `deps`: now(), player() {isPlayer, inside, submerged, swimming, position, feet, radius, height,
// horizontal, vertical, limitDiagonal, camera {right, up, forward}, actions, floorDistance, levitateSpeed},
// capsuleCast(feet, radius, height, move) -> {normal, point, entity} | null.
import * as W from '../../systems/penwick/windWalk.js';

export function createWindWalkHost(deps) {
  let acts = [];
  const emit = (a) => { acts.push(a); return a; };
  const st = { flight: null, rounds: 0, magnitude: 0, windAlive: false, muted: false };

  return {
    state: st,
    drain() { const a = acts; acts = []; return a; },
    /** [::Start]: the player alone, outside; the levitate speed saved and zeroed, the wind begun. False refunds or ends. */
    start({ magnitude, rounds }) {
      const p = deps.player();
      const r = W.windWalkStart({ isPlayer: p.isPlayer, inside: p.inside, magnitude, levitateSpeed: p.levitateSpeed, position: p.position });
      for (const m of r.messages) emit({ act: 'hud', text: m, args: [] });
      if (!r.fly) { if (r.refund) emit({ act: 'refund' }); emit({ act: 'end' }); return false; }
      st.flight = r.state;
      st.rounds = rounds;
      st.magnitude = magnitude;
      st.windAlive = true;
      emit({ act: 'levitateSpeed', speed: r.state.levitateSpeed });
      emit({ act: 'levitating', on: true });
      emit({ act: 'wind', on: true, asset: r.state.wind });
      return true;
    },
    /** [::AddState]: a second cast stacks its rounds and blends the magnitude. */
    addState({ magnitude, rounds }) {
      if (!st.flight) return null;
      const s = W.windWalkStack({ rounds: st.rounds, magnitude: st.magnitude }, { rounds, magnitude });
      st.rounds = s.rounds;
      st.magnitude = s.magnitude;
      st.flight = { ...st.flight, spellMagnitude: s.magnitude };
      emit({ act: 'stacked', rounds: s.rounds, magnitude: s.magnitude });
      return s;
    },
    /** [::MagicRound]: a round spent; the last ends the flight. */
    magicRound() {
      if (!st.flight) return;
      st.rounds -= 1;
      if (st.rounds <= 0) this.end();
    },
    /** [::ConstantEffect] + [::CheckCollision]: the frame's move, the wall met along it. */
    frame(dt) {
      if (!st.flight) return;
      const p = deps.player();
      const f = W.windWalkFrame(st.flight, { inside: p.inside, submerged: p.submerged, swimming: p.swimming, position: p.position, horizontal: p.horizontal, vertical: p.vertical, limitDiagonal: p.limitDiagonal, camera: p.camera, actions: p.actions, floorDistance: p.floorDistance, deltaTime: dt });
      st.flight = f.state;
      if (f.mute !== st.muted) { st.muted = f.mute; emit({ act: 'mute', on: f.mute }); }
      if (f.levitating !== null) emit({ act: 'levitating', on: f.levitating });
      if (f.move === null) return;
      const hit = deps.capsuleCast(p.feet, p.radius, p.height, f.move);
      const c = W.windWalkCollision(st.flight, { hit, deltaTime: dt, feet: p.feet, radius: p.radius });
      st.flight = c.state;
      if (c.nudge) emit({ act: 'nudge', move: c.nudge });
      if (c.damage > 0) emit({ act: 'hurt', damage: c.damage, flash: c.flash });
      if (c.foeDamage > 0 && hit?.entity) emit({ act: 'hurtFoe', id: hit.entity, damage: c.foeDamage });
      if (c.sound !== null) emit({ act: 'sound', clip: c.sound });
      emit({ act: 'move', move: hit ? st.flight.velocity : f.move });
    },
    /** [::End]: the levitate speed back, the levitation off, the wind gone. */
    end() {
      if (!st.flight) return;
      const e = W.windWalkEnd(st.flight);
      st.flight = null;
      st.rounds = 0;
      st.windAlive = false;
      emit({ act: 'levitateSpeed', speed: e.levitateSpeed });
      emit({ act: 'levitating', on: e.levitating });
      emit({ act: 'wind', on: false, asset: null });
      emit({ act: 'end' });
    },
    /** [::Reset]: a save resumed keeps the wind; a fresh start destroys it and puts the speed back. */
    reset(resuming) {
      const r = W.windWalkReset(resuming, st.windAlive);
      if (r.destroyWind) { st.windAlive = false; emit({ act: 'wind', on: false, asset: null }); emit({ act: 'levitateSpeed', speed: r.levitateSpeed }); }
      return r;
    },
  };
}
