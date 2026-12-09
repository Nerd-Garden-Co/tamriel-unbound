// the Potion of Seeking's HOST [Seeking::Start, ::AddState, ::MagicRound, ::EvaluateQuestTargetResource,
// ::ShowDirections] over systems/penwick/seeking.js: the effect's rounds on the drinker's Intelligence, each round's
// gate (the roll under threat, the cooldown, the rest), the breath, the quest target's whereabouts and the directions
// to it. `deps`: now(), roll(), player() {isPlayer, intelligence, gender, pos, threatened, resting, loitering},
// targets() -> [{name, kind: 'item' | 'foe' | 'place', inInventory, inWagon, inScene, pos | null, dealtWith}].
import * as S from '../../systems/penwick/seeking.js';

export function createSeekingHost(deps) {
  let acts = [];
  const emit = (a) => { acts.push(a); return a; };
  const st = { rounds: 0, last: 0, live: false };
  const say = (m) => emit(typeof m === 'string' ? { act: 'hud', text: m, args: [] } : { act: 'hud', text: m.key, args: [m.arg] });

  return {
    state: st,
    drain() { const a = acts; acts = []; return a; },
    /** [::Start]: the player alone keeps it, for Intelligence / 2 rounds. */
    start() {
      const p = deps.player();
      const r = S.seekingStart(p.isPlayer, p.intelligence);
      if (!r.keep) { emit({ act: 'end' }); return false; }
      st.rounds = r.rounds;
      st.live = true;
      emit({ act: 'icon', icon: r.icon });
      return true;
    },
    /** [::AddState]: a second potion adds its rounds. */
    addState(incomingRounds) {
      const p = deps.player();
      st.rounds = S.seekingStack(incomingRounds, p.intelligence);
      emit({ act: 'stacked', rounds: st.rounds });
      return st.rounds;
    },
    /** [::MagicRound]: the gate, the breath, the whereabouts of the first unresolved target, the directions; the last round ends. */
    magicRound() {
      if (!st.live) return null;
      const p = deps.player();
      const g = S.seekingRound({ intelligence: p.intelligence, threatened: p.threatened, roll: deps.roll(), time: deps.now(), last: st.last, resting: p.resting, loitering: p.loitering });
      if (g.stamp) st.last = deps.now();
      if (g.breath) emit({ act: 'sound', asset: S.breathAsset(p.gender) });
      if (g.seek) {
        const t = deps.targets()[0] ?? null;
        if (!t) say(S.SEEKING_TEXT.Nothing);
        else if (t.kind === 'foe' && t.dealtWith) say(S.SEEKING_TEXT.AlreadyDealtWithFoe);
        else {
          const w = t.kind === 'item' ? S.questItemWords({ name: t.name, inInventory: t.inInventory, inWagon: t.inWagon, anyResourceInScene: t.inScene }) : { message: t.inScene ? null : S.SEEKING_TEXT.Nothing, directions: t.inScene };
          if (w.message) say(w.message);
          if (w.directions && t.pos) {
            const d = S.directions(p.pos, t.pos);
            emit({ act: 'directions', text: d.text, here: d.here });
            if (d.ends) { this.end(); return g; }
          }
        }
      }
      st.rounds -= 1;
      if (st.rounds <= 0) this.end();
      return g;
    },
    /** [::End]. */
    end() {
      if (!st.live) return;
      st.live = false;
      st.rounds = 0;
      emit({ act: 'end' });
    },
  };
}
