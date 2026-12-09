// The host for the lockpick game and the peep and chock tricks over systems/penwick: a locked door is answered with
// the plain pick, the magic lock or the game. `deps` supplies the clock, rolls, player facts, the eye's ray and the
// last attempt.
import * as G from '../../systems/penwick/lockpickGame.js';
import * as D from '../../systems/penwick/dirtyTricks.js';

export function createLockpickHost(deps) {
  let acts = [];
  const emit = (a) => { acts.push(a); return a; };
  const st = { game: null, actionDoor: false, lockValue: 0, peeping: false };
  const say = (m) => emit(typeof m === 'string' ? { act: 'hud', text: m, args: [] } : { act: 'hud', text: m.key, args: [m.arg] });
  const tumblerRows = (g) => g.lanes.map((t, i) => (t ? { x: G.TUMBLER_X[i], y: t.y, h: t.h, live: t.live } : null));

  function unlocked(lockValue) {
    const r = G.unlockReward(lockValue, st.actionDoor);
    say(r.message);
    emit({ act: 'sound', clip: r.sound });
    for (const [skill, n] of r.tallies) emit({ act: 'tally', skill, n });
    emit({ act: 'unlock', lockValue: r.lockValue, crime: r.crime, transition: r.transition });
  }
  function close() {
    if (!st.game) return;
    st.game = null;
    emit({ act: 'close' });
  }

  return {
    state: st,
    drain() { const a = acts; acts = []; return a; },
    /** [CheckAttemptTrick]: the click's trick, or none; the refusals said. */
    trick(click) {
      const r = D.checkAttemptTrick(click);
      for (const m of r.messages) say(m);
      return r;
    },
    /** [CheckLockpickGame]: p {distance, door, building}; what the activation did. */
    activate(p) {
      const pl = deps.player();
      const rolls = [deps.roll()];
      const r = G.gameEntry({ distance: p.distance, door: p.door, building: p.building, skill: pl.skill, level: pl.level, lastAttempt: deps.lastAttempt() }, G.rollsOf(rolls));
      if (!r.handled) return r;
      for (const m of r.messages) say(m);
      if (r.quick) {
        for (const [skill, n] of r.quick.tallies) emit({ act: 'tally', skill, n });
        if (p.door && r.quick.failedSkillLevel !== undefined && r.quick.failedSkillLevel !== p.door.failedSkillLevel) emit({ act: 'doorMark', failedSkillLevel: r.quick.failedSkillLevel });
        if (!p.door && r.quick.lastAttempt !== undefined && r.quick.lastAttempt !== deps.lastAttempt()) { deps.setLastAttempt(r.quick.lastAttempt); emit({ act: 'lastAttempt', skill: r.quick.lastAttempt }); }
        if (r.quick.opened) { emit({ act: 'sound', clip: r.quick.sound }); emit({ act: 'unlock', lockValue: r.quick.lockValue ?? null, crime: !!r.quick.crime, transition: !!r.quick.transition }); }
      }
      if (r.sheathe) emit({ act: 'sheathe' });
      if (r.discover) emit({ act: 'discover' });
      if (r.why !== 'game') return r;
      st.actionDoor = !!p.door;
      st.lockValue = r.lockValue;
      st.game = G.newGame(r.lockValue);
      emit({ act: 'open', layout: G.LAYOUT, tumblerX: G.TUMBLER_X, lockValue: r.lockValue, max: st.game.max, lightingAlpha: pl.lighting === undefined ? null : G.lightingAlpha(pl.lighting) });
      return r;
    },
    /** The window's frame [Update]: the ray that lets go, the keys, the tumblers, the unlock. */
    frame() {
      if (!st.game) return;
      if (G.cancels({ hit: deps.eyeHit(), actionDoor: st.actionDoor })) { close(); return; }
      const pl = deps.player();
      const k = G.keys(st.game, pl.actions);
      st.game = k.state;
      if (k.clearAll) emit({ act: 'clearActions' });
      for (const pr of k.presses) {
        if (pr.sound) emit({ act: 'sound', clip: pr.sound });
        if (pr.opened) { unlocked(st.lockValue); close(); return; }
      }
      if (k.close) { close(); return; }
      // the rolls are drawn ahead of the law: one an empty lane, the tinker's two (the second spent only when it sounds)
      const empties = st.game.lanes.filter((t) => !t).length;
      const rolls = Array.from({ length: empties + 2 }, () => deps.roll());
      const t = G.tick(st.game, deps.frameSeconds(), { reflexes: pl.reflexes, skill: pl.skill, lighting: pl.lighting }, G.rollsOf(rolls));
      st.game = t.state;
      for (const clip of t.sounds) emit({ act: 'sound', clip });
      emit({ act: 'tumblers', lanes: tumblerRows(st.game), overlays: st.game.overlays, count: st.game.count, progress: t.progress, keyholeFill: t.keyholeFill, lightingAlpha: t.lightingAlpha });
    },
    close,
    /** [ChockDoor] / [UnchockDoor]: p {jammed, angle}; the door's lock written. */
    chock(p) {
      const pl = deps.player();
      const r = p.jammed ? D.unchockDoor({ crouching: pl.crouching, angle: p.angle }) : D.chockDoor({ crouching: pl.crouching, angle: p.angle, skill: pl.skill });
      if (!r.handled) return r;
      for (const m of r.messages ?? []) say(m);
      if (r.why === null) { emit({ act: 'doorLock', lockValue: p.jammed ? r.startingLockValue : r.lockValue, failedSkillLevel: r.failedSkillLevel }); emit({ act: 'sound', clip: r.sound }); }
      return r;
    },
    /** [PeepDoor]: p {doorCenter, floorHit, normal}; the camera placed through the door. */
    peep(p) {
      const pl = deps.player();
      const r = D.peepPlacement({ crouching: pl.crouching, doorCenter: p.doorCenter, floorHit: p.floorHit, playerY: pl.y, normal: p.normal });
      if (!r.ok) return r;
      st.peeping = true;
      emit({ act: 'peepCamera', position: r.position, lookAt: r.lookAt, texture: r.texture, roll: r.roll, settleSeconds: r.settleSeconds, holdAction: r.holdAction });
      return r;
    },
    /** The peep's frame: on while the door stays closed and no other key is pressed. */
    peepFrame(doorClosed) {
      if (!st.peeping) return false;
      const pl = deps.player();
      if (D.peepContinues(doorClosed, pl.anyKeyDown, pl.holdActionDown)) return true;
      st.peeping = false;
      emit({ act: 'peepEnd' });
      return false;
    },
    /** [CommitHostileAct]: the trick's victim and its nearby kin turned. */
    hostileAct(target, nearby) {
      const r = D.hostileAct(target, nearby);
      for (const id of r.hostile) emit({ act: 'hostile', id });
      if (r.attacker) emit({ act: 'attacker', id: target.id });
      return r;
    },
  };
}
