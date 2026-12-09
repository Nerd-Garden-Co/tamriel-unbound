// WORLD-HOIST: pure helpers hoisted verbatim out of src/scenes/world.js's bootWorld - sailing (tools/world-hoist.mjs, WORLD.JS TIDY 2).
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { playerEntity, surfacePlayer } from '../../characters/playerEntity.js';
import { SHIP_COORDS, SHIP_INTERIOR_MAP_IDS } from '../../systems/banking.js';
import { COME_SAIL_AWAY_VENDOR, WATER_WALKING_SILENT } from '../../systems/comeSailAway/comeSailAway.js';
import { WATER_WALKING_SILENT_KIND, assignModBundle } from '../../systems/effects.js';
import { modSetting } from '../../systems/modSettings.js';
import { intoDeck, outOfDeck } from '../../systems/naval/navalDeck.js';
import { giveNavalItems } from '../../systems/naval/navalTransfer.js';
import { addPermanentScene, createSceneCache, interiorSceneName, worldSceneName } from '../../systems/sceneCache.js';
import { BUILDING_KEY_0 } from '../../systems/talk/talkTopics.js';
import { ETHER_REGION } from '../../world/etherPlaces.js';
import { quatRotate as csaQuatRotate } from '../../world/quat.js';

  // STAND-FLAT (Morrowind-NPCs.md section 28): a boat's crew (scenes/comeSailAway/comeSailAwayPool.js people) offered on it, read as a
  // placed figure is, at their flat's base - a concealed owner's crew keeps the owner's veiled flats; off the lane, or a
  // crew no body stands for, their flats drawn
  const crewFlatDrawn = (f, b) => { b.castOnly = false; };

  /** EntityEffectManager.AssignBundle for StartWaterwalking's bundle: its one WaterWalkingSilent on the player, for
   *  DurationBase + DurationPlus x the level over DurationPerLevel rounds (SetDuration). */
  function csaAssignBundle(spec) {
    if (spec.effectKey !== WATER_WALKING_SILENT) return;
    const perLevel = Math.max(1, spec.durationPerLevel | 0);
    const rounds = spec.durationBase + spec.durationPlus * Math.floor((playerEntity.level ?? 1) / perLevel);
    assignModBundle(playerEntity, { name: spec.name, kind: WATER_WALKING_SILENT_KIND, rounds, bundleType: spec.bundleType });
  }

  /** CSA-C: the runtime's call, as a MonoBehaviour's: an exception in it is logged and the frame goes on. */
  const csaCall = (fn) => { try { fn(); } catch (e) { console.error('[come-sail-away]', e); } };

  /** a port isle as the harbour office and the naval host read a port - `{ key, name, px, py, region,
   *  crown: null, ether: true }`: no crown's writ runs past the Veil. */
  const etherPortOf = (i) => ({ key: `${i.px},${i.py}`, name: i.name, px: i.px, py: i.py, region: ETHER_REGION, crown: null, ether: true });

  /** a boat's heading as `cam.yaw` counts it (radians, clockwise from north): its bow's flat direction. */
  const csaBoatYaw = (boat) => { const fw = csaQuatRotate(boat.GameObject.rotation, [0, 0, 1]); return Math.atan2(fw[0], fw[2]); };

  /** (the audit): a save's records with Come Sail Away's helm let go - for a load that landed elsewhere than its
   *  save (the online wake at a temple, a dungeon not found or with no door, a save of elsewhere), where RestoreSaveData's
   *  StartSailing would pin the player to a boat UpdateBoatVisibility then destroys. DFU always lands on the save's own
   *  place and never meets it. */
  const csaHelmLeft = (modData) => {
    const rec = modData?.[COME_SAIL_AWAY_VENDOR];
    return rec && rec.currentBoat >= 0 ? { ...modData, [COME_SAIL_AWAY_VENDOR]: { ...rec, currentBoat: -1 } } : modData;
  };

  /** a point in a hull's deck frame (her mesh node's, systems/naval/navalDeck.js) to the world, where her
   *  node stands, rolls and pitches now - and back; into `out` when given. */
  const navalDeckToWorld = (boat, p, out) => outOfDeck(boat.MeshObject.worldMatrix(), p, out);

  const navalWorldToDeck = (boat, p, out) => intoDeck(boat.MeshObject.worldMatrix(), p, out);

  /** AUDIT NAV1 (B3): a boarder who yields - hostile no more (the quest system's own `restrain foe`, questFoeHost.js
   *  setNonHostile), standing on her deck; one still standing up yields as he arrives. */
  const navalStandDown = (handle) => {
    if (!handle) return;
    handle.yielded = true;
    if (handle.foe?.ai && !handle.foe.dead) handle.foe.ai.isHostile = false;
  };

  /**
   * The hold's goods into a boat's own hold (Come Sail Away's cargo), or with no boat, into the pack as far as it
   * carries (the pack's own gate, itemTransfer.js planTake). Answers what would not go. Gold pieces go into the purse
   * (DoTransferItem's counter; a pile in the pack was gold nobody could spend), and with `force` what the pack will
   * not carry goes in past its gate (a companion's pack is never thrown away), `over` how many.
   */
  const navalGiveItems = (items, boat, { force = false } = {}) => {
    const result = giveNavalItems(items, boat, playerEntity, { force });
    surfacePlayer();
    return result;
  };

  /** AUDIT HOLDINGS F8: Come Sail Away's port reach as its setting says (Controls/PortLocationSearchRange - the mod's
   *  portSearchRange, which every deed's law reads). */
  const csaPortRange = () => { try { return Number(modSetting(COME_SAIL_AWAY_VENDOR, 'Controls.PortLocationSearchRange') ?? 3) | 0; } catch { return 3; } };

  const _crewSeed = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return h >>> 0; };

  /** AUDIT NAV2 F9: whose a room's boat is - her key's owner (`${owner}:${slot}`). */
  const _crewOwner = (boat) => { const k = boat.peerKey ?? ''; return k.slice(0, k.lastIndexOf(':')); };

  /** a collider bucket of a boat's or a sea ship's hull (csaSyncColliders' keys). */
  const isDeckBucket = (key) => typeof key === 'string' && key.startsWith('csaBoat:');

  /** A10 - THE EXTERIOR SCENE, cached and restored by name.
   *
   *  SaveLoadManager.CacheScene(StreamingWorld.SceneName) and its
   *  partner RestoreCachedScene: the pair the ship arm wraps its
   *  teleport in (TransportManager.cs:382-398) and the pair the
   *  Teleport effect takes on the outside arms of its own
   *  cross-context flow (Teleport.cs:147, :250). One definition, so
   *  the two callers cannot key the same scene two different ways.
   *
   *  The port's exterior scene state is the loose piles, carried as
   *  DFU carries them - LootContainerData_v1 entries stamped
   *  LootContainerTypes.DroppedLoot (:558-566) - in NATIVE
   *  coordinates, because a pile that came back in local ones would
   *  land wherever the floating origin happened to be. Without the
   *  pair, _teleportToPixel's teardown takes every pile with the
   *  pixel and only a save could bring one back. */
  const _sceneCache = () => (playerEntity.sceneCache ??= createSceneCache());

  /** TransportManager's ship arm (:360-402). The decision is
   *  systems/ship.js; this is the host half - the teleport, the
   *  remembered position, and the fade DFU smashes to black. */
  /** AssignShipToPlayer's two permanent scenes (DaggerfallBankManager.cs:494-495) - the deck's and the hold's. */
  const shipPermanentScenes = (s) => {   // CSA-G: through the lazy cache - a fresh character has none until its first scene (Come Sail Away's helm borrows a ship on the street, the probe's first crewed boat threw here)
    addPermanentScene(_sceneCache(), worldSceneName(SHIP_COORDS[s].x, SHIP_COORDS[s].y));
    addPermanentScene(_sceneCache(), interiorSceneName(SHIP_INTERIOR_MAP_IDS[s], BUILDING_KEY_0));
  };

export { crewFlatDrawn, csaAssignBundle, csaCall, etherPortOf, csaBoatYaw, csaHelmLeft, navalDeckToWorld, navalWorldToDeck, navalStandDown, navalGiveItems, csaPortRange, _crewSeed, _crewOwner, isDeckBucket, _sceneCache, shipPermanentScenes };
