// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - Come Sail Away's world - the sea serpent's stand-in, the boats' colliders, the ray and sphere casts, the enemies and the activation pick (the world.js split, WORLD-SPLIT section 3).
// makeSeaCsa(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { pixelKeyText } from '../../world/pixelKeys.js';
import { bossStandIn } from '../../world/gate/gateBoss.js';
import { terrainSampleHeightAt } from '../../world/terrain/terrainSurface.js';
import { BODY_CAPSULE_RADIUS } from '../../systems/spellcast.js';
import { SERPENT_VOICE_ROWS } from '../../systems/serpent/serpentSounds.js';
import { DEFAULT_ACTIVATION_DISTANCE, RAY_DISTANCE } from '../../player/activate.js';
import { getInteractionMode } from '../../player/interactionMode.js';
import { tellSpellLanded } from '../../systems/spell/spellPower.js';
import { applySpell } from '../../systems/effects.js';
import { TRIGGER_MODEL as CSA_TRIGGER_MODEL } from '../../systems/comeSailAway/comeSailAwayBoat.js';
import { ACTIVATION_DISTANCE as CSA_ACTIVATION_DISTANCE, activationModelOf as csaActivationModelOf, customModelOf as csaCustomModelOf } from '../../systems/comeSailAway/comeSailAway.js';
import { boxColliderTriangles, BUILTIN_COLLIDER_MESHES, colliderPoses, invertAffine, rayBoxEntry, raycastColliders } from '../../world/prefabColliders.js';
import { TERRAIN_SIZE } from '../../world/terrain/terrainSampler.js';
import { CAPSULE_HEIGHT } from '../../player/motor.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { calculateAttackDamage } from '../../combat/formulas.js';
import { duelSpellOf } from '../../combat/duelCombat.js';
import { BED_MODELS, bedSleepingOn } from '../../systems/roleplayRealism/rrRealism.js';
import { rayUprightCapsule } from '../../world/passiveFish.js';

export function makeSeaCsa(cx) {

  const csaOn = () => cx._csaOnAtLoad;

  /** SERPENT4 (the players: "also let players on the ship be able to hurt it"): THE SEA SERPENT'S STAND-IN - the
   *  entity a hand's shaft and spell are computed against on this machine by the port's own formulas (the gate's
   *  bossStandIn, on the Dreugh's own mobile - the Bay's sea-thing, whose voice it has): a hide no armour turns and nothing
   *  dodges (the crystal's law - a 168 m serpent is not missed for its footwork), the relay's hand's purse deciding what
   *  lands (serpentBrain.js SERPENT_HAND_REF). */
  let _serpentStandIn = null;
  const serpentStandIn = () => {
    if (!_serpentStandIn) {
      const e = bossStandIn({ mobile: SERPENT_VOICE_ROWS.dreugh }, 'the sea serpent');
      e.armor = 100; e.armorValues = new Array(7).fill(100); e.skills = 0;
      _serpentStandIn = e;
    }
    return _serpentStandIn;
  };
  /** a shaft of mine in its hide (arrowFlight.js boxTargets) - WeaponManager's own damage of it, to the host. */
  function serpentArrowOn(m, target) {
    const dmg = calculateAttackDamage(playerEntity, serpentStandIn(), { weapon: m.weapon ?? null, rolls: Math.random });
    if (dmg > 0) cx.serpentHost?.handStruck?.(target, dmg);
  }
  /** a harmful missile of mine on its hide (hostMagic.js boxMarks) - its harmful families landed on the stand-in
   *  through the one door every spell lands by (applySpell), the hurt summed and handed to the host; the stand-in forgets
   *  every lasting family at once, as the gate's does. */
  function serpentSpellOn(sp, target, caster = null) {
    const harm = duelSpellOf(sp), e = serpentStandIn();
    if (!harm) return false;
    let dealt = 0, r = null;
    const sinks = { hurt: (n) => { dealt += Math.max(0, n); }, heal() {}, drainFatigue() {}, restoreFatigue() {}, drainMagicka() {}, restoreMagicka() {} };
    try { r = applySpell(harm, playerEntity.level, e, sinks, Math.random, { entity: playerEntity }); } finally { e.activeEffects = []; }
    if (!(dealt >= 1)) return false;
    // AUDIT SCHOOLS L2 F4: told to the paths' riders as any landing of mine - no foe record (the hand's door holds it)
    tellSpellLanded({ caster: playerEntity, target: e, foe: null, spell: sp, r, self: false, took: dealt, cast: caster?.cast ?? null });
    cx.serpentHost?.handStruck?.(target, dealt);
    return true;
  }
  /** NAV-H: every boat that stands in the mode's collider - mine, and the sea's ships near enough to strike and walk. */
  const csaColliderBoats = () => (cx.naval?.enabled ? [...cx.csa.boats, ...cx.naval.collidable()] : cx.csa.boats);
  /** NAV-H: a hostile ship in reach (navalHost.js HOSTILE_NEAR_M) is an enemy nearby wherever the game asks it outdoors,
   *  as DUEL1's opponent is - the helm's time scale, the travel map and the party's trip, a journey, a rest. */
  const navalHostileNear = () => !!cx.naval?.hostileNear();

  // CSA-C: THE RUNTIME - the boats placed, kept where they stand and saved (systems/comeSailAway/comeSailAway.js). Made as the world
  // mounts with the mod on ("Takes effect when the game next loads"); with it off, no runtime, and its record is carried
  // as the load handed it (AUDIT REALM2 C3 - OH-D's "a mod DFU did not load writes none" lost a realm character's boats
  // for good). The pool loads every hull's needs at once, so SpawnBoat runs straight through when the C# calls it.
  /** A built pixel as the Terrain the runtime and the ray hand round - one object per pixel, so `==` is Unity's. */
  const _csaTerrains = new WeakMap();
  const csaTerrainOf = (p) => {
    if (!p) return null;
    let t = _csaTerrains.get(p);
    if (!t) {
      const o = [0, 0, 0];
      t = {
        mapPixelX: p.px, mapPixelY: p.py,
        get position() { return cx.state.pixelTranslation(p.px, p.py, [0, 0, 0]); },   // the terrain's transform: the pixel's corner, the vertical compensation
        get tileMap() { return p.tilemapBytes ?? null; },   // DaggerfallTerrain.TileMap's `.r`, converted as UpdateTileMapData writes it (terrainGen.js)
        sampleHeight: (q) => { cx.state.pixelTranslation(p.px, p.py, o); const c = (v) => Math.max(0, Math.min(TERRAIN_SIZE, v)); return terrainSampleHeightAt(p.samples, c(q[0] - o[0]), c(q[2] - o[2]), p._stride ?? 1); },   // (the audit): past the terrain's edge, the edge's height - GetInterpolatedHeight clamps its [0, 1] coordinates, where this sampler went on up the last quad's slope   // Terrain.SampleHeight over the terrain's own y - at Unity's heightmap precision, the flat sea 33.994 under the mod's 34 (the drawn ground's floats read 34.000001: every node on the sea land, no boat sailed)
      };
      _csaTerrains.set(p, t);
    }
    return t;
  };
  const csaPixelAt = (x, z) => {
    const c = cx.state.compensation;
    return cx.built.get(pixelKeyText(cx.state.mapOrigin.x + Math.floor((x - c[0]) / TERRAIN_SIZE), cx.state.mapOrigin.y - Math.floor((z - c[2]) / TERRAIN_SIZE))) ?? null;   // the sea's soundings ask it hundreds of times a frame
  };
  /** A MeshCollider's mesh in its object's frame: the bundle's, a classic model's, or Unity's own Plane or Cube. */
  const csaColliderMesh = (c) => {
    if (c.classicModel != null) { const m = cx.pipeline.cpuModels?.get(c.classicModel); return m ? { positions: m.positions, indices: m.indices } : null; }
    if (c.m_Mesh?.mesh) return cx.csa.models?.geometry(c.m_Mesh.mesh) ?? null;
    if (c.m_Mesh?.builtin) return BUILTIN_COLLIDER_MESHES[c.m_Mesh.builtin] ?? null;
    return null;
  };
  /** CSA-D: the collider of the mode the player stands in - the street's, the building's or the dungeon's. */
  const csaModeCollider = () => { const mode = cx.modes?.mode ?? 'exterior'; return mode === 'exterior' ? cx.collider : mode === 'dungeon' ? cx.modes?.dungeonCtx?.collider : cx.modes?.interiorCollider; };

  let _csaBoatSerial = 0;
  const csaBoatId = (boat) => { let id = cx._csaBoatIds.get(boat); if (id == null) { id = ++_csaBoatSerial; cx._csaBoatIds.set(boat, id); } return id; };
  /** A collider's shape as a bucket was baked of it: a box's own centre and size, or the mesh it meets. */
  const csaShapeOf = (c) => (c.type === 'BoxCollider'
    ? `${c.m_Center?.x ?? 0},${c.m_Center?.y ?? 0},${c.m_Center?.z ?? 0},${c.m_Size?.x ?? 1},${c.m_Size?.y ?? 1},${c.m_Size?.z ?? 1}`
    : csaColliderMesh(c)?.positions ?? null);
  /** How far a carried bucket's turn may stray from a rotation's own (its columns' lengths and angles) and still be
   *  one - float matrices', never a scale's. */
  const CSA_RIGID_EPS = 1e-5;
  /** AUDIT NAV1 (#12): a bucket carried to where its object stands - the motion since its bake (the object's matrix
   *  times the bake's inverse) its turn (`R`, column-major; null when there is none) and its translation (`T`). False
   *  when that motion is not rigid: the bucket is baked again. */
  function csaCarry(b, m) {
    let same = true;
    for (let i = 0; i < 16; i++) if (m[i] !== b.m[i]) { same = false; break; }
    if (same) { b.R = null; b.T[0] = 0; b.T[1] = 0; b.T[2] = 0; return true; }
    // the motion m * inv, in doubles (mat4.multiply's scratch is single: its rounding at a kilometre is 0.1 mm)
    const v = b.inv, R = b.Rs, T = b.T;
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) R[c * 3 + r] = m[r] * v[c * 4] + m[4 + r] * v[c * 4 + 1] + m[8 + r] * v[c * 4 + 2];
    for (let i = 0; i < 3; i++) {
      for (let j = i; j < 3; j++) {
        const g = R[i * 3] * R[j * 3] + R[i * 3 + 1] * R[j * 3 + 1] + R[i * 3 + 2] * R[j * 3 + 2];
        if (Math.abs(g - (i === j ? 1 : 0)) > CSA_RIGID_EPS) return false;
      }
    }
    const det = R[0] * (R[4] * R[8] - R[5] * R[7]) - R[3] * (R[1] * R[8] - R[2] * R[7]) + R[6] * (R[1] * R[5] - R[2] * R[4]);
    if (!(det > 0)) return false;
    let turned = false;
    for (let i = 0; i < 9; i++) if (Math.abs(R[i] - (i % 4 === 0 ? 1 : 0)) > 1e-12) { turned = true; break; }
    b.R = turned ? R : null;   // a pure translation walks the plain bucket's path
    for (let r = 0; r < 3; r++) T[r] = m[r] * v[12] + m[4 + r] * v[13] + m[8 + r] * v[14] + m[12 + r];
    return true;
  }
  function csaSyncColliders() {
    const col = cx.modes?.sailingCabin ? cx.collider : csaModeCollider();   // (FIELD BUGS a player: "i got into my boats interior and then got out and i'm in the void"): below deck the fleet stays afloat OUTSIDE (keepExteriorBoats) - in the street's collider, never the room's. The cabin is built at her own root, so her decks stood in the room as floors and walls (the ladder's box and the helm's rows within reach of a press), and the deck the way out lands on had gone with the room
    const want = new Set();
    const peers = (cx.modes?.mode ?? 'exterior') === 'exterior' || cx.modes?.sailingCabin ? cx.csa.peerBoats : [];   // CABIN-HULL: and every peer's, below deck as on deck; FIELD BUGS (Nerd-Garden-Co: "Players aren't colliding with other players' boats and can't stand on board"): ANOTHER PLAYER'S BOAT STANDS IN MY COLLIDER AS MINE DOES - every one that stands, her hull and her deck's furniture, aboard her or not. CSA-K stood one only while I was aboard it (PR-WAGON1's "Others' wagons don't block", which Nerd-Garden-Co's word sets aside for boats): her hull was walked and swum through and her deck no floor to step, climb or come up onto (scenes/comeSailAway/comeSailAwayAboard.js: standing on her is aboard her). THE FOUR HOSTS: on the street alone, this host's - a building's frame (worldModes.js) and a dungeon's (dungeonContext.js) stand no one's boat, and the standalone street (exterior.js) has no peers
    for (const boat of peers.length ? [...csaColliderBoats(), ...peers] : csaColliderBoats()) {   // NAV-H: and the sea's ships near enough to board and to ram
      if (!boat.GameObject?.activeSelf) continue;
      const id = csaBoatId(boat);
      let i = 0;
      for (const { collider: c, world: m } of colliderPoses(boat.GameObject)) {
        if (c.m_IsTrigger) continue;
        const key = `csaBoat:${id}:${i++}`;
        want.add(key);
        const had = cx._csaBuckets.get(key);
        const shape = csaShapeOf(c);
        if (had && had.col === col && had.c === c && had.shape === shape && csaCarry(had, m)) continue;   // AUDIT NAV1 (#12): carried, not baked
        had?.col?.removeBucket?.(key);
        const tri = c.type === 'BoxCollider' ? boxColliderTriangles(c) : csaColliderMesh(c);   // the one box's faces (world/prefabColliders.js), the deck's bake and the collider's alike
        const inv = invertAffine(m);
        if (!tri || !inv || !col?.addMesh) { cx._csaBuckets.delete(key); continue; }
        const b = { col, m: Float64Array.from(m), inv, c, shape, R: null, Rs: new Float64Array(9), T: [0, 0, 0], boat };
        col.addMesh(key, tri.positions, tri.indices, m, () => b.T, () => b.R);
        cx._csaBuckets.set(key, b);
      }
    }
    for (const [key, b] of cx._csaBuckets) if (!want.has(key)) { b.col?.removeBucket?.(key); cx._csaBuckets.delete(key); }
  }
  const _csaSlab = [0, 0, 0], _csaSweepSkip = new Set();   // FIELD BUGS: the sweep's scratch - the sweeping boat's own buckets
  /**
   * Physics.Raycast as Come Sail Away casts it: the Player and Ignore Raycast layers masked out, triggers as asked.
   * The port's scene as its colliders stand: the static world's meshes (the street's collider, or the building's or
   * the dungeon's), outdoors the ground under the ray (a terrain's collider, or Iliac Puddle No More's carved floor,
   * "DeepWaters_Seafloor", where the sea is carved) and the mod's trigger slab over the sea ("DeepWaters_Surface",
   * WaterSurfaceManager.EnsureVisibleSurface: a box 819.2 x 0.5 x 819.2 centred 0.03 over the ocean line), the foes'
   * and the watch's CharacterControllers, and every boat's colliders (world/prefabColliders.js). The ground is walked
   * in quarter-metre steps and the crossing halved down to the millimetre.
   */
  function csaRaycast(o, d, reach, { triggers = true } = {}) {
    const mode = cx.modes?.mode ?? 'exterior';
    let best = null;
    const take = (h) => { if (h && h.distance <= reach && (!best || h.distance < best.distance)) best = h; };
    const at = (t) => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    const col = csaModeCollider();
    const h = col?.raycastHit(o, d, reach, cx._csaBuckets.size ? { skip: cx._csaBuckets.keys() } : null);   // CSA-D: the boats' own buckets are their colliders, met below
    if (h && Number.isFinite(h.dist)) take({ distance: h.dist, point: at(h.dist), name: 'StaticGeometry', terrain: null, root: null });
    if (mode === 'exterior') {
      const limit = best ? best.distance : reach;
      // A straight-down ray asks one column of ground (x and z never move along it), and the walk asked surfaceAt
      // again at every quarter metre and every halving: about 1,900 lookups a ray from 500 m over the sea, and Come
      // Sail Away's breakers cast several hundred such rays every map pixel crossed on a coast (UpdateWaveMesh), a
      // stall of 0.1-0.6 s. The column is asked once; and the walk starts two steps short of the crossing (its height
      // falls with t, so every step before is a miss, and t0's steps are exact quarters, so the step it starts on is
      // the one it reached), or not at all, where nothing can be met (a column not built, a ray not falling). Its
      // floats and its answer are the ones it was.
      const vertical = d[0] === 0 && d[2] === 0, g0 = vertical ? cx.surfaceAt(o[0], o[2]) : NaN;
      const below = vertical
        ? (t) => Number.isFinite(g0) && o[1] + d[1] * t < g0
        : (t) => { const q = at(t); const g = cx.surfaceAt(q[0], q[2]); return Number.isFinite(g) && q[1] < g; };
      const start = !vertical ? 0 : !(Number.isFinite(g0) && d[1] < 0) ? limit : Math.max(0, Math.floor((g0 - o[1]) / d[1] / 0.25) - 2) * 0.25;
      if (!below(0)) {
        for (let t0 = start; t0 < limit; t0 += 0.25) {
          const t1 = Math.min(limit, t0 + 0.25);
          if (!below(t1)) continue;
          let lo = t0, hi = t1;
          for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (below(m)) hi = m; else lo = m; }
          const q = at(hi), p = csaPixelAt(q[0], q[2]);
          const tr = p ? cx.state.pixelTranslation(p.px, p.py, _csaSlab) : null;
          const carved = !!(p?.deepWaters && cx.deepWaters?.floorLocalY(p, q[0] - tr[0], q[2] - tr[2]) != null);
          take(carved ? { distance: hi, point: q, name: 'DeepWaters_Seafloor', terrain: null, root: null } : { distance: hi, point: q, name: 'DaggerfallTerrain', terrain: csaTerrainOf(p), root: null });
          break;
        }
      }
      if (triggers && cx.deepWaters) {
        for (const p of cx.built.values()) {
          if (!p.deepWaters?.surface) continue;
          const t = cx.state.pixelTranslation(p.px, p.py, _csaSlab);
          const y = t[1] + cx.deepWaters.oceanLocalY + 0.03;
          const e = rayBoxEntry(o, d, [t[0], y - 0.25, t[2]], [t[0] + TERRAIN_SIZE, y + 0.25, t[2] + TERRAIN_SIZE]);
          if (e != null) take({ distance: e, point: at(e), name: 'DeepWaters_Surface', terrain: null, root: null });
        }
      }
    }
    for (const f of mode === 'exterior' ? [...cx.exteriorFoes.foes, ...cx.cityGuards.guards] : (cx.modes?.insideFoes?.() ?? [])) {
      const feet = f.dead ? null : f.ai?.feet;
      if (!feet || Math.abs(feet[0] - o[0]) > reach + 4 || Math.abs(feet[2] - o[2]) > reach + 4) continue;
      const c = rayUprightCapsule(o, d, reach, feet, BODY_CAPSULE_RADIUS, f.ai.height ?? CAPSULE_HEIGHT);
      if (c) take({ distance: c.dist, point: at(c.dist), name: 'DaggerfallEnemy', terrain: null, root: cx.csaRuntime?.state?.parentedObjects?.get(f.ai)?.boat?.GameObject ?? null });   // (the audit): a foe riding a hull is its child (FixedUpdate's SetParent) - its transform.root the boat's
    }
    for (const boat of csaColliderBoats()) {   // NAV-H: the buckets skipped above are the sea's ships' too
      const hit = raycastColliders(boat.GameObject, o, d, reach, { triggers, geometry: csaColliderMesh });
      if (hit) take({ distance: hit.distance, point: hit.point, name: hit.node.name, terrain: null, root: boat.GameObject, node: hit.node, collider: hit.collider });
    }
    return best;
  }
  /**
   * CSA-D: PHYSICS.SPHERECASTALL AS CHECKCOLLISION CASTS IT - triggers ignored, the Player layer masked out, every
   * collider the sweep meets: each of the mode's buckets (the street's, a building's, another boat's; player/collider.js
   * sphereCastAll's bundle), and outdoors the ground where the sweep's sphere dips under it - Iliac Puddle No More's
   * carved floor ("DeepWaters_Seafloor") answering as the collider it is, a terrain's marked as the Terrain the C#
   * leaves out, the ground asked every half metre along the sweep under the sphere's centre (DECLARED). The foes'
   * controllers are entities the C# leaves out, so none is swept. A boat's own buckets carry its root.
   */
  function csaSphereCastAll(o, r, d, dist, opts = null) {
    const out = [];
    const col = csaModeCollider();
    // The hull's own sweep (player/collider.js hullSweepAll): the sphere swept exactly, collider by collider as
    // Unity's, a rock holding her holding her no more, an overlap answered where it touches (`start`, never the zero
    // point); nothing under her keel (`keelY`, a shelf she floats over), and none of her own colliders (`opts.boat`'s
    // buckets, which CheckCollision drops).
    const skip = _csaSweepSkip;
    skip.clear();
    if (opts?.boat) for (const [k, b] of cx._csaBuckets) if (b.boat === opts.boat) skip.add(k);
    for (const h of col?.hullSweepAll?.(o, r, d, dist, { keelY: opts?.keelY ?? -Infinity, skip }) ?? []) {
      const b = cx._csaBuckets.get(h.key);
      out.push({ point: h.point, distance: h.dist, name: b ? String(h.key) : String(h.key ?? 'StaticGeometry'), root: b ? b.boat.GameObject : null, terrain: false, entity: false, ...(h.start ? { start: true } : {}) });
    }
    if ((cx.modes?.mode ?? 'exterior') === 'exterior') {
      for (let t = 0; t <= dist + 1e-9; t += 0.5) {
        const q = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
        const g = cx.surfaceAt(q[0], q[2]);
        if (!(Number.isFinite(g) && q[1] - r < g)) continue;
        const p = csaPixelAt(q[0], q[2]);
        const tr = p ? cx.state.pixelTranslation(p.px, p.py, _csaSlab) : null;
        const carved = !!(p?.deepWaters && cx.deepWaters?.floorLocalY(p, q[0] - tr[0], q[2] - tr[2]) != null);
        out.push({ point: t === 0 ? [0, 0, 0] : [q[0], g, q[2]], distance: t, name: carved ? 'DeepWaters_Seafloor' : 'DaggerfallTerrain', root: null, terrain: !carved, entity: false });
        break;
      }
    }
    return out;
  }
  /** CSA-D: ActiveGameObjectDatabase.GetActiveEnemyObjects - each live foe as a handle on its controller: its
   *  transform (the capsule's centre), its height, grounding, and the carry a hull gives it. */
  const _csaEnemyHandles = new WeakMap();
  function csaEnemies() {
    const pool = (cx.modes?.mode ?? 'exterior') === 'exterior' ? [...cx.exteriorFoes.foes, ...cx.cityGuards.guards] : (cx.modes?.insideFoes?.() ?? []);
    const out = [];
    for (const f of pool) {
      const ai = f.dead || f.puppet || cx.modes?.insideFoeIsPuppet?.(f) ? null : f.ai;   // AUDIT PRE-MERGE 0928 O6: never a foe another client steps (a dungeon's room foe while another holds the seat, a party member's own) - its stream places it
      if (!ai?.feet) continue;
      let h = _csaEnemyHandles.get(ai);
      if (!h) {
        h = {
          key: ai, hasController: true,
          get height() { return ai.height ?? CAPSULE_HEIGHT; },
          position: () => [ai.feet[0], ai.feet[1] + (ai.centreOffset ?? (ai.height ?? CAPSULE_HEIGHT) / 2), ai.feet[2]],
          setPosition: (c) => { ai.feet[0] = c[0]; ai.feet[1] = c[1] - (ai.centreOffset ?? (ai.height ?? CAPSULE_HEIGHT) / 2); ai.feet[2] = c[2]; },
          turn: (deg) => { ai.yaw = (ai.yaw ?? 0) + (deg * Math.PI) / 180; },
          grounded: () => !!ai.isGrounded,   // CharacterController.isGrounded: the last Move stood it on something - the motor's own, every branch's (FIELD BUGS sea #2: `velY === 0` read a swimmer, whose WaterMove never touches it, as standing, so one a hull sailed over rode inside it)
        };
        _csaEnemyHandles.set(ai, h);
      }
      out.push(h);
    }
    return out;
  }
  /**
   * CSA-D: PLAYERACTIVATE'S ONE RAY ON A BOAT (PlayerActivate.cs:314, triggers taken as its raycast takes them): the
   * nearest of every active boat's colliders is the hit - one of the seven activation boxes, named as
   * RegisterCustomActivation files them (the object's name cut after its first ']'), or the hull or a mast, which the
   * ray meets and nothing answers - unless the static world stands nearer. The race decides it against the rest.
   * CSA-G: the bed GetBoatTransforms makes (CreateDaggerfallMeshGameObject(41000), its MeshCollider a trigger on a
   * hull whose bed is hidden) is Roleplay Realism's - BedActivation, registered for 41000-41002 at
   * DefaultActivationDistance while its bed sleeping is on (RoleplayRealism.cs:124-129) - and nothing's else.
   */
  function csaActivationPick(eye, dir) {
    if (!cx.csaRuntime || cx.modes?.sailingCabin) return null;   // CABIN-HULL: below deck no boat's box or hull answers a press - a hull press opened her rows in the room, and Board or the helm stood me on her deck still in the building's frame: her hull drawn in the black, nothing else (the void)
    let best = null;
    for (const boat of cx.csa.boats) {
      if (!boat.GameObject?.activeSelf) continue;
      const hit = raycastColliders(boat.GameObject, eye, dir, RAY_DISTANCE, { triggers: true, geometry: csaColliderMesh });
      if (hit && (!best || hit.distance < best.hit.distance)) best = { boat, hit };
    }
    if (!best) return cx.csaPeerActivationPick(eye, dir);   // CSA-K: another player's boat - only where none of mine is under the ray (theirs yields, PR-WAGON1)
    const wall = csaModeCollider()?.raycastHit(eye, dir, best.hit.distance, cx._csaBuckets.size ? { skip: cx._csaBuckets.keys() } : null);
    if (wall && Number.isFinite(wall.dist) && wall.dist < best.hit.distance) return null;
    const modelId = csaActivationModelOf(best.hit.node?.name);
    const bed = modelId == null && bedSleepingOn() && csaCustomModelOf(best.hit.node?.name, BED_MODELS) != null;   // CSA-G
    return {
      // AUDIT BOAT-MENU C2: the helm's box under Steal is a key of its own - the mode switched there lights its own verb
      // again (the helm, or the pack), as the mod's press follows the mode it is pressed in
      key: `csaBoat:${csaBoatId(best.boat)}:${modelId ?? (bed ? 'bed' : 'hull')}${modelId === CSA_TRIGGER_MODEL.drive && getInteractionMode() === 'steal' ? ':steal' : ''}`, distance: best.hit.distance,
      reach: bed ? DEFAULT_ACTIVATION_DISTANCE : CSA_ACTIVATION_DISTANCE,
      modelId, bed, boat: best.boat, hit: { ...best.hit, root: best.boat.GameObject },
    };
  }

  return { csaOn, serpentArrowOn, serpentSpellOn, navalHostileNear, csaTerrainOf, csaPixelAt, csaColliderMesh, csaModeCollider, csaBoatId, csaSyncColliders, csaRaycast, csaSphereCastAll, csaEnemies, csaActivationPick };
}
