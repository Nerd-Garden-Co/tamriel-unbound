// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the town map, the streaming pump, the pause face's hooks and sources, the HUD's routeAction contract (the world.js split, WORLD-SPLIT section 3).
// makeItemsQuestHud(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { requestLook } from '../../player/pointerLock.js';
import { arenaTownLandmark } from '../../world/arena/arenaCity.js';
import { REGION_NAMES } from '../../formats/mapsFile.js';
import { questTracker } from '../../ui/quest/questTracker.js';
import { ownMinutes, sharedWallMs } from '../../systems/worldTick.js';
import { toggleStatusReadout } from '../../ui/statusBox.js';
import { liveStat } from '../../systems/statMods.js';
import { canFindPlace } from '../../ui/travel/travelMapDoor.js';
import { stampResidenceQuestNames } from '../../ui/exteriorAutomapWindow.js';
import { createTownMapWindow, townMapDoorReady } from '../../ui/town/townMapDoor.js';
import { WORLD_PER_PX } from '../../ui/ink/inkTown.js';
import { buildingSummaries } from '../../world/buildingSummaries.js';
import { townQuestBuildings, townTierOn } from '../../systems/quest/questGuidance.js';
import { hasCustomLocationPosition } from '../../world/locationLayout.js';
import { survivalOn } from '../../systems/survival/switch.js';
import { mwViewFirstPerson } from '../../player/mwView.js';
import { levelOwed } from '../../ui/levelUp/levelNotice.js';
import { openPixelDial } from '../../ui/pixelDial.js';
import { hudLargeNextMode, hudLargePrevMode } from '../../ui/hud/hudLarge.js';
import { getInteractionMode } from '../../player/interactionMode.js';
import { inventoryDoorReady } from '../../ui/inventoryDoor.js';
import { createUseMagicItemWindow, noItemToActivateText } from '../../ui/useMagicItemWindow.js';
import { raidingPartiesOn, raidTypeName as raidKindName, raidState } from '../../systems/raidingParties.js';
import { exitToTitleMenu } from '../shared.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { sheetHolderOf } from '../../combat/weapon/weaponRig.js';
import { goReportIo } from '../../net/goReports.js';
import { townBoardRows, townHomeRows } from '../../ui/town/townMapMarks.js';
import { isVendorWaypoint, vendorWaypointLabel, vendorWaypointVersion } from '../../systems/vendorWaypoint.js';
import { appStorage } from '../../systems/appStorage.js';
import { ServiceFlowWindow } from '../../ui/guildServiceWindows.js';
import { liveVampirism } from '../../systems/racialLive.js';
import { discoveredBuildings, restampQuestNames, setDiscoveredBuildingCustomName } from '../../systems/discovery.js';
import { openPauseFlow, pauseDoorReady, pauseOpts } from '../../ui/pauseDoor.js';
import { getLocalizedLocationName, getLocalizedRegionName, localizedText } from '../../systems/textManager.js';
import { csaCall } from './sailing.js';

export function makeItemsQuestHud(cx) {
  const { _questRegionIndex, arenaGate, battleNowMs, boardSplitOf, buildPixel, built, cam, canvas, cpuModels, csaRuntime, destroyPixel, gamePaused, getGpuMesh, locationIndex, makeCharSheetWindow, makeInventoryWindow, makeJournalWindow, makeSpellbookWindow, mapDict, maps, mountRig, noticeBook, noticeTownOf, onlineHomes, player, playerTravelPixel, questBuildingSource, queue, quickOffHand, quickSpell, quickSwap, quickUse, seatBook, showQuestPlace, state, toggleRest, toggleSpellbook, toggleTravelMap, townTalk, useMagicItem, walkMode, weaponRig, worldQuickLoad, worldQuickSave } = cx;

  // The exterior automap's own dispatch half (DaggerfallUI.cs:633-650): M outside opens the town map only when the
  // current map pixel carries a location; empty wilderness opens nothing. (Inside, routeKey's 'automap' arm opens the
  // dungeon map instead.)
  const toggleExteriorAutomap = () => {
    if (townTalk.overlayActive) return;
    const px = playerTravelPixel();
    const key = `${px.x},${px.y}`;
    const dfLoc = locationIndex.get(key);
    const b = built.get(key);
    if (!dfLoc || !b?.locBlocks || !b.locOrigin) return;
    const feet = walkMode ? player.pos : cam.pos;
    const t = state.pixelTranslation(px.x, px.y);
    // location-local player frame - the Where-is directory's own
    // conversion (setTopics' playerPos closure); the overlay holds
    // the motor, so the open-time capture stays truthful
    const local = [feet[0] - t[0] - b.locOrigin[0], feet[1] - t[1] - b.locOrigin[1], feet[2] - t[2] - b.locOrigin[2]];
    const locId = `${dfLoc.regionIndex}:${dfLoc.name}`;
    // c2/S10: the arrow/stamp is the REAL mesh 99900, rasterised
    // once from its CPU data (ui/meshStamp.js). Kicked off here and
    // read lazily - the window draws its two other layers meanwhile.
    getGpuMesh(99900).catch(() => {});
    // HALF B: the plates now come off the Position-bearing subrecord
    // walk over ALL buildings, not off the discovered doors.
    // L10N3e: the plates' names carry the shown pair beside the canonical one - GetLocalizedLocationName by the MapId
    // and GetLocalizedRegionName by the index (ExteriorAutomap.cs:717-718); the canonical pair still chooses the palace
    const shownLocation = getLocalizedLocationName(dfLoc.mapTableData?.mapId, dfLoc.name);
    const summaries = buildingSummaries(dfLoc.exterior?.buildings ?? [], b.locBlocks,
      { locationName: dfLoc.name, regionName: maps.getRegionName(dfLoc.regionIndex), locationIndex: dfLoc.locationIndex ?? 0,
        shownLocationName: shownLocation, shownRegionName: getLocalizedRegionName(dfLoc.regionIndex, (i) => maps.getRegionName(i)) });
    // D5: CreateBuildingNameplates' residence arm (:682-709).
    // DFU resolves the quest name for every discovered residence AS IT
    // BUILDS THE NAMEPLATES - once per open (:273), never per frame -
    // and this is that build. The quest source is the pair DFU reads:
    // QuestMachine.GetAllActiveQuests/GetQuest and TalkManager
    // .IsBuildingQuestResource, which the topic tree already carries.
    // PlayerGPS.CurrentMapID is the map ID of the location the player
    // is standing in, which is exactly the pixel this door resolved.
    // AUDIT DISC28 QS-K2: DISC28-K's re-stamp, at the map's own open - it ran only at a door, so the plan opened on
    // arrival still named a house for the job before the live one (an override-named residence draws its stored name)
    restampQuestNames(locId, { ...questBuildingSource, currentMapID: () => dfLoc.mapTableData?.mapId ?? 0 });   // the plan's own town
    stampResidenceQuestNames(summaries, discoveredBuildings(locId), {
      getAllActiveQuestIds: cx.activeQuestIds,
      getQuest: (questID) => cx.questBridge?.machine.getQuest(questID) ?? null,
      isBuildingQuestResource: (mapID, key) => cx.topicTree.isBuildingQuestResource(mapID, key),
    }, dfLoc.mapTableData?.mapId ?? 0);
    if (!townMapDoorReady()) return;   // the skin fork's gate
    mwViewFirstPerson();   // MW-MAP1: MAP-POV's law for this sheet too - the town plan is read in the head, and the arm must be first-person before the window's first tick asks
    townTalk.showOverlay(createTownMapWindow({
      holder: sheetHolderOf(() => weaponRig),   // MW-MAP1: the Morrowind hands lane on the M key, as on V
      locationName: shownLocation,   // L10N3e: the title, as shown - the key is locationId
      locationId: locId,
      gridW: dfLoc.exterior.exteriorData.width, gridH: dfLoc.exterior.exteriorData.height,
      blocks: b.locBlocks.map((bl) => ({ x: bl.x, y: bl.y, autoMap: bl.dfBlock?.rmbBlock?.fldHeader?.autoMapData, landmark: arenaTownLandmark(bl.dfBlock) })),   // the Arena's name (world/arena/arenaCity.js)
      yards: b.merchantYards ?? null,   // YARDS-FOUND: the town's Stable and Wagon Yard on the map - their ground and their names (ui/town/townMapDoor.js)
      ports: b.portSites ?? null,   // SHIPYARDS-FOUND: a port town's shipyard and lighthouse on it the same way
      playerPos: () => local,
      // the marker law is DFU's modulo of the MAP PIXEL frame, so the
      // window needs the location's origin inside that pixel back
      locOrigin: [b.locOrigin[0], b.locOrigin[1], b.locOrigin[2]],
      isCustomLocation: hasCustomLocationPosition(dfLoc),
      playerYaw: () => cam.yaw,
      arrowMesh: () => cpuModels.get(99900) ?? null,
      compassArt: cx.hudArt,
      buildings: () => summaries,
      directory: () => townTalk.directory,
      discovered: () => discoveredBuildings(locId),
      rename: (buildingKey, name) => renameMapBuilding(locId, buildingKey, name),
      // What the enhanced sheet needs beyond the classic bag. The context is derived off the flags every host already
      // keeps.
      // The bay tab is not handed over from here, and that is a decision rather than an omission.
      // `systems/map/mapTabs.js` says a town offers the streets and the bay, and the slot's narrowing
      // (ui/map/mapStrip.js) therefore leaves the world tab off this window's strip because this window holds no
      // world sheet. The reason is DFU's travel guards: `toggleTravelMap` refuses to open the bay with enemies
      // nearby, with a merchant's offer pending, in sunlight for a sun-damaged career, or under a racial fast-travel
      // block, four checks that happen at open time. Handing the bay over on the town key would walk straight past
      // all four, and moving them to commit time is a behaviour change to a ported, audited system. Recorded in
      // 10-UI/Enhanced-Maps-Arc.md; until it is decided, the travel key is the way to the bay and it keeps its
      // ladder.
      where: () => ({ inLocation: true }),
      townPlayer: () => ({ x: local[0] / WORLD_PER_PX, y: local[2] / WORLD_PER_PX, yaw: cam.yaw }),
      // the party in these streets, their feet taken into the location's frame by the SAME subtraction the
      // player's `local` is (the translation and the origin read at open, which the held motor keeps true)
      townParty: () => cx.partyOnMaps().map((m) => ({ ...m, feet: [m.feet[0] - t[0] - b.locOrigin[0], m.feet[1] - t[1] - b.locOrigin[1], m.feet[2] - t[2] - b.locOrigin[2]] })),
      // (ui/town/townMapMarks.js): the town's Notice Boards, while the board is open (the boards noticeCountPoints
      // counts over), with its unread count; and its player housing - the online homes and the bank's house
      townBoards: () => townBoardMarks(b),
      // GUIDE8's Town tier (AUDIT DELVE, systems/quest/questGuidance.js): the buildings a quest's journal names in this town
      townQuestBuildings: () => (townTierOn() ? townQuestBuildings(questTracker.views, dfLoc.mapTableData?.mapId, questTracker.tracked()?.id ?? null) : []),
      townHomes: () => townHomeRows({
        buildings: summaries, mapId: dfLoc.mapTableData?.mapId, regionIndex: dfLoc.regionIndex, houses: playerEntity.houses ?? null,
        homeAt: onlineHomes ? (mapId, buildingKey) => {
          const h = onlineHomes.homeAt(mapId, buildingKey);
          // the trader's waypoint names its house on the town map
          return h && isVendorWaypoint(mapId, buildingKey) ? { ...h, own: false, owner: vendorWaypointLabel(h.owner) } : h;
        } : null,
      }),
      townHomesVersion: () => (onlineHomes?.version() ?? 0) + vendorWaypointVersion() * 100_000,   // a waypoint moved repaints
    }));
    onlineHomes?.ensure(dfLoc.mapTableData?.mapId);   // TOWN-MARKS: a town heard from long ago is asked again, and its homes mark when it answers
  };
  /** a built pixel's Notice Boards for the town map - none while the board is closed (the town's boards are
   *  then Daggerfall's rumour boards) or off a location. */
  const townBoardMarks = (p) => {
    if (!noticeBook || noticeBook.open !== true || !p?.boards?.length || !p.location) return [];
    const bountyAt = boardSplitOf(p);
    const town = noticeTownOf(p.px, p.py, bountyAt.size > 0);
    return town ? townBoardRows(p, bountyAt, noticeBook.unseen(town.mapId)) : [];
  };
  /** SetCustomBuildingName (ExteriorAutomap.cs:867-899): the plate's
   *  double-click raises DFU's DaggerfallInputMessageBox over the open
   *  map (a PUSH, not a replace - the map is still there underneath),
   *  pre-filled with the name the player is LOOKING AT - `mb.TextBox
   *  .Text = renamingLabelRef.Text` (:888), the custom name whenever
   *  one is set - and the answer lands on the discovery record. The
   *  canonical is only TextBox.Name/DefaultText (:887, :889), the
   *  fallback for an emptied box, which the port reaches by storing ''.
   *  MaxCharacters 80, WidthOverride 306 (:893-894); the
   *  "Custom name: " label is Internal_Strings' `customName`. */
  const renameMapBuilding = (locId, buildingKey, displayed) => {
    townTalk.pushOverlay(new ServiceFlowWindow([{
      rows: [localizedText('customName', 'Custom name: ')],
      field: { numeric: false, maxCharacters: 80, initial: displayed ?? '' },
      onInput: (text) => { setDiscoveredBuildingCustomName(locId, buildingKey, text); return null; },
    }]));
  };

  async function pump() {
    if (cx.building || queue.length === 0) return;
    cx.building = true;
    const next = queue.shift();
    cx._streamSince ??= performance.now();   // PERF-EXT24: a run of streamed builds begins
    try {
      await buildPixel(next.px, next.py);
      // AUDIT 24 (the seven-slice sweep): the streamer can unload this
      // pixel while our textures are in flight. When it does,
      // destroyPixel runs against a `built` that has no entry yet -
      // buildPixel publishes only at its very end - so it returns
      // having freed nothing, and then the finished build publishes a
      // pixel nobody wants: a terrain mesh, a tilemap texture, its
      // billboard batches, a collider bucket and its doors, with no
      // unload left to come for them. Walking back rebuilds the key
      // and OVERWRITES the orphan, leaking every one of them.
      if (!state.loaded.has(`${next.px},${next.py}`)) destroyPixel(next.px, next.py);
      else state.stood(next.px, next.py);   // a pixel that stands has no failures to answer for
    } catch (e) {
      console.error(`pixel ${next.px},${next.py} failed:`, e);
      // (49faf853) B1: a build that threw AFTER it published left its entry in `built` while the key left
      // `state.loaded` - and the unload walks `loaded` alone, so it stood drawn and solid until the next teleport.
      // One that threw before is BUILD-FAIL1's (destroyPixel finds nothing). Nor is it the arrival's any more.
      destroyPixel(next.px, next.py, { collectLoose: false });
      cx._wodArrival.keys.delete(`${next.px},${next.py}`);
      // BUILD-RETRY: let go, and asked for again by the stream on its own
      // bounded wait (streamingWorld.js BUILD_RETRY_MS - the frame's retryDue, beside this pump), not only by the next
      // crossing: a read that failed once is read again, and the hole it left is built while the traveller is near it
      state.fail(next.px, next.py, performance.now());
    }
    cx.building = false;
    if (!queue.length) cx._streamSince = null;   // PERF-EXT24: and ends with the queue
  }

  /** THIS HOST'S PAUSE BAG, one arm for both doors that mount the pause window - hudCtx.togglePause
   *  and the F5 page (makeCharSheetWindow's `pause`, ui/charSheetDoor.js), which was handed the sheet's four
   *  doors and nothing else, so its Quests tab never listed a quest. */
  // What the pause face's timers window reads (systems/eventTimers.js): the relay's clock and what this host already
  // holds, namely the day's gate site and the relay's word of its kill, the seats list (the week's battles, the
  // Season's zero), the day's raids in relay ms. Null offline, since every row is a shared moment of the online
  // world.
  /** SERVER-POST: what the pause face's mailbox reads - the box, online; null offline (no envelope), as the hourglass's.
   *  AUDIT TIMERS1 D6's law: the pause door is armed before `online` and the box are declared, so not there yet is none. */
  const postSource = () => { try { return cx.online && cx.postBox ? cx.postBox : null; } catch { return null; } };

  const reportsSource = () => (goReportIo(appStorage()) ? cx.reportDesk : null);
  let _timersSeatAsk = -Infinity;
  const timersSource = ({ ask = false } = {}) => {
    // AUDIT TIMERS1 D6: the pause door is armed before the boot's last awaits, and `online` (and the gate's two) are
    // declared after them - a pause in that window read them before they stood. Not there yet is "no timers".
    try {
      // AUDIT TIMERS1 D8: and not before the relay's clock has been heard - until the welcome the offset is nought, and
      // every row would count on this machine's clock (the gate's omen waits for the same word)
      if (!cx.online || !cx._sharedClockHeard) return null;
      const now = battleNowMs();
      // AUDIT TIMERS1 UI-9: the service is asked only by the window's own read (`ask`), never by the pause face's test
      if (ask && seatBook?.open !== false && now - _timersSeatAsk > 60_000) { _timersSeatAsk = now; seatBook?.read?.()?.catch?.(() => {}); }   // the list keeps its own five minutes
      const relayOf = (minute) => { const ms = sharedWallMs(minute); return ms == null ? NaN : ms + cx._sharedOffsetMs; };
      return {
        now,
        gate: { place: cx.gateOmen?.current?.()?.site?.place ?? null, fellAt: (day) => cx.gateLink?.fellAt?.(day) ?? null },
        // the sea serpent - the port it lies off as the omen found it, and its kill at this machine's site
        serpent: { place: cx.serpentOmen?.current?.()?.site?.near ?? null, fellAt: (day) => { const site = cx.serpentOmen?.current?.()?.site; return site && site.day === day ? cx.serpentLink?.fellAt?.(day, site) ?? null : null; } },
        // SD2c: the Super dungeon - the hub's record, its name and its city (the row's own law asks the phase: a row once found)
        sd: cx.sdHost ? { rec: cx.sdHost.record(), name: cx.sdHost.hollow()?.loc?.name ?? null, place: cx.sdHost.hollow()?.site?.cityName ?? null } : null,
        seatsOpen: seatBook?.open === true,   // AUDIT TIMERS1 D5: the seat week's rows are for an account the seats are open to
        seats: seatBook?.open === true ? (seatBook.data?.seats ?? null) : null,
        zero: seatBook?.open === true ? seatBook.zero : null,
        rboss: cx.regionBosses?.timers(_questRegionIndex()) ?? null,   // REGION BOSSES B3: the player's own region's two bosses (net/regionBoss/rbClock.js region)
        region: REGION_NAMES[_questRegionIndex()] ?? null,   // AUDIT TIMERS1 D3: the player's own region's raids are listed whole
        raids: raidingPartiesOn() ? raidState().raids.map((r) => ({ name: r.locationName, region: REGION_NAMES[r.regionIndex] ?? '',
          type: raidKindName(r.type), startMs: relayOf(r.startMinute), endMs: relayOf(r.endMinute), done: !!r.cleansed })) : null,
      };
    } catch { return null; }
  };
  const pauseDoorHooks = () => ({
    // PX25: the sheet's own doors, through this host's own arms. AUDIT 27h A4: each answers whether it opened one -
    // the page went down as a handoff (ui/pauseDoor.js), and a door that opened nothing resumes instead.
    openPack: () => { const w = makeInventoryWindow(); if (w) townTalk.showOverlay(w); return !!w; },   // DISC10-E L3: a refused pack is null
    openSpellbook: () => { const w = makeSpellbookWindow(); if (w) townTalk.showOverlay(w); return !!w; },
    openChronicle: () => { const w = makeJournalWindow('notebook'); if (w) townTalk.showOverlay(w); return !!w; },
    openArena: () => arenaGate.openWindow(cx.arenaOnline?.inSession?.() ? 'bouts' : 'team'), arenaJoined: () => arenaGate.joined() || !!cx.arenaOnline?.inSession?.(),   // ARENA3: the Arena window, once a banner is worn (ARENA4b: online the account's; ARENA6: or a private session stood in, on its card's page)
    quickSave: worldQuickSave,
    quickLoad: worldQuickLoad,
    relock: () => requestLook(canvas),   // the pointer comes back with the resume gesture (ui/pauseDoor.js)
    savingPrevented: () => !!cx.naval?.saveRefused?.() || !!cx.modes?.cardTableLive?.() || !!cx.modes?.gambitStaked?.() || !!cx.modes?.iliacStaked?.(),   // AUDIT NAV1 (B14): the pause's Save says why, as worldQuickSave refuses it; AUDIT CARDS-2 H1: and chips on a card table
    // this host's own live-session flag (`online`,
    // not `onlineOn` - see worldQuickLoad's own header for why),
    // for the enhanced Load pane (enhancedMenu.js paneLoad) to
    // grey itself out and say why, the same way savingPrevented
    // already lets paneSave do for a shop mid-transaction. The real
    // door is guarded at worldQuickLoad itself - this is the
    // pane's read of the same signal, not a second gate.
    loadingPrevented: () => !!cx.online,
    timers: timersSource,   // TIMERS1: the hourglass's window (null offline - no hourglass)
    post: postSource,   // SERVER-POST: the mailbox beside it (null offline - no mailbox)
    reports: reportsSource,   // the report form's desk (null with no Go session)
    // the slot window's seams - the pause SAVE/LOAD doors
    // open it with these (openClassicPauseFlow builds the doors).
    playerName: () => playerEntity.name, playerId: () => playerEntity.characterId ?? null,
    saveAs: (saveName) => worldQuickSave(saveName),
    loadKey: (key) => worldQuickLoad({ key }),
    // C1: DFU PUSHES the slot window over the pause window
    // (DaggerfallPauseOptionsWindow.cs:302/:308) rather than
    // replacing it, and Cancel pops back onto it. This host's push
    // door is townTalk's (ROAD-B B5).
    pushWindow: (w) => townTalk.pushOverlay(w),
    exitToMenu: exitToTitleMenu,
    textLines: (id) => townTalk.lines(id),
    // the pause window's Quests tab - the SAME seam the F5
    // logbook reads (:1525).
    questMessages: () => cx.questBridge?.machine.getAllQuestLogMessages() ?? [],
    // the STRUCTURED walk - per-quest name + messages for the
    // journal's rail/detail, and the notebook's finished entries
    // for the archive. Raw messages and raw token entries: the
    // menu flattens, one flattener, one home.
    // the walk is the BRIDGE's now. This was one of the
    // three copies of it (dungeonContext.js's and exterior.js's
    // `pauseQuestLog` were the others, and that one's own comment
    // already said two copies is two laws) - and the chronicle's
    // Quests section needed a fourth reader, which is one more
    // than a copied walk survives.
    questLog: () => cx.questBridge?.questLog() ?? { active: [], finished: [] },
    repairQuests: () => cx.questBridge?.repair?.() ?? null,   // QREPAIR: the Settings' Repair active quests
    journalClean: () => cx.questBridge?.journalClean ?? null,   // JOURNAL-CLEAN: the Quests tab's remove / clear archive / hide / unhide (scenes/quest/questBridge.js journalClean)
    // GUIDE2: the Quests tab's WHERE and its way there - HandleQuestClicks' two world questions (the same two the
    // logbook is handed, makeJournalWindow) and the door itself: this bag is the street's, where the map opens.
    currentLocationName: () => cx._questLoc()?.name ?? '',
    canFindPlace: (regionName, name) => canFindPlace(maps, mapDict, regionName, name),
    showQuestPlace: (find) => showQuestPlace(find),
  });

  // C9: the modal machine binds below AFTER these listeners exist -
  // the lazy read avoids the boot-time TDZ (mouse events fire during
  // loading) and defaults to the exterior mode.
  const modeNow = () => cx.modes?.mode ?? 'exterior';
  // P15: AltLeft is Sneak (DFU default) - preventDefault on BOTH edges
  // or the browser menu steals focus (Firefox activates it on keyUP).
  // T3b: the town seam eats its keys FIRST (F1-F4 modes; overlay
  // Esc/Enter) so a held overlay never leaks into the movement set.
  // U45: ui/input.js's routeAction contract for this host - the same
  // object the keydown ladder below calls and the large HUD's panels
  // reach through routeLargeHudClick. Every member is an arrow, so
  // nothing here runs before the helper it names exists.
  const hudCtx = {
    // U43 factored the window builders out for the interior arm to
    // mount; this reads the same ones rather than a third copy.
    toggleCharSheet: () => townTalk.showOverlay(makeCharSheetWindow()),
    // BS1/F198: the Status action's HEALTH box (CreateHealthStatusBox)
    // - which disease you carry, once incubation is over.
    // DisplayStatusInfo's chain - the record-22 status text
    // first, the health box on its dismissal (AddNextMessageBox).
    // FS1: the sentence between these two used to send the reader to
    // "a FLAG in systems/healthStatus.js (macro producers pend)". ST1
    // shipped statusInfoRows INTO that file and the macro producers
    // landed with IM1/MH1, so the flag it pointed at does not exist -
    // and it sat one line above the correction that says so.
    // (a player): the chain, the pause and the
    // four copies of this expression are all gone - ui/statusBox.js
    // has the whole law and the reasoning. `mount` and `drop` are this
    // host's own two doors into its one slot.
    showStatus: () => {
      toggleStatusReadout({
        mount: (box) => townTalk.showOverlay(box),
        drop: (box) => townTalk.closeOverlay(box),   // identity-guarded: a slot that moved on is left alone
        lines: (id) => townTalk.lines(id),
        macroContext: cx.questBridge?.machine?.macroContext?.() ?? null,
        entity: playerEntity,
        survival: survivalOn() ? { minutes: Math.floor(ownMinutes()), vampire: !!liveVampirism(playerEntity), endurance: liveStat(playerEntity, 'endurance') } : null,   // SURV5: the mod's advice, the readout's third page
        explored: cx.exploredStatusLine(),   // FOG OF WAR: the region's explored share and the bonus
      });
    },
    toggleLogbook: () => townTalk.showOverlay(makeJournalWindow('activeQuests')),
    toggleNotebook: () => townTalk.showOverlay(makeJournalWindow('notebook')),
    toggleInventory: () => {
      // V4: GetSuppressInventory (LycanthropyEffect.cs:409-421) - DISC10-E L3: said by the door itself, which answers
      // null for a refused pack (DaggerfallInventoryWindow.cs:583-587)
      const w = inventoryDoorReady() ? makeInventoryWindow() : null;
      if (w) townTalk.showOverlay(w);
    },
    toggleSpellbook: () => toggleSpellbook(),
    toggleAutomap: () => toggleExteriorAutomap(),
    openTravelMap: () => toggleTravelMap(),
    /** (f2/hosts): THE SHEATH PANEL'S DOOR - the eleventh
     *  panel of the large HUD (ui/hud/hudLarge.js:"key: 'spellbook',"), which until now
     *  answered in ONE host of four. HUDLarge.cs:477-484's
     *  SheathPanel_OnMouseClick calls
     *  GameManager.Instance.WeaponManager.ToggleSheath() - a SINGLETON
     *  call with no scene gate at all, registered for both buttons at
     *  :211-212, so the panel is live on every screen the bar is drawn
     *  on. Here routeAction's arm is optional (ui/input.js:"here is the claim") and
     *  only dungeonContext.js carried the door, so above ground, in
     *  ?exterior and inside a building the click was swallowed by
     *  routeLargeHudClick's unconditional `return true` and nothing
     *  drew or sheathed - while Z kept working everywhere, which is
     *  why it read as "only the panel is dead". THE FOUR HOSTS RULE.
     *  No double-fire from the keyboard: routeKey declines
     *  POLLED_ACTIONS (ui/input.js:"export function routeKeyUp"), so a Z press reaches the
     *  frame's edge latch and nothing else. */
    toggleSheath: () => weaponRig.toggleSheath(),
    // the diamond's three presses, beside the sheath panel's door and for
    // the same reason - one object is this host's whole routeAction contract,
    // and a door that is not on it is a key that does nothing.
    quickUse: (n, rig) => quickUse(n, rig),   // the mode's own rig, when it hands one
    quickSwap: (rig) => quickSwap(rig),   // the mode's own rig, when it hands one
    quickOffHand: () => quickOffHand(),
    quickSpell: () => quickSpell(),   // QS6
    // UI1: DaggerfallUI :581-583 - the U key's window opens only when
    // something in the pack is usable by magic; nothing usable, no
    // window, which is why this returns rather than showing an empty
    // list. The pick runs the inventory's OWN use path
    // (nativeInventory._use's deps), so a potion is drunk and an
    // enchanted item fires its Used payload through the one seam.
    // dfuiOpenTransportWindow (DaggerfallUI.cs:690-700) - indoors
    // refuses with a HUD line, and AIRBORNE is silently ignored
    // (`if (isGrounded)` with no else). Outdoors and grounded, the
    // picker opens.
    // the picker is the mount rig's - see player/mountRig.js
    // for the grounded/airborne law and the ship row's own gate.
    // (the audit): ActionStarted(Transport) leaves the helm on the PRESS (ComeSailAway.cs 4362), and DFU opens
    // this window on the release (DaggerfallUI's ActionComplete) - the port opens it on the press, so the mod's arm runs first
    openTransport: () => { if (csaRuntime?.isSailing() && !gamePaused()) csaCall(() => csaRuntime.StopSailingDelayed()); mountRig.open(); },
    openUseMagicItem: () => {
      const win = createUseMagicItemWindow({
        items: playerEntity.items ?? [],
        onUse: (item) => useMagicItem(item),
      });
      if (win) townTalk.showOverlay(win);
      else townTalk.say(noItemToActivateText());   // DaggerfallUI.cs:584-585
    },
    // The dial: Tab (routeKey's arm) raises the compass rose over the live world, each arm one of this host's own
    // doors: the dial routes, the windows keep every law they have. The four are the reference's four; every door
    // below exists on this ctx, so no arm is dead.
    toggleDial: () => openPixelDial([
      { id: 'skills', label: 'Skills', dir: 'n', open: () => hudCtx.openSheetPage() },
      { id: 'items', label: 'Items', dir: 'e', open: () => hudCtx.toggleInventory() },
      // MAP on the dial is THE WORLD MAP (U61's overworld) -
      // Skyrim's own reading of the word; the local automap keeps its
      // M key untouched.
      { id: 'map', label: 'Map', dir: 's', open: () => hudCtx.openTravelMap() },
      { id: 'magic', label: 'Magic', dir: 'w', open: () => hudCtx.toggleSpellbook() },
    ]),
    quickSave: () => worldQuickSave(),
    quickLoad: () => worldQuickLoad(),
    // S40: the Rest door. Above ground this key did nothing at all
    // until now - rest existed only in the dungeon host - so neither
    // this ladder nor the large HUD's rest panel had anything to open.
    toggleRest: () => toggleRest(),
    // PX26 (Nerd-Garden-Co: "the north option should be the new journal we
    // developed" / "the skill ui opens on the lefthand side when it
    // should be center"): ONE FIX FOR BOTH. The dial's north was the
    // F5 overlay - the last pre-PX surface, and the one that lays its
    // three columns against the left edge. The pause window's Stats
    // page IS that sheet, off the same sheetModel, and is centred by
    // construction. This host's own pause flow, landed on it.
    // FIX (Nerd-Garden-Co: "when you close the levelup screen
    // without adding stat points you cant open it again"): THE DIAL'S
    // STATS ARM ASKS THE DOOR TOO. LV2's own records claim "every route
    // to the sheet - the key, the dial's Stats arm, the pause page - is
    // already this door", and that sentence was written without
    // checking two of the three. The KEY goes through
    // `createCharSheetWindow` and gets the Ascension; this arm and the
    // pause page went straight to the menu's Stats tab, which reads
    // `sheetModel` and has never heard of `readyToLevelUp`. So a player
    // whose level-up window was closed by anything (a pause, a map, a
    // peer's window) and who then reached for their sheet the way this
    // skin invites - the dial - got the ordinary sheet and no way back
    // to the level they were owed.
    //
    // `levelOwed` is ui/levelUp/levelNotice.js's, which is the same live read
    // the HUD's own standing reminder uses: one answer to "is a level
    // waiting", not a second copy of the flag.
    openSheetPage: () => (levelOwed(playerEntity) ? hudCtx.toggleCharSheet() : hudCtx.togglePause({ at: 'stats' })),
    sailing: () => !!csaRuntime?.isSailing(),   // at a helm the down arrow is less sail's, never the Professions key's
    // One signature across the four hosts, and one reader of its options. `routeAction`'s Escape arm used to hand a
    // position applier over positionally, and this host reads argument one as the options, so Escape arrived here as
    // a hard `null` and `opts.at` threw the session away. `pauseOpts` is that reader now, and it survives a null.
    togglePause: (doorOpts = {}) => {
      if (!pauseDoorReady()) return;
      const { at: pauseAt } = pauseOpts(doorOpts);   // this host's quickLoad takes no position applier, so `setPlayerPos` is read by the dungeon context alone
      openPauseFlow((w) => townTalk.showOverlay(w), {
        at: pauseAt,   // PX26: the page the door was pressed for
        ...pauseDoorHooks(),   // the bag is its own arm now - F5's page is handed the same one
      });
    },
    cycleMode: (dir) => townTalk.setMode(dir > 0 ? hudLargeNextMode(getInteractionMode()) : hudLargePrevMode(getInteractionMode())),
  };

  return { pump, postSource, reportsSource, timersSource, pauseDoorHooks, modeNow, hudCtx };
}
