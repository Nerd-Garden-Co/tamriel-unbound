// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the naval host's ground - the ports and capitals, the harbour, the deck, the leash, the plunder and the yards, the captain's words, the ether's waters (the world.js split, WORLD-SPLIT section 3).
// makeSeaHarbour(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { getPixelFromPixelID, longitudeLatitudeToMapPixel, REGION_NAMES } from '../../formats/mapsFile.js';
import { PORT_LOCATION_IDS } from '../../systems/travel/travelPorts.js';
import { locationSummaryAt as travelLocationSummaryAt } from '../../systems/map/mapDirectory.js';
import { ETHER_HARBOUR_REACH, inEther } from '../../world/ethericSea.js';
import { PORT_TEXT } from '../portHost.js';
import { isPortTownType } from '../../systems/portPlaces.js';
import { seaBears } from '../../world/portSites.js';
import { HARBOUR_REACH, draftOf as navalDraftOf } from '../../systems/naval/shipLife.js';
import { midScreenText as _wildMidText, setMidScreenText } from '../../ui/midScreenText.js';
import { inventoryDoorReady } from '../../ui/inventoryDoor.js';
import { CONTAINER_IMAGES } from '../../ui/targetIconPanel.js';
import { locationWorldRect } from '../../world/streamingWorld.js';
import { tileMapIndexAtPosition as csaTileMapIndexAtPosition } from '../../systems/comeSailAway/comeSailAway.js';
import { logLines, PERKS_REFUSED_AT, perksOf } from '../../systems/naval/captainLedger.js';
import { mulberry32 } from '../../combat/blood/bloodArt.js';
import { drawCrewBars, drawCrewLines, drawNavalHud, drawNavalTags } from '../../ui/naval/navalHud.js';
import { closeEtherChart, closeNavalPlunder, closeNavalYard, closeShipyard, createEtherChartOverlay, createNavalPlunderOverlay, createNavalYardOverlay, createShipyardOverlay } from '../../ui/naval/navalPlunderDoor.js';
import { CROWNS as NAVAL_CROWNS, crownOf as navalCrownOf } from '../../systems/naval/navalShips.js';
import { DECK_STEP } from '../../systems/naval/navalDeck.js';
import { NATIVE_PIXEL as RAID_NATIVE_PIXEL } from '../../systems/seaRaiders.js';
import { getPref } from '../../systems/uiPrefs.js';
import { itemLongName } from '../../systems/item/itemInfo.js';
import { etherPortOf, navalDeckToWorld, navalStandDown, navalWorldToDeck } from './sailing.js';

export function makeSeaHarbour(cx) {
  const { csaIsPortTown, csaOn, csaPixelAt, csaTerrainOf, etherPlaceAt, etherPortNear } = cx;

  // ── NAV-H (Nerd-Garden-Co: "enhance the newly integrated ships by adding proper naval combat with a huge reference
  // to assassins creed black flag. Being able to aim and fire when viewing from the side. Along with this, I want to
  // introduce actual sailing ships to the world that players can encounter and pillage ... All UI elements should follow
  // enhanced plus UI... directly integrate into online mode"): THE SEA FIGHT. The
  // naval host (scenes/naval/navalHost.js) owns the Iliac Bay's ships on Come Sail Away's own hulls (the pool's sea list),
  // the guns of the boat at the helm and their aim, the shots, boarding, the law, its save record and its word; this
  // block is its one host's half - every seam in the world it reaches, named below. Come Sail Away is its hull, so with
  // the mod off there is no sea fight (navalOn). THE FOUR HOSTS RULE: only this host streams the sea - a building's, a
  // dungeon's and the ?exterior bench's own hosts (scenes/worldModes.js, scenes/dungeonContext.js, scenes/exterior.js)
  // have no broadside, and the naval host empties the sea whenever this host leaves the exterior (navalTransition).
  const navalOn = () => !!cx.csaRuntime && csaOn() && getPref('naval') !== false;
  /** Open water deep enough for a hull at a scene point: a water tile of a built pixel - and, where Iliac Puddle No
   *  More carved the sea, a floor at least that hull's draft under the surface (-1: the surface alone). AUDIT GN2-PF6:
   *  the draft asked when it sounds (shipLife.js draftOf - hull 2's off the keel of the galleon that stands). */
  const navalIsWater = (x, z, hull = 0) => {
    const p = csaPixelAt(x, z);
    if (!p) return false;
    const t = csaTerrainOf(p);
    if (!p.deepWaters && csaTileMapIndexAtPosition([x, 0, z], t) !== 0) return false;
    if (!p.deepWaters) return true;
    const floor = cx.surfaceAt(x, z);
    return Number.isFinite(floor) && floor < cx.tvSeaY() - (hull < 0 ? 0.05 : navalDraftOf(hull));
  };
  let _navalCapitals = null;
  /** The three crowns' capitals' map pixels (navalShips.js crownOf reads the nearest as the waters' crown) - once. */
  const navalCapitals = () => (_navalCapitals ??= NAVAL_CROWNS.map((c) => {
    try {
      const loc = cx.maps.getLocationByName(REGION_NAMES[c.region], c.name);
      if (!loc?.mapTableData) return null;
      const px = longitudeLatitudeToMapPixel(loc.mapTableData.longitude, loc.mapTableData.latitude);
      return { region: c.region, x: px.x, y: px.y };
    } catch { return null; }
  }).filter(Boolean));
  /** A port town within a pixel of the player (the merchantmen's and the navies' water, navalDirector.js PORT_WEIGHTS). */
  let _navalPortAt = null;   // { key, near } - the answer for the pixel it was asked at
  const navalNearPort = () => {
    const p = cx.playerTravelPixel();
    const key = `${p.x},${p.y}`;
    if (_navalPortAt?.key !== key) {
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1 && !near; dx++) near = csaIsPortTown(p.x + dx, p.y + dy);
      _navalPortAt = { key, near };
    }
    return _navalPortAt.near;
  };
  /** (systems/naval/navalDirector.js watersOf): how far the player's pixel lies from the nearest port of the
   *  map (Travel Options' ports - travelPorts.js), in map pixels, Chebyshev - asked once a pixel, the ports' pixels found
   *  once; null before the map's directory stands. */
  let _navalPorts = null, _navalPortPxAt = null;
  const navalPortPx = () => {
    if (!cx.mapDict) return null;
    const p = cx.playerTravelPixel(), key = `${p.x},${p.y}`;
    if (_navalPortPxAt?.key === key) return _navalPortPxAt.d;
    _navalPorts ??= [...new Set(PORT_LOCATION_IDS)].map((id) => cx.mapDict.get(id & 0x000fffff)).filter(Boolean).map((s) => getPixelFromPixelID(s.id));
    let d = Infinity;
    for (const q of _navalPorts) d = Math.min(d, Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)));
    _navalPortPxAt = { key, d: Number.isFinite(d) ? d : null };
    return _navalPortPxAt.d;
  };
  /** CAPT-BOARD: every port of the map as the harbour board reads them - `{ key (its map pixel), name, px, py, region,
   *  crown }` - found once the map's directory stands. FIELD BUGS PORT-TOWNS: THE TOWNS among Travel Options'
   *  harbours (travelPorts.js) - a city, a town or a village (systems/portPlaces.js isPortTownType: the towns that stand
   *  the port's places, every one of them on this list). The list is every place a ship may put in at - MAPS.BSA's 343
   *  locations flagged PortTownAndUnknown and Hazelnut's 35 more - and 223 of its 378 are tombs, farms, inns, temples,
   *  manors and ruins: the board sent cargoes to "Corranoth's Tomb's harbourmaster". FIELD BUGS INLAND-PORTS:
   *  and the ones the open sea bears on (world/portSites.js seaBears - the shipyard law's own half the map answers,
   *  portTownOnSea's): no harbourmaster keeps a board in a capital in the hills or by a lake inland. */
  let _navalPortList = null;
  const navalPortList = () => {
    if (!cx.mapDict) return [];
    if (_navalPortList) return _navalPortList;
    const out = new Map();
    for (const id of new Set(PORT_LOCATION_IDS)) {
      const s = cx.mapDict.get(id & 0x000fffff);
      if (!s || !isPortTownType(s.locationType)) continue;
      const at = getPixelFromPixelID(s.id);
      if (!seaBears(at.x, at.y, cx.openSea)) continue;
      const name = cx.maps.getRegion(s.regionIndex)?.mapNames?.[s.mapIndex];
      const key = `${at.x},${at.y}`;
      if (!name || out.has(key)) continue;
      out.set(key, { key, name, px: at.x, py: at.y, region: s.regionIndex, crown: navalCrownOf(at.x, at.y, navalCapitals(), s.regionIndex).name });
    }
    _navalPortList = [...out.values()];
    return _navalPortList;
  };
  /** the map's port within a pixel of the player (the nearest), or null - asked once a pixel. */
  let _navalPortHereAt = null;
  const navalPortHere = () => {
    const p = cx.playerTravelPixel(), key = `${p.x},${p.y}`;
    if (_navalPortHereAt?.key === key) return _navalPortHereAt.port;
    let port = null, best = Infinity;
    if (cx.etherSea && inEther(p.x, p.y)) {   // an isle's port past the Veil
      const isle = etherPortNear(p.x, p.y);
      _navalPortHereAt = { key, port: isle ? etherPortOf(isle) : null };
      return _navalPortHereAt.port;
    }
    for (const q of navalPortList()) { const d = Math.max(Math.abs(q.px - p.x), Math.abs(q.py - p.y)); if (d <= 1 && d < best) { best = d; port = q; } }
    _navalPortHereAt = { key, port };
    return port;
  };
  /** a held contract's waters in the scene - open water within map pixel (px, py), a point of nine off its
   *  seed (the pixel's middle third first), or null where none of them is open water or the pixel is not near. */
  const navalSitePoint = (px, py, seed) => {
    const r = mulberry32((seed >>> 0) ^ 0x517e);
    for (let i = 0; i < 9; i++) {
      const fx = i === 0 ? 0.35 + r() * 0.3 : r(), fz = i === 0 ? 0.35 + r() * 0.3 : r();
      const [x, z] = cx.state.localFromWorld((px + fx) * RAID_NATIVE_PIXEL, (499 - py + fz) * RAID_NATIVE_PIXEL);
      if (Number.isFinite(x) && Number.isFinite(z) && navalIsWater(x, z, 0)) return [x, cx.tvSeaY(), z];
    }
    return null;
  };
  /** SHIP-LIFE (systems/naval/shipLife.js): the port town within a pixel of the player - its location's key and its
   *  footprint in the scene NOW (the native rect, locationWorldRect, through the floating origin's localFromWorld), which
   *  the naval host finds its harbour off - or null where no port stands near. The town asked once a pixel. */
  let _navalHarbourAt = null;   // { key, town: { id, loc, x, y } | null }
  const navalHarbourNear = () => {
    const p = cx.playerTravelPixel();
    const key = `${p.x},${p.y}`;
    if (_navalHarbourAt?.key !== key) {
      let town = null;
      const isle = cx.etherSea && inEther(p.x, p.y) ? etherPortNear(p.x, p.y) : null;   // an isle's town, its harbour sounded as any port's
      const loc = isle ? etherPlaceAt(isle.px, isle.py) : null;
      if (loc?.exterior?.exteriorData) town = { id: `ether:${isle.key}`, loc, x: isle.px, y: isle.py, name: isle.name, reach: ETHER_HARBOUR_REACH };   // AUDIT CAPTAIN'S SEA H1/P2: its isle's shore, ETHER_PORT_SHORE_M about the town
      for (let dy = -1; dy <= 1 && !town && !isle; dy++) for (let dx = -1; dx <= 1 && !town; dx++) {
        if (!csaIsPortTown(p.x + dx, p.y + dy)) continue;
        const summary = travelLocationSummaryAt(cx.mapDict, p.x + dx, p.y + dy);
        const loc = summary ? cx.maps.getLocation(summary.regionIndex, summary.locationIndex ?? summary.mapIndex) : null;
        if (loc?.exterior?.exteriorData) town = { id: summary.id, loc, x: p.x + dx, y: p.y + dy, name: cx.maps.getRegion(summary.regionIndex)?.mapNames?.[summary.mapIndex] ?? null };
      }
      _navalHarbourAt = { key, town };
    }
    const t = _navalHarbourAt.town;
    if (!t) return null;
    const r = locationWorldRect(t.loc, t.x, t.y);
    const [ax, az] = cx.state.localFromWorld(r.minX, r.minZ), [bx, bz] = cx.state.localFromWorld(r.maxX, r.maxZ);
    const rect = { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz) };
    // AUDIT HOLDINGS O1: whether every pixel the harbour's scan reads (the rect grown HARBOUR_REACH) is built - a pixel
    // not built reads as land, so a harbour sounded early found its shore at the streamed world's edge and two players
    // arriving by different roads found different berths and stood different quays; asked only before it is sounded
    const reach = t.reach ?? HARBOUR_REACH;   // AUDIT CAPTAIN'S SEA H1: an isle port's sounding reaches its shore
    const ready = () => {
      const x0 = rect.minX - reach, z0 = rect.minZ - reach, sx = rect.maxX - rect.minX + 2 * reach, sz = rect.maxZ - rect.minZ + 2 * reach;
      const nx = Math.ceil(sx / 400), nz = Math.ceil(sz / 400);   // under 400 m apart, both edges read: no pixel (819.2 m) between two
      for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) if (!csaPixelAt(x0 + (sx * i) / nx, z0 + (sz * k) / nz)) return false;
      return true;
    };
    return { key: `port:${t.id}`, name: t.name, rect, ready, reach };   // her name, the words a ship bound there is read by
  };

  const navalDeckBody = (f, boat) => { if (!f || !boat) return; f.deckBoat = boat; f.deckLocal = null; cx._deckBodies.add(f); };
  /** AUDIT NAV2 F11: whether a hull still stands in the pool - a deck to lie on (a sea ship sunk or dropped, a boat destroyed, is out of it). */
  const navalHullStands = (boat) => !!boat?.GameObject?.activeSelf && !!(cx.csa.seaBoats?.includes(boat) || cx.csa.boats?.includes(boat) || cx.csa.peerBoats?.includes(boat));
  /**
   * Every deck body kept on its deck: a step that carried one off her walkable cells (up a bulwark's ramp, over the
   * rail, off her end) is undone onto the deck's edge nearest it (sliding along it as it presses), and one standing
   * off her deck's height there by more than a stair's tread (climbed, or fallen through) is set back on it. The
   * collider lets a capsule up any face under 70 degrees and a bulwark is one; the deck is the only floor a body on
   * it has. Its points are the leash's own, made once. Each stands on the piece it stands on: the floor under it
   * nearest its own height (her deck, a stair's tread over it, her forecastle, her poop over her cabin), and one off
   * every floor back onto the piece it last stood on; a body on her forecastle was dragged 2.5 m down onto her main
   * deck, one on her poop 3.2 m down and 4.3 m across, which put a player there out of every boarder's reach.
   * Measured off the floor it last stood on (her open piece holds two levels in a cell, and the body's height of the
   * moment set the Carrack's walks 2-3 m between them), and a body on a shut cover or in a doorway of hers let be (no
   * boarder crossed her cargo doors or went through a door).
   */
  const _leashLocal = [0, 0, 0];
  function navalLeash() {
    for (const f of cx._deckBodies) {
      const boat = f.deckBoat;
      if (f.dead) { if (!f.corpse) { f.deckBoat = f.deckLocal = null; cx._deckBodies.delete(f); } continue; }   // AUDIT NAV2 F11: a body fallen on her deck is the carry's while it lies there; with none, it lets her hull go
      if (!boat?.GameObject?.activeSelf || !cx.exteriorFoes.foes.includes(f)) { cx._deckBodies.delete(f); continue; }
      const feet = f.ai?.feet;
      const deck = boat.MeshObject && cx.csa.deckOf?.(boat.hull, boat.variant ?? 0);
      if (!feet || !deck?.count) continue;
      const local = navalWorldToDeck(boat, feet, _leashLocal);
      const floor = deck.heightAt(local[0], local[2], local[1]);
      if (!(Math.abs(local[1] - floor) <= DECK_STEP) && !(Math.abs(local[1] - deck.ajarAt(local[0], local[2], local[1])) <= DECK_STEP)) {   // off her deck (NaN off its cells: never within) - AUDIT GN2-DK1/DK3: and off what her parts that open stand over or in (a shut cover, a doorway: navalDeck.js ajarAt)
        const was = f.deckLocal, piece = was ? deck.pieceAt(was[0], was[2], was[1], DECK_STEP) : 0;   // the piece it last stood on - AUDIT -1, any, where it stood on none of hers (a cover, a doorway)
        deck.keep(local[0], local[2], was ? was[1] : local[1], piece, local);   // that piece's floor nearest the one it LAST stood on, else its cells at that level, else its edge (navalDeck.js keep) - NEVER ONTO ANOTHER PIECE'S FLOOR, NOR A LEVEL OF ITS OWN A FLIGHT OFF
        navalDeckToWorld(boat, local, feet);
      }
      const kept = f.deckLocal ??= [0, 0, 0];   // where the carry takes it from next frame
      kept[0] = local[0]; kept[1] = local[1]; kept[2] = local[2];
    }
  }
  /** DECK-WALK: THE CARRY - every deck body where the leash last left it on her deck, taken through her pose now (her
   *  way, her turn, her roll), before the foes move: a ship under way no longer sails out from under her boarders (the
   *  player's own body rides a deck the motor's way - player/motor.js; a foe had nothing to). AUDIT NAV2 F11: THE DEAD
   *  LIE ON HER DECK AND GO DOWN WITH HER - a body fallen on her deck is carried as one standing (his corpse where he
   *  fell, his body to loot there), and her hull out of the pool (sunk, dropped, destroyed) takes his corpse with it,
   *  the record letting her hull go: corpses hung in the air where they fell, a prize cast adrift or sunk from under
   *  them, and kept her prefab tree alive. */
  function navalCarry() {
    for (const f of cx._deckBodies) {
      const boat = f.deckBoat, kept = f.deckLocal, feet = f.ai?.feet;
      if (f.dead) {
        if (f.corpse && navalHullStands(boat)) { if (kept && f.corpseMarker) cx.exteriorFoes.moveCorpse(f, navalDeckToWorld(boat, kept, _leashLocal)); continue; }
        if (f.corpse) cx.exteriorFoes.removeCorpse(f);
        f.deckBoat = f.deckLocal = null;
        cx._deckBodies.delete(f);
        continue;
      }
      if (!kept || !feet || !boat?.MeshObject || !boat.GameObject?.activeSelf) continue;
      navalDeckToWorld(boat, kept, feet);
    }
  }

  /** A boarding's foe, stood where the host says, on the side it names - the handle fills when its stand lands. */
  const navalSpawnFoe = (mobile, feet, yaw, side, { name = null, team = null, boat = null, gender = null } = {}) => {
    const handle = { foe: null, gone: false, yielded: false };
    // a muster stands as one crew (`team` - a pirate's Spellsword and her barbarians fought each other with
    // infighting on), and every body on the deck it stands on. AUDIT NAV2 F12 (Nerd-Garden-Co: "Share it now"): a boarding's bodies
    // ride the foes frame - `loose` (no encounter cap's), never PLACED (a placed foe rides to no peer, fights none and
    // is none's to strike), so the room sees her men and my crew (named in `cw`: its allies, green bars) and may join
    // the fight. F13: `transient` - no save carries one (a won prize's yielded men were saved at deck height and stood
    // over open water on a load)
    cx.exteriorFoes.spawnFoe(mobile, feet, { yaw, feetGiven: true, loose: true, transient: true, allied: side === 'ally', team: side === 'ally' ? null : team, ...(gender ? { gender } : {}) })   // LIVING CREW: a crewman stood as himself
      .then((f) => {
        if (!f) return;
        if (handle.gone) { cx.exteriorFoes.removeFoe(f); return; }
        handle.foe = f;
        navalDeckBody(f, boat);
        if (name && f.entity) f.entity.name = name;   // AUDIT NAV1 (B9): her captain by name - the target bar reads it (hudFoeTarget.js)
        if (handle.yielded) navalStandDown(handle);
      })
      .catch((e) => console.warn('[naval] a boarder would not stand', e?.message ?? e));
    return handle;
  };
  /** The plunder window over the world, the hold's loot window between two of its presses (navalPlunderDoor.js). */
  function navalOpenPlunder(model) {
    let why = 'close', hold = null;
    const win = createNavalPlunderOverlay({
      model, nameOf: (item) => itemLongName(item),
      prepareHold: () => {
        // DISC10-E L3: a beast's refusal is the pack door's own (its DFU box, said there) - never a host's copy; refused, it is null
        if (!inventoryDoorReady()) return 'Inventory is still loading. Please try again.';
        hold = cx.makeInventoryWindow({ loot: { items: () => model.items, containerImage: () => CONTAINER_IMAGES.Chest, playerOwned: false } });
        return hold ? null : 'The hold could not be opened.';
      },
      onClose: (reason) => { why = reason; if (reason !== 'hold' && model.raid && !model.fated()) model.fate('sail'); if (reason === 'leave') model.leave?.(); },   // a voyage's raid never waits on a window shut; AUDIT NAV1 (B11): Leave her - back to my own helm
    });
    if (!win) return false;
    cx.townTalk.showOverlay(win, () => { if (why === 'hold') navalOpenHold(model, hold); });
    return true;
  }
  /** the chart of the Eltheric Ocean over the world (navalPlunderDoor.js's chart door) - the ship's pixel and
   *  heading, the isles charted, the legends heard of (etherHost.js chart). Answers whether it opened. */
  function openEtherChart() {
    // AUDIT CAPTAIN'S SEA X16: the ship's heading at her helm (the camera's yaw is where the captain looks - astern, as often)
    const heading = () => { const boat = cx.csaRuntime?.isSailing?.() ? cx.csaRuntime.state.CurrentBoat : null; if (!boat) return cx.cam.yaw; const f = cx.boatForward(boat); return Math.atan2(f[0], f[2]); };
    const word = () => { const p = cx.playerTravelPixel(); return cx.etherHost.chart(p.x, p.y, heading()); };
    // (the owner: "Also allow the player to zoom out into the overworld like in the Iliac Bay for easy
    // travel"): THE CHART'S OVERWORLD DOOR - the held map's own (shown where the view can rise, a driver's never),
    // taken once the chart is down and its slot empty (the slot is emptied before the occupant is told)
    let why = 'close';
    const win = createEtherChartOverlay({ word, overworld: () => !!cx.travelView && cx.travelViewAllowed().ok, onClose: (reason) => { why = reason; } });
    if (!win) return false;
    cx.townTalk.showOverlay(win, () => { if (why === 'overworld') cx.travelView?.enter(); });
    return true;
  }
  /** AUDIT NAV1 (the helm): the shipwright's window over the world (navalPlunderDoor.js's yard door). */
  function navalOpenYard(model) {
    // AUDIT CAPTAIN'S SEA B3: the harbourmaster's tab and the exchange's for a ship lying to the quay at her helm alone -
    // the Fleet page's yard (a ship laid up anywhere) is the shipwright's
    if (model.atQuay) model.office = () => {   // the harbourmaster's tab - past the Veil a freeport's (etherHost.js office)
      const port = navalPortHere();
      if (port?.ether) { const o = cx.etherHost.office(port); return o ? { ...o, buyChart: () => { const r = cx.etherHost.buyChart(port); captainSay(); return r; } } : null; }
      return cx.harbourOffice.model({ uid: model.uid ?? null });
    };
    if (model.atQuay) model.exchange = () => cx.harbourOffice.exchange({ uid: model.uid ?? null, cargo: model.cargo?.() ?? null, room: () => model.room?.() ?? null });   // the exchange's tab - AUDIT CAPTAIN'S SEA B11: and her room
    const win = createNavalYardOverlay({ model });
    if (!win) return false;
    cx.townTalk.showOverlay(win);
    return true;
  }
  // Reuse the inventory prepared before closing plunder; it owns the loot window's setup.
  function navalOpenHold(model, inv) {
    if (!inv) { cx.townTalk.say('The hold could not be opened. Please try again.', 4); navalOpenPlunder(model); return; }
    cx.townTalk.showOverlay(inv, () => { if (!model.fated()) navalOpenPlunder(model); });
  }

  const captainSay = () => {
    const groups = new Map();
    for (const c of cx.captainLedger.takeRankChanges()) {
      const up = c.to.rank > c.from.rank, title = up ? c.to.title : c.from.title, key = `${up}:${title}`;
      if (!groups.has(key)) groups.set(key, { up, title, crowns: [] });
      groups.get(key).crowns.push(c.crown);
    }
    for (const g of groups.values()) {
      const who = g.crowns.length === 1 ? `The crown of ${g.crowns[0]}` : `The crowns of ${g.crowns.slice(0, -1).join(', ')} and ${g.crowns.at(-1)}`;
      cx._rankLines.push(g.up ? `${who} ${g.crowns.length === 1 ? 'names' : 'name'} you ${g.title}!` : `${who} no longer ${g.crowns.length === 1 ? 'counts' : 'count'} you ${g.title}.`);
    }
  };
  /** The rank lines kept back, one when the label is at rest. */
  const captainSayFlush = () => { if (cx._rankLines.length && _wildMidText.timer === -1) setMidScreenText(cx._rankLines.shift(), 4); };

  /** the Eltheric Ocean's waters at the player's pixel (etherHost.js `waters`), or null in the Bay's world. */
  const etherWatersHere = () => { if (!cx.etherSea) return null; const p = cx.playerTravelPixel(); return cx.etherHost.waters(p.x, p.y); };

  /** SHIPYARDS: THE SHIPMASTER'S WINDOW (ui/shipyardWindow.js, through ui/naval/navalPlunderDoor.js) over the street, on `page`
   *  for the shipyard pressed (scenes/portHost.js); a summons that wants the water clicked runs once the window is down
   *  (the Holdings page's hand-off - ui/enhanced/enhancedMenu.js `door`), and where it would not start, the window comes back on
   *  the Fleet page. Answers whether it opened. */
  function openShipyard(site, page) {
    if (!site) return false;
    if (!cx.shipyardHost) { setMidScreenText(PORT_TEXT.noSail); return true; }   // Come Sail Away off for this game: no ship to deal in
    let door = null;
    const win = createShipyardOverlay({
      page,
      model: (view) => cx.shipyardHost.model(site, view),
      act: (verb, a, b) => cx.shipyardHost.act(site, verb, a, b),
      onDoor: (fn) => { door = typeof fn === 'function' ? fn : null; },
      picture: (hull, where) => cx.shipPortraits.picture(hull, where),   // MENU-ORDER: her own picture on her card
    });
    if (!win) return false;
    cx.townTalk.showOverlay(win, () => { const fn = door; door = null; if (fn && fn() === false) openShipyard(site, 'fleet'); });
    return true;
  }

  /** the Captain page's model - each crown's standing, rank and favours (none while it hunts me), the letter of
   *  marque held and its days, the contracts under way, and the log in words. */
  function captainModel() {
    const at = Math.floor(cx.playerTicker.ownMinutes);   // the captain's own clock, the letter's
    const mq = cx.captainLedger.marque(at);
    return {
      crowns: cx.captainLedger.crowns().map((c) => { const n = cx.naval?.notorietyOf?.(c.crown) ?? 0; return { ...c, notoriety: n, perks: perksOf(c.rank.rank, n) }; }),
      refusedAt: PERKS_REFUSED_AT,
      marque: mq ? { crown: mq.crown, days: Math.max(1, Math.ceil((mq.until - at) / 1440)) } : null,
      contracts: cx.harbourOffice.pageContracts(),   // the contracts held
      charts: cx.harbourOffice.pageCharts(),   // the caches marked
      log: logLines(cx.captainLedger.log),
    };
  }
  /** The sea emptied: a transition, a teleport, the arc switched off - its window with it. */
  const navalClear = () => { cx.naval?.clear(); cx.navalFlames.clear(); cx.navalCrew.clear(); closeNavalPlunder(); closeShipyard(); closeNavalYard(); closeEtherChart(); drawNavalHud(null); drawNavalTags([]); drawCrewBars([]); drawCrewLines([]); cx.lowerGlass(); };   // AUDIT CAPTAIN'S SEA S1: and the glass; X15: and the Ether; SHIPYARDS: and the shipmaster's window
  const navalTransition = () => { cx.harbourBook.clear(); navalClear(); cx.withdrawCrossing(); };   // HARBOUR-BOOK: the harbours forgotten with the sea, found again where the world is next; AUDIT CAPTAIN'S SEA X2: and the crossing's question taken back
  /** before a transition or a jump empties the sea, my crew stows what I left on it (navalHost
   *  stowPlunder) - ahead of Come Sail Away's own transition, while my boats still stand. Never on a load: the loaded
   *  save's hold is the one that stands. */
  const navalStow = () => { if (!cx._loading) cx.naval?.stowPlunder?.(); };

  return { navalOn, navalIsWater, navalCapitals, navalNearPort, navalPortPx, navalPortList, navalPortHere, navalSitePoint, navalHarbourNear, navalDeckBody, navalLeash, navalCarry, navalSpawnFoe, navalOpenPlunder, openEtherChart, navalOpenYard, captainSay, captainSayFlush, etherWatersHere, openShipyard, captainModel, navalTransition, navalStow };
}
