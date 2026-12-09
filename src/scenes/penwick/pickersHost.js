// the remedy and trap pickers' HOST [Herbalism::AttemptRemedy, ::ShowRemedyPicker, ::RemedyPicker_OnItemPicked,
// <CreateRemedy>d__13, ::ApplyRemedy, HerbalRemedy::MagicRound; Trapping::AttemptLayTrap, ::ShowTrapPicker,
// ::TrapPicker_OnItemPicked, <LayTrapCoroutine>d__11, ::TriggerTrap, <Snare>d__21, LunaStick] over
// systems/penwick/herbalism.js + trapping.js: the crouched Grab opening a picker, the pick's refusals, the making or the
// laying as a run of sounds each waited its ticks (the camera moving or turning interrupts), the remedy applied or the
// trap laid as loot, the trap sprung on a body, the snare's pull, the stick's light. `deps`: roll(), clipLength(sound),
// sdfFont(), templateName(t), player() {medical, lockpicking, intelligence, level, inventory: [{template, count, quest}]}.
import * as H from '../../systems/penwick/herbalism.js';
import * as P from '../../systems/penwick/trapping.js';

export function createPickersHost(deps) {
  let acts = [];
  const emit = (a) => { acts.push(a); return a; };
  const st = { picker: null, making: null, snares: new Map() };
  const say = (m) => emit(typeof m === 'string' ? { act: 'hud', text: m, args: [] } : { act: 'hud', text: m.key, args: [m.arg] });

  /** The run of sounds begins: the first clip now, the rest at their ticks. */
  function start(kind, index, ticks, sounds, extra) {
    st.making = { kind, index, ticks, sounds, step: 0, tick: 0, ...extra };
    emit({ act: 'sound', clip: sounds[0] });
    emit({ act: 'hands', busy: true });
  }
  function stop(interrupted) {
    const m = st.making;
    st.making = null;
    emit({ act: 'hands', busy: false });
    if (interrupted) say(m.kind === 'remedy' ? H.HERB_TEXT.HerbalismInterrupted : P.TRAP_TEXT.TrappingInterrupted);
    return m;
  }
  function finishRemedy(m) {
    const p = deps.player();
    const remedy = H.REMEDIES[m.index];
    const r = H.applyRemedy(remedy, { inventory: p.inventory, intelligence: p.intelligence, roll: deps.roll() });
    if (r.exitEnvenomed) emit({ act: 'exitEnvenomed' });
    emit({ act: 'bundle', key: r.bundle.key, chanceBase: r.bundle.chanceBase, on: r.bundle.on === 'patient' ? m.patient : 'player', flags: r.bundle.flags });
    for (const s of r.messages) emit(typeof s === 'string' ? { act: 'hud', text: s, args: [] } : { act: 'hud', text: s.key, args: s.treatment ? [s.treatment] : [], quoted: s.quoted });
    if (r.sideEffect.kind) emit({ act: 'sideEffect', kind: r.sideEffect.kind, amount: r.sideEffect.amount });
    emit({ act: 'inventory', items: r.inventory });
    emit({ act: 'tally', skill: r.tally.skill, n: r.tally.amount });
    if (r.bundle.key === 'Envenomed') emit({ act: 'envenom', poison: H.envenomPoison(remedy), rounds: H.envenomRounds(p.medical) });
  }
  function finishTrap(m) {
    const p = deps.player();
    const trap = P.TRAPS[m.index];
    const r = P.finishLaying(trap, { inventory: p.inventory, lockpicking: p.lockpicking, level: p.level });
    if (r.luna) emit({ act: 'lunaBundle', bundle: r.luna, rounds: P.lunaDuration(p.lockpicking) });
    if (r.loot) emit({ act: 'loot', at: m.location, name: r.loot.name, billboard: r.loot.billboard, stockedDate: r.loot.stockedDate, items: r.loot.items });
    emit({ act: 'inventory', items: r.inventory });
    emit({ act: 'tally', skill: r.tally.skill, n: r.tally.amount });
  }

  return {
    state: st,
    drain() { const a = acts; acts = []; return a; },
    /** [Herbalism::AttemptRemedy] + [::ShowRemedyPicker]: the crouched Grab; patient the creature's or the player's stats. */
    remedyClick(click, patient, patientId) {
      const r = H.attemptRemedy(click);
      for (const m of r.messages) say(m);
      if (!r.handled || r.why) return r;
      const p = deps.player();
      const isPlayer = r.patient === 'player';
      const rows = H.remedyRows({ skill: p.medical, patientIsPlayer: isPlayer, inventory: p.inventory, patient, sdfFont: deps.sdfFont(), templateName: deps.templateName });
      if (rows.message) { say(rows.message); return r; }
      st.picker = { kind: 'remedy', patient, isPlayer, patientId: isPlayer ? 'player' : patientId };
      emit({ act: 'picker', kind: 'remedy', rows: rows.rows, showPatientInfo: r.showPatientInfo });
      return r;
    },
    /** [::RemedyPicker_OnItemPicked]: the bag, the need, then the making begins. */
    pickRemedy(index) {
      const pk = st.picker;
      if (!pk || pk.kind !== 'remedy') return { create: false, messages: [] };
      st.picker = null;
      emit({ act: 'close' });
      const remedy = H.REMEDIES[index];
      const r = H.pickRemedy(remedy, deps.player().inventory, pk.patient, pk.isPlayer);
      for (const m of r.messages) say(m);
      if (r.create) start('remedy', index, H.creationTicks(remedy, deps.clipLength), remedy.sounds, { patient: pk.patientId });
      return r;
    },
    /** [Trapping::AttemptLayTrap] + [::ShowTrapPicker]. */
    trapClick(click) {
      const r = P.attemptLayTrap(click);
      for (const m of r.messages) say(m);
      if (!r.handled || r.why) return r;
      const p = deps.player();
      const rows = P.trapRows({ skill: p.lockpicking, inventory: p.inventory, sdfFont: deps.sdfFont(), templateName: deps.templateName });
      if (rows.message) { say(rows.message); return r; }
      st.picker = { kind: 'trap', location: r.location };
      emit({ act: 'picker', kind: 'trap', rows: rows.rows, showPatientInfo: false });
      return r;
    },
    /** [::TrapPicker_OnItemPicked]: the bag, then the laying begins. */
    pickTrap(index) {
      const pk = st.picker;
      if (!pk || pk.kind !== 'trap') return { lay: false, messages: [] };
      st.picker = null;
      emit({ act: 'close' });
      const trap = P.TRAPS[index];
      const r = P.pickTrap(trap, deps.player().inventory);
      for (const m of r.messages) say(m);
      if (r.lay) start('trap', index, P.layTicks(trap, deps.clipLength), trap.sounds, { location: pk.location });
      return r;
    },
    /** The making's or the laying's tick [<CreateRemedy>d__13, <LayTrapCoroutine>d__11]: moved/turned since the last. */
    frame(moved, turned) {
      const m = st.making;
      if (!m) return null;
      const interrupted = m.kind === 'remedy' ? H.creationInterrupted(moved, turned) : P.layInterrupted(moved, turned);
      if (interrupted) { stop(true); return 'interrupted'; }
      m.tick += 1;
      if (m.tick < m.ticks[m.step]) return 'waiting';
      m.step += 1;
      m.tick = 0;
      if (m.step < m.sounds.length) { emit({ act: 'sound', clip: m.sounds[m.step] }); return 'next'; }
      const done = stop(false);
      if (done.kind === 'remedy') finishRemedy(done); else finishTrap(done);
      return 'done';
    },
    /** [HerbalRemedy::MagicRound] on a patient: the pool or stat restored, or the poisons treated. */
    remedyRound(index, casterSkill, poisons) {
      const r = H.remedyRound(H.REMEDIES[index], casterSkill);
      if (r.kind === 'poison') { const after = H.treatPoison(poisons, r.potency, r.expungable); emit({ act: 'poisons', poisons: after }); return r; }
      emit({ act: 'restore', kind: r.kind, stat: r.stat ?? null, amount: r.amount });
      return r;
    },
    /** [TrapTriggerDetection::OnTriggerEnter]: the loot's trap sprung on a body. */
    spring(lootId, stockedDate, lootItems, victimId, victim) {
      const p = deps.player();
      const r = P.triggerTrap({ stockedDate, lootItems, victim, roll: deps.roll(), lockpicking: p.lockpicking, level: p.level });
      if (!r.fired) return r;
      emit({ act: 'splash', at: lootId, archive: r.splash.archive, record: r.splash.record, fps: r.splash.fps, lift: r.splash.lift });
      emit({ act: 'sound', clip: r.splash.sound, at: lootId });
      emit({ act: 'removeLoot', id: lootId });
      if (r.effect && r.effect.kind === 'snare') { st.snares.set(victimId, r.effect.potency); emit({ act: 'snare', id: victimId, potency: r.effect.potency }); }
      else if (r.effect) emit({ act: 'bundle', id: victimId, bundle: r.effect.bundle });
      return r;
    },
    /** [<Snare>d__21]'s step on a snared foe: distance from the snare, the foe's Strength. */
    snareFrame(victimId, distance, strength) {
      const potency = st.snares.get(victimId);
      if (potency === undefined) return null;
      const r = P.snareStep(potency, P.snareReducer(strength), distance);
      if (r.knockback) emit({ act: 'knockback', id: victimId, speed: r.knockback.speed, direction: 'toSnare' });
      if (r.holds) st.snares.set(victimId, r.potency);
      else { st.snares.delete(victimId); emit({ act: 'snareFree', id: victimId }); }
      return r;
    },
    /** [LunaStick::MagicRound]: the light's range this round. */
    lunaRound(roundsRemaining) {
      const range = P.lunaRange(roundsRemaining);
      emit({ act: 'lunaLight', range, color: P.LUNA_LIGHT.color });
      return range;
    },
  };
}
