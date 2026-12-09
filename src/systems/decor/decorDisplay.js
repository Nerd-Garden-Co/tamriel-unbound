// @ts-check
// DECOR-B: THE DISPLAY LAW OVER THE PACK AND THE CATALOGUE - which of the player's things hang in a
// fixture's slot (the index's row for the item, by template: a weapon, a shield, a piece of armour as DECOR2c hangs
// them, and the rows DECOR2c never took - a rod, an axe, a skinning knife, a trophy fish - that the index calls
// functional), as what they hang (their pack picture where the pack has one, else the index's world flat), and which
// placed pieces are fixtures. Reads the index (decorDisplayIndex.js) and the items' laws (decorItems.js); the pure
// slot law is net/decorDisplayLaw.js.
import { decorMountOf, decorStandOf, decorDescriptorOf, decorItemFlat } from './decorItems.js';
import { displayEntryByTemplate, displayFixtureByModel } from './decorDisplayIndex.js';
import { displayFixtureOf, displaySlotTakes, displaySlotList, displayMountIn, displayCustodyOf } from '../../net/decorDisplayLaw.js';
import { isSummoned } from '../inventory.js';
import { isBagItem } from '../../net/bagLaw.js';
import { isPackOnly } from '../item/itemBound.js';
import { decorKey } from './decorCatalogue.js';

/** The index row an item hangs by - its template's, when the index calls it decor - `{ id, slot, size, functional,
 *  display, flat }`, `flat` the row's world flat where it has one (a pack's own archive - the template table knows no
 *  picture for a pack row until the pack loads), or null. A row the index never measured answers `size` null (the slot
 *  law takes the middle band). */
export function displayRowOf(item) {
  const e = displayEntryByTemplate(item?.templateIndex);
  if (!e || e.verdict !== 'decor' || !e.slot) return null;
  const look = (e.looks ?? []).find((l) => l.kind === 'world-flat' && Number.isSafeInteger(l.archive) && Number.isSafeInteger(l.record));
  return { id: e.id, slot: e.slot, size: e.size?.class ?? null, functional: !!e.functional, display: e.display ?? [], flat: look ? [look.archive, look.record] : null };
}

/**
 * WHAT AN ITEM HANGS AS IN A SLOT - `{ flat, item, row }`: its pack picture where DECOR2c's mount law gives one (a
 * weapon, armour), else what it stands as (DECOR2a - a painting, a gem), else the index's world flat for the rows
 * neither takes (the tools the index says DECOR-B takes by template); `item` its descriptor, `row` the index row. Null
 * for anything worn, a quest's, a summoned one, the Materials Bag, a pack-only piece, or a thing the index never
 * called decor.
 */
export function displayHangOf(item, identity = undefined) {
  if (!item || item.questItem || item.equipSlot != null || isSummoned(item) || isBagItem(item) || isPackOnly(item)) return null;
  const row = displayRowOf(item);
  if (!row) return null;
  const hung = decorMountOf(item, identity) ?? decorStandOf(item);
  if (hung) return { flat: hung.flat, item: hung.item, row };
  const descriptor = decorDescriptorOf(item);
  const flat = decorItemFlat(item) ?? row.flat;
  return descriptor && flat ? { flat, item: descriptor, row } : null;
}

/** A placed piece's fixture record (the index's, projected by the law), or null for a piece that is no fixture. */
export function displayFixtureOfPiece(piece) {
  if (!piece || piece.model == null) return null;
  return displayFixtureOf(displayFixtureByModel(piece.model));
}

/** The fixtures standing in a room - `[{ piece, fixture }]`, in the pieces' order. */
export const displayFixturePieces = (pieces) => (pieces ?? []).map((piece) => ({ piece, fixture: displayFixtureOfPiece(piece) })).filter((f) => f.fixture);

/**
 * A FIXTURE'S SLOTS AS THE PANEL SHOWS THEM - `[{ n, kind, fit, mount }]`, `mount` the one hung there or null (an
 * outline, DECOR-B: the slot stays so it is easy to put back).
 */
export const displaySlotRows = (fixture, fixtureId, mounts) => displaySlotList(fixture).map((s) => ({ ...s, mount: displayMountIn(mounts, fixtureId, s.n) }));

/** The first free slot of a fixture that takes the row, or null (the placer's default; the player may choose another). */
export function displayFirstSlotFor(fixture, fixtureId, mounts, row) {
  return displaySlotList(fixture).find((s) => !displayMountIn(mounts, fixtureId, s.n) && displaySlotTakes(s, row))?.n ?? null;
}

/** DECOR-A's seam: whether a catalogue entry is a fixture - its key `m<model>` one of the index's fixture models. */
export const isDisplayFixtureEntry = (entry) => entry?.model != null && displayFixtureByModel(entry.model) != null;
/** The catalogue `fixture` field for an entry: the index's fixture row, or null. */
export const displayFixtureForEntry = (entry) => (entry?.model != null ? displayFixtureByModel(entry.model) : null) ?? null;
/** The catalogue key a fixture stands under (`m74226`). */
export const displayFixtureKey = (fixture) => decorKey({ model: fixture.model });

/** Where the hung item lives - the save's pool offline, the service's bin online (net/decorDisplayLaw.js). */
export { displayCustodyOf };
