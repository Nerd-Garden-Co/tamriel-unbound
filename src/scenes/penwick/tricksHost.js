// the dirty tricks' HOST - the blinding [DirtyTricks::CheckEnemyBlindAttempt, ::AttemptBlindByPlayer,
// ::AttemptBlind, ::BlindVictim; Blind::ApplyBlindStatus, ::ConstantEffect, ::End, ::AddState], the pebbles and the
// diversion [::RefillPebblesOfSkulduggery, ::AttemptDiversion, <DoDiversion>d__23], the boot [::AttemptBoot,
// ::CheckKnockAttempt] over systems/penwick/blinding.js + bootDiversion.js: the sneaky foes' frame, the player's try,
// the contest, the victim pushed and bled and bundled, the blind effect's hold on a body's senses and its end, the
// pebbles refilled, the throw's target and its lure, the boot swung and the kick landed. `deps`: now(), roll(),
// features() {blinding, diversion, boot}, monsterUniversity(), player() {pickpocket, level, agility, luck, submerged,
// paralyzed, blind, pebbles: null | {condition, max}, athleticism, improvedAthleticism, criticalStrike, strength,
// swimming, concealed}.
import * as B from '../../systems/penwick/blinding.js';
import * as D from '../../systems/penwick/bootDiversion.js';

export function createTricksHost(deps) {
  let acts = [];
  const emit = (a) => { acts.push(a); return a; };
  const st = { enemyLast: 0, playerLast: 0, pebblesLast: 0, diversionLast: 0, booting: false };
  const say = (m) => emit(typeof m === 'string' ? { act: 'hud', text: m, args: [] } : { act: 'hud', text: m.key, args: [m.arg] });

  /** [::AttemptBlind] + [::BlindVictim] + the hold: the contest's rolls drawn ahead (the resistant save, then the chance). */
  function blind(trickster, victim, body) {
    const rolls = [deps.roll(), deps.roll()];
    const c = B.attemptBlind({ trickster, victim, monsterUniversity: deps.monsterUniversity(), rolls });
    emit({ act: 'sound', clip: c.sound });
    if (!c.blinded) return c;
    const v = B.blindVictim(body, trickster.isPlayer);
    if (v.knockback) emit({ act: 'knockback', id: body.id, speed: v.knockback.speed, direction: v.knockback.direction });
    if (v.blood) emit({ act: 'blood', index: v.blood.index, at: v.blood.at });
    emit({ act: 'bundle', id: body.id, bundle: v.bundle });
    return c;
  }

  return {
    state: st,
    drain() { const a = acts; acts = []; return a; },
    /** [::CheckEnemyBlindAttempt]: the sneaky foes' frame. entities as enemyBlindPick reads them (+ id, trickster, victim, body). */
    enemyFrame(entities) {
      const g = B.enemyBlindTick({ enabled: deps.features().blinding, roll: deps.roll(), time: deps.now(), last: st.enemyLast });
      if (!g.proceed) return g;
      const pick = B.enemyBlindPick(entities);
      if (!pick) return { proceed: true, why: 'none' };
      st.enemyLast = deps.now();
      const e = entities[pick.index];
      if (pick.tallyStreetwise) emit({ act: 'tally', skill: B.STREETWISE_SKILL, n: pick.tallyStreetwise });
      const c = blind(e.trickster, e.victim, e.body);
      return { proceed: true, why: null, index: pick.index, blinded: c.blinded };
    },
    /** [::AttemptBlindByPlayer]: the player's try on a victim; the hostile act is the scene's (the lockpick host's). */
    playerBlind(victim, body) {
      const p = deps.player();
      const t = B.playerBlindTry({ submerged: p.submerged, paralyzed: p.paralyzed, blind: p.blind, luck: p.luck, time: deps.now(), last: st.playerLast });
      if (!t.proceed) return t;
      st.playerLast = deps.now();
      for (const x of t.tally) emit({ act: 'tally', skill: x.skill, n: x.amount });
      if (t.handWave) emit({ act: 'handWave' });
      const c = blind({ isPlayer: true, pickpocket: p.pickpocket, level: p.level, agility: p.agility }, victim, body);
      return { ...t, blinded: c.blinded, chance: c.chance };
    },
    /** [Blind::ApplyBlindStatus] on a body the bundle reached. */
    blindStatus(b) {
      const r = B.applyBlindStatus(b);
      if (r.icon) emit({ act: 'icon', id: b.id, icon: r.icon });
      if (r.hudBlack) emit({ act: 'hudBlack', on: true });
      for (const m of r.messages) say(m);
      if (r.roundsRemaining !== null) emit({ act: 'rounds', id: b.id, rounds: r.roundsRemaining });
      if (r.senses) emit({ act: 'senses', id: b.id, sightRadius: r.senses.sightRadius, originalSight: r.senses.originalSight, originalHearing: r.senses.originalHearing });
      return r;
    },
    /** [Blind::ConstantEffect] on a blinded foe: its hearing from the target's noise; the target lost on a roll. */
    blindFrame(id, f) {
      const r = B.blindSensesFrame({ ...f, targetLoudness: B.baseLoudness(f.target), roll: deps.roll() });
      if (r.hearingRadius !== null) emit({ act: 'hearing', id, hearingRadius: r.hearingRadius });
      if (r.lost) emit({ act: 'loseTarget', id });
      return r;
    },
    /** [Blind::End]. */
    blindEnd(id, e) {
      const r = B.blindEnd(e);
      if (r.fadeFromBlack !== null) emit({ act: 'hudBlack', on: false, fade: r.fadeFromBlack });
      if (r.senses) emit({ act: 'senses', id, sightRadius: r.senses.sightRadius, hearingRadius: r.senses.hearingRadius });
      return r;
    },
    /** [::RefillPebblesOfSkulduggery]: the frame's refill. */
    refillPebbles() {
      const p = deps.player();
      const r = D.refillPebbles({ enabled: deps.features().diversion, time: deps.now(), last: st.pebblesLast, pebbles: p.pebbles, luck: p.luck, roll: deps.roll() });
      if (r.tried) st.pebblesLast = deps.now();
      if (p.pebbles && r.condition !== null && r.condition !== p.pebbles.condition) emit({ act: 'pebbles', condition: r.condition });
      return r;
    },
    /** [::AttemptDiversion]: hit {point, normal, distance}, foeAhead null | {blind}. */
    diversion(hit, foeAhead) {
      const p = deps.player();
      const r = D.attemptDiversion({ submerged: p.submerged, luck: p.luck, pebbles: p.pebbles ? { condition: p.pebbles.condition } : null, time: deps.now(), last: st.diversionLast, foeAhead, hit });
      for (const m of r.messages) say(m);
      if (!r.thrown) return r;
      if (r.stampTime) st.diversionLast = deps.now();
      if (r.pebblesCost) emit({ act: 'pebbles', condition: p.pebbles.condition - r.pebblesCost });
      if (r.handWave) emit({ act: 'handWave' });
      emit({ act: 'sound', clip: r.sound, pitch: D.DIVERSION_SOUND.pitch });
      emit({ act: 'throw', target: r.target, delay: r.delay, kind: r.kind });
      return r;
    },
    /** [<DoDiversion>d__23]'s landing: the clatter, the foes lured to the target. */
    diversionLanded(target, entities) {
      const r = D.diversionLured(entities);
      emit({ act: 'sound', clip: r.sound, at: target });
      for (const id of r.lured) emit({ act: 'lure', id, target, linger: r.linger });
      return r;
    },
    /** [::AttemptBoot]: the swing begins unless one is swinging. */
    boot() {
      const r = D.attemptBoot(st.booting);
      if (r.kick) { st.booting = true; emit({ act: 'sound', clip: r.sound }); emit({ act: 'bootSwing', attackDirection: r.attackDirection }); }
      return r;
    },
    /** [::CheckKnockAttempt]: the kick lands or not; the swing done. */
    kick(victim, lineHit, runToward) {
      const p = deps.player();
      st.booting = false;
      const r = D.knockAttempt({ player: { athleticism: p.athleticism, improvedAthleticism: p.improvedAthleticism, criticalStrike: p.criticalStrike, agility: p.agility, strength: p.strength, swimming: p.swimming, concealed: p.concealed }, victim, monsterUniversity: deps.monsterUniversity(), lineHit, runToward, roll: deps.roll() });
      emit({ act: 'fatigue', amount: r.fatigue });
      if (r.hostileAct) emit({ act: 'hostileAct', id: victim.id });
      if (!r.landed) return r;
      emit({ act: 'sound', clip: r.sound });
      emit({ act: 'knockback', id: victim.id, speed: r.speed, direction: 'away' });
      for (const x of r.tally) emit({ act: 'tally', skill: x.skill, n: x.amount });
      if (r.breakConcealment) emit({ act: 'breakConcealment' });
      return r;
    },
  };
}
