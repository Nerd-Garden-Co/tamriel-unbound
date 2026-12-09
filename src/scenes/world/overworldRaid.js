// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - Warm Ashes' raiders at sea, the Bay's packets, the route line drawn and the enemies a journey slows for (the world.js split, WORLD-SPLIT section 3).
// makeOverworldRaid(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { CLIMATES, getPixelFromPixelID } from '../../formats/mapsFile.js';
import { PORT_LOCATION_IDS } from '../../systems/travel/travelPorts.js';
import { timeScale as worldTimeScale } from '../../systems/timeScale.js';
import { foeAlerted } from '../../systems/encounters.js';
import { inEther, onBayOrEther } from '../../world/ethericSea.js';
import { SIGHT_RADIUS } from '../../characters/enemy/enemyMotor.js';
import { TRAVEL_VIEW_TEXT } from '../travelView.js';
import { threatCap } from '../../systems/travel/travelThreat.js';
import { BAND_CHASE_MPS, BAND_CONTACT_M, chaseYields } from '../../systems/travel/travelBands.js';
import { warmAshesOn, raidAtSea as warmAshesRaidAtSea, raidRefusal as warmAshesRaidRefusal } from '../../systems/warmAshesShips.js';
import { LANE_PATH_PX, laneNetwork, laneWay, packetsAt } from '../../systems/naval/seaLanes.js';
import { pixelOfNative, NATIVE_PIXEL as RAID_NATIVE_PIXEL, RAIDER_CHASE_MPS, RAIDER_CONTACT_M, RAIDER_CONTACT_PLAY_M, RAIDER_LIFE_MS, RAIDER_WORD_MS, raiderAt, chaseStep as raiderChaseStep, raiderLifeOf, raiderNearMe, RAIDERS_WIRE_MAX, raiderSight, raidersNear, raiderWordOf, validRaiderWord } from '../../systems/seaRaiders.js';
import { RAIDER_LEAD_S } from '../../systems/naval/navalRaiders.js';
import { getPref } from '../../systems/uiPrefs.js';
import { isNight } from '../../world/worldClock.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { WILD_STRANGER_SLOW_M } from '../../systems/wild/wildZone.js';
import { isBoatEffectBundle } from '../../world/deepWater/deepWaterSwim.js';
import { minuteNow } from './time.js';
import { csaCall } from './sailing.js';

export function makeOverworldRaid(cx) {
  const { _bandChase, csaOn, csaRuntime, deepWaters, exteriorFoes, foeCampKey, gamePaused, mapDict, maps, navalOn, owSaySpent, player, playerTravelPixel, state, travelControlUI, tvGroundGenNow, tvRaid, tvSay, tvSceneOf, tvSeaRelease, tvSeaY, tvTripLive, tvWater, walkMode, worldMoveBusy } = cx;

  /** The shared clock (the relay's, online): every player's raiders at the same minute. */
  const raidNowMs = () => Date.now() + cx._sharedOffsetMs;
  /** A raider's birth: the open sea - its pixel and every one about it water, the ocean's (never a lake, a bay's mouth).
   *  AUDIT OW5b S5: and ON ITS GROUND - the Bay's map (ETHER-OW: or the Eltheric Ocean's box, ethericSea.js onBayOrEther,
   *  the sea's climate the composed index's there) - `tvWater` counts off the map as water (the planner's edge is the sea),
   *  and a column off it read the PAK's first for its climate: a raider was born a pixel past the map's edge. AUDIT
   *  ETHER-OW C2-3: past the Veil only where the sea fight stands her as a ship - the mod's raid boards the Bay's. */
  const tvRaidOpen = (px, py) => {
    if (!onBayOrEther(px, py) || maps.getClimateIndex(px, py) !== CLIMATES.Ocean) return false;
    if (inEther(px, py) && !navalRaidersOn()) return false;   // AUDIT ETHER-OW C2-3
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!tvWater(px + dx, py + dy)) return false;
    return true;
  };
  /** A native point on the water, by its pixel's byte (the planner's sea) - AUDIT OW5b S5: on the raiders' ground alone,
   *  the map (ETHER-OW: or the Eltheric Ocean's box - onBayOrEther, their birth's), by the point's own pixel FLOORED (the
   *  pixel law truncates, so the strip a pixel wide past the west and south edges read as the edge's own water, and past
   *  it all was water: a raider sailed off the world). */
  const tvRaidSea = (x, z) => {
    const px = Math.floor(x / RAID_NATIVE_PIXEL), py = 499 - Math.floor(z / RAID_NATIVE_PIXEL);
    return onBayOrEther(px, py) && tvWater(px, py);
  };
  /** The raiders about the traveller at the shared clock, read again each TV_RAID_LIST_MS. */
  function travelViewRaiders() {
    const t = performance.now();
    if (t - tvRaid.at < cx.TV_RAID_LIST_MS) return tvRaid.list;
    tvRaid.at = t;
    const ms = raidNowMs(), life = Math.floor(ms / RAIDER_LIFE_MS);
    if (life !== tvRaid.life) {
      tvRaid.life = life; for (const id of tvRaid.spent) if (!tvRaid.chase.has(id)) tvRaid.spent.delete(id);   // AUDIT OWS A3: a new life's raiders are new ids - the last life's spent ones held nothing but memory
      for (let i = tvRaid.spentAt.length - 1; i >= 0; i--) if (raiderLifeOf(tvRaid.spentAt[i]) < life - 1) tvRaid.spentAt.splice(i, 1);   // OW6: said no more
      for (const id of tvRaid.peer.keys()) if (raiderLifeOf(id) < life - 1) tvRaid.peer.delete(id);
    }
    tvRaid.list = raidersNear({ at: playerTravelPixel(), ms, open: tvRaidOpen, sea: tvRaidSea });
    return tvRaid.list;
  }
  /** Alongside: the mod's own raid - the journey stopped (its panel's close is the interrupt), the ship boarded after the
   *  mod's wait. A raid already armed, or a lent ship out, and the raider sheers off unheeded (the mod's own refusals). */
  function raidContact() {
    if (warmAshesRaidRefusal()) return;   // the mod's own refusals: the raider sheers off unheeded, the traveller sailing on
    // The helm is let go first, as the fast travel's ambush lets it go (Come Sail Away's OnPreFastTravel runs before
    // Warm Ashes' own). The raid boards by a teleport, which is no load and says nothing to the helm: the next
    // frame's sail stood the player back at the helm of their boat (its drive position, in the ship pixel's frame
    // now), on no deck at all, the pirates on the one they had been carried to. Let go before the raid arms, so a
    // ship the helm lent (a crewed boat's Small) is handed back and the raid lends its own.
    if (csaRuntime?.isSailing()) csaCall(() => csaRuntime.StopSailing());
    tvSeaRelease();
    const said = warmAshesRaidAtSea();
    if (said !== 'raid' && said !== 'raid-lent') return;
    travelControlUI?.closeWindow?.();
    tvSay(TRAVEL_VIEW_TEXT.raidersAlongside);
  }
  /** AUDIT OW5b S2: THE RAIDERS' QUARRY - a traveller at sea on their OWN boat: at its helm, or on its deck (Come Sail Away's
   *  own "I'm On A Boat", its hull's box - the helm let go mid-sea is still at sea: a raider closing was spent the moment
   *  its quarry stepped off the helm). Never a passenger aboard another's boat - its helmsman is the one a raider runs
   *  down, and the raid's Leave Ship sets its boarder back where they boarded: for a passenger, the water the boat had
   *  sailed on from. */
  const raidQuarry = () => !!csaRuntime?.isSailing() || (playerEntity.activeEffects ?? []).some((e) => isBoatEffectBundle(e?.bundleName));
  /** OW6: a raider spent here - gone for its life, and said on my frames so the others spend it too (TV7b's bandSpend). */
  function seaRaidSpend(id) {
    tvRaid.spent.add(id);
    owSaySpent(id);   // OW6L: and the cell keeps it
    const k = tvRaid.spentAt.indexOf(id);
    if (k >= 0) tvRaid.spentAt.splice(k, 1);
    tvRaid.spentAt.unshift(id);
    if (tvRaid.spentAt.length > RAIDERS_WIRE_MAX) tvRaid.spentAt.length = RAIDERS_WIRE_MAX;
  }
  /** OW6: a peer's chase of a raider, while their word is fresh - where they say it sails. */
  function seaRaidPeerChase(id) {
    const p = tvRaid.peer.get(id);
    if (!p) return null;
    if (performance.now() - p.at > RAIDER_WORD_MS) { tvRaid.peer.delete(id); return null; }
    return p;
  }
  /** OW6: a peer's raider word, heard off their foes frame (past the room test): their chases drawn where they sail - one I
   *  chase too goes to the lower id - and their spent raiders spent here. Only a raider that can be about me is kept. */
  function seaRaidHear(from, raw) {
    const now = performance.now(), at = playerTravelPixel(), life = Math.floor(raidNowMs() / RAIDER_LIFE_MS);
    for (const [id, x, z, flag] of validRaiderWord(raw)) {
      if (!raiderNearMe(id, at, life)) continue;
      if (flag === 2) { tvRaid.spent.add(id); tvRaid.chase.delete(id); tvRaid.peer.delete(id); continue; }
      tvRaid.peer.set(id, { x, z, at: now, from });
      if (tvRaid.chase.has(id) && chaseYields(cx.online?.id ?? '', from)) tvRaid.chase.delete(id);
    }
  }
  /** THE MERGE (OW6 and NAV-R): the raiders I hold, as my word says them - the Overworld's own chases, or with the sea
   *  fight on the raider ships my sea stands (naval.raiderHeld, where each sails, in the world's natives) - so a peer's
   *  client, with the fight or without it, holds off a raider I hold as it holds off one a peer chases: never a chase
   *  of its own on her, nor a ship of its own standing for her, and her mark where she sails. */
  function seaRaidHeld() {
    if (!navalRaidersOn()) return tvRaid.chase;
    const out = new Map();
    for (const h of cx.naval.raiderHeld()) { const w = state.worldCoords(h.pos); out.set(h.id, { pos: { x: w.x, z: w.z } }); }
    return out;
  }
  /** OW6: my raider word, on the cell's foes frame - asked with `frame` null whether it must ride (a chase moves every
   *  frame; a spent raider is said on the full frames too), then written into the frame (TV7b's bandWord). */
  let _seaRaidWordKey = '';
  function seaRaidWord(frame, full) {
    const held = seaRaidHeld();
    if (!held.size && !tvRaid.spentAt.length) { if (!_seaRaidWordKey) return false; if (frame) { frame.sr = []; _seaRaidWordKey = ''; } return true; }
    const word = raiderWordOf(held, tvRaid.spentAt);
    const key = JSON.stringify(word);
    if (!full && !held.size && key === _seaRaidWordKey) return false;
    if (frame) { frame.sr = word; _seaRaidWordKey = key; }
    return true;
  }
  /** OWS3's frame: at sea and outdoors, a sail sighted under the view gives chase; each chase steps (the world's scale on
   *  it), is lost or comes alongside. Ashore - or the mod off - no chase stands. */
  function raidFrame(dt) {
    // AUDIT OW5 R1 (the audit before the merge): dead, or a window holding the game, a chase HOLDS - the bands' own law
    // (AUDIT OW4 B9). A window read as ashore: any window (the inventory, the map, a quest box, the mod's own stop) gave
    // every chase up and spent its raider for its life - a free escape. AUDIT OW5b S2 found the same (the one fix is this
    // line); its S6: a world being moved holds too - the feet read mid-move lie a kilometre off (the bands' AUDIT OW3 D2).
    // The chase's patience runs on its own clock (tvRaid.clock, below), which stands still while it holds
    if (playerEntity.health <= 0 || cx.modes?.deathUp?.() || gamePaused() || worldMoveBusy()) return;
    const at = warmAshesOn() && walkMode && cx.playerSpawned && (cx.modes?.mode ?? 'exterior') === 'exterior' && raidQuarry();   // AUDIT OW5b S2: on their own boat's helm or deck
    // With the sea fight on, the raiders are its ships (so they appear as ships): stood, sailed and fought by the
    // naval host, so the chase is their captains' and the boarding their own raid on the deck; the mod's
    // carried-aboard raid (raidContact) is for a sea with no fight.
    if (navalRaidersOn()) { tvRaid.chase.clear(); raidShips(!!at); return; }
    if (!at) { for (const id of tvRaid.chase.keys()) seaRaidSpend(id); tvRaid.chase.clear(); return; }   // ashore: every chase given up, for its life (OW6: and said so)
    const scale = worldTimeScale();
    tvRaid.clock += dt * 1000 * Math.max(1, scale);   // the chase's patience runs on the world's clock
    const up = !!cx.travelView?.active;
    const here = state.worldCoords(player.pos);
    const perM = RAID_NATIVE_PIXEL / 819.2;
    if (up && tvRaid.chase.size < 1) {
      const sight = raiderSight(isNight(minuteNow()));
      for (const r of travelViewRaiders()) {
        if (tvRaid.spent.has(r.id) || tvRaid.chase.has(r.id) || seaRaidPeerChase(r.id)) continue;   // OW6: never a sail a peer's chase holds
        if (Math.hypot(r.x - here.x, r.z - here.z) / perM > sight) continue;
        tvRaid.chase.set(r.id, { raider: r, pos: { x: r.x, z: r.z }, best: Infinity, bestAt: tvRaid.clock });
        break;
      }
    }
    for (const [id, c] of tvRaid.chase) {
      const step = raiderChaseStep({ pos: c.pos, quarry: here, dt, scale, contact: up ? RAIDER_CONTACT_M : RAIDER_CONTACT_PLAY_M, now: tvRaid.clock, best: c.best, bestAt: c.bestAt, sea: tvRaidSea });
      c.pos = step.pos; c.best = step.best; c.bestAt = step.bestAt;
      if (step.state === 'chase') continue;
      tvRaid.chase.delete(id); seaRaidSpend(id);   // OW6: spent, and said to the others
      if (step.state === 'contact') raidContact();
    }
  }
  // The Bay's packets (systems/naval/seaLanes.js): the lanes between the map's ports, a lane's packets where the
  // shared clock puts them, handed to the naval host each LANE_LIST_MS: every packet of every lane with a port within
  // LANE_NEAR_PX past half a lane's longest way of the player (the host knows each ship by her seeds wherever her
  // clock puts her; one fallen behind her place, as the wind leaves a ship short of her schedule's way, was let go
  // beside the player once the place left a list of the near ones); it stands and steers them
  // (scenes/naval/navalHost.js liners). Ships should be persistent and engage multiple docks and pathways around
  // Daggerfall.
  const LANE_LIST_MS = 2000, LANE_NEAR_PX = 4;
  let _laneAt = -Infinity, _laneNet = null;

  /**
   * A map pixel of the lanes' water: the Ocean climate's at the shore's byte, the lanes' and the roadsteads' water.
   * Not the open sea (measured): 331 pixels of the map's lakes carry the Ocean climate, so the towns on a lake run
   * their packets on it, the lake harbours' own traffic, which is kept. The serpent's site asks a 3 x 3 of it, which
   * no lake of the real map holds (none in 3,650 days); a reader that means the open sea asks `openSea`.
   */
  const laneOpen = (px, py) => px >= 0 && py >= 0 && px < 1000 && py < 500 && tvWater(px, py) && maps.getClimateIndex(px, py) === CLIMATES.Ocean;
  const laneOpenNative = (x, z) => { if (!(x >= 0 && z >= 0 && x < 1000 * RAID_NATIVE_PIXEL && z < 500 * RAID_NATIVE_PIXEL)) return false; const p = pixelOfNative(x, z); return laneOpen(p.x, p.y); };

  /** The lanes of the whole map - every client's the same - made once. */
  function laneNet() {
    if (!_laneNet) {
      const ports = [];
      for (const id of new Set(PORT_LOCATION_IDS)) {
        const summary = mapDict?.get(id & 0x000fffff);
        if (!summary) continue;
        const at = getPixelFromPixelID(summary.id);
        ports.push({ id: summary.id, name: maps.getRegion(summary.regionIndex)?.mapNames?.[summary.mapIndex] ?? null, px: at.x, py: at.y, region: summary.regionIndex });   // AUDIT BAY A8: her names her home port's region's
      }
      _laneNet = laneNetwork(ports, laneOpen);
    }
    return _laneNet;
  }
  function laneShips() {
    const t = performance.now();
    if (t - _laneAt < LANE_LIST_MS || !cx.naval?.enabled || !mapDict) return;
    _laneAt = t;
    const here = playerTravelPixel(), ms = raidNowMs();
    const list = [];
    const portOf = (p) => (p ? { key: `port:${p.id}`, name: p.name } : null);   // her harbour's key, as navalHarbourNear's
    for (const lane of laneNet()) {
      // every point of a way lies within half its longest of one of its ports: a ship on it within reach of the player
      // has a port within this
      const near = (p) => Math.hypot(p.road.x - here.x, p.road.y - here.y) <= LANE_PATH_PX / 2 + LANE_NEAR_PX;
      if (!near(lane.a) && !near(lane.b)) continue;
      let way = cx._laneWays.get(lane.key);
      if (way === undefined) { way = laneWay(lane, laneOpen, laneOpenNative); cx._laneWays.set(lane.key, way); }
      if (!way) continue;
      const out = way.pts.map((q) => state.localFromWorld(q.x, q.z)), home = [...out].reverse();   // her legs in the scene (AUDIT BAY A6)
      for (const p of packetsAt(lane, way, ms)) {
        const [x, z] = state.localFromWorld(p.at.x, p.at.z);
        const [dx, dz] = state.localFromWorld(p.at.x + p.dir.x, p.at.z + p.dir.z);
        list.push({ id: p.id, seed: p.seed, seeds: p.seeds, classId: p.cls.id, region: p.region, phase: p.phase, pos: [x, 0, z], yaw: Math.atan2(dx - x, dz - z),
          leg: p.leg === way.pts ? out : home, port: portOf(p.port), to: portOf(p.to), from: portOf(p.from) });
      }
    }
    cx.naval.liners(list);
  }
  /** the naval host stands the raiders - the sea fight on and Warm Ashes' raiders sailing. */
  const navalRaidersOn = () => navalOn() && !!cx.naval?.enabled && warmAshesOn();
  let _raidShipsAt = -Infinity;
  /** NAV-R: the raiders about the traveller handed to the naval host each TV_RAID_LIST_MS - where each sails now and
   *  where its seeded course is RAIDER_LEAD_S on, in the scene, and those a peer's word holds (OW6); ashore, none (the
   *  host lets its far ones go). */
  function raidShips(atSea) {
    const t = performance.now();
    if (t - _raidShipsAt < cx.TV_RAID_LIST_MS) return;
    _raidShipsAt = t;
    const list = [], held = new Map();
    if (atSea) {
      const ms = raidNowMs();
      for (const r of travelViewRaiders()) {
        if (tvRaid.spent.has(r.id)) continue;
        const p = seaRaidPeerChase(r.id);   // THE MERGE (OW6): a raider a peer's word holds - never stood here, the lower id keeping one both hold
        if (p) held.set(r.id, p.from);
        const [x, z] = state.localFromWorld(r.x, r.z);
        const a = raiderAt(r, ms + RAIDER_LEAD_S * 1000, tvRaidSea);
        const [ax, az] = state.localFromWorld(a.x, a.z);
        list.push({ id: r.id, seed: r.seed, pos: [x, 0, z], yaw: Math.atan2(ax - x, az - z), ahead: [ax, 0, az] });
      }
    }
    cx.naval.raiders(list, { sight: raiderSight(isNight(minuteNow())), spent: tvRaid.spent, held });
  }
  /** The route line's world points: the natives re-read into the scene each frame (the floating origin moves), each
   *  leg sampled four times so the line follows the ground it walks. The first point is the traveller's feet. */
  function travelViewRoute() {
    if (!tvTripLive() || cx.tvTrip.natives.length < 2) return [];
    const pts = [player.feetAt()];
    const me = state.worldCoords(pts[0]);   // the drawn feet, never the stepped pos - the line's first leg leaves where the ring and the body are drawn
    const n = cx.tvTrip.natives;
    const from = cx.travelOptions.route?.i ?? 0;   // the legs behind the traveller are walked: the line starts at them
    const start = Math.min(n.length - 1, from + 1);
    // OWS2: over the water the line rides the sea's top, never the seabed Deep Waters carves under it
    const leg = (ax, az, bx, bz, out) => { for (let k = 1; k <= 4; k++) { const q = tvSceneOf(ax + (bx - ax) * (k / 4), az + (bz - az) * (k / 4), 1); if (deepWaters) q[1] = Math.max(q[1], tvSeaY() + 1); out.push(q); } };
    // AUDIT OW3 J3: a resume off the road walks to the road first (travelOptions.js `join`) - and the line goes there too
    const j = cx.travelOptions.route?.join;
    if (j) { leg(me.x, me.z, j.x, j.z, pts); leg(j.x, j.z, n[start][0], n[start][1], pts); }
    else leg(me.x, me.z, n[start][0], n[start][1], pts);   // the traveller's own leg moves with them
    // the legs past it are the same every frame - kept while the ground and the leg being walked hold (a long
    // road re-read hundreds of terrain points a frame)
    const gen = tvGroundGenNow(), kept = cx.tvTrip._tail;
    let tail = kept && kept.gen === gen && kept.start === start && kept.n === n ? kept.pts : null;
    if (!tail) {
      tail = [];
      for (let i = start + 1; i < n.length; i++) leg(n[i - 1][0], n[i - 1][1], n[i][0], n[i][1], tail);
      cx.tvTrip._tail = { gen, start, n, pts: tail };
    }
    for (const p of tail) pts.push(p);
    return pts;
  }
  // THE CAP (systems/travel/travelGovernor.js): while the view is up and a journey drives, the clock runs no faster than the
  // grid raises the ground the view can see. The ground's rate stays the journey's; the panel says when it is held.
  // OW6 (the player: "If a player is traveling very fast, they should slow if enemies become close"): THE
  // ENEMIES A JOURNEY SLOWS FOR (systems/travel/travelThreat.js) - where each is from the traveller's feet (scene metres), the
  // reach it sees or strikes in, and whether it is already closing. Under the view the Overworld's own: the bands as it
  // draws them (spent, unmade or switched off never - a chaser by its contact ring, closing at its run) and, at sea, the
  // raiders; on either skin every hostile foe standing about - a camp's, a wanderer, a peer's - by its own sight, and
  // (THE MERGE with the sea fight) every hostile ship - the raiders stood as ships among them - by the ring a journey
  // stops at
  function journeyThreats(up) {
    const out = [], fx = player.feetAt();
    const rel = (nx, nz) => { const [x, z] = state.localFromWorld(nx, nz); return [x - fx[0], z - fx[2]]; };
    if (up && getPref('wildernessCamps') !== false && !playerEntity.preventEnemySpawns) {
      // WILD-ALERT: a band that has not noticed me holds nothing - only a chase, which is a band that has
      for (const c of _bandChase.values()) { if (cx._tvAttack?.kind === 'band' && cx._tvAttack.id === c.band.id) continue; const [dx, dz] = rel(c.pos.x, c.pos.z); out.push({ dx, dz, reach: BAND_CONTACT_M, chasing: true, mps: BAND_CHASE_MPS }); }   // nor its chase
    }
    if (up && warmAshesOn() && csaOn() && raidQuarry()) {
      const sight = raiderSight(isNight(minuteNow()));
      for (const r of travelViewRaiders()) {
        if (tvRaid.spent.has(r.id) || tvRaid.chase.has(r.id)) continue;
        if (navalRaidersOn() && cx.naval.raiderShipOf(r.seed)) continue;   // THE MERGE (NAV-R): stood as a ship of the sea - the sea's own threat, below
        const at = seaRaidPeerChase(r.id) ?? r, [dx, dz] = rel(at.x, at.z);
        out.push({ dx, dz, reach: sight });
      }
      for (const c of tvRaid.chase.values()) { const [dx, dz] = rel(c.pos.x, c.pos.z); out.push({ dx, dz, reach: RAIDER_CONTACT_M, chasing: true, mps: RAIDER_CHASE_MPS }); }
    }
    for (const f of exteriorFoes.foes) {
      if (!foeAlerted(f) || !f.ai.feet || f.ai.unreachable) continue;   // WATER-FOES: nor a foe in the water while I am aboard; WILD-ALERT: nor one that has not noticed me
      if (cx._tvAttack?.kind === 'camp' && foeCampKey(f) === cx._tvAttack.id) continue;   // the camp I go to fight, every member
      out.push({ dx: f.ai.feet[0] - fx[0], dz: f.ai.feet[2] - fx[2], reach: f.ai.sightRadius ?? SIGHT_RADIUS });   // a camp's sixty metres
    }
    // THE MERGE (NAV-H): the sea's hostile ships, raiders stood as ships among them - each an enemy nearby within
    // HOSTILE_NEAR_M, where the journey stops, so it slows before her ring (or her lookout past it), closing at her pace
    // once she comes for me (navalHost.js threats)
    for (const t of cx.naval?.threats() ?? []) out.push({ dx: t.pos[0] - fx[0], dz: t.pos[2] - fx[2], reach: t.reach, ...(t.chasing ? { chasing: true, mps: t.mps } : {}) });
    // In the open zone every stranger is an enemy the journey slows for, its reach WILD_STRANGER_SLOW_M (near
    // strangers slow you down like normal enemies).
    for (const g of cx._wildStrangers) if (!(cx._tvAttack?.kind === 'peer' && cx._tvAttack.id === g.id)) out.push({ dx: g.feet[0] - fx[0], dz: g.feet[2] - fx[2], reach: WILD_STRANGER_SLOW_M });
    return out;
  }
  /** OW6: the enemies' cap on this frame's fast travel - at the traveller's own pace (the motor's, unscaled) along the way
   *  it goes (a journey's drive; `keys`, TV-WASD's last way; neither known, a straight reach), each enemy given
   *  THREAT_WARN_S of real time. */
  function journeyThreatCap(up, keys = false) {
    const yaw = cx._travelDrive ? (cx._travelDrive.yaw * Math.PI) / 180 : keys ? cx._tvWalkYaw : null;
    const r = threatCap({ threats: journeyThreats(up), heading: yaw == null ? null : { x: Math.sin(yaw), z: Math.cos(yaw) }, speedMps: player?.speed ?? 0 });
    // PVPNEAR (the owner: \"near a stranger 300m 10x, 200m 5x speed\", then STRANGER-PACE): the nearest stranger's own pace, whatever the foe dial says
    let sr = 0;
    for (const g of cx._wildStrangers) {
      if (cx._tvAttack?.kind === 'peer' && cx._tvAttack.id === g.id) continue;
      // The nearer, the slower: 10x at 600 m, 5x at 300, 3x at 200, 1x at 100. At 100 m the journey's own pace is the
      // walk's (and the view comes down there anyway).
      const rate = g.dist <= 100 ? 1 : g.dist <= 200 ? 3 : g.dist <= 300 ? 5 : g.dist <= 600 ? 10 : 0;
      if (rate && (!sr || rate < sr)) sr = rate;
    }
    cx._strangerRateNow = sr;
    return sr ? { ...r, strangerRate: sr } : r;
  }
  /** OW6: said ONCE as an enemy begins to hold the journey (again after it has let go and a while has passed) - the view's
   *  bands are marked on the land, and the panel says the rate; on the classic skin this line is all the player is told. */
  let _slowWas = null, _slowSaidAt = -Infinity;
  const JOURNEY_SLOW_SAY_MS = 20000;
  function journeySlowSaid(why) {
    const t = performance.now();
    if (why === 'foes' && _slowWas !== 'foes' && t - _slowSaidAt >= JOURNEY_SLOW_SAY_MS) { tvSay(TRAVEL_VIEW_TEXT.enemiesSlow, 3); _slowSaidAt = t; }   // AUDIT OW5 G2: held at the clock's scale
    _slowWas = why;
  }

  return { raidNowMs, travelViewRaiders, seaRaidSpend, seaRaidPeerChase, seaRaidHear, seaRaidWord, raidFrame, laneOpen, laneOpenNative, laneNet, laneShips, navalRaidersOn, travelViewRoute, journeyThreatCap, journeySlowSaid };
}
