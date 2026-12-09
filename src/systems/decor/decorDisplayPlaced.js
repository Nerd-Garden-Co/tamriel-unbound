// @ts-check
// DECOR-C (DECOR-PLAN row C): THE DISPLAY PIECES RAVEN WRIGHT PRE-FILLED - a handcrafted interior's
// fixtures and what hangs in them, read out of the location file's hand-placed records (src/rw/
// placedInstances.js: pack `decor-index`, kind `fixture`, a `mounts` list on the record) into the shapes the display
// law and the room take: a decor piece for the fixture, a DECOR-B mount per pre-filled slot. ONE LAW, TWO PLACERS -
// the room's hang / take / put reducers never learn which placer stood a mount beyond its `by` word. A pre-filled
// piece is the venue's: `guild` is the one owner word the law has for a thing that is no one person's, so a hall's
// members take it at the take rank, a house's owner always, a stranger as theft. The first visit folds the pre-fills
// into the save's list once (`seeded`), the real items minted into the room's pool so DECOR2a's custody holds as for
// a thing the owner hung; after that the save's list is the truth - a taken piece stays taken.
import { placedInstancesOfPack } from '../../rw/placedInstances.js';
import { displayEntryById, displayFixtureByModel } from './decorDisplayIndex.js';
import { displayFixtureOf, displayMountOf, displayRoomHang, displayRoomOf, DISPLAY_OWNER_GUILD } from '../../net/decorDisplayLaw.js';
import { displayRowOf } from './decorDisplay.js';
import { decorMountItem } from './decorItems.js';
import { WEAPON_MATERIALS } from '../../characters/weapons.js';
import { ARMOR_MATERIAL } from '../armorMaterials.js';
import { MATERIAL_NAMES } from '../item/itemInfo.js';
import { ITEM_GROUP_NAME_BY_CLASS } from '../loot/loot.js';
import { weaponOfMaterial, armorOfMaterial } from '../../combat/enemyEquipment.js';
import { setItemFields, inventoryItemImage } from '../item/itemTemplates.js';

/** The pack whose palette the display fixtures and mounts ride (vendor/decor-index/rw-palette.json). */
export const DISPLAY_PLACED_PACK = 'decor-index';
/** The `by` holder of a pre-filled mount - the tool, not a player (DISPLAY_HOLDER_RE's shape). */
export const DISPLAY_PLACED_BY = 'rw:raven-wright';
/** A pre-filled mount's id: the fixture record's uid and its slot (DECOR_ID_RE: 24 of [A-Za-z0-9_-] at most). */
export const placedMountId = (uid, n) => `${uid}-s${n}`;

/** A material's number for a row's group, from the index's word (the palette's `material` setting) - Weapons by
 *  WeaponMaterialTypes, Armor by the bit-packed ArmorMaterialTypes (Leather, Chain, 0x0200 + the metal); null for
 *  no material (another group), or an unknown word. */
export function placedMaterialOf(group, name) {
  if (name == null || name === '') return null;
  if (group === 'Weapons') { const m = WEAPON_MATERIALS[name]; return Number.isSafeInteger(m) && m >= 0 ? m : undefined; }
  if (group === 'Armor') {
    if (name === 'Leather') return ARMOR_MATERIAL.Leather;
    if (name === 'Chain') return ARMOR_MATERIAL.Chain;
    const i = MATERIAL_NAMES.indexOf(name);
    return i >= 0 ? ARMOR_MATERIAL.Iron + i : undefined;
  }
  return null;
}

/** The fixture piece a hand-placed record stands - the index's fixture model at the record's place (scene metres,
 *  the record's yaw, its `scale` setting), the room's own piece shape (decorLaw decorPieceOf) with the record's uid as
 *  its id; null for a record that is no index fixture. The room stands the model itself: a fixture is placed through
 *  the Mod palette alone, never beside an Add of the same model. */
export function placedFixturePiece(inst) {
  if (!inst || inst.pack !== DISPLAY_PLACED_PACK || inst.kind !== 'fixture') return null;
  const m = /^decor-index\.fixture\.(\d{1,6})$/.exec(inst.id);
  const model = m ? Number(m[1]) : NaN;
  const fixture = Number.isSafeInteger(model) ? displayFixtureByModel(model) : null;
  if (!fixture) return null;
  const scale = Number.isFinite(inst.settings?.scale) && inst.settings.scale > 0 ? inst.settings.scale : 1;
  return { id: inst.uid, model, flat: null, item: null, pos: [...inst.at], rot: [inst.rot, 0, 0], scale, light: null, storage: false, paid: 0, placed_by: 'rw' };
}

/** One pre-filled slot of a fixture record -> the DECOR-B mount, or null with the reason said through `onProblem`:
 *  `{ n, display, material?, variant? }` names an index row the slot takes (displayRoomHang judges the slot, the fit
 *  and the room's cap over `mounts`, the mounts stood so far). */
export function placedMountOf(inst, raw, fixture, mounts, onProblem = null) {
  const bad = (why) => { if (onProblem) onProblem(`${inst.uid}: ${why}`, raw); return null; };
  if (!raw || typeof raw !== 'object') return bad('a mount must be an object');
  const { n, display, material = null, variant = null } = raw;
  if (!Number.isSafeInteger(n) || n < 0) return bad('mount n must be a slot number');
  if (typeof display !== 'string') return bad(`slot ${n}: display must name an index row`);
  const e = displayEntryById(display);
  if (!e || e.verdict !== 'decor' || !e.item || !Number.isSafeInteger(e.item.template)) return bad(`slot ${n}: ${display} is no mountable index row`);
  const g = ITEM_GROUP_NAME_BY_CLASS.indexOf(e.item.group);
  const m = placedMaterialOf(e.item.group, material);
  if (m === undefined) return bad(`slot ${n}: ${display} has no material ${JSON.stringify(material)}`);
  if (variant !== null && (!Number.isSafeInteger(variant) || variant < 0 || (Number.isSafeInteger(e.item.variants) && variant >= e.item.variants))) return bad(`slot ${n}: ${display} has no variant ${JSON.stringify(variant)}`);
  const item = { t: e.item.template, g: g >= 0 ? g : null, m: m != null && m > 0 ? m : null, v: variant != null && variant > 0 ? variant : null, a: null, p: null };
  const mount = displayMountOf({ id: placedMountId(inst.uid, n), fixture: inst.uid, n, item, owner: DISPLAY_OWNER_GUILD, by: DISPLAY_PLACED_BY, at: 0 });
  if (!mount) return bad(`slot ${n}: the mount's numbers are refused`);
  const judged = displayRoomHang(mounts, mount, fixture, { slot: e.slot, size: e.size?.class ?? null });
  if ('error' in judged) return bad(`slot ${n}: ${display} ${judged.error}`);
  return mount;
}

/**
 * THE DISPLAY PIECES PLACED IN A DUNGEON (or a block of it): every fixture record's piece and the mounts its slots
 * carry - `{ pieces, mounts }`, the mounts a room list (displayRoomOf's order). A record or a slot the law refuses is
 * said through `onProblem` and skipped, never a throw (the door's own departure for a mod file).
 */
export function placedDisplayOf(dungeonKey, block = null, onProblem = null) {
  const pieces = [];
  let mounts = [];
  for (const inst of placedInstancesOfPack(DISPLAY_PLACED_PACK, dungeonKey, block)) {
    if (inst.kind !== 'fixture') continue;
    const piece = placedFixturePiece(inst);
    if (!piece) { if (onProblem) onProblem(`${inst.uid}: ${inst.id} is no index fixture`, inst); continue; }
    pieces.push(piece);
    const fixture = displayFixtureOf(displayFixtureByModel(piece.model));
    const list = Array.isArray(inst.mounts) ? inst.mounts : [];
    for (const raw of list) {
      const mount = placedMountOf(inst, raw, fixture, mounts, onProblem);
      if (mount) mounts = [...mounts, mount];
    }
  }
  return { pieces, mounts: displayRoomOf(mounts) ?? [] };
}

/**
 * THE PRE-FILLS FOLDED INTO THE SAVE'S LIST, ONCE - `{ list, added, seeded }`: a save that was seeded before keeps its
 * own list whole (a taken piece stays taken); an unseeded one takes every pre-filled mount whose slot its own list
 * leaves free, in the room's order. `added` is what came in - the room mints each one's item into its pool.
 */
export function seedDisplayMounts(saved, placed) {
  const own = displayRoomOf(saved?.list ?? []) ?? [];
  if (saved?.seeded) return { list: own, added: [], seeded: true };
  const taken = new Set(own.map((m) => `${m.fixture}:${m.n}`));
  const ids = new Set(own.map((m) => m.id));
  const added = (placed ?? []).filter((m) => !taken.has(`${m.fixture}:${m.n}`) && !ids.has(m.id));
  return { list: displayRoomOf([...own, ...added]) ?? own, added, seeded: true };
}

/** THE REAL ITEM a pre-filled mount stands for, minted through the one DFU minter of its group (a weapon's or a piece
 *  of armour's material and condition with it; any other row its template's fields), one of it - what the pool keeps
 *  and the taker gets. Null for numbers the index knows no template for. */
export function placedMountItem(mount) {
  const own = mount?.item;
  if (!own || !Number.isSafeInteger(own.t)) return null;
  const group = own.g != null ? ITEM_GROUP_NAME_BY_CLASS[own.g] ?? null : null;
  let item;
  if (group === 'Weapons') item = weaponOfMaterial(own.t, own.m ?? 0);
  else if (group === 'Armor') item = armorOfMaterial(own.t, own.m ?? 0, own.v ?? null);
  else if (group) item = setItemFields({ group, templateIndex: own.t, material: own.m ?? 0, variant: own.v ?? 0 });
  else return null;
  return item ? { ...item, stackCount: item.stackCount ?? 1 } : null;
}

/** THE PICTURE A MOUNT HANGS AS, off its numbers alone (so every visitor hangs the same): the pack picture where the
 *  item has one (a weapon, armour - the list's own), else the index's world flat for the rows the pack never draws (a
 *  trophy fish, a tool); null for nothing to draw. */
export function displayMountFlat(mountItem, identity = undefined) {
  const it = decorMountItem(mountItem);
  if (!it) return null;
  const pic = inventoryItemImage(it, identity);
  if (pic && (pic.archive > 0 || pic.record > 0)) return [pic.archive, pic.record];
  return displayRowOf(it)?.flat ?? null;
}
