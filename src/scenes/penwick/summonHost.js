// the Penwick summoning spells' HOST [CreateAtronach::Start/::Summon, SummonImp::Start/::Summon,
// Reanimate::Start/::ShowSoulPicker/::StartSummoning/::Summon, Scour::Start/<ScourCorpse>d__14] over the laws in
// systems/penwick/summoning.js + necromancy.js and the egg's timeline (eggHost.js): the spot found by the scan through
// the collider, the component or the trap spent, the creature spawned hidden at the spot with the law's health and
// team, the egg hatched around it (or the imp's cloud), the vessel swapped or raised, the minion added at the end.
// `deps`: now(), roll(), caster() {isPlayer, team, pos, forward, basis, intelligence, luck, submerged, items
// [{group, template, quest, soul, enchantments, artifact, enchanted}]}, ray(from, dir, reach) -> hit|null,
// capsule(a, b, radius) -> bool, corpses(pos, reach) -> [{key, kind, isEnemyClass, flatAngle, feet}],
// creatureSize(mobileType) -> [width, height]. The scene answers a `spawn` act with spawned(pending, id).
import * as S from '../../systems/penwick/summoning.js';
import * as N from '../../systems/penwick/necromancy.js';
import { createSummoningEgg } from './eggHost.js';
import { PENWICK_TUNABLES as T } from '../../systems/penwick/penwickTunables.js';

/** The vendored clips the casts play, by sounds.json's order: WarpIn, ReanimateWarp. */
export const SUMMON_CLIPS = Object.freeze({ warpIn: 13, reanimateWarp: 14 });

export function createSummonHost(deps) {
  let acts = [];
  const emit = (a) => { acts.push(a); return a; };
  let nextPending = 1;
  /** The spawns awaiting the scene's answer: pending -> what hatches around them. */
  const pending = new Map();
  /** The eggs growing, the clouds waiting, the scours mid-splash. */
  const timelines = [];
  let reanimating = null;

  const spot = (c, lift) => {
    const cap = S.SPAWN_CAPSULE();
    const cands = S.spawnCandidates(c.pos, c.basis, lift);
    const chosen = S.chooseSpawn(cands, (cand) => ({ blocked: deps.ray(c.pos, cand.direction, cand.distance) !== null, occupied: deps.capsule([cand.spot[0], cand.spot[1] + cap.halfHeight, cand.spot[2]], [cand.spot[0], cand.spot[1] - cap.halfHeight, cand.spot[2]], cap.radius) }));
    return chosen === null ? null : chosen.spot;
  };
  const say = (m) => emit(typeof m === 'string' ? { act: 'hud', text: m, args: [] } : { act: 'hud', text: m.key, args: m.args ?? [m.arg] });
  /** A creature asked of the scene, hidden until its egg or cloud lets it out. */
  function ask(mobileType, pos, o) {
    const id = nextPending++;
    pending.set(id, { ...o, mobileType });
    emit({ act: 'spawn', pending: id, mobileType, pos, hidden: true, name: o.name, allied: o.team === 1, team: o.team, minHealth: o.minHealth ?? null, maxHealth: o.maxHealth ?? null, bark: o.bark ?? null });
    return id;
  }

  return {
    drain() { const a = acts; acts = []; return a; },
    pending,
    timelines,
    /** The rite waiting on the soul picker: its traps (bag indices), or null. */
    rite: () => (reanimating ? { traps: [...reanimating.traps] } : null),
    /** [CreateAtronach::Start]: the variant 0..3, the spell's chance and magnitude. True when the spell stands. */
    castAtronach({ variant, chanceValue, magnitude }) {
      const c = deps.caster();
      const where = spot(c, 0);
      const r = S.atronachCast({ variant, submerged: c.submerged, items: c.items, spot: where });
      for (const m of r.messages) say(m);
      if (!r.cast) { if (r.refund) emit({ act: 'refund' }); return false; }
      const ch = S.atronachChance(chanceValue, c.intelligence, deps.roll());
      const adj = S.adjustAtronach({ magnitude, luck: c.luck, chanceSuccess: ch.success, casterIsPlayer: c.isPlayer, casterTeam: c.team });
      emit({ act: 'spendComponent', item: r.component });
      ask(r.mobileType, where, { name: r.name, team: adj.team, minHealth: adj.minHealth, maxHealth: adj.maxHealth, egg: { color: r.egg.color.map((x) => x / 255), asset: r.egg.asset, sound: SUMMON_CLIPS.warpIn }, minion: adj.team === 1 });
      return true;
    },
    /** [SummonImp::Start]: the chance rolled as the atronach's; the imp a breath behind its cloud. */
    castImp({ chanceValue }) {
      const c = deps.caster();
      const ch = S.atronachChance(chanceValue, c.intelligence, deps.roll());
      const where = ch.success ? spot(c, T['penwick.summon.impLift']) : null;
      const r = S.impCast({ chanceSuccess: ch.success, spot: where });
      if (!r.cast) { if (r.refund) emit({ act: 'refund' }); return false; }
      ask(r.mobileType, where, { name: r.name, team: 1, cloud: { archive: r.cloud.archive, record: r.cloud.record, wait: r.cloud.placeholderWait }, minion: true });
      return true;
    },
    /** [Reanimate::Start]: the needs, the vessel, one trap raises, several ask (soulPicker act, then pickSoul). */
    castReanimate({ chanceValue }) {
      const c = deps.caster();
      const loots = deps.corpses(c.pos, T['penwick.necro.vesselReach']);
      const r = N.reanimateCast({ alreadyCasting: reanimating !== null, items: c.items, loots });
      for (const m of r.messages) say(m);
      if (!r.cast) { if (r.refund) emit({ act: 'refund' }); return false; }
      reanimating = { vessel: loots[r.vessel], chanceValue, traps: r.traps };
      if (r.picker) { emit({ act: 'soulPicker', traps: r.traps }); return true; }
      this.pickSoul(r.traps[0]);
      return true;
    },
    /** [::ShowSoulPicker]'s answer: null cancels the rite (the cost refunded). */
    pickSoul(trapIndex) {
      if (!reanimating) return false;
      const rite = reanimating;
      reanimating = null;
      if (trapIndex === null || trapIndex === undefined) { emit({ act: 'refund' }); return false; }
      const c = deps.caster();
      const trap = c.items[trapIndex];
      const toll = N.ritualToll({ trap, casterIsPlayer: c.isPlayer });
      emit({ act: 'toll', health: toll.health, fatigue: toll.fatigue, sound: toll.sound, blood: toll.blood, trap: { index: trapIndex, soul: toll.trap.soul, value: toll.trap.value }, factions: toll.factions });
      // [::Summon]: the liches draw one roll before the chance, the rest none - drawn here in the IL's order
      const kind = N.raisedKind(rite.vessel.kind, trap.soul);
      const rolls = [];
      if (kind === N.LICH || kind === N.ANCIENT_LICH) rolls.push(deps.roll());
      rolls.push(deps.roll());
      const raise = N.raiseMinion({ vesselKind: rite.vessel.kind, soulType: trap.soul, baseMinHealth: 0, luck: c.luck, intelligence: c.intelligence, chanceValue: rite.chanceValue, casterIsPlayer: c.isPlayer, casterTeam: c.team, rolls });
      emit({ act: 'removeCorpse', key: rite.vessel.key });
      ask(raise.kind, rite.vessel.feet, { name: raise.name, team: raise.team, minHealth: raise.minHealth, maxHealth: raise.maxHealth, bark: raise.bark, egg: { color: N.RITUAL.egg.color.map((x) => x / 255), asset: N.RITUAL.egg.asset, sound: SUMMON_CLIPS.reanimateWarp }, minion: raise.team === 1 });
      return true;
    },
    /** [Scour::Start]: the vessel in reach becomes a skeleton's corpse after the splash. */
    castScour() {
      const c = deps.caster();
      const loots = deps.corpses(c.pos, T['penwick.necro.vesselReach']);
      const r = N.scour(loots);
      for (const m of r.messages) say(m);
      if (!r.cast) { if (r.refund) emit({ act: 'refund' }); return false; }
      const sp = r.splash;
      const pos = [0, 1, 2].map((i) => c.pos[i] + c.forward[i] * sp.forward + (i === 1 ? sp.up : 0));
      emit({ act: 'splash', archive: sp.archive, record: sp.record, fps: sp.fps, sound: sp.sound, pos });
      timelines.push({ kind: 'scour', at: deps.now() + r.wait, key: loots[r.vessel].key, corpseOf: r.corpseOf });
      return true;
    },
    /** The scene's answer to a spawn act: the creature stands hidden; its egg or cloud begins. */
    spawned(pendingId, id) {
      const o = pending.get(pendingId);
      if (!o) return;
      pending.delete(pendingId);
      if (o.egg) {
        const egg = createSummoningEgg({ now: deps.now, creatureSize: () => deps.creatureSize(o.mobileType), eggColor: o.egg.color, sound: o.egg.sound });
        egg.hatch();
        for (const a of egg.drain()) emit({ ...a, id });
        timelines.push({ kind: 'egg', egg, id, minion: o.minion, bark: o.bark ?? null });
      } else if (o.cloud) {
        emit({ act: 'cloud', id, archive: o.cloud.archive, record: o.cloud.record });
        timelines.push({ kind: 'cloud', at: deps.now() + o.cloud.wait, id, minion: o.minion });
      }
    },
    /** The timelines' frame: eggs grown, clouds cleared, scours swapped; a creature let out is a minion. */
    frame() {
      const now = deps.now();
      for (let i = timelines.length - 1; i >= 0; i--) {
        const t = timelines[i];
        if (t.kind === 'egg') {
          t.egg.frame();
          let done = false;
          for (const a of t.egg.drain()) {
            if (a.act === 'hatched') { done = true; emit({ act: 'show', id: t.id }); if (t.bark !== null) emit({ act: 'bark', id: t.id, sound: t.bark }); if (t.minion) emit({ act: 'addMinion', id: t.id }); }
            else emit({ ...a, id: t.id });
          }
          if (done) timelines.splice(i, 1);
        } else if (t.kind === 'cloud' && now >= t.at) {
          emit({ act: 'show', id: t.id });
          if (t.minion) emit({ act: 'addMinion', id: t.id });
          timelines.splice(i, 1);
        } else if (t.kind === 'scour' && now >= t.at) {
          emit({ act: 'corpseSwap', key: t.key, corpseOf: t.corpseOf });
          timelines.splice(i, 1);
        }
      }
    },
  };
}
