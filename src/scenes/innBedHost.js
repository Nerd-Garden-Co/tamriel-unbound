// A leased tavern bed in its room: the plaque and the chest stood at each let bed, the tenant's rest there, and the
// chest's things. The board is the housing service's answer (ui/tavernDoor.js createInnBedDoor); nothing here decides
// who holds a bed. The chest's things live in the tenant's own save, because no service holds a secure's contents yet:
// only the tenant opens it, and a bed lost goes back to the pack rather than taking them with it.
import { createInnBedDoor } from '../ui/tavernDoor.js';
import { accountHousing } from '../systems/housing/housingClient.js';
import { innBedHouseOf } from '../systems/housing/innBeds.js';
import { HOUSING_TUNABLES } from '../systems/housing/housingTunables.js';
import { HOUSING_TEXT } from '../systems/housing/housingText.js';
import { registerModSaveData } from '../systems/modSaveData.js';
import { appStorage } from '../systems/appStorage.js';
import { t, localizedText } from '../systems/textManager.js';
import { syncNight } from '../systems/tavern.js';
import { ownMinutes } from '../systems/worldTick.js';
import { hallPlaquePlan, registerArenaPlaques, PLAQUE_BARE_MODEL } from '../world/arena/arenaPlaques.js';
import { CROWN_HALL_CHEST_MODEL } from '../systems/crownHall.js';
import { INTERIOR_MARKER } from '../world/interior/interiorLayout.js';
import { isTavern } from '../world/buildingNames.js';
import { worldAabb } from '../player/activate.js';
import { DEFAULT_ACTIVATION_DISTANCE, RAY_DISTANCE } from '../systems/talk/talk.js';
import { trs } from '../world/mat4.js';

const HELD = Object.freeze(['running', 'notice']);
export const INN_CHEST_MODEL = CROWN_HALL_CHEST_MODEL;
export const INN_PLAQUE_MODEL = PLAQUE_BARE_MODEL;
export const INN_CHEST_GAP_M = 0.45;
export const INN_CHEST_CLEAR_M = 0.35;
const INN_KNEE_M = 0.4;   // the height the chest's clearance and the bed's side are measured at
const INN_EDGE_M = 0.02;   // just past the bed's side, so its own box never reads as the wall
const INN_FLOOR_PROBE_M = 1;
const INN_FLOOR_SLOP_M = 0.3;   // a step or a rug is floor; a drop past it is not
const INN_REST_MARKER_M = 1.5;   // a rest marker this near a bed is that bed's

// ── the chests, in the tenant's save, one a lease: a new lease of the same bed, even the same tenant's, never opens
// an old lease's chest ──
export const INN_CHEST_SAVE_VENDOR = 'InnBedChests';
/** @type {Map<string, { house: string, bed: number, character: string, items: any[] }>} */
let _chests = new Map();
const copyItems = (xs) => (Array.isArray(xs) ? xs.filter((it) => it && typeof it === 'object').map((it) => ({ ...it })) : []);
registerModSaveData(INN_CHEST_SAVE_VENDOR, {
  newSaveData: () => ({ chests: [] }),
  getSaveData: () => ({ chests: [..._chests].map(([lease, c]) => ({ lease, house: c.house, bed: c.bed, character: c.character, items: copyItems(c.items) })) }),
  restoreSaveData: (r) => {
    _chests = new Map();
    for (const c of Array.isArray(r?.chests) ? r.chests : []) {
      if (typeof c?.lease === 'string' && typeof c.house === 'string' && Number.isSafeInteger(c.bed) && typeof c.character === 'string') _chests.set(c.lease, { house: c.house, bed: c.bed, character: c.character, items: copyItems(c.items) });
    }
  },
});
const backToPack = (entity, lease) => {
  const c = _chests.get(lease);
  _chests.delete(lease);
  if (!c?.items.length) return 0;
  (entity.items ??= []).push(...c.items);
  return c.items.length;
};
export function innChestOf(lease, house, bed, character) {
  if (!_chests.has(lease)) _chests.set(lease, { house, bed, character, items: [] });
  return _chests.get(lease);
}
export const innChestsSaved = () => [..._chests].map(([lease, c]) => `${lease}@${c.house}#${c.bed}#${c.character}`);

// The service names the tenant (`mine`) only to the tenant's own character, so its board is the whole test.
export function innChestOpenOk(inn, bed) {
  const row = (inn?.beds ?? []).find((b) => b.room === bed);
  if (!inn?.on || !row) return { error: 'inn-bed' };
  if (!row.mine || !HELD.includes(row.mine.state)) return { error: 'inn-bed-let' };
  return { ok: true, lease: row.mine.id };
}

// A lease the service no longer holds (lapsed, evicted, ended - its notice whatever it is) empties its chest into the
// pack: a lost bed never takes the tenant's things. Only a word of the service ends one: the lease listed in another
// state, or its own tavern's board naming that bed no longer this character's under it - a lease a long list leaves
// out is not taken for ended.
export function innChestsBackToPack(leases, character, entity) {
  if (!Array.isArray(leases) || !character) return 0;
  let moved = 0;
  for (const [lease, c] of [..._chests]) {
    if (c.character !== character) continue;
    const l = leases.find((x) => x?.id === lease);
    if (l && !HELD.includes(l.state)) moved += backToPack(entity, lease);
  }
  return moved;
}
export function innChestsGoneHere(inn, character, entity) {
  if (!inn?.house || !Array.isArray(inn.beds) || !character) return 0;
  let moved = 0;
  for (const [lease, c] of [..._chests]) {
    if (c.character !== character || c.house !== inn.house) continue;
    const row = inn.beds.find((b) => b.room === c.bed);
    if (row?.mine?.id !== lease || !HELD.includes(row.mine.state)) moved += backToPack(entity, lease);
  }
  return moved;
}

// A leased bed is the owned bed a Calling swaps at; any other tavern is "at an inn".
export const innCallingPlace = (inn, tavern) => (inn?.on && (inn.beds ?? []).some((b) => b.mine && HELD.includes(b.mine.state)) ? 'bed' : tavern ? 'inn' : null);

// Measured in the room's own collider rather than written down, so a tavern no one has laid out stands its pieces
// only where its walls and floor have the space, within reach of the bed.
export function innBedPiecesPlan(marker, boxes, ray, { reachM = HOUSING_TUNABLES['housing.inn.bed_r_m'] } = {}) {
  if (!Array.isArray(marker) || !marker.every(Number.isFinite) || typeof ray !== 'function') return { plaque: null, chest: null };
  const near = (p) => Math.hypot(p[0] - marker[0], p[2] - marker[2]) <= reachM;
  const wall = hallPlaquePlan(marker, ray, { max: 1 })?.plaques?.[0] ?? null;
  const plaque = wall && near(wall.pos) ? { pos: wall.pos, yawDeg: wall.yawDeg } : null;
  const box = (boxes ?? []).filter((b) => b?.min && b?.max)
    .map((b) => ({ b, d: Math.hypot((b.min[0] + b.max[0]) / 2 - marker[0], (b.min[2] + b.max[2]) / 2 - marker[2]) }))
    .sort((a, b) => a.d - b.d)[0]?.b ?? { min: [marker[0] - 0.5, marker[1] - 0.5, marker[2] - 0.5], max: [marker[0] + 0.5, marker[1], marker[2] + 0.5] };
  const floor = box.min[1];
  const mid = [(box.min[0] + box.max[0]) / 2, (box.min[2] + box.max[2]) / 2];
  const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([sx, sz]) => {
    const half = sx ? (box.max[0] - box.min[0]) / 2 : (box.max[2] - box.min[2]) / 2;
    return { pos: [mid[0] + sx * (half + INN_CHEST_GAP_M), floor, mid[1] + sz * (half + INN_CHEST_GAP_M)], face: [sx, sz], edge: [mid[0] + sx * (half + INN_EDGE_M), floor + INN_KNEE_M, mid[1] + sz * (half + INN_EDGE_M)] };
  }).sort((a, b) => Math.hypot(a.pos[0] - marker[0], a.pos[2] - marker[2]) - Math.hypot(b.pos[0] - marker[0], b.pos[2] - marker[2]));
  let chest = null;
  for (const s of sides) {
    if (!near(s.pos)) continue;
    if (ray(s.edge, [s.face[0], 0, s.face[1]], INN_CHEST_GAP_M) < INN_CHEST_GAP_M) continue;   // a wall between the bed and the spot
    const under = ray([s.pos[0], floor + INN_FLOOR_PROBE_M, s.pos[2]], [0, -1, 0], INN_FLOOR_PROBE_M + 2 * INN_FLOOR_SLOP_M);
    if (!Number.isFinite(under) || Math.abs(INN_FLOOR_PROBE_M - under) > INN_FLOOR_SLOP_M) continue;
    const knee = [s.pos[0], floor + INN_KNEE_M, s.pos[2]];
    if ([[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].some((d) => ray(knee, d, INN_CHEST_CLEAR_M) < INN_CHEST_CLEAR_M)) continue;
    chest = { pos: [s.pos[0], floor + INN_FLOOR_PROBE_M - under, s.pos[2]], yawDeg: (Math.atan2(s.face[0], s.face[1]) * 180) / Math.PI };
    break;
  }
  return { plaque, chest };
}

const bedOfKey = (key) => (/^innbed:(plaque|chest):(\d+)$/.exec(String(key)) ?? []).slice(1);

export function createInnBedHost(deps) {
  let visit = null;
  let housing = deps.housing ?? null;
  let touching = null;
  const registerPlaques = deps.registerPlaques ?? registerArenaPlaques;
  const backSaid = (n) => { if (n) deps.say?.(t('housing.inn.backToPack', 'The things you kept by your bed are back in your pack.')); };
  // the house's count of the night's room here, at a board read or a night slept: a stay it gave up ends here too
  const nightHeard = (v, night) => {
    if (v && syncNight(deps.entity?.rentedRooms, v.place.mapId, v.place.buildingKey, night, ownMinutes()) === 'ended') deps.say?.(localizedText('expiredRentedRoom', 'Your time for this room has expired.'));
  };
  const live = () => (visit && deps.here?.()?.ctx === visit.ctx ? visit : null);
  const housingDoor = () => {
    if (!housing && deps.online?.()) housing = accountHousing({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() });
    return housing;
  };
  const door = createInnBedDoor({
    housing: housingDoor,
    place: () => { const v = live(); return v ? { ...v.place, layout: deps.here?.()?.layout ?? null } : null; },
    character: () => deps.character?.() ?? null,
    realm: () => deps.realm?.() ?? null,
    wallet: () => deps.wallet?.(live()?.region ?? 0) ?? null,
    onLeases: (leases) => backSaid(innChestsBackToPack(leases, deps.character?.() ?? null, deps.entity)),
    onBoard: (inn) => {
      if (inn?.on) backSaid(innChestsGoneHere(inn, deps.character?.() ?? null, deps.entity));
      const v = live();
      if (inn && Object.hasOwn(inn, 'night')) nightHeard(v, inn.night);
      if (v) stand(v, inn).catch((e) => console.error('[inn] the bed pieces did not stand', e));
    },
    say: (line) => deps.say?.(line),
  });
  const restMarkers = (ctx) => (ctx?.markers ?? []).filter((m) => m.type === INTERIOR_MARKER.REST);

  async function stand(v, inn) {
    const lets = (inn?.on ? inn.beds ?? [] : []).filter((b) => b.let).map((b) => b.room);
    const sig = lets.join(',');
    if (v.stood === sig) return;
    v.stood = sig;
    if (!lets.length) { v.pieces = []; return; }
    registerPlaques();
    const ray = (o, d, m) => v.ctx.collider?.raycast?.(o, d, m) ?? Infinity;
    const boxes = (v.ctx.beds ?? []).filter((b) => !b.hidden && b.cpu).map((b) => worldAabb(b.cpu.positions, b.matrix));
    const markers = restMarkers(v.ctx);
    const pieces = [];
    for (const bed of lets) {
      const m = markers[bed];
      if (!m) continue;
      const plan = innBedPiecesPlan([m.x, m.y, m.z], boxes, ray, { reachM: inn.bed_r_m ?? HOUSING_TUNABLES['housing.inn.bed_r_m'] });   // the service's reach where it says one
      for (const [kind, at, model] of [['plaque', plan.plaque, INN_PLAQUE_MODEL], ['chest', plan.chest, INN_CHEST_MODEL]]) {
        if (!at) continue;
        const gpu = await deps.getGpuMesh?.(model);
        const cpu = deps.cpuModels?.get?.(model);
        if (!gpu || !cpu) continue;
        const matrix = trs(at.pos[0], at.pos[1], at.pos[2], 0, at.yawDeg, 0);
        pieces.push({ key: `innbed:${kind}:${bed}`, bed, kind, gpu, matrix, aabb: worldAabb(cpu.positions, matrix) });
      }
    }
    if (live() === v && v.stood === sig) v.pieces = pieces;
  }

  const innHere = () => (live() ? door.board() : null);
  // Roleplay Realism's bed click rests in the bed pressed, so another's let bed must refuse it here.
  function pressBed(i) {
    const v = live(), inn = innHere(), b = v?.ctx.beds?.[i];
    if (!inn?.on || !b?.cpu) return false;
    const box = worldAabb(b.cpu.positions, b.matrix);
    const mid = [(box.min[0] + box.max[0]) / 2, (box.min[2] + box.max[2]) / 2];
    const markers = restMarkers(v.ctx).map((m, bed) => ({ bed, d: Math.hypot(m.x - mid[0], m.z - mid[1]) })).filter((m) => m.d <= INN_REST_MARKER_M).sort((x, y) => x.d - y.d);
    const row = markers.length ? (inn.beds ?? []).find((r) => r.room === markers[0].bed) : null;
    if (!row?.let || row.mine) return false;
    deps.say?.(HOUSING_TEXT.refusal('inn-bed-let'));
    return true;
  }
  const myBed = () => { const inn = innHere(); return inn?.on ? door.mine() : null; };

  return {
    enter({ block = '' } = {}) {
      const h = deps.here?.();
      visit = null;
      if (!h?.ctx || !h.building || !isTavern(h.building.buildingType) || !deps.online?.()) return;
      visit = { ctx: h.ctx, region: h.building.regionIndex ?? 0, place: { mapId: (h.mapId ?? 0) >>> 0, buildingKey: (h.building.buildingKey ?? 0) >>> 0, block, quality: h.building.quality ?? 0 }, pieces: [], stood: null };
      door.read().catch((e) => console.error('[inn] the board did not read', e));
    },
    door: () => (live() ? door : null),
    draw(renderer = deps.renderer) { for (const p of live()?.pieces ?? []) renderer.drawMesh(p.gpu, p.matrix, null); },
    targets: () => (live()?.pieces ?? []).map((p) => ({ key: p.key, aabb: p.aabb, distance: RAY_DISTANCE, reach: DEFAULT_ACTIVATION_DISTANCE })),
    hoverName(key) {
      const [kind, n] = bedOfKey(key);
      if (!kind) return null;
      const mine = myBed()?.bed === Number(n);
      if (kind === 'chest') return { title: mine ? t('housing.inn.chestMine', 'Your chest') : t('housing.inn.chest', 'Chest') };
      return { title: mine ? t('housing.inn.plaqueMine', '{name}\'s bed', { name: deps.entity?.name ?? '' }) : t('housing.inn.plaqueLet', 'This bed is let.') };
    },
    press(key) {
      if (String(key).startsWith('bed:')) return pressBed(Number(String(key).slice(4)));
      const [kind, n] = bedOfKey(key);
      if (!kind) return false;
      const bed = Number(n), inn = innHere(), c = deps.character?.() ?? null;
      const ok = innChestOpenOk(inn, bed);
      if (!ok.ok) { deps.say?.(HOUSING_TEXT.refusal(ok.error)); return true; }
      if (kind === 'plaque') { deps.say?.(t('housing.inn.plaqueRead', 'Your name is on this bed\'s plaque.')); return true; }
      const v = live();
      deps.openStorage?.(innChestOf(ok.lease, innBedHouseOf(v.place.mapId, v.place.buildingKey), bed, c).items);
      return true;
    },
    homeBed: () => !!myBed(),
    slept() {
      const v = live();
      if (v && (deps.entity?.rentedRooms ?? []).some((r) => (r.mapId >>> 0) === v.place.mapId && (r.buildingKey >>> 0) === v.place.buildingKey && typeof r.serverNight === 'string')) {
        door.spendNight().then((night) => { if (night && live() === v) nightHeard(v, night); }).catch((e) => console.error('[inn] the night was not counted', e));
      }
      if (!myBed() || touching) return touching;
      touching = door.slept().then((r) => {
        if (r?.ok && r.data?.lease?.state === 'evicted') deps.say?.(HOUSING_TEXT.refusal('inn-layout'));
        return r;
      }).finally(() => { touching = null; });
      return touching;
    },
    callingPlace: () => innCallingPlace(innHere(), !!live()),
    pieces: () => live()?.pieces ?? [],
  };
}
