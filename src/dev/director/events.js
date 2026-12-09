// Events are read off the state at each frame foot rather than hooked into the hosts, so no host line is touched.
// A subscriber sees the same frame numbers the captures carry.

export const EVENT_NAMES = Object.freeze(['frameDone', 'hurt', 'die', 'cast', 'scene', 'cue', 'capture']);

export function createEvents(ctx) {
  const on = new Set();
  const listeners = new Map();
  let deliver = null;
  const emit = (name, data = {}) => {
    const d = { frame: ctx.clock.frame(), ...data };
    for (const fn of listeners.get(name) ?? []) { try { fn(d); } catch (e) { console.warn('[director] a listener threw:', e?.message ?? e); } }
    for (const fn of listeners.get('all') ?? []) { try { fn({ name, ...d }); } catch (e) { console.warn('[director] a listener threw:', e?.message ?? e); } }
    if (deliver && (on.has(name) || on.has('all'))) deliver(name, d);
  };
  const last = { hp: null, dead: null, missiles: null, mode: null, foesDead: new Set() };
  ctx.clock.onFoot((frame) => {
    const h = ctx.host, e = h.playerEntity;
    emit('frameDone', { frame });
    if (e) {
      if (last.hp != null && e.health < last.hp) emit('hurt', { hp: e.health, from: last.hp });
      const dead = !((e.health ?? 0) > 0);
      if (last.dead === false && dead) emit('die', { id: 'player' });
      last.hp = e.health; last.dead = dead;
    }
    const missiles = h.magic?.missileCount?.() ?? null;
    if (missiles != null && last.missiles != null && missiles > last.missiles) emit('cast', { missiles });
    last.missiles = missiles;
    const mode = h.mode?.() ?? h.kind;
    if (last.mode != null && mode !== last.mode) emit('scene', { mode, from: last.mode });
    last.mode = mode;
    for (const a of ctx.actor.foes()) {
      const id = ctx.actor.idOf(a);
      if (a.dead && !last.foesDead.has(id)) { last.foesDead.add(id); emit('die', { id, type: a.mobileType ?? null }); }
    }
  });
  return {
    emit,
    deliver(fn) { deliver = fn; },
    listen(name, fn) { (listeners.get(name) ?? listeners.set(name, new Set()).get(name)).add(fn); },
    unlisten(name, fn) { listeners.get(name)?.delete(fn); },
    commands: {
      'events.on': ({ name }) => { on.add(name); return { on: [...on] }; },
      'events.off': ({ name }) => { if (name === 'all') on.clear(); else on.delete(name); return { on: [...on] }; },
      'events.list': () => ({ names: [...EVENT_NAMES], on: [...on] }),
    },
  };
}
