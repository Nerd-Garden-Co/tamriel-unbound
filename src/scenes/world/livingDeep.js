// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the weather and the living world's index - the fog row, the snow's ids and bodies, the ripples, the weather's terms and its change, the living rates and regard, the lights' hours, the person textures, the towns and dungeons by region and near, the routes, the places and their turns, the deaths and the slain (the world.js split, WORLD-SPLIT section 3).
// createLivingDeep(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { getWorldClimateSettings, longitudeLatitudeToMapPixel } from '../../formats/mapsFile.js';
import { hasPort } from '../../systems/travel/travelPorts.js';
import { BOAT_STIR, BOAT_WAKE_SPEED, RIPPLE_CELLS, RIPPLE_SPAN } from '../../world/water/waterRipples.js';
import { SEASON } from '../../world/climateSwaps.js';
import { mintResident } from '../../systems/livingWorld/census.js';
import { cycleOf, paceScale, placeCycle } from '../../systems/livingWorld/trips.js';
import { placeAt, turnKey } from '../../systems/livingWorld/lives.js';
import { PERSON_MOVE_SPEED } from '../../characters/mobile/mobilePerson.js';
import { CLASSIC_MINUTES_PER_SECOND } from '../../systems/worldTick.js';
import { timeScale as worldTimeScale } from '../../systems/timeScale.js';
import { LAB_DIM } from '../../render/labGrass.js';
import { BODY_CAPSULE_RADIUS } from '../../systems/spellcast.js';
import { isFamilyRes } from '../../systems/legacy/household.js';
import { isCityLightsOn } from '../../world/worldClock.js';
import { populatesWanderingNpcs } from '../shared.js';
import { skyMinutesPerMsAt } from '../../net/skyLaw.js';
import { fogForWeather, LightningPlayer, precipitationForWeather, scaleFogForDistance, skyOffsetForWeather, weatherSunlightScale } from '../../world/weather.js';
import { PrecipitationRenderer } from '../../render/precipitation.js';
import { currentFieldCells } from '../../systems/weather/weatherSim.js';
import { fieldFromNative, nativeFromField } from '../../systems/weather/weatherField.js';
import { cellOfField } from '../../render/volumetricClouds.js';

export function createLivingDeep(cx) {
  const { _hubRows, fogDistance, maps, params, renderer, sky, weatherSeed } = cx;

  // WeatherManager's fog settings are the mod's while Dynamic Skies
  // is the sky - and INSTALLED VERBATIM (BLBSkybox.SetFogDistance writes
  // the row's end distance as authored, AUDIT 61): EV4's distance scale
  // is the port's law over DFU's own 0..2400 row and does not stretch
  // the mod's 2000..3600.
  const weatherFogRow = (w) => (sky.dynamic ? fogForWeather(w, sky.fogSettings) : scaleFogForDistance(fogForWeather(w), fogDistance));

  const _snowIds = new WeakMap();
  let _snowNextId = 0;
  const snowIdOf = (o) => { if (!o) return 0; let id = _snowIds.get(o); if (id === undefined) { id = ++_snowNextId; _snowIds.set(o, id); } return id; };

  /**
   * Who walks the snow: the player (the fly camera: the tiers round the eye, no tracks), the street's foes and its
   * watch (an EnemyMotor's CharacterController), the town's people (a MobilePersonNPC: a citizen) and the bodies
   * lying in it (the corpse markers, scene).
   */
  const snowPlayer = () => (cx.walkMode && cx.playerSpawned
    ? { x: cx.player.pos[0], y: cx.player.pos[1], z: cx.player.pos[2], grounded: !!cx.player.grounded, swimming: !!cx.player.swimming, levitating: !!cx.player.levitating }
    : { x: cx.cam.pos[0], y: cx.cam.pos[1], z: cx.cam.pos[2], grounded: false, swimming: false, levitating: true });
  const snowNpcs = () => {
    const out = [];
    for (const f of cx.exteriorFoes.foes) if (!f.dead && f.ai?.feet) out.push({ id: f, x: f.ai.feet[0], z: f.ai.feet[2], active: true, grounded: !!f.ai.isGrounded, radius: BODY_CAPSULE_RADIUS, citizen: false });
    for (const g of cx.cityGuards.guards) if (!g.dead && g.ai?.feet) out.push({ id: g, x: g.ai.feet[0], z: g.ai.feet[2], active: true, grounded: !!g.ai.isGrounded, radius: BODY_CAPSULE_RADIUS, citizen: false });
    for (const seat of cx._livePersons) out.push({ id: seat.person, x: seat.pos[0], z: seat.pos[2], active: true, grounded: true, radius: 0, citizen: true });
    return out;
  };
  const snowBodies = () => cx.exteriorFoes.physicalCorpses().concat(cx.cityGuards.physicalCorpses());

  /** WATER-NEXT 4: one step of the ripple field - recentred on the eye, stirred by the player in the water and by every
   *  boat afloat under way, stepped at its fixed rate, and handed to the renderer for this frame's water. AUDIT
   *  WATER-NEXT P3/m12: the hosts' one stir (world/water/waterRipples.js createRippleStir) on the frame's clock - no closure
   *  or array a frame - and a hull stirs only under way (BOAT_WAKE_SPEED). */
  function stirRipples(dt, nowMs) {
    if (!cx.ripples) return;
    cx.ripples.begin(dt, cx.cam.pos[0], cx.cam.pos[2]);
    if (cx._rippleOnWater) cx.ripples.stir(cx.player, cx.player.pos, !!(cx.player.isPlayerSwimming || cx.player.swimming), nowMs);   // AUDIT WATER-NEXT F4: outdoors the swimmer is isPlayerSwimming (swimming is Deep Waters' forge's)
    for (const boat of cx.csaRuntime?.AllBoats ?? []) {
      const g = boat.GameObject;
      if (g?.activeSelf && g.position) cx.ripples.stir(boat, g.position, true, nowMs, BOAT_STIR, BOAT_WAKE_SPEED);
    }
    cx.ripples.end(dt);
    renderer.setWaterRipples(cx.ripples.field, RIPPLE_SPAN, RIPPLE_CELLS);
  }

  const gateSkyTranslate = (px, py) => cx.state.pixelTranslation(px, py, cx._gateSkyT);

  const weatherTerms = () => ({ sun: cx.weatherSun, dim: LAB_DIM[cx.weather] ?? 1, fog: cx.weatherFog });

  /** the player's place in the field's metres, the map's climate lookup, and the field's cells in this host's space for the clouds. */
  const fieldXZ = () => { const wc = cx.state.worldCoords(cx.walkMode ? cx.player.pos : cx.cam.pos); return fieldFromNative(wc.x, wc.z); };
  const climateAt = (px, py) => maps.getClimateIndex(px, py);

  const fieldCellsHere = () => currentFieldCells().map((c) => cellOfField(c, (x, z) => { const n = nativeFromField(x, z); return cx.state.localFromWorld(n[0], n[1]); })).filter(Boolean);   // the map's cells carry their importance and rank to the renderer's pick; a storm cell its clip

  function applyWeather(w) {
    const changed = w !== cx.weather;   // OnWeatherChange is a change, not a re-derive
    cx.weather = w;
    cx.weatherFog = weatherFogRow(w);   // EV4; DS1: the mod's table, unscaled
    cx.weatherSkyOffset = skyOffsetForWeather(w, weatherSeed);   // SetRainOvercast's 50/50 pick, re-rolled per change
    cx.weatherSun = weatherSunlightScale(w, cx.season === SEASON.Winter);
    cx.precipMode = precipitationForWeather(w);
    if (cx.precipMode && cx.precipMode !== 'sand' && !cx.precip) cx.precip = new PrecipitationRenderer(renderer.gl, cx.precipOpts);   // WEATHER2d: the sand is not the rain program's
    cx.lightning = w === 'thunder'
      ? (cx.lightning ?? new LightningPlayer(Number(params.get('wseed')) || 1)) : null;
    if (changed) cx._onWeatherChange?.(w);
  }

  // LW2 (LW0 decisions 2-3): THE LIVING WORLD'S CLOCK is the sky's minute, and its
  // people walk at DFU's 1.3 m/s - so their pace in the sky's minutes is that over the clock's rate: the sky's own online
  // (twenty-four a real minute, every reader the same), the calendar's twelve offline. A journey speeds the calendar
  // and the people with it (`livingRate`); online it moves no shared clock.
  const livingBaseRate = () => (params.has('online') ? skyMinutesPerMsAt(Date.now() + cx._sharedOffsetMs) * 1000 : CLASSIC_MINUTES_PER_SECOND);
  const livingRate = () => (params.has('online') ? livingBaseRate() : CLASSIC_MINUTES_PER_SECOND * worldTimeScale());

  /** LW16: a resident's regard of the one played - their own where they have one, else (one of the town the street
   *  stands) a stranger's by its repute (systems/livingWorld/carried.js): read, never stored */
  const livingRegardOf = (res, day) => {
    const lt = cx.livingRelations.known(res.id) ? null : cx.livingTownOfMap(res.town);
    return lt ? lt.reputeAt().regard : cx.livingRelations.regard(res.id, day);
  };

  // Outdoor music. AssignPlaylist's City/Wilderness arms: night overrides everything, and by day the weather picks
  // the list (SongManager.cs:585-612). The pick itself is DFU's day-seeded branch, so a location's song is stable
  // until midnight.

  const lightsOnAt = (minute) =>
    params.has('window') ? params.get('window') === 'night' : isCityLightsOn(minute);

  let _personTexLoad = null;
  // BUILD-RETRY: a load that failed is no answer - kept, one failed read of
  // one person archive failed every populated pixel's build for the rest of the session; the next town asks again
  const ensurePersonTex = () =>
    (_personTexLoad ??= Promise.all(cx.personArchives.map(async (a) => cx.personTex.set(a, await cx.getTexture(a))))
      .catch((e) => { _personTexLoad = null; throw e; }));

  // The living world's roads. The trips are pure (systems/livingWorld/trips.js);
  // their world is this host's: the towns (the game's own rows, since a mod's addition stands on one client and not
  // another; the populated types, each as its MAPS row says it: its blocks, its climate's people, its region, its
  // port) and the way between two, the Travel Options planner's on the Basic Roads mod's roads (the follow key's and
  // the static's own: its bytes or none), asked once a pair in one direction (the lower map id first, the other its
  // reverse) so every client walks the same way, a few a frame. A traveller's trip of a cycle never changes, so the
  // book keeps every one it has made.
  let _livingTowns = null;
  /** AUDIT LEGACY III W1: the game's rows let go once both indices that read them stand. */
  const releaseHubRows = () => { if (_livingTowns && cx._livingDungeons) _hubRows.length = 0; };
  /** LW12: a region's towns (the index's, by region). @type {Map<number, any[]> | null} */
  let _livingByRegion = null;
  const livingTownsOfRegion = (region) => {
    if (!_livingByRegion) {
      _livingByRegion = new Map();
      for (const t of livingTownsIndex().values()) { const k = t.region | 0; if (!_livingByRegion.has(k)) _livingByRegion.set(k, []); _livingByRegion.get(k)?.push(t); }
    }
    return _livingByRegion.get(region | 0) ?? [];
  };
  const livingTownsIndex = () => {
    if (_livingTowns) return _livingTowns;
    _livingTowns = new Map();
    for (const loc of _hubRows) {
      const md = loc.mapTableData;
      if (!md || !populatesWanderingNpcs(md.locationType)) continue;
      const p = longitudeLatitudeToMapPixel(md.longitude, md.latitude);
      const ed = loc.exterior?.exteriorData;
      _livingTowns.set(p.y * 1000 + p.x, {
        mapId: md.mapId >>> 0, name: String(loc.name ?? ''), px: p.x, py: p.y, type: md.locationType, region: loc.regionIndex,
        people: getWorldClimateSettings(maps.getClimateIndex(p.x, p.y))?.people, blocks: Math.max(1, (ed?.width ?? 1) * (ed?.height ?? 1)),
        w: Math.max(1, ed?.width ?? 1), h: Math.max(1, ed?.height ?? 1),   // WALL-WAY: its grid's own shape - a road party leaves it past its walls
        port: hasPort(md.mapId),
      });
    }
    releaseHubRows();
    return _livingTowns;
  };

  const livingDungeonsIndex = () => {
    if (cx._livingDungeons) return cx._livingDungeons;
    cx._livingDungeons = new Map(); cx._livingDungeonById = new Map();
    for (const loc of _hubRows) {
      const md = loc.mapTableData;
      if (!md || !cx.LIVING_DIVE_TYPES.has(md.locationType)) continue;
      const p = longitudeLatitudeToMapPixel(md.longitude, md.latitude);
      const d = { mapId: md.mapId >>> 0, name: String(loc.name ?? ''), px: p.x, py: p.y, type: md.locationType, region: loc.regionIndex, blocks: 1, dungeon: true, dungeonType: md.dungeonType ?? 0 };
      cx._livingDungeons.set(p.y * 1000 + p.x, d); cx._livingDungeonById.set(d.mapId, d);
    }
    releaseHubRows();
    return cx._livingDungeons;
  };
  const _livingDungeonsNear = new Map();
  const livingDungeonsNear = (px, py, r) => {
    const key = `${px},${py},${r}`;
    let got = _livingDungeonsNear.get(key);
    if (got) return got;
    got = [];
    const idx = livingDungeonsIndex();
    for (let y = py - r; y <= py + r; y++) for (let x = px - r; x <= px + r; x++) { const d = idx.get(y * 1000 + x); if (d) got.push(d); }
    got.sort((a, b) => a.mapId - b.mapId);
    if (_livingDungeonsNear.size > 512) _livingDungeonsNear.clear();
    _livingDungeonsNear.set(key, got);
    return got;
  };
  const _livingNear = new Map();
  const livingTownsNear = (px, py, r) => {
    const key = `${px},${py},${r}`;
    let got = _livingNear.get(key);
    if (got) return got;
    got = [];
    const idx = livingTownsIndex();
    for (let y = py - r; y <= py + r; y++) for (let x = px - r; x <= px + r; x++) { const t = idx.get(y * 1000 + x); if (t) got.push(t); }
    got.sort((a, b) => a.mapId - b.mapId);
    if (_livingNear.size > 512) _livingNear.clear();
    _livingNear.set(key, got);
    return got;
  };

  const livingRouteOf = (a, b) => cx.livingWays.wayOf(a, b);

  let _livingWaysSeen = 0;
  /** the trips' memo kept to its bound and to the network's generation by every reader (the roads', the deep's
   *  and the towns' - only the towns' asked it, and a long stay below grew it unbounded). */
  const livingMemoFresh = () => { if (cx._livingTripMemo.size > 40000 || cx.livingWays.generation !== _livingWaysSeen) { cx._livingTripMemo.clear(); _livingWaysSeen = cx.livingWays.generation; } };
  // The lives and the trouble (lives.js, trouble.js): who holds each traveller's place in a cycle (the census's
  // newcomer after a death on the road; nobody while the place stands empty) and what befalls each party, read over
  // the character's own turns of fate (relations.js); each kept in a book, made again when a turn is made or a save
  // loaded.
  const _livingTownById = new Map();
  const livingTownOfId = (id) => { if (!_livingTownById.size) for (const t of livingTownsIndex().values()) _livingTownById.set(t.mapId, t); return _livingTownById.get(id) ?? null; };
  const _livingPlaces = new Map();

  let _livingTurnsRel = null, _livingTurnsV = -1;
  const livingTurnsFresh = () => {
    const v = cx.livingRelations.turnsVersion();
    if (_livingTurnsRel === cx.livingRelations && _livingTurnsV === v) return;
    _livingTurnsRel = cx.livingRelations; _livingTurnsV = v;
    _livingPlaces.clear(); cx._livingFates.clear(); cx._livingTripMemo.clear();
  };
  /** A resident's place in cycle `k`: who holds it (null: empty), whether the road takes its holder that cycle, and (LW7)
   *  the minute a hand took them (null: none) - a townsperson's as a traveller's, the newcomer the census's own mint. */
  const livingPlaceOf = (res, k) => {
    const key = turnKey(res, k);
    let got = _livingPlaces.get(key);
    if (!got) {
      const pl = placeAt(res, k, cx.livingRelations.turns());
      const town = pl.vacant || pl.holder == null ? null : livingTownOfId(res.town);
      const holder = pl.vacant ? null : pl.holder == null ? res
        : (town ? mintResident(town, res.roll ?? 't', res.slot, res.job, { gen: pl.holder, home: res.home, work: res.work, faction: res.faction }) : res);
      got = { holder, dies: !pl.vacant && pl.dies, hand: pl.hand };
      if (_livingPlaces.size > 30000) _livingPlaces.clear();
      _livingPlaces.set(key, got);
    }
    return got;
  };
  const livingScale = () => paceScale(PERSON_MOVE_SPEED / livingBaseRate());
  /** LW7: the cycle a resident's place lives by on `day` - a traveller's (placeCycle, over their town's roster), else the
   *  resident's own (cycleOf: a townsperson's place keeps a cycle too, for the lives to read a hand's death by). */
  const livingCycleOf = (res, day) => {
    if (res.roll !== 't') return cycleOf(res, day, livingScale()).k;
    const town = livingTownOfId(res.town);
    const roster = town ? cx.livingTripWorld.rosterOf(town) : [];
    return placeCycle(roster.find((r) => r.slot === res.slot) ?? res, roster, day, livingScale());
  };
  /** LW7: THE HAND DEATHS (lives.js handDeath) - whether a hand took a resident by minute `t`, and the player striking one
   *  down at `t` (the turn at their place and cycle, with whether it was seen and the name they bore). */
  const livingDeadAt = (res, t) => {
    if (isFamilyRes(res)) return false;   // LEGACY-HOME: one of the line dies in the family's record, and stands no more
    const turns = cx.livingRelations.turns();
    if (!turns.slain.size && !turns.died.size && !turns.killed.size) return false;   // and one of the watch another hand killed
    const h = livingPlaceOf(res, livingCycleOf(res, Math.floor((t - 240) / 1440))).hand;
    return h != null && h <= t;
  };
  const livingSlay = (res, t, seen) => {
    if (isFamilyRes(res)) { cx.legacyHost?.kinSlain(res); return; }   // LEGACY-HOME: kin struck down - the family's record keeps the death
    cx.legacyHost?.residentDied(res.id);   // LEGACY5: a courtship of theirs ends
    cx.livingRelations.turn('slain', turnKey(res, livingCycleOf(res, Math.floor((t - 240) / 1440))), { t, seen, who: res.name });
  };
  const livingDied = (res, t) => { cx.legacyHost?.residentDied(res.id); cx.livingRelations.turn('died', turnKey(res, livingCycleOf(res, Math.floor((t - 240) / 1440))), { t, who: res.name }); };   // at the player's side
  const livingKilled = (res, t) => {   // by another hand, in the player's town
    // PROJECT LEGACY'S MERGE OF one of the line a beast cut down in the street dies in the family's record.
    // They were never the census's: a turn of the lives' named a census place not theirs, and the record, alive still,
    // stood them again with the next day's people
    if (isFamilyRes(res)) { cx.legacyHost?.kinKilled(res); return; }
    cx.legacyHost?.residentDied(res.id);   // LEGACY5: a courtship of theirs ends
    cx.livingRelations.turn('killed', turnKey(res, livingCycleOf(res, Math.floor((t - 240) / 1440))), { t, who: res.name });
  };
  /** A traveller's place on a trip, at the trip's own cycle (their town's roster's, by their slot). */
  const livingTripPlace = (res, trip) => {
    const town = livingTownOfId(res.town);
    const roster = town ? cx.livingTripWorld.rosterOf(town) : [];
    const place = roster.find((r) => r.slot === res.slot) ?? res;
    return livingPlaceOf(place, placeCycle(place, roster, Math.floor(trip.outT0 / 1440), livingScale()));
  };

  return { weatherFogRow, snowIdOf, snowPlayer, snowNpcs, snowBodies, stirRipples, gateSkyTranslate, weatherTerms, fieldXZ, climateAt, fieldCellsHere, applyWeather, livingBaseRate, livingRate, livingRegardOf, lightsOnAt, ensurePersonTex, livingTownsOfRegion, livingTownsIndex, livingDungeonsIndex, livingDungeonsNear, livingTownsNear, livingRouteOf, livingMemoFresh, livingTownOfId, livingTurnsFresh, livingPlaceOf, livingScale, livingCycleOf, livingDeadAt, livingSlay, livingDied, livingKilled, livingTripPlace };
}
