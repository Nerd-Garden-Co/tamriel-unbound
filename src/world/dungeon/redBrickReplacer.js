// Red Brick Replacer 1.0.1 - the teleporter-wall marker, off the IL (vendor/red-brick-replacer/il/
// Red_Brick_Replacer.il.txt). FindAndFixRedBrickWalls swaps the `TEXTURE.094 [Index=0]` material of a Teleport-action
// model for the teleporter picture and of an actionless model for the wall picture; here the swap is a per-model
// verdict over the dungeon's draw-time remap (world/texRemap.js: a key `archive_record` -> the swapped key), so the
// static batch bakes the marker and the Rust twin answers the same keys.
export const RED_BRICK_VENDOR = 'red-brick-replacer';
export const RED_BRICK = Object.freeze({ archive: 94, record: 0 });
export const RED_BRICK_KEY = `${RED_BRICK.archive}_${RED_BRICK.record}`;
export const TELEPORT_ACTION_FLAG = 14;
export const LAVA_FPS = 2;
/** TeleporterTexture: Off / Stars / Lava; WallTexture: Off / Grey Bricks / Bricked Up Exit - the archives the IL names. */
export const TELEPORTER_LOOKS = Object.freeze([
  Object.freeze({ id: 'classic', archive: 94, record: 0 }), Object.freeze({ id: 'stars', archive: 355, record: 0 }), Object.freeze({ id: 'lava', archive: 356, record: 0, fps: LAVA_FPS }),
]);
export const WALL_LOOKS = Object.freeze([
  Object.freeze({ id: 'classic', archive: 94, record: 0 }), Object.freeze({ id: 'grey-bricks', archive: 351, record: 1 }), Object.freeze({ id: 'bricked-up', archive: 354, record: 0 }),
]);
const idx = (v, d, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : d);
export const readRedBrickSettings = (read) => Object.freeze({ teleporterTexture: idx(read('ReplaceTeleporterTexture.TeleporterTexture'), 1, 3), wallTexture: idx(read('ReplaceRedBrickTexture.WallTexture'), 2, 3) });

/** Awake's two choices. */
export const redBrickChoice = (settings) => Object.freeze({ teleporter: TELEPORTER_LOOKS[settings.teleporterTexture], wall: WALL_LOOKS[settings.wallTexture] });

/**
 * A Teleport-action model takes the teleporter look, an actionless model the wall look, any other action nothing. The
 * mod reads ActionFlag off a component a plain wall lacks; the port reads the branch its `hasAction` local guards.
 */
export function redBrickSwap({ hasAction, actionFlag }, choice) {
  if (hasAction && actionFlag === TELEPORT_ACTION_FLAG) return choice.teleporter.archive === RED_BRICK.archive ? null : choice.teleporter;
  if (!hasAction) return choice.wall.archive === RED_BRICK.archive ? null : choice.wall;
  return null;
}
/** Whether a model carries the red brick at all (its submeshes' textures). */
export const hasRedBrick = (subMeshes) => (subMeshes ?? []).some((sm) => sm.textureArchive === RED_BRICK.archive && sm.textureRecord === RED_BRICK.record);
/** The key the draw asks for in place of `94_0`. */
export const lookKey = (look) => `${look.archive}_${look.record}`;
/** drawMesh's key resolution with the marker over it: the brick's key answers the look, every other key the base's. */
export const redBrickKeyResolver = (look, base) => (look ? (archive, record) => (archive === RED_BRICK.archive && record === RED_BRICK.record ? lookKey(look) : base(archive, record)) : base);
/** a hand-placed record names its look by id; `classic` or an unknown id swaps nothing. */
export function placedLook(settings) {
  const id = settings?.look;
  return TELEPORTER_LOOKS.concat(WALL_LOOKS).find((l) => l.id === id && l.archive !== RED_BRICK.archive) ?? null;
}
export function redBrickModels(placements, choice) {
  const out = [];
  for (const p of placements) {
    if (!hasRedBrick(p.subMeshes)) continue;
    const look = p.placed ? placedLook(p.placed) : redBrickSwap(p, choice);
    if (look) out.push({ key: p.key, look });
  }
  return out;
}

// the switch is a ruleset row - a marked teleporter wall tells a player where the hidden way is, which the room shares (an owner call, G until the owner says) - never a player row. The Rust twin declares the same key.
export const RED_BRICK_TUNABLES = Object.freeze({
  'red_brick.enabled': 1,
});
let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** The number in force for `key`: the overlay's where one is open, else the default here. */
export function tune(key) {
  const v = overlay && key in overlay ? overlay[key] : RED_BRICK_TUNABLES[key];
  if (v === undefined) throw new Error(`red brick tunable ${key} is not declared`);
  return v;
}
/** Run `fn` with `overrides` in force (every key must be declared); the overlay closes after, even on a throw. @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in RED_BRICK_TUNABLES)) throw new Error(`red brick tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}
