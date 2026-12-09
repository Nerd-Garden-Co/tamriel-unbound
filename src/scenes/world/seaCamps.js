// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the hearths and camps, the workbench and cook fire, the horse, cart and cargo and the wagons' upkeep (the world.js split, WORLD-SPLIT section 3).
// makeSeaCamps(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { modSetting, modSettingsOf } from '../../systems/modSettings.js';
import { HEARTH_NEAR } from '../../systems/survival/hearth.js';
import { isLocalPlayerTarget } from '../../characters/enemy/enemyTargets.js';
import { YARD_BENCH } from '../../systems/merchantYards.js';
import { COOK_FIRE } from '../../net/professionLaw.js';
import { isQualifyingThreatState } from '../../systems/horse/horseFollow.js';
import { STREAMING_TERRAIN_SCALE } from '../../world/terrain/terrainSampler.js';
import { pressed } from '../../ui/input.js';
import { scaleOf } from './pixels.js';

export function makeSeaCamps(cx) {

  // SURV3: THE CAMPS this host stands (scenes/camps.js) - a tent or a fire
  // off the pack's Camping Equipment or Campfire Kit, on the ground the
  // probe finds ahead of the feet. Unlike the torches they SURVIVE a
  // building visit (the tent stands outside while you shop); the pixel
  // sweep takes them with the pixel and the scene cache brings them back.
  // Online, in a cell, my camps ride my foes frame and a peer's arrive
  // with theirs (applyOwner in onFoes below); an owner gone quiet is
  // swept as their puppets are.
  /**
   * HEARTH1: THE WORLD'S OWN FIRES, in this host's frame.
   *
   * The braziers and fire bowls the pixels carry (`p.hearths`, collected
   * off the same block walk that builds the lanterns), translated
   * through the floating origin at the moment they are asked for. Only
   * the pixels within a light's reach of the player can matter - a
   * brazier two kilometres off is not one you are standing at - so the
   * walk is cut at HEARTH_NEAR and what survives is a handful.
   *
   * AUDIT HEARTH1 F2: IT IS A POOL, because this runs EVERY FRAME. The
   * first draft minted an array and an object per fire and said in this
   * comment that it ran "on the survival tick and the activation ray",
   * so a pool would be bookkeeping bought with nothing. That was simply
   * wrong about the frame: the player ticker calls its host's
   * `survivalEnv` on every frame - it is the ticker, not the caller,
   * that decides whether a minute has rolled - so `byFire` and this walk
   * with it ran sixty times a second, allocating each time. That is the
   * exact churn PERF-LIGHTS took out of the lanterns two thousand lines
   * below, reintroduced by a comment that reasoned from a cadence
   * nobody had checked. The objects live in `_hearthStore` and are
   * refilled in place; `_hearthOut` is the answer's own length, and
   * setting ITS length frees nothing, because the store still holds
   * every object it ever made.
   */
  const _hearthT = [0, 0, 0];
  const _hearthStore = [];   // the objects, grown once and never freed
  const _hearthOut = [];     // this frame's answer - the first n of the store
  const hearthsNear = () => {
    let n = 0;
    const eye = cx.walkMode && cx.playerSpawned ? cx.player.pos : cx.cam.pos;
    for (const p of cx.built.values()) {
      if (!p.hearths?.length) continue;
      const t = cx.state.pixelTranslation(p.px, p.py, _hearthT);
      for (const h of p.hearths) {
        const x = h[0] + t[0], y = h[1] + t[1], z = h[2] + t[2];
        if (Math.abs(x - eye[0]) > HEARTH_NEAR || Math.abs(z - eye[2]) > HEARTH_NEAR) continue;
        const e = _hearthStore[n] ?? (_hearthStore[n] = { x: 0, y: 0, z: 0, foot: 0, w: 0, h: 0 });
        e.x = x; e.y = y; e.z = z;
        e.foot = h[3] + t[1]; e.w = h[4]; e.h = h[5];   // FIX-D: the sprite, for the eye's box
        _hearthOut[n] = e;
        n++;
      }
    }
    _hearthOut.length = n;
    return _hearthOut;
  };

  /** PROF9: whether the player stands as a Field Cook - online, the professions
   *  the account's, Cooking's choice at 50 - so a night at their own Campfire spends no fuel (survival/camp.js spendCampNight). */
  const fieldCookNow = () => cx.profBook?.state?.open === true && cx.profBook.track('cooking')?.specs?.[50] === 'field-cook';
  /**
   * The workbench the player stands at for Carpentry: in the street a joinery's (scenes/merchantYardsHost.js
   * workbenchNear: its bench within the yard's reach, YARD_BENCH, the carpenter's, at the furnisher's own fee), in a
   * building the mode machine's (worldModes workbenchHere: a Furniture Store's, a home's, a hall's, a caravan's), or
   * null.
   */
  function workbenchHere() {
    if (cx._mode() !== 'exterior') return cx.modes?.workbenchHere?.() ?? null;
    return cx.merchantYards?.workbenchNear?.(cx.walkMode && cx.playerSpawned ? cx.player.feetAt() : null) ? YARD_BENCH : null;
  }
  /** PROF9 (professionLaw COOK_FIRE): THE FIRE THE PLAYER STANDS AT for Cooking - on the street and in the wilderness any
   *  lit camp or the world's own brazier within C&C's reach of its flame (camps.js fireNear, the world's fire in every
   *  tier); in a building or a dungeon the mode machine's own (worldModes cookFireHere) - or null. */
  const cookFireHere = () => (cx._mode() === 'exterior'
    ? (cx.camps.fireNear(cx.walkMode && cx.playerSpawned ? cx.player.pos : cx.cam.pos) ? COOK_FIRE : null)
    : cx.modes?.cookFireHere?.() ?? null);
  // SURV3 / AUDIT SURV-TIERS (the third pass): a camp's scene position in natives and back - the save's two converters,
  // named once for the three that need them: the save, the load, and the teleport that re-anchors the frame under the pool
  const campToNatives = (pos) => { const wc = cx.state.worldCoords(pos); return [wc.x, pos[1] - cx.state.compensation[1], wc.z]; };
  const campFromNatives = (p) => { const [lx, lz] = cx.state.localFromWorld(p[0], p[2]); return [lx, p[1] + cx.state.compensation[1], lz]; };
  /** AUDIT LANDFORMS C1: a camp as a record keeps it - natives, its height in DFU's frame (groundFrameHeight). The frame
   *  change above keeps campToNatives' own: a recenter is this ground both ways. */
  const campToRecord = (pos) => { const n = campToNatives(pos); return [n[0], cx.groundFrameHeight(n[1], pos[0], pos[2]), n[2]]; };
  /** AUDIT REST II H6: THE CAMPS I LEFT STANDING OUTSIDE ride a dungeon save too (outerCampsSave, in natives) and a load
   *  stands the save's, as the world branch does - without it a Campfire placed after the save stood beside the pack's
   *  restored one (two), and a fresh page lost every camp outside. A save from before carries none, and what stands,
   *  stands. AUDIT REST III A1: ONE HOME, for both loads that land underground - the world host's (worldQuickLoad's
   *  dungeon branch) and the dungeon's own, the same dungeon's F9 (dungeonContext quickLoad, through outerCampsLoad),
   *  which never stood them: there the duplicate and the loss H6 named were still whole. */
  function standSavedOuterCamps(extras) {
    const outer = extras?.world?.outerCamps;
    if (!Array.isArray(outer)) return;
    const savedScale = scaleOf(extras.terrainScale);   // TERRAIN-SCALE1: each stood again on today's ground, as the world branch's
    const rows = savedScale === STREAMING_TERRAIN_SCALE && !cx.landform ? outer : outer.map((r) => {   // LANDFORM1: and the row's lift put back on (DFU's frame, AUDIT LANDFORMS C1)
      const p = r?.pos;
      if (!Array.isArray(p)) return r;
      const [x, z] = cx.state.localFromWorld(p[0], p[2]);
      return { ...r, pos: [p[0], cx.restandHeight(p[1], x, z, savedScale), p[2]] };
    });
    cx.camps.dropOwn(); cx.camps.restore(rows, campFromNatives);
  }

  const hccOn = () => { try { return modSetting(cx.HCC_VENDOR, 'Enabled') !== false; } catch { return false; } };   // AUDIT HCC (the branch audit): the one switch, not the mod's whole settings object built every frame
  const hccSettings = () => {
    const m = modSettingsOf(cx.HCC_VENDOR);
    return {
      physicalPersistence: m['Persistence.PhysicalPersistence'], showTrailingWagon: m['Presentation.ShowTrailingWagon'],
      horseFollowDistance: m['Following.HorseFollowDistance'], avoidCombat: m['Following.AvoidCombat'], followFastTravel: m['Following.FollowFastTravel'],
      interiorAccessDistance: m['WagonAccess.InteriorAccessDistance'],
    };
  };

  // AUDIT HCC K2/K3: HandleConfiguredHotkeys [IL_67c0] reads InputManager.GetKeyDown behind its own gate -
  // IsPlayingGame (no pausing window; a DOM surface holding the keys - the friends panel, the F-menu - is one here,
  // AUDIT SOC B6's law) and no load in progress. GetKeyDown is the frame's EDGE RING (MWCROUCH): the derivation this
  // replaced (held now, not held at the last sample) dropped a tap shorter than a frame and banked a key held
  // through a door.
  const hccActionPressed = (action) => !cx.gamePaused() && !cx.pointerSurfaces.size && !cx._loading && pressed(cx.latch.edge, cx.keys, action);   // KB1: the registry's action on the edge ring - the mod's TextKey is no longer read
  const hccPlayerCentre = () => [cx.player.pos[0], cx.player.pos[1] + (Number.isFinite(cx.player.height) ? cx.player.height : 1.8) / 2, cx.player.pos[2]];   // the player transform (the controller's centre)
  const hccForward = () => [Math.sin(cx.cam.yaw), 0, Math.cos(cx.cam.yaw)];
  const hccRuntimeOn = () => (hccOn() ? cx.hccRuntime : null);
  /** CollectThreats [IL_2230]: every live enemy that is hostile, not an ally, targeting ME and has detected me. */
  const hccThreats = () => cx.exteriorFoePool().filter((f) => !f.dead && f.ai?.feet && isQualifyingThreatState(true, !!f.ai.isHostile, f.entity?.team === 'PlayerAlly', isLocalPlayerTarget(f.ai.target), !!f.ai.detected)).map((f) => [f.ai.feet[0], f.ai.feet[1], f.ai.feet[2]]);

  /** The clock passed by an act of upkeep (a kit's hour), as a camp meal's: the ticker, then the encounters it owes. */
  const upkeepPass = (n) => { cx.playerTicker.advance(n); cx.runEncounterTick(cx.walkMode && cx.playerSpawned ? cx.player.pos : cx.cam.pos, true); };
  /**
   * On the road the ride keeps its pace. Under the Overworld's view (rising, up or falling) or while a Travel Options
   * journey's autopilot drives the motor (walkJourneying's test: the view's journeys, First-Person Travel's, a
   * party's), the horse rides at the ride's own pace as it always did: the travel clock and its governor, the
   * steering's reach, a band's chase (5.2 m/s at the world's scale) and a ride's time across the map are all set
   * against it, so the overworld speed is not affected. Declared over the two bindings declared above it, never
   * walkJourneying itself, which stands below.
   */
  const rideOnTheRoad = () => !!cx.travelView?.active || !!(cx.travelOptions?.isTravelActive && cx.travelOptions.state?.autopilot);

  return { hearthsNear, fieldCookNow, workbenchHere, cookFireHere, campToNatives, campFromNatives, campToRecord, standSavedOuterCamps, hccOn, hccSettings, hccActionPressed, hccPlayerCentre, hccForward, hccRuntimeOn, hccThreats, upkeepPass, rideOnTheRoad };
}
