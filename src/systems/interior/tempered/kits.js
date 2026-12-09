// Tempered Interiors - the dressing KITS: every thing the quality law composes, named as a placeable
// entry Raven Wright can hand-place in a handcrafted dungeon or interior - filth decals, rat spots, lamp presets, the
// bed/wardrobe/carpet/door/tapestry texture sets. One law, two placers: the quality plan instantiates the same kits
// by quality (`placed_by: 'quality'`); a hand-placed record (`placed_by: 'rw'`) instantiates one by its settings.
// `vendor/tempered-interiors/rw-palette.json` is `rwPalette()` written out (test-pinned equal). Existing art only.
import { TEMPERED_TEXTURES, TEX, temperedTextureFile } from './textures.js';
import { bedSwaps, wardrobeSwaps, carpetAdjust, tapestryAdjust, chairSwaps, tableSwaps, benchSwaps } from './models.js';
import { doorSwaps } from './doors.js';
import { lightProps, supportFor } from './lighting.js';
import { addStain, addBits, addPoop, addStains, addSkellies } from './filth.js';
import { ratSpec } from './rats.js';
import { UP } from './utility.js';
import { seededRng } from '../../wind/wind.js';

export const RW_PALETTE_FORMAT = 'tuo-rw-palette';
const file = (i) => temperedTextureFile(i);
const n = (min, max, def) => ({ type: 'int', min, max, default: def });

/** The kits, in the order the quality law reaches them: id, kind, the assets they draw, the law row, the settings. */
export const KITS = Object.freeze([
  { id: 'tempered.bed-low', kind: 'texture-set', title: 'Bed, poor (Low cloth)', law: 'models.js bedSwaps q<6', assets: [file(TEX.BedTopLow), file(TEX.BedSideLow), file(TEX.BedEndLow)], target: 'placement of model 41000-41002', settings: {} },
  { id: 'tempered.bed-hi', kind: 'texture-set', title: 'Bed, fine (Hi cloth)', law: 'models.js bedSwaps q>15', assets: [file(TEX.BedTopHi), file(TEX.BedSideHi), file(TEX.BedEndHi)], target: 'placement of model 41000-41002', settings: {} },
  { id: 'tempered.wardrobe-hi', kind: 'texture-set', title: 'Wardrobe, fine', law: 'models.js wardrobeSwaps q>10', assets: [file(TEX.WardrobeFrontHi), file(TEX.WardrobeFrontEdgeHi), file(TEX.WardrobeSideEdgeHi), file(TEX.WardrobeSideHi)], target: 'placement of model 41800/41801/41003/41004', settings: {} },
  { id: 'tempered.carpet-low', kind: 'texture-set', title: 'Carpet, worn (Low weave + edges)', law: 'models.js carpetAdjust q<6 or q<hash%13', assets: [file(TEX.CarpetLow), file(TEX.CarpetEdgeLow1), file(TEX.CarpetEdgeLow2)], target: 'placement of model 74800-74808 / 75800-75808', settings: { stains: n(0, 12, 1) } },
  { id: 'tempered.tapestry-low', kind: 'texture-set', title: 'Tapestry, faded', law: 'models.js tapestryAdjust q<10', assets: [file(TEX.TapestryLow)], target: 'placement of model 42500-42571', settings: {} },
  { id: 'tempered.door-hi', kind: 'texture-set', title: 'Door, fine', law: 'doors.js doorSwaps q>13', assets: [file(TEX.DoorHi)], target: 'action door 9000', settings: {} },
  { id: 'tempered.seat-cloth', kind: 'texture-set', title: 'Chair / table / bench cloth by grade', law: 'models.js chairSwaps/tableSwaps/benchSwaps', assets: ['ARENA2 TEXTURE.450/087/446/050/321/366/067 (classic records)'], target: 'placement of a chair, table or bench model', settings: { quality: n(0, 20, 10) } },
  { id: 'tempered.stain', kind: 'decal', title: 'Stain', law: 'filth.js addStain', assets: [file(TEX.Stain)], target: 'a point + normal', settings: { count: n(1, 12, 1), spread: { type: 'float', min: 0, max: 3, default: 0.4 } } },
  { id: 'tempered.food-bits', kind: 'decal', title: 'Food scraps', law: 'filth.js addBits', assets: [file(TEX.FoodBit)], target: 'a room bounds', settings: { quality: n(0, 8, 2) } },
  { id: 'tempered.droppings', kind: 'flat', title: 'Droppings (253/21 at 0.6)', law: 'filth.js addPoop', assets: ['ARENA2 TEXTURE.253 record 21'], target: 'a room bounds', settings: { quality: n(0, 6, 2) } },
  { id: 'tempered.skeleton', kind: 'flat', title: 'Closet skeleton (306/1)', law: 'filth.js addSkellies', assets: ['ARENA2 TEXTURE.306 record 1'], target: 'a room centre', settings: {} },
  { id: 'tempered.rat-spot', kind: 'foe', title: 'Rat (passive vermin)', law: 'rats.js ratSpec', assets: ['ARENA2 enemy Rat (MobileTypes 0)'], target: 'a point', settings: { size: n(1, 3, 1) } },
  { id: 'tempered.lamp', kind: 'light', title: 'Lamp preset (archive 210 record + its light)', law: 'lighting.js lightProps / AddLight', assets: ['ARENA2 TEXTURE.210'], target: 'a 210 flat', settings: { record: n(0, 29, 11), alignment: n(0, 3, 0) } },
  { id: 'tempered.hanger', kind: 'static-quad', title: 'Cord / chain to the ceiling', law: 'lighting.js supportFor', assets: [file(TEX.Cord), file(TEX.Chain)], target: 'a hung lamp', settings: {} },
  { id: 'tempered.gloom', kind: 'ambient', title: 'Cellar gloom (ambient by depth under the door)', law: 'lighting.js ambientScale', assets: [], target: 'the room', settings: { ground_y: { type: 'float', default: 0 } } },
]);

/** The palette file's content: the format, the pack, the kits and the one runtime record shape. */
export function rwPalette() {
  return {
    format: RW_PALETTE_FORMAT, pack: 'tempered-interiors', version: '0.81', law: 'src/systems/interior/tempered/kits.js placeKit',
    record: { placed_by: 'rw', kit: '<id>', at: '[x, y, z] (room frame)', normal: '[x, y, z] optional (decals)', placement: 'int optional (a placement index for a texture-set)', settings: '{ per the kit }' },
    textures: TEMPERED_TEXTURES.map((_, i) => file(i)),
    kits: KITS,
  };
}

export const kitOf = (id) => KITS.find((k) => k.id === id) ?? null;
const setting = (kit, rec, key) => rec.settings?.[key] ?? kit.settings[key]?.default;

/**
 * One hand-placed record into the law's shapes - the same stains, bits, droppings, rats, swaps and lights the quality
 * plan makes, tagged `placed_by: 'rw'`. `room` = the law's room (for sizeOf / proprietorVisible), `rng` the record's
 * own stream (seeded off its kit and spot so a hand-placed stain is the same stain every visit).
 */
export function placeKit(rec, room, probe, rng = seededRng(hash(rec))) {
  const kit = kitOf(rec.kit);
  if (!kit) return null;
  const at = rec.at ?? [0, 0, 0];
  const q = Number(setting(kit, rec, 'quality') ?? 0);
  const bounds = { bounds: { center: at, size: [Number(rec.settings?.run ?? 4), 2, Number(rec.settings?.breadth ?? 4)] }, doorCount: 1 };
  const tag = (o) => ({ placed_by: 'rw', kit: kit.id, ...o });
  switch (kit.id) {
    case 'tempered.bed-low': return tag({ placement: rec.placement, swaps: bedSwaps(0) });
    case 'tempered.bed-hi': return tag({ placement: rec.placement, swaps: bedSwaps(16) });
    case 'tempered.wardrobe-hi': return tag({ placement: rec.placement, swaps: wardrobeSwaps(11) });
    case 'tempered.carpet-low': {
      const model = { modelId: 74800, pos: at, right: [1, 0, 0], forward: [0, 1, 0], up: [0, 0, 1], materials: rec.materials ?? [], quest: false };
      const r = carpetAdjust(0, model, 0, !!room.lowRes, rng, probe);
      return tag({ placement: rec.placement, swaps: r.swaps, stains: r.stains.slice(0, Number(setting(kit, rec, 'stains'))) });
    }
    case 'tempered.tapestry-low': return tag({ placement: rec.placement, swaps: tapestryAdjust(5, { materials: rec.materials ?? [] }, !!room.lowRes).swaps });
    case 'tempered.door-hi': return tag({ door: rec.placement, swaps: doorSwaps(14, !!room.lowRes) });
    case 'tempered.seat-cloth': return tag({ placement: rec.placement, swaps: rec.modelId != null && [41126, 41105, 41106].includes(rec.modelId) ? benchSwaps(q, !!room.lowRes) : rec.modelId != null && rec.modelId >= 41108 && [41130, 41121, 41112, 51103, 41108, 51104, 41109, 41110].includes(rec.modelId) ? tableSwaps(q, rec.modelId, !!room.lowRes) : chairSwaps(q, [41102, 41122, 41123].includes(rec.modelId), !!room.lowRes) });
    case 'tempered.stain': {
      const count = Number(setting(kit, rec, 'count')), spread = Number(setting(kit, rec, 'spread'));
      const normal = rec.normal ?? UP;
      const stains = [];
      for (let k = 0; k < count; k++) stains.push(addStain([at[0] + (rng() * 2 - 1) * spread, at[1], at[2] + (rng() * 2 - 1) * spread], normal, rng, probe));
      return tag({ stains });
    }
    case 'tempered.food-bits': return tag({ bits: addBits(bounds, Math.min(q, 8), !!room.lowRes, rng, probe) });
    case 'tempered.droppings': return tag({ poop: addPoop(bounds, q, { sizeOf: room.sizeOf, proprietorVisible: room.proprietorVisible ?? (() => false) }, rng, probe) });
    case 'tempered.skeleton': return tag({ skellies: addSkellies([{ ...bounds, bounds: { ...bounds.bounds, size: [1, 2, 1] } }], 0, { nameHash: 0, sizeOf: room.sizeOf }, probe).map((s) => ({ ...s, at: [at[0], s.at[1], at[2]] })) });
    case 'tempered.rat-spot': return tag({ rats: [ratSpec(Number(setting(kit, rec, 'size')), at)] });
    case 'tempered.lamp': {
      const record = Number(setting(kit, rec, 'record'));
      return tag({ flat: rec.placement, replace: { archive: 210, record, alignment: Number(setting(kit, rec, 'alignment')), scale: 1 }, light: { record, props: lightProps(record) } });
    }
    case 'tempered.hanger': return tag({ support: supportFor(Number(rec.settings?.record ?? 11), at, Number(rec.settings?.extentsY ?? 0.5), probe) });
    case 'tempered.gloom': return tag({ ground: [at[0], Number(setting(kit, rec, 'ground_y')), at[2]] });
    default: return null;
  }
}
/** A hand-placed record's own seed: its kit and its spot. */
function hash(rec) {
  let h = 0x811c9dc5;
  for (const ch of `${rec.kit}|${(rec.at ?? []).map((v) => Math.round(v * 100)).join(',')}|${rec.placement ?? ''}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
/** The quality law's own kit ids, by what it composed - so a quality-placed thing names the kit a hand placer would. */
export const QUALITY_KIT = Object.freeze({ stain: 'tempered.stain', bit: 'tempered.food-bits', poop: 'tempered.droppings', skeleton: 'tempered.skeleton', rat: 'tempered.rat-spot' });
