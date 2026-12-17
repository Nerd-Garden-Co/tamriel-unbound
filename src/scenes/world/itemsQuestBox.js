// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the street's doorways, the quest location, the reward, the quest box and the quest world seam (the world.js split, WORLD-SPLIT section 3).
// makeItemsQuestBox(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { isArenaUndercroft } from '../../world/arena/arenaCity.js';
import { keptOffArenaGround } from '../../systems/arena/arenaGround.js';
import { REGION_RACES } from '../../formats/mapsFile.js';
import { isHouseOwned } from '../../systems/banking.js';
import { PLACE_FOE_DEFAULTS, placeFoeFreely } from '../../systems/quest/sceneMount.js';
import { entityOccupancy, heldSpots, holdSpotWhile, mintQuestFoeWave, partnerStandsQuestFoes, placeFoeEnv, questBoxHoldsFoes, questFoeGender } from '../quest/questFoeHost.js';
import { ENEMY_BASICS } from '../../characters/enemy/enemyBasics.js';
import { findFactionByTypeAndRegion, locationCompassDirection, findFactions, getCourtOfCurrentRegion, getPeopleOfCurrentRegion, lordNameForFaction } from '../../systems/talk/talk.js';
import { spellRecordOfIndex } from '../../systems/loot/loot.js';
import { droppedLootHooks } from '../droppedLoot.js';
import { getBool } from '../../systems/settings/settings.js';
import { dungeonLocationFor } from '../../world/smallerDungeons.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { doorSpotsNear } from '../../characters/foeSpacing.js';
import { isWorldRoom } from '../../net/wire.js';
import { ensureFactionRep } from '../../systems/faction/factionRep.js';
import { changeLegalRep, legalRepOf } from '../../systems/court.js';
import { ServiceFlowWindow } from '../../ui/guildServiceWindows.js';
import { isShelved } from '../../systems/quest/quest.js';
import { FACTION_TYPES, GUILD_GROUPS } from '../../formats/factionFile.js';
import { getDivine } from '../../systems/guild/guildVariants.js';
import { RumorMill, tokensToString } from '../../systems/rumorMill.js';
import { mountWindow } from '../../systems/notify.js';
import { expandQuestMessage, setIdFactions, setIdRegion } from '../../systems/quest/questMacros.js';
import { liveVampirism } from '../../systems/racialLive.js';
import { generateBuildingName, BUILDING_TYPES as TALK_BUILDING_TYPES } from '../../world/buildingNames.js';
import { discoverLocation } from '../../systems/discovery.js';
import { DOOR_TYPE } from '../../world/meshReader.js';
import { currentWeather } from '../../systems/weather/weatherSim.js';
import { fieldOfView } from '../../ui/viewSettings.js';
import { loadingPlaceOf } from '../../ui/loadingScreen.js';
import { localizedText } from '../../systems/textManager.js';
import { keptBox } from './keys.js';

export function makeItemsQuestBox(cx) {
  const { NAVAL_DECK_BODY_R, _musicInLocationRect, _questRegionIndex, _respawnAtSite, arenaCityPixel, arenaCityStage, blocks, buildingDoors, built, cam, collider, dropFeet, droppedLoot, etherSea, exteriorFoePool, exteriorFoes, foragingWait, homeLayoutsOnline, locationIndex, makeInventoryWindow, maps, navalDeckBody, onlineHomes, params, pipeline, placeAtPixel, placeHere, player, playerTicker, playerTravelOrigin, playerTravelPixel, questSiteMovedHere, state, talkBuildingCompassDirection, townTalk, voice, walkMode, weatherOverride, worldMoveBusy } = cx;

  // mode machine (worldModes.js, extracted at P7): the frame
  // pipeline swaps to a built interior/dungeon context and back.
  // Doors are stored pixel-local and shifted through the LIVE
  // floating-origin translation for the machine's world-space math
  // (translations freeze while a mode is active - the modal frame
  // returns before the streaming step).
  // AUDIT TACT C4: THE STREET'S DOORWAYS, ONCE A GENERATION. Mapping every streamed door through shiftedDoor each frame
  // was the WORLD-HOVER cost all over again (0.1-1.1 ms a frame); the world spots move only when a door arrives or leaves
  // or the origin moves - each of which bumps doorGeneration - so they are mapped then, and a frame only filters them.
  let _tactDoorGen = -1, _tactDoorWorld = [];
  const _tactDoorSpots = (near, range = 40) => {
    if (_tactDoorGen !== cx.doorGeneration) { _tactDoorGen = cx.doorGeneration; _tactDoorWorld = doorSpotsNear(buildingDoors, null, Infinity, shiftedDoor); }
    const out = [];
    for (const d of _tactDoorWorld) if (Math.hypot(d.pos[0] - near[0], d.pos[2] - near[2]) <= range) out.push(d);
    return out;
  };
  const shiftedDoor = (entry) => {
    const [px, py] = entry.pixelKey.split(',').map(Number);
    const t = state.pixelTranslation(px, py);
    const m = entry.door.matrix;
    const matrix = m.slice();
    matrix[12] = m[12] + t[0];
    matrix[13] = m[13] + t[1];
    matrix[14] = m[14] + t[2];
    return { ...entry.door, matrix };
  };
  /** SD5a: a Hollow's entrance doors in the scene's frame (SD-SKY: the list keeps each in its pixel's) - the way out of
   *  the Hour lands before them (the mode machine's `sdHollowDoors`), and AUDIT SD IV (F40) the step out to its pixel. */
  const sdHollowDoorsOf = (h) => buildingDoors.filter((d) => d.pixelKey === h?.key && d.door?.doorType === DOOR_TYPE.DUNGEON_ENTRANCE).map(shiftedDoor);

  const _questStore = () => townTalk.factionDict ? ensureFactionRep(playerEntity, townTalk.factionDict) : null;
  // OH-D: ...under There's a Hole in the Bottom of the Ocean's RenameGpsLocation while it holds for this pixel - the GPS's
  // copy of the location renamed (Name, MapTableData.MapId), the location itself untouched
  let _ohGpsLoc = null;
  const _questLoc = () => {
    // underground in the arena's undercroft the current location is the undercroft's own record - its own map
    // id, so the castle's quest sites (the city's dungeon, DaggerfallCastle) are never found to be here
    const under = cx.modes?.mode === 'dungeon' ? cx.modes?.dungeonLocation : null;
    if (isArenaUndercroft(under)) return under;
    const px = playerTravelPixel();
    const key = `${px.x},${px.y}`;
    const loc = locationIndex.get(key) ?? null;
    const r = cx._ohGpsName;
    if (!loc || !r || r.key !== key) return loc;
    if (_ohGpsLoc?.of !== loc || _ohGpsLoc.name !== r.name || _ohGpsLoc.mapId !== r.mapId) {
      _ohGpsLoc = { of: loc, name: r.name, mapId: r.mapId, loc: { ...loc, name: r.name, mapTableData: { ...loc.mapTableData, mapId: r.mapId } } };
    }
    return _ohGpsLoc.loc;
  };

  const loadingPlaceNow = () => loadingPlaceOf({ dest: cx._loadingDest, moving: worldMoveBusy(), placeAt: placeAtPixel, here: placeHere });
  const loadingLineNow = () => (cx._loading ? 'Loading the saved game' : cx._traveling ? (cx._partyWaitLine || 'Travelling') : cx._recalling ? 'Recalling'
    : cx._respawning ? 'Returning' : cx._teleporting ? 'Teleporting' : cx.modes?.transitioning ? 'Entering' : 'Loading');

  /** PersistentFactionData.GetRegionFaction (:272-287): FindFactions
   *  (Province, -1, -1, region) and take the first row - the record
   *  both GetCurrentRegionFaction and GetCurrentRegionVampireClan
   *  read. C# throws on a miss; the port answers null, the refusal
   *  convention its People/Courts siblings already keep. */
  const _regionFaction = () => {
    const dict = _questStore()?.dict ?? null;
    if (!dict) return null;
    return findFactions(dict, { type: FACTION_TYPES.Province, region: _questRegionIndex() })[0] ?? null;
  };
  // Quest parchment boxes land in whichever overlay slot is LIVE:
  // exterior -> the townTalk overlay, interior OR dungeon -> the mode
  // machine's slot. U43-ii shipped the dungeon half: showQuestBox
  // offers the window to `modes.showQuestOverlay` below, and
  // worldModes answers it in BOTH modes (worldModes.js:"v[0], v[1], e.button," -
  // dungeon routes to dungeonCtx.showOverlay), so a dungeon popup is
  // shown rather than logged loudly and dropped.
  // AUDIT 24 (wave 21): DaggerfallMessageBox.Show() is a
  // uiManager.PushWindow - a STACK. ShowPendingTaskMessages pops the
  // whole pending stack and Shows each one, so a drain of several
  // boxes leaves them layered, newest in FRONT, and the player clicks
  // down through them. The port minted a FRESH ServiceFlowWindow per
  // call and dropped it into the overlay slot, so every box after the
  // first threw the previous one away: a task that showed two messages
  // showed one, and a message long enough to chunk would have shown
  // only its tail. `push()` unshifts to the front, which is exactly
  // PushWindow.
  let _questBoxWin = null;

  /** RW1 / FORAGE4: a quest's reward, given - its pile minted on the ground the player stands on now and opened, or,
   *  while a quest box is being read, opened when that box closes (GivePc's OnClose). */
  const giveReward = (dfItem) => {
    // undefined = "not my mode" (this host mints); null = the mode
    // owned the ground and could not mint (already warned) - the
    // ?? shortcut would fold the two, so the split is explicit.
    let open = cx.modes?.mintRewardPile?.(dfItem);
    if (open === undefined) {
      // minted at the offer (GivePc.cs:167-171), only the open waits for the box: a save written under it must carry the pile
      const pile = droppedLoot.dropPile([dfItem], dropFeet(), `${playerTravelPixel().x},${playerTravelPixel().y}`);
      open = !pile ? null : () => {
        const w = makeInventoryWindow({
          onClose: () => droppedLoot.releaseEmptied(),
          loot: droppedLootHooks(pile),   // G5: DaggerfallLoot's own identity
        });
        if (w) townTalk.showOverlay(w);   // DISC10-E L3: a refused pack is null - the pile stays on the ground
      };
    }
    if (open && _questBoxWin && !_questBoxWin.done && _liveQuestOverlay(_questBoxWin)) _onQuestBoxClosed = open;
    else open?.();
  };
  // RW1: GivePc's `messageBox.OnClose += QuestCompleteMessage_OnClose`
  // (GivePc.cs:173, :189-196) - ONE deferred act armed by offerReward
  // and fired when the box the player is reading closes.
  let _onQuestBoxClosed = null;
  /** QUEST-NOTE: a quest's words in the chat's tab, as a system line - online, with a chat up; nothing otherwise. */
  const questChatLine = (text) => {
    const line = String(text ?? '').replace(/\s+/g, ' ').trim();
    if (!line) return;
    // the chat is declared far below this: a box raised while the page is still building (the classic start's) finds it
    // not yet made - read inside the try, it is a convenience either way
    try { if (cx.chatLog) cx.chatLog.pushEvent({ text: `Quest: ${line}` }); } catch { /* not yet, or none */ }   // EVENTS: the world's tab
  };
  const showQuestBox = (box) => {
    // FORAGE4 (FORAGE0 13.1): a quest's box waits behind Foraging's online wait - a bonus's line after the work
    if (foragingWait.holds()) { foragingWait.hold(() => showQuestBox(box), keptBox(box)); return; }   // AUDIT 28 F6: a box of words rides the save
    if (_questBoxWin && !_questBoxWin.done && _liveQuestOverlay(_questBoxWin)) {
      _questBoxWin.push([box]);
      return;
    }
    const win = new ServiceFlowWindow([box], {
      graceMs: 600,   // QUEST-NOTE: a press ignored this long after it comes up - online the game does not stop for it, and the swing that raised it closed it unread (ui/guildServiceWindows.js ServiceFlowWindow graceMs); inline, as CHOP-WAIT lifts this body whole
      onClose: () => {
        if (_questBoxWin === win) _questBoxWin = null;
        voice.stop();
        const fire = _onQuestBoxClosed; _onQuestBoxClosed = null; fire?.();
      },
    });
    _questBoxWin = win;
    // the modal slot first - interior OR dungeon - and the
    // fall-through townTalk's own slot, which draws above the modal
    // render in every mode. The old line here was a console.warn
    // saying the dungeon seam "pends", and the CLASSIC START runs
    // _TUTOR__ and _BRISIEN inside Privateer's Hold - so the first ten
    // minutes of a new game were silent.
    // ROAD-B B1: PUSH, not replace. A quest popup is DFU's PushWindow -
    // it lands over whatever is open and hands the screen back when it
    // closes (UserInterfaceManager.cs:79-91) - and the outdoor slot is
    // where a rest window lives too. Replacing meant a _BRISIEN message
    // arriving mid-rest threw the rest away; the rest is suspended
    // under the box now, and resumes on its close, which is exactly
    // what DaggerfallRestWindow's `TopWindow != this` (:364/:399) is
    // written for.
    // (AUDIT F5): the ladder is systems/notify.js's - the
    // same asking order every box takes (the dungeon context, the mode
    // machine, this host's townTalk), written once. A quest box is a
    // ServiceFlowWindow with buttons, which the door does not mint, so
    // it rides the ladder alone.
    mountWindow(win);
  };
  /** A window is only still "the top of the stack" while the overlay
   *  slot it went into is still showing it - the player may have
   *  closed it, or another surface may have taken the slot. */
  const _liveQuestOverlay = (win) =>
    (cx.modes?.questOverlay ?? null) === win || (townTalk?.overlay ?? null) === win;
  // offline, this host's quest box on top holds the foes (questFoeHost.js questBoxHoldsFoes)
  const _questBoxHoldsFoes = () => questBoxHoldsFoes(_questBoxWin, { online: cx.onlineOn, onTop: _liveQuestOverlay });

  const buildQuestWorld = () => {
    const { startSites } = cx;
  const questWorld = {
    // AUDIT 28 W4 SELF-AUDIT (F-B2): DFU's smaller-dungeon law lives
    // INSIDE MapsFile.GetLocation, so quest marker enumeration walks
    // the FIVE-BLOCK dungeon when the law says so - the frozen quest
    // state exists precisely so the same five blocks come back when
    // the player arrives. The port sized only at the door: a quest
    // set up under the setting picked markers from the FULL dungeon
    // and could aim at a block the build does not have. The quest
    // layer's maps therefore sizes getLocation/getLocationByName the
    // way DFU's does, late-binding the machine (the bridge is created
    // after this adapter, and DFU's GetLocation consults the global
    // machine the same way - another quest's link on the same dungeon
    // wins there too).
    maps: Object.create(maps, {
      // the page flag off `params`, not `onlineOn` - that const is declared far below, and a quest parsed at chargen
      // asks for its dungeon before it is ("Parsing quest FAILED! Cannot access 'onlineOn' before initialization")
      getLocation: { value: (r, l) => dungeonLocationFor(maps.getLocation(r, l), { questMachine: cx.questBridge?.machine, online: params.has('online'), whole: params.has('online') }) },   // INSTANCES: online a quest's markers are chosen on the dungeon whole - its instance's layout   // AUDIT WORLD34 B2: online, the room's one layout (SD-ONLINE: the world's size for it)
      getLocationByName: { value: (rn, ln) => dungeonLocationFor(maps.getLocationByName(rn, ln), { questMachine: cx.questBridge?.machine, online: params.has('online'), whole: params.has('online') }) },
    }),
    getBlock: (name) => blocks.getBlockByName(name),
    startSiteLocation: startSites.startSiteLocation,   // a start's own site (quest/place.js _setupFixedLocation), the lair this character woke in
    // the =symbol_ macro's flat caption. The quest machine has
    // declared this seam since Q2 and nothing production-side answered
    // it - every =person_ expanded to nothing. FLATS.CFG answers it now.
    flatCaption: (archive, record) => pipeline.flatCaption(archive, record),
    // PlayerGPS.CurrentLocation is the location of the CURRENT MAP
    // PIXEL (in or out of the walls); IsPlayerInLocationRect is the
    // music director's own live rect flag.
    currentLocation: () => _questLoc(),
    currentRegionIndex: () => _questRegionIndex(),
    currentLocationIndex: () => _questLoc()?.locationIndex ?? -1,
    // M-X: the macro table's world reads. legalRepNow feeds %ltn's
    // fourteen bands; currentLocationType feeds %ct/%cn2. The talk
    // getters (%fa/%fe/%fpc...), lordNameForFaction and oldLeaderFate
    // stay unmounted - the talk-news arc's - and answer the charter's
    // null through the handlers' optional reads; currentBuildingName
    // is the interior host's and this exterior host answers none
    // ('[invalid]' at the handler, DFU's own outside-a-building arm).
    legalRepNow: () => legalRepOf(playerEntity, _questRegionIndex()),
    // Q5: the Weather and Climate triggers' reads - the weather IS
    // the seven-name enum, the climate the MAPS.BSA index at the
    // player's pixel.
    // (#27): the fold IS the identity and the index was a
    // NAME - WEATHER_TYPES is the name array and currentWeather()
    // already answers out of it, so the read was undefined -> null on
    // every call and the always-on Weather trigger could never match.
    currentWeatherKey: () => weatherOverride ?? currentWeather() ?? null,
    // CastSpellDo's two documented world reads, live at last -
    // the machine has declared both since the Q-arc and nothing
    // production-side answered them, so `cast X spell do` (three
    // corpus quests) completed its template at parse and the trigger
    // was dead. The record read is the G4 SPELLS.STD registry
    // (first-duplicate-wins, the Free Action patch applied - the same
    // dict DFU's broker rebuilds); the match is EntityEffectBundle
    // .HasMatchForClassicEffect over the port's spells, whose effect
    // entries ARE the classic (type, subType) pairs - C# folds both
    // sides through MakeClassicKey's byte casts (EntityEffect.cs:999-
    // 1002), so the compare folds to byte too.
    // TN1: THE TALK-NEWS GETTERS, mounted at last. The four faction
    // names are TalkManager's npcData fields - TK-iv computed them in
    // every arm of getGreetingIndex and recorded "the names nobody
    // reads"; MacroHelper.cs:965-995 reads all four through the
    // TalkManager getters (:1795-1824), so %fa/%fae/%fe/%fea/%fnpc/
    // %fpc/%fpa stop expanding empty. GetFactionName's HolyOrder arm
    // (:1815-1822) answers the TEMPLE'S deity - Temple.FactionOrder-
    // Name is `parent.deity.ToString()` - resolved through getDivine
    // off the building the player is inside; outside one (or in a
    // non-temple) C# would be off in GetGuild's catch-land, and the
    // port falls to pcFactionName, recorded.
    // the LAST four pending world reads.
    // %cbd - MacroHelper.CurrentBuilding (:849-867): inside a building
    // the name is REGENERATED from the building's own seed through
    // BuildingNames.GetName with the current location and region;
    // outside one C# answers "[invalid]", which is the handler's own
    // null arm here.
    currentBuildingName: () => {
      const b = cx.modes?.interiorBuilding;
      if (!b) return null;
      return generateBuildingName(b.nameSeed, b.buildingType,
        { ...(townTalk.nameOpts?.() ?? {}), factionId: b.factionId ?? 0 });
    },
    // %nt - MacroHelper.NearbyTavern (:630-642): "just gets a random
    // tavern from current location and ignores how near it is" -
    // UnityEngine.Random.Range over the directory's taverns (the
    // rule's injectable uniform roll), the localized
    // "tavern" when the location has none.
    randomTavernName: (roll = Math.random) => {
      const taverns = (townTalk.buildingDirectory ?? []).filter((b) => b.buildingType === TALK_BUILDING_TYPES.Tavern);
      if (!taverns.length) return localizedText('tavern', 'tavern');   // L10N3d: MacroHelper.cs:641
      return taverns[Math.floor(roll() * taverns.length)]?.name ?? localizedText('tavern', 'tavern');
    },
    // Place.SetupSites' residence filter (Place.cs:1196):
    // DaggerfallBankManager.IsHouseOwned reads the CURRENT region's
    // owned-house slot (:140-148) - banking.js's own law, H1's home.
    isHouseOwned: (buildingKey) => isHouseOwned(playerEntity.houses ?? [], _questRegionIndex(), buildingKey),
    // HOME1: nor a player's online home - a quest must not send its player into a house its owner keeps shut. FIELD BUGS QUEST-HOME: in ANY town - the boot's read of every town's homes beside the towns this page has asked (systems/online/onlineHomes.js homeStands); the asked towns alone left every remote residence unguarded.
    isPlayerHome: (mapId, buildingKey) => onlineHomes?.homeStands(mapId, buildingKey) ?? false,
    // QUEST-HOME (Nerd-Garden-Co: "Close both"): a site chosen again because its building became a player's home - its
    // map mark moves with it: the old house's quest stamp undiscovered (Quest.cs:655's own undiscover), and where the
    // player had it on the map, the new one discovered under the quest's name
    questSiteMoved: (quest, place, was) => questSiteMovedHere(place, was),
    townLayoutsKnown: () => !homeLayoutsOnline || cx._homeLayoutsApplied,   // QUESTOR-MOVED: a shared quest is mended on arrival only once the towns' layouts are known (applyLayoutPins' own gate, AUDIT WD3 S5) - AUDIT QA2: and STAND, the pins and their held-back towns set (a share landing while the packs were fetched was chosen again unpinned); the load's own re-seat mends one that landed before
    // Place's _getBuildingName bag - townTalk's ONE name bag, so the
    // quest's generated names and the talk directory's cannot drift.
    buildingNameOpts: () => townTalk.nameOpts?.() ?? {},
    factionNPC: () => cx.npcSession.npcData?.npcFactionName ?? '',
    factionNPCAlly: () => cx.npcSession.npcData?.allyFactionName ?? '',
    factionNPCEnemy: () => cx.npcSession.npcData?.enemyFactionName ?? '',
    factionPC: () => cx.npcSession.npcData?.pcFactionName ?? '',
    factionName: () => {
      if (cx.npcSession.npcData?.guildGroup === GUILD_GROUPS.HolyOrder) {
        // factionId: the building record carries the lowercase spelling (buildingDataForDoor's merge); the uppercase
        // one belongs to StaticNPC records, and reading it here handed getDivine a 0 that can never resolve.
        const divine = getDivine(townTalk.factionDict, cx.modes?.interiorBuilding?.factionId ?? 0);
        if (divine) return divine;
      }
      return cx.npcSession.npcData?.pcFactionName ?? '';
    },
    // %fl1/%fl2/%ol1 - MacroHelper.GetLordNameForFaction, the one home
    // in systems/talk/talk.js (the first-child Individual, the parity
    // gender, the seeded classic stream)
    lordNameForFaction: (id, old = false) => lordNameForFaction(townTalk.factionDict, id, old),
    // %olf - the pipeline's own localized fates (answerPipeline TALK_STRINGS)
    oldLeaderFate: (i) => cx.answerPipeline.getOldLeaderFateString(i),
    getClassicSpellEffects: (spellID) => spellRecordOfIndex(spellID)?.effects ?? null,
    spellHasMatchForClassicEffect: (sp, effect) => (sp?.effects ?? []).some((e) =>
      ((e.type ?? 0) & 0xff) === ((effect.type ?? 0) & 0xff)
      && ((e.subType ?? 0) & 0xff) === ((effect.subType ?? 0) & 0xff)),
    currentClimateIndex: () => maps.getClimateIndex(playerTravelPixel().x, playerTravelPixel().y),
    currentLocationType: () => _questLoc()?.mapTableData?.locationType ?? null,
    currentRegionName: () => maps.getRegion(_questRegionIndex())?.name ?? '',
    isPlayerInLocationRect: () => _musicInLocationRect(),
    // The bridge declares this hook as GetPlayerTravelPosition "incl. its on-ship arm" (machine.js's ctx doc) and its
    // one consumer is the quest clock's travel arm, so it answers the origin rule rather than PlayerGPS's raw pixel.
    playerPixel: () => playerTravelOrigin(),
    playerInside: () => {
      // B2: the DUNGEON arm - PcAt / IsPlayerHere / ConfigureFrom-
      // PlayerLocation never saw the player as inside one, which is
      // where the majority of the quest corpus sends them.
      if ((cx.modes?.mode ?? 'exterior') === 'dungeon') {
        return { dungeon: { name: cx.modes?.dungeonLocation?.name ?? '' } };
      }
      const b = cx.modes?.interiorBuilding;
      if (!b) return null;
      return { building: { buildingKey: b.buildingKey, buildingType: b.buildingType, factionId: b.factionId, name: b.name ?? '' } };
    },
    // AUDIT 24 (the seven-slice sweep): FOUR SEAMS THE MACHINE HAS
    // DECLARED SINCE Q3 AND NOTHING ANSWERED. Every one of them was a
    // ported law running into `world?.x?.()` and evaporating - the
    // corpus's 193 `reveal` lines discovered nothing and filed no
    // note, %oth had no text to read, and every Person whose faction
    // race does not map fell to -1 instead of the region's race.
    /** PlayerGPS.DiscoverLocation (:872-890): resolve by name and file
     *  it, THROWING when the pair names nothing - C#'s own throw. */
    discoverLocation: (regionName, locationName) => {
      // AUDIT CAPTAIN'S SEA P8: an isle's place is in no MAPS.BSA table - found in the index it stands in (a guild's local
      // job in an isle town threw here on its first tick, and the quest was removed)
      const loc = maps.getLocationByName(regionName, locationName) ?? (etherSea ? [...locationIndex.values()].find((l) => l?.ether && l.name === locationName && l.regionName === regionName) ?? null : null);
      if (!loc?.loaded && !loc?.ether) throw new Error(`Error finding location ${regionName} : ${locationName}`);
      return discoverLocation(loc.mapTableData.mapId, { regionName: loc.regionName, locationName: loc.name });   // QREPAIR: whether it was new, for the repair's count (RevealLocation reads nothing back)
    },
    /** RevealLocation's readmap note - PlayerNotebook.AddNote(string). */
    addNote: (text) => cx.questBridge?.notebook?.addNote(text),
    /** JournalNote's filing - the OTHER overload,
     *  PlayerNotebook.AddNote(List<TextFile.Token>). */
    addNoteTokens: (tokens) => cx.questBridge?.notebook?.addNoteTokens(tokens),
    /** PlayerGPS.GetRaceOfCurrentRegion (:432-435): a RACES value,
     *  RegionRaces[index] + 1 - NOT a FactionRaces one. */
    currentRegionRace: () => REGION_RACES[_questRegionIndex()] + 1,
    // The five faction-type reads Person.cs's GetFactionTypeFactionID makes (:967-1018) and the %vam name beside
    // them. Unmounted, each `?? -1` landed in _setupFactionTypeNPC's ZERO_FACTION arm, so every quest Person declared
    // `factiontype People/Courts/Province/Vampire_Clan` (and every `group Resident1-4` career default) was built from
    // the zero record with a console warning. All five producers were already in this file; only the mounts were
    // missing.
    /** PlayerGPS.GetPeopleOfCurrentRegion (:440-457). Its sibling
     *  npcSession seam takes the LOCATION's region; this one is
     *  CurrentRegionIndex, which is what the C# reads. */
    currentRegionPeople: () => getPeopleOfCurrentRegion(_questStore()?.dict ?? null, _questRegionIndex())?.id ?? -1,
    /** PlayerGPS.GetCourtOfCurrentRegion (:469-483). */
    currentRegionCourt: () => getCourtOfCurrentRegion(_questStore()?.dict ?? null, _questRegionIndex())?.id ?? -1,
    /** PlayerGPS.GetCurrentRegionFaction (:459-467) - GetRegionFaction
     *  is FindFactions(Province, -1, -1, region), first row. */
    currentRegionFaction: () => _regionFaction()?.id ?? -1,
    /** PlayerGPS.GetCurrentRegionVampireClan (:485-490): the SAME
     *  Province record's `vam` column. */
    currentRegionVampireClan: () => _regionFaction()?.vam ?? -1,
    /** (racialEffect as VampirismEffect).VampireClan - the clan the
     *  curse entry carries; -1 when the PC is no vampire. */
    playerVampireClan: () => liveVampirism(playerEntity)?.clan ?? -1,
    /** VampirismEffect.GetClanName (:317-320). NULL - never '' - is
     *  what makes %vam print C#'s own "PC not a vampire" literal. */
    playerVampireClanName: () => {
      const clan = liveVampirism(playerEntity)?.clan ?? 0;
      if (!clan) return null;
      return _questStore()?.dict.get(clan)?.name ?? '';
    },
    /** TextProvider.GetRandomText (:250-268) - the flat Text-token
     *  pool over one TEXT.RSC record. */
    getRandomText: (id) => townTalk.randomText(id),
    /**
     * The journal clock's countdown toggle. clock.js read this seam and nothing answered it, so the port's own
     * "Journal Countdowns" switch did nothing.
     */
    showClocksAsCountdown: () => getBool('GUI', 'ShowQuestJournalClocksAsCountdown'),
    locationRevealedByMapItem: () => cx._locationRevealedByMapItem,   // %map (questMacros.js) - PlayerGPS's field, set by the map reveal above
    getFactionData: (id) => _questStore()?.dict.get(id) ?? null,
    factionsReady: () => !!townTalk.factionDict?.size,
    findFactionsOfType: (type) => { const s = _questStore(); return s ? [...s.dict.values()].filter((f) => f.type === type) : []; },
    /** FindFactionByTypeAndRegion (PersistentFactionData.cs:236-265):
     *  an EXACT type+region match returns immediately (the first one
     *  wins); otherwise the LAST `region == -1` faction of that type
     *  is the partial match, because the loop keeps overwriting it;
     *  a total miss answers the zero struct, which reads as null here
     *  and lets %rt/%nrn take C#'s zero-struct fallbacks.
     *
     *  (wave 26): %rn/%rt have called this since Q4-i and
     *  nothing answered it - it was invisible to the seam gate, which
     *  could not see through questMacros.js's `const w = hooks?.world`
     *  alias. */
    findFactionByTypeAndRegion: (type, regionIndex) => {
      const s = _questStore();
      return s ? findFactionByTypeAndRegion(s.dict, type, regionIndex) : null;
    },
    /** GetLocationCompassDirection (TalkManager.cs:1238-1281) - %di's
     *  remote arm. Same wave, same alias hole. */
    locationCompassDirection: (place) => locationCompassDirection(
      { playerMapPixel: playerTravelPixel, maps },
      place?.siteDetails?.locationName ?? '',
    ),
    /** GetBuildingCompassDirection (TalkManager.cs:1203-1236) - %di's
     *  LOCAL arm, over the SAME closure the answer pipeline is given. */
    buildingCompassDirection: (buildingKey) => talkBuildingCompassDirection(buildingKey),
    // (#25): LegalRepute.cs:48-52 writes
    // PlayerGPS.CurrentRegionIndex, which is the POLITIC read - the
    // location's regionIndex is absent across the whole wilderness,
    // so the `?? 0` arm was the common case and filed the change
    // against Alik'r. The object's own read (legalRepNow) always used
    // _questRegionIndex; the write now agrees with it.
    changeLegalRep: (amount) => changeLegalRep(playerEntity, _questRegionIndex(), amount),
    mountCurrentSiteQuestResources: () => cx.modes?.mountQuestResources?.(),
    /** AUDIT 63 F1: ActiveGameObjectDatabase.GetActiveStaticNPCQuest
     *  ResourceBehaviours (ActiveGameObjectDatabase.cs:307-311) - the
     *  list AddQuestor walks to relink an individual's standing
     *  behaviour (Quest.cs:483-496). DFU's cache spans every static
     *  NPC in the scene, so the answer is the UNION of the modal
     *  hosts' (interior people, interior and dungeon marker stands)
     *  and this host's own STREET NPCs, which carry the same bootstrap
     *  behaviour (exteriorNpcs.js's quest pass) and stand individuals
     *  too. Inactive hosts are dropped - GetActiveComponents keeps
     *  only activeInHierarchy objects (:32-46). */
    staticNpcQuestBehaviours: () => {
      const out = cx.modes?.activeStaticNpcQuestBehaviours?.() ?? [];
      for (const entry of built.values()) {
        for (const pn of entry.npcs ?? []) {
          const b = pn.questBehaviour;
          if (!b || typeof b.host?.staticNpcFactionId !== 'number') continue;
          if (b.host.isActive?.() === false) continue;
          out.push(b);
        }
      }
      return out;
    },
    // The foe spawn seams. The machine has declared these and no host answered: the placement law sat fully ported in
    // sceneMount.js with no caller, so no quest that kills or meets a Foe could ever complete.
    /** GameObjectHelper.CreateFoeGameObjects (:1243-1305), data side:
     *  `count` inactive handles, one QuestResourceBehaviour each;
     *  activation (bindHost + start) waits for placement. */
    createFoeGameObjects: (foe, count) => mintQuestFoeWave(cx.questBridge.machine, foe, count),
    /** (FIELD BUGS): CreateFoe's spawn event passes while the player stands where the wave is
     *  kept off (systems/arena/arenaGround.js - the Curse of Daggerfall's dead off the arena's grounds, its floor and
     *  undercroft): outside, the city's arena grounds; inside, the mode machine's answer. */
    foeKeptOff: (foe) => ((cx.modes?.mode ?? 'exterior') !== 'exterior'
      ? !!cx.modes?.questFoeKeptOff?.(foe)
      : keptOffArenaGround({ questName: foe?.parentQuest?.questName, feet: player.pos, centre: arenaCityPixel() ? arenaCityStage.centre() : null })),
    /**
     * CreateFoe.TryPlacement (:183-211): the inside arms live with the modes host (dungeon places, interior pends;
     * see the FLAG there); outside, IsPlayerInLocationRect picks the location ring (5/20) and the wilderness arm
     * widens to 8/25 (:252-257). DFU's wilderness arm also TrackLooseObject's the spawn into the streaming world; the
     * pool's cull owns that lifetime here.
     */
    tryPlaceFoe: (handle) => {
      const m = cx.modes?.mode ?? 'exterior';
      if (m !== 'exterior') {
        // QUEST-PARTY phase 3b/3c: in a building or a dungeon the member who shared this quest, in the room and near,
        // stands the wave (through a relay whose own lane carries it here); this copy counts it as placed, as the open
        // air's does - only while the sharer's foe of this wave's Foe stands here; else this copy stands its own
        if ((m === 'interior' || m === 'dungeon') && cx.online?.ownOk && isWorldRoom(cx.online.room) && partnerStandsQuestFoes({ questName: handle.foe?.parentQuest?.questName, symbol: handle.foe?.symbol?.name, sharerOf: (q) => cx._liveSharer(q), inMyParty: (a) => !!cx.social?.inMyParty(a), peers: cx.peersNear(), accountOfPeer: (id) => cx.social?.accountOfPeer(id), myFeet: player.pos, foes: cx.modes?.insideFoes?.() ?? [] })) return true;
        return cx.modes?.tryPlaceQuestFoe?.(handle) ?? false;
      }
      if (!(walkMode && cx.playerSpawned)) return false;
      // a raid the sea fight started (a pirate grappled a crewed boat) stands its waves on the deck they board -
      // the boat's own, not the wilderness ring (scenes/naval/navalHost.js placeQuestFoe): Warm Ashes' "Your crew quickly
      // spring into action!" is a fight on your planks
      // AUDIT NAV1 (B10): a spot held - a body on it, or one standing up there (the ring's own two tests) - is passed
      // over, and the one taken held while its foe stands up; none free, the wave waits (`false`)
      const _held = entityOccupancy((f) => f.ai?.feet, () => [...exteriorFoePool(), ...heldSpots(collider)], player.pos);
      const _deck = cx.naval?.placeQuestFoe(handle.foe?.parentQuest ?? null, (s) => !_held({ x: s[0][0], y: s[0][1] + 0.9, z: s[0][2] }, NAVAL_DECK_BODY_R));
      if (_deck === false) return false;
      if (_deck) {
        holdSpotWhile(collider, { x: _deck[0][0], y: _deck[0][1] + 0.9, z: _deck[0][2] }, () => exteriorFoes.spawnFoe(handle.foe.foeType, _deck[0], { gender: questFoeGender(handle.foe), yaw: _deck[1], questBehaviour: handle.behaviour, feetGiven: true }))
          .then((f) => navalDeckBody(f, _deck[2]))   // a raid's wave stands on her deck, and stays on it
          .catch((e) => console.error('[quest] naval deck foe stand failed:', e?.message ?? e));
        return true;
      }
      const _go = cx.goQuest?.hosts('exterior') ? cx.goQuest.place(handle) : null;   // on the Go lane the server stands the open world's waves, the owner's and its party's; null leaves the wave to this ring
      if (_go !== null) return _go;
      const feet = player.pos;
      // QUEST-PARTY: the member who shared this quest stands near - that copy stands the wave and this one sees it
      // through the stream; here it counts as placed (its message and its count run on) - only while the sharer's foe of this Foe stands here
      if (partnerStandsQuestFoes({ questName: handle.foe?.parentQuest?.questName, symbol: handle.foe?.symbol?.name, sharerOf: (q) => cx._liveSharer(q), inMyParty: (a) => !!cx.social?.inMyParty(a), peers: cx.peersNear(), accountOfPeer: (id) => cx.social?.accountOfPeer(id), myFeet: feet, foes: exteriorFoes.foes })) return true;
      const env = placeFoeEnv({
        collider,
        // origin at the controller centre - DFU casts from
        // PlayerObject.transform.position, not the feet
        playerFeet: [feet[0], feet[1] + 0.9, feet[2]],
        playerYawRad: cam.yaw,
        // MERGE (the S-A lane's catch): fieldOfView() answers RADIANS,
        // the law speaks DEGREES - raw, every foe placed dead ahead
        // inside the view instead of just outside the cone.
        fovDegrees: fieldOfView() * 180 / Math.PI,
        // The whole street, not the encounter pool alone. CreateFoe.cs:319-323 is `Physics.OverlapSphere(testPoint,
        // overlapSphereRadius); if (colliders.Length > 0) return;`: any collider refuses the spot, and a watchman's
        // capsule is a collider. This arm asked `exteriorFoes.foes` while its own sibling and the ?exterior twin both
        // ask the join, so a quest foe could be stood inside a standing watchman. It also counts the spots a stand in
        // flight holds, since a wave placed in one tick saw none of its own.
        isOccupied: entityOccupancy((f) => f.ai?.feet, () => [...exteriorFoePool(), ...heldSpots(collider)], feet),
      });
      const spot = _musicInLocationRect() ? placeFoeFreely(env)
        : placeFoeFreely(env, { minDistance: PLACE_FOE_DEFAULTS.wildernessMinDistance, maxDistance: PLACE_FOE_DEFAULTS.wildernessMaxDistance });   // AUDIT 68 S30-placefoe-defaults-dup
      if (!spot) return false;
      const foe = handle.foe;
      // FinalizeFoe (CreateFoe.cs:341-359): a FLYING foe lifts 1.5
      // from the test point; walkers land through the pool's own chain.
      const _fly = (ENEMY_BASICS[foe.foeType]?.behaviour ?? 'General') === 'Flying';
      holdSpotWhile(collider, spot, () => exteriorFoes.spawnFoe(foe.foeType, [spot.x, _fly ? spot.y + 1.5 : spot.y, spot.z], {
        gender: questFoeGender(foe),
        yaw: Math.atan2(feet[0] - spot.x, feet[2] - spot.z),   // LookAt player (CreateFoe.cs:328)
        questBehaviour: handle.behaviour,
      })).catch((e) => console.error('[quest] exterior foe stand failed:', e?.message ?? e));
      return true;
    },
    /** GameManager.RaiseOnEncounterEvent - its one core consumer is
     *  the rest window's AbortRestForEnemySpawn, routed through the
     *  modes host (dungeon mode owns the only rest overlay). */
    raiseOnEncounterEvent: () => { cx.travelOptions?.onEncounter(); cx.modes?.raiseOnEncounterEvent?.(); },   // B3: GameManager_OnEncounter (:405-413) hears it first
    // ---- B3: THE RESPAWN SEAMS (TeleportPc's transport - see
    // _respawnAtSite above for the composition and the BT1 record of
    // DFU's own partial implementation).
    /** GetLocation + RespawnPlayer (TeleportPc.cs:96-118): true =
     *  the respawn STARTED (the action idles on isRespawning); false =
     *  unresolvable location, retry - the C#'s ONLY refusal. */
    respawnPlayerAtSite: (place) => {
      const sd = place?.siteDetails;
      if (!sd || cx._respawning) return false;
      const loc = maps.getLocationByName(sd.regionName, sd.locationName);
      if (!loc?.loaded) return false;
      cx._respawning = true;
      _respawnAtSite(loc)
        .catch((e) => console.error('[quest] respawn failed:', e?.message ?? e))
        .finally(() => { cx._respawning = false; });
      return true;
    },
    isRespawning: () => cx._respawning,
    /** The marker landing on the tick after the respawn completes
     *  (TeleportPc.cs:120-135) - scene space per the mounted mode. */
    setPlayerScenePosition: (p) => { if (p) cx.modes?.setPlayerScenePosition?.(p); },
  };
    return questWorld;
  };
  // The rumor mill beside the bridge. Its three consumers are all mounted: "Any news?" and the questor-post greeting,
  // and the bulletin board's sign face reads through `bulletinBoardNews` below (PlayerActivate.cs:706-739, the arm
  // worldModes' exterior ray runs). The classic-rumor import runs off the RUMOR.DAT the classic-save loader parses,
  // in the one place DFU reads that file (SaveGames.OpenSave :251-260). AddNonQuestRumor's producer (the regional
  // faction sim, PlayerEntity.RegionPowerAndConditionsUpdate) pends the Systems lane, and the refresh cull rides with
  // it.
  /** ExpandQuestMessage(quest, ref tokens, true) then TokensToString -
   *  the SAME pass both quest-token consumers in TalkManager run:
   *  the rumor mill's (:1425-1431) and GetAnswerFromTokensArray's
   *  (TalkManager.cs:3554-3556). One seam, two callers.
   *
   *  (wave 25): IN PLACE, over the array it is handed, which
   *  is what TalkManager.cs:1425-1431 does -
   *  `ExpandQuestMessage(GetQuest(entry.questID), ref tokens, true)`
   *  where `tokens` IS `entry.listRumorVariants[variant]`, and
   *  QuestMacroHelper.cs:158 writes each result back into it. So a
   *  quest rumor is FROZEN at the wording of its first telling:
   *  %qdt, the questor's name, a Place that has since been renamed,
   *  all fixed forever. The port cloned first and re-expanded from
   *  source every time, which is the port being more correct than
   *  the game it is a port of. The answer pipeline's caller clones
   *  BEFORE calling (answerPipeline.js:"falls back to anyInfo.", C#'s own `.Clone()` at
   *  :3552), so the in-place pass is right for both. Also: C# calls
   *  this whether or not GetQuest found anything - the null-parent arm
   *  is a DFU forum-bug fix INSIDE ExpandQuestMessage, not a caller
   *  guard, and expandQuestMessage carries it (questMacros.js:"'%g1': (mcp) => call"). */
  const expandQuestTokens = (questID, tokens) => {
    expandQuestMessage(cx.questBridge?.machine.getQuest(questID) ?? null, tokens, true);
    return tokensToString(tokens);
  };
  const buildRumorMill = () => {
  const rumorMill = new RumorMill({
    nowClassicMinutes: () => playerTicker.classicMinutes,
    getFactionData: (id) => _questStore()?.dict.get(id) ?? null,
    currentRegionIndex: () => _questRegionIndex(),
    getRandomTokens: (textId) => townTalk.variantTokens(textId),
    expandQuestTokens,
    questAway: (uid) => isShelved(cx.questBridge?.machine.getQuest(uid)),   // QUEST-SHELF's audit: its rumors told by no one while it is away
    // The common-rumor macro pass, which no host ever supplied, so every regional-conditions rumor the sim files
    // (TEXT.RSC 1400-1483, all of them naming %fx1/%fx2/%fl1/%fl2/%ol1/%reg) reached the player with its macros raw.
    // DFU:
    // SetFactionIdsAndRegionID(f1, f2, regionID);
    // ExpandMacros(ref tokens, this);
    // SetFactionIdsAndRegionID(-1, -1, -1);
    // (TalkManager.cs:1417-1419, and :1379-1381 for the board). The walk is the machine's quest-shaped macro context,
    // the same one the status box rides, because the getters those symbols read are the questWorld's own.
    expandCommonTokens: (tokens, ctx) => {
      setIdFactions(ctx?.faction1 ?? -1, ctx?.faction2 ?? -1);
      setIdRegion(ctx?.regionID ?? -1);
      try {
        expandQuestMessage(cx.questBridge?.machine.macroContext() ?? null, tokens);
      } finally {
        setIdFactions(-1, -1);
        setIdRegion(-1);
      }
      return tokens;
    },
    expandRandomTextRecord: (id) => townTalk.lines(id).map((r) => r.text ?? r).join(' '),
    rolls: Math.random,
  });
    return rumorMill;
  };

  return { _tactDoorSpots, shiftedDoor, sdHollowDoorsOf, _questStore, _questLoc, loadingPlaceNow, loadingLineNow, giveReward, questChatLine, showQuestBox, _questBoxHoldsFoes, expandQuestTokens, buildQuestWorld, buildRumorMill };
}
