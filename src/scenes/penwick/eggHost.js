// the summoning egg's HOST [SummoningEgg::.ctor, ::Hatch / <Hatch>d__9] as a stepped timeline over
// systems/penwick/summoningEgg.js: the shells and the glow made around the hidden creature, the placeholder capsule for a
// beat, then the shell grown a step at a time with the glow pulsing and the shell spinning, the egg gone and the creature
// let out and made a minion. `deps`: now() (seconds), creatureSize() [width, height], eggColor [r,g,b,a] 0..1, sound.
import { eggShells, placeholder, hatchPlan, glow, hatched } from '../../systems/penwick/summoningEgg.js';

export function createSummoningEgg(deps) {
  let acts = [];
  const emit = (a) => { acts.push(a); return a; };
  const st = { phase: 'idle', nextAt: 0, yScale: 0, plan: null, size: null };

  return {
    state: st,
    drain() { const a = acts; acts = []; return a; },
    /** [::.ctor] + [::Hatch]'s first beat: the shells, the placeholder; the hatch waits placeholder.wait. */
    hatch() {
      const size = deps.creatureSize();
      const sh = eggShells(deps.eggColor);
      const ph = placeholder(size);
      st.size = size;
      st.plan = hatchPlan(size);
      emit({ act: 'shells', outer: sh.outer, inner: sh.inner, light: sh.light, audio: sh.audio });
      emit({ act: 'placeholder', height: ph.height, radius: ph.radius });
      st.phase = 'placeholder';
      st.nextAt = deps.now() + ph.wait;
    },
    /** The timeline's frame: the steps due by now, each its own acts. */
    frame() {
      const now = deps.now();
      while (st.phase !== 'idle' && st.phase !== 'done' && now >= st.nextAt) {
        if (st.phase === 'placeholder') {
          const p = st.plan;
          emit({ act: 'destroyPlaceholder' });
          st.yScale = Math.fround(p.yScaleStart);
          emit({ act: 'shell', scale: [p.xzScale, st.yScale, p.xzScale], dropBelow: p.dropBelow, shown: true });
          if (deps.sound !== null && deps.sound !== undefined) emit({ act: 'sound', clip: deps.sound });
          st.phase = 'grow';
          continue;
        }
        const p = st.plan;
        if (!(st.yScale < p.midHeight)) {
          emit({ act: 'hatched', ...hatched() });
          st.phase = 'done';
          break;
        }
        st.yScale = Math.fround(st.yScale + p.scaleAdjustment);
        const g = glow(deps.eggColor, now);
        emit({ act: 'grow', scale: [p.xzScale, st.yScale, p.xzScale], lift: p.scaleAdjustment, glow: g, spin: p.spin });
        st.nextAt = now + p.stepWait;
      }
    },
  };
}
