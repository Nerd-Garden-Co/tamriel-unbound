#!/usr/bin/env node
// QV0 (DIRECTIVE 24, 2026-11-27): EVERY SHIPPED QUEST, RUN HEADLESS THROUGH THE ONLINE PATH BY TWO CLIENTS. A owns the
// quest on a real-ARENA2 world seam (MAPS.BSA, BLOCKS.BSA, faction.txt - the same site law the game lays sites by), shares
// it to B over a relay stub that speaks the wire's own quest frame (net/wire.js validQuestFrame, QUEST_FRAME_MAX), and
// walks every task by satisfying its trigger conditions through the resources' own doors (setPlayerClicked, incrementKills,
// setInjured, the world seam's position, the entity's stats) - never a hand-written step list per quest: the walker reads
// each untriggered task's trigger actions and knows one satisfier per ACTION TYPE. Mid-quest A relogs (clearState +
// restoreSaveData, the bridge's own restore) and the walk goes on. Every hook a quest writes the world through is logged
// as a ledger write. The run writes review/quest-online-validation.{json,md}.
//
//   ARENA2_PATH=<arena2> node tools/questOnlineValidate.mjs [--pack dfu|foraging|rr|wa|starts|questlines]... [--quest NAME]...
//                                                         [--limit N] [--out <dir>] [--quiet] [--no-mods] [--no-chain] [--no-branches]
//                                                         [--with <replacer pack>]... [--without <pack>]...
// MB-Q4: the vanilla replacers read as the pack door reads them (a same-named quest over DFU's, a Tables/QuestList-Classic
// over the shipped list): main-quest-definitive by its default, the exclusive pair (rebalanced-vanilla-quests /
// unleveled-quests, both default off) only when `--with` names one; `--without main-quest-definitive` runs DFU's own.
// QV3: the main quest runs as ONE thread (validateChain, a chain row per script); every choice branch a quest puts to the
// player is walked once more each (walkBranches); the vendored mods' own locations are on the door (Roleplay Realism's fort).
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { MapsFile } from '../src/formats/mapsFile.js';
import { BlocksFile } from '../src/formats/blocksFile.js';
import { FactionFile, FACTION_TYPES } from '../src/formats/factionFile.js';
import { createFactionRep } from '../src/systems/faction/factionRep.js';
import { getPeopleOfCurrentRegion, getCourtOfCurrentRegion } from '../src/systems/talk/talk.js';
import { loadQuestTables, addIntoQuestTables } from '../src/systems/quest/tables.js';
import { QuestMachine } from '../src/systems/quest/machine.js';
import { QuestListsManager, registerQuestList, _resetQuestLists } from '../src/systems/quest/questLists.js';
import { SITE_TYPES, Scopes } from '../src/systems/quest/place.js';
import { PLAYED_STEP_MAX_SECONDS } from '../src/systems/quest/clock.js';
import { prepareQuestShare, prepareShareData, receiveSharedQuest, shareSignature, shareEnvelopeOf, QUEST_SHARE_MAX_BYTES } from '../src/systems/quest/questShare.js';
import { validQuestFrame, QUEST_FRAME_MAX } from '../src/net/wire.js';
import { mintQuestFoeWave } from '../src/scenes/quest/questFoeHost.js';
import { questActionsExtensionTemplates } from '../src/systems/quest/questActionsExtension.js';
import { wireQuestlines } from '../src/systems/questlines/qlWire.js';   // QV2: the questlines over each client's machine (stamp, acts, ask, claims)
import { lineStepOf } from '../src/systems/questlines/qlLines.js';
import { qlActKey } from '../src/systems/questlines/qlActions.js';
import { qlClaimOf } from '../src/net/questlineClaims.js';
import { LeaveShip, WA_QUEST_LIST } from '../src/systems/warmAshesShips.js';
import { FORAGING_QUEST_LIST, applyForageFix } from '../src/systems/foraging/foragingLaw.js';
import { RR_QUEST_LIST, RR_PLACES_TABLE, RR_FACTIONS_TABLE, RR_CUSTOM_FACTIONS } from '../src/systems/roleplayRealism/rrQuestLine.js';
import { registerCustomFaction } from '../src/formats/factionFile.js';
import { defaultActionTemplates } from '../src/systems/quest/actions.js';
import { globalVarsTable } from '../src/systems/quest/tables.js';
import { applyQuestPatches, headerKeyed } from '../src/systems/quest/questPatches.js';
import { GUILDS, membershipKey } from '../src/systems/guild/guilds.js';
import { GUILD_FACTION_IDS, DIVINES, ORDERS } from '../src/systems/guild/guildFactions.js';
import { WEATHER_TYPES } from '../src/world/weather.js';
import { LOCATION_TYPES } from '../src/formats/mapsFile.js';
import { getInnerSymbolName } from '../src/systems/quest/symbol.js';
import { ITEM_GROUPS } from '../src/characters/equipRules.js';
import { stringHash } from '../src/formats/netRuntime.js';
import { storylineMain } from './questStorylineValidate.mjs';   // QV4 (DIRECTIVE 27): `--storyline <line|all|folder>` - a whole line, step by step, rewards on both copies, offers reachable
import { isMainQuestName } from '../src/systems/quest/questLists.js';
import { registerWorldDataAsset, installWorldDataReplacement, bindWorldDataBlocks, latchWorldDataDoor, quietLocationOverrides } from '../src/formats/worldData/worldDataReplacement.js';
import { setValue } from '../src/systems/settings/settings.js';
import '../src/systems/starts/startPlaces.js';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const stripBom = (s) => s.replace(/^﻿/, '');
const rd = (p) => stripBom(readFileSync(p, 'utf8'));

export const PACKS = Object.freeze({
  dfu: { dir: 'vendor/dfu-quests/Quests', patch: applyQuestPatches },
  'main-quest-definitive': { dir: 'vendor/main-quest-definitive/Quests', patch: applyQuestPatches, replacer: true },
  'rebalanced-vanilla-quests': { dir: 'vendor/rebalanced-vanilla-quests/Quests', tables: 'vendor/rebalanced-vanilla-quests/Tables', patch: applyQuestPatches, replacer: true, off: true },
  'unleveled-quests': { dir: 'vendor/unleveled-quests/Quests', tables: 'vendor/unleveled-quests/Tables', patch: applyQuestPatches, replacer: true, off: true },
  foraging: { dir: 'vendor/foraging/Quests', patch: applyForageFix, list: FORAGING_QUEST_LIST },
  rr: { dir: 'vendor/roleplay-realism/Quests', list: RR_QUEST_LIST },
  wa: { dir: 'vendor/warm-ashes-ships/Quests', list: WA_QUEST_LIST },
  starts: { dir: 'src/systems/starts/quests' },
  questlines: { dir: 'src/systems/questlines/quests' },
});

/** Every quest source the shipped packs carry, patched as scenes/quest/questData.js reads them, plus the list tables. */
export function loadCorpus({ with: on = [], without = [] } = {}) {
  const tables = {};
  for (const f of readdirSync(join(ROOT, 'vendor/dfu-quests/Tables'))) if (f.endsWith('.txt')) tables[f.slice(0, -4)] = rd(join(ROOT, 'vendor/dfu-quests/Tables', f));
  const quests = new Map();
  for (const [pack, spec] of Object.entries(PACKS)) {
    if ((spec.off && !on.includes(pack)) || without.includes(pack)) continue;
    if (spec.tables) for (const f of readdirSync(join(ROOT, spec.tables)).filter((n) => n.startsWith('QuestList-') && n.endsWith('.txt')).sort()) tables[f.slice(0, -4)] = rd(join(ROOT, spec.tables, f));
    for (const f of readdirSync(join(ROOT, spec.dir)).filter((n) => n.endsWith('.txt')).sort()) {
      const name = f.slice(0, -4);
      let text = rd(join(ROOT, spec.dir, f));
      if (name.startsWith('QuestList-')) { tables[name] = text; continue; }
      if (spec.patch) { try { text = spec.patch(name, text); } catch { /* loaded as shipped, as questData.js does */ } }
      quests.set(name, { pack, lines: headerKeyed(name, text).split(/\r?\n/) });   // QV3: the header is the key, as questData.js reads it
    }
  }
  addIntoQuestTables({ places: [...RR_PLACES_TABLE], factions: [...RR_FACTIONS_TABLE] });
  for (const f of RR_CUSTOM_FACTIONS) registerCustomFaction(f.id, f);   // QV3: the mod's three people (rrInstall.js) - every client's faction store takes them (createFactionRep)
  loadQuestTables(tables);
  _resetQuestLists();
  for (const list of [FORAGING_QUEST_LIST, WA_QUEST_LIST, RR_QUEST_LIST]) registerQuestList(list, () => true);
  const corpus = {
    quests,
    readListTable: (name) => tables[`QuestList-${name}`] ?? null,
    getQuestSourceLines: (name) => quests.get(name)?.lines ?? null,
  };
  corpus.worldGlobals = worldSetGlobals(corpus);
  return corpus;
}

/** QV3: THE GLOBALS NO SCRIPT SETS ARE THE WORLD'S. A global-linked task (`FinishedMantellanCrux _S.01_`) is set by a script
 *  through a trigger condition of its own, or a `start task` / `setvar` naming it; a global no script in the corpus can
 *  set that way is set by a dungeon's action record (world/actionSystem.js SetGlobalVar 0x1f, the Mantellan Crux's and
 *  Lysandus's tomb's), which the quest walk never reaches. Answers their ids; the walker sets each as the action does. */
export function worldSetGlobals(corpus) {
  const table = globalVarsTable();
  const triggers = defaultActionTemplates().filter((t) => t.isTriggerCondition);
  const headed = new Set(), scripted = new Set();
  for (const { lines } of corpus.quests.values()) {
    let link = -1;
    for (const raw of lines) {
      const line = raw.replace(/\r$/, '');
      if (!/^\s/.test(line) && line.trim()) {
        const h = /^([A-Za-z0-9_.]+) (_[A-Za-z0-9_.]+_)\s*$/.exec(line);
        link = h && table.hasValue(h[1]) ? parseInt(table.getValue('id', h[1])) : -1;
        if (link !== -1) headed.add(link);
        continue;
      }
      const body = line.trim();
      if (!body || body.startsWith('--')) continue;
      if (link !== -1 && triggers.some((t) => t.test(body))) scripted.add(link);
      const named = /^(?:start task|setvar) (_[A-Za-z0-9_.]+_)/.exec(body);
      if (named) {
        for (const other of lines) { const h = /^([A-Za-z0-9_.]+) (_[A-Za-z0-9_.]+_)\s*$/.exec(other.replace(/\r$/, '')); if (h && h[2] === named[1] && table.hasValue(h[1])) scripted.add(parseInt(table.getValue('id', h[1]))); }
      }
    }
  }
  return new Set([...headed].filter((id) => !scripted.has(id)));
}

const ARENA2_FILES = ['MAPS.BSA', 'BLOCKS.BSA', 'CLIMATE.PAK', 'POLITIC.PAK', 'faction.txt'];
export const arena2Path = () => process.env.ARENA2_PATH ?? null;
export const haveArena2 = (dir = arena2Path()) => !!dir && ARENA2_FILES.every((f) => existsSync(join(dir, f)));

// QV3 (DIRECTIVE 24): a vendored mod's own world data on the door - Roleplay Realism's Northrock Fort (the new location of
// region 16, its block, the armorer's shop variant; vendor/roleplay-realism/WorldData), served as scenes/modWorldData.js
// serves them with the mod on. RRMSTARM1's Place 29600 is that fort: with the door shut the parse found no such location.
// The town packs stay off - every other site is laid on the classic towns, as the runs before.
const RR_WORLD_DATA = ['locationnew-RRfort01-16.json', 'RRFORT01.RMB.json', 'ARMRAM03.RMB-765-building14_master.json'];
function openModWorldData(blocks) {
  setValue('Enhancements', 'AssetInjection', 'True');
  for (const n of RR_WORLD_DATA) registerWorldDataAsset(n, JSON.parse(rd(join(ROOT, 'vendor/roleplay-realism/WorldData', n))), () => true, { vendor: 'roleplay-realism' });
  installWorldDataReplacement(); bindWorldDataBlocks(blocks); latchWorldDataDoor(); quietLocationOverrides(true);
}

/** The player's own world: MAPS.BSA, BLOCKS.BSA and faction.txt, read once and shared by every client. `mods` lays the
 *  vendored mods' own locations (openModWorldData) before the map is read. */
export function openRig(dir = arena2Path(), { mods = false } = {}) {
  if (!haveArena2(dir)) throw new Error(`ARENA2_PATH must name ${ARENA2_FILES.join(', ')}`);
  const bytes = (f) => new Uint8Array(readFileSync(join(dir, f)));
  const blocks = new BlocksFile(); blocks.load(bytes('BLOCKS.BSA'));
  if (mods) openModWorldData(blocks);
  const maps = new MapsFile(); maps.load(bytes('MAPS.BSA'), bytes('CLIMATE.PAK'), bytes('POLITIC.PAK'));
  const factions = new FactionFile(); factions.load(bytes('faction.txt'));
  const home = maps.getLocationByName('Daggerfall', 'Daggerfall');
  if (!home?.loaded) throw new Error('MAPS.BSA names no Daggerfall city');
  return { maps, blocks, factionDict: factions.factionDict, home, worldGlobals: dungeonSetGlobals(blocks) };
}

/** QV3: THE GLOBALS THE DUNGEONS SET. A dungeon block's action record with flag 0x1f (DaggerfallAction.SetGlobalVar: "global
 *  variable index stored in action axis value"; world/actionSystem.js, dungeonContext.js setGlobalVar) sets one of the 64
 *  globals when the player reaches it - the Mantellan Crux's (36 FinishedMantellanCrux, S0000005.RDB) and Lysandus's
 *  tomb's (43 LysandusSatisfied, S0000140.RDB) - and no script sets those (worldSetGlobals agrees). The walk never enters a
 *  dungeon's rooms, so it sets each as the record does when the quest standing on it is live. Answers id -> block. */
export function dungeonSetGlobals(blocks) {
  const out = new Map();
  for (let i = 0; i < blocks.count; i++) {
    const name = blocks.getBlockName(i);
    if (!/\.RDB$/i.test(name)) continue;
    for (const root of blocks.getBlock(i)?.rdbBlock?.objectRootList ?? []) {
      for (const o of root?.rdbObjects ?? []) {
        const a = o?.resources?.modelResource?.actionResource;
        if (a && a.flags === 0x1f && !out.has(a.axis)) out.set(a.axis, name);
      }
    }
  }
  return out;
}

const DAY = 86400;
const START_SECONDS = 10 * 3600;   // 10:00 of day 0 - a town hour, inside GivePc's daytime window
const CLIMATES = [223, 224, 225, 226, 227, 228, 229, 230, 231, 232];

/** One simulated client: its own world seam position, clock, pack and the machine over them. `online` is the shared clock.
 *  QV3: `plan` answers the k-th choice the quest puts to the player (a prompt's yes/no, a promptmulti's button, an ask's
 *  choice) by index - the default walks yes / the first; `state.choices` records every choice point met and its arity. */
export function makeClient(rig, corpus, id, { online = true, plan = [] } = {}) {
  const store = createFactionRep(rig.factionDict);
  const state = { loc: rig.home, inside: null, inRect: true, now: START_SECONDS, sky: START_SECONDS, weather: 'sunny', climate: 231, level: 10, gold: 100000,
    items: [], writes: [], popups: 0, prompts: 0, spawned: 0, standing: new Set(), plan, choices: [] };
  const answer = (kind, n) => { const i = Math.min(Math.max(0, state.plan[state.prompts] | 0), Math.max(0, n - 1)); state.choices.push({ kind, n, at: i }); state.prompts++; return i; };
  const entity = { level: 10, stats: { strength: 50, intelligence: 50, willpower: 50, agility: 50, endurance: 50, personality: 50, speed: 50, luck: 50 },
    skills: new Array(40).fill(30), skillOverrides: {}, items: state.items, wagonItems: [], activeEffects: [], gender: 'male', houses: [] };
  const write = (kind, ...args) => state.writes.push([kind, ...args.map((a) => (a && typeof a === 'object' ? (a.name ?? a.questName ?? '[obj]') : a))]);
  const atLocation = () => state.loc?.loaded ? state.loc : { loaded: false };
  const world = {
    maps: rig.maps, getBlock: (name) => rig.blocks.getBlockByName(name),
    currentLocation: atLocation, currentRegionIndex: () => state.loc?.regionIndex ?? 17, currentLocationIndex: () => state.loc?.locationIndex ?? -1,
    currentRegionName: () => rig.maps.getRegion(state.loc?.regionIndex ?? 17)?.name ?? '', currentRegionRace: () => 3,
    isPlayerInLocationRect: () => state.inRect && !!state.loc?.loaded, playerInside: () => state.inside,
    playerPixel: () => ({ x: state.loc?.mapPixelX ?? 100, y: state.loc?.mapPixelY ?? 100 }),
    isHouseOwned: () => false, isPlayerHome: () => false, buildingNameOpts: () => ({}),
    getFactionData: (fid) => store.dict.get(fid) ?? null, findFactionsOfType: (type) => [...store.dict.values()].filter((f) => f.type === type),
    currentRegionPeople: () => getPeopleOfCurrentRegion(store.dict, state.loc?.regionIndex ?? 17)?.id ?? -1,
    currentRegionCourt: () => getCourtOfCurrentRegion(store.dict, state.loc?.regionIndex ?? 17)?.id ?? -1,
    currentRegionFaction: () => [...store.dict.values()].find((f) => f.type === FACTION_TYPES.Province && f.region === (state.loc?.regionIndex ?? 17))?.id ?? -1,
    currentRegionVampireClan: () => -1, playerVampireClan: () => -1, flatCaption: () => null,
    discoverLocation: () => {}, addNote: (t) => write('note', t), addNoteTokens: () => write('note'),
    currentWeatherKey: () => state.weather, currentClimateIndex: () => state.climate,
    getClassicSpellEffects: () => [{ type: 1, subType: 0 }], spellHasMatchForClassicEffect: () => true,
    createFoeGameObjects: (foe, count) => { state.spawned += count; return mintQuestFoeWave(machine, foe, count); },
    tryPlaceFoe: () => true, foeKeptOff: () => false, raiseOnEncounterEvent: () => {},
    respawnPlayerAtSite: (place) => travel(state, rig, place), setPlayerScenePosition: () => {}, isRespawning: () => false,
    startSiteLocation: () => firstDungeonOf(rig, state.loc?.regionIndex ?? 17),
    mountCurrentSiteQuestResources: () => {}, staticNpcQuestBehaviours: () => [], showClocksAsCountdown: () => false,
  };
  const machine = new QuestMachine({
    world, nowSeconds: () => state.now, skySeconds: () => state.sky, worldSeconds: () => state.now, raisedSeconds: () => null,
    sharedClock: () => online, partySize: () => 2, questClockStepMax: () => (online ? PLAYED_STEP_MAX_SECONDS : Infinity),
    playerLevel: () => state.level, playerGender: () => 'male', playerName: () => id, playerRaceName: () => 'Breton', playerEntity: entity,
    getTotalGold: () => state.gold, getGoldPieces: () => state.gold, deductGold: (n) => { state.gold -= n; write('gold', -n); },
    deductGoldPieces: (n) => { state.gold -= n; write('gold', -n); }, addGold: (n) => { state.gold += n; write('gold', n); },
    isPlayerInTown: () => !state.inside && !!state.loc?.loaded, ownMinutes: () => state.now / 60,
    showPopup: () => { state.popups++; }, showPrompt: (_q, _m, respond) => { respond(answer('prompt', 2) === 0); },
    showPromptMulti: (_q, _m, buttons, respond) => { respond(buttons?.[answer('promptmulti', buttons?.length ?? 1)] ?? 1); },
    changeReputation: (fid, n) => write('reputation', fid, n), changeLegalRep: (n) => write('legalRep', n), setPlayerCrime: (c) => write('crime', c),
    giveItemToPlayer: (it) => { state.items.push(it); write('itemGive', it?.name); }, removeItemFromPlayer: (it) => { const i = state.items.indexOf(it); if (i >= 0) state.items.splice(i, 1); write('itemTake', it?.name); },
    playerHasItem: (it) => state.items.includes(it), carriesQuestItem: (res) => state.items.some((it) => it?.questItem && it.questUID === res.parentQuest?.uid && it.questSymbol?.name === res.symbol?.name),
    releaseQuestItem: () => {}, makeHeldQuestItemsPermanent: () => write('itemPermanent'), offerReward: (_q, it) => write('reward', it?.name),
    raiseTime: (s) => { state.now += s; state.sky += s; write('raiseTime', s); }, waitOnline: (s) => write('waitOnline', s),
    makePcDiseased: (d) => write('disease', d), cureDisease: (d) => write('cure', d), endVampirism: () => write('endVampirism'), endLycanthropy: () => write('endLycanthropy'),
    spawnCityGuards: () => write('guards'), makeEnemiesHostile: () => write('hostile'), clearEnemies: () => write('clearEnemies'),
    getReputation: () => 100, getGuild: () => null, regionPriceAdjustment: () => 0,
    playSound: () => {}, playSong: () => {}, playVideo: (n) => write('video', n), addHUDText: () => {},
    dialogLink: () => {}, addDialog: () => {}, addQuestRumor: () => {}, addProgressRumor: () => {}, addQuestorPostMessage: () => {},
    removeProgressRumors: () => {}, removeQuestorPostMessage: () => {}, removeQuestRumors: () => {}, removeQuestInfoTopics: () => {},
    addFace: () => write('face'), dropFace: () => {}, addFinishedQuest: () => {}, forceTopicListsUpdate: () => {}, undiscoverBuilding: () => {},
    questFoeInstances: () => [], questFoeKilled: () => {}, addQuestTopics: () => {},
    getQuestSourceLines: corpus.getQuestSourceLines,
  });
  machine.registerAction(new LeaveShip(null));
  for (const t of questActionsExtensionTemplates()) machine.registerAction(t);
  const client = { id, rig, state, entity, world, machine, memberships: {}, store, online, relay: null, questlines: null, worldGlobals: rig.worldGlobals ?? new Map() };
  // QV2: the questlines wired as the bridge wires them - the ask answered with its first choice (the branch walked once,
  // as a prompt's yes), a foe standing where the walker says (`ql gone`), the claims through the relay stub's door
  client.questlines = wireQuestlines(machine, {
    showChoice: (_q, _m, choices, respond) => { respond(choices.length ? answer('ask', choices.length) : null); },
    questFoeStands: (q, foe) => state.standing.has(`${q.uid}|${foe?.symbol?.name}`),
    claim: (body) => Promise.resolve(client.relay ? client.relay.claim(client, body) : { ok: false, error: 'offline' }),
    level: () => state.level, on: () => true, sink: false,
  });
  client.lists = new QuestListsManager({ readListTable: corpus.readListTable, getQuestSourceLines: corpus.getQuestSourceLines,
    parseQuest: (l, f, p) => machine.parseQuestForLists(l, f, { partialParse: p }) });
  for (const g of Object.values(GUILDS)) client.memberships[membershipKey(g)] = { guild: g.name, rank: 9 };
  return client;
}

/** A start's lair: the region's first labyrinth (a keep or a graveyard may carry no quest marker at all). */
function firstDungeonOf(rig, regionIndex) {
  const region = rig.maps.getRegion(regionIndex);
  for (const type of [LOCATION_TYPES.DungeonLabyrinth, LOCATION_TYPES.DungeonKeep, LOCATION_TYPES.DungeonRuin]) {
    for (let l = 0; l < (region?.locationCount ?? 0); l++) {
      if (region.mapTable[l].locationType !== type) continue;
      const loc = rig.maps.getLocation(regionIndex, l);
      if (loc?.hasDungeon && loc.dungeon?.blocks?.length) return loc;
    }
  }
  return null;
}

/** The player stands at a Place's site - its town, inside its building, or in its dungeon. Answers whether the site is one. */
export function travel(state, rig, place) {
  const sd = place?.siteDetails;
  if (!sd) return false;
  const loc = rig.maps.getLocationByName(sd.regionName, sd.locationName);
  if (!loc?.loaded) return false;
  state.loc = loc; state.inRect = true;
  if (sd.siteType === SITE_TYPES.Building) {
    const b = (loc.exterior?.buildings ?? []).find((x) => x.buildingKey === sd.buildingKey) ?? null;
    state.inside = { building: { buildingKey: sd.buildingKey, buildingType: b?.buildingType ?? sd.buildingType ?? -1, factionId: b?.factionId ?? sd.factionId ?? 0, name: sd.buildingName ?? '' } };
  } else if (sd.siteType === SITE_TYPES.Dungeon) {
    state.inside = { dungeon: { name: loc.name, dungeonType: loc.mapTableData?.dungeonType ?? -1 } };
  } else state.inside = null;
  return true;
}

/** Any location whose type (exterior p2, dungeon p2 or building p2/p3) the walker needs the player at - the region's first. */
function travelToType(client, { dungeonType = null, buildingType = null, buildingFaction = 0, locationType = null } = {}) {
  const { rig, state } = client;
  const region = rig.maps.getRegion(state.loc?.regionIndex ?? 17);
  for (let l = 0; l < (region?.locationCount ?? 0); l++) {
    const row = region.mapTable[l];
    if (dungeonType != null && !(row.dungeonType >= 0 && (dungeonType === -1 || row.dungeonType === dungeonType))) continue;
    if (locationType != null && locationType !== -1 && row.locationType !== locationType) continue;
    const loc = rig.maps.getLocation(state.loc?.regionIndex ?? 17, l);
    if (!loc?.loaded) continue;
    if (dungeonType != null) { state.loc = loc; state.inRect = true; state.inside = { dungeon: { name: loc.name, dungeonType: row.dungeonType } }; return true; }
    if (buildingType != null) {
      const b = (loc.exterior?.buildings ?? []).find((x) => (buildingType === -1 || x.buildingType === buildingType) && (!buildingFaction || x.factionId === buildingFaction));
      if (!b) continue;
      state.loc = loc; state.inRect = true; state.inside = { building: { buildingKey: b.buildingKey ?? 0, buildingType: b.buildingType, factionId: b.factionId ?? 0, name: '' } };
      return true;
    }
    state.loc = loc; state.inRect = true; state.inside = null; return true;
  }
  return false;
}

/** The Place a resource stands at - the marker that names it, else a Person's home. */
function placeOf(quest, resource) {
  for (const r of quest.resources.values()) {
    if (!r.isPlace) continue;
    for (const m of [...(r.siteDetails?.questSpawnMarkers ?? []), ...(r.siteDetails?.questItemMarkers ?? [])]) {
      if ((m?.targetResources ?? []).some((t) => (t?.name ?? t?.original?.replace(/^_|_$/g, '')) === resource.symbol?.name)) return r;
    }
  }
  if (resource.isPerson && resource.homePlaceSymbol) return quest.getPlace(resource.homePlaceSymbol);
  return null;
}

/** A quest item in the player's pack - as its stand's click or the loot row hands it over. */
function grantItem(client, quest, item) {
  const df = item?.daggerfallUnityItem;
  if (!df) return false;
  if (!client.state.items.includes(df)) { client.state.items.push(df); client.state.writes.push(['itemPickup', df.name]); }
  item.isHidden = true;
  return true;
}

/** The season/weather/climate/daily triggers are satisfied by asking the evaluator itself over a candidate set. */
function bruteForce(client, action, task, candidates, apply) {
  for (const c of candidates) { apply(c); if (action.checkTrigger(task)) return true; }
  return false;
}

const npcClick = (client, quest, person) => {
  if (!person) return false;
  const place = placeOf(quest, person);
  if (place) travel(client.state, client.rig, place);
  person.setPlayerClicked();
  if (person.questorData?.factionID) client.machine.setLastNPCClicked({ ...person.questorData });
  return person.hasPlayerClicked;
};

/** One satisfier per TRIGGER action type, over the resources' own doors. Answers true when the condition was arranged. */
export const TRIGGER_SATISFIERS = Object.freeze({
  ClickedNpc: (c, q, a) => npcClick(c, q, q.getPerson(a.npcSymbol)),
  TotingItemAndClickedNpc: (c, q, a) => grantItem(c, q, q.getItem(a.itemSymbol)) && npcClick(c, q, q.getPerson(a.npcSymbol)),
  ClickedItem: (c, q, a) => { const it = q.getItem(a.itemSymbol); if (!it) return false; const p = placeOf(q, it); if (p) travel(c.state, c.rig, p); grantItem(c, q, it); it.setPlayerClicked(); return true; },
  ClickedFoe: (c, q, a) => { const f = q.getFoe(a.npcSymbol); if (!f) return false; f.setPlayerClicked(); return true; },
  KilledFoe: (c, q, a) => { const f = q.getFoe(a.foeSymbol); if (!f) return false; if (f.killCount < a.killsRequired) f.incrementKills(a.killsRequired - f.killCount); return true; },
  InjuredFoe: (c, q, a) => { const f = q.getFoe(a.foeSymbol); if (!f) return false; f.setInjured(); return true; },
  LevelCompleted: (c, q, a) => { c.state.level = Math.max(c.state.level, a.minLevelValue); c.entity.level = c.state.level; return true; },
  WhenSkillLevel: (c, q, a) => { c.entity.skillOverrides[a.skill] = a.minSkillValue; return true; },
  WhenAttributeLevel: (c, q, a) => { c.entity.stats[a.attribute] = a.minAttributeValue; return true; },
  WhenReputeWith: (c, q, a) => { const r = c.store.dict.get(a.npcFactionID); if (!r) return false; r.rep = Math.max(r.rep ?? 0, a.minRepValue); return true; },
  WhenNpcIsAvailable: (c, q, a) => { c.machine.setLastNPCClicked({ hash: 1 + (c.state.prompts | 0), flags: 0, mapID: c.state.loc?.mapTableData?.mapId ?? 0, nameSeed: 7, buildingKey: 0, factionID: a.npcFactionID, gender: 'male' }); return true; },
  DroppedItemAtPlace: (c, q, a) => { const it = q.getItem(a.itemSymbol), p = q.getPlace(a.placeSymbol); if (!it || !p) return false; travel(c.state, c.rig, p); grantItem(c, q, it); it.playerDropped = true; return true; },
  PlayerPossesses: (c, q, a) => { const group = Object.keys(ITEM_GROUPS).find((k) => ITEM_GROUPS[k] === a.itemClass); for (let i = 0; i < a.numberOfItems; i++) c.state.items.push({ group, templateIndex: a.itemSubClass, name: `${group}#${a.itemSubClass}` }); return true; },
  DailyFrom: (c, q, a, t) => bruteForce(c, a, t, [a.minDailySeconds, Math.trunc((a.minDailySeconds + a.maxDailySeconds) / 2)], (s) => { c.state.sky = Math.floor(c.state.sky / DAY) * DAY + s; }),
  Season: (c, q, a, t) => bruteForce(c, a, t, [0, 90, 180, 270, 45, 135, 225, 315], (d) => { c.state.sky = d * DAY + (c.state.sky % DAY); }),
  Weather: (c, q, a, t) => bruteForce(c, a, t, WEATHER_TYPES, (w) => { c.state.weather = w; }),
  Climate: (c, q, a, t) => bruteForce(c, a, t, CLIMATES, (i) => { c.state.climate = i; }),
  WhenPcEntersExits: (c, q, a, t) => {
    const type = a.indexExteriorType;
    if (a.onEnter) { c.state.inRect = false; a.checkTrigger(t); travelToType(c, { locationType: type }); return a.checkTrigger(t); }
    travelToType(c, { locationType: type }); a.checkTrigger(t); c.state.inRect = false; return a.checkTrigger(t);
  },
  WhenTask: () => false,   // a dependency on other tasks - the walk resolves those
  // QV2: the acts a feature says (qlActs.js noteAct) - the client's own layer hears them, the count the trigger still wants
  QlAct: (c, q, a, t) => { const from = q.ql?.marks?.[qlActKey(t, a)]; return from != null && c.questlines.act(a.kind, Math.max(1, a.count - ((q.ql.acts[a.kind] ?? 0) - from))) > 0; },   // armed first (the mark set by a tick), then the count it still wants
  // QV2: `ql gone` - the foes stood once (seen), then none stands: the trigger reads both through hooks.questFoeStands
  QlGone: (c, q, a, t) => {
    const keys = a.foeSymbols.map((s) => `${q.uid}|${q.getFoe(s)?.symbol?.name}`);
    for (const k of keys) c.state.standing.add(k);
    a.checkTrigger(t);
    for (const k of keys) c.state.standing.delete(k);
    return a.checkTrigger(t);
  },
});

/** The update-style gates a triggered task waits on (an action that starts another task once the world agrees). */
export const GATE_SATISFIERS = Object.freeze({
  PcAt: (c, q, a) => {
    if (a.placeSymbol) { const p = q.getPlace(a.placeSymbol); return !!p && travel(c.state, c.rig, p); }
    return a.p1 === 1 ? travelToType(c, { dungeonType: a.p2 }) : travelToType(c, { buildingType: a.p2, buildingFaction: a.p3 });
  },
  HaveItem: (c, q, a) => grantItem(c, q, q.getItem(a.targetItem)),
  ItemUsedDo: (c, q, a) => { const it = q.getItem(a.itemSymbol); if (!it) return false; grantItem(c, q, it); it.useClicked = true; return true; },
  CastSpellDo: (c, q, a) => { if (a.spellID === -1) return false; a.onNewReadySpell({ effects: [{ type: 1, subType: 0 }] }); return true; },
  CastEffectDo: (c, q, a) => { a.onNewReadySpell({ effects: [{ type: 0, subType: 0, key: a.effectKey }] }); return true; },
});

/** The relay between A and B: the hub's quest arm, with the wire's own projection and cap (server/src/index.js's quest fan). */
export function makeRelay() {
  const members = new Map();
  /** QV2: the account service's questline claims, as the stub answers them (net/questlineClaims.js qlClaimOf is the
   *  law both ends share): `[{ acct, line, step, phase, choice }]` in the order asked. A body the law refuses is refused. */
  const claims = [];
  return {
    claims,
    join(client) { members.set(client.id, client); client.relay = this; },
    leave(id) { members.delete(id); },
    claim(from, body) {
      const c = qlClaimOf(body);
      if (!c) return { ok: false, error: 'ql-body' };
      claims.push({ acct: from.id, ...c });
      return { ok: true, data: { phase: c.phase } };
    },
    /** Sends one quest frame as the client does; answers the receivers' results by id, or a refusal word. */
    send(from, quest) {
      const text = JSON.stringify({ t: 'quest', quest });
      if (text.length > QUEST_FRAME_MAX) return { refused: 'tooLarge' };
      const m = validQuestFrame({ t: 'quest', acct: from.id, name: from.id, quest });
      if (!m) return { refused: 'invalidFrame' };
      const results = {};
      for (const [id, to] of members) {
        if (id === from.id) continue;
        results[id] = receiveSharedQuest(to.machine, to.lists, m.quest.questName, m.quest.data, { memberships: to.memberships, online: true, carriesQuestItem: () => false });
      }
      return { results };
    },
  };
}

const FEATURE_RULES = [
  ['sharedQuestline', (q, lines) => lines.some((l) => /^\s*ql (ask|name|outcome|act|paid|gone)\b|^\s*ask \d+ choices/.test(l))],
  ['npcSpawn', (q) => [...q.resources.values()].some((r) => r.isPerson)],
  ['foe', (q) => [...q.resources.values()].some((r) => r.isFoe)],
  ['itemGiveTake', (q, lines) => lines.some((l) => /^\s*(give pc|get item|take .* from pc|give item|make .* permanent|place item)\b/.test(l))],
  ['place', (q) => [...q.resources.values()].some((r) => r.isPlace && r.scope !== Scopes.None)],
  ['dungeon', (q) => [...q.resources.values()].some((r) => r.isPlace && r.siteDetails?.siteType === SITE_TYPES.Dungeon)],
  ['timers', (q, lines) => [...q.resources.values()].some((r) => r.isClock) || lines.some((l) => /^\s*daily from\b/.test(l))],
  ['worldState', (q, lines) => lines.some((l) => /^\s*(worldupdate|setvar|unsetvar)\b|^\s*start task (\w+)$/.test(l) && /\bglobal\b/.test(l)) || [...q.tasks.values()].some((t) => t.globalVarLink !== -1) || lines.some((l) => /^\s*worldupdate\b/.test(l))],
  ['reputation', (q, lines) => lines.some((l) => /^\s*(change repute with|legal repute|repute with .* exceeds|when repute with)\b/.test(l))],
  ['dialogue', (q, lines) => lines.some((l) => /^\s*(prompt|promptmulti|dialog link|add dialog|rumor mill|say)\b/.test(l))],
  ['escort', (q, lines) => lines.some((l) => /^\s*(add .* face|drop .* face)\b/.test(l))],
  ['gold', (q, lines) => lines.some((l) => /^\s*Item \w+ gold\b|^\s*pay \d+ money\b/i.test(l))],
  ['customActions', (q, lines) => lines.some((l) => /^\s*(leave ship|raise time by|reduce player fatigue|player possesses|player handsover|ql \w+|ask \d+ choices)\b/.test(l))],
  ['shareableSize', (q) => JSON.stringify(shareEnvelopeOf(q.getSaveData())).length <= QUEST_SHARE_MAX_BYTES],   // QV1: the wire's own envelope, not the save
];

const triggerTypeNames = (quest) => {
  const out = new Set();
  for (const t of quest.tasks.values()) for (const a of t.actions) if (a.isTriggerCondition) out.add(a.typeName);
  return [...out];
};

/** The list's faction for a quest: its guild's faction id, else 0 (DFU's offer passes the questor's). */
function factionIdFor(meta) {
  if (!meta || meta.scope !== 'guild') return 0;
  const g = meta.quest.group;
  return GUILD_FACTION_IDS[g] ?? (g === 'HolyOrder' ? DIVINES.Akatosh : g === 'KnightlyOrder' ? ORDERS.Dragon : 0);
}

const snapshotTasks = (quest) => [...quest.tasks.values()].map((t) => `${t.symbol?.name}:${t.triggered ? 1 : 0}:${t.actions.map((a) => (a.isComplete ? 1 : 0)).join('')}`).join('|');
const seeded = (name) => { let s = stringHash(name) >>> 0 || 1; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };

/** A tick of the whole party: every machine ticks, then every shared copy that changed is resent, both ways. */
function partyTick(a, b, relay, row) {
  a.machine.tick(); b.machine.tick();
  for (const [from] of [[a, b], [b, a]]) {
    const m = from.machine;
    for (let data = m.nextFinishedShare?.() ?? null; data; data = m.nextFinishedShare()) {
      const prepared = prepareShareData(data);
      if (prepared.ok) { const r = relay.send(from, { questName: prepared.questName, displayName: prepared.displayName, data: { ...prepared.data, sync: 1, final: 1 } }); row.online.finals.push(r.refused ?? Object.values(r.results).map((x) => x.ok ? 'ok' : x.reason)); }
      m.settleFinishedShare(data);
    }
    for (const questName of m.sharedQuestNames) {
      const quest = m.sharedCandidateNamed(questName);
      if (!quest || quest.ticksToEnd > 0) continue;
      const sig = shareSignature(quest);
      if (from.seen.get(questName) === sig) continue;
      const prepared = prepareQuestShare(m, quest.uid);
      if (!prepared.ok) { row.online.syncRefused = prepared.reason; continue; }
      const r = relay.send(from, { questName: prepared.questName, displayName: prepared.displayName, data: { ...prepared.data, sync: 1 } });
      if (r.refused) row.online.syncRefused = r.refused;
      for (const x of Object.values(r.results ?? {})) if (!x.ok && x.reason !== 'finished') row.online.syncRefused = x.reason;
      from.seen.set(questName, sig);
    }
  }
}

/** Advance the party's clocks by `seconds` on the online law - lived steps of at most PLAYED_STEP_MAX_SECONDS, a tick each. */
function advance(a, b, relay, row, seconds, uid) {
  let left = seconds;
  while (left > 0) {
    const step = Math.min(left, PLAYED_STEP_MAX_SECONDS);
    for (const c of [a, b]) { c.state.now += step; c.state.sky += step; }
    left -= step;
    partyTick(a, b, relay, row);
    const q = a.machine.getQuest(uid);
    if (!q || q.questComplete || q.questTombstoned) return;   // the end is the walk's, never the tombstone's week
  }
}

const MAX_ROUNDS = 240;
const IDLE_ROUNDS = 6;

/** One round of the walk over one quest: every untriggered task's trigger conditions arranged, every triggered task's
 *  gates satisfied. Answers whether a satisfier arranged something. */
function satisfyRound(c, q) {
  let progressed = false;
  for (const task of q.tasks.values()) {
    if (task.dropped || task.getTriggerValue()) continue;
    // QV3: a global a dungeon sets (dungeonSetGlobals) - set as its action record does (dungeonContext.js setGlobalVar)
    if (task.globalVarLink !== -1 && c.worldGlobals.has(task.globalVarLink) && !task.hasTriggerConditions) { c.machine.globalVars.set(task.globalVarLink, true); c.state.writes.push(['worldGlobal', task.globalVarName]); progressed = true; continue; }
    for (const action of task.actions) {
      if (!action.isTriggerCondition || action.isComplete) continue;
      const fn = TRIGGER_SATISFIERS[action.typeName];
      if (fn && fn(c, q, action, task)) progressed = true;
    }
  }
  for (const task of q.tasks.values()) {
    if (task.dropped || !task.getTriggerValue()) continue;
    for (const action of task.actions) {
      if (action.isComplete || action.isTriggerCondition) continue;
      const fn = GATE_SATISFIERS[action.typeName];
      if (fn && fn(c, q, action, task)) progressed = true;
    }
  }
  return progressed;
}

/** QV3: at most this many alternative branch walks per quest (one choice flipped per walk, the rest the default). */
export const MAX_BRANCH_WALKS = 12;

/** QV3: every choice branch the default walk met, walked once more each: the k-th choice point answered with each of its
 *  other answers (the choices before it as the default walked them, those after it the default again - a `no` that
 *  clears the offer is asked again and answered yes). `pick one of` is a die, not a choice: its arms fall by the seed. */
function walkBranches(rig, corpus, name, row, opts) {
  const points = row.choices ?? [];
  const runs = [];
  for (let k = 0; k < points.length && runs.length < MAX_BRANCH_WALKS; k++) {
    for (let i = 0; i < points[k].n && runs.length < MAX_BRANCH_WALKS; i++) {
      if (i === points[k].at) continue;
      const plan = points.slice(0, k).map((c) => c.at); plan.push(i);
      const r = validateQuest(rig, corpus, name, { ...opts, plan, branches: false });
      runs.push({ plan, kind: points[k].kind, result: r.result, failingStep: r.failingStep, error: r.error, success: r.success, triggered: r.triggered, stallKind: r.stallKind, blockers: r.blockers.slice(0, 5) });
    }
  }
  const design = BY_DESIGN.branch[name];
  for (const r of runs) if (r.result === 'fail' && design && r.plan.join(',') === design.plan) { r.result = 'by-design'; r.reason = design.reason; }
  const failed = runs.filter((r) => r.result === 'fail');
  row.branches = { points: points.map((c) => `${c.kind}:${c.n}`), walked: runs.length, failed: failed.map((r) => `[${r.plan.join(',')}] ${r.failingStep}: ${(r.error ?? '').slice(0, 100)}`), byDesign: runs.filter((r) => r.result === 'by-design').map((r) => `[${r.plan.join(',')}] ${r.reason}`), runs };
  if (failed.length && row.result !== 'fail') {
    const f = failed[0];
    row.result = 'fail'; row.failingStep = 'branch'; row.error = `branch [${f.plan.join(',')}] (${f.kind}): ${f.failingStep} ${f.error ?? ''}`.slice(0, 200);
    row.stallKind = f.stallKind; row.blockers = f.blockers;
  }
}

/** One quest, walked online by A with B in the party. Answers the report row. QV3: `plan` is the branch to walk
 *  (makeClient); `branches` walks every other branch the default met (walkBranches), each its own row inside this one. */
export function validateQuest(rig, corpus, name, { reconnect = true, party = true, trace = null, onClients = null, plan = [], branches = false } = {}) {
  const src = corpus.quests.get(name);
  const row = { id: name, pack: src?.pack ?? '?', tasks: 0, triggered: 0, unreached: [], result: 'fail', failingStep: null, error: null, features: [],
    triggerTypes: [], unknownActions: [], success: null, blockers: [], stallKind: null, online: { shared: null, bSynced: null, finals: [], syncRefused: null, bCompleted: null }, reconnect: { restored: null, resyncAfter: null, sharedKept: null }, writes: [], rounds: 0 };
  if (!src) { row.error = 'no source'; row.failingStep = 'load'; return row; }
  const a = makeClient(rig, corpus, 'acctA', { plan }), b = makeClient(rig, corpus, 'acctB');
  a.seen = new Map(); b.seen = new Map();
  const relay = makeRelay(); relay.join(a); if (party) relay.join(b);   // solo: A online with nobody in the party - the quest's own law apart from the sync's
  onClients?.(a, b);
  const meta = a.lists.findQuestMeta(name);
  const factionId = factionIdFor(meta);
  const warnings = [];
  const warn = console.warn; console.warn = (...args) => { warnings.push(args.join(' ')); };
  let quest;
  try {
    quest = a.machine.scheduleQuest(src.lines, factionId, { rolls: seeded(name) });
  } catch (e) {
    console.warn = warn;
    row.failingStep = 'parse'; row.error = String(e?.message ?? e); return row;
  }
  try {
    row.features = FEATURE_RULES.filter(([, test]) => { try { return test(quest, src.lines); } catch { return false; } }).map(([k]) => k);
    row.triggerTypes = triggerTypeNames(quest);
    row.tasks = quest.tasks.size;
    const pending = [...quest.tasks.values()].flatMap((t) => t.pendingActionLines);
    if (pending.length) row.unknownActions = pending.slice(0, 4);   // DFU drops a line no action matches; the port keeps it inert (task.js pendingActionLines)
    partyTick(a, b, relay, row);
    if (!a.machine.quests.has(quest.uid)) { row.failingStep = 'start'; row.error = warnings.find((w) => /failed to start|exception/i.test(w)) ?? 'the quest did not start'; return row; }
    // A shares the quest; from here on both copies are kept in step, as the chronicle's Share button does (world.js)
    const prepared = prepareQuestShare(a.machine, quest.uid);
    if (!party) row.online.shared = 'solo';
    else if (!prepared.ok) row.online.shared = prepared.reason;
    else {
      const r = relay.send(a, { questName: prepared.questName, displayName: prepared.displayName, data: prepared.data });
      row.online.shared = r.refused ?? (r.results.acctB.ok ? 'ok' : r.results.acctB.reason);
      if (r.results?.acctB?.ok) { a.machine.markQuestShared(name); a.seen.set(name, shareSignature(quest)); b.seen.set(name, shareSignature(b.machine.sharedCandidateNamed(name))); }
    }
    const shared = row.online.shared === 'ok';
    let idle = 0, lastSig = '', relogged = !reconnect, halfway = false, ended = null;
    for (let round = 0; round < MAX_ROUNDS; round++) {
      row.rounds = round + 1;
      const q = a.machine.getQuest(quest.uid);
      if (!q) { row.failingStep = 'tick'; row.error = warnings.find((w) => /exception in quest|Failed to load/i.test(w)) ?? 'the quest left the live table'; break; }
      if (q.questComplete || q.questTombstoned) { ended = q; break; }
      ended = q;
      const progressed = satisfyRound(a, q);   // kept for the trace: a satisfier arranged something this round
      partyTick(a, b, relay, row);
      const triggeredNow = [...q.tasks.values()].filter((t) => t.triggered && t.type !== 'Headless').length;
      if (reconnect && !relogged && triggeredNow >= 1 && round >= 2 && q.ticksToEnd === 0 && !q.questComplete && !q.questTombstoned) { relogged = true; relog(a, b, relay, row, quest.uid, name); }   // QV1: a live copy outside EndQuest's grace - one a partner's final had just ended relogged as finished and read as 'the share was lost'
      if (!halfway && triggeredNow >= Math.max(1, Math.floor(q.tasks.size / 3))) halfway = true;
      const sig = snapshotTasks(q);
      trace?.(round, sig, progressed, warnings.length);
      if (sig === lastSig) {
        idle++;
        const clocks = [...q.resources.values()].filter((r) => r.isClock && r.clockEnabled && !r.clockFinished);
        const wait = clocks.length ? Math.max(1, Math.min(...clocks.map((c) => c.liveRemainingSeconds(q))) + 1) : 0;
        if (wait > 0 && idle <= IDLE_ROUNDS) advance(a, b, relay, row, Math.min(wait, 400 * DAY), quest.uid);
        else if (idle <= IDLE_ROUNDS) advance(a, b, relay, row, 600, quest.uid);   // GivePc's 40-500 ticks, a wave's interval, a send action's tick
        else {
          const untriggered = [...q.tasks.values()].filter((t) => !t.triggered && !t.dropped && t.type !== 'Variable').map((t) => `${t.symbol?.name}[${t.actions.filter((x) => x.isTriggerCondition).map((x) => x.typeName).join(',') || 'start'}]`);
          row.failingStep = 'stall'; row.error = `stalled with ${untriggered.length} task(s) untriggered: ${untriggered.slice(0, 6).join(' ')}`;
          break;
        }
      } else { idle = 0; lastSig = sig; }
    }
    const q = a.machine.getQuest(quest.uid) ?? ended;
    const live = q ?? quest;
    row.triggered = [...live.tasks.values()].filter((t) => t.triggered || t.prevTriggered).length;
    row.unreached = [...live.tasks.values()].filter((t) => !t.triggered && !t.prevTriggered && t.type !== 'Headless').map((t) => t.symbol?.name);
    if (q && (q.questComplete || q.questTombstoned)) { row.result = 'pass'; row.success = !!q.questSuccess; }
    else if (!row.failingStep) { row.failingStep = 'rounds'; row.error = `not complete after ${MAX_ROUNDS} rounds`; }
    if (row.result !== 'pass' && (row.failingStep === 'stall' || row.failingStep === 'rounds')) {
      row.blockers = blockersOf(live);
      row.stallKind = stallKindOf(live, row.blockers);
      if (row.stallKind === 'no-end-quest') row.result = 'no-end-quest';   // a script with no `end quest` (a demo, the spine's world quests) runs for good
    }
    if (shared) {
      for (let i = 0; i < 4; i++) partyTick(a, b, relay, row);
      const bq = b.machine.sharedCandidateNamed(name) ?? [...b.machine.quests.values()].find((x) => x.questName === name) ?? null;
      row.online.bCompleted = !!bq && (bq.questComplete || bq.questTombstoned);
      const aDone = !!(q?.questComplete || q?.questTombstoned);
      row.online.bSynced = aDone ? !!bq && row.online.bCompleted : null;   // judged at A's end alone - a stalled walk proves nothing of B
    }
    // QV2: a questline step's own columns - the stamp, B's received copy, the outcome each copy settled, the claims the stub heard
    const at = lineStepOf(name);
    if (at) {
      const bq = shared ? (b.machine.sharedCandidateNamed(name) ?? [...b.machine.quests.values()].find((x) => x.questName === name) ?? null) : null;
      row.questline = {
        line: at.line.id, step: at.index, stampedA: !!q?.ql?.stamp, receivedB: bq?.ql?.received ?? null,
        outcomeA: q?.ql?.outcome ?? null, outcomeB: bq?.ql?.outcome ?? null, actsA: { ...(q?.ql?.acts ?? {}) },
        claims: relay.claims.map((c) => `${c.acct}:${c.step}:${c.phase}${c.choice ? ':' + c.choice : ''}`),
      };
    }
    row.writes = [...new Set(a.state.writes.map((w) => w[0]))];
    row.choices = a.state.choices;
    row.warnings = [...new Set(warnings)].slice(0, 3).map((w) => w.slice(0, 160));
    const crash = warnings.find((w) => /exception in quest|Parsing quest .* FAILED|failed to start quest/i.test(w));
    if (crash && !row.error) { row.error = crash; row.failingStep = row.failingStep === 'stall' ? 'stall' : 'tick'; }
    if (crash && row.result === 'fail') row.error = crash;
  } catch (e) {
    row.failingStep = row.failingStep ?? 'harness'; row.error = `harness: ${e?.stack?.split('\n').slice(0, 2).join(' ') ?? e}`;
  } finally { console.warn = warn; }
  if (branches && (row.choices ?? []).some((c) => c.n > 1)) walkBranches(rig, corpus, name, row, { reconnect, party, onClients });
  return row;
}

/** The first path at which two save envelopes differ, for the report. */
function firstDiff(x, y, path = '') {
  if (x === y) return null;
  if (!x || !y || typeof x !== 'object' || typeof y !== 'object') return `${path}: ${JSON.stringify(x)?.slice(0, 40)} -> ${JSON.stringify(y)?.slice(0, 40)}`;
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) { const d = firstDiff(x[k], y[k], `${path}.${k}`); if (d) return d; }
  return null;
}

/** A quest's save data with what a restore stamps anew taken out: a wave's lastSpawnTime of 0 is stamped with the load's
 *  clock by CreateFoe.restoreSaveData - a resume, not a change. */
const strip = (d) => d && JSON.stringify({ ...d, ownSecondsAt: 0, resources: d.resources.map((r) => ({ ...r, questResourceBehaviour: undefined })), tasks: d.tasks.map((t) => ({ ...t, actions: t.actions.map((x) => (x.type === 'CreateFoe' ? { ...x, actionSpecific: { ...x.actionSpecific, lastSpawnTime: 0 } } : x)) })) });

/** A's relog mid-quest: the bridge's own restore (clearState, then restoreSaveData of the snapshot), then B's next sync. */
function relog(a, b, relay, row, uid, name) {
  const before = a.machine.getQuest(uid)?.getSaveData() ?? null;
  const snapshot = a.machine.getSaveData();
  const sharedBefore = a.machine.sharedQuestNames.has(name);
  a.machine.clearState();
  a.machine.restoreSaveData(snapshot);
  const after = a.machine.getQuest(uid)?.getSaveData() ?? null;
  row.reconnect.restored = !!after && strip(before) === strip(after);
  if (after && !row.reconnect.restored) row.reconnect.diff = firstDiff(JSON.parse(strip(before)), JSON.parse(strip(after)));
  row.reconnect.sharedKept = sharedBefore ? a.machine.sharedQuestNames.has(name) : null;
  if (!sharedBefore) return;
  const bq = b.machine.sharedCandidateNamed(name);
  if (!bq) { row.reconnect.resyncAfter = 'noPartnerCopy'; return; }
  const prepared = prepareQuestShare(b.machine, bq.uid);
  if (!prepared.ok) { row.reconnect.resyncAfter = prepared.reason; return; }
  const r = relay.send(b, { questName: prepared.questName, displayName: prepared.displayName, data: { ...prepared.data, sync: 1 } });
  row.reconnect.resyncAfter = r.refused ?? (r.results.acctA?.ok ? 'ok' : r.results.acctA?.reason ?? 'none');
  b.seen.set(name, shareSignature(bq));
  if (!a.machine.sharedQuestNames.has(name)) a.machine.markQuestShared(name);   // QV1 restores the mark from the save; a copy that lost it still walks on, the gap recorded above
}

/** Why an untriggered task stays so - the walker's own reading of the script's ways into it. */
export function blockersOf(quest) {
  const namers = new Map();
  for (const task of quest.tasks.values()) {
    for (const action of task.actions) {
      for (const [field, kind] of action.saveShape ?? []) {
        if (kind !== 'sym' && kind !== 'symArray') continue;
        const v = action[field];
        for (const sym of kind === 'sym' ? [v] : (v ?? [])) {
          const name = sym?.name ?? (sym?.original ? getInnerSymbolName(sym.original) : null);
          if (!name || !quest.tasks.has(name)) continue;
          if (!namers.has(name)) namers.set(name, []);
          namers.get(name).push({ from: task, action });
        }
      }
    }
  }
  const clocks = new Map();
  for (const r of quest.resources.values()) if (r.isClock && quest.tasks.has(r.symbol?.name)) clocks.set(r.symbol.name, r);
  const rootOf = (task, depth = 0) => {
    const name = task.symbol?.name;
    if (depth > 6) return 'chain-deep';
    if (task.globalVarLink !== -1) return 'global';
    const triggers = task.actions.filter((a) => a.isTriggerCondition);
    const bare = triggers.find((a) => a.typeName !== 'WhenTask' && !TRIGGER_SATISFIERS[a.typeName]);
    if (bare) return `trigger:${bare.typeName}`;
    const clock = clocks.get(name);
    if (clock) return clock.clockFinished ? 'clock-fired-unset' : clock.clockEnabled ? 'clock-running' : 'clock-not-started';
    const when = triggers.find((a) => a.typeName === 'WhenTask');
    if (when) {
      const deps = when.evaluations ?? [];
      const unmet = deps.filter((d) => { const t = quest.tasks.get(d.task.replace(/^_|_$/g, '')) ?? quest.tasks.get(getInnerSymbolName(d.task)); const set = !!t?.getTriggerValue?.(); return /Not$/.test(d.op) || d.op === 'whenNot' ? set : !set; });
      if (!unmet.length) return 'when-unevaluated';
      const d = unmet[0];
      const t = quest.tasks.get(getInnerSymbolName(d.task));
      if (!t) return `when-unknown:${d.task}`;
      if (/Not$/.test(d.op) || d.op === 'whenNot') return `when-not:${t.symbol?.name}`;
      return `when:${t.symbol?.name}<-${rootOf(t, depth + 1)}`;
    }
    const ns = namers.get(name) ?? [];
    if (!ns.length) return triggers.length ? 'trigger-unmet' : 'unreachable';
    const chooser = ns.find((n) => n.from.getTriggerValue() && n.action.isComplete && ['PickOneOf', 'Prompt', 'PromptMulti', 'QlAsk', 'ClickedNpc', 'ClickedFoe', 'PayMoney'].includes(n.action.typeName));
    if (chooser) return `branch:${chooser.action.typeName}`;
    const pending = ns.find((n) => !n.from.getTriggerValue());
    if (pending) return `chain:${pending.from.symbol?.name}<-${rootOf(pending.from, depth + 1)}`;
    return `named-by:${ns.map((n) => n.action.typeName).join('/')}`;
  };
  const out = [];
  for (const task of quest.tasks.values()) {
    if (task.dropped || task.triggered || task.prevTriggered || task.type === 'Variable' && !namers.has(task.symbol?.name) && !clocks.has(task.symbol?.name)) continue;
    if (task.type === 'Headless') continue;
    out.push(`${task.symbol?.name}=${rootOf(task)}`);
  }
  return out;
}

/** The dominant reason a walk stalled, from its blockers. */
export function stallKindOf(quest, blockers) {
  const hasEnd = [...quest.tasks.values()].some((t) => t.actions.some((a) => a.typeName === 'EndQuest'));
  if (!hasEnd) return 'no-end-quest';
  const roots = blockers.map((b) => b.split('=').slice(1).join('=').split('<-').pop());
  const kinds = roots.map((r) => r.split(':')[0]);
  const only = (ks) => kinds.length > 0 && kinds.every((k) => ks.includes(k));
  if (only(['branch'])) return 'branches-only';
  if (kinds.some((k) => k === 'global')) return 'cross-quest-global';
  if (kinds.some((k) => k === 'trigger')) return `trigger:${roots.find((r) => r.startsWith('trigger:')).slice(8)}`;
  if (kinds.some((k) => k.startsWith('clock'))) return 'timers';
  if (kinds.some((k) => k === 'when-not')) return 'when-not-deadlock';
  if (kinds.some((k) => k === 'when' || k === 'when-unevaluated' || k === 'when-unknown')) return 'when-logic';
  if (kinds.some((k) => k === 'unreachable' || k === 'trigger-unmet')) return 'script-unreachable';
  return 'other';
}


// ---- QV3: the main quest, one thread (DIRECTIVE 24) --------------------------------------------------------------------
// The main quest's scripts (S0000*, _BRISIEN) hand state to each other through the 64 globals (a `MetLadyBrisienna _S.06_`
// task IS the global) and through `start quest`: walked one script at a time from a fresh machine, five of them stalled on
// a global another chapter sets (QV0's cross-quest-global family). They are one thread and run as one: ONE session, the
// game's birth starting the opener and the Curse (scenes/quest/questBridge.js GAME_START_QUESTS less the tutorial), every
// script started by a chapter's own `start quest` walked as it comes, a chapter no script starts (the K'avar and Former
// Student parts, S0000500-503) started by the harness when the thread stands still, the globals carried on the machine
// from chapter to chapter and through A's relog. The main quest is never shared (questShare.js 'mainQuest' - one thread
// for everyone), so B walks its own thread beside A's: the two players' main quests run in the same party.
export const CHAIN_BIRTH = Object.freeze(['_BRISIEN', 'S0000977']);
const MAX_CHAIN_ROUNDS = 6000;

/** The main quest's scripts the corpus holds, the birth's first, then by number. */
export function mainChainNames(corpus) {
  const names = [...corpus.quests.keys()].filter((n) => isMainQuestName(n));
  const rank = (n) => (CHAIN_BIRTH.includes(n) ? CHAIN_BIRTH.indexOf(n) - 10 : Number(n.replace(/^S0*/, '')) || 0);
  return names.sort((x, y) => rank(x) - rank(y));
}

/** Which chapter's `start quest` starts each (the scripts' own graph), else 'birth' or null (the harness starts it). */
export function chainStarters(corpus, names) {
  const by = new Map();
  for (const n of CHAIN_BIRTH) by.set(n, 'birth');
  for (const name of names) {
    for (const line of corpus.quests.get(name)?.lines ?? []) {
      const m = /^\s*start quest (\d+) \d+/.exec(line) ?? /^\s*start quest (\w+)\s*$/.exec(line);
      if (!m) continue;
      const child = /^\d+$/.test(m[1]) ? `S${m[1].padStart(7, '0')}` : m[1];
      if (names.includes(child) && !by.has(child)) by.set(child, name);
    }
  }
  return by;
}

const liveMain = (c) => [...c.machine.quests.values()].filter((q) => isMainQuestName(q.questName) && !q.questComplete && !q.questTombstoned);
const chainSignature = (clients) => clients.map((c) => liveMain(c).map((q) => `${q.questName}#${snapshotTasks(q)}`).join('|') + '/' + [...c.machine.globalVars.entries()].filter(([, v]) => v).map(([k]) => k).join(',')).join('||');

/** A's relog mid-thread: the whole table and the globals through clearState + restoreSaveData, compared whole. */
function chainRelog(a, summary) {
  const before = a.machine.getSaveData();
  const text = (d) => JSON.stringify({ quests: d.quests.map(strip), globalVars: d.globalVars });
  const was = text(before);
  a.machine.clearState();
  a.machine.restoreSaveData(before);
  const after = a.machine.getSaveData();
  summary.reconnect = { restored: text(after) === was, globalsKept: JSON.stringify(after.globalVars) === JSON.stringify(before.globalVars), quests: before.quests.length };
  if (!summary.reconnect.restored) summary.reconnect.diff = firstDiff(JSON.parse(was), JSON.parse(text(after)));
}

/** The main quest walked as one thread by A (and B's own beside it). Answers { rows, summary }: a row per script named,
 *  in the table's shape (`online.shared` = `chain:<starter>`). */
export function validateChain(rig, corpus, { names = mainChainNames(corpus), reconnect = true, party = true, log = () => {} } = {}) {
  const order = mainChainNames(corpus);
  const starters = chainStarters(corpus, order);
  const a = makeClient(rig, corpus, 'acctA'), b = makeClient(rig, corpus, 'acctB');
  a.seen = new Map(); b.seen = new Map();
  const relay = makeRelay(); relay.join(a); if (party) relay.join(b);
  const clients = party ? [a, b] : [a];
  const scratch = { online: { finals: [], syncRefused: null } };
  const summary = { rounds: 0, started: {}, reconnect: { restored: null, globalsKept: null }, warnings: [] };
  const rows = new Map(order.map((name) => [name, { id: name, pack: corpus.quests.get(name)?.pack ?? 'dfu', tasks: 0, triggered: 0, unreached: [], result: 'fail', failingStep: null, error: null, features: [], triggerTypes: [], unknownActions: [], success: null, blockers: [], stallKind: null,
    online: { shared: `chain:${starters.get(name) ?? 'harness'}`, bSynced: null, finals: [], syncRefused: null, bCompleted: null }, reconnect: { restored: null, resyncAfter: null, sharedKept: null }, writes: [], rounds: 0, chain: { startedBy: starters.get(name) ?? 'harness', startFailed: null } }]));
  const warnings = [];
  const warn = console.warn; console.warn = (...args) => { warnings.push(args.join(' ')); };
  const seen = new Map(clients.map((c) => [c.id, new Set()]));   // the scripts that reached each client's live table
  const invoked = new Set();   // the scripts a chapter's `start quest` asked A for (a parse that fails leaves no quest)
  const parsed = new Map();   // name -> the Quest A parsed (its features, read once)
  const schedule = (c, name, how) => {
    const src = corpus.quests.get(name);
    try {
      const q = c.machine.scheduleQuest(src.lines, 0, { rolls: seeded(name) });
      if (c === a) { summary.started[name] = how; parsed.set(name, q); }
    } catch (e) { if (c === a) { rows.get(name).failingStep = 'parse'; rows.get(name).error = String(e?.message ?? e); } }
  };
  try {
    for (const c of clients) for (const n of CHAIN_BIRTH) if (order.includes(n)) schedule(c, n, 'birth');
    let idle = 0, lastSig = '', relogged = !reconnect;
    for (let round = 0; round < MAX_CHAIN_ROUNDS; round++) {
      summary.rounds = round + 1;
      for (const c of clients) for (const q of liveMain(c)) satisfyRound(c, q);
      partyTick(a, b, relay, scratch);
      for (const c of clients) {
        for (const q of c.machine.quests.values()) {
          if (!isMainQuestName(q.questName)) continue;
          seen.get(c.id).add(q.questName);
          if (c === a && !parsed.has(q.questName)) { parsed.set(q.questName, q); summary.started[q.questName] ??= starters.get(q.questName) ?? 'chain'; }
          const row = rows.get(q.questName);
          if (!row) continue;
          const triggered = [...q.tasks.values()].filter((t) => t.triggered || t.prevTriggered).length;
          if (c === a) { row.tasks = q.tasks.size; row.triggered = Math.max(row.triggered, triggered); row.rounds = round + 1; if (q.questComplete || q.questTombstoned) { row.result = 'pass'; row.success = !!q.questSuccess; } }
          else if (q.questComplete || q.questTombstoned) row.online.bCompleted = true;
        }
        if (c === a) for (const q of c.machine.questsToInvoke ?? []) invoked.add(q.questName);
      }
      const live = liveMain(a);
      if (reconnect && !relogged && round >= 2 && live.some((q) => [...q.tasks.values()].some((t) => t.triggered && t.type !== 'Headless')) && live.every((q) => q.ticksToEnd === 0)) { relogged = true; chainRelog(a, summary); }
      const sig = chainSignature(clients);
      if (sig !== lastSig) { idle = 0; lastSig = sig; continue; }
      idle++;
      const clocks = clients.flatMap((c) => liveMain(c).flatMap((q) => [...q.resources.values()].filter((r) => r.isClock && r.clockEnabled && !r.clockFinished).map((r) => r.liveRemainingSeconds(q))));
      const wait = clocks.length ? Math.max(1, Math.min(...clocks) + 1) : 0;
      if (idle <= IDLE_ROUNDS || (idle <= IDLE_ROUNDS * 8 && clients.some((c) => c.machine.owedChapters.size))) { advanceChain(clients, a, b, relay, scratch, wait > 0 ? Math.min(wait, 400 * DAY) : 600, sig); continue; }   // a chapter the machine owes (machine.js owedChapters) is its own to ask for again
      // the thread stands still: a chapter no script starts, in order - or one a chapter asked for whose parse failed
      // where the player then stood (a `remote` site the region has none of: Betony's one town) - else the thread is done
      // (each client's own thread: a chapter one client's walk reached by a chapter's branch and the other's did not is
      // started on the client that lacks it, so both threads run the whole corpus)
      const next = order.find((n) => clients.some((c) => !seen.get(c.id).has(n)) && rows.get(n).failingStep !== 'parse');
      if (!next) break;
      const failed = invoked.has(next) && !seen.get(a.id).has(next) ? (warnings.find((w) => new RegExp(`Parsing quest ${next} FAILED`, 'i').test(w)) ?? `${next}: asked for by ${starters.get(next) ?? 'a chapter'}, never reached the live table`) : null;
      if (failed) rows.get(next).chain.startFailed = failed.replace(/\s+/g, ' ').slice(0, 200);
      for (const c of clients) { if (seen.get(c.id).has(next)) continue; c.state.loc = rig.home; c.state.inside = null; c.state.inRect = true; schedule(c, next, failed ? 'harness-after-failed-start' : 'harness'); }
      idle = 0; lastSig = '';
    }
  } catch (e) {
    summary.error = `harness: ${e?.stack?.split('\n').slice(0, 2).join(' ') ?? e}`;
  } finally { console.warn = warn; }
  summary.warnings = [...new Set(warnings)].slice(0, 12).map((w) => w.slice(0, 160));
  summary.startWarnings = [...new Set(warnings.filter((w) => /Parsing quest|failed to start|exception in quest|Could not find|Search failed|Failed to load/i.test(w)))].slice(0, 40).map((w) => w.replace(/\s+/g, ' ').slice(0, 220));
  for (const [name, row] of rows) {
    const q = parsed.get(name) ?? null;
    const live = [...a.machine.quests.values()].find((x) => x.questName === name) ?? q;
    const failed = row.chain.startFailed ?? warnings.find((w) => new RegExp(`Parsing quest ${name} FAILED`, 'i').test(w))?.replace(/\s+/g, ' ').slice(0, 200) ?? null;
    if (failed) row.chain.startFailed = failed;
    if (summary.started[name]) { row.chain.startedBy = summary.started[name]; row.online.shared = `chain:${summary.started[name]}`; }
    if (q) {
      const lines = corpus.quests.get(name)?.lines ?? [];
      row.features = FEATURE_RULES.filter(([, test]) => { try { return test(q, lines); } catch { return false; } }).map(([k]) => k);
      row.triggerTypes = triggerTypeNames(q);
      const pending = [...q.tasks.values()].flatMap((t) => t.pendingActionLines);
      if (pending.length) row.unknownActions = pending.slice(0, 4);
    }
    if (row.result === 'pass') { row.writes = [...new Set(a.state.writes.map((w) => w[0]))]; continue; }
    if (row.failingStep === 'parse') continue;
    if (!live) { row.failingStep = 'start'; row.error = failed ?? (seen.get(a.id).has(name) ? 'the quest left the live table' : 'never started: no chapter reached it'); continue; }
    row.unreached = [...live.tasks.values()].filter((t) => !t.triggered && !t.prevTriggered && t.type !== 'Headless').map((t) => t.symbol?.name);
    row.blockers = blockersOf(live);
    row.stallKind = stallKindOf(live, row.blockers);
    row.failingStep = 'stall';
    const untriggered = [...live.tasks.values()].filter((t) => !t.triggered && !t.dropped && t.type !== 'Variable').map((t) => `${t.symbol?.name}[${t.actions.filter((x) => x.isTriggerCondition).map((x) => x.typeName).join(',') || 'start'}]`);
    row.error = `thread stood still with ${untriggered.length} task(s) untriggered: ${untriggered.slice(0, 6).join(' ')}`;
    if (row.stallKind === 'no-end-quest') row.result = 'no-end-quest';
  }
  for (const row of rows.values()) {
    row.reconnect.restored = summary.reconnect.restored; row.chain.globalsKept = summary.reconnect.globalsKept;
    if (party && !row.online.bCompleted) {   // B's own copy that did not end: where it stands
      const bq = [...b.machine.quests.values()].find((x) => x.questName === row.id) ?? null;
      row.chain.bStall = bq ? blockersOf(bq).slice(0, 8).join(' ') : (seen.get(b.id).has(row.id) ? 'left the live table' : 'never started');
    }
  }
  const out = [...rows.values()].filter((r) => names.includes(r.id));
  for (const r of out) log(`${r.result.padEnd(14)} chain ${r.id.padEnd(28)} ${r.pack.padEnd(10)} ${r.triggered}/${r.tasks} ${r.online.shared} ${r.failingStep ?? ''} ${(r.error ?? '').slice(0, 80)}`);
  return { rows: out, summary };
}

/** The thread's clocks advanced on the online law, a tick each step, until the thread moves or the time is spent. */
function advanceChain(clients, a, b, relay, scratch, seconds, sig) {
  let left = seconds;
  while (left > 0) {
    const step = Math.min(left, PLAYED_STEP_MAX_SECONDS);
    for (const c of clients) { c.state.now += step; c.state.sky += step; }
    left -= step;
    partyTick(a, b, relay, scratch);
    if (chainSignature(clients) !== sig) return;
  }
}

/** QV3: THE ROWS OUTSIDE PASS BY DESIGN, each with its reason - a script with no `end quest` (DFU's own demos: the game
 *  runs them for good, a stub), a quest that ends in its first tick (so the share lands on a finished copy, which the
 *  receiver refuses by law - questShare.js 'finished', DISC28-I), and a choice whose other answer leaves the quest
 *  running for good by the script's own word. Anything else outside pass is a failure. */
export const BY_DESIGN = Object.freeze({
  noEnd: Object.freeze(Object.fromEntries(['__DEMO01', '__DEMO02', '__DEMO03', '__DEMO04', '__DEMO06', '__DEMO08', '__DEMO10', '__DEMO13', '__DEMO14', '__DEMO15', '__DEMO16', '__DEMO17', '__DEMO18', '__DEMO20'].map((n) => [n, 'DFU demo script with no `end quest`: the game runs it for good (a stub, as DFU ships it)']))),
  firstTick: Object.freeze({
    ChopWoodQuest: 'Foraging\'s instant action quest: fatigue, time and a luck-rolled loot in its first ticks, then `end quest` - over before a share can land',
    GraveRobbingCNQuestWeakest: 'Foraging\'s instant action quest: fatigue, time, a luck-rolled loot and `end quest` in its first ticks - over before a share can land',
    WAQ_SHIP_BASE: 'Warm Ashes\' world update: `start task _askplayer_` -> `worldupdate` + `end quest` in the first tick - over before a share can land',
    WAQ_SHIP_RAID: 'Warm Ashes\' world update: `start task _askplayer_` -> `worldupdate` + `end quest` in the first tick - over before a share can land',
  }),
  branch: Object.freeze({
    RRMSTARM2: { plan: '1', reason: 'the debt collector\'s `prompt 1080` answered no: `_dbContactNoPay_` destroys the contact and the enforcers come every minute for good (`_dbKillYou_`, no `end quest`) - refusing the debt is a quest that never ends, by the script' },
  }),
});

/** The by-design reason for a row as it stands, or null. */
export function byDesignOf(r) {
  if (r.result === 'no-end-quest' && BY_DESIGN.noEnd[r.id]) return BY_DESIGN.noEnd[r.id];
  if (r.online.shared === 'finished' && BY_DESIGN.firstTick[r.id]) return BY_DESIGN.firstTick[r.id];
  return null;
}

export const FAMILIES = Object.freeze([
  ['party-only-failure', (r) => r.solo && r.solo.result === 'pass' && r.result === 'fail'],
  ['solo-failure', (r) => r.solo && r.solo.result === 'fail'],
  ['parser', (r) => r.failingStep === 'parse' || /Could not restore action type|unknown action lines|Parsing quest/i.test(r.error ?? '')],
  ['site-selection', (r) => /Could not find local site|Search failed to locate|quest markers|without at least a spawn|locationId from p1|not in a location|AssignHomeTown|Could not find Quest Place/i.test(r.error ?? '')],
  ['npc-foe-spawn', (r) => /create foe|Foe resource|Person resource|identify NPC|SetFoeName/i.test(r.error ?? '')],
  ['stall-timers', (r) => r.stallKind === 'timers'],
  ['stall-trigger', (r) => (r.stallKind ?? '').startsWith('trigger:')],
  ['stall-when-logic', (r) => r.stallKind === 'when-logic' || r.stallKind === 'when-not-deadlock'],
  ['stall-cross-quest-global', (r) => r.stallKind === 'cross-quest-global'],
  ['stall-branches-only', (r) => r.stallKind === 'branches-only'],
  ['stall-script', (r) => r.stallKind === 'script-unreachable' || r.stallKind === 'other'],
  ['branch-failure', (r) => r.failingStep === 'branch' || (r.branches?.failed?.length ?? 0) > 0],   // QV3: a choice's other answer fails
  ['chain-start', (r) => !!r.chain?.startFailed || (r.chain && r.failingStep === 'start')],   // QV3: a chapter a `start quest` could not start
  ['online-sync', (r) => r.online.shared !== null && r.online.shared !== 'ok' && r.online.shared !== 'mainQuest' && !/^chain:/.test(r.online.shared) && !byDesignOf(r) || !!r.online.syncRefused],
  ['by-design', (r) => !!byDesignOf(r) || (r.branches?.byDesign?.length ?? 0) > 0],
  ['party-visibility', (r) => r.online.shared === 'ok' && r.online.bSynced === false],
  ['reconnect-restore', (r) => r.reconnect.restored === false || r.reconnect.sharedKept === false || (r.reconnect.resyncAfter && r.reconnect.resyncAfter !== 'ok')],
  ['exception', (r) => r.failingStep === 'tick' || r.failingStep === 'start' || r.failingStep === 'harness'],
]);

export function classify(rows) {
  const families = {};
  for (const r of rows) {
    for (const [family, test] of FAMILIES) {
      if (!test(r)) continue;
      (families[family] ??= []).push(r.id);
    }
  }
  return families;
}

export function toMarkdown(rows, families, meta) {
  const lines = [`# Quest online validation (QV0) - ${meta.date}`, '', `Clone HEAD ${meta.head}; ${rows.length} quests; ARENA2 ${meta.arena2 ? 'real' : 'absent'}.`, ''];
  const counts = {};
  for (const r of rows) counts[r.result] = (counts[r.result] ?? 0) + 1;
  const soloCounts = {};
  for (const r of rows) if (r.solo) soloCounts[r.solo.result] = (soloCounts[r.solo.result] ?? 0) + 1;
  const design = rows.filter((r) => byDesignOf(r));
  lines.push(`Results (A+B party, shared): ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}; outside pass by design ${design.length} (below), not by design ${rows.filter((r) => r.result !== 'pass' && !byDesignOf(r)).length}.`, `Results (A alone online, no party): ${Object.entries(soloCounts).map(([k, v]) => `${k} ${v}`).join(', ')}.`, '');
  lines.push('## Failure families', '');
  for (const [family, ids] of Object.entries(families)) lines.push(`- **${family}**: ${ids.length} - ${ids.slice(0, 12).join(', ')}${ids.length > 12 ? ', ...' : ''}`);
  const writeKinds = {};
  for (const r of rows) for (const w of r.writes) writeKinds[w] = (writeKinds[w] ?? 0) + 1;
  const chain = rows.filter((r) => r.chain);
  if (chain.length) lines.push('', `## Main quest thread (QV3): ${chain.length} scripts as one session; ended ${chain.filter((r) => r.result === 'pass').length}, started by a chapter's \`start quest\` ${chain.filter((r) => /^chain:(?!birth|harness)/.test(r.online.shared)).length}, by the birth ${chain.filter((r) => r.online.shared === 'chain:birth').length}, by the harness ${chain.filter((r) => r.online.shared === 'chain:harness').length}, by the harness after a chapter's start failed where the player stood ${chain.filter((r) => r.online.shared === 'chain:harness-after-failed-start').map((r) => `${r.id} (${r.chain.startFailed})`).join('; ') || 0}; A's relog restored the thread ${chain[0].reconnect.restored}, globals kept ${chain[0].chain.globalsKept}; B's own thread ended ${chain.filter((r) => r.online.bCompleted).length}; globals a dungeon's action record sets, set by the walk as it does: ${(meta.dungeonGlobals ?? []).join(', ') || 'none'} (no script sets: ${(meta.worldGlobals ?? []).join(', ') || 'none'})`);
  const branched = rows.filter((r) => r.branches);
  if (branched.length) lines.push('', `## Branches (QV3): ${branched.length} quests with a choice; ${branched.reduce((n, r) => n + r.branches.walked, 0)} other answers walked, ${branched.reduce((n, r) => n + r.branches.failed.length, 0)} failed`);
  const ql = rows.filter((r) => r.questline);
  if (ql.length) lines.push('', `## Questlines (QV2): ${ql.length} steps; stamped ${ql.filter((r) => r.questline.stampedA).length}, B received ${ql.filter((r) => r.questline.receivedB === true).length}, outcome settled A ${ql.filter((r) => r.questline.outcomeA).length} / B ${ql.filter((r) => r.questline.outcomeB).length}, claims ${ql.reduce((n, r) => n + r.questline.claims.length, 0)}`);
  lines.push('', '## World-state writes (hook calls while online, quests using each)', '', ...Object.entries(writeKinds).sort((x, y) => y[1] - x[1]).map(([k, v]) => `- ${k}: ${v}`));
  lines.push('', '## By design (QV3)', '', ...design.map((r) => `- ${r.id} (${r.result}${r.online.shared === 'finished' ? ', share finished' : ''}): ${byDesignOf(r)}`), ...rows.filter((r) => r.branches?.byDesign?.length).flatMap((r) => r.branches.byDesign.map((b) => `- ${r.id} branch ${b}`)));
  lines.push('', '## Per quest', '', '| quest | pack | tasks | triggered | result | success | failing step | error | share | B synced | B done | relog restored/sharedKept/resync | features | writes | unknown actions | stall kind + blockers | solo | branches |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of rows) {
    const err = (r.error ?? '').replace(/\|/g, '/').slice(0, 140);
    const br = r.branches ? `${r.branches.points.join(' ')}: ${r.branches.walked} walked${r.branches.failed.length ? `, failed ${r.branches.failed.join('; ').replace(/\|/g, '/')}` : ''}` : '';
    lines.push(`| ${r.id} | ${r.pack} | ${r.tasks} | ${r.triggered} | ${r.result} | ${r.success ?? ''} | ${r.failingStep ?? ''} | ${err} | ${r.online.shared ?? ''} | ${r.online.bSynced ?? ''} | ${r.online.bCompleted ?? ''} | ${r.reconnect.restored ?? ''}/${r.reconnect.sharedKept ?? ''}/${r.reconnect.resyncAfter ?? ''} | ${r.features.join(' ')} | ${r.writes.join(' ')} | ${(r.unknownActions ?? []).join('; ').replace(/\|/g, '/')} | ${r.stallKind ?? ''} ${(r.blockers ?? []).slice(0, 5).join(' ')} | ${r.solo ? `${r.solo.result} ${r.solo.stallKind ?? r.solo.failingStep ?? ''}` : ''} | ${br} |`);
  }
  return lines.join('\n') + '\n';
}

export function runAll(rig, corpus, { packs = null, names = null, limit = Infinity, log = () => {}, chain = true, branches = true } = {}) {
  const rows = [];
  let n = 0;
  // QV3: the main quest's scripts run as one thread (validateChain), their rows in the table at their places
  const chainRows = new Map();
  const mainNames = chain ? mainChainNames(corpus).filter((name) => (!packs || packs.includes(corpus.quests.get(name).pack)) && (!names || names.includes(name))) : [];
  if (mainNames.length) {
    const t0 = Date.now();
    const party = validateChain(rig, corpus, { names: mainNames, party: true, log });
    const solo = validateChain(rig, corpus, { names: mainNames, party: false });
    for (const row of party.rows) {
      const s = solo.rows.find((x) => x.id === row.id);
      row.solo = s ? { result: s.result, success: s.success, failingStep: s.failingStep, error: s.error, stallKind: s.stallKind, blockers: s.blockers, triggered: s.triggered, reconnect: s.reconnect } : null;
      chainRows.set(row.id, row);
    }
    log(`chain: ${party.rows.length} scripts, ${party.summary.rounds} rounds, relog restored ${party.summary.reconnect.restored} globals kept ${party.summary.reconnect.globalsKept} (${Date.now() - t0}ms)${party.summary.error ? ' ' + party.summary.error : ''}`);
    rows.chainSummary = { party: party.summary, solo: solo.summary };
  }
  for (const [name, src] of corpus.quests) {
    if (packs && !packs.includes(src.pack)) continue;
    if (names && !names.includes(name)) continue;
    if (n++ >= limit) break;
    if (chainRows.has(name)) { rows.push(chainRows.get(name)); continue; }
    const t0 = Date.now();
    const row = validateQuest(rig, corpus, name, { branches });
    const solo = validateQuest(rig, corpus, name, { party: false });
    row.solo = { result: solo.result, success: solo.success, failingStep: solo.failingStep, error: solo.error, stallKind: solo.stallKind, blockers: solo.blockers, triggered: solo.triggered, reconnect: solo.reconnect };
    log(`${row.result.padEnd(14)} solo:${solo.result.padEnd(12)} ${name.padEnd(28)} ${src.pack.padEnd(10)} ${row.triggered}/${row.tasks} ${row.failingStep ?? ''} ${(row.error ?? '').slice(0, 80)} (${Date.now() - t0}ms)`);
    rows.push(row);
  }
  return rows;
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const take = (flag) => { const out = []; for (let i = 0; i < args.length; i++) if (args[i] === flag) out.push(args[++i]); return out; };
  const packs = take('--pack'), names = take('--quest'), limit = Number(take('--limit')[0] ?? Infinity), out = take('--out')[0] ?? join(ROOT, 'review');
  const withPacks = take('--with'), withoutPacks = take('--without');
  const quiet = args.includes('--quiet');
  if (args.includes('--storyline')) { storylineMain(take('--storyline'), { out, quiet, lift: args.includes('--lift') }); process.exit(0); }   // DAGON-Q: `--lift` = the test-only lift of every hold (the breach step walked)   // QV4: the storyline mode (tools/questStorylineValidate.mjs)
  if (!haveArena2()) { console.error('ARENA2_PATH must name MAPS.BSA, BLOCKS.BSA, CLIMATE.PAK, POLITIC.PAK and faction.txt'); process.exit(2); }
  const corpus = loadCorpus({ with: withPacks, without: withoutPacks });
  const rig = openRig(undefined, { mods: !args.includes('--no-mods') });   // QV3: the vendored mods' locations on the door (Roleplay Realism's fort)
  const rows = runAll(rig, corpus, { packs: packs.length ? packs : null, names: names.length ? names : null, limit, log: quiet ? () => {} : (s) => console.log(s), chain: !args.includes('--no-chain'), branches: !args.includes('--no-branches') });
  const families = classify(rows);
  let head = '';
  try { head = readFileSync(join(ROOT, '.git', 'HEAD'), 'utf8').trim(); const ref = head.replace(/^ref: /, ''); if (existsSync(join(ROOT, '.git', ref))) head = readFileSync(join(ROOT, '.git', ref), 'utf8').trim().slice(0, 10); } catch { /* no git */ }
  const globalName = (id) => { const t = globalVarsTable(); for (let r = 0; r < t.rowCount; r++) if (Number(t.getValue('id', r)) === id) return t.getValue('name', r); return String(id); };
  const meta = { date: new Date().toISOString().slice(0, 10), head, arena2: true, packs: packs.length ? packs : [...new Set([...corpus.quests.values()].map((q) => q.pack))], worldGlobals: [...corpus.worldGlobals].map(globalName), dungeonGlobals: [...rig.worldGlobals].map(([id, block]) => `${globalName(id)} (${block})`) };
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'quest-online-validation.json'), JSON.stringify({ meta, families, chain: rows.chainSummary ?? null, rows }, null, 1));
  writeFileSync(join(out, 'quest-online-validation.md'), toMarkdown(rows, families, meta));
  const counts = {};
  for (const r of rows) counts[r.result] = (counts[r.result] ?? 0) + 1;
  console.log(JSON.stringify({ quests: rows.length, counts, families: Object.fromEntries(Object.entries(families).map(([k, v]) => [k, v.length])) }));
}
