// M2-2: Horrible Hordes 1.0.1 - extra monsters at a dungeon's monsters, off the IL (vendor/horrible-hordes/
// il/Horrible_Hordes.il.txt). CheckOnDungeonEntrance walks every standing monster; here the walk is a pure pass over the
// layout's records before they stand, so every client of a dungeon builds the same company from the same stream. The
// numbers are tunables; the Daggerfall Enemy Expansion arms (ids 256/260/266/388) stay held with `dex`.
export const HORRIBLE_HORDES_VENDOR = 'horrible-hordes';
export const HORDE_TUNABLES = Object.freeze({
  // the switch and the difficulty are G - who stands in a dungeon is the room's - so they are rows here,
  // never the player's (the mod's Difficulty.HordeAdjustment: 0 Easy, 1 Normal, 2 Level Scaled, 3 Hard).
  'hordes.enabled': 1,
  'hordes.Difficulty.HordeAdjustment': 1,
  'hordes.rollCeiling': 20, 'hordes.npcRadius': 10, 'hordes.companyCap': 8, 'hordes.easy': 10, 'hordes.hard': -10, 'hordes.scaleLevel': 12,
  'hordes.luckStep': 10, 'hordes.luckBase': 5, 'hordes.verminDivisor': 4, 'hordes.warlordBonus': 5, 'hordes.sergeantMalus': 5,
  'hordes.shamanAt': 20, 'hordes.shamanCost': 8, 'hordes.sergeantAt': 13, 'hordes.sergeantCost': 5, 'hordes.ancientLichMin': 1, 'hordes.ancientLichMax': 5,
  'hordes.stepFront': 0.1, 'hordes.stepBack': 0.1, 'hordes.stepFar': 0.2,
});
export const SETTING_EASY = 0, SETTING_NORMAL = 1, SETTING_LEVEL_SCALED = 2, SETTING_HARD = 3;
export const ENTITY_TYPE_ENEMY_MONSTER = 4;
export const RAT = 0, GIANT_BAT = 3, ORC = 7, ORC_SERGEANT = 12, SKELETAL_WARRIOR = 15, ORC_SHAMAN = 21, ORC_WARLORD = 24, LICH = 32, ANCIENT_LICH = 33;
export const DEX_VERMIN = Object.freeze([256, 260]);
export const DEX_ORC_SCOUT = 256, DEX_SKELETON_LORD = 388, DEX_SKELETON = 266;
/** NPCbillCheck's archives - the mod's own list, wider than RDBLayout's NPC flats (186, 195, 197 too, 185 too). */
export const HORDE_NPC_ARCHIVES = Object.freeze([175, 176, 177, 178, 179, 180, 181, 182, 183, 184, 185, 186, 195, 197, 334, 346, 357]);

const T = (tun, k) => (tun && Number.isFinite(tun[k]) ? tun[k] : HORDE_TUNABLES[k]);

let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** The number in force for `key`: the overlay's where one is open, else the default here. */
export function tune(key) {
  const v = overlay && key in overlay ? overlay[key] : HORDE_TUNABLES[key];
  if (v === undefined) throw new Error(`hordes tunable ${key} is not declared`);
  return v;
}
/** Run `fn` with `overrides` in force (every key must be declared); the overlay closes after, even on a throw. @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in HORDE_TUNABLES)) throw new Error(`hordes tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
export const readHordeSettings = (read) => Object.freeze({ hordeAdjustment: num(read('Difficulty.HordeAdjustment'), SETTING_NORMAL) });

/** The adjustment by the setting: Easy +10, Normal 0, Level Scaled max(0, 12 - level), Hard -10. */
export function hordeAdjust(setting, playerLevel, tun = HORDE_TUNABLES) {
  switch (setting) {
    case SETTING_EASY: return T(tun, 'hordes.easy');
    case SETTING_NORMAL: return 0;
    case SETTING_LEVEL_SCALED: return Math.max(0, T(tun, 'hordes.scaleLevel') - playerLevel);
    case SETTING_HARD: return T(tun, 'hordes.hard');
    default: return 0;
  }
}
/** UnityEngine.Random.Range(int, int): the max excluded; an empty range answers the min. */
export const rangeInt = (rand, min, max) => (max <= min ? min : min + Math.floor(rand() * (max - min)));
export const hordeRoll = (rand, adjust, tun = HORDE_TUNABLES) => rangeInt(rand, 0, T(tun, 'hordes.rollCeiling') - adjust);
/** npcBillboardClose: any NPC flat within ten units (Vector3.Distance). */
export function npcClose(pos, npcPositions, tun = HORDE_TUNABLES) {
  const r = T(tun, 'hordes.npcRadius');
  for (const p of npcPositions) if (Math.hypot(p[0] - pos[0], p[1] - pos[1], p[2] - pos[2]) < r) return true;
  return false;
}
/** The flats the mod counts, out of a layout's flats. */
export const hordeNpcPositions = (flats) => flats.filter((f) => HORDE_NPC_ARCHIVES.includes(f.archive)).map((f) => [f.x, f.y, f.z]);
/** `n - (luck / 10 - 5)`, never below zero (C# integer division). */
export const luckCut = (n, luck, tun = HORDE_TUNABLES) => Math.max(0, n - (Math.trunc(luck / T(tun, 'hordes.luckStep')) - T(tun, 'hordes.luckBase')));
const along = (anchor, k) => [anchor.pos[0] + anchor.fwd[0] * k, anchor.pos[1] + anchor.fwd[1] * k, anchor.pos[2] + anchor.fwd[2] * k];
const stand = (out, id, at, count) => { for (let i = 0; i < count; i++) out.push({ mobileType: id, pos: at }); };

/** AddVermin: the leader's own kind, the roll's quarter (luck-cut), a tenth of a unit ahead. */
export function addVermin(id, n, luck, anchor, tun = HORDE_TUNABLES) {
  const out = [];
  stand(out, id, along(anchor, T(tun, 'hordes.stepFront')), luckCut(n, luck, tun));
  return out;
}
/** AddOrcs: a warlord brings five more, a sergeant five fewer; a shaman at 20+ (costs 8), a sergeant at 13+ (costs 5), a DEX scout at 2 or under (held), then up to eight orcs. */
export function addOrcs(id, n, luck, anchor, { dex = false, tun = HORDE_TUNABLES } = {}) {
  const out = [];
  n = luckCut(n, luck, tun);
  if (id === ORC_WARLORD) n += T(tun, 'hordes.warlordBonus');
  else if (id === ORC_SERGEANT) n -= T(tun, 'hordes.sergeantMalus');
  if (n >= T(tun, 'hordes.shamanAt')) { n -= T(tun, 'hordes.shamanCost'); stand(out, ORC_SHAMAN, along(anchor, -T(tun, 'hordes.stepBack')), 1); }
  if (n >= T(tun, 'hordes.sergeantAt')) { n -= T(tun, 'hordes.sergeantCost'); stand(out, ORC_SERGEANT, along(anchor, T(tun, 'hordes.stepFar')), 1); }
  if (n <= 2 && dex) { n -= 1; stand(out, DEX_ORC_SCOUT, along(anchor, -T(tun, 'hordes.stepFar')), 1); }
  if (n > 0) stand(out, ORC, along(anchor, T(tun, 'hordes.stepFront')), Math.min(T(tun, 'hordes.companyCap'), n));
  return out;
}
/** AddSkeletons: an ancient lich adds Range(1, 5); the DEX lord past 20 and the DEX skeletons from 4 (held); then up to eight skeletal warriors. */
export function addSkeletons(id, n, luck, anchor, rand, { dex = false, tun = HORDE_TUNABLES } = {}) {
  const out = [];
  if (id === ANCIENT_LICH) n += rangeInt(rand, T(tun, 'hordes.ancientLichMin'), T(tun, 'hordes.ancientLichMax'));
  n = luckCut(n, luck, tun);
  if (n > T(tun, 'hordes.shamanAt') && dex) { n -= 10; stand(out, DEX_SKELETON_LORD, along(anchor, -T(tun, 'hordes.stepBack')), 1); }
  if (n >= 4 && dex) { n = Math.min(T(tun, 'hordes.companyCap'), n); stand(out, DEX_SKELETON, along(anchor, T(tun, 'hordes.stepFar')), rangeInt(rand, 0, n)); }
  if (n > 0) stand(out, SKELETAL_WARRIOR, along(anchor, T(tun, 'hordes.stepFront')), Math.min(T(tun, 'hordes.companyCap'), n));
  return out;
}

/**
 * One monster's company. `foe`: { mobileType, pos, fwd, entityType }; `ctx`: { adjust, npcPositions, luck, rand, dex, tun }.
 * The roll is drawn for every monster (the stream moves whether or not the kind takes company), as the mod draws it.
 * A hand-placed anchor passes `roll` and skips the draw.
 */
export function hordeFor(foe, ctx, roll = null) {
  const tun = ctx.tun ?? HORDE_TUNABLES;
  if ((foe.entityType ?? ENTITY_TYPE_ENEMY_MONSTER) !== ENTITY_TYPE_ENEMY_MONSTER) return [];
  const r = roll ?? hordeRoll(ctx.rand, ctx.adjust, tun);
  if (r <= 0) return [];
  if (npcClose(foe.pos, ctx.npcPositions ?? [], tun)) return [];
  const anchor = { pos: foe.pos, fwd: foe.fwd ?? [0, 0, 1] };
  const id = foe.mobileType;
  if (id === RAT || id === GIANT_BAT || DEX_VERMIN.includes(id)) return addVermin(id, Math.trunc(r / T(tun, 'hordes.verminDivisor')), ctx.luck, anchor, tun);
  if (id === ORC_SERGEANT || id === ORC_SHAMAN || id === ORC_WARLORD) return addOrcs(id, r, ctx.luck, anchor, { dex: !!ctx.dex, tun });
  if (id === LICH || id === ANCIENT_LICH) return addSkeletons(id, r, ctx.luck, anchor, ctx.rand, { dex: !!ctx.dex, tun });
  return [];
}

/** The whole walk: every record in order, its company appended after the list (the layout's own records stand first). */
export function collectHordes(records, ctx) {
  const out = [];
  records.forEach((rec, i) => {
    const company = hordeFor({ mobileType: rec.mobileType, pos: [rec.x, rec.y, rec.z], fwd: rec.fwd, entityType: rec.mobileType >= 128 ? 5 : ENTITY_TYPE_ENEMY_MONSTER }, ctx);
    for (const c of company) out.push({ x: c.pos[0], y: c.pos[1], z: c.pos[2], mobileType: c.mobileType, fixed: true, reaction: 'hostile', gender: 'unspecified', spawnDistanceType: 0, loadID: 0, blockIndex: rec.blockIndex ?? -1, horde: i });
  });
  return out;
}
