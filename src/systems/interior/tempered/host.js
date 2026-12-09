// Tempered Interiors 0.81 - the port's side of the mod: an interior context read into the law's room, the collider
// answering as the mod's Physics did, and the plan turned into what the host draws - per-placement texture remaps,
// placements to drop or tilt, the lamps' replacements with their lights and hangers, the decals, the filth and the
// rats. Pure over its inputs; interiorContext.js / worldModes.js call it on entry (the design notes).
import { unityMaterialName } from '../../immersiveFootsteps.js';
import { worldAabb } from '../../../player/activate.js';
import { dayOfYearFromMinutes } from '../../gameDate.js';
import { add, norm, scale, swapFlatPosition, UP } from './utility.js';
import { lightOffset, supportFor } from './lighting.js';
import { temperedPlan } from './mod.js';

/** A placement's frame off its column-major matrix. */
export const axesOf = (m) => ({ pos: [m[12], m[13], m[14]], right: norm([m[0], m[1], m[2]]), up: norm([m[4], m[5], m[6]]), forward: norm([m[8], m[9], m[10]]) });
/** The mesh's material names as MaterialReader names them, one per submesh, in the model's order. */
export const materialsOf = (cpu) => (cpu?.subMeshes ?? []).map((sm) => unityMaterialName(sm.textureArchive, sm.textureRecord));

/** The collider as the mod's Physics: a ray's distance (Infinity is a miss) and a sphere's clear run. */
export const colliderProbe = (collider) => ({
  ray: (o, d, max) => { const r = collider.raycast(o, d, Number.isFinite(max) ? max : 1e4); return Number.isFinite(r) ? r : null; },
  sphereClear: (o, r, d, dist) => !Number.isFinite(collider.sphereCast(o, r, d, dist)),
});

/**
 * The law's room off a built interior: `interior` = layoutInterior's output, `cpuModels` the host's cache,
 * `building` the discovery record (buildingKey, quality, buildingType), `people` the stood people, `parent`/
 * `parentPt` the context's frame, `questPlacements`/`questFlats` the indices a quest placed.
 */
export function temperedRoomOf({ interior, cpuModels, building, gameMinutes, people = [], sizeOf, playerPos, lowestOuterDoor = null, parent = (m) => m, parentPt = (x, y, z) => [x, y, z], questPlacements = new Set(), questFlats = new Set() }) {
  const models = [];
  interior.placements.forEach((p, index) => {
    const cpu = cpuModels.get(p.modelIdNum);
    if (!cpu) return;
    models.push({ index, modelId: p.modelIdNum, ...axesOf(parent(p.matrix)), materials: materialsOf(cpu), quest: questPlacements.has(index) });
  });
  const doors = interior.actionDoors.map((d, index) => {
    const cpu = cpuModels.get(d.modelIdNum);
    const m = parent(d.matrix);
    const ax = axesOf(m);
    const aabb = cpu ? worldAabb(cpu.positions, m) : null;
    const center = aabb ? [0, 1, 2].map((k) => (aabb.min[k] + aabb.max[k]) / 2) : ax.pos;
    return { index, modelId: d.modelIdNum, pos: ax.pos, forward: ax.forward, center, extentsY: aabb ? (aabb.max[1] - aabb.min[1]) / 2 : 1 };
  });
  const flats = interior.flats.map((f, index) => ({ index, archive: f.archive, record: f.record, pos: parentPt(f.x, f.y, f.z), size: sizeOf(f.archive, f.record), scaleY: 1, quest: questFlats.has(index) }));
  return {
    buildingKey: building?.buildingKey ?? 0, dayOfYear: dayOfYearFromMinutes(gameMinutes), quality: building?.quality ?? 0, buildingType: building?.buildingType ?? -1,
    models, doors, flats, people: people.map((pn) => ({ factionID: pn.factionID, pos: [pn.x, pn.y, pn.z] })), sizeOf, playerPos, lowestOuterDoor,
  };
}

const key = (a, r) => `${a}_${r}`;
/** The per-placement texture remaps the static batch's resolver reads (`a_r` -> `a_r`), and the keys drawn halved. */
export function temperedRemaps(plan) {
  const remaps = new Map();
  const halved = new Set();
  const take = (index, swaps) => {
    if (!swaps?.length) return;
    const m = new Map();
    for (const s of swaps) { m.set(key(s.from[0], s.from[1]), key(s.to.archive, s.to.record)); if (s.to.halve) halved.add(key(s.to.archive, s.to.record)); }
    remaps.set(index, m);
  };
  for (const m of plan.models) take(m.index, m.swaps);
  for (const d of plan.doors) take(`door:${d.index}`, d.swaps);
  for (const k of plan.placed ?? []) if (k.swaps?.length) take(k.door != null ? `door:${k.door}` : k.placement, k.swaps);
  return { remaps, halved };
}
export const temperedDestroyed = (plan) => new Set([...plan.models.filter((m) => m.destroy).map((m) => m.index), ...plan.flats.filter((f) => f.destroy).map((f) => `flat:${f.index}`)]);
export const temperedTilts = (plan) => plan.models.filter((m) => m.tilt).map((m) => ({ index: m.index, tilt: m.tilt }));
export const temperedHinges = (plan) => plan.doors.filter((d) => d.reverseHinge).map((d) => d.index);

/**
 * The flats the plan replaces: the new record stood by SwapFlat's alignment, its own light over it (AddLight: the
 * centre plus the record's rise) and its hanger (AddSupport). The old flat's DFU light is not taken down - the mod
 * destroys the billboard alone, DFU's "Lights" node keeps its point light.
 */
export function temperedFlatSwaps(plan, room, probe) {
  const out = [];
  const hand = (plan.placed ?? []).filter((k) => k.replace && k.flat != null).map((k) => ({ index: k.flat, replace: k.replace, light: k.light }));
  for (const f of [...plan.flats, ...hand]) {
    if (!f.replace) continue;
    const old = room.flats[f.index];
    if (!old) continue;
    const size = room.sizeOf(f.replace.archive, f.replace.record);
    const pos = swapFlatPosition(old.pos, old.size.h, size.h, f.replace.scale, f.replace.alignment, probe);
    const h = size.h * f.replace.scale;
    const light = f.light ? { pos: add(pos, scale(UP, lightOffset(f.light.record, h))), ...f.light.props } : null;
    out.push({ index: f.index, archive: f.replace.archive, record: f.replace.record, pos, size: { w: size.w * f.replace.scale, h }, scale: f.replace.scale, light, support: f.light ? supportFor(f.light.record, pos, h / 2, probe) : null });
  }
  return out;
}
/** Everything the plan lays on the floor and walls: the beds' and carpets' stains with the rooms', the bits, the
 *  droppings, the skeletons; the rats, and the points of interest they wander between (AddItems' list: the rooms'
 *  bits, stains and droppings - a dropping the proprietor saw is not among them, as the mod lists it after the test). */
export const temperedDecals = (plan) => {
  const placed = plan.placed ?? [];
  const of = (key) => placed.flatMap((k) => k[key] ?? []);
  const stains = [...plan.models.flatMap((m) => m.stains ?? []), ...plan.filth.stains, ...of('stains')];
  const bits = [...plan.filth.bits, ...of('bits')], poop = [...plan.filth.poop, ...of('poop')];
  return {
    stains, bits, poop, skellies: [...plan.filth.skellies, ...of('skellies')], rats: [...plan.filth.rats, ...of('rats')],
    supports: placed.map((k) => k.support).filter(Boolean),
    pois: [...bits, ...plan.filth.stains, ...of('stains'), ...poop].map((d) => [...d.at]),
  };
};

/** The whole of it for a host: the room read, the plan made, the draw lists derived. */
export function dressInterior(input, env, probe) {
  const room = temperedRoomOf(input);
  const plan = temperedPlan(room, env, probe);
  return { room, plan, ...temperedRemaps(plan), destroyed: temperedDestroyed(plan), tilts: temperedTilts(plan), hinges: temperedHinges(plan), flatSwaps: temperedFlatSwaps(plan, room, probe), decals: temperedDecals(plan) };
}
