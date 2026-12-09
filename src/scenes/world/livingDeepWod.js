// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the meshes' sizes, the open sea, the Wrath of Daggerfall's sites - sprung and forgotten, the peers' sites, the carry, the piles, the spawners' tick, the actions stood, the holds and the city gates - and the ground's height and surface (the world.js split, WORLD-SPLIT section 3).
// makeLivingDeepWod(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { armFlatAnim } from '../../render/flatAnimation.js';
import { WOD_LOOT_ALIGN, WOD_LOOT_LOCATION_INDEX } from '../../world/worldOfDaggerfall/wodSpawner.js';
import { yieldsTo } from '../../world/worldOfDaggerfall/wodShared.js';
import { alignBillboardToGround } from '../../world/groundAlign.js';
import { rollHoldFoes } from '../../world/worldOfDaggerfall/wodPrivateersHold.js';
import { dungeonRarityTier, pileSource, rollLootRarity, stampWonWeapons } from '../../systems/loot/lootRarity.js';
import { MAP_HEIGHT, MAP_WIDTH } from '../../formats/woodsFile.js';
import { surfaceHeightAt } from '../../world/terrain/terrainSurface.js';
import { flatBatchAabb, localAabb, transformedAabb } from '../../render/frustum.js';
import { billboardSize, centredBase } from '../../world/rmbFlats.js';
import { updateCityGate } from '../../world/city/cityGate.js';
import { liveStat } from '../../systems/statMods.js';
import { inEther } from '../../world/ethericSea.js';
import { openSeaOf } from '../../world/portSites.js';
import { addPileLootExtras, DUNGEON_LOOT_KEYS, generateItems as generateLootItems } from '../../systems/loot/loot.js';
import { HEIGHTMAP_DIMENSION, TERRAIN_SIZE } from '../../world/terrain/terrainSampler.js';
import { isNight } from '../../world/worldClock.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { isStandFlat, standFlatId, standFlatRecord } from '../../world/standFlats.js';
import { isWaterPixel } from '../../ui/overworldModel.js';
import { hitDistance, wodSiteOf } from './pixels.js';

export function makeLivingDeepWod(cx) {
  const { arch, etherSea, maps, renderer, seatEdicts, tamrielLand, wod } = cx;

  // EV3: one local AABB per model ARCHETYPE, scanned once ever - the
  // per-placement box is then eight corner transforms at build time.
  /**
   * DFMesh.Size for a model id: `modelData.DFMesh.Size` at RMBLayout.cs:873. Arch3dFile.cs:711-713 divides the raw
   * extent by pointDivisor and WritePoint (:941-943) divides the vertices by the same, so `size * GlobalScale` is the
   * model's world extent, the building's silhouette, which is what HasHit boxes.
   */
  const dfMeshSizes = new Map();
  const dfMeshSize = (id) => {
    let sz = dfMeshSizes.get(id);
    if (sz === undefined) {
      const index = arch.getRecordIndex(id);
      sz = index === -1 ? null : (arch.getMesh(index)?.size ?? null);
      dfMeshSizes.set(id, sz);
    }
    return sz;
  };
  const archAabbs = new Map();
  const archAabb = (id, positions) => {
    let b = archAabbs.get(id);
    if (!b) archAabbs.set(id, b = localAabb(positions));
    return b;
  };
  /** MERCHANT-YARDS: A TOWN'S TWO YARDS (world/merchantYards/merchantYardSites.js) - off a layout laid out the same on every lane
   *  (the enhanced skin's, the mills stood: a classic client measures the ground an enhanced one sees, so both stand a
   *  yard on one spot; the build's own `loc` where it is that layout), every model measured by its box (no mesh built),
   *  every flat by its foot, a palace's block left whole, the monument's ground kept. Each site in the location's frame,
   *  keyed by the town and its kind, with its keeper (systems/merchantYards.js yardKeeper) and the town's people.
   *  AUDIT MERCHANT-YARDS (the measures now merchantYardSites.js yardMeasuresOf's, pinned there): G1 - a registered
   *  model is measured by its own geometry (placedModelBox; an alias by its classic model) and a crop field by the
   *  ground it sows (the town mods' boulders, stalls and fields have no ARCH3D record, and a Stable stood over them);
   *  a model built over the player's own (the colosseum) is not built here - its block is left whole, as a palace's;
   *  G3 - a palace read off the block's real buildings (talkTopics.js blockBuildingCount; the slots past it are
   *  garbage); G2 - the sites kept per town while its measures stand (a rebuild of the pixel placed it all again, a
   *  tenth of a second in the build, and said "no room" each time). */
  /** SEAT2b part two (Seats-Arc 7.5: "Harbour (coastal seats only)"): a map pixel of sea - the port's one water law
   *  (ui/overworldModel.js isWaterPixel over CLIMATE.PAK and WOODS.WLD's height), for a town's coast (fortLaw.js coastalAt).
   *  SHIPYARDS (BOOT-TDZ): declared here, above the stream - a port town's places read its bearing in the boot's first
   *  build, three thousand lines before its old place ran. */
  const seaPixel = (x, y) => isWaterPixel(maps.getClimateIndex(x, y), cx.woods.getHeightMapValue(x, y));
  /** FIELD BUGS THE OPEN SEA - a pixel of the Bay's map whose water reaches the map's border
   *  (world/portSites.js openSeaOf over seaPixel, flooded the first time it is asked: every lake and pond the map draws
   *  inland left out); past the Veil, the Eltheric Ocean's water round its isles (the ether's own ground - each isle a
   *  hill of land in open water, ethericSea.js isleByte); past the map's edge, only where the land beyond the Bay stands
   *  (AUDIT CAPTAIN'S SEA B10, the harbour's sites' law, moved here: else nothing streams there) - the continent's sea,
   *  its land a province's and no lake in it (world/tamriel/tamrielGround.js authoredHeightByte). The one set the port towns, the
   *  harbour board's ports and the harbour office's sites, cargoes and charts ask. */
  let _openSea = null;
  const openSea = (x, y) => {
    if (etherSea && inEther(x, y)) return seaPixel(x, y);
    if (!(x >= 0 && y >= 0 && x < MAP_WIDTH && y < MAP_HEIGHT)) return tamrielLand && seaPixel(x, y);
    _openSea ??= openSeaOf(seaPixel, MAP_WIDTH, MAP_HEIGHT);
    return _openSea[y * MAP_WIDTH + x] === 1;
  };

  // SHARED CAMPS (world/worldOfDaggerfall/wodShared.js). `_wodSprung` - the markers I sprang (site -> when), on my full foes
  // frames; `_wodPeerSprung` - the ones a peer sprang, which mine never spring again. Offline nothing is recorded:
  // no frame goes out and none comes in.
  const _wodSprung = new Map();

  const WOD_PEER_SITES_MAX = 4096;
  const WOD_SPRUNG_MAX = 256;   // my list is bounded - the oldest go first
  function wodSprang(site) {
    if (!cx.online) return;
    _wodSprung.delete(site); _wodSprung.set(site, performance.now());   // re-sprung (a rebuild's fresh marker): newest again
    if (_wodSprung.size > WOD_SPRUNG_MAX) _wodSprung.delete(_wodSprung.keys().next().value);
    cx._wodSprungChanged = true;
  }
  /** my sprung list for the frame - [[site, ageMs]], newest first, so the frame's cap drops the oldest. */
  const wodSprungList = () => { const now = performance.now(); return [..._wodSprung].reverse().map(([s, at]) => [s, now - at]); };
  /** a pixel promoted afresh (no carry) mints fresh markers - a peer's old spring there is spent no more. */
  function wodForgetPeerSites(key) { for (const s of [...cx._wodPeerSprung]) if (s.startsWith(`${key}:`)) cx._wodPeerSprung.delete(s); }
  // AUDIT WB12d (C1, C2): `_wodPeerHeard` - when a peer last spoke for a site (its frames' tags and sprung list), so a
  // breach's faithful whose owner went quiet are stood again (scenes/riteHost.js); a site let go is said by nobody
  const _wodPeerHeard = new Map();
  /** AUDIT WB12d (C2): how long since a peer last spoke for `site`, ms (Infinity: never). */
  const wodPeerHeldAgo = (site) => { const at = _wodPeerHeard.get(site); return at == null ? Infinity : performance.now() - at; };
  /** AUDIT WB12d (C2): a peer's spring of `site` spent no more - its owner left with what it stood. */
  function wodForgetPeer(site) { cx._wodPeerSprung.delete(site); _wodPeerHeard.delete(site); }
  /** AUDIT WB12d (C1): `site` let go - mine no more, so my frames stop saying it is (a circle left, a teleport). */
  function wodUnsprang(site) { if (_wodSprung.delete(site)) cx._wodSprungChanged = true; }
  /** markers a peer sprang, [[site, ageMs|null]] - mine are spent; one I sprang too is a race: the first
   *  spring keeps it, a tie inside the window goes to the smaller id (yieldsTo), an age not yet heard waits. */
  function wodPeerSites(from, sites) {
    for (const [s, age] of sites) {
      const mine = _wodSprung.get(s);
      if (mine != null) {
        if (!yieldsTo(cx.online?.id ?? '', from, performance.now() - mine, age)) continue;   // mine stands (or waits for their age); theirs yields at their end
        _wodSprung.delete(s);
        cx.exteriorFoes.removeSiteFoes(s);
      }
      cx._wodPeerSprung.delete(s); cx._wodPeerSprung.add(s);
      if (cx._wodPeerSprung.size > WOD_PEER_SITES_MAX) cx._wodPeerSprung.delete(cx._wodPeerSprung.values().next().value);
      _wodPeerHeard.delete(s); _wodPeerHeard.set(s, performance.now());   // AUDIT WB12d (C2)
      if (_wodPeerHeard.size > WOD_PEER_SITES_MAX) _wodPeerHeard.delete(_wodPeerHeard.keys().next().value);
    }
  }
  /** WOD6: SaveLoadManager.OnLoad, heard by every standing marker that has run Start. */
  function wodOnLoad(centre) {
    if (!wod) return;
    cx._wodArrival.loadAt = [centre[0], centre[1], centre[2]];
    for (const p of cx.built.values()) {
      if (!p.wodSpawners) continue;
      const t = cx.state.pixelTranslation(p.px, p.py, cx._wodT);
      for (const w of p.wodSpawners) {
        if (w.spawner.started) w.spawner.onLoad(Math.hypot(w.centre[0] + t[0] - centre[0], w.centre[1] + t[1] - centre[1], w.centre[2] + t[2] - centre[2]));
      }
    }
  }
  /** L1-3: the pixel's site, as the pooled terrain keeps it. */
  function carryWodSite(p, key, { hold = null, piles = [] } = {}) {
    const spawners = new Map();
    for (const w of p.wodSpawners ?? []) { const k = w.centre.join(','); if (!spawners.has(k)) spawners.set(k, []); spawners.get(k).push({ spawner: w.spawner, flat: w.flat ?? null }); }
    cx.wodCarry.set(key, { spawners, hold, piles, life: p.wodLife });
  }
  /** m1/L1-3: a WoD pile, pixel-local, stood on its pixel's live build - or kept by its carry while the terrain is
   *  pooled or rebuilding; a terrain that is gone takes it with it. */
  function standWodPile(key, life, pile) {
    const b = cx.built.get(key);
    if (b?.wodLife === life) {
      const t = cx.state.pixelTranslation(b.px, b.py, cx._wodT);
      cx.droppedLoot.seedPile(pile.items, [pile.local[0] + t[0], pile.local[1] + t[1], pile.local[2] + t[2]], { archive: pile.archive, record: pile.record }, null, key, { unsaved: true });   // WOD5: LoadID 0 - never saved
      return;
    }
    const c = cx.wodCarry.get(key);
    if (c?.life === life) c.piles.push(pile);
  }
  /** m4: the carry, adopted into a build about to publish - markers by where they stand, the Hold, the piles. */
  function adoptWodCarry(key, wodSpawners, privateersHold) {
    const carried = cx.wodCarry.get(key) ?? null;
    cx.wodCarry.delete(key);
    if (!carried) return {};
    for (const w of wodSpawners ?? []) {
      const kept = carried.spawners.get(w.centre.join(','))?.shift();   // the marker, and the captive it stood
      if (!kept) continue;
      w.spawner = kept.spawner;
      w.flat = kept.flat;
      w.restand = !!kept.flat;
    }
    if (privateersHold && carried.hold) privateersHold.state = carried.hold;
    return { life: carried.life, piles: carried.piles };
  }

  /** part two (Seats-Arc 9.3): how far from its marker an Orc Raid's second foe stands, metres. */
  const ORC_RAID_PACE = 1.5;
  function standWodAction(p, w, act, x, y, z) {
    const key = `${p.px},${p.py}`;
    if (act.kind === 'foe') {
      const hit = cx.collider.surfaceHit([x, y + 0.2, z], cx._DOWN, 3);   // AlignControllerToGround's ray, cast the frame the foe is made
      cx.exteriorFoes.spawnFoe(act.mobileType, [x, y, z], { yaw: act.yawDeg * Math.PI / 180, gender: act.gender, allied: act.allied, placed: true, groundAlign: { hitDist: hitDistance(hit) }, site: wodSiteOf(p, w) })   // WOD7: tagged with its marker
        .then((f) => { if (f && !act.hostile && f.ai) f.ai.isHostile = false; })   // MobileReactions.Passive
        .catch(() => {});
      // part two (Seats-Arc 9.3): an Orc Raid's camp stands its foes twice - the second a pace beside the first
      if (act.hostile && seatEdicts.orcsAt(p.px, p.py)) {
        cx.exteriorFoes.spawnFoe(act.mobileType, [x + ORC_RAID_PACE, y, z + ORC_RAID_PACE], { yaw: act.yawDeg * Math.PI / 180, gender: act.gender, allied: act.allied, placed: true, groundAlign: { hitDist: hitDistance(hit) }, site: wodSiteOf(p, w) }).catch(() => {});
      }
      return;
    }
    if (act.kind === 'loot') {
      const hit = cx.collider.surfaceHit([x, y + 0.2, z], cx._DOWN, WOD_LOOT_ALIGN.distance);
      const centreY = alignBillboardToGround(y, hitDistance(hit), WOD_LOOT_ALIGN.sizeY, WOD_LOOT_ALIGN.distance);
      const lootKey = DUNGEON_LOOT_KEYS[WOD_LOOT_LOCATION_INDEX];
      const items = generateLootItems(lootKey, { level: playerEntity.level, gender: playerEntity.gender });
      if (seatEdicts.bountyAt(p.px, p.py)) items.push(...generateLootItems(lootKey, { level: playerEntity.level, gender: playerEntity.gender }));   // (Seats-Arc 7.6): a Bounty's camp yields double
      addPileLootExtras(items, lootKey, Math.random, { locationIndex: WOD_LOOT_LOCATION_INDEX, luck: liveStat(playerEntity, 'luck'), level: playerEntity.level });   // OnLootSpawned at the camp's index, a Prison's; REALM P0.4: online, the level's gold divided back
      rollLootRarity(items, pileSource(dungeonRarityTier(WOD_LOOT_LOCATION_INDEX)), { luck: liveStat(playerEntity, 'luck') });   // LR1: every list a host mints, at its source - GenerateLoot's dungeon type
      stampWonWeapons(items, 1);   // SIGIL1: a pile found online, its weapons' sigils rolled at the mint
      // Pixel-local until the art lands. The world frame moves under a recentre, and a season or road rebuild swaps
      // the build object while the terrain lives on, so the pile was left 819.2 off after the one and dropped after
      // the other.
      const t0 = cx.state.pixelTranslation(p.px, p.py, [0, 0, 0]);
      const local = [x - t0[0], centreY - t0[1], z - t0[2]];
      const life = p.wodLife;
      cx.getTexture(216).then((t) => {
        const h = act.record < t.recordCount ? billboardSize(t, act.record).h : 0;
        standWodPile(key, life, { items, local: [local[0], local[1] - h / 2, local[2]], archive: 216, record: act.record });
      }).catch(() => {});
      return;
    }
    // The captive, the merchant or the prisoner, centred where the marker stood (CreateDaggerfallBillboardGameObject,
    // no AlignToBase), a plain flat of the pixel's own from here on, and remembered, so a rebuild the reference never
    // makes stands it again.
    w.flat = { kind: 'billboard', archive: act.archive, record: act.record };
    cx.getTexture(act.archive).then((t) => {
      if (cx.built.get(key) !== p || act.record >= t.recordCount) return;
      (p.placeHold ?? cx.pipeline).uploadRecord(act.archive, act.record);   // FIELD BUGS the pixel's own flat, held by the pixel
      const size = billboardSize(t, act.record);
      const base = centredBase(w.centre, size);
      const batch = renderer.createBillboardBatch(act.archive, act.record, size, [base]);
      batch._box = flatBatchAabb([base], size);
      for (let i = 0; i < 3; i++) { p._box[i] = Math.min(p._box[i], batch._box[i]); p._box[3 + i] = Math.max(p._box[3 + i], batch._box[3 + i]); }
      armFlatAnim(batch, t, act.archive, act.record, p.flatAnims, (p.placeHold ?? cx.pipeline).uploadRecordFrame);
      p.batches.push(batch);
      // STAND-FLAT: a person the marker stood is a standing person -
      // the street's lane stands their body as it does a site's own people
      if (isStandFlat(act.archive, act.record)) p.standFlats?.push(standFlatRecord({ archive: act.archive, record: act.record, x: base[0], y: base[1], z: base[2] }, batch, standFlatId(`${p.px},${p.py}`, base[0], base[2])));
    }).catch(() => {});
  }

  // WOD4: PrivateersHold.Start's seven rolls (rollHoldFoes). Each foe is
  // made at its local transform - the re-parent overwrites the ground
  // align CreateFoeGameObjects ran at the block's origin, so the spawn
  // takes it as a miss - and is the BLOCK's child: placed (no cap, no
  // distance cull), it dies with the pixel, as CollectLooseObjects
  // destroys the location and all it holds.
  function standHold(p, site = null) {
    const st = p.privateersHold.state;
    st.rolled = true;
    const t = cx.state.pixelTranslation(p.px, p.py, cx._wodT);
    for (const o of p.privateersHold.origins) {
      for (const r of rollHoldFoes()) {
        cx.exteriorFoes.spawnFoe(r.mobileType, [o[0] + r.pos[0] + t[0], o[1] + r.pos[1] + t[1], o[2] + r.pos[2] + t[2]], { yaw: r.yawDeg * Math.PI / 180, gender: r.gender, placed: true, groundAlign: { hitDist: null }, site })
          .then((f) => { if (!f) return; if (st.gone) cx.exteriorFoes.removeFoe(f); else st.foes.push(f); })
          .catch(() => {});
      }
    }
  }
  const tickCityGates = (minute) => {
    const night = isNight(minute);
    for (const p of cx.built.values()) {
      for (const g of p.cityGates ?? []) {
        if (!updateCityGate(g.gate, night)) continue;
        const m = g.meshes.get(g.gate.modelId);
        if (!m) continue;
        g.entry.gpu = m.gpu;
        g.entry._order = g.gate.modelId;
        g.entry._box = transformedAabb(archAabb(g.gate.modelId, m.cpu.positions), g.local);
        cx.collider.removeBucket(g.bucketKey);
        cx.collider.addMesh(g.bucketKey, m.cpu.positions, m.cpu.indices, g.local, g.translation);
      }
    }
  };

  // the containing pixel is COMPUTABLE - pixelTranslation is an
  // affine map, so its inverse names the one pixel that can hold
  // (x, z) and the 49-entry scan (with a fresh translation array per
  // entry, inside the collider's substeps) collapses to one Map.get.
  // The invariant it leans on - the current pixel's frame sits at the
  // origin under compensation - is the one streaming.test.js:"2000-step fuzz holds" fuzz
  // pins over 2000 crossings.
  const _htT = [0, 0, 0];
  /** @param {boolean} [terrainOnly] - DW-D: a carved cell's seafloor is no DaggerfallTerrain (DeepWaterFloorMesh), so
   *  the surface model's down probe asks for the terrain alone and reads the carved sea as nothing (-Infinity) */
  const heightAt = (x, z, terrainOnly = false) => {
    const c = cx.state.compensation;
    const px = cx.state.mapOrigin.x + Math.floor((x - c[0]) / TERRAIN_SIZE);
    const py = cx.state.mapOrigin.y - Math.floor((z - c[2]) / TERRAIN_SIZE);
    const p = cx.built.get(`${px},${py}`);
    if (p) {
      const t = cx.state.pixelTranslation(p.px, p.py, _htT);
      const lx = x - t[0];
      const lz = z - t[2];
      if (lx < 0 || lz < 0 || lx >= TERRAIN_SIZE || lz >= TERRAIN_SIZE) return -Infinity;
      if (p.deepWaters) { const f = cx.deepWaters.floorLocalY(p, lx, lz); if (f != null) return terrainOnly ? -Infinity : f + t[1]; }   // DW-B: a carved cell's ground is the seafloor
      const fx = lx / cx.heightCell;
      const fz = lz / cx.heightCell;
      const ix = Math.min(HEIGHTMAP_DIMENSION - 2, Math.floor(fx));
      const iz = Math.min(HEIGHTMAP_DIMENSION - 2, Math.floor(fz));
      const sx = fx - ix;
      const sz = fz - iz;
      const at = (a, b) => p.samples[a * HEIGHTMAP_DIMENSION + b] * cx.worldHeight;
      const h =
        at(ix, iz) * (1 - sx) * (1 - sz) + at(ix + 1, iz) * sx * (1 - sz) +
        at(ix, iz + 1) * (1 - sx) * sz + at(ix + 1, iz + 1) * sx * sz;
      return h + t[1];
    }
    return -Infinity;
  };
  // BLOOD1 AUDIT 3: WHERE THE GROUND IS DRAWN. `heightAt` above is the
  // bilinear read the capsule has always walked on; the terrain is cut
  // into two triangles a quad (terrainSurface.js says why the two
  // surfaces differ, and measured it: up to 0.08 apart on real grades).
  // The grass placer asks this; the blood - lifted 2cm off "the
  // ground" - was the one thing still placed by bilinear, so on a hill
  // a mark lay clipped into the slope on one half of a quad and floated
  // over it on the other. The capsule keeps its floor; what is PLACED
  // asks this.
  const _stT = [0, 0, 0];
  const surfaceAt = (x, z) => {
    const c = cx.state.compensation;
    const px = cx.state.mapOrigin.x + Math.floor((x - c[0]) / TERRAIN_SIZE);
    const py = cx.state.mapOrigin.y - Math.floor((z - c[2]) / TERRAIN_SIZE);
    const p = cx.built.get(`${px},${py}`);
    if (!p) return -Infinity;
    const t = cx.state.pixelTranslation(p.px, p.py, _stT);
    const lx = x - t[0], lz = z - t[2];
    if (lx < 0 || lz < 0 || lx >= TERRAIN_SIZE || lz >= TERRAIN_SIZE) return -Infinity;
    if (p.deepWaters) { const f = cx.deepWaters.floorLocalY(p, lx, lz); if (f != null) return f + t[1]; }   // DW-B: the floor is drawn there
    return surfaceHeightAt(p.samples, lx, lz, p._stride ?? 1) + t[1];
  };

  return { dfMeshSize, archAabb, seaPixel, openSea, wodSprang, wodSprungList, wodForgetPeerSites, wodPeerHeldAgo, wodForgetPeer, wodUnsprang, wodPeerSites, wodOnLoad, carryWodSite, standWodPile, adoptWodCarry, standWodAction, standHold, tickCityGates, heightAt, surfaceAt };
}
