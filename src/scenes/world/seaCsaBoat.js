// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - Come Sail Away's boats - a peer's boat boarded, the camp decks, the caravans and cabins, the boat menu, the helm and the position map (the world.js split, WORLD-SPLIT section 3).
// makeSeaCsaBoat(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { alignControllerToGround } from '../../world/groundAlign.js';
import { DFPalette } from '../../formats/dfPalette.js';
import { worldPlaqueOn } from '../../ui/worldPlaque.js';
import { plaqueActionFor } from '../../systems/quickLoot.js';
import { DEFAULT_ACTIVATION_DISTANCE, RAY_DISTANCE } from '../../player/activate.js';
import { setMidScreenText } from '../../ui/midScreenText.js';
import { getInteractionMode } from '../../player/interactionMode.js';
import { ImgFile } from '../../formats/imgFile.js';
import { ownedLine } from '../horseCartPool.js';
import { CSA_ABOARD_GRACE } from '../comeSailAway/comeSailAwayAboard.js';
import { BOAT_VERB, boatMenuRows, boatMenuStart, boatTriggers, pressBoatVerb } from '../../systems/comeSailAway/csaBoatMenu.js';
import { bankCabinCandidates, linkBankCabin } from '../../systems/boatCabinOwnership.js';
import { hasSailingCabin } from '../../systems/sailingCabin.js';
import { HULL_NAMES as CSA_HULL_NAMES, TRIGGER_MODEL as CSA_TRIGGER_MODEL } from '../../systems/comeSailAway/comeSailAwayBoat.js';
import { LINE_TEXTURE as CSA_LINE_TEXTURE, TRAVEL_MAP_IMG, travelMapPicture } from '../../systems/comeSailAway/comeSailAwayMap.js';
import { ACTIVATION_DISTANCE as CSA_ACTIVATION_DISTANCE, NICE_BOAT_TEXT as CSA_NICE_BOAT_TEXT, activationModelOf as csaActivationModelOf, customModelOf as csaCustomModelOf } from '../../systems/comeSailAway/comeSailAway.js';
import { toScreenOrder as csaToScreenOrder } from '../../formats/color32Order.js';
import { raycastColliders } from '../../world/prefabColliders.js';
import { activeWagonItem, activeWagonKind } from '../../systems/wagon/wagonKinds.js';
import { fetchBytes } from '../shared.js';
import { CAPSULE_HEIGHT } from '../../player/motor.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { drawText } from '../../ui/text.js';
import { caravanRoomOf } from '../../net/privateInterior.js';
import { CARAVAN_VISIT_TEXT, caravanEntryOf, caravanMayEnter, setDrivenCaravanEntry } from '../../systems/caravanVisit.js';
import { HOME_ENTRY_WORDS, homeNextEntry } from '../../systems/online/onlineHomes.js';
import { messageBox } from '../../systems/notify.js';
import { drawEnhancedTextLayer, hideEnhancedTextLayer } from '../../ui/enhanced/enhancedTextLayer.js';
import { BED_MODELS, bedSleepingOn } from '../../systems/roleplayRealism/rrRealism.js';
import { legacyCabinItems } from './legacyBook.js';
import { csaCall } from './sailing.js';

export function makeSeaCsaBoat(cx) {
  const { canvas, csaBoatId, csaColliderMesh, csaModeCollider, csaOn, csaRaycast, csaSyncColliders, renderer } = cx;

  /**
   * CSA-D: the pick's arm - a box's custom activation (silent past its 3.2, as PlayerActivate is); the hull, nothing.
   * CSA-G: the bed's, silent past its reach too (PlayerActivate.cs:436-440): BedActivation is DaggerfallUI's rest gate
   * and then the Rest window over the bed clicked - the mode's own rest door (`restFromBed` indoors).
   */
  /**
   * The one ray on another player's boat: the nearest of their boats' colliders, triggers taken, unless the static
   * world stands nearer (my own buckets skipped, the deck I stand aboard among them, as mine are for mine). The pick
   * yields: anything firm under the ray takes the press first, a boat of mine among them.
   */
  function csaPeerActivationPick(eye, dir) {
    if (!csaOn() || cx.modes?.sailingCabin) return null;   // CABIN-HULL: nor another's
    const p = cx.csaAboard.pick(eye, dir, RAY_DISTANCE);
    if (!p) return null;
    const wall = csaModeCollider()?.raycastHit(eye, dir, p.distance, cx._csaBuckets.size ? { skip: cx._csaBuckets.keys() } : null);
    if (wall && Number.isFinite(wall.dist) && wall.dist < p.distance) return null;
    const bed = p.modelId == null && bedSleepingOn() && csaCustomModelOf(p.hit.node?.name, BED_MODELS) != null;   // Roleplay Realism's BedActivation, anyone's bed
    return {
      key: `csaPeer:${p.owner}:${p.slot}:${p.modelId ?? (bed ? 'bed' : 'hull')}`, distance: p.distance, yields: true, peer: true,
      reach: bed ? DEFAULT_ACTIVATION_DISTANCE : CSA_ACTIVATION_DISTANCE,
      modelId: p.modelId, bed, boat: p.boat, owner: p.owner, slot: p.slot, hit: { ...p.hit, root: p.boat.GameObject },
    };
  }
  /** SetHorizontalFacing - PlayerMouseLook.SetFacing's Init, the owed look dropped (the helm's own seam). */
  const csaSetFacing = (yawDeg, pitchDeg) => { cx.cam.yaw = (yawDeg * Math.PI) / 180; cx.cam.pitch = (pitchDeg * Math.PI) / 180; cx.lookFilter.settle(); };
  /**
   * BOARDBOAT ON ANOTHER PLAYER'S BOAT, statement for statement (systems/comeSailAway/comeSailAway.js BoardBoat): stood at the
   * sibling before the ladder's trigger, facing its forward, set on the ground within 3 m - their deck among what that
   * ray meets - and aboard from here (CSA_ABOARD_GRACE: the motor has not stood there yet), its deck standing at once.
   */
  function csaBoardPeer(pick) {
    const at = cx.csaAboard.boardPlace(pick.hit);
    csaSetPlayerPosition(at.position);
    csaSetFacing(at.yaw, 0);
    const c = cx.dwPlayerObjectPosition();
    const o = [c[0], c[1] + 0.2, c[2]];
    const ground = csaRaycast(o, [0, -1, 0], 3, { triggers: true });
    const deck = raycastColliders(pick.boat.GameObject, o, [0, -1, 0], 3, { triggers: true, geometry: csaColliderMesh });
    const d = deck && (!ground || deck.distance < ground.distance) ? deck.distance : ground ? ground.distance : null;
    csaSetPlayerPosition([c[0], alignControllerToGround(c[1], d, cx.player.height ?? CAPSULE_HEIGHT, 3), c[2]]);
    csaFinishBoarding();
    if (cx.csaAboard.board(pick.boat, CSA_ABOARD_GRACE)) csaSyncColliders();
    cx.cam.pos = cx.player.eyeAt();
  }
  /**
   * CSA-K: a press on another player's boat, inside the mod's reach (silent past it, as its own boxes are). The ladder
   * boards it; the status box says the mod's "Nice Boat!"; a door turns over for the one who pressed it (DECLARED: the
   * owner's doors are not on the wire); the position box is the player's own instruments (the reading reads no boat,
   * kept); the bed is Roleplay Realism's, anyone's; the helm, the cargo and the variant are the owner's, and the press
   * says whose (a peer's wagon's HCC-TIP shape: "This Large Boat - owned by Ann.").
   */
  function csaPeerActivate(pick) {
    if (pick.bed) { csaActivate({ ...pick, peer: false }); return; }
    if (pick.modelId == null || !(pick.distance <= pick.reach)) return;
    switch (pick.modelId) {
      case CSA_TRIGGER_MODEL.board: csaBoardPeer(pick); break;
      case CSA_TRIGGER_MODEL.status: messageBox([CSA_NICE_BOAT_TEXT]); break;
      case CSA_TRIGGER_MODEL.door: csaCall(() => cx.csaRuntime?.turnDoor(pick.hit.node)); break;
      case CSA_TRIGGER_MODEL.position: csaCall(() => cx.csaRuntime?.StartShowBoatPosition(pick.boat)); break;
      default: { const owned = ownedLine(cx.peerName(pick.owner)); cx.townTalk.say(`This ${CSA_HULL_NAMES[pick.boat.hull] ?? 'boat'} - ${owned.charAt(0).toLowerCase()}${owned.slice(1)}.`); }
    }
  }
  /** a boat of mine by its plaque key (`csaBoat:<id>:<box|hull|bed>[:steal]`), and the box the key names. */
  const csaBoatOfKey = (key) => {
    const m = typeof key === 'string' ? /^csaBoat:(\d+):([^:]+)(?::steal)?$/.exec(key) : null;
    if (!m) return null;
    const boat = cx.csa.boats.find((b) => cx._csaBoatIds.get(b) === Number(m[1]));
    return boat ? { boat, part: m[2] } : null;
  };
  /** whether I stand on this boat's deck - the ground under me one of its buckets (the wake's own test). */
  const csaStandsOn = (boat) => !!cx.player.grounded && typeof cx.player.groundKey === 'string' && cx.player.groundKey.startsWith(`csaBoat:${csaBoatId(boat)}:`);
  /** (systems/survival/camp.js, scenes/camps.js ride): THE BOAT UNDER A CAMP'S SPOT - her bucket off the
   *  collider's surface probe, read down from just over the spot (the camp's ground was hers) - as `{ ref, m }`: one of
   *  mine by her number, or another player's by theirs and hers; none for a sea ship or a boat with no number. */
  const campDeckAt = (pos) => {
    const hit = cx.collider?.surfaceHit?.([pos[0], pos[1] + 0.5, pos[2]], [0, -1, 0], 1.5);
    const boat = typeof hit?.key === 'string' && hit.key.startsWith('csaBoat:') ? cx._csaBuckets.get(hit.key)?.boat ?? null : null;
    if (!boat?.MeshObject || !(boat.uid > 0)) return null;
    if (cx.csaRuntime?.AllBoats?.includes(boat)) return { ref: { mine: true, uid: boat.uid }, m: boat.MeshObject.worldMatrix() };
    const at = cx.csaPeers.placeOf(boat);
    return at ? { ref: { peer: at.owner, uid: boat.uid }, m: boat.MeshObject.worldMatrix() } : null;
  };
  /** where a camp's boat is now - `{ m }` (her node's world matrix) while she stands to be seen, `{ hidden }`
   *  while she is out of sight (Come Sail Away hides her past a pixel and indoors) or not known yet (a load's boats still
   *  standing: its restore pending), `{ gone }` once she is no more - mine packed, laid up or purged (the boats settled),
   *  another's no longer in her owner's word, or her owner gone from the room. */
  const campDeckResolve = (ref) => {
    const standing = (boat) => (boat.GameObject?.activeSelf && boat.MeshObject ? { m: boat.MeshObject.worldMatrix() } : { hidden: true });
    if (ref?.mine) {
      const boat = cx.csaRuntime?.AllBoats?.find((b) => b.uid === ref.uid) ?? null;
      if (boat) return standing(boat);
      return !cx.csaRuntime || (!cx._loading && !cx.csaRuntime.pendingRestore) ? { gone: true } : { hidden: true };
    }
    const boat = ref?.peer ? cx.csaPeers.boatByUid(ref.peer, ref.uid) : null;
    if (boat) return standing(boat);
    return ref?.peer && cx.csaPeers.hasBoat(ref.peer, ref.uid) ? { hidden: true } : { gone: true };
  };

  /**
   * Where a save or an anchor made in a caravan lands when its room cannot come back (a visit's: their room is theirs
   * to stand; the caravan moved, sold, the mod off): the ground behind the rear door it was made by, as the room's
   * own door lets out. It used to fall to the building's no-door arm, the teleport's landing at the pixel's centre (a
   * town's roof, or half a kilometre off in the wilds), or a Recall stood inside the wagon's body. Null for any
   * other.
   */
  const caravanDoorLanding = (interior) => (interior?.caravanRoom ? cx.caravanRooms.returnToWagon(interior.caravanRoom) : null);
  // ═══ WAGONS2-VISIT (Nerd-Garden-Co: "People should be able to use the interior just like houses, like crafting and
  // such"; who comes in, "Like an online home") - A CARAVAN'S DOOR ONLINE (systems/caravanVisit.js) ═══════════════════
  /** Who may enter my caravan, as its word says it (`we`), with my guild's tag when it is my guild's (`wg`) - null
   *  offline (the room is then the save's alone) or with no caravan driven. */
  const caravanEntryWord = () => {
    if (!cx.onlineOn || activeWagonKind(playerEntity.items ?? []) !== 'caravan') return null;
    const entry = caravanEntryOf(activeWagonItem(playerEntity.items ?? []));
    return { entry, guild: entry === 'guild' ? cx.myGuildTag() : null };
  };
  /** My parked caravan's row: "Who may enter: Only me" (a home's own words, systems/online/onlineHomes.js HOME_ENTRY_WORDS). */
  const caravanEntryRow = () => { const w = caravanEntryWord(); return w ? CARAVAN_VISIT_TEXT.entryRow(HOME_ENTRY_WORDS[w.entry]) : null; };
  /** Its press: who may enter moved on, round as a home's door turns (homeNextEntry) - kept on the caravan, said on its
   *  word at once - and said. */
  const caravanEntryTurn = () => {
    const w = caravanEntryWord();
    const next = w ? setDrivenCaravanEntry(playerEntity.items ?? [], homeNextEntry(w.entry)) : null;
    if (!next) return null;
    cx._hccDirty = true;
    return CARAVAN_VISIT_TEXT.entryLine(HOME_ENTRY_WORDS[next]);
  };
  /** Whether another's parked caravan opens to me: online at a relay that keeps caravans' rooms, outdoors, its owner's
   *  word read as a home's door reads it - my party's handles (the relay's), my guild's tag. */
  const caravanDoorOpen = (t) => caravanMayEnter(t, { partyNames: (cx.social?.others?.() ?? []).map((m) => m.name).filter((n) => typeof n === 'string' && n.length > 0), guild: cx.myGuildTag() });
  const caravanVisitMay = (t) => !!cx.online?.caravanOk && cx.online.status === 'open' && (cx.modes?.mode ?? 'exterior') === 'exterior' && caravanDoorOpen(t)
    && !cx.wagonRiders?.seated();   // (AUDIT): never from a seat in another's wagon (its row offered, its press said nothing)
  /** Its press: into it, through the same door as my own (scenes/caravanRoom.js visit) - its room the record's key. */
  const caravanVisitEnter = (t) => {
    const room = caravanRoomOf(t?.k);
    if (!room || !caravanVisitMay(t)) { cx.townTalk.say(CARAVAN_VISIT_TEXT.shut(t?.owner || 'another player')); return false; }
    return cx.caravanRooms.visit(t, room);
  };
  /** a boat of mine's boxes and its rows (systems/comeSailAway/csaBoatMenu.js) - what the plaque lists and the picker. */
  const _csaBoxes = new WeakMap();   // boat -> { root, variant, boxes } - the walk once per hull and style, not each frame the plaque asks
  const ensureBankCabinLink = (chosenUid = null) => cx.csaRuntime?.state.TemporaryShip ? { status: 'unmatched' }
    : linkBankCabin(playerEntity, cx.csaRuntime?.AllBoats ?? [], legacyCabinItems(), chosenUid);
  const csaBoatMenu = (boat) => {
    let c = _csaBoxes.get(boat);
    if (!c || c.root !== boat.GameObject || c.variant !== boat.variant) _csaBoxes.set(boat, (c = { root: boat.GameObject, variant: boat.variant, boxes: boatTriggers(boat.GameObject, csaActivationModelOf, CSA_TRIGGER_MODEL) }));
    const boxes = c.boxes;
    const sailingThis = !!cx.csaRuntime?.isSailing() && cx.csaRuntime.state.CurrentBoat === boat;
    const rows = boatMenuRows({
      boxes, packable: !!boat.packable, sailingThis, sailing: !!cx.csaRuntime?.isSailing(), aboard: csaStandsOn(boat),
      passengers: csaPassengersOn(boat), variants: boat.VariantObject != null && boat.GetVariantCount >= 1,
      naval: cx.navalOn(), crewed: !!boat.crewed, companions: !!boat.uid,   // her crew's card and her orders - hands go ashore by her deed's number
      noDeed: !!cx.csaRuntime?.deedMissing?.(boat), tooHeavy: !!cx.csaRuntime?.partsTooHeavy?.(boat),   // a ship is picked up with her deed in the pack; never parts heavier than the bearer can carry
      cabin: hasSailingCabin(boat), cabinWhy: hasSailingCabin(boat) ? cx.sailingCabins.reason(boat) : null,
    });
    const legacy = ensureBankCabinLink();
    if (!['linked', 'unmatched'].includes(legacy.status) && bankCabinCandidates(playerEntity.ownedShip, [boat], []).length) {
      rows.push({ id: 'linkCabin', label: 'Link existing bank cabin', ...(legacy.status === 'conflict' ? { disabled: true, why: 'both cabins contain saved contents' } : {}) });
    }
    return { boxes, rows };
  };
  /** a verb pressed on a boat of mine - through the mod's own activation on that verb's box (its 3.2 reach
   *  from the point aimed at, silent past it as the box's press is), a refused row saying why in the mod's words. */
  const csaBoatVerb = (pick, verb) => {
    if (!cx.csaRuntime) return;
    if (verb === 'linkCabin') {
      if (pick.distance > CSA_ACTIVATION_DISTANCE || cx.worldMoveBusy() || !cx.csaRuntime.AllBoats.includes(pick.boat)) return;
      const result = ensureBankCabinLink(pick.boat.uid);
      cx.townTalk.say(result.status === 'linked' ? 'Your existing bank cabin is linked to this ship.' : 'The cabins could not be linked without replacing saved contents.');
      return;
    }
    if (verb === BOAT_VERB.cabin) {
      if (pick.distance <= CSA_ACTIVATION_DISTANCE) { ensureBankCabinLink(); void cx.sailingCabins.enter(pick.boat); }
      return;
    }
    // her crew's card and her orders - the port's own rows, no box of the mod's (in reach as a box is)
    if (verb === BOAT_VERB.crew || verb === BOAT_VERB.orders || verb === BOAT_VERB.companions) {
      if (pick.distance <= CSA_ACTIVATION_DISTANCE) {
        if (verb === BOAT_VERB.crew) cx.navalCrewCard(pick.boat);
        else if (verb === BOAT_VERB.orders) cx.navalOrders(pick.boat);
        else cx.navalCompanions(pick.boat);   // CREW-COMPANIONS
      }
      return;
    }
    const { boxes, rows } = csaBoatMenu(pick.boat);
    pressBoatVerb({
      boxes, rows, verb, distance: pick.distance, reach: CSA_ACTIVATION_DISTANCE, at: cx.dwPlayerObjectPosition(), posOf: (n) => n.position, aimed: pick.hit?.node ?? null,
      hit: pick.hit, mode: getInteractionMode(), models: CSA_TRIGGER_MODEL,
      activate: (model, hit, mode) => csaCall(() => cx.csaRuntime.activate(model, hit, mode)), say: (l) => setMidScreenText(l),
    });
  };
  const csaActivate = (pick) => {
    if (cx.modes?.sailingCabin) return;   /* CABIN-HULL: nothing of a boat is pressed below deck, whoever holds the pick */ if (pick?.peer) { csaPeerActivate(pick); return; }   // CSA-K
    if (pick?.bed) {
      if (pick.distance <= DEFAULT_ACTIVATION_DISTANCE) { if ((cx.modes?.mode ?? 'exterior') === 'exterior') { cx._restFromBed = true; try { cx.toggleRest(); } finally { cx._restFromBed = false; } } else cx.modes?.restFromBed?.(); }
      return;
    }
    // the verb the plaque lit on this boat (it starts on the box under the crosshair's own) ...
    const verb = plaqueActionFor(pick?.key);
    if (verb && pick.boat) { csaBoatVerb(pick, verb); return; }
    // Classic skins / touch use the SAME existing list picker at a cabin door.
    if (pick?.modelId === CSA_TRIGGER_MODEL.door && hasSailingCabin(pick.boat) && !cx.csaRuntime?.isSailing()
      && pick.distance <= CSA_ACTIVATION_DISTANCE && (cx.modes?.mode ?? 'exterior') === 'exterior') { csaOpenBoatMenu(pick); return; }
    if (pick?.modelId != null) { csaCall(() => cx.csaRuntime.activate(pick.modelId, pick.hit, getInteractionMode())); return; }
    // ... and where no plaque lists them (a phone's tap, the classic skins; AUDIT BOAT-MENU C5: a building's or a
    // dungeon's, whose plaque races no boat) a press on the hull opens them as a list - never at a helm (C1)
    if (pick?.boat && (!worldPlaqueOn() || (cx.modes?.mode ?? 'exterior') !== 'exterior') && !cx.csaRuntime?.isSailing() && pick.distance <= CSA_ACTIVATION_DISTANCE) csaOpenBoatMenu(pick);
  };
  /** the verbs as a picker (ListPickerWindow: a tap, the pad or the mouse) - a refused row with its reason. */
  const csaOpenBoatMenu = (pick) => {
    const { rows } = csaBoatMenu(pick.boat);
    if (!rows.length) return;
    cx.csaOpenListPicker(rows.map((r) => (r.disabled ? `${r.label} (${r.why})` : r.label)), (i) => {
      if (cx._csaPicker) { cx.modes?.closeWindow?.(cx._csaPicker); cx._csaPicker = null; }
      csaBoatVerb(pick, rows[i]?.id);
    });
  };
  /** CSA-D: the plaque's word for a boat - the port's own (DFU names nothing): the hull's name. */
  const csaHoverName = (key) => {
    const peer = typeof key === 'string' ? /^csaPeer:(.+):(\d+):[^:]+$/.exec(key) : null;   // CSA-K: another player's boat - its hull, and whose (a peer's wagon's plaque, HCC-TIP)
    if (peer) {
      const boat = cx.csaPeers.boatAt(peer[1], Number(peer[2]));
      if (!boat) return null;
      const hullName = CSA_HULL_NAMES[boat.hull] ?? 'Boat', named = cx.csaPeers.nameAt?.(peer[1], Number(peer[2])) ?? '';   // HOLDINGS: her captain's name for her
      return { title: named || hullName, subs: [...(named ? [hullName] : []), ownedLine(cx.peerName(peer[1]))] };
    }
    const mine = csaBoatOfKey(key);
    if (!mine) return null;
    const title = cx.fleetHost?.nameOf(mine.boat) || (CSA_HULL_NAMES[mine.boat.hull] ?? 'Boat');   // HOLDINGS: her name, else her hull's
    // AUDIT BOAT-MENU C1: none at a helm - the pad's d-pad is the helm's there, and a list under a crosshair looking
    // down at her own deck took it (and any other boat of mine's helm was a press away, unleft)
    if (mine.part === 'bed' || cx.csaRuntime?.isSailing()) return { title };
    // my boat lists its verbs, the box under the crosshair's lit first
    const { rows } = csaBoatMenu(mine.boat);
    if (!rows.length) return { title };
    const box = Object.keys(CSA_TRIGGER_MODEL).find((k) => String(CSA_TRIGGER_MODEL[k]) === mine.part) ?? null;
    // AUDIT BOAT-MENU C4: the hull's list starts unlit (a player's does) - a plain click on the deck took the helm; the
    // wheel's or the d-pad's first step lights its top row
    if (box == null) return { title, actions: rows, actionsUnlit: true };
    const start = boatMenuStart(box, rows, getInteractionMode());
    return start < 0 ? { title } : { title, actions: rows, actionsStart: start };   // a door keeps its own press
  };

  const csaHelmPress = (action, withHeld = null) => { if (typeof action !== 'string') return; cx.csaHelmInput.edges.add(action); if (typeof withHeld === 'string') cx.csaHelmInput.chord.add(withHeld); };
  const csaHelmHold = (action, on) => { if (typeof action !== 'string') return; if (on) cx.csaHelmInput.held.add(action); else cx.csaHelmInput.held.delete(action); };

  /** CSA-D: the PlayerObject's transform written - the controller's centre, the feet half a height below. */
  const csaSetPlayerPosition = (c) => { cx.player.pinFeet(c[0], c[1] - cx.player.height / 2, c[2]); cx._csaMovedPlayer = true; };

  // Ladder boarding is a placement, unlike the continuous helm/deck carry.
  // Drop the incoming fall and airborne drift after alignment to the deck.
  const csaFinishBoarding = () => { cx.player.spawn(...cx.player.pos); };

  /** beginInputFrame's twin for the window's keys - called beside it. */
  const csaInputFrame = () => { const k = cx._csaMapKeys; const d = k.downFrame, u = k.upFrame; k.downFrame = k.down; k.upFrame = k.up; d.clear(); u.clear(); k.down = d; k.up = u; };

  const csaTrackMouse = (e) => {
    const r = canvas.getBoundingClientRect?.();
    if (!r?.width || !r?.height) return;
    cx._csaMouse = [(e.clientX - r.left) * (canvas.width / r.width), canvas.height - (e.clientY - r.top) * (canvas.height / r.height)];
  };

  /** GameManager.PauseGame(true, true) for the position reading: a window in the mode's slot - the world held and the
   *  HUD hidden as any window holds them, every key handed to it - that draws OnGUI's map (DECLARED). */
  function csaMapOpen() {
    if (cx._csaMapWindow) return;
    const win = {
      isChoiceWindow: true,
      get done() { return cx._csaMapWindow !== win; },
      input(code, e) { if (!e?.repeat) cx._csaMapKeys.down.add(code); cx._csaMapKeys.held.add(code); },
      keyup(code) { if (cx._csaMapKeys.held.delete(code)) cx._csaMapKeys.up.add(code); },   // AUDIT PRE-MERGE 0928 U1: a release whose press the map took, and only that (JAN1's law, ui/input.js noteKeyUp) - the Escape that put the instruments' box away on its press is not the map's to close on
      hidesHud: true,   // AUDIT PRE-MERGE 0928 U8: PauseGame(true, true) takes the HUD away, the large one too (windowStack.hidesHud - the street's, the building's and the dungeon's drawHud read it)
      click() {}, hover() {}, wheel() {}, tick() {},
      draw() { csaDrawMap(); },
      dispose() { if (cx._csaMapWindow === win) cx._csaMapWindow = null; hideEnhancedTextLayer(cx.CSA_MAP_TEXT_LAYER); },   // the words' DOM layer goes with the window
    };
    if (cx.modes?.mountWindow?.(win)) cx._csaMapWindow = win;
  }
  /** GameManager.PauseGame(false, false): the window put away, the keys it held let go. */
  function csaMapClose() {
    const w = cx._csaMapWindow;
    if (!w) return;
    cx._csaMapWindow = null;
    cx._csaMapKeys.held.clear();
    hideEnhancedTextLayer(cx.CSA_MAP_TEXT_LAYER);   // AUDIT FONT3 F1: here, not in dispose alone - the interior and dungeon slots close a window without disposing it
    cx.modes?.closeWindow?.(w);
  }

  function csaMapPictures() {
    cx._csaMapTexLoad ??= (async () => {
      const img = new ImgFile();
      img.load(await fetchBytes(TRAVEL_MAP_IMG), TRAVEL_MAP_IMG);
      const pal = new DFPalette();
      pal.load(await fetchBytes(img.paletteName), img.paletteName);
      cx._csaMapTex = renderer.uploadTexture('img', 'csa-map', csaToScreenOrder(travelMapPicture(img.getDFBitmap(0, 0), (i) => pal.get(i))));
    })().catch((e) => console.warn('[come-sail-away] the position reading\'s map did not build', e));
    cx._csaLineTexLoad ??= cx.getTexture(CSA_LINE_TEXTURE.archive).then((t) => {
      cx._csaLineTex = renderer.uploadTexture('img', 'csa-line', t.getColor32(t.getDFBitmap(CSA_LINE_TEXTURE.record, CSA_LINE_TEXTURE.frame), 0));
    }).catch((e) => console.warn('[come-sail-away] the position reading\'s line texture did not load', e));
    return { map: cx._csaMapTex, line: cx._csaLineTex };
  }
  /** A draw list the runtime answers (OnGUI's): each quad its picture stretched and tinted, each text
   *  DaggerfallFont.DrawText's two passes - the shadow, then the text. */
  function csaDrawList(draws, layerId = null) {
    const pics = draws.some((d) => d.kind === 'quad') ? csaMapPictures() : null;
    const font = cx.townTalk.font;
    const rgba = (c) => [c.r, c.g, c.b, c.a];
    // under the enhanced skin a list that names a layer says its words in the pixel face (ui/enhanced/enhancedTextLayer.js)
    // - the pictures stay on the canvas. The debug values name none and keep the bitmap face, as F8's lines do.
    const words = layerId && typeof document !== 'undefined' ? [] : null;
    for (const d of draws) {
      if (d.kind === 'quad') {
        const tex = d.tex === 'map' ? pics?.map : pics?.line;
        if (tex) renderer.drawScreenQuad(tex, d.rect, undefined, rgba(d.color));
      } else if (words) {
        words.push({ text: d.text, x: d.x, y: d.y, cell: (font?.fnt?.fixedHeight ?? 7) * d.scale, color: rgba(d.color), shadow: rgba(d.shadow), shadowPos: d.shadowPos });
      } else if (font) {
        drawText(renderer, font, d.text, d.x + d.shadowPos[0], d.y + d.shadowPos[1], d.scale, rgba(d.shadow));
        drawText(renderer, font, d.text, d.x, d.y, d.scale, rgba(d.color));
      }
    }
    if (words) drawEnhancedTextLayer(layerId, words, canvas);
  }
  /** OnGUI's map, while the reading has it up - drawn by its window, the slot's last. */
  function csaDrawMap() {
    if (!cx.csaRuntime) return;
    csaCall(() => {
      const draws = cx.csaRuntime.mapOverlay({ screenRect: { x: 0, y: 0, width: canvas.width, height: canvas.height }, screen: [canvas.width, canvas.height], unscaledTime: performance.now() / 1000 });
      if (draws) csaDrawList(draws, cx.CSA_MAP_TEXT_LAYER);
    });
  }
  /** CSA-K: the others' words standing them on this boat of mine (the pack's refusal; OWS2: and a landfall's pack). */
  const csaPassengersOn = (boat) => { const i = cx.csaRuntime?.AllBoats.filter((b) => b.GameObject?.activeSelf).indexOf(boat) ?? -1; return i < 0 || !cx.online?.id ? 0 : cx.csaAboard.passengersOn(cx.online.id, i); };

  return { csaPeerActivationPick, csaSetFacing, csaStandsOn, campDeckAt, campDeckResolve, caravanDoorLanding, caravanEntryWord, caravanEntryRow, caravanEntryTurn, caravanDoorOpen, caravanVisitMay, caravanVisitEnter, ensureBankCabinLink, csaActivate, csaHoverName, csaHelmPress, csaHelmHold, csaSetPlayerPosition, csaFinishBoarding, csaInputFrame, csaTrackMouse, csaMapOpen, csaMapClose, csaDrawList, csaPassengersOn };
}
