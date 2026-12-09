// Decals and particles beyond the renderer's visuals have no door, so fx.list is the inventory a model reads first.

import { fail } from './errors.js';

export function createFx(ctx) {
  const h = ctx.host;
  const magic = () => h.magic ?? null;
  const list = () => {
    const fx = [];
    if (magic()?.spellVisual || h.ctx?.spellVisual) fx.push('spell');
    if (magic()?.skyFire) fx.push('skyFire');
    if (h.hitEffects?.showBloodSplash) fx.push('blood');
    return fx;
  };
  return {
    list,
    commands: {
      'fx.list': () => ({ fx: list() }),
      'fx.spell': ({ from, dir, element, rangeType }) => { const f = magic()?.spellVisual ?? h.ctx?.spellVisual; if (!f) fail('E_UNSUPPORTED', 'no spell visual door here'); f({ from: [...from], dir: [...dir], element, rangeType }); return { ok: true }; },
      'fx.skyFire': ({ from, to }) => { if (!magic()?.skyFire) fail('E_UNSUPPORTED', 'no sky fire here', { fix: 'session.load world' }); magic().skyFire({ from: [...from], to: [...to] }); return { ok: true }; },
      'fx.blood': ({ at, index }) => { if (!h.hitEffects?.showBloodSplash) fail('E_UNSUPPORTED', 'no blood door here', { fix: 'session.load world' }); h.hitEffects.showBloodSplash(index, [...at]); return { ok: true }; },
    },
  };
}
