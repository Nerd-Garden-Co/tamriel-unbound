// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - where the player is - the travel pixel and its origin, the region, the place a loading screen names, the arena's undercroft door (the world.js split, WORLD-SPLIT section 3).
// makeItemsQuestPlace(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { isArenaCity, isUndercroftDoor, undercroftLocation } from '../../world/arena/arenaCity.js';
import { REGION_NAMES } from '../../formats/mapsFile.js';
import { ETHER_SEA_NAME, inEther } from '../../world/ethericSea.js';
import { playerTravelPosition } from '../../systems/travel/travel.js';
import { worldCoordToMapPixel } from '../../world/streamingWorld.js';
import { crownOf as navalCrownOf } from '../../systems/naval/navalShips.js';
import { WA_SEA_REGION } from '../../systems/warmAshesShips.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { DOOR_TYPE } from '../../world/meshReader.js';

export function makeItemsQuestPlace(cx) {
  const { etherSea, locationIndex, maps } = cx;

  /** what GetPaperDollBackground asks of the world - the REGION
   *  at the player's map pixel, DFU's `GetPoliticIndex(x, y) - 128`
   *  (:214), and the reader's own count for the guard.
   *  A DECLARATION, not a const: the boot-time preload at the top of
   *  this function calls it, and a `const` there is the same temporal
   *  dead zone that took the site down on. */
  function paperDollWhere() {
    const px = playerTravelPixel();
    return { region: maps.getPoliticIndex(px.x, px.y) - 128, regionCount: maps.regionCount };
  }

  /** A DECLARATION, not a const: paperDollWhere() reaches it from the
   *  boot-time preload above, and a `const` here is the temporal dead
   *  zone that took the site down on.
   *
   *  A10: PlayerGPS's pixel FREEZES underground. StreamingWorld.cs
   *  :297-301 opens Update with "Do not update world position if player
   *  is inside dungeon / This can cause player to become desynced from
   *  world as dungeon can actually extend beyond the current map pixel
   *  area / if (...IsPlayerInsideDungeon) return;" - so WorldX/WorldZ,
   *  and with them CurrentMapPixel, hold the entrance's values for as
   *  long as the player is down there. A dungeon's local frame is its
   *  own (RDB block origins are SIGNED, dungeonLayout.js:"const originX = block.x"), so
   *  converting the player's dungeon feet through the streamer's
   *  exterior origin slides the pixel a step west on any negative local
   *  x and a step south on any negative local z - one block off the
   *  start of Privateer's Hold is enough. That is what made Recall's
   *  IsSameInterior dungeon arm (teleportAnchor.js:"if (here.insideDungeon && ctx === WORLD_CONTEXT.Dungeon)") unable to
   *  answer true against an anchor set in the room the player is
   *  standing in: setRecallAnchor already took the streamer's pixel
   *  (:2777) and this read did not. The streamer is frozen while a mode
   *  is mounted (state.update sits below the modal early return), so
   *  state.current IS the entrance pixel DFU holds. */
  /** where a town's news is asked - my map pixel and its region (a revenant's lair near is the news). */
  function rumorHere() { const p = playerTravelPixel(); return { px: p.x, py: p.y, region: _questRegionIndex() }; }
  function playerTravelPixel() {
    if ((cx.modes?.mode ?? 'exterior') === 'dungeon') return { x: cx.state.current.x, y: cx.state.current.y };
    const wc = cx.state.worldCoords(cx.walkMode ? cx.player.pos : cx.cam.pos);
    return worldCoordToMapPixel(wc.x, wc.z);
  }
  /** TravelTimeCalculator.GetPlayerTravelPosition (:47-56) - PlayerGPS's
   *  live pixel unless the player is standing on their own ship, in
   *  which case every travel reckoning starts from where they BOARDED.
   *  Distinct from playerTravelPixel above, which is PlayerGPS itself
   *  and stays the live read its two dozen callers want.
   *
   *  A DECLARATION, not a const, for the same reason its neighbour
   *  gives: the dep bag below captures it by name. */
  function playerTravelOrigin() {
    return playerTravelPosition(playerEntity, playerEntity.boardShipPosition ?? null, playerTravelPixel());
  }
  /** the MapId the ship laws read as where the player is - PlayerGPS.CurrentLocation's (the
   *  location of the pixel stood in, `_musicLoc`), unless the player stands on their own ship: then the location it
   *  was boarded at, the pixel playerTravelOrigin reckons every trip from. Null in open wilderness (the C#'s
   *  !Loaded). A DECLARATION for the same reason as its neighbour: the dep bag captures it by name. */
  function travelOriginMapId() {
    const here = playerTravelPixel(), from = playerTravelOrigin();
    if (from.x === here.x && from.y === here.y) return cx._musicLoc?.mapTableData?.mapId ?? null;
    return locationIndex.get(`${from.x},${from.y}`)?.mapTableData?.mapId ?? null;
  }

  /** a door's location and its exit group. The arena's 43600 stair is the undercroft's door - its own record
   *  (world/arena/arenaCity.js undercroftLocation, one per city record) and its own group, so the way home out of the castle
   *  never lands at the stair and the undercroft's never at the castle's doors. */
  const _undercrofts = new WeakMap();
  function arenaDoorTarget(e) {
    const city = locationIndex.get(e.pixelKey);
    if (!isUndercroftDoor(e, DOOR_TYPE.DUNGEON_ENTRANCE) || !isArenaCity(city)) return { dfLocation: city, group: e.pixelKey };
    let u = _undercrofts.get(city);
    if (!u) { u = undercroftLocation(city); _undercrofts.set(city, u); }
    return { dfLocation: u, group: `${e.pixelKey}:undercroft` };
  }
  // AUDIT 24 (the seven-slice sweep): PlayerGPS.CurrentRegionIndex is
  // derived from the POLITIC map at the player's pixel, which answers
  // everywhere - it is NOT the current location's regionIndex, which
  // is -1 across the whole wilderness. That -1 fell through
  // getNameBankOfRegion to Breton, so every quest humanoid named
  // outdoors was a Breton whatever province he stood in.
  // FIELD (a player's console: "[town] FACTION.TXT unavailable: Cannot access 'Ut' before initialization"):
  // A DECLARATION, not a const. townTalk's load (built far above) resumes after its FACTION.TXT fetch and reads
  // the region through this - and bootWorld is suspended at `await loadQuestPack()` just above, before a const
  // here would exist, so the read threw and the region's people never loaded. Everything the body reads
  // (playerTravelPixel, maps, state, cam, player, walkMode, modes) is declared before townTalk is built.
  function _questRegionIndex() {
    if (cx._questRegionPin != null) return cx._questRegionPin;   // AUDIT NAV1 (B2): only for the length of a raid's parse
    const px = playerTravelPixel();
    return maps.getRegionIndexAt(px.x, px.y);
  }
  // LOAD1: WHERE A LOADING SCREEN AND A KEPT SCREENSHOT SAY THE PLAYER IS - the location at a map pixel, else its region
  // (the wilderness, the sea); underground, the dungeon's own record, as the quest system's own read has it.
  function placeAtPixel(px, py) {
    const key = `${px},${py}`;
    if (cx._ohGpsName?.key === key && cx._ohGpsName.name) return cx._ohGpsName.name;   // AUDIT LOAD1 4: the abyss wears its own name over the pixel it borrows (_questLoc's law)
    return locationIndex.get(key)?.name || (etherSea && inEther(px, py) ? ETHER_SEA_NAME : REGION_NAMES[maps.getRegionIndexAt(px, py)]) || '';   // the sea's own name past the Veil
  }
  function placeHere() {
    const px = playerTravelPixel();
    return cx._questLoc()?.name || placeAtPixel(px.x, px.y);
  }

  /** AUDIT NAV1 (B2) - WARM ASHES' RAID, PARSED WHERE ITS PLACES STAND. The mod parses its raid on arrival from a
   *  voyage, in the destination's land region, and the raid's Person `_KnightlyGuard_` (message 1013's "on your way to
   *  ...") takes a home among that region's houses. Started at sea - the sea fight's boarders (navalHost.js beginFight),
   *  an Overworld raider alongside (raidAtSea's coroutine) - the player's region is the sea's (WA_SEA_REGION: no town,
   *  no People) and the parse threw: no raid on the open sea, ever, and a crewed ship's crew never fought. There the
   *  quest is parsed in the crown of these waters' region (navalShips.js crownOf), the region the rest of the sea's law
   *  already answers to; the pin lasts the parse alone (a parse is synchronous). */
  function waRaidQuest(name, factionId = 0) {
    const lists = cx.questBridge?.questLists;
    if (!lists) return null;
    if (_questRegionIndex() !== WA_SEA_REGION) return lists.getQuest(name, factionId);
    const p = playerTravelPixel();
    cx._questRegionPin = navalCrownOf(p.x, p.y, cx.navalCapitals(), WA_SEA_REGION).region;
    try { return lists.getQuest(name, factionId); } finally { cx._questRegionPin = null; }
  }

  return { paperDollWhere, rumorHere, playerTravelPixel, playerTravelOrigin, travelOriginMapId, arenaDoorTarget, _questRegionIndex, placeAtPixel, placeHere, waRaidQuest };
}
