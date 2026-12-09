// Tempered Interiors 0.81 (DunnyOfPenwick, Nexus 392) - TemperedInteriorsMod.cs off the IL: the dressing of one
// building interior at the moment it is entered (PlayerEnterExit.OnTransitionInterior), in the mod's own order -
// the swing doors, the models, the flats, then the filth.
import { isModHeld, modSetting } from '../../modSettings.js';
import { UP, add, findGround, hashValue, len, norm, scale, sub, temperedRng, temperedSeed } from './utility.js';
import { TEMPERED_VENDOR, usingHiResTextures } from './textures.js';
import { adjustModel } from './models.js';
import { doorSwaps, isTemperedDoor, reverseHinge } from './doors.js';
import { adjustFlat } from './flats.js';
import { filthAdd } from './filth.js';
import { groundLevel } from './lighting.js';
import { placeKit } from './kits.js';

export { TEMPERED_VENDOR };
/** The pack's switch (pack.json, kind data, on by default), behind the held list. */
export const temperedEnabled = () => !isModHeld(TEMPERED_VENDOR) && modSetting(TEMPERED_VENDOR, 'Enabled') === true;

/** FindProprietor [IL_0528]: the first static NPC of faction 510; the mod's Vector3.zero when none. */
export const PROPRIETOR_FACTION = 510;
export const findProprietor = (people) => people.find((p) => p.factionID === PROPRIETOR_FACTION)?.pos ?? null;

/**
 * IsVisibleToProprietor [IL_028c]: from a unit over the proprietor to two units over the floor under the thing, a ray
 * of at most 30 finds nothing. The mod rays from the world origin when there is no proprietor; the port reads "no
 * proprietor" as "not seen".
 */
export function visibleToProprietor(pos, proprietor, probe) {
  if (!proprietor) return false;
  const eye = add(proprietor, UP);
  const to = add(findGround(pos, probe), scale(UP, 2));
  const diff = sub(to, eye);
  const reach = Math.min(len(diff), 30);
  return probe.ray(eye, norm(diff), reach) == null;
}

/**
 * AdjustInterior [IL_03d8]: the plan for one room. `room` = { buildingKey, dayOfYear, quality, buildingType,
 * models, doors, flats, people, sizeOf, playerPos, lowestOuterDoor, placed }; `env` = { attached } (the dfmods
 * attached, for the DREAM test). Everything the mod would do, as data the host applies; one seeded stream in the
 * mod's order. ONE LAW, TWO PLACERS: the quality arm composes the kits by quality (`placed_by:
 * 'quality'`); `room.placed` are Raven Wright's hand-placed kit records (`placed_by: 'rw'`, kits.js placeKit), each
 * instantiated by the same kit law on its own seed, listed under `plan.placed`.
 */
export function temperedPlan(room, env, probe) {
  const lowRes = !usingHiResTextures(env?.attached ?? []);
  const rng = temperedRng(room.buildingKey, room.dayOfYear);
  const nameHash = hashValue(temperedSeed(room.buildingKey, 0), [0, 0, 0]);
  const proprietor = findProprietor(room.people ?? []);
  const proprietorVisible = (pos) => visibleToProprietor(pos, proprietor, probe);
  const ctx = { quality: room.quality, buildingType: room.buildingType, lowRes, nameHash, sizeOf: room.sizeOf, proprietorVisible };
  const doors = (room.doors ?? []).filter((d) => isTemperedDoor(d.modelId));
  const doorPlan = doors.map((d) => ({ index: d.index, reverseHinge: reverseHinge(d, probe), swaps: doorSwaps(room.quality, lowRes) }));
  const models = (room.models ?? []).map((m) => ({ index: m.index, ...adjustModel(m, ctx, rng, probe) }));
  const flats = (room.flats ?? []).map((f) => ({ index: f.index, ...(adjustFlat(f, { ...ctx, proprietorVisible: (flat) => proprietorVisible(flat.pos) }, rng, probe) ?? { keep: true }) }));
  const filth = filthAdd(doors, ctx, rng, probe);
  const placed = (room.placed ?? []).filter((r) => r?.placed_by === 'rw').map((r) => placeKit(r, { ...ctx, lowRes }, probe)).filter(Boolean);
  const gloom = placed.find((k) => k.ground)?.ground ?? null;
  return {
    placed_by: 'quality',
    seed: temperedSeed(room.buildingKey, room.dayOfYear), lowRes, proprietor,
    ground: gloom ?? groundLevel(room.lowestOuterDoor ?? null, room.playerPos ?? [0, 0, 0]),
    doors: doorPlan, models, flats, filth, placed,
  };
}
