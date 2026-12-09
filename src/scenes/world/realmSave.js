// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the realm's boot - the save it restores, the rebuild sweeps, the ground's asks, the online homes' line; the spawned dungeons and the Wild Zone's halls on the index, the isles' places, the Overworld's ledger said to the cell (the world.js split, WORLD-SPLIT section 3).
// createRealmSave(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { CLIMATES, getWorldClimateSettings, REGION_NAMES } from '../../formats/mapsFile.js';
import { basicRoadsPathsPoint } from '../../world/roadsProducer.js';
import { classicBillboardSize } from '../../world/rmbFlats.js';
import { inEther, inEtherLaw, isleAt } from '../../world/ethericSea.js';
import { ETHER_REGION, ETHER_REGION_NAME, etherTemplateOf, synthesizeEtherLocation } from '../../world/etherPlaces.js';
import { createLandforms } from '../../world/landforms.js';
import { MAP_H, MAP_W } from '../../world/road/roadNetwork.js';
import { dungeonSightLine, isEliteSpawn, pathFreePixel, pickTemplate, spawnedLocationCentreLocal, spawnsDungeon, spawnTemplates, synthesizeDungeonLocation } from '../../world/spawnedDungeons.js';
import { isMainStoryDungeon } from '../../world/dungeon/dungeonTextures.js';
import { directionHintString } from '../../systems/talk/talk.js';
import { BAND_LIFE_MS, bandLifeOf } from '../../systems/travel/travelBands.js';
import { nearestFirstFrom } from '../../world/streamingWorld.js';
import { padFamily } from '../../ui/padGlyphs.js';
import { RAIDER_LIFE_MS, raiderLifeOf } from '../../systems/seaRaiders.js';
import { questBoardIndices } from '../../systems/bounty/bountyBoard.js';
import { TECHNIQUE_ACTION } from '../../combat/techniques.js';
import { markDungeonCleared } from '../../systems/travel/mapNotes.js';
import { dungeonTier } from '../../systems/dungeon/dungeonTier.js';
import { isCellRoom, WDUN_DAY_MS, WDUN_SALT } from '../../net/wire.js';
import { homeDecorShown } from '../../net/homeVoteLaw.js';
import { wildHallAt, wildHallPicks, wildHallTemplateOk } from '../../systems/wild/wildDungeons.js';
import { wildInside, wildMaskOf } from '../../systems/wild/wildZone.js';
import { actionKeyWord } from '../../ui/quickslotTags.js';
import { controllerLook } from '../../player/lookFilter.js';
import { bindings } from '../../ui/input.js';
import { _capitalize } from './words.js';
import { pickedSaveSnap } from './hero.js';

export function createRealmSave(cx) {
  const { mapNoteIdOf, params } = cx;

  const bootSnap = () => (cx.bootSnapRead === undefined ? (cx.bootSnapRead = pickedSaveSnap(cx.bootLoadPick ?? {})) : cx.bootSnapRead);

  // The weapon's technique (its name, its seconds while it recovers or its key while ready) off the mode's rig
  // (indoors and underground world.js's own is never readied; the live arm names the one in hand). The key's word
  // only when the chip is ready, looked up once a binding change (the store's `rev`), because asking each frame made
  // getBinding walk every binding (10 KB and 11 us a frame, a technique in hand or none). The card's word
  // (quickslotTags.js actionKeyWord) is the key that answers, primary or secondary, and the pad's button while a pad
  // is in hand, asked again when the pad is taken up or put down.
  let _techKey = null, _techKeyStore = null, _techKeyRev = -1, _techKeyPad = null;
  const techniqueKeyWord = () => {
    const b = bindings(), rev = b?.rev ?? 0, pad = controllerLook() ? (padFamily() ?? 'xbox') : null;
    if (_techKey === null || _techKeyStore !== b || _techKeyRev !== rev || _techKeyPad !== pad) { _techKeyStore = b; _techKeyRev = rev; _techKeyPad = pad; _techKey = actionKeyWord(TECHNIQUE_ACTION, { bindings: b, controller: pad !== null, family: pad ?? 'xbox' }); }
    return _techKey;
  };

  // ROADS 3: OUR network, from the player's own map. Built once here,
  // handed to both terrain kernels; a failure draws a world without
  // roads and says so, never no world.
  // ROADS 22: HIS NETWORK FIRST, 1:1 - Basic Roads' arrays, vendored
  // with Hazelnut's permission. Ours is the fallback for a map where
  // they cannot load. The log line says which it was.
  const logRoads = (st) => {
    console.log(`[roads] ${st.roadNodes} towns, ${st.roadEdges} roads, ${st.trackEdges} tracks, ${st.unrouted} unrouted, ${st.ms}ms`);
    // AUDIT 45 F7: an unrouted pair is a finding, and it is named.
    for (const [a, b] of st.unroutedPairs ?? []) {
      // ROADS 8: the TOWN'S name first, the region as its address.
      const nm = (l) => `${l.name ?? '?'} (${l.x},${l.y}) ${cx.maps.getRegionName(l.region)}`;
      console.warn(`[roads] no route: ${nm(a)} -> ${nm(b)}`);
    }
  };

  function rebuildRoadless() { cx.roadsSweepDue = true; }
  function sweepRoadless() {
    _dropRoadedSpawns();   // SPAWN-ROADS: before the rebuild, so a crossed pixel comes back without its ruin
    const again = [];
    for (const [, p] of [...cx.built]) if (!p.withRoads) again.push({ px: p.px, py: p.py });
    if (!again.length) return;
    const under = `${cx.state.current.x},${cx.state.current.y}`;
    if (cx.walkMode && cx.playerSpawned && again.some((k) => `${k.px},${k.py}` === under)) cx._seasonHoldKey = under;
    for (const k of again) cx.destroyPixel(k.px, k.py, { collectLoose: false });
    cx.queue.push(...again.sort(nearestFirstFrom(cx.state.current)));
    console.log(`[roads] ${again.length} pixel(s) built before the network landed - rebuilt with roads`);
  }

  /** LANDFORM1-3: this thread's landforms - the gate's beacon (gateGroundAt) and a record's frame (landformLiftAt)
   *  read them, over the network this thread holds: the same arrays the worker cuts along; LANDFORM4: and its sites. */
  const landformsHere = () => (cx.landform ? createLandforms({ woods: cx.woods, roads: cx.terrainGen.roads(), sites: cx._landformSites, climates: cx._landformClimates }) : null);

  /** ECOTONE1: a pixel's 3x3 of climates (getWorldClimateSettings), indexed (dz + 1) * 3 + (dx + 1) - dx east, dz north
   *  (the map row py - dz) - a neighbour off the map wearing the pixel's own (`own`, its settings). */
  const climates3x3 = (px, py, own) => {
    const out = new Array(9);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = px + dx, y = py - dz;
        out[(dz + 1) * 3 + dx + 1] = (dx === 0 && dz === 0) || x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? own : getWorldClimateSettings(cx.maps.getClimateIndex(x, y));
      }
    }
    return out;
  };
  /** a nature archive's classic pictures' half widths (m), by record - DFU's own record size
   *  (classicBillboardSize), never a replacement's: where a flat stands is the same on every client. */
  const natureHalfWidths = new Map();
  const halfWidthsOf = async (archive) => {
    let hw = natureHalfWidths.get(archive);
    if (!hw) {
      const t = await cx.getTexture(archive);
      hw = Float64Array.from({ length: t.recordCount }, (_, r) => classicBillboardSize(t, r).w / 2);
      natureHalfWidths.set(archive, hw);
    }
    return hw;
  };

  function sweepWodLate() {
    const again = [];
    for (const k of cx._wodLate) {
      const p = cx.built.get(k);
      if (p) { again.push({ px: p.px, py: p.py }); cx._wodLate.delete(k); }
      else if (!cx.inFlight.has(k)) cx._wodLate.delete(k);   // not standing: it builds on the list as it is now
    }
    if (!again.length) return;
    const under = `${cx.state.current.x},${cx.state.current.y}`;
    if (cx.walkMode && cx.playerSpawned && again.some((k) => `${k.px},${k.py}` === under)) cx._seasonHoldKey = under;
    for (const k of again) cx.destroyPixel(k.px, k.py, { collectLoose: false });   // a rebuild the reference never makes: the carry keeps the markers
    cx.queue.push(...again.sort(nearestFirstFrom(cx.state.current)));
    console.log(`[wod] ${again.length} pixel(s) named by a region that landed late - built again on the list in its order`);
  }

  function sweepSdLate() {
    const again = [];
    for (const k of cx._sdLate) {
      const p = cx.built.get(k);
      if (p) { again.push({ px: p.px, py: p.py }); cx._sdLate.delete(k); }
      else if (!cx.inFlight.has(k)) cx._sdLate.delete(k);   // not standing: it builds on the index as it is now
    }
    if (!again.length) return;
    const under = `${cx.state.current.x},${cx.state.current.y}`;
    if (cx.walkMode && cx.playerSpawned && again.some((k) => `${k.px},${k.py}` === under)) cx._seasonHoldKey = under;
    for (const k of again) cx.destroyPixel(k.px, k.py, { collectLoose: false });
    cx.queue.push(...again.sort(nearestFirstFrom(cx.state.current)));
  }
  // LocationLoader.cs:146-151 asks the Basic Roads MOD for the pixel's
  // road|track mask - so only Hazelnut's own arrays answer; the port's
  // generated fallback is not his mod, and with it the static stays 0.
  const wodPathsPoint = (x, y) => {
    const net = cx.terrainGen.roads();
    return net?.source === 'basic-roads' ? basicRoadsPathsPoint(net, x, y) : 0;
  };

  function sweepGateClear() {
    const clear = cx._gateClearNow();
    const again = cx.gateClearSweep.step(clear, cx.built).map((p) => ({ px: p.px, py: p.py }));
    if (!again.length) return;
    const under = `${cx.state.current.x},${cx.state.current.y}`;
    if (cx.walkMode && cx.playerSpawned && again.some((k) => `${k.px},${k.py}` === under)) cx._seasonHoldKey = under;
    for (const k of again) cx.destroyPixel(k.px, k.py, { collectLoose: false });   // the carry keeps the markers, as the late sweep's
    cx.queue.push(...again.sort(nearestFirstFrom(cx.state.current)));
    console.log(`[gate] ${again.length} pixel(s) built again for the breach's clearing${clear ? ` (${clear.key})` : ''}`);
  }

  // LANDFORM4: A TOWN STANDS IN ITS LAND - the game's own rows (HUB1's: so a mod's addition and a spawn never move the
  // ground) as the landforms' sites, handed to both kernels before the first pixel is asked of either; THE LAND
  // WEARS ITS CLIMATE - and every pixel's climate beside them. AUDIT LANDFORMS III B1: each row AS MAPS.BSA HOLDS IT
  // (readClassicLocation, past the world-data door) - a town pack resizes a row's block grid (Beautiful Villages 3,240 of
  // its 7,317, Beautiful Cities 120 of 410), and a client whose pack failed to load stood other wild ground round 3,360
  // towns, up to 120 m off. The pack's own rect is still levelled by DFU's blend in its own pixel. Only a replaced row is
  // read again (none with no pack; with both, about 3,400 rows, 75 ms). AUDIT SD IV (S2): read once, for the landforms and
  // the Hollow's cities and templates below alike.
  const classicRow = (row) => (cx.maps.locationReplaced(row.regionIndex, row.locationIndex) ? cx.maps.readClassicLocation(row.regionIndex, row.locationIndex) : row);

  /** AUDIT 28 H8: which of a built pixel's boards are bounty boards (systems/bounty/bountyBoard.js questBoardIndices), worked out
   *  once a pixel - the count over the boards and the press's targets asked it every frame, a sort each time. A pixel's
   *  boards are laid once, when it is built. (SEAT1a: declared above the boot's first build, which asks it for a seat
   *  town's banners - BOOT-TDZ2.) */
  // the town's own boards split as ever (the half every client picks), and every board a town stands of its
  // own (`extra` - Gothway Garden's four, after its blocks' in the list) a bounty board always
  const boardSplitOf = (p) => (p._boardSplit ??= (() => {
    const all = p.boards ?? [];
    const split = questBoardIndices(all.filter((b) => !b.extra));
    all.forEach((b, i) => { if (b.extra) split.add(i); });
    return split;
  })());

  /** AUDIT LEGACY III W5: the read asked last - an older answer landing after it changes nothing (_pinsGen's law). */
  let _legacyHomesGen = 0;
  function legacyOnlineHomesRead() {
    if (!cx.homesApi || !cx.realmSession) return;
    const me = cx.realmSession.id;
    const gen = ++_legacyHomesGen;
    cx.homesApi.mine().then((r) => {
      if (gen !== _legacyHomesGen || !r?.ok || !Array.isArray(r.data?.homes)) return;
      cx._legacyOnlineHomes = r.data.homes.filter((h) => h?.character === me).map((h) => ({
        regionIndex: h.region | 0, mapId: h.mapId >>> 0, buildingKey: h.buildingKey | 0,
        // AUDIT LEGACY III W1: named off the boot's own complete table, the town's by its map id
        location: cx._townOfMapId.get(h.mapId >>> 0)?.name ?? '',
      }));
    }).catch(() => {});
  }

  // HOME-VOTE: a home the town voted below zero stands in its town's own paint but for its insiders (net/homeVoteLaw.js)
  const lookOfHome = (mapId, bk, row) => (cx._lookPreview.has(`${mapId}:${bk}`) ? cx._lookPreview.get(`${mapId}:${bk}`) : homeDecorShown(row) ? row?.look ?? null : null);

  const _announceT = [0, 0, 0];
  function announceNearbySpawns(px, py, feet) {
    const key = `${px},${py}`;
    const loc = cx.locationIndex.get(key);
    if (!loc?.spawned || cx._announcedSpawnPixels.has(key)) return;   // the player's own pixel, once
    cx._announcedSpawnPixels.add(key);
    const t = cx.state.pixelTranslation(px, py, _announceT);
    const [lx, lz] = spawnedLocationCentreLocal(loc);
    const dx = t[0] + lx - feet[0], dz = t[2] + lz - feet[2];   // east, north
    // Through tvSay, held its five seconds at the scale it is said at: a HUD line counts down in game time, so said
    // plain at a journey's x35 this one-time line stood for a thirty-fifth of a second and was never read, which is
    // why nearby dungeon messages seemed missing.
    cx.tvSay(dungeonSightLine(Math.hypot(dx, dz), _capitalize(directionHintString(dx, dz)), dungeonTier(loc)), 5);   // the tier's words
  }
  let _spawnTemplates = null;

  /**
   * Is the player standing in the spawn on this pixel right now? The creator's rule says "when there is no player in
   * it" of both clocks, so this is the one thing that can hold a spawn past its time. A dungeon freezes the
   * streamer's pixel at the entrance (playerTravelPixel's note), and a spawn's dungeon is entered from its own pixel,
   * so the entrance pixel is the spawn's key and no map id needs comparing. Outside a dungeon nothing is "in" one, so
   * the mode is asked first.
   */
  const _insideSpawn = (key) => (cx.modes?.mode ?? 'exterior') === 'dungeon'
    && `${cx.playerTravelPixel().x},${cx.playerTravelPixel().y}` === key;
  /**
   * The short clock starts here: the dungeon context tells the host the place is empty (every foe dead, every pile
   * taken), and the pixel is the entrance's, which is the spawn's key. A real dungeon's key is simply not in the
   * ledger and `clear` on it would invent a row, so the spawn flag is checked before the ledger is touched.
   */
  const _noteSpawnCleared = () => {
    const p = cx.playerTravelPixel();
    const key = `${p.x},${p.y}`;
    markDungeonCleared(mapNoteIdOf(cx.locationIndex.get(key)));   // the map marks any dungeon cleared, spawned or not
    if (!cx.locationIndex.get(key)?.spawned) return;
    if (cx.locationIndex.get(key).superTier) return;   // SD2b: a Hollow's life is the hub's record - a cleared one is not two days from gone
    if (cx.locationIndex.get(key).wildHall) return;   // AUDIT SPAWN-REBIRTH F6: nor is a Wild Zone hall's - its day is the hub's (net/wild/wildLaw.js)
    cx._spawnLedger.clear(key, cx._spawnClock());
    owSayRow(key);   // OW6L: and the cell hears the short clock start
  };
  // OW6L (the player: "Everything needs that persistence between players in the overworld"): THE CELL'S
  // OVERWORLD LEDGER (net/overworldLaw.js, kept by the relay's cell room; net/online.js sendOverworld / onOverworld).
  // What I spend - a band fought or escaped (TV7), a raider come alongside or outsailed (OWS3) - and a spawned
  // dungeon's clocks - its first entry here, its first clear (TTL1, SPAWN-REBIRTH) - are said to the cell I stand in, which keeps them
  // and says them to every player there, and to one who walks in later in its welcome: a band someone fought is gone
  // for everyone for its life, not only for those whose frames heard it (TV7b's word reached three pixels, that minute);
  // and every player's spawned dungeons run out on the SAME clocks - the earliest sight and the earliest clear anyone
  // had (the spawn ledger's merge), where each client's own clocks let two players disagree for days whether one stood.
  // A word the cell did not take (the gate shut, a socket down, a dungeon's room rather than a cell) is said again.
  // Declared ahead of the spawn roll below, whose first sight said its row during the boot's own builds (BOOT-TDZ; SPAWN-REBIRTH: a
  // first entry says it now, and a save loaded straight into a spawn enters it during the boot).
  const OW_SAY_MS = 1000;   // how often what is owed is said (the session's own bucket is OW_HZ_MAX a second)
  const OW_SAY_KEEP_MS = 10 * 60 * 1000;   // a row owed past this is let go (my ledger keeps it; the cell's behind-answer heals)
  const OW_SAY_MAX = 64;   // and never more owed than this, the oldest let go
  const _owSay = { sp: new Map(), dg: new Map() };   // id -> since; key -> since
  let _owSaidAt = -Infinity;
  /** OW6L: a band or a raider spent here - owed to the cell. */
  function owSaySpent(id) { _owSay.sp.delete(id); _owSay.sp.set(id, performance.now()); owSayBound(_owSay.sp); }
  /** OW6L: a spawned dungeon's row (its first entry, its clear) - owed to the cell as my ledger has it now. */
  function owSayRow(key) { if (!cx._spawnLedger.wireRow(key)) return; _owSay.dg.delete(key); _owSay.dg.set(key, performance.now()); owSayBound(_owSay.dg); }
  function owSayBound(m) { while (m.size > OW_SAY_MAX) m.delete(m.keys().next().value); }
  /** OW6L: what is owed, said (a second apart at most) - what the cell took no longer owed; a spent id of a life gone, and
   *  a row owed too long, let go (the cell drops the one quietly, and its behind-answer heals the other). */
  function overworldLedgerFrame(now) {
    if (!cx.online?.owOk || now - _owSaidAt < OW_SAY_MS || (!_owSay.sp.size && !_owSay.dg.size)) return;
    _owSaidAt = now;
    // AUDIT SPAWN-REBIRTH F1: WHAT IS OWED WAITS FOR A CELL. A first entry and a clear are made underground, with my socket
    // in the dungeon's room, where nothing is said (online.js sendOverworld: a cell's alone) - and a row owed past
    // OW_SAY_KEEP_MS was let go there, so a run longer than that never told the cell it had begun. Its keep is counted
    // from the cell it is said in
    if (!isCellRoom(cx.online.room)) { for (const k of _owSay.dg.keys()) _owSay.dg.set(k, now); return; }
    const bandLife = Math.floor(cx.bandNowMs() / BAND_LIFE_MS), raidLife = Math.floor(cx.raidNowMs() / RAIDER_LIFE_MS);
    for (const id of [..._owSay.sp.keys()]) if ((id[0] === 'b' ? bandLifeOf(id) < bandLife - 1 : raiderLifeOf(id) < raidLife - 1)) _owSay.sp.delete(id);
    for (const [key, since] of [..._owSay.dg]) if (now - since > OW_SAY_KEEP_MS) _owSay.dg.delete(key);
    if (_owSay.sp.size) for (const id of cx.online.sendOverworld('sp', [..._owSay.sp.keys()])) _owSay.sp.delete(id);
    if (_owSay.dg.size) {
      const rows = [..._owSay.dg.keys()].map((k) => cx._spawnLedger.wireRow(k)).filter(Boolean);
      for (const r of cx.online.sendOverworld('dg', rows)) _owSay.dg.delete(`${r[0]},${r[1]}`);
    }
  }
  /**
   * The cell's word (its ledger's welcome, or a change) on my own cell's socket or a halo's: a spent band or raider
   * is spent here (a chase of it ends), and every row is min-merged into my spawn ledger (a spawn whose clocks ran
   * out on someone else's sight is gone here too; the Overworld's list is read again).
   */
  function overworldLedgerHeard(msg) {
    if (msg?.k === 'sp') {
      for (const id of msg.ids) {
        if (id[0] === 'b') { cx._bandSpent.add(id); cx._bandChase.delete(id); cx._bandPeer.delete(id); }
        else { cx.tvRaid.spent.add(id); cx.tvRaid.chase.delete(id); cx.tvRaid.peer.delete(id); }
      }
      return;
    }
    if (msg?.k !== 'dg') return;
    let moved = false;
    const now = cx._spawnClock();   // a heard row of a life that is over is none, and gives way to a later life's
    for (const [px, py, seen, cleared] of msg.rows) moved = cx._spawnLedger.merge(`${px},${py}`, seen, cleared, now) || moved;
    if (moved) cx.tvDng.at = null;   // the Overworld's dungeons read again: a spawn now gone leaves its list
  }
  /** OW6L: a spawn's first entry here - its long clock started, and the cell told (an entry already in my ledger - my own,
   *  or the cell's merged in - starts nothing and says nothing). the one door that starts it - entering
   *  (onDungeonSpawned), never a pixel streaming in - and a row of a life that is over is none (the ledger's `has`). */
  function _spawnSeen(key) {
    if (cx.locationIndex.get(key)?.superTier) return;   // SD2b: never a Hollow's - its life is the hub's record, not a spawn's clocks
    if (cx.locationIndex.get(key)?.wildHall) return;   // AUDIT SPAWN-REBIRTH F6: nor a Wild Zone hall's - its day is the hub's; noted, it was taken out at its pixel's next build fourteen real hours on, and on a pixel the spawn roll also holds the cell took the row
    const now = cx._spawnClock();
    const fresh = !cx._spawnLedger.has(key, now);
    cx._spawnLedger.note(key, now);
    if (fresh) owSayRow(key);
  }
  const _spawnUnroaded = new Set();   // spawned keys decided before the road network landed
  /** SPAWN-ROADS: the roads sweep's first act - a ruin decided before the network landed that a path crosses
   *  is taken back (the index and its TTL clock), unless the player stands in it (TTL1's own exception); its
   *  pixel was built without roads, so the sweep rebuilds it and the stream asks spawnedDungeonAt again. */
  function _dropRoadedSpawns() {
    const net = cx.terrainGen.roads();
    if (!net) return;
    if (_spawnUnroaded.size) cx._locIndexGen += 1;   // AUDIT OW4 D5: the sweep may take spawns back (a bump for none costs one list)
    for (const key of _spawnUnroaded) {
      const [px, py] = key.split(',').map(Number);
      if (!pathFreePixel(net, px, py) && !_insideSpawn(key)) { cx.locationIndex.delete(key); cx._spawnLedger.forget(key); }
    }
    _spawnUnroaded.clear();
  }

  const wdunDayNow = () => Math.floor((Date.now() + cx._wdunSkew) / WDUN_DAY_MS);
  /** May a hall stand on this pixel: the game's own places never (not on one, not beside one), never the sea, never a
   *  wet one - read off the map files every client holds alike (a mod's own rows are not, so they are not asked). */
  const wildHallFree = (x, y) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (cx._bountyLocPixels.has(`${x + dx},${y + dy}`)) return false;
    return cx.maps.getClimateIndex(x, y) !== CLIMATES.Ocean && cx._spawnGround(x, y);
  };
  let _wdCache = null;
  /** The day's halls `[{ x, y, ring, key }]` over the zone's `mask` (null where there is no zone). */
  const wildActiveOf = (mask) => {
    if (!mask) return null;
    const day = wdunDayNow();
    if (_wdCache?.day === day && _wdCache.mask === mask) return _wdCache.active;
    _wdCache = { day, mask, active: wildHallPicks(mask, wildHallFree, day) };
    return _wdCache.active;
  };
  let _wildHallTemplates = null;

  /** The hall on this pixel today over the zone's `mask`, stood in the index (a clone of a real dungeon - never a
   *  graveyard's - on the zone's own lane of map ids, always elite, its tier on it), or null. */
  const wildHallStandOf = (mask, px, py) => {
    const hall = wildHallAt(wildActiveOf(mask), px, py);
    if (!hall) return null;
    const key = `${px},${py}`, day = wdunDayNow();
    const had = cx.locationIndex.get(key);
    if (had?.wildHallDay === day) return had;
    _wildHallTemplates ??= spawnTemplates(cx.locationIndex.values(), isMainStoryDungeon).filter(wildHallTemplateOk);
    const template = pickTemplate(_wildHallTemplates, WDUN_SALT, px, py);
    if (!template) return null;
    const regionIndex = cx.maps.getRegionIndexAt(px, py);
    const loc = synthesizeDungeonLocation(template, { salt: WDUN_SALT, px, py, elite: true, where: {
      regionIndex, regionName: REGION_NAMES[regionIndex], politic: cx.maps.getPoliticIndex(px, py), climate: getWorldClimateSettings(cx.maps.getClimateIndex(px, py)),
    } });
    loc.wildHall = { ring: hall.ring, key };
    loc.wildHallDay = day;
    loc.name = `Elite ${template.name} (${px},${py})`;
    cx.locationIndex.set(key, loc);
    cx._wildHallKeys.add(key);
    cx._locIndexGen += 1;
    return loc;
  };
  const spawnedDungeonAt = (px, py) => {
    if (!params.has('online')) return null;
    try {
      { const _wm = wildMaskOf(cx.maps); if (_wm && wildInside(_wm, px, py)) return wildHallStandOf(_wm, px, py); }   // the stand over the mask just read, never the session's (declared far below this build)   // PVPDUNGEONS: the spawner is excluded in the zone - only the tier rules stand halls there (the day's hall on this pixel, or nothing)
      if (!spawnsDungeon(cx._spawnSalt, px, py) || cx.maps.getClimateIndex(px, py) === CLIMATES.Ocean || !cx._spawnGround(px, py)) return null;
      // (Nerd-Garden-Co: "Anyway to have things avoid being on a road?"): no ruin on a pixel a road,
      // track, river or stream crosses (spawnedDungeons.js pathFreePixel). Online the network is the room's (the
      // lane forces Basic Roads, onlineLane.js ONLINE_ROOM_MOD_KEYS), so every client asks the same bytes. Asked
      // BEFORE the network lands, the answer is PROVISIONAL: the ruin stands for now and its key is kept, and the
      // roads sweep (sweepRoadless) takes back every provisional one a path crosses before it rebuilds the pixels.
      const net = cx.terrainGen.roads();
      if (net && !pathFreePixel(net, px, py)) return null;
      // ...and not while the player is in it. The creator's rule says so twice ("when there is no player in it"), and
      // this is where it is kept: a pixel is only rebuilt from the overworld, so the one dungeon that could be
      // underfoot is the one the mode machine is standing in. Its time runs out the moment they leave.
      const key = `${px},${py}`;
      // Gone is gone: the ledger's row is kept (its clocks keep it expired as the calendar goes on, and it rides the
      // save), so the pixel stays empty. It was forgotten here, and the roll is a pure hash of the pixel, so the very
      // next ask (the build's own, a moment after buildPixel's probe had asked) stood the same dungeon again on a
      // fresh seven days. Spawned dungeons should expire and be removed. It is gone until it stands again:
      // REBIRTH_TTL_DAYS after it died the row is of a life that is over, `expired` answers false, and the same
      // dungeon stands here with no clock running until a player enters it.
      if (cx._spawnLedger.expired(key, cx._spawnClock()) && !_insideSpawn(key)) {
        cx._locIndexGen += 1;   // AUDIT OW4 D5
        cx.locationIndex.delete(key);
        return null;
      }
      const loc = _spawnCloneAt(px, py);
      if (!loc) return null;
      cx._locIndexGen += 1;   // AUDIT OW4 D5
      cx.locationIndex.set(key, loc);
      if (!net) _spawnUnroaded.add(key);   // decided without the network - the sweep asks again
      // standing it starts NO clock - the seven days start when a player enters it (onDungeonSpawned).
      // A first sight here started them for every spawn within the terrain distance of a road walked, entered or not
      return loc;
    } catch (e) { console.warn('[spawned dungeons]', px, py, e?.message ?? e); return null; }
  };
  /**
   * What stands on a pixel being built: its place in the index, unless that is a spawn whose time has run out with
   * nobody in it, in which case it leaves the index and the pixel is built empty; else what spawnedDungeonAt stands.
   * The build took the index's word for a spawn it held, so one stood again at every rebuild whatever its clocks
   * said, while the Overworld (tvSpawnGone) had it gone.
   */
  function _locationToBuild(px, py) {
    if (cx.etherSea && inEther(px, py)) return etherPlaceAt(px, py);   // ETHER-PLACES: an isle's place, or the open sea's none
    const key = `${px},${py}`;
    const loc = cx.locationIndex.get(key);
    if (loc?.spawned && !loc.wildHall && cx._spawnLedger.expired(key, cx._spawnClock()) && !_insideSpawn(key)) {   // AUDIT SPAWN-REBIRTH F6: a hall's day is its own
      cx._locIndexGen += 1;   // AUDIT OW4 D5
      cx.locationIndex.delete(key);
      return null;
    }
    return loc || spawnedDungeonAt(px, py);
  }
  /** ETHER-PLACES (world/etherPlaces.js): THE PLACE AN ISLE'S CENTRE PIXEL STANDS - a port's town or a ruin's dungeon,
   *  cloned off the game's own rows under the isle's own id, name and index, the region it answers for the Eltheric Isles'
   *  (etherPlaces.js ETHER_REGION) and its climate the isle's - stood in the index once (a building's door, a quest's
   *  site and a save's records read it there), or null: the open sea, an isle's other pixels, a wild isle, a rock. */
  function etherPlaceAt(px, py) {
    const key = `${px},${py}`;
    const had = cx.locationIndex.get(key);
    if (had?.ether) return had;
    const isle = isleAt(px, py);
    if (!isle || isle.px !== px || isle.py !== py) return null;
    const loc = etherPlaceClone(isle);
    if (!loc) return null;
    cx._locIndexGen += 1;
    cx.locationIndex.set(key, loc);
    return loc;
  }
  /** an isle's place, cloned and NOT stood (etherPlaceAt stands it as its pixel builds) - the Overworld marks a
   *  far isle's place without building it (tvSpawnAt's law), or null: a wild isle, a rock, no templates. */
  function etherPlaceClone(isle) {
    const template = etherTemplateOf(cx._etherTemplates, isle);
    if (!template) return null;
    return synthesizeEtherLocation(template, isle, { regionIndex: ETHER_REGION, regionName: REGION_NAMES[ETHER_REGION] ?? ETHER_REGION_NAME, politic: 128 + ETHER_REGION, climate: getWorldClimateSettings(isle.climate) });   // AUDIT CAPTAIN'S SEA P8: its region's own name - the quests resolve and gate a site by it
  }
  /** AUDIT OW4 D4: THE CLONE a pixel's spawn IS - the template its hash picks, dressed as where it stands (region, politic,
   *  climate, elite). Pure in the salt, the pixel and the map files, so the one answer serves spawnedDungeonAt (which stands
   *  it) and the Overworld's far found spawns (tvSpawnAt, which marks it without building its pixel). */
  function _spawnCloneAt(px, py) {
    _spawnTemplates ??= spawnTemplates(cx.locationIndex.values(), isMainStoryDungeon);
    const template = pickTemplate(_spawnTemplates, cx._spawnSalt, px, py);
    if (!template) return null;
    const regionIndex = cx.maps.getRegionIndexAt(px, py);
    return synthesizeDungeonLocation(template, { salt: cx._spawnSalt, px, py, where: {
      regionIndex, regionName: REGION_NAMES[regionIndex], politic: cx.maps.getPoliticIndex(px, py), climate: getWorldClimateSettings(cx.maps.getClimateIndex(px, py)),
    }, elite: isEliteSpawn(cx._spawnSalt, px, py) });   // ELITE: the same hash on every client
  }
  /** AUDIT OW4 D2: HAS A SPAWN'S TIME RUN OUT - the spawned feature's own test (spawnedDungeonAt's: the ledger's two
   *  clocks, never while the player is in it), asked NOW: the index lets an expired spawn go only when its pixel next
   *  builds, and until then its plate stood and its walk went. AUDIT OW5b D2: gone FROM THE GROUND - one standing on built
   *  ground stands until that ground is next built (_locationToBuild takes it out then), and its plate stands with it.
   *  FIELD BUGS 29h (SPAWN-PLATE; the Discord: "Elite Dungeons that despawn stay on map ... no entrance anymore but are
   *  still marked"): standing on the ground is the BUILD's word - whether the pixel stood a location, never that it is
   *  built. A pixel built after the clock ran out is built EMPTY, and read as built it kept its found plate (the store
   *  files a spawn for good) and its walk to bare grass whenever the traveller came within the grid.
   *  AUDIT SPAWN-REBIRTH F2: and the build's word BOTH WAYS - a pixel built empty while its spawn was dead stands none
   *  until it is built again, though the spawn has stood again since (its time over, `expired` answers false: the plate
   *  and the walk came back over the same bare grass, 29h's report the other way round); off the built ground, the clocks. */
  const tvSpawnGone = (x, y) => { const key = `${x},${y}`; if (_insideSpawn(key)) return false; const b = cx.built.get(key); return b ? b.location == null : cx._spawnLedger.expired(key, cx._spawnClock()); };
  /** AUDIT OW4 D4: WHAT spawnedDungeonAt WOULD STAND on a pixel it has not built - its own gates (the sea, a path across
   *  the pixel, the clocks; the roll and the page are asked by the caller) and its clone, with none of its writes (the
   *  index, the roads' provisional keys): a far found spawn is marked, never built. */
  function tvSpawnAt(px, py) {
    if (cx.maps.getClimateIndex(px, py) === CLIMATES.Ocean || !cx._spawnGround(px, py) || tvSpawnGone(px, py)) return null;
    const roads = cx.terrainGen.roads();
    return roads && !pathFreePixel(roads, px, py) ? null : _spawnCloneAt(px, py);
  }
  /**
   * What stands on a pixel, built or not: the index's place, else the spawn its roll would stand (online, side-effect
   * free: tvSpawnAt). A member walking to the leader's spawn read the index alone, and a far spawn their own pixels
   * had never built was a bare spot to them.
   */
  const tvLocationAt = (x, y) => cx.locationIndex.get(`${x},${y}`) ?? (params.has('online') && !inEtherLaw(x, y) && spawnsDungeon(cx._spawnSalt, x, y) ? tvSpawnAt(x, y) : null);   // ETHER-PLACES: no spawn past the Veil - the isles stand their own
  /** AUDIT LANDFORMS B1: landformLiftAt's pixels not built yet - what the build will stand there: the index's place, else
   *  online the spawn its roll stands; one past its time with nobody in it is built empty (_locationToBuild), read here
   *  without taking it out of the index. AUDIT LANDFORMS II F1: declared here, beside the build's own answer, so it is the
   *  whole answer before anything can ask it. It was bound beside the Overworld's probes, far below the boot's load
   *  (`await worldQuickLoad({ ...bootLoadPick, snap })`) - online the only load - so that load stood a spawn's records on
   *  the wild lift and every later save wrote them on the spawn's: a camp at a spawned dungeon drifted by up to 24 m a
   *  session (the Citadel of Copperton), and a camp is never stood again. */
  const _liftLocationAt = (x, y) => (cx.locationIndex.get(`${x},${y}`)?.spawned && tvSpawnGone(x, y) ? null : tvLocationAt(x, y));

  return { bootSnap, techniqueKeyWord, logRoads, rebuildRoadless, sweepRoadless, landformsHere, climates3x3, halfWidthsOf, sweepWodLate, sweepSdLate, wodPathsPoint, sweepGateClear, classicRow, boardSplitOf, legacyOnlineHomesRead, lookOfHome, announceNearbySpawns, _insideSpawn, _noteSpawnCleared, owSaySpent, owSayRow, owSayBound, overworldLedgerFrame, overworldLedgerHeard, _spawnSeen, _dropRoadedSpawns, wdunDayNow, wildHallFree, wildActiveOf, wildHallStandOf, spawnedDungeonAt, _locationToBuild, etherPlaceAt, etherPlaceClone, _spawnCloneAt, tvSpawnGone, tvSpawnAt, tvLocationAt, _liftLocationAt, _owSay };
}
