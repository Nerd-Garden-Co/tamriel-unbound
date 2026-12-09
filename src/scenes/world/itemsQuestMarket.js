// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the seats' doors, the Materials Bag's hands, the craft stations and the market's pieces (the world.js split, WORLD-SPLIT section 3).
// makeItemsQuestMarket(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { itemPicture } from '../../ui/menu/menuPicture.js';
import { heldOf as bagHeldOf, roomFor as bagRoomFor, bagTakesOf, giveCarried, mintCarried, takeCarried } from '../../systems/materialsBag.js';
import { professionName } from '../../net/professionLaw.js';
import { WEAR_WHOLE, wearCondition, wearOf } from '../../net/marketLaw.js';
import { commissionFilledBy } from '../../net/writLaw.js';
import { asMinted, BENCH_KEPT_TEXT, CRAFT_KEPT_TEXT, isCraftedFurniture, LOOM_KEPT_TEXT, MASON_KEPT_TEXT, mintPiece, pieceOfRecipe, COOK_KEPT_TEXT, JEWEL_KEPT_TEXT } from '../../systems/smithItems.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { addItem } from '../../systems/inventory.js';
import { chapterFactionOf } from '../../net/npcHallBook.js';
import { chapterBandOf, hallPosterName } from '../../net/npcChapterLaw.js';
import { seatAtMapId } from '../../systems/town/townSeats.js';
import { itemLongName } from '../../systems/item/itemInfo.js';
import { tradeRefusal } from '../../systems/tradePack.js';
import { isLocked } from '../../systems/item/itemLock.js';
import { unequipItem } from '../../systems/equip.js';
import { royalRingWire, siegeFieldWire } from '../../systems/siegeField.js';
import { noteFirstUse } from '../../systems/tutorials.js';
import { heldProvenances, pieceLists } from './heldItems.js';
import { battlesOpen } from './pvpHold.js';

export function makeItemsQuestMarket(cx) {
  const { locationIndex, maps, marksBook, playerTravelPixel, seatBook, townSeats, workbenchHere } = cx;

  /**
   * A guild's chapter in the town at pixel (x, y): the town's politic region, as the sheet keys it, never the
   * player's (every built town was planned by the region the player stood in), as the living town reads it: `{ band,
   * name }`, or null (no sheet, a chapter it does not name). The hall building's faction is read as its chapter's
   * (npcHallBook.js chapterFactionOf: a temple's templar order its divine's).
   */
  const livingChapterOf = (/** @type {number} */ faction, /** @type {number} */ x, /** @type {number} */ y) => {
    const f = chapterFactionOf(faction, cx.townTalk?.factionDict ?? null) ?? faction;
    const region = (() => { try { return maps.getRegionIndexAt(x, y); } catch { return null; } })();
    const c = Number.isInteger(region) ? cx.chapterSheet?.chapterOf(f, region) ?? null : null;
    // and its Season's event and shut halls, for the town's talk
    return c == null ? null : { band: chapterBandOf(c.strength).band, name: `the ${hallPosterName(f)}`, event: c.event ?? null, shut: c.shut === true };
  };

  /** AUDIT-SEATS C6: the battles' clock - the relay's, as every relay-stamped time this scene reads (a pass's window, a
   *  tourney's week, a receipt's life). */
  const battleNowMs = () => Date.now() + cx._sharedOffsetMs;
  /** AUDIT-SEATS C1: whether the player still stands at `seat`'s town - its own map pixel or one beside it (the attackers'
   *  camp stands outside the walls), out in its streets or in one of its buildings; a dungeon is no town's street. */
  const atSeat = (seat) => {
    if (!Array.isArray(seat?.pixel) || (cx.modes?.mode ?? 'exterior') === 'dungeon') return false;
    const p = playerTravelPixel();
    return Math.abs(p.x - seat.pixel[0]) <= 1 && Math.abs(p.y - seat.pixel[1]) <= 1;
  };
  /** AUDIT-SEATS C1: THE WAY OUT of whichever is entered, a battle or a Royal Tourney (the HUD's Leave and the card's
   *  Close, the chat's `/leave`) - its own word said; true when there was one to leave. */
  const leaveBattle = () => !!(cx.siegeSession?.leave() || cx.royalSession?.leave());

  /** The Seat tab's door into a battle: the field this game derived for the town (null where it is not built - the player
   *  is not there), then the session. */
  const siegeEnter = (seat, fight) => {
    if (!cx.siegeSession || !battlesOpen()) return false;   // no battle while the ruleset holds pvp
    let field = null;
    for (const [mapId, t] of cx.siegeFieldsByTown) if (cx.built.has(t.key) && seatAtMapId(townSeats, mapId)?.key === seat.key) { field = siegeFieldWire(t.px, t.py, t.field); break; }   // the town built: the player is there
    if (field) cx.royalSession?.leave();   // AUDIT-SEATS C2: one battle at a time - the two share the one pass slot and the HUD
    return cx.siegeSession.enter(seat, fight, field);
  };

  /** CROWN1 part two: the Seat tab's door into a Royal Tourney - the crown's ring this game derived from the city (null
   *  where it is not built: the player is not there), then the session; a contender or a spectator. */
  const royalEnter = (seat, royal, watch) => {
    if (!cx.royalSession || !battlesOpen()) return false;
    let field = null;
    for (const [mapId, t] of cx.siegeFieldsByTown) if (cx.built.has(t.key) && seatAtMapId(townSeats, mapId)?.key === seat.key) { field = royalRingWire(t.px, t.py, t.field); break; }
    if (field) cx.siegeSession?.leave();   // AUDIT-SEATS C2: one battle at a time
    return cx.royalSession.enter(seat, royal, field, { watch });
  };
  /** the seat a location IS, while the seats are open to this account - off the client's own derivation (a seat
   *  it lacks is never drawn, listed or honoured). */
  const seatHere = (mapId) => (seatBook?.open === true ? seatBook.dressed(seatAtMapId(townSeats, mapId)) : null);   // SEAT1c: dressed in its holder

  // PROF1: this character's professions - its tracks, Stores and day as the
  // account service last said them, its harvests kept until answered, its withdrawals, its Court writs
  // (net/profBook.js). Online only: offline nothing earns a profession (PROF0 law 1). The clock is the shared one.
  // THE BOOK CARRIES - its hands on the Materials Bag and the pack
  // (systems/materialsBag.js): what they hold of a material, how many more fit, the units minted into them (the bag
  // first) and taken out of them with their undo. A Butcher's meat and a Provisioner's provisions keep their makers'
  // words as a withdrawal's always did (profMint's), and every change asks the one checkpoint (saveSoon, below).
  const carryOpts = (key) => ({ slowRot: key === 'food:meat' && cx.profBook?.track('hunting')?.specs?.[100] === 'butcher', noRot: cx.profBook?.track('cooking')?.specs?.[100] === 'provisioner' });
  const carryHands = {
    held: (key) => bagHeldOf(playerEntity, key),
    room: (key) => bagRoomFor(playerEntity, key),
    mint: (key, n) => { const got = mintCarried(playerEntity, key, n, carryOpts(key)); if (got.bag + got.pack > 0) cx.saveSoon.changed(); if (got.bag > 0) noteFirstUse('materials'); return got; },   // TUT1: the first material bagged
    take: (key, n, stamp = null, order = null) => {
      const t = takeCarried(playerEntity, key, n, stamp, order);
      if (t.taken > 0) cx.saveSoon.changed();
      return { taken: t.taken, back: () => { t.back(); cx.saveSoon.changed(); } };
    },
    // every unit the service handed over minted (the pack past its weight for the rest, B5's law); a deposit's
    // stamp in the save; a checkpoint that LANDED, before a deposit is asked (onlineCheckpointLanded - defined below, read
    // at the deposit, long after the boot)
    give: (key, n) => { const got = giveCarried(playerEntity, key, n, carryOpts(key)); if (got.bag + got.pack + got.over > 0) cx.saveSoon.changed(); return got; },
    stamped: (id) => Object.hasOwn(bagTakesOf(playerEntity), id),
    unstamp: (id) => { if (playerEntity.bagTakes && Object.hasOwn(playerEntity.bagTakes, id)) { delete playerEntity.bagTakes[id]; cx.saveSoon.changed(); } },
    stamps: () => Object.entries(bagTakesOf(playerEntity)).map(([id, t]) => ({ id, ...t })),
    flush: async () => {
      try { const r = await cx.onlineCheckpointLanded(); return r === true || r?.ok === true; } catch { return false; }
    },
  };

  /** PROF7: the station a recipe's profession is crafted at - the anvil (Smithing's), the workbench (Carpentry's, PROF4),
   *  the loom (Outfitting's) - its place, its keeper and its words. */
  // AUDIT 32 B4: and each its own busy word - the anvil's rang at the workbench and the loom; AUDIT PROF-541 R2-C2: no more -
  // one latch holds every craft and brew (profBook.js _craftBusy), so a station's own word named another's work: the
  // book's refusal says the hands are busy (accountClient.js 'prof-busy')
  const craftStation = (profession) => (profession === 'carpentry'
    ? { here: () => workbenchHere(), a: 'a workbench', who: 'furnisher', noun: 'workbench', kept: BENCH_KEPT_TEXT, xp: professionName('carpentry') }   // each discipline's craft's track - Building's
    : profession === 'outfitting'
      ? { here: () => cx.modes?.loomHere?.() ?? null, a: 'a loom', who: 'tailor', noun: 'loom', kept: LOOM_KEPT_TEXT, xp: 'Outfitting' }
      : profession === 'masonry'   // PROF11: the mason's bench - a General Store's or a home's
        ? { here: () => cx.modes?.masonHere?.() ?? null, a: 'a mason\'s bench', who: 'mason', noun: 'mason\'s bench', kept: MASON_KEPT_TEXT, xp: professionName('masonry') }
        : profession === 'cooking'   // PROF9: the fire - any lit one, a campfire, a hearth, a brazier; no fee
          ? { here: () => cx.cookFireHere(), a: 'a fire', who: 'cook', noun: 'fire', kept: COOK_KEPT_TEXT, xp: professionName('cooking') }
          : profession === 'jewelcrafting'   // PROF10: the jeweller's bench - a Pawn Shop's or a Gem Store's, or a home's
            ? { here: () => cx.modes?.jewellerHere?.() ?? null, a: 'a jeweller\'s bench', who: 'jeweller', noun: 'jeweller\'s bench', kept: JEWEL_KEPT_TEXT, xp: professionName('jewelcrafting') }
            : { here: () => cx.modes?.forgeHere?.() ?? null, a: 'an anvil', who: 'smith', noun: 'anvil', kept: CRAFT_KEPT_TEXT, xp: 'Smithing' });
  /**
   * A balance a counter's purchase answered, told to every book that shows one, the Bank's and the market's (the
   * Stores page's counters never kept this law: the Market tab read the old one for its minute's cache). One door for
   * the Stores page's counters and the Market tab's Weavers'.
   */
  const toldBalance = (balance) => { if (Number.isSafeInteger(balance)) { marksBook?.set(balance); cx.marketBook?.told(balance); } };

  /**
   * A piece from the market (bought here, collected off the road, or come back from a listing): minted from its
   * record as the anvil mints it, at its wear (marketLaw wearCondition), into the pack, or, furniture, the home's
   * things, once by its provenance id.
   */
  const marketMint = (piece) => {
    if (!piece?.provenance) return;
    if (heldProvenances().has(piece.provenance)) return;
    const it = mintPiece(piece, piece.provenance);
    if (!it) return;
    if (it.maxCondition > 0) it.currentCondition = wearCondition(it.maxCondition, piece.wear);
    const home = isCraftedFurniture(it);
    if (home) (playerEntity.furnishings ??= []).push(it); else addItem((playerEntity.items ??= []), it, 'back');
    cx.townTalk.say(`${itemLongName(it)} is ${home ? 'among your home\'s things' : 'in your pack'}.`);
    cx.saveSoon.changed();
  };
  /** a piece's name as its record mints it (the Crafted view's and the road's), kept by its provenance id. */
  const _pieceNames = new Map();
  const marketPieceName = (piece) => {
    if (!piece?.provenance) return 'a crafted piece';
    let n = _pieceNames.get(piece.provenance);
    if (!n) { const it = mintPiece(piece, piece.provenance); n = it ? itemLongName(it) : 'a crafted piece'; _pieceNames.set(piece.provenance, n); }
    return n;
  };
  /** a crafted piece's picture - the piece its record mints, minted once and kept by its provenance id. */
  const _pieceItems = new Map();
  const marketPiecePicture = (piece, wake) => {
    if (!piece?.provenance) return null;
    if (!_pieceItems.has(piece.provenance)) { let it = null; try { it = mintPiece(piece, piece.provenance); } catch { it = null; } _pieceItems.set(piece.provenance, it); }
    return itemPicture(_pieceItems.get(piece.provenance), { onReady: wake });
  };

  const marketPieces = () => [
    ...(playerEntity.items ?? []).filter((it) => it?.provenance && asMinted(it) && !tradeRefusal(it) && !isLocked(it) && !cx.pieceKept(it.provenance))
      .map((item) => ({ item, where: 'pack', name: itemLongName(item) })),
    ...(playerEntity.furnishings ?? []).filter((it) => it?.provenance && asMinted(it) && !cx.pieceKept(it.provenance)).map((item) => ({ item, where: 'home', name: itemLongName(item) })),
  ];
  /** the pieces in the save that answer a commission - listable as the market's are (as minted, not worn,
   *  locked or bound), of its recipe (smithItems pieceOfRecipe), at least its quality, and unworn (a commission is new
   *  work, Professions-Arc 28) - each taken out of the save and put back as a listed piece is. AUDIT 31 U7: and, where
   *  the service named the pieces that would fill it (`eligible` - its own make, on no sale), only those, the least
   *  quality first. */
  const commissionPieces = (c) => {
    const named = Array.isArray(c.eligible) ? new Map(c.eligible.map((e, i) => [e.provenance, i])) : null;
    // AUDIT 31 L8: the law's own test of a piece that answers it (writLaw commissionFilledBy), never its clause restated
    const answers = (it) => (!named || named.has(it.provenance))
      && commissionFilledBy(c, { recipe: pieceOfRecipe(it, c.recipe) ? c.recipe : null, quality: it.quality ?? null }) && wearOf(it) === WEAR_WHOLE;
    const out = marketPieces()
      .filter((p) => answers(p.item))
      .sort((a, b) => (named ? named.get(a.item.provenance) - named.get(b.item.provenance) : (a.item.quality ?? 0) - (b.item.quality ?? 0)))
      .map((p) => ({ ...p, quality: p.item.quality ?? null, take: () => marketTake(p.item, p.where), putBack: marketPutBack }));
    // AUDIT 31 H8: one that answers it but will not leave the pack (equipped, locked, bound) - the tab says so
    return Object.assign(out, { blocked: (playerEntity.items ?? []).filter((it) => it?.provenance && answers(it) && (tradeRefusal(it) || isLocked(it))).length });
  };
  /** a listed piece out of the save (the book keeps it until the service answers), and back on a refusal. */
  const marketTake = (item, where) => {
    const list = where === 'home' ? playerEntity.furnishings : playerEntity.items;
    const i = (list ?? []).indexOf(item);
    if (i < 0 || (where === 'pack' && (tradeRefusal(item) || isLocked(item)))) return false;
    list.splice(i, 1);
    cx.saveSoon.changed();
    return true;
  };
  /** AUDIT 30 C3: a piece a settled listing took, out of the save - the take was made in a save that may not have been
   *  kept since (a crash, a seat handed over), and the piece would stand both listed and in the pack. */
  const marketDrop = (item) => {
    if (!item?.provenance) return;
    for (const list of pieceLists()) {   // AUDIT 31 H5: the wagon and a repairer's hands too
      const i = list.findIndex((it) => it?.provenance === item.provenance);
      if (i < 0) continue;
      if (list === playerEntity.items) unequipItem(playerEntity, list[i]);
      list.splice(i, 1);
      cx.saveSoon.changed();
    }
  };
  const marketPutBack = (item, where) => {
    if (!item?.provenance) return;
    if (heldProvenances().has(item.provenance)) return;
    if (where === 'home') (playerEntity.furnishings ??= []).push(item); else addItem((playerEntity.items ??= []), item, 'back');
    cx.saveSoon.changed();
  };

  /** NOTICE1: the town a board on map pixel (px, py) belongs to - its map id (unsigned), its name, and whether one of its
   *  boards is a bounty board (the Notices tab then pins the line that sends the reader there) - or null off a location. */
  const noticeTownOf = (px, py, bountyLine = false) => {
    const loc = locationIndex.get(`${px},${py}`);
    const mapId = loc?.mapTableData?.mapId;
    if (!Number.isFinite(mapId)) return null;
    return { mapId: mapId >>> 0, px, py, name: String(loc.name ?? ''), bountyLine: !!bountyLine };
  };

  return { livingChapterOf, battleNowMs, atSeat, leaveBattle, siegeEnter, royalEnter, seatHere, carryOpts, carryHands, craftStation, toldBalance, marketMint, marketPieceName, marketPiecePicture, marketPieces, commissionPieces, marketTake, marketDrop, marketPutBack, noticeTownOf };
}
