// The seed is the pins' mulberry32, replacing Math.random, so a boot is the same boot every run.
// The headless chargen runs through the real applyHeadlessChargen so the boot matches a player's.

import { BUILD_TAG } from '../../buildTag.js';
import { fpArm } from '../../combat/fpArm.js';
import { mwViewTogglePerspective, mwViewCanTogglePerspective } from '../../player/mwView.js';
import { clockHeld, oweFrames } from '../../systems/directorClock.js';
import { fail } from './errors.js';
import { sessionUrl } from './sessionUrl.js';

/** The session.ready wait when a call names none (ms) - a cold world boot streams for tens of seconds. */
export const READY_TIMEOUT_MS = 60_000;

const mulberry32 = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export function createSession(ctx) {
  const h = ctx.host;
  const win = ctx.win;
  const nativeRandom = Math.random;
  let seed = 0;
  const info = () => ({ schemaVersion: ctx.schema.version, host: h.kind, build: BUILD_TAG, mode: h.mode?.() ?? h.kind, walk: !!h.walkMode, params: Object.fromEntries(h.params?.entries?.() ?? []), frame: ctx.clock.frame(), seed, families: ctx.families, url: win?.location?.href ?? null });
  const caps = () => ({ host: h.kind, families: ctx.families, fx: ctx.families.fx ? ['spell', 'skyFire', 'blood'].filter((f) => (f === 'spell' ? !!(h.magic?.spellVisual || h.ctx?.spellVisual) : f === 'skyFire' ? !!h.magic?.skyFire : !!h.hitEffects?.showBloodSplash)) : [], sky: h.kind === 'world', piles: h.kind === 'world', windows: h.kind === 'world', oracle: h.kind === 'world', body: { canThird: !!fpArm.canThirdPerson?.(), third: !!fpArm.thirdActive?.() }, weather: h.WEATHER_TYPES ?? [], canvas: { width: h.canvas?.width ?? 0, height: h.canvas?.height ?? 0 } });
  const url = (p) => sessionUrl(p, win?.location?.pathname ?? '/play/');
  const ready = (timeoutMs) => new Promise((resolve, reject) => {
    const t0 = Date.now();
    const poll = () => {
      if (win?.__shotReady && (h.streamIdle?.() ?? true)) return resolve({ frame: ctx.clock.frame(), ms: Date.now() - t0 });
      if (Date.now() - t0 > timeoutMs) return reject(Object.assign(new Error(`not ready after ${timeoutMs} ms`), { code: 'E_STATE' }));
      if (clockHeld()) oweFrames(1);
      setTimeout(poll, 50);
    };
    poll();
  });
  return {
    info,
    commands: {
      'session.info': () => info(),
      'session.caps': () => caps(),
      'session.load': (p) => { const u = url(p); setTimeout(() => win.location.assign(u), 0); return { url: u }; },
      'session.reload': () => { setTimeout(() => win.location.reload(), 0); return { ok: true }; },
      'session.ready': ({ timeoutMs }) => ready(timeoutMs ?? READY_TIMEOUT_MS),
      'session.seed': ({ seed: s }) => { seed = s; Math.random = s ? mulberry32(s) : nativeRandom; return { ok: true }; },
      'session.chargen': async ({ class: cls }) => { if (!h.chargen) fail('E_HOST', 'no chargen door here', { fix: 'session.load with class: N' }); await h.chargen(cls); return { spells: (h.playerEntity.spells ?? []).length, class: cls }; },
      'session.body': ({ view }) => {
        const third = () => !!fpArm.thirdActive?.();
        if (view !== 'query' && (view === 'third') !== third()) {
          if (!mwViewCanTogglePerspective()) fail('E_UNSUPPORTED', 'no body can turn the view', { fix: 'the Morrowind data (the operator\'s own install) must be loaded and play mode on' });
          mwViewTogglePerspective();
        }
        return { third: third(), canThird: !!fpArm.canThirdPerson?.() };
      },
    },
  };
}
