// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the mode machine's hooks, second half - the town's doors, the guilds and seats, the homes, the saves, the arena, the street's targets (the world.js split, WORLD-SPLIT section 3).
// makeCoreModesTown(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { requestLook } from '../../player/pointerLock.js';
import { ARENA_LOCATION, ARENA_REGION } from '../../world/arena/arenaCity.js';
import { practiceBout } from '../../systems/arena/arenaLadder.js';
import { worldDataPacksMissing } from '../modWorldData.js';
import { getWorldClimateSettings } from '../../formats/mapsFile.js';
import { INTERIOR_SEASON } from '../../world/climateSwaps.js';
import { livingWorldOn } from '../../systems/livingWorld/livingSwitch.js';
import { firstNameOf } from '../../systems/livingWorld/lines.js';
import { isPlayerInTown } from '../../systems/nearbyObjects.js';
import { canFindPlace } from '../../ui/travel/travelMapDoor.js';
import { areEnemiesNearby } from '../../systems/encounters.js';
import { ambushNight } from '../../systems/rest/restAct.js';
import { gateLandingFor } from '../../world/gate/gateArena.js';
import { charSheetDoorReady } from '../../ui/charSheetDoor.js';
import { inventoryDoorReady } from '../../ui/inventoryDoor.js';
import { buildingDataForDoor } from '../../systems/talk/talkTopics.js';
import { modSaveRecords, restoreModSaveRecords } from '../../systems/modSaveData.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { rollPaceOf } from '../../net/npcRollTracker.js';
import { chapterRollLines, chapterRollTitle } from '../../net/npcChapterLaw.js';
import { chapterSeasonLines } from '../../net/chapterEvents.js';
import { seatBannerOf, seatHallOf } from '../../net/townSeatLaw.js';
import { hallMay } from '../../net/hallLaw.js';
import { homeTownBlocks } from '../../systems/online/onlineHomes.js';
import { realmGoldAct } from '../../systems/realmSaves.js';
import { characterIdOf } from '../../systems/characterId.js';
import { setLastLocationKeyTo } from '../../systems/worldDataVariants.js';
import { OCEAN_HOLES_VENDOR } from '../../world/oceanHoles.js';
import { localizedText } from '../../systems/textManager.js';
import { csaCall } from './sailing.js';
import { rememberTransportOf } from './rememberTransportHost.js';

export function makeCoreModesTown(cx) {
  const { CANNOT_TRAVEL_ENEMIES_TEXT, _accountLamp, _musicLocationType, _questLoc, activateGrave, applyLayoutPins, arch, arenaBouts, arenaDoorTarget, arenaGate, arenaHerald, arenaHeraldAt, bardStage, boardSplitOf, buildingDoors, built, campToRecord, camps, canvas, chapterSheet, cityGuards, clearSworn, collider, crewAshore, csaModLoadFailed, csaRuntime, doorToken, duelEnemyNear, exteriorFoes, gateOmen, hallOfRecordsRead, handOverFoes, hccRuntime, hccRuntimeOn, hearHomeLayouts, heightAt, holdGrantedDeed, homeDecor, homeLayoutsOnline, homesApi, livingDeepCleared, locationIndex, magic, makeCharSheetWindow, makeInventoryWindow, makeJournalWindow, mapDict, maps, marksBook, navalHostileNear, noticeBook, noticeTownOf, npcSession, onlineCheckpoint, onlineHomes, openGuildBoard, openHomeVendorWindow, openImmersiveMap, openNoticeBoard, openTeleportMap, pageShareHere, palette, params, partyMembersHere, pipeline, playerTravelPixel, postSource, questBuildingSource, quickOffHand, quickSpell, quickSwap, quickUse, realmSession, renderer, reportsSource, revealLocation, rollTracker, rumorMill, saveSoon, scryWhere, seatBook, seatEdicts, seatHere, seatRankHere, setTransportModeHere, shareQuestWithParty, shiftedDoor, sky, standSavedOuterCamps, state, timersSource, topicTree, townTalk, upkeep, useHooks, useMagicItem, worldQuickLoad, worldQuickSave } = cx;

  return {
    // Q4-v: the quest bridge + the scene context the NPC-data law needs
    questBridge: cx.questBridge,
    // S40: IsPlayerInTown() with BOTH flags at their defaults - the
    // location TYPE alone, no rect test, no inside test. That is what
    // CanRest's second arm asks (:563), and it is a different question
    // from isPlayerInTown above.
    inTownLocation: () => isPlayerInTown(_musicLocationType()),
    questSceneCtx: () => ({ mapId: _questLoc()?.mapTableData?.mapId ?? 0, locationIndex: _questLoc()?.locationIndex ?? 0 }),
    // HOME1: the online homes' registry (null offline), and my party's names as the relay signs them - a home its owner
    // opened to their party opens to a player whose party holds the owner (net/homeLaw.js homeMayEnter)
    onlineHomes,
    homesApi,   // HOME-RENT: a home's rooms, through the service's own door (null offline)
    // GUILD1d: the playing character's guild, for its hall - whether a guildmaster may buy one at a house's door (asked
    // again, without waiting, when the guild book's look is old), the hall bought and opened through the book, and the
    // hall's chest: the guild Stores on the Guild tab
    seatShopFactor: (b) => seatEdicts.shopFactor(b),   // (Seats-Arc 7.2, 7.6): a seat town's shops - its holder's members, Market Day
    // (Chapters-Arc 8): the playing account's player guild - a chapter's patron's members pay the Thriving prices.
    // AUDIT CHAP5 C1: asked again, without waiting, when the book's look is old (the seats' own guildId's way) - the book
    // looks first at the Guild tab, so a fresh page's member paid the band's price until it was opened
    guildId: () => { const g = cx.guildBook; if (g?.stale?.()) g.refresh().catch(() => {}); return g?.guild?.id ?? null; },
    // CHAP3c: a hall's chapter's Strength, its band on the hall - AUDIT CHAP3 C6: in the region the chapters are keyed by
    // (the politic map's, as the hall's witness and the board read it), never the location record's. the whole
    // chapter (chapterSheet.js chapterOf) - its band and its Season on the hall
    chapterHere: (faction) => {
      const px = playerTravelPixel();
      const region = (() => { try { return maps.getRegionIndexAt(px.x, px.y); } catch { return null; } })();
      const c = Number.isInteger(region) ? chapterSheet?.chapterOf(faction, region) ?? null : null;
      // AUDIT CHAP5 C1: a hall with a patron has the guild book look at once - the hall's popup asks this first (its shut
      // halls), so the book has its guild before a window's price reads it
      if (c?.patron && cx.guildBook?.stale?.()) cx.guildBook.refresh().catch(() => {});
      return c;
    },
    // CHAP4b: the rank the playing character's seat gives it at a hall of this guild here (the politic region, as the
    // sheet's); and the highest rank DFU's review gives while the Roll holds - 8 and 9 are seats (Chapters-Arc 3.5)
    chapterSeatRank: (faction) => seatRankHere(faction),
    // CHAP5a (Chapters-Arc 9): the hall's roll - its chapter here (the politic region, as the sheet's), its title and
    // lines off the sheet; null offline, for a chapter the sheet does not name, for a hidden guild
    chapterRoll: (faction) => {
      const px = playerTravelPixel();
      const region = (() => { try { return maps.getRegionIndexAt(px.x, px.y); } catch { return null; } })();
      const c = Number.isInteger(region) ? chapterSheet?.chapterOf(faction, region) ?? null : null;
      const title = c ? chapterRollTitle(faction, region) : null;
      return title ? { title, lines: [...chapterRollLines(faction, c), ...chapterSeasonLines(faction, /** @type {number} */ (region), c)] } : null;   // and its Season
    },
    rollPace: (f) => rollPaceOf(rollTracker, f, Math.floor(Date.now() / 1000)),   // ROLL-PACE: a review promotes no further than the Roll's pace since the membership began, nor to a seat; AUDIT CHAP4 C3: from the page's first frame (before the Roll's first word, no promotion)
    // part three (Seats-Arc 9.2): a seat's Hall of Records - whether a town is a seat while the seats are open, and
    // its Chronicle read as a book's window (null where it cannot be read)
    hallOfRecords: {
      here: (mapId) => !!seatHere(mapId),
      read: async (mapId) => {
        const seat = seatHere(mapId);
        if (!seat || !seatBook) return null;
        return hallOfRecordsRead(seat);   // CHAP4d: and the region's chapters' Chronicle; AUDIT CHAP4 C5, C6: the one read, both together
      },
    },
    // A palace seat's palace as its visitor stands in it (the holder's guild hall: Seats-Arc 7.2, "the palace
    // interior is the holder's guild hall"): `{ key, name, member, keeper }` (the holder's guild's name; whether this
    // character is of it, and one of its keepers, hallLaw.js HALL_POWERS.decorate), or null: no seat here, a crown's
    // (its castle is its hall), none held, or the seats shut to this account.
    seatHall: {
      here: (mapId) => {
        const seat = seatHere(mapId);
        const g = seat?.tier === 'palace' ? seat.holder?.guild ?? null : null;
        if (!g?.id) return null;
        const mine = cx.guildBook?.guild ?? null;
        const member = seatHallOf(seat, mine?.id ?? null);
        return { key: seat.key, name: g.name ?? '', member, keeper: member && hallMay(Number(mine?.rank), 'decorate') };
      },
      // CROWN-HALL (7.2: "Crown: the castle is the hall"): a crown seat's castle, as its visitor stands in it - `{ key,
      // name, member, heraldry }` (the holder's guild's name; whether this character is of it; its banner), or null: no
      // crown here, none held, or the seats shut to this account
      crown: (mapId) => {
        const seat = seatHere(mapId);
        const g = seat?.tier === 'crown' ? seat.holder?.guild ?? null : null;
        if (!g?.id) return null;
        return { key: seat.key, name: g.name ?? '', member: seatHallOf(seat, cx.guildBook?.guild?.id ?? null), heraldry: seatBannerOf(seat) };
      },
    },
    homeVendor: { open: (o) => openHomeVendorWindow(o) },   // a trader pressed in its home (worldModes.js openHomeVendor)
    guildHall: {
      info: () => {
        const g = cx.guildBook;
        if (!g) return null;
        // AUDIT GUILD1d A5: a look that moves what a door may offer (the hall's buy) reads the doors again - the plaque's
        // text is kept by the registry's version, and the first hover after boot asked before the guild was known.
        // AUDIT PROF-541 G1: that look's word is the guild book's own now (its onRank, above), whichever look found it
        if (g.stale()) g.refresh().catch(() => {});
        const v = g.guild;
        return v ? { name: v.name, rank: v.rank, hall: !!v.hall, treasury: v.treasury } : null;
      },
      buy: (o) => (cx.guildBook ? cx.guildBook.buyHall(o) : Promise.resolve({ ok: false, error: 'no-guild' })),
      setEntry: (e) => (cx.guildBook ? cx.guildBook.setHallEntry(e) : Promise.resolve({ ok: false, error: 'no-guild' })),
      openStores: () => cx.socialPanel?.openGuild?.('vault') === true,   // the hall's chest is the guild's vault (its Stores a page beside it)
      // GUILD1e: the board standing in the hall - the guild's own notes, its members' (the Notice Board's window, its
      // Guilds tab alone); false where it cannot open (offline, no board book, another window up)
      openBoard: (name) => openGuildBoard(name),
    },
    // WD3 (AUDIT WD3 O1/O2): whether the homes' towns are heard (offline always), and asked again on a claim refused for its town's layout
    homeLayoutsHeard: () => !homeLayoutsOnline || (cx._homeLayoutsApplied && !worldDataPacksMissing().length),
    // AUDIT WD3 B1: online, a town mod of the room's whose pack did not load here - this client's towns are not the room's
    homeTownsMissing: () => homeLayoutsOnline && worldDataPacksMissing().length > 0,
    hearHomeLayouts,
    holdRealmDeed: onlineHomes ? (d) => holdGrantedDeed(d) : null,   // FIELD BUGS an order's house, held by the service
    marks: marksBook,   // MARKS1: the Bank of the Empire's Marks, online
    saveSoon: () => saveSoon.changed(),   // PROF-SAVE: a Marks sale's gold in the Bank's account saved soon
    homeDecor,   // DECOR1c: an online home's placed pieces (null offline - the house's and the ship's are the save's)
    decorCharacter: () => characterIdOf(playerEntity),   // DECOR1d: the character an online home's placements are written as
    // REALM P2.2b: a realm character's home and decor acts move its record's gold on the service, in the act's own batch
    realmAct: realmSession ? (o) => realmGoldAct({ session: realmSession, checkpoint: () => onlineCheckpoint(), ...o }) : null,
    partyNames: () => (cx.social?.others?.() ?? []).map((m) => m.name).filter((n) => typeof n === 'string' && n.length > 0),
    npcSession,   // TK-iv: the questor door on a static-NPC click
    // B4: the dungeon context quicksaves through the same composer
    // this host does - the trio + the bridge ride to it, and a
    // restored quest envelope latches _questStarted here exactly as
    // worldQuickLoad does (initAtGameStart must not re-run over a
    // restored machine).
    talkSave: { mill: rumorMill, tree: topicTree, session: npcSession },
    onQuestRestored: () => { cx._questStarted = true; },
    layoutPinsLoaded: (extras) => applyLayoutPins(extras).catch((e) => console.warn('[layout] pins on a dungeon load:', e?.message ?? e)),   // WD3: a same-dungeon load holds its own save's towns too
    // R1: the discovery store's location key - the SAME string the
    // quest bridge's discoverBuilding uses, so the exterior lockpick
    // anti-grind record and the talk reveals share one namespace.
    discoveryLocationId: () => `${_questLoc()?.regionIndex ?? -1}:${_questLoc()?.name ?? ''}`,
    questBuildingSource,   // AUDIT 63 F49: PlayerGPS.DiscoverBuilding's quest name-override pair (PlayerGPS.cs:945-959)
    // G8 (guilds-8): the DiscoverRandomLocation seam for the guild
    // promotion reveals - candidates are the CURRENT pixel's region
    // (PlayerGPS.CurrentRegion; guild services only run inside town
    // buildings, so the pixel always carries a location). The
    // notebook note (readMapTG/readMapDB %map) - (wave 22):
    // the seam it "pended" is the notebook's own addNote, which wave 4
    // wired 340 lines above this. So the reveal has been happening and
    // the player has had no record of WHICH dungeon was revealed since
    // the day the guild promotions landed.
    // G5: THE TELEPORT DOOR. The guild service asks the host for a
    // travel map already armed for teleportation; only this host has
    // a streaming world to land in, so only this host answers. The
    // window is built here rather than in the interior arm because
    // its whole dependency list - maps, the player pixel, the climate
    // reader - is the world's.
    openTeleportMap,
    // the Fast Travel service's two reads - a driver's or a captain's map (only this host has a world to travel
    // in), and AreEnemiesNearby(false, false), the strict pool the travel map's own door asks
    openImmersiveMap,
    travelEnemiesNearby: () => duelEnemyNear() || areEnemiesNearby([...cityGuards.guards, ...exteriorFoes.foes]) || navalHostileNear(),
    get travelEnemiesText() { return localizedText('cannotTravelWithEnemiesNearby', CANNOT_TRAVEL_ENEMIES_TEXT); },   // L10N3d: read when the box opens
    // G6: the knightly smith's gift needs THIS host's inventory
    // window in choose-one mode - one builder, one dependency list.
    makeInventory: (extra) => (inventoryDoorReady() ? makeInventoryWindow(extra) : null),
    // and the quickslot performers ride down with it, for the same
    // reason - this host owns the use hooks, the entity and the popup
    // channel, so the interior mode borrows the door rather than building a
    // second one. (Its own weapon rig takes the swap's refresh; see
    // worldModes' interiorKeyCtx.)
    quickUse: (n, rig) => quickUse(n, rig),   // the mode's own rig, when it hands one
    quickSwap: (rig) => quickSwap(rig),   // the mode's own rig, when it hands one
    quickOffHand: () => quickOffHand(),
    quickSpell: () => quickSpell(),   // QS6
    // S40: AbortRestForEnemySpawn (:301-304) reaches the rest window
    // in THIS host's overlay slot. In DFU the OnEncounter subscription
    // is on the WINDOW (OnPush :264, OnPop :275), so it follows the
    // window wherever it is mounted - and an outdoor rest is exactly
    // where a quest CreateFoe wave lands beside a sleeping player.
    abortRestForEnemySpawn: () => {
      ambushNight();   // AUDIT REST II P3: the act's night first - a carried night has no window, and a quest box over the window holds this slot
      if (townTalk.overlay?.isRestWindow) townTalk.overlay.abortForEnemySpawn?.();
    },
    // U43: and the other two windows the INTERIOR host answers keys
    // for. Same rule as makeInventory - this host owns the builder and
    // its dependency list; worldModes only chooses the slot.
    makeCharSheet: (doors) => (charSheetDoorReady() ? makeCharSheetWindow(doors) : null),   // (pre-merge) a building's own pack
    makeJournal: (mode) => makeJournalWindow(mode),
    // the SAME two hooks, for worldModes.js's own dungeon-transition
    // delegation (host.partyMembers?.()/host.shareQuest?.() there, forwarded
    // into dungeonContext.js's opts) - so the Chronicle's Share button
    // works while actually standing in a dungeon, not only back outside it.
    partyMembers: () => partyMembersHere(),
    shareQuest: (uid, questName, displayName) => shareQuestWithParty(uid, questName, displayName),
    pageShare: () => pageShareHere(),   // JOURNAL1: a note's Share, delegated the same way into the dungeon's own chronicle
    // The journal's two world questions for the hosts that cannot answer them (is a place on the player's map, and
    // which town is the player in), delegated into the interior's pause and the dungeon's journal the same way. The
    // way there is not delegated: the map opens on the street alone.
    questCanFindPlace: (regionName, name) => canFindPlace(maps, mapDict, regionName, name),
    questLocationName: () => _questLoc()?.name ?? '',
    useMagicItem: (item) => useMagicItem(item),   // UI1: MagicItemPicker's use, through the world host's one seam
    // TR5: the interior hosts dismount through the world host, which
    // owns the motor, the animator and the mount's art together.
    setTransportMode: (mode) => setTransportModeHere(mode),
    horseCart: hccRuntimeOn,   // HCC: the runtime's transition handlers and storage-access word, when the mod is on
    onPreTransition: () => { rememberTransportOf(cx).onDoor(); const n = handOverFoes(); if (n) console.info(`[foes] handed ${n} foe(s) at the door`); doorToken.entering(); },   // AUDIT PSCALE1 NET-3: a door out of the open country hands my foes to the players outside   // DOOR-TOKEN: and the room behind it has its token minted while the place builds
    horseCartSave: () => hccRuntime.getSaveData(),   // AUDIT HCC H3: the record a dungeon save carries (DFU's per-mod slot, whatever the switch says)
    deepCleared: (loc, stops, entry) => livingDeepCleared(loc, stops, entry),   // the stops a company left, at a dungeon's build
    openLivingDiver: (rec) => (livingWorldOn() && rec?.living ? !!cx.livingDivers?.offers(rec, () => cx.modes?.dungeonCtx?.hudSay?.(`${firstNameOf(rec.living.res?.name ?? '')}: "Keep your blade up down here."`)) : false),   // a company below, pressed
    outerCampsSave: () => camps.snapshot(campToRecord),   // AUDIT REST II H6: my camps standing outside, for a dungeon's own save; AUDIT LANDFORMS C1: DFU's frame
    outerCampsLoad: (extras) => standSavedOuterCamps(extras),   // AUDIT REST III A1: and the save's stood again by the dungeon's own load
    horseCartLoad: (rec) => { hccRuntime.handleStartLoad(); upkeep.reset(); if (rec) hccRuntime.restoreSaveData(rec); },   // AUDIT HCC H3: a same-dungeon load's OnStartLoad and RestoreSaveData
    modSaveRecords: () => modSaveRecords(),   // WA1: the records a dungeon save carries beside HCC's
    // (the audit): the same-dungeon load's three doors - SaveLoadManager's OnStartLoad AHEAD of the save's player
    // (:1378, before the restore at :1497: Come Sail Away's StopSailing hands a lent ship back, and after the restore it
    // took the loaded character's own), the records, and OnLoad once the load has landed (:1554 - the boats' visibility)
    modStartLoad: () => { crewAshore.clear(); clearSworn(); if (csaRuntime) csaCall(() => csaRuntime.OnStartLoad()); },   // AUDIT WK-P4: a same-dungeon load lifts the party first too, as worldQuickLoad does (AUDIT CC-A8)
    modSaveLoad: (modData) => { restoreModSaveRecords(modData, csaModLoadFailed); },   // WA1: ...and a same-dungeon load hands back
    modLoaded: () => { if (csaRuntime) csaCall(() => csaRuntime.OnLoad()); },
    // The pause window's journal seams ride into the interior arm: the same expressions the world's own pause hands
    // over, so a pause inside a tavern shows the same rail, separators and timers as one on the road.
    pauseQuestMessages: () => cx.questBridge?.machine.getAllQuestLogMessages() ?? [],
    // the FOURTH copy of the walk, and the one the derived pin
    // in test/systems/quest/questbridge.test.js caught - exterior.js's comment had
    // said "world.js keeps two copies of this walk" and it was right.
    pauseQuestLog: () => cx.questBridge?.questLog() ?? { active: [], finished: [] },
    repairQuests: () => cx.questBridge?.repair?.() ?? null,   // QREPAIR: the interior pause's Settings row, off this host's bridge
    journalClean: () => cx.questBridge?.journalClean ?? null,   // JOURNAL-CLEAN: the Quests tab's remove / clear archive / hide / unhide (scenes/quest/questBridge.js journalClean), for the interior pause
    revealLocation, revealMap: () => useHooks.revealMap(),   // L10N3e: the map item's reveal, for the dungeon's use bag - the one law above
    // the halls' desks - the Company window, this town's Notice Board on a hall's tab, its bounty notices
    openCompany: () => cx.socialPanel?.openGuild?.() === true,
    openHallBoard: (focus) => { const p = playerTravelPixel(); return openNoticeBoard(noticeTownOf(p.x, p.y), [], focus); },
    openBounties: () => { const p = playerTravelPixel(); return cx.bountyHost?.openBoard({ px: p.x, py: p.y, name: noticeTownOf(p.x, p.y)?.name ?? '' }, () => cx.online?.lane === 'go') ?? false; },
    bardStage,   // BARDS' COLLEGE: the performance window plays and sends through it
    scryWhere,   // LOOT19: the guild's scryers read this host's region
    magic, spellsByIndex: () => cx.spellsByIndex,   // M2: the one cast engine + SPELLS.STD ride into the interior arm
    townTalk,   // U23: the interior host borrows FACTION.TXT/TEXT.RSC + the talk seam
    // A5b: the tavern arm needs the host's clock, and leaving one has to
    // hand the street back its own song - the host owns both, so both
    // ride in as closures rather than worldModes reaching for a global.
    voxelfolk: params.has('voxelfolk'),
    foes: !params.has('nofoes'),   // C11: foes are the DEFAULT now (monsters live; ?nofoes for the empty-dungeon dev view)
    playerClass: params.has('class') ? Number(params.get('class')) : undefined,
    playerSpell: params.has('spell') ? Number(params.get('spell')) : undefined,
    playerWeapon: params.get('weapon') ?? undefined,
    paint: params.has('paint'),
    piece: params.has('piece') ? Number(params.get('piece') || 102) || 102 : 0,
    // (Nerd-Garden-Co: "talking to anyone indoors shows the error, outdoors looks normal" - the talk
    // window drew Daggerfall's own "OOPS! Tell Mack NOW" debug face): THE HAND-LISTED BAG IS RETIRED, and this is
    // the SECOND key it cost. The note it replaces recorded the first: `uploadRecordFrame` was left out of the
    // list, arrived as undefined and threw `is not a function` on the first enemy frame in a dungeon entered from
    // this host, "while the standalone ?dungeon scene (which spreads the whole pipeline) was fine". That reading
    // was right and the lesson was not taken - the list stayed. `flatFaceIndex` then went the same way and was
    // WORSE, because nothing threw: worldModes' `staticNpcPortrait` reads it with `?.`, so FLATS.CFG was simply
    // never consulted, both arms of GetPortraitIndexFromStaticNPCBillboard collapsed to -1, and every static NPC
    // in the game kept the record-410 default that is meant to be a last resort. A silent wrong face, everywhere,
    // with the file loaded and in memory the whole time (the CAPTIONS worked, because they close over the host's
    // own `pipeline` variable and never went through this bag at all).
    // So the bag is the pipeline, as `dungeon.js` has always handed it. `arch` and `palette` ride along because
    // `createDataPipeline` takes them as inputs and returns only the palette.
    pipeline: { ...pipeline, arch, palette },   // THE WHOLE PIPELINE, as the standalone ?dungeon scene has always handed it (dungeon.js) - see the note above
    doorTargets: () => buildingDoors.map((e) => ({
      ...e, door: shiftedDoor(e), localDoor: e.door,   // AUDIT 68 S22: the pixel-local door rides the hit - it is the block INSTANCE's, which the world one no longer says
      ...arenaDoorTarget(e),   // the colosseum's stair goes down to the undercroft, never into the castle
    })),
    // THE DOORLESS DUNGEON START - the player's own pixel's
    // location, when it has a dungeon, in the shape a door hit has
    // (what tryEnterDungeon reads: the location, the climate base, the
    // season, the group the exit's candidates are filtered by) and no
    // door. StartDungeonInterior(location)'s input, for the quest
    // teleport into the Mantellan Crux, the cemetery transfer and a new
    // game at a location whose exterior carries no entrance door.
    // WB3b: the court's climate and region - its gate's pixel's (the omen's site, when it is that day's)
    // ARENA2: THE ARENA'S DOORS for the mode machine - the Herald's choice, the bout's 1 HP floor on my blows taken in
    // the instance, the duel's law while my bout stands, and where the way out of the instance lands (before the
    // Herald, facing the market)
    arenaHerald: () => arenaHerald(),
    arenaRecruiter: (role) => arenaGate.recruiter(role),   // ARENA3: the Red and Blue Banners' recruiters
    arenaBookmaker: () => arenaGate.bookmaker(),   // ARENA3: the bookmaker's stall
    makeArenaWindow: (page) => arenaGate.windowOverlay(cx.arenaOnline?.inSession?.() ? 'bouts' : page),   // ARENA3: the Arena window for another mode's slot (an interior's, a dungeon's); ARENA6: in a private session, its card's page
    arenaJoined: () => arenaGate.joined() || !!cx.arenaOnline?.inSession?.(),   // ARENA4b: online the account's banner, offline the save's; ARENA6: or a private session stood in (its host runs it from the window)
    arenaHall: () => arenaGate.hall(),   // ARENA4b: the Keeper of the Hall reads the realm's wall online
    arenaHallPlaques: () => arenaGate.plaques(),   // ARENA5: the names on the Hall's plaque wall (the save's, online the realm's)
    // ARENA-FIX 4: the training pit's practice bout (the Pit Master's choice, scenes/worldModes.js) - a sparring fighter
    // of my tier on the pit's stage; refused while a bout of mine stands
    arenaPractice: () => {
      if (arenaBouts.holds() || arenaBouts.pending()) return false;
      arenaBouts.ask({ where: 'pit', kind: 'practice', next: practiceBout(playerEntity.arenaLadder) });
      return true;
    },
    arenaBusy: () => arenaBouts.holds() || !!arenaBouts.pending(),
    arenaPlayerSpare: () => arenaBouts.playerSpare(),
    arenaHolds: () => arenaBouts.holds(),
    arenaFloorBanners: () => arenaBouts.floorBanners(), drawSky: (yaw, pitch, fov, aspect, vp) => { sky.draw(yaw, pitch, fov, aspect, vp); renderer.markForeignPass(); },   // ARENA5: the banners the floor's instance hangs for the bout asked; HOTFIX 1003l: the sky over the arena's floor (its programs ran behind the renderer's shadows)
    arenaLanding: () => {
      const at = arenaHeraldAt();
      if (!at) return null;
      const x = at[0], z = at[2] + 2.5;
      const y = heightAt(x, z);
      return Number.isFinite(y) ? { pos: [x, y, z], normal: [0, 0, 1] } : null;
    },
    arenaCity: () => { try { return maps.getLocation(ARENA_REGION, ARENA_LOCATION); } catch { return null; } },
    gateArenaSite: (g) => {
      const ci = maps.getClimateIndex(g.px, g.py);
      const climateType = getWorldClimateSettings(ci).climateType;
      const site = gateOmen?.current?.()?.site;
      const mine = site?.day === g.day;
      return { climateBase: climateType, season: INTERIOR_SEASON, climate: { worldClimate: ci, climateType }, regionIndex: mine ? site.region : -1, regionName: mine ? site.regionName : '' };
    },
    gateLanding: (g) => gateLandingFor(g, { pixelTranslation: (px, py) => state.pixelTranslation(px, py), heightAt: (x, z) => heightAt(x, z) }),   // WB3b: the way home, before the gate
    dungeonStartSite: () => {
      const p = playerTravelPixel();
      const key = `${p.x},${p.y}`;
      const dfLocation = locationIndex.get(key) ?? null;
      if (!dfLocation?.hasDungeon) return null;
      return { dfLocation, climateBase: getWorldClimateSettings(maps.getClimateIndex(p.x, p.y)).climateType, season: INTERIOR_SEASON, group: key, door: null, dfBlock: null, recordIndex: -1 };
    },
    // WORLD-HOVER: the token that says whether the list above is still
    // the one it was. See `doorGeneration`'s own note for why this
    // host has one and the fixed city does not.
    doorGeneration: () => cx.doorGeneration,
    // IS1: the save composer's doors for the interior mode's pause and
    // F9/F11 (GameManager.cs:570-586 dispatches the quick keys
    // scene-free). THE FOUR HOSTS: world.js hands its ONE composer in
    // here and worldModes' interior arm consumes it;
    // dungeonContext.js keeps its own composer (no buildings there);
    // exterior.js builds no save doors (the probe host).
    // `saveName` forwards through (default QuickSave,
    // same as every existing caller that hands none) so worldModes'
    // quickSaveNow can also update a character's AutoSave slot on the
    // way out, not only QuickSave - see its own header.
    quickSave: (saveName, opts) => worldQuickSave(saveName, opts),
    loadRebuilds: (snap) => cx.ohAbyss?.loadRebuilds(snap?.modData?.[OCEAN_HOLES_VENDOR] ?? null) ?? false,   // AUDIT OH-F B2
    loadSave: (key) => worldQuickLoad(key != null ? { key } : {}),   // the dungeon's own load door hands a save from another place here (dungeonContext.js quickLoad)
    quickLoad: () => worldQuickLoad(),
    relock: () => requestLook(canvas),   // MAC1: the interior arm's pause door relocks through this host's canvas
    // the building host's own reflection of the same
    // signal the exterior pause hooks pass (`online`, the live
    // session - see worldQuickLoad's own header), so its interior
    // pause menu greys the Load pane the same way - see
    // worldModes.js's togglePause for the door itself.
    loadingPrevented: () => !!cx.online,
    timers: timersSource,   // TIMERS1: forwarded to a building's and a dungeon's pause face
    post: postSource,   // SERVER-POST: and the mailbox's box
    reports: reportsSource,   // and the report desk
    playerName: () => playerEntity.name, playerId: () => playerEntity.characterId ?? null,
    saveAs: (saveName) => worldQuickSave(saveName),
    loadKey: (key) => worldQuickLoad({ key }),
    // RMBLayout's exterior StaticNPCs, shifted through the live floating-origin translation exactly as shiftedDoor
    // does, because the activation ray works in world space (PlayerActivate.ActivateStaticNPC :741-767).
    npcTargets: () => {
      const out = [];
      for (const p of built.values()) {
        if (!p.npcs?.length) continue;
        const t = state.pixelTranslation(p.px, p.py);
        // E3: a person the quest machine's away arm deactivated is not
        // a target - SetActive(false) takes the BoxCollider with the
        // billboard, so DFU's ray meets nothing there either.
        for (const pn of p.npcs) {
          if (!pn.active) continue;
          out.push({ ...pn, x: pn.x + t[0], y: pn.y + t[1], z: pn.z + t[2] });
        }
      }
      return out;
    },
    // The bulletin boards, through the same live floating-origin translation the street NPCs ride: DFU's own hit is a
    // world-space raycast (PlayerActivate.cs:314, :393-398), so the box has to be in the frame the ray is cast in.
    // pickActivatable takes {min,max}; the pixel keeps the 6-array the culling box uses.
    /** a graveyard's headstones, through the same live floating-origin translation the boards ride. */
    graveTargets: () => {
      const out = [];
      for (const p of built.values()) {
        if (!p.graves?.length) continue;
        const t = state.pixelTranslation(p.px, p.py);
        for (const g of p.graves) out.push({ min: [g.box[0] + t[0], g.box[1] + t[1], g.box[2] + t[2]], max: [g.box[3] + t[0], g.box[4] + t[1], g.box[5] + t[2]], loc: `g${p.px},${p.py}`, key: String(g.n) });
      }
      return out;
    },
    activateGrave: (g, mode) => activateGrave(g, mode),   // SEARCH1
    lampClaim: _accountLamp ? () => _accountLamp.claim() : undefined,   // II: a lamp keeper spoken to - I Love Lamp, the account's
    lampAccount: _accountLamp ? () => _accountLamp.account() : undefined,   // AUDIT FIVE-ASKS D2: whose it is - another sign-in asks afresh
    monumentTargets: () => cx.lefay?.targets() ?? [],   // the monument to Julian LeFay, in the street's one ray
    activateMonument: (key, mode, verb) => cx.lefay?.activate(key, mode, verb) ?? false,   // read it, or throw it a flower
    yardTargets: () => cx.merchantYards?.targets() ?? [],   // the yards' keepers, signs, horses and wagons on show, in the street's one ray
    activateYard: (key, mode, verb) => cx.merchantYards?.activate(key, mode, verb) ?? false,   // buy from a yard, or sell to it
    portTargets: () => cx.portHost?.targets() ?? [],   // SHIPYARDS: the shipyards' people, boards and hulls, the lighthouses' keeper, door, hatch and lamp, in the street's one ray
    activatePort: (key, mode, verb) => cx.portHost?.activate(key, mode, verb) ?? false,   // SHIPYARDS: the shipmaster's window on its page, the crew hall's, the tower's stair
    boardTargets: () => {
      const out = [];
      for (const p of built.values()) {
        if (!p.boards?.length) continue;
        const t = state.pixelTranslation(p.px, p.py);
        // BOUNTY1: half the town's boards post its bounties - every client picks the same half (questBoardIndices)
        const bountyAt = p.location ? boardSplitOf(p) : new Set();
        const noticeTown = noticeBook && p.location ? noticeTownOf(p.px, p.py, bountyAt.size > 0) : null;
        p.boards.forEach((b, i) => {
          out.push({
            min: [b.box[0] + t[0], b.box[1] + t[1], b.box[2] + t[2]],
            max: [b.box[3] + t[0], b.box[4] + t[1], b.box[5] + t[2]],
            ...(bountyAt.has(i) ? { bounty: { px: p.px, py: p.py, name: p.location } } : {}),
            // Every other board of a town is its Notice Board online, keyed by the town's map id (its
            // MapTableData.MapId, unsigned: regionHubs' key), with whether a bounty board stands in the same town;
            // every board the bounty board did not take again is named on hover while open.
            ...(!bountyAt.has(i) && noticeTown ? { notice: noticeTown, named: noticeBook.open === true } : {}),
          });
        });
      }
      return out;
    },
    /** AUDIT 64 F11: the StaticBuildings of every built pixel, shifted
     *  through the LIVE floating-origin translation the boards and
     *  street NPCs ride - DFU's hit test consumes a world-space
     *  raycast's point (PlayerActivate.cs:314, :343). The pixel key and
     *  the pixel-local matrix ride along, because the identity lookup
     *  (buildingDataForDoor) works in the pixel's own location frame. */
    buildingTargets: () => {
      const out = [];
      for (const p of built.values()) {
        if (!p.buildings?.length) continue;
        const t = state.pixelTranslation(p.px, p.py);
        for (const bl of p.buildings) {
          out.push({
            ...bl, pixelKey: `${p.px},${p.py}`,
            aabb: {
              min: [bl.aabb.min[0] + t[0], bl.aabb.min[1] + t[1], bl.aabb.min[2] + t[2]],
              max: [bl.aabb.max[0] + t[0], bl.aabb.max[1] + t[1], bl.aabb.max[2] + t[2]],
            },
          });
        }
      }
      return out;
    },
    // ActivateBulletinBoard's news (:716) - the mill's SIGN face,
    // ported at TK-i and until now called by nothing.
    bulletinBoardNews: () => rumorMill.getNewsOrRumorsForBulletinBoard(),
    openBountyBoard: (town) => cx.bountyHost?.openBoard(town, () => cx.online?.lane === 'go') ?? false,   // BOUNTY1: a bounty board's press
    openNoticeBoard: (town, rumour) => openNoticeBoard(town, rumour),   // NOTICE1: a rumour board's press, online
    baseCollider: () => collider,
    // E2: one entered door -> its merged building identity. Door
    // positions resolve in the pixel's LOCATION frame (the raw
    // buildingDoors matrix is pixel-local; strip the location
    // origin); the name matches the directory only while the topics
    // pixel is the door's pixel (else '' - the window shows Shelves).
    buildingDataForDoor: (hit) => {
      if (!hit?.pixelKey) return null;
      const dfLoc = locationIndex.get(hit.pixelKey);
      const p = built.get(hit.pixelKey);
      if (!dfLoc || !p?.locBlocks || !p.locOrigin) return null;
      // AUDIT 64 F11 (review round): a STATIC-BUILDING hit already
      // carries its own PIXEL-LOCAL matrix, so it must not be re-read
      // off buildingDoors - that lookup matches on the BLOCKS.BSA
      // record and would answer with the first cell holding this block
      // name, while DFU's key is per block INSTANCE
      // (`MakeBuildingKey((byte)layoutX, (byte)layoutY, (byte)recordCount)`,
      // RMBLayout.cs:888). AUDIT 68 S22: nor a door hit, which carries its
      // pixel-local door (`localDoor`) - repeated cells share one parse,
      // so the lookup sent the second copy's door into the first's shop.
      const m = (hit.pixelLocal ? hit.door : hit.localDoor).matrix;
      setLastLocationKeyTo(dfLoc.regionIndex, dfLoc.locationIndex ?? 0);   // AUDIT-RR2 G13: "Ensure building variant checks use this location" (PlayerEnterExit.cs:695-696) - a streamed neighbour may have left the key on itself
      const d = buildingDataForDoor(dfLoc.exterior.buildings, p.locBlocks, {
        dfBlock: hit.dfBlock, recordIndex: hit.recordIndex,
        position: [m[12] - p.locOrigin[0], m[13] - p.locOrigin[1], m[14] - p.locOrigin[2]],
      }, { locationIndex: dfLoc.locationIndex ?? 0 });
      if (!d) return null;
      return { ...d, regionIndex: dfLoc.regionIndex, townMapId: (dfLoc.mapTableData?.mapId ?? 0) >>> 0, townBlocks: homeTownBlocks(dfLoc), name: townTalk.directory.find((e) => e.buildingKey === d.buildingKey)?.name ?? '' };   // HOME1: the town the DOOR is in keys its home, not the one under the player; HOME-PRICE: and its size prices it
    },
  };
}
