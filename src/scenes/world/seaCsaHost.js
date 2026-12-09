// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - Come Sail Away's host answers - the ports, the cargo, the companions' and the sworn's packs, the professions' picker, the mod's transitions and jumps (the world.js split, WORLD-SPLIT section 3).
// makeSeaCsaHost(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { revenantRecord } from '../../systems/revenant/revenant.js';
import { getPixelFromPixelID } from '../../formats/mapsFile.js';
import { MOD_SETTINGS } from '../../systems/modSettings.js';
import { hasPortFor, PORT_LOCATION_IDS } from '../../systems/travel/travelPorts.js';
import { locationSummaryAt as travelLocationSummaryAt } from '../../systems/map/mapDirectory.js';
import { inEther, isleAt } from '../../world/ethericSea.js';
import { plaqueActionSelection } from '../../systems/quickLoot.js';
import { inventoryDoorReady } from '../../ui/inventoryDoor.js';
import { CONTAINER_IMAGES } from '../../ui/targetIconPanel.js';
import { packCapacityKg } from '../../systems/naval/crewCompanions.js';
import { isRevenantCompanionKey, revenantIdOfKey } from '../../systems/revenant/revenantCompanions.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { assignVariantsToShopItems, cargoLootTarget, mintShelfBoatUids } from '../../systems/comeSailAway/comeSailAwayItems.js';
import { listPickerArtLoaded, ListPickerWindow } from '../../ui/listPicker.js';
import { csaCall } from './sailing.js';

export function makeSeaCsaHost(cx) {
  const { csaOn, csaSyncColliders } = cx;

  let _csaUidCount = 0;
  /** DaggerfallUnity.NextUID for the mod's two items (DECLARED: the port's items carry no UID; these two need one) -
   *  the clock's milliseconds and a count, unique across sessions and within one, a safe integer either way. */
  const csaNewItemUid = () => Date.now() * 1000 + (_csaUidCount++ % 1000);
  /** ContentReader.HasLocation(x, y) and GetLocation, and the location's Exterior.ExteriorData.PortTownAndUnknown.
   *  FIELD BUGS 29h (DEED-PORT; Nerd-Garden-Co: "Dont worry abour DFU"): or a harbour the map DRAWS - Travel Options' 378, the
   *  port list of the travel map's anchors and its passage (28e measured every one of the byte's 343 among them) - so the
   *  deed, the variant box and the shipwright answer to the port the player was shown. */
  // SHIPYARDS: `seaPixel` - the port's one water law - is declared above the stream now, beside the towns' places
  // (townPlacesFor reads it in the boot's own first build).
  /** the Eltheric isle whose town stands on a map pixel - a port isle's
   *  centre - or null (the Bay's world, the open sea, any other isle). */
  const etherPortAt = (x, y) => {
    if (!cx.etherSea || !inEther(x, y)) return null;
    const i = isleAt(x, y);
    return i && i.kind === 'port' && i.px === x && i.py === y ? i : null;
  };
  /** the port isle within a pixel of a map pixel (the nearest), or null. */
  const etherPortNear = (x, y) => {
    let best = null, bd = Infinity;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = etherPortAt(x + dx, y + dy); const d = Math.abs(dx) + Math.abs(dy); if (i && d < bd) { bd = d; best = i; } }
    return best;
  };
  const csaIsPortTown = (x, y) => {
    if (cx.etherSea && inEther(x, y)) return !!etherPortAt(x, y);   // ETHER-PORTS: an isle's port, past the Veil
    const summary = travelLocationSummaryAt(cx.mapDict, x, y);
    if (!summary) return false;
    if (hasPortFor(summary.id)) return true;   // SEAT2b part two: or a members' Harbour at a seat ("ships dock at the seat")
    const loc = cx.maps.getLocation(summary.regionIndex, summary.locationIndex ?? summary.mapIndex);
    return !!loc && (loc.exterior?.exteriorData?.portTownAndUnknown ?? 0) !== 0;
  };
  /** DEED-PORT: the nearest of those harbours to the player's pixel, by name, and the way to it (map y runs south) - or
   *  null where none is named. */
  const COMPASS_WAYS = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];
  const csaNearestPort = () => {
    const here = cx.playerTravelPixel();
    // AUDIT CAPTAIN'S SEA P5: past the Veil the nearest of its port isles - the Bay's were named 1,500 leagues off, and a
    // ship sent away "sailed for Gavaudon" across the Veil
    if (cx.etherSea && inEther(here.x, here.y)) {
      const isle = cx.etherRisePort(here.x, here.y);
      const turn = Math.atan2(here.y - isle.py, isle.px - here.x) / (Math.PI / 4);
      return { name: isle.name, way: COMPASS_WAYS[((Math.round(turn) % 8) + 8) % 8], ether: true };
    }
    let best = null, bestD = Infinity;
    for (const id of PORT_LOCATION_IDS) {
      const summary = cx.mapDict?.get(id & 0x000fffff);
      if (!summary) continue;
      const at = getPixelFromPixelID(summary.id);
      const d = Math.hypot(at.x - here.x, at.y - here.y);
      if (d < bestD) { bestD = d; best = { summary, at }; }
    }
    const name = best ? cx.maps.getRegion(best.summary.regionIndex)?.mapNames?.[best.summary.mapIndex] : null;
    if (!name) return null;
    const turn = Math.atan2(here.y - best.at.y, best.at.x - here.x) / (Math.PI / 4);
    return { name, way: COMPASS_WAYS[((Math.round(turn) % 8) + 8) % 8] };
  };
  /** OpenCargo: InventoryWindow.LootTarget = the cargo (a DaggerfallLoot, as the pack reads one: `cargoLootTarget`),
   *  and the pack opened over whatever the mode draws. */
  const csaOpenCargo = (cargo) => {
    if (!inventoryDoorReady()) return;
    const w = cx.makeInventoryWindow({ loot: cargoLootTarget(cargo) });
    if (w && !cx.modes?.mountWindow?.(w)) (w.dispose?.bind(w) ?? w._closeSilently?.bind(w))?.();   // a slot already held: the pack built for it is put away again
  };
  /** COMPANION-KIT (Nerd-Garden-Co: companions "act as storage"): my companion activated - his pack (the party's live
   *  list, naval.companionPack) opened as a storage beside mine, over whatever the mode draws (a building's, a dungeon's
   *  or the street's slot). Answers whether it opened. */
  const openCompanionPack = (rec) => {
    const key = rec?.companion;
    if (isRevenantCompanionKey(key)) return openSwornPack(rec);   // a sworn one's pack - its record's own list
    if (!cx.naval?.companionPack?.(key) || !inventoryDoorReady()) return false;
    // AUDIT WK-P3: his pack read by his key at every look - a load stands a restored party (one under the window did, before DUPE-LOAD), and a
    // list taken once kept the unloaded pack's items to be taken again (each F9/F11 a duplicate)
    let orphan = null;
    // and it carries what a person of his strength can - AUDIT ECON C5: his LIVE body's, looked up by
    // his key at every store as his items are (a load stands another, or none); gone from the
    // party, his pack takes nothing (itemTransfer.js packGoneText) - what it took would go into the stand-in list
    const named = cx.naval?.companionPack?.(key)?.name ?? null;
    const capacity = () => {
      const pack = cx.naval?.companionPack?.(key);
      if (!pack) return { kg: 0, name: named, gone: true };
      const body = cx.crewAshore.bodies().find((f) => f.companion === key) ?? rec;
      return { kg: packCapacityKg(body?.entity ?? null), name: pack.name ?? named };
    };
    const w = cx.makeInventoryWindow({ loot: { items: () => cx.naval?.companionPack?.(key)?.items ?? (orphan ??= []), containerImage: () => CONTAINER_IMAGES.Backpack, playerOwned: true, storage: true, capacity } });
    if (!w) return false;
    if (!cx.modes?.mountWindow?.(w)) { (w.dispose?.bind(w) ?? w._closeSilently?.bind(w))?.(); return false; }
    return true;
  };
  /** a sworn one activated - its pack (its record's own list, read by its id at every look, as a
   *  hand's is by his key) opened as a storage beside mine, carrying what its body's strength can. */
  const openSwornPack = (rec) => {
    const id = revenantIdOfKey(rec?.companion);
    const packOf = () => cx._revenantParty?.packOf(id) ?? null;
    if (!packOf() || !inventoryDoorReady()) return false;
    let orphan = null;
    const named = revenantRecord(playerEntity, id)?.name ?? null;
    const capacity = () => {
      if (!packOf()) return { kg: 0, name: named, gone: true };
      const body = cx.revenantAshore.bodies().find((f) => f.companion === rec.companion) ?? rec;
      return { kg: packCapacityKg(body?.entity ?? null), name: named };
    };
    const pack = { items: () => packOf() ?? (orphan ??= []), containerImage: () => CONTAINER_IMAGES.Backpack, playerOwned: true, storage: true, capacity };   // COMPANION-WEIGHT's capacity, his pack's own
    const w = cx.makeInventoryWindow({ loot: pack });
    if (!w) return false;
    const mounted = !!cx.modes?.mountWindow?.(w);
    if (!mounted) (w.dispose?.bind(w) ?? w._closeSilently?.bind(w))?.();   // a slot already held: the window built for it put away again
    return mounted;
  };
  /** (Nerd-Garden-Co: "the choice popup should reuse the loot menu"): a beaten revenant activated - its
   *  choice in the loot window (the pool's model: its name, its plea, the trophy it would drop, where a sworn one would
   *  stand), over whatever the mode draws, as a companion's pack opens. Answers whether it opened. */
  const openRevenantFate = (rec) => {
    const pool = [cx.exteriorFoes, cx.modes?.interiorPool?.(), cx._dungeonPool()].find((p) => p?.fateFor && p.foes?.includes(rec)) ?? null;
    const model = pool?.fateFor(rec) ?? null;
    if (!model || !inventoryDoorReady()) return false;
    // AUDIT : a choice made on one gone (nothing can take it now - its wait holds under the window - but a
    // choice is never silent): said
    const choose = model.choose;
    model.choose = (id) => { if (!model.live() || !choose(id)) cx.townTalk.say(`${model.given ?? 'It'} is gone.`); };
    // AUDIT PI1 H4: no shift-drop from a fate's pack - it opens indoors and underground too, where the street's pool is not the floor
    const w = cx.makeInventoryWindow({ fate: model, loot: { items: () => [], playerOwned: false }, physicalDropOn: () => false });   // a body's door: the loot window, its fate side alone
    if (!w) return false;
    const mounted = !!cx.modes?.mountWindow?.(w);
    if (!mounted) (w.dispose?.bind(w) ?? w._closeSilently?.bind(w))?.();   // a slot already held: the window built for it put away again
    else if (rec.yielded) rec.yielded.judging = () => !w.done;   // AUDIT : its wait holds while its choice stands open
    return mounted;
  };
  /** a profession node's acts as a list (ListPickerWindow: a tap, the pad or the mouse), where no plaque lists
   *  them - the boat menu's way; the window is closed before the act starts, so the act begins on an open world. True
   *  when it opened. */
  let _profPicker = null;
  const profChoose = (rows, pick) => {
    if (!listPickerArtLoaded() || _profPicker) return false;
    const close = () => { if (_profPicker) { cx.modes?.closeWindow?.(_profPicker); _profPicker = null; } };
    const win = new ListPickerWindow({ backdrop: 'none', items: rows, onPick: (i) => { close(); pick(i); }, onCancel: close });
    if (!cx.modes?.mountWindow?.(win)) return false;
    _profPicker = win;
    return true;
  };
  /** the race's winner, or the profession node over it (gatherHost.hoverHit - a node with nothing to press
   *  yields to a winner in reach, as its press does). */
  const profHoverOver = (ray) => cx.gatherHost?.hoverHit?.(ray) ?? ray;
  /** the activation's click on the plaque's lit row of a node - pressed, as a loot row is taken. True when
   *  the node took it. */
  const profClickPress = () => {
    const lit = plaqueActionSelection();
    return typeof lit?.key === 'string' && lit.key.startsWith('prof:') && lit.id != null && (cx.gatherHost?.press({ click: true }) ?? false);
  };
  /** A DaggerfallListPickerWindow over the top window, one row each; the pick handed back by index. Its backdrop is
   *  DaggerfallPopupWindow.Draw's: the window it was pushed over drawn, then ScreenDimColor, which is Color.clear. */
  const csaOpenListPicker = (rows, onPick) => {
    if (!listPickerArtLoaded()) return;
    const win = new ListPickerWindow({ items: rows, backdrop: 'none', onPick: (i) => onPick(i), onCancel: () => { cx.modes?.closeWindow?.(win); cx._csaPicker = null; } });
    if (cx.modes?.mountWindow?.(win)) cx._csaPicker = win;
  };
  /** PlayerActivate.OnLootSpawned's CSA subscriber on a stocked shelf (AssignVariantsToShopItems), while the mod is on;
   *  the shelf's two take their UID first, as DFU's took theirs at construction. */
  const csaShelfStocked = (items) => { if (csaOn() && Array.isArray(items)) assignVariantsToShopItems(mintShelfBoatUids(items, csaNewItemUid), (min, max) => min + Math.floor(Math.random() * (max - min))); return items; };

  /** CSA-D: SaveLoadManager's per-mod catch (:1536-1540) - the HUD's line, the mod's title in it. */
  const csaModLoadFailed = (vendor) => cx.townTalk.say(`Failed to load mod data for \`${MOD_SETTINGS[vendor]?.title ?? vendor}\`. Check log for errors.`, 3);
  /** CSA-C: OnTransition - the four doors' events, one handler (Start 1049-1052). */
  const csaOnTransition = () => { if (cx.csaRuntime) csaCall(() => cx.csaRuntime.OnTransition()); };
  /** CSA-G: the helm's time keys hold Time.timeScale (ComeSailAway.timeScaleIndex above its first step) - no Travel
   *  Options panel stands behind that scale, and the frame's "a scale with no panel is a journey over" spares it. */
  const csaHoldsTimeScale = () => (cx.csaRuntime?.state.timeScaleIndex ?? 0) > 0;
  /** the boat I am on - my own at its helm, or another's I stand aboard - else null. */
  const csaBoatUnderMe = () => (cx.csaRuntime?.isSailing() ? cx.csaRuntime.state.CurrentBoat : null) ?? cx.csaAboard.aboard?.boat ?? null;
  /** (systems/inputActions.js HELM_RUDDER_ACTIONS): the turn keys are the rudder's - at a helm, and never under
   *  the travel view, whose look keys turn the view. */
  const helmTurnKeys = () => !!cx.csaRuntime?.isSailing() && !cx.travelView?.active;
  /** StreamingWorld.OnTeleportToCoordinates (Start 1055) - the waves a tenth of a second later. */
  const csaOnTeleport = () => { if (cx.csaRuntime) csaCall(() => cx.csaRuntime.OnTeleportToCoordinates()); };
  /** (FIELD BUGS): a jump that is no load and no fast travel leaves the helm (comeSailAway.js
   *  OnPreJump) - the teleport core raises it, so a Recall, a guild's teleport, an unstuck and every jump to come does. */
  const csaPreJump = () => { if (cx.csaRuntime) csaCall(() => cx.csaRuntime.OnPreJump()); };
  /** FIELD-CSA1 (a player: "also lost that boat forever after respawning"): A TELEPORT'S NEW FRAME CARRIES THE BOATS.
   *  `state.init` re-anchors the scene with no recentre offset to ride, and every placed boat kept the old frame's numbers
   *  - the one just placed at sea stood by the temple its owner woke at, under the ground, and nowhere it was left ever
   *  again. The frame's own move (`initOffset`: the old origin as the new frame reads it) carries every boat, which is
   *  then shown or hidden for the new pixel (systems/comeSailAway/comeSailAway.js OnWorldReanchored), the peers' eased places and
   *  the boats' colliders with it, as a recentre carries them; the camps go through natives for the same reason. */
  function csaReanchor(offset) {
    if (cx.csaRuntime) csaCall(() => cx.csaRuntime.OnWorldReanchored(offset)); else cx.csa.offsetAll(offset);
    cx.csaPeers.rebase(offset);
    csaSyncColliders();
  }

  return { csaNewItemUid, etherPortNear, csaIsPortTown, csaNearestPort, csaOpenCargo, openCompanionPack, openRevenantFate, profChoose, profHoverOver, profClickPress, csaOpenListPicker, csaShelfStocked, csaModLoadFailed, csaOnTransition, csaHoldsTimeScale, csaBoatUnderMe, helmTurnKeys, csaOnTeleport, csaPreJump, csaReanchor };
}
