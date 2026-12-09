// A trailer's project cannot name the `window.__naval` global, so each probe is a `naval.*` verb validated like every other command.
// Hull poses are read for the camera's ship-relative rigs (camera.js `attach` / `ship:<id>`).
// With no probe (not the shot lane, or no sea in this boot) the door answers E_HOST rather than guessing.

import { fail } from './errors.js';

/** The hulls a ship may be launched as (the naval host's class ids). */
export const HULLS = Object.freeze(['SmallShip', 'Sloop', 'merchantCarrack', 'merchantCoaster', 'pirateBrigantine', 'warGalley']);
/** The tempers the AI sails under (systems/naval/navalAI.js TEMPERS): a passer-by that never engages is `peaceful`. */
export const TEMPERS = Object.freeze(['peaceful', 'dutiful', 'bold', 'wary']);
const r1 = (v) => Math.round(v * 10) / 10;

export function createNaval(ctx) {
  const probe = () => {
    const n = ctx.win?.__naval;
    if (!n) fail('E_HOST', 'no naval door on this boot', { fix: 'boot the world host on the shot lane with a sea: session.load { scene: "world", extra: { test: "sea", naval: "v2", ocean: "v2" } } (world.js installShotProbes sets window.__naval)' });
    return n;
  };
  const entry = (id) => {
    const e = probe()._sea?.get?.(id);
    if (!e) fail('E_UNKNOWN_ACTOR', `no ship ${id}`, { fix: 'naval.list names them' });
    return e;
  };
  const stateOf = (e) => ({ id: e.id, hull: e.ship.cls?.id ?? null, owner: e.owner ?? null, pos: (e.ship.pos ?? [0, 0, 0]).map(r1), yaw: e.ship.yaw ?? 0, heel: e.ship.heel ?? 0, mode: e.ship.mode ?? null, state: e.ship.damage?.state ?? null, hull_share: e.ship.damage?.hullShare ? Math.round(e.ship.damage.hullShare() * 100) / 100 : null, temper: e.ship.temper ?? null });
  /** A hull's pose for the camera: scene feet and heading, null when it is gone. */
  // A rig names a hull as text (`ship:3`, `ship:spawned:2`, `ship:last`), because a project writes its rigs before the sea answers an id.
  const spawned = [];
  const keyOf = (id) => { const s = String(id); if (s === 'last') return spawned.at(-1) ?? null; const m = /^spawned:(\d+)$/.exec(s); if (m) return spawned[Number(m[1]) - 1] ?? null; return /^\d+$/.test(s) ? Number(s) : s; };
  const poseOf = (id) => { const key = keyOf(id); const e = key == null ? null : ctx.win?.__naval?._sea?.get?.(key); return e ? { pos: [...e.ship.pos], yaw: e.ship.yaw ?? 0, heel: e.ship.heel ?? 0 } : null; };
  const spawn = ({ hull, range, bearing, yaw, temper }) => {
    const n = probe();
    const id = n.spawnShip(hull, { range, bearing, yaw: yaw ?? null, temper: temper ?? null });
    if (id == null) fail('E_RANGE', `the sea refused a ${hull} at ${range} m, bearing ${bearing}`, { fix: 'a point on open water inside the streamed sea; naval.list shows what stands' });
    spawned.push(id);
    return { ...stateOf(entry(id)), spawned: spawned.length };
  };
  return {
    poseOf,
    commands: {
      'naval.list': () => { const n = probe(); return { ships: [...(n._sea?.values?.() ?? [])].map(stateOf), stat: n.stat?.() ?? null }; },
      'naval.state': ({ id }) => stateOf(entry(id)),
      'naval.spawn': (p) => spawn(p),
      'naval.convoy': ({ hulls, range, bearing, spacing, yaw }) => {
        // line astern along the bearing: each hull `spacing` metres further out, every bow on the same heading
        const ships = hulls.map((hull, i) => spawn({ hull, range: range + i * spacing, bearing, yaw: yaw ?? bearing + Math.PI, temper: 'peaceful' }));
        return { ships };
      },
      'naval.sail': ({ dir }) => { if (dir !== 1 && dir !== -1) fail('E_PARAMS', `dir ${dir} is no step`, { fix: '+1 more sail or -1 less' }); return { handled: !!probe().sailLadder?.(dir) }; },
      'naval.activate': ({ boatTrigger }) => { const n = probe(); return { ok: true, answered: n.activate?.({ boatTrigger: !!boatTrigger }) ?? null }; },
      'naval.damage': ({ id, hull, sail, crew }) => {
        const e = entry(id);
        if (!e.ship.damage?.apply) fail('E_UNSUPPORTED', 'this hull takes no damage', { fix: 'a built ship (naval.list built: true)' });
        e.ship.damage.apply({ hull: hull ?? 0, sail: sail ?? 0, crew: crew ?? 0 }, 0);
        return stateOf(e);
      },
      'naval.engage': ({ id, on }) => { const e = entry(id); e.ship.temper = on ? 'bold' : 'peaceful'; return stateOf(e); },
    },
  };
}
