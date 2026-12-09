// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the ocean holes and the deep waters' bodies - the abyss's world and pits, its frame and its draws, the deep's foes, the fish's frame and ray, the loot's views and containers, the rubble and the guards (the world.js split, WORLD-SPLIT section 3).
// makeLivingDeepAbyss(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { centreFromFeet } from '../../characters/enemy/enemyAnchor.js';
import { modSetting } from '../../systems/modSettings.js';
import { lookAt, mirrorProjectionX, perspective, UP_Y } from '../../world/mat4.js';
import { PLAYER_TARGET } from '../../characters/enemy/enemyTargets.js';
import { timeScale as worldTimeScale } from '../../systems/timeScale.js';
import { BODY_CAPSULE_RADIUS } from '../../systems/spellcast.js';
import { largeHudWorldAspect } from '../../ui/hud/hudLarge.js';
import { mapPixelToWorldCoords, SCENE_MAP_RATIO, worldCoordToMapPixel } from '../../world/streamingWorld.js';
import { CAPSULE_HEIGHT, CAPSULE_RADIUS } from '../../player/motor.js';
import { addItem } from '../../systems/inventory.js';
import { onFloatingFrame } from '../../player/collider.js';
import { fieldOfView } from '../../ui/viewSettings.js';
import { DEEP_WATERS_VENDOR, standsTheDeep } from '../deepWater/deepWatersHost.js';
import { lookSettings, topSurfaceOpaqueFadeEnd, underwaterVisionDistance } from '../../world/deepWater/deepWaterLook.js';
import { createMiasma, miasmaReach } from '../../world/oceanHolesMiasma.js';
import { FLOOR_INNER_COLOR, SURFACE_INNER_COLOR } from '../../world/oceanHoles.js';
import { centroidLocal, TREASURE_PILE_ARCHIVE } from '../../world/underwater/underwaterLoot.js';
import { alignFloorEnemyY, mustSpawnOnFloor, spawnRevealDistance } from '../../world/underwater/underwaterEnemies.js';
import { rayUprightCapsule } from '../../world/passiveFish.js';
import { arriveOrStand, journeyStoodText } from '../../systems/travel/arrivalSafety.js';

export function makeLivingDeepAbyss(cx) {
  const { canvas, heightAt, renderer } = cx;

  const _ohOrigin = [0, 0, 0];

  // OH-D: THE ABYSS - OceanHoles' dungeon half, on the port's seams: the GPS is the streamer's pixel (so the move to the
  // template is a teleport - scenes/oceanHolesAbyss.js's header), the dungeon is worldModes' (its enterAbyss and the
  // four DFU events it raises), the Recall anchor is the entity's, the save slot is systems/modSaveData.js's.
  /** DFU's world coordinates (PlayerGPS.WorldX/Z) of the player: the feet outside; the streamer's pixel corner inside a
   *  dungeon, the frame the host's own Recall anchor takes there (setRecallAnchor). */
  const ohGpsWorld = () => {
    if (cx.modes?.mode === 'dungeon') return mapPixelToWorldCoords(cx.state.current.x, cx.state.current.y);
    const wc = cx.state.worldCoords(cx.walkMode && cx.playerSpawned ? cx.player.pos : cx.cam.pos);
    return { x: Math.trunc(wc.x), z: Math.trunc(wc.z) };   // `LocalPlayerGPS.WorldX = (int)worldX` (StreamingWorld.cs:309): ints
  };
  /** StreamingWorld.TeleportToWorldCoordinates: the world re-stood at the point's pixel and the player landed on the
   *  point (on what is under it; over the carved sea, the seafloor - RestoreOceanPosition lifts them to the pit). */
  async function ohTeleportToWorld(wx, wz) {
    const p = worldCoordToMapPixel(wx, wz);
    const c = mapPixelToWorldCoords(p.x, p.y);
    const y = cx.state.compensation[1] + (cx.deepWaters?.oceanLocalY ?? 0) + 1;
    // the descent, the rise and a death's wake at the pit have no way back of their own: a failed arrival is tried again,
    // then set down on open ground by the point, said, and answered false
    if (await arriveOrStand(() => cx._teleportToPixel(p.x, p.y, [(wx - c.x) / SCENE_MAP_RATIO, y, (wz - c.z) / SCENE_MAP_RATIO], { grounded: true }), { x: wx, z: wz })) return true;
    cx.townTalk.say(journeyStoodText());
    return false;
  }
  /** The live dungeon's abyss seams (dungeonContext's `abyss`), one object per context - PlayerEnterExit.Dungeon. */
  const _ohDungeons = new WeakMap();
  const ohDungeonOf = (ctx) => {
    if (!ctx?.abyss) return null;
    let d = _ohDungeons.get(ctx);
    if (!d) { d = { ...ctx.abyss, ctx, removeQuestResources: () => cx.modes?.removeDungeonQuestResources?.() }; _ohDungeons.set(ctx, d); }
    return d;
  };
  /** The dungeon DFU's PlayerEnterExit.Dungeon already holds while SetDungeon lays it out - its summary (DungeonSummary:
   *  LocationData, LocationName, ID) and nothing else yet: the loot the layout rolls asks IsPendingAbyssRecall of it. */
  const ohLayingOutOf = (loc) => {
    if (!loc) return null;
    let d = _ohDungeons.get(loc);
    if (!d) {
      d = { location: () => ({ regionIndex: loc.regionIndex ?? -1, locationIndex: loc.locationIndex ?? -1 }), summaryName: () => loc.name, summaryId: () => loc.mapTableData?.mapId };
      _ohDungeons.set(loc, d);
    }
    return d;
  };

  /** OH-C: BuildPit's children that need a machine of their own - the miasma's particles and the entrance's BoxCollider,
   *  pixel-local through the live translation (the walls' shape). The discs are one shared mesh, drawn from the pit. */
  function ohCreatePit(entry, pit) {
    const h = { entry, pit, miasma: createMiasma({ count: pit.miasma.count, height: pit.miasma.height, radius: pit.miasma.radius }), bucket: `${entry.px},${entry.py}:oceanhole` };
    const [sx, sy, sz] = pit.entrance.size;
    const x = pit.marker.localX, y = pit.entrance.y, z = pit.marker.localZ;
    const bx = sx / 2, by = sy / 2, bz = sz / 2;
    const pos = [x - bx, y - by, z - bz, x + bx, y - by, z - bz, x + bx, y + by, z - bz, x - bx, y + by, z - bz,
      x - bx, y - by, z + bz, x + bx, y - by, z + bz, x + bx, y + by, z + bz, x - bx, y + by, z + bz];
    const idx = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5];
    const o = [0, 0, 0];
    cx.collider.addMesh(h.bucket, pos, idx, _ohIdentity, onFloatingFrame(cx.state, () => cx.state.pixelTranslation(entry.px, entry.py, o)));   // PERF-COL2: riding the floating origin
    // AUDIT OH-F A2: Unity culls the plume by its particles' own bounds; here the pixel's box is the draw's verdict
    // (drawOceanHolesTransparent), so the box reaches the plume - the rise, the drift, the largest puff. It only grows.
    const b = entry._box, reach = miasmaReach(pit.miasma), c = [x, pit.miasma.y, z];
    if (b) for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], c[i] + reach[i]); b[3 + i] = Math.max(b[3 + i], c[i] + reach[3 + i]); }
    return h;
  }
  function ohDestroyPit(h) { if (h?.bucket) cx.collider.removeBucket(h.bucket); h.bucket = null; }
  const _ohIdentity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

  /** OH-C: the discs in their queues - the pit's black (2000) and the surface's underside (2001) with the opaque floors. */
  const _ohDiscs = [];
  function drawOceanHolesOpaque(visible) {
    const f = cx._dwFrame;
    if (!f) return;
    _ohDiscs.length = 0;
    for (const p of visible) {
      const pit = p._ohPit;
      if (!pit) continue;
      const t = cx.state.pixelTranslation(p.px, p.py, _ohOrigin);
      _ohDiscs.push({ centre: [t[0] + pit.marker.localX, t[1] + pit.black.y, t[2] + pit.marker.localZ], radius: pit.black.radius, color: FLOOR_INNER_COLOR, origin: [...t] });
      _ohDiscs.push({ centre: [t[0] + pit.marker.localX, t[1] + pit.underside.y, t[2] + pit.marker.localZ], radius: pit.underside.radius, color: SURFACE_INNER_COLOR, origin: [...t] });
    }
    if (_ohDiscs.length) cx.ohRender.drawDiscs(_ohDiscs, cx.dwColumnFrame(f));
  }
  /** OH-C: the surface's core (3001) after the sea's transparent top, then the miasma (3002). */
  const _ohParts = [];
  function drawOceanHolesTransparent() {
    const f = cx._dwFrame;
    if (!f) return;
    _ohDiscs.length = 0;
    _ohParts.length = 0;
    for (const p of cx.built.values()) {
      const pit = p._ohPit;
      if (!p._visible || !pit) continue;
      const t = cx.state.pixelTranslation(p.px, p.py, _ohOrigin);
      _ohDiscs.push({ centre: [t[0] + pit.marker.localX, t[1] + pit.core.y, t[2] + pit.marker.localZ], radius: pit.core.radius, color: SURFACE_INNER_COLOR, origin: [...t] });
      const m = pit.handle?.miasma;
      if (!m) continue;
      const mx = t[0] + pit.marker.localX, my = t[1] + pit.miasma.y, mz = t[2] + pit.marker.localZ;
      for (const q of m.particles) _ohParts.push({ centre: [mx + q.p[0], my + q.p[1], mz + q.p[2]], size: m.sizeOf(q), rot: q.rot });
    }
    if (_ohDiscs.length) cx.ohRender.drawDiscs(_ohDiscs, cx.dwColumnFrame(f));
    if (_ohParts.length) cx.ohRender.drawMiasma(_ohParts);
    renderer.markForeignPass();
  }

  // The deep's foes, the pulse's other lane (UnderwaterEnemySpawner), each foe the exterior pool's own. Online, the
  // players near each other stand one deep: the lowest id within DEEP_SHARE_RADIUS populates (the lane's attempts
  // below), the rest see its foes; and the cap counts the deep foes other players stand near this one, so a handover
  // or a second deep in one pixel never doubles the sea round anyone. The election has hysteresis: kept until a lower
  // id comes within the radius, taken only past DEEP_SHARE_HYSTERESIS of it (deepWatersHost.js), and a lost election
  // gives back the pixels' reservations not yet stood, because pose noise at 200 m flipped it every tick and each
  // flip's reservations stood after it was lost.
  let _deepStanding = true;
  const _standsTheDeep = () => {
    const now = standsTheDeep(cx.online?.id ?? null, cx.player.feetAt(), cx.peersNear(), _deepStanding);
    if (_deepStanding && !now) cx.dwEnemies?.dropPending?.();
    _deepStanding = now;
    return now;
  };

  /**
   * SpawnEnemy (and SpawnTreasureGuardEnemy, a team given) through the exterior pool: CreateEnemy's hostile foe,
   * its transform then set straight (ConfigureSpawnedEnemy - a floor-bound one first dropped by AlignFloorEnemyController),
   * made hostile to the player, on the team given, saved by nothing (no LoadID). The tracker's entry is answered at once;
   * the foe stands when its career and picture load, and one that never does calls `failed`.
   */
  function dwStandFoe({ pos, type, team = null }, failed = () => {}) {
    const o = { foe: null, gone: false };
    const drop = () => { o.gone = true; if (o.foe) cx.exteriorFoes.removeFoe(o.foe); };
    const floor = mustSpawnOnFloor(type);
    cx.exteriorFoes.spawnFoe(type, pos, { yaw: 0, loose: true, transient: true, managed: true, team, transformY: (h) => (floor ? alignFloorEnemyY(pos[1], h) : pos[1]) }).then((f) => {
      if (!f) { o.gone = true; failed(); return; }
      if (o.gone) { cx.exteriorFoes.removeFoe(f); return; }   // released while it stood
      o.foe = f;
      f.ai.makeEnemyHostileToAttacker?.(PLAYER_TARGET, cx.walkMode ? [...cx.player.pos] : null);
    }, () => { o.gone = true; failed(); });
    return {
      destroyed: () => o.gone || !!o.foe?.dead,
      position: () => (o.foe ? centreFromFeet(o.foe.ai.feet, o.foe.idleH) : pos),
      destroy: drop,
      hide: drop,   // SetActive(false): gone from the scene now; the queue's Destroy finds nothing left
    };
  }

  const _dwFishT = [0, 0, 0];
  /** PlayerObject.transform.position: the player's capsule CENTRE (the motor keeps its feet). */
  const dwPlayerObjectPosition = () => (cx.walkMode ? [cx.player.pos[0], cx.player.pos[1] + (cx.player.height ?? CAPSULE_HEIGHT) / 2, cx.player.pos[2]] : cx.cam.pos);
  /** DW-E3: the fish's frame - Time.time and Time.deltaTime (the game's, held by a pause), the columns, the ray. */
  function dwFishFrame(dt) {
    const gdt = cx.gamePaused() ? 0 : dt * worldTimeScale();
    cx._dwFishTime += gdt;
    cx._dwFishFrameCount++;
    const look = lookSettings((k) => modSetting(DEEP_WATERS_VENDOR, k));
    const vision = underwaterVisionDistance(look.fogDistance);
    const seaY = cx.deepWaters.oceanLocalY + cx.state.pixelTranslation(cx.state.current.x, cx.state.current.y, _dwFishT)[1];
    return {
      time: cx._dwFishTime, dt: gdt, frame: cx._dwFishFrameCount, roll: Math.random,
      playerPos: dwPlayerObjectPosition(),
      column: (x, z) => cx.dwPlayer?.rawColumnAt(x, z) ?? null,
      renderedSeafloorY: (col, x, z) => cx.dwRenderedSeafloorY(col, x, z),
      // UpdateDistanceVisibility's reach: the top surface's opaque fade from over the sea, else the vision x 1.1
      visibleDistance: cx.cam.pos[1] < seaY - 0.05 ? vision * 1.1 : topSurfaceOpaqueFadeEnd(vision),
      raycast: (o, d, reach) => dwFishRay(o, d, reach),
    };
  }
  /**
   * A fish's obstacle probe (Physics.Raycast, every layer, triggers ignored) as the port's world meets it: the
   * collider's meshes (the models, the buildings, the floor's walls), the ground under the ray (the carved floor
   * where the sea is, the mod's floor MeshCollider; the terrain where it is not, its collider, the gate open) and the
   * player's capsule and every standing foe's and guard's (their CharacterControllers; a billboard's box, a fish's
   * own among them, is a trigger). The probe is under a metre, so the ground is walked in 5 cm steps. The normal
   * faces the ray.
   */
  function dwFishRay(o, d, reach) {
    let best = null;
    const h = cx.collider.raycastHit(o, d, reach);
    if (Number.isFinite(h.dist)) best = { dist: h.dist, normal: h.normal };
    const steps = Math.max(2, Math.ceil(reach / 0.05));
    for (let i = 1; i <= steps; i++) {
      const t = (reach * i) / steps;
      if (best && t >= best.dist) break;
      const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t;
      const g = heightAt(x, z);
      if (Number.isFinite(g) && y < g) { best = { dist: t, normal: cx.collider.groundNormal(x, z) }; break; }
    }
    if (cx.walkMode) {
      const c = rayUprightCapsule(o, d, reach, cx.player.pos, CAPSULE_RADIUS, cx.player.height ?? CAPSULE_HEIGHT);
      if (c && (!best || c.dist < best.dist)) best = c;
    }
    for (const pool of [cx.exteriorFoes.foes, cx.cityGuards.guards]) {
      for (const f of pool) {
        const feet = f.dead ? null : f.ai?.feet;
        if (!feet || Math.abs(feet[0] - o[0]) > reach + 4 || Math.abs(feet[2] - o[2]) > reach + 4) continue;
        const c = rayUprightCapsule(o, d, reach, feet, BODY_CAPSULE_RADIUS, f.ai.height ?? CAPSULE_HEIGHT);
        if (c && (!best || c.dist < best.dist)) best = c;
      }
    }
    return best ? { normal: best.normal } : null;
  }
  // THE SUNKEN LOOT - UnderwaterLootSpawner, the pulse's third lane in DeepWaters.Update: RandomTreasure piles
  // on the seafloor (droppedLoot's own containers, drawn in the decorations' underwater material), the rubble round
  // them and the wrecks' (the decorations' batch factory), the wrecks' guards (DW-E4's TrySpawnRareEnemiesNearTreasureCluster)
  const DW_LOOT_OWNER = 'deepWaters';
  const _dwLootT = [0, 0, 0];

  /** The camera IsOutsideImmediateView reads, as it stands NOW: its flat-able forward, WorldToViewportPoint, SpawnRevealDistance.
   *  Built here, as the frame builds its own: the pump runs before the frame's matrices, and the renderer's are the last
   *  pass's - an interior's after a door, the old origin's after a crossing, none before the first world frame. */
  function dwSpawnView() {
    const y = cx.cam.yaw, p = cx.cam.pitch;
    const forward = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
    const eye = [cx.cam.pos[0] + cx._dwEyeOffset[0], cx.cam.pos[1] + cx._dwEyeOffset[1], cx.cam.pos[2] + cx._dwEyeOffset[2]];
    const V = lookAt(eye, [eye[0] + forward[0], eye[1] + forward[1], eye[2] + forward[2]], UP_Y);
    const worldAspect = largeHudWorldAspect(canvas.clientWidth, canvas.clientHeight);   // E5: the docked bar's reduced aspect, as the frame's
    const P = mirrorProjectionX(perspective(fieldOfView() + cx.climbFeel.fovRad(), worldAspect, 0.2, 6000));   // the frame's own wide lens - the glass's narrowing left out (AUDIT CAPTAIN'S SEA H22: nothing the spawners place pops into the view the glass comes down from) (HANDEDNESS, mat4's law; CLIMB4: its kick)
    const viewport = (q) => {
      const ex = V[0] * q[0] + V[4] * q[1] + V[8] * q[2] + V[12], ey = V[1] * q[0] + V[5] * q[1] + V[9] * q[2] + V[13];
      const ez = V[2] * q[0] + V[6] * q[1] + V[10] * q[2] + V[14], ew = V[3] * q[0] + V[7] * q[1] + V[11] * q[2] + V[15];
      const cx = P[0] * ex + P[4] * ey + P[8] * ez + P[12] * ew, cy = P[1] * ex + P[5] * ey + P[9] * ez + P[13] * ew;
      const cw = P[3] * ex + P[7] * ey + P[11] * ez + P[15] * ew;
      const w = Math.abs(cw) > 1e-9 ? cw : 1e-9;
      return [(cx / w + 1) / 2, (cy / w + 1) / 2, -ez];   // Unity's viewport: 0..1 from the bottom left; z the eye depth
    };
    const vision = underwaterVisionDistance(lookSettings((k) => modSetting(DEEP_WATERS_VENDOR, k)).fogDistance);
    return { forward, viewport, revealDistance: spawnRevealDistance(vision, cx._dwLootVel.v) };
  }
  /** The frame's CharacterController.velocity, flat or not (SpawnRevealDistance flattens it). */
  function dwLootTrackVelocity(dt) {
    const now = dwPlayerObjectPosition();
    if (cx._dwLootVel.last && dt > 0) for (let i = 0; i < 3; i++) cx._dwLootVel.v[i] = (now[i] - cx._dwLootVel.last[i]) / dt;
    cx._dwLootVel.last = [now[0], now[1], now[2]];
  }
  /** A transform move - a door, a teleport, a load: the next frame starts the track again and keeps the last velocity. */
  const dwLootLetGoVelocity = () => { cx._dwLootVel.last = null; };
  /** SpawnLootContainer: CreateLootContainer(RandomTreasure, Ground, the spot, the column's terrain, 216, the record, NextUID) - a
   *  scene container, its base on the spot, never restored by a load (DFU restores only a customDrop), drawn by the loot pass. */
  function dwSpawnLootContainer({ pos, record, entry }) {
    const pile = cx.droppedLoot.seedPile([], pos, { archive: TREASURE_PILE_ARCHIVE, record }, null, `${entry.px},${entry.py}`, { unsaved: true, drawn: false, owner: DW_LOOT_OWNER });
    dwLootPictureWarm(record);
    return {
      destroyed: () => !!pile.dead,
      position: () => pile.pos,
      destroy: () => cx.droppedLoot.removePile(pile),
      add: (item) => addItem(pile.items, item),   // ItemCollection.AddItem(item, AddPosition.Back): stacking allowed
    };
  }
  /** A pile's picture on the GPU: its TEXTURE.216 record, through the decorations' own texture door (the kind Asset Injection gives it). */
  function dwLootPictureWarm(record) {
    cx.dwDecor.textures.warm({ positions: [{ archive: TREASURE_PILE_ARCHIVE, record }], warm: 0 });
  }

  /** SpawnRubbleBatches' Spawn for one terrain: FilterPlacements now (its count is the C#'s), the batch stood when its pictures are warm. */
  function dwSpawnRubble(entry, placements) {
    const kept = cx.dwDecor.filter(entry, placements);
    if (!kept.length) return null;
    const r = { entry, positions: kept, centroid: centroidLocal(kept), h: null, warm: 0, gone: false };
    let list = cx._dwRubble.get(entry);
    if (!list) { list = []; cx._dwRubble.set(entry, list); }
    list.push(r);
    dwStandRubble(r);
    return {
      count: kept.length,
      anchor: {
        destroyed: () => r.gone,
        position: () => { const t = cx.state.pixelTranslation(entry.px, entry.py, _dwLootT); return [t[0] + r.centroid[0], t[1] + r.centroid[1], t[2] + r.centroid[2]]; },
        destroy: () => dwFreeRubble(r),
      },
    };
  }
  /** A pending batch stood once every picture it needs is warm (the factory's PumpArchiveWarmup, the port's asynchronous reads). */
  function dwStandRubble(r) {
    if (r.gone || r.h || cx.dwDecor.textures.warm(r)) return;
    r.h = cx.dwDecor.stand(r.entry, r.positions);
  }
  function dwFreeRubble(r) {
    if (r.gone) return;
    r.gone = true;
    if (r.h) { cx.dwDecor.destroyBatch(r.h); r.h = null; }
    const list = cx._dwRubble.get(r.entry);
    const i = list ? list.indexOf(r) : -1;
    if (i >= 0) list.splice(i, 1);
    if (list && !list.length) cx._dwRubble.delete(r.entry);
  }

  function dwStandGuard(req) {
    const h = dwStandFoe(req);
    if (h && req.entry) {
      const k = `${req.entry.px},${req.entry.py}`;
      const list = (cx._dwGuards.get(k) ?? []).filter((g) => !g.destroyed());   // the fallen and the released leave the list
      list.push(h);
      cx._dwGuards.set(k, list);
    }
    return h;
  }

  return { ohGpsWorld, ohTeleportToWorld, ohDungeonOf, ohLayingOutOf, ohCreatePit, ohDestroyPit, drawOceanHolesOpaque, drawOceanHolesTransparent, _standsTheDeep, dwStandFoe, _dwFishT, dwPlayerObjectPosition, dwFishFrame, DW_LOOT_OWNER, dwSpawnView, dwLootTrackVelocity, dwLootLetGoVelocity, dwSpawnLootContainer, dwLootPictureWarm, dwSpawnRubble, dwStandRubble, dwFreeRubble, dwStandGuard };
}
