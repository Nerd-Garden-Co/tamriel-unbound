// the Illusory Decoy's HOST - the effect's life [IllusoryDecoy::Start, ::MagicRound, ::ConstantEffect, ::End,
// ::Summon, ::CreateDecoy, <RunDecoy>d__41] over systems/penwick/decoy.js + decoyCatalog.js: the spot found by the scan,
// the destination the caster looks at, the creature by the caster's tongues, the double made and run to its target
// with the arrival blink, the rounds' maintain roll, the frame's agitation / proximity / missiles. `deps` is the world:
// now(), roll(), caster() {isPlayer, team, pos, forward, basis, cameraPitch, willpower, personality, skills, concealed,
// submerged, gender, reputation, inDarkness}, ray(from, dir, reach), capsule(a, b, radius), altitude(pos) -> number|null,
// decoy() {pos, team, entityType, gender, languageSkill, skillValue, flying, targetIsDecoyTarget}, bystanders(pos, reach),
// missiles(pos, reach) [{id, alreadyIgnored, distance, caster: {pos, sensesTargetIsDecoy}|null}].
import * as D from '../../systems/penwick/decoy.js';
import * as C from '../../systems/penwick/decoyCatalog.js';
import { PENWICK_TUNABLES as T } from '../../systems/penwick/penwickTunables.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const hyp = (v) => Math.hypot(v[0], v[1], v[2]);

export function createDecoyEffect(deps) {
  let acts = [];
  const emit = (a) => { acts.push(a); return a; };
  const st = { magnitude: 0, decoy: false, decoyType: null, decoyPos: null, targetPos: null, atTargetDestination: false, firstRound: true, lastAgitate: 0, ended: false, run: null };

  /** [::CanMoveTo]: a clear ray to the spot and a clear capsule there. */
  const canMoveTo = (from, dir, dist) => {
    if (deps.ray(from, dir, dist) !== null) return null;
    const spot = add(from, scale(dir, dist));
    const c = D.MOVE_CAPSULE();
    return deps.capsule([spot[0], spot[1] + c.halfHeight, spot[2]], [spot[0], spot[1] - c.halfHeight, spot[2]], c.radius) ? null : spot;
  };
  function end(why) {
    if (st.ended) return;
    st.ended = true;
    emit({ act: 'end', why, sparkles: st.decoy ? st.decoyPos : null, destroyDecoy: st.decoy, destroyTarget: st.targetPos !== null });
    st.decoy = false;
  }

  return {
    state: st,
    drain() { const a = acts; acts = []; return a; },
    /** [::Start]: the magnitude, the spot, the destination, the summon; no spot refunds and ends. */
    start(magnitudeRaw) {
      const c = deps.caster();
      st.magnitude = D.decoyMagnitude(magnitudeRaw);
      emit({ act: 'subscribe' });
      const scan = D.spawnCandidates(c.pos, c.basis, c.isPlayer ? c.cameraPitch : null);
      const chosen = D.chooseSpawn(scan.candidates, (cand) => { const spot = canMoveTo(c.pos, cand.direction, cand.reach); return { blocked: spot === null, occupied: false }; });
      const outcome = D.startOutcome(chosen !== null);
      if (!outcome.summon) { emit({ act: 'refund' }); end('no-spot'); return false; }
      const loc = scan.candidates[chosen].spot;
      const hit = deps.ray(c.pos, c.forward, T['penwick.decoy.destinationReach']);
      const dest = D.finalDestination({ position: c.pos, forward: c.forward, hitPoint: hit ? hit.point : null });
      // [::Summon]: the creature by the catalogue, then the double.
      const samples = C.flyingPathSamples(loc, dest);
      const needsFlying = C.needsFlyingDecoy({ submerged: c.submerged, locAltitude: C.altitude(deps.altitude(loc)), destAltitude: C.altitude(deps.altitude(dest)), pathAltitudes: samples.points.map((p) => C.altitude(deps.altitude(p))) });
      const type = C.decoyType({ needsFlying, skills: c.skills, casterIsPlayer: c.isPlayer, submerged: c.submerged }, deps.roll);
      const gender = D.decoyGender({ roll: deps.roll(), reputation: c.reputation, playerGender: c.gender });
      st.decoy = true;
      st.decoyType = type;
      st.decoyPos = loc;
      st.targetPos = dest;
      emit({ act: 'spawn', type, pos: loc, gender, name: D.decoyName(type), reaction: 0 });
      const d = deps.decoy();
      const adjust = D.adjustDecoy({ magnitude: st.magnitude, decoyEntityType: d.entityType, casterIsPlayer: c.isPlayer, casterTeam: c.team, mobileGender: gender, inDarkness: c.inDarkness, altitude: C.altitude(deps.altitude(loc)), flying: d.flying });
      emit({ act: 'adjust', ...adjust, immunities: D.reapplyEffects() });
      emit({ act: 'target', pos: dest, name: D.DECOY_TARGET_NAME });
      st.lastAgitate = D.initialAgitate(deps.now(), deps.roll());
      st.run = { phase: 'blink', steps: D.blinkSchedule(), step: 0, nextAt: deps.now(), lastPosition: [0, 0, 0] };
      emit({ act: 'hostileTo', target: 'decoyTarget' });
      return true;
    },
    /** [::MagicRound]: the maintain roll after the first round. */
    magicRound() {
      if (st.ended || !st.decoy) return;
      const c = deps.caster();
      const d = deps.decoy();
      const r = D.maintainRoll({ firstRound: st.firstRound, skillValue: d.skillValue, willpower: c.willpower, personality: c.personality, roll: st.firstRound ? 0 : deps.roll() });
      if (r.rolled && !r.kept) { emit({ act: 'hud', text: r.text, args: [d.languageSkill] }); end('maintain'); }
      st.firstRound = false;
    },
    /** [::ConstantEffect]: the frame's reapply, verify, agitate, proximity, missiles; no decoy ends. */
    constantEffect() {
      if (st.ended) return;
      if (!st.decoy) { end('gone'); return; }
      const c = deps.caster();
      const d = deps.decoy();
      emit({ act: 'reapply', ...D.reapplyEffects() });
      const v = D.verifyDecoyTarget({ atTargetDestination: st.atTargetDestination, targetIsDecoyTarget: d.targetIsDecoyTarget, casterIsPlayer: c.isPlayer, decoyTeam: d.team, casterTeam: c.team });
      if (v.retarget) { emit({ act: 'clearTarget' }); emit({ act: 'hostileTo', target: 'decoyTarget' }); }
      if (v.team !== null) { emit({ act: 'team', team: v.team }); emit({ act: 'clearTarget' }); }
      const rows = deps.bystanders(d.pos, Math.fround(Math.fround(c.personality / T['penwick.decoy.agitateRadiusDivisor']) + T['penwick.decoy.agitateRadiusBase']));
      const a = D.agitate({ time: deps.now(), lastAgitate: st.lastAgitate, personality: c.personality, casterIsPlayer: c.isPlayer, casterTeam: c.team, entities: rows }, deps.roll);
      if (a.due) st.lastAgitate = a.lastAgitate;
      if (a.sound) { const snd = D.attractSound({ decoyEntityType: d.entityType, gender: d.gender }); emit({ act: 'attract', asset: snd.asset, bark: snd.bark, radius: a.radius }); }
      for (const foe of a.foes) { if (foe.clearTarget) emit({ act: 'foeClearTarget', id: rows[foe.index].id }); emit({ act: 'foeHostileTo', id: rows[foe.index].id, target: 'decoy' }); }
      const prox = D.casterProximity({ concealed: c.concealed, distance: Math.fround(hyp(sub(c.pos, d.pos))), magnitude: st.magnitude });
      if (prox.end) { end('proximity'); return; }
      const ms = deps.missiles(d.pos, T['penwick.decoy.missileScan']);
      const sweep = D.missileSweep(ms.map((m) => ({ alreadyIgnored: m.alreadyIgnored, distance: m.distance })));
      for (const x of sweep.acts) {
        const m = ms[x.index];
        if (x.ignore) emit({ act: 'ignoreMissile', id: m.id });
        if (x.dodge) {
          const plan = D.dodgePlan({ decoyPos: d.pos, hasCaster: m.caster !== null, casterSensesTargetIsDecoy: m.caster ? m.caster.sensesTargetIsDecoy : null, casterPos: m.caster ? m.caster.pos : [0, 0, 0], magnitude: st.magnitude }, m.caster !== null ? deps.roll() : 0);
          if (plan) {
            emit({ act: 'colliderOff' });
            const moved = D.dodgeMove(d.pos, plan, (dir) => canMoveTo(d.pos, dir, plan.dist));
            if (moved) { emit({ act: 'move', pos: moved }); st.decoyPos = moved; }
            emit({ act: 'colliderOn' });
          }
        }
        if (x.end) { end('missile'); return; }
      }
    },
    /** [::OnNewReadySpellEventHandler]. */
    onNewReadySpell() { const r = D.onNewReadySpell(st.decoy && !st.ended); if (r.end) { emit({ act: 'hud', text: r.text, args: [] }); end('readySpell'); } },
    /** [::End] from the outside (the decoy's death, the duration). */
    end(why) { end(why ?? 'outside'); },
    /** [<RunDecoy>d__41]: the blink, then the run to the target polled every 0.1 until arrived. */
    frame() {
      if (!st.run || st.ended || !st.decoy) return;
      const now = deps.now();
      const r = st.run;
      while (now >= r.nextAt) {
        if (r.phase === 'blink') {
          if (r.step < r.steps.length) { const b = r.steps[r.step++]; emit({ act: 'shown', shown: b.shown }); r.nextAt = now + b.wait; continue; }
          emit({ act: 'shown', shown: true });
          r.phase = 'travel';
          r.lastPosition = [0, 0, 0];
          continue;
        }
        if (r.phase === 'travel') {
          const d = deps.decoy();
          const toTarget = Math.fround(hyp(sub(d.pos, st.targetPos)));
          const moved = Math.fround(hyp(sub(d.pos, r.lastPosition)));
          if (D.arrived(toTarget, moved)) st.atTargetDestination = true;
          r.lastPosition = d.pos;
          if (st.atTargetDestination) {
            const rest = D.ARRIVAL();
            emit({ act: 'arrived', sight: rest.sight, hearing: rest.hearing });
            r.phase = 'done';
            break;
          }
          r.nextAt = now + D.ARRIVAL().poll;
          continue;
        }
        break;
      }
    },
  };
}
