// Loose things a shot stages reuse the host's own loot-pile drop; models and lights have no door in the JS renderer yet.

import { fail } from './errors.js';

export function createProp(ctx) {
  const h = ctx.host;
  const piles = () => (h.kind === 'world' ? (h.droppedLoot?.activePiles?.() ?? []) : (h.ctx?.dropped?.() ?? []));
  return {
    commands: {
      'prop.list': () => ({ piles: piles().map((pl) => ({ count: pl.items?.length ?? 0, pos: (pl.pos ?? pl.feet ?? [0, 0, 0]).map((v) => Math.round(v * 10) / 10), flat: !!pl.batch })) }),
      'prop.pile': ({ at, items }) => {
        if (h.kind !== 'world' || !h.droppedLoot?.dropPile) fail('E_HOST', 'piles drop in the world host', { fix: 'session.load world' });
        const pack = h.playerEntity.items ?? [];
        const taken = items.map((i) => pack[i]).filter(Boolean);
        for (const it of taken) pack.splice(pack.indexOf(it), 1);
        h.droppedLoot.dropPile(taken, [...at]);
        return { count: taken.length, piles: piles().length };
      },
    },
  };
}
