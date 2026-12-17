// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the living lines and card barks, the wild marks, the naval HUD and word, the companions ashore and the revenants' party, the wagons' tick and the hover names (the world.js split, WORLD-SPLIT section 3).
// makeSeaCrew(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { revenantBetrayEvent, revenantFelled, revenantFelledEvent, revenantMomentEvent, revenantRecord, revenantSay, revenantSpawnOptions } from '../../systems/revenant/revenant.js';
import { cursorActive } from '../../player/pointerLock.js';
import { LINE_HEAD_M as LIVING_HEAD_M } from '../../systems/livingWorld/livingTown.js';
import { REGULAR_HEAD_M as CARD_REGULAR_HEAD_M } from '../../world/card/cardRegulars.js';
import { livingWorldOn } from '../../systems/livingWorld/livingSwitch.js';
import { firstNameOf } from '../../systems/livingWorld/lines.js';
import { nearestPerson, rayPersonDistance } from '../townTalk.js';
import { drawEnhancedHelm, enhancedHelmBar, enhancedHelmMounted, hideEnhancedHelm } from '../../ui/enhanced/enhancedHelm.js';
import { timeScale as worldTimeScale } from '../../systems/timeScale.js';
import { foeAlerted } from '../../systems/encounters.js';
import { effectiveLevel } from '../../systems/mentorMode.js';
import { worldPlaqueOn } from '../../ui/worldPlaque.js';
import { WILD_MARK_S } from '../../systems/wild/wildAlert.js';
import { drawWildMarks, WILD_MARK_RANGE } from '../../ui/wild/wildMarks.js';
import { MOBILE_NPC_ACTIVATION_DISTANCE } from '../../player/activate.js';
import { DeathScreen } from '../../ui/deathScreen.js';
import { worldViewportRect } from '../../ui/hud/hudLarge.js';
import { projectToScreen } from '../../player/tapRay.js';
import { horseNameTooltip } from '../../ui/horseNameTooltip.js';
import { HCC_WIRE_KIND } from '../../systems/horse/horseCartWire.js';
import { HULL_NAMES as CSA_HULL_NAMES } from '../../systems/comeSailAway/comeSailAwayBoat.js';
import { CREW_SAY_RANGE, drawCrewLines, drawNavalHud } from '../../ui/naval/navalHud.js';
import { forgetSwornMember, revenantsWithYou, sendRevenantAway, swornFightStep, swornFightWon } from '../../systems/revenant/revenantCompanions.js';
import { COMPANION_SLOTS, companionsWithYou } from '../../systems/companionSlots.js';
import { PERSONALITIES } from '../../systems/revenant/revenantPersonality.js';
import { padFamily } from '../../ui/padGlyphs.js';
import { hdGlyphName } from '../../ui/padGlyphsHD.js';
import { navalRecordKey } from '../../systems/naval/navalWire.js';
import { birthHorses } from '../../systems/horse/horseCoats.js';
import { fetchBytes } from '../shared.js';
import { CAPSULE_HEIGHT } from '../../player/motor.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { orderRows } from '../../systems/naval/shipCrew.js';
import { enhancedHudBottom, enhancedHudQuick, enhancedHudScale } from '../../ui/enhanced/enhancedHud.js';
import { createPartyPanel } from '../../ui/partyPanel.js';
import { peerRayPick, pickPeerInFront, SOCIAL_REACH, openPeers } from '../../player/socialPick.js';
import { composePartyFx } from '../../net/partyBuffs.js';
import { messageBox } from '../../systems/notify.js';
import { controllerLook } from '../../player/lookFilter.js';
import { hudRenderEnabled } from '../../ui/hud/hudShortcuts.js';
import { isBoatEffectBundle } from '../../world/deepWater/deepWaterSwim.js';
import { csaCall } from './sailing.js';
import { csaKeyLabel, navalKeyName, navalPadCodes } from './sailingKeys.js';

export function makeSeaCrew(cx) {
  const { canvas, csaHelmHold, csaHelmPress, csaOn, csaOpenListPicker, hccActionPressed, hccOn, hccSettings, navalOn } = cx;

  /** LW2: WHAT THE STREET SAYS - each living town's lines this moment (a circle's
   *  talk, a word to the player; systems/livingWorld/livingTown.js speech) as points of the crew's own layer, by the
   *  same projection, range and sight; a resident the player has met speaks under their first name. */
  function livingLinePoints(points, w, h, rect, proj, view, eye) {
    for (const p of cx.built.values()) {
      const pop = p.population;
      if (typeof pop?.speech !== 'function' || !p.locOrigin) continue;
      const t = cx.state.pixelTranslation(p.px, p.py);
      const local = [eye[0] - t[0] - p.locOrigin[0], eye[1] - t[1], eye[2] - t[2] - p.locOrigin[2]];
      for (const l of pop.speech(local)) {
        const id = l.person.living?.id;
        if (!id) continue;
        const over = [l.person.pos[0] + p.locOrigin[0] + t[0], l.person.pos[1] + t[1] + LIVING_HEAD_M, l.person.pos[2] + p.locOrigin[2] + t[2]];   // the point over their head
        const d = Math.hypot(over[0] - eye[0], over[1] - eye[1], over[2] - eye[2]);
        if (d > CREW_SAY_RANGE) continue;
        const at = projectToScreen(over, w, h, proj, view, rect);
        if (!at.front || at.x < -80 || at.x > w + 80 || at.y < -40 || at.y > h + 40) continue;
        const key = `live:${id}`;
        if (cx.crewSight.blocked(cx.player.collider, eye, key, over)) continue;   // behind a wall, unheard
        points.push({ x: at.x, y: at.y, text: l.text, name: cx.livingRelations.known(id) ? firstNameOf(l.person.nameNPC) : null, who: key, kind: l.kind ?? 'talk', distance: d });   // LW-STIR: a shout, a song
      }
    }
    // the road's - a party's own talk, a traveller's word to the player (their bodies stand in the world's frame)
    if (!cx.livingRoads || !livingWorldOn()) return;
    for (const l of cx.livingRoads.speech(eye)) {
      const id = l.person.living?.id;
      if (!id || !l.person.pos) continue;
      const over = [l.person.pos[0], l.person.pos[1] + LIVING_HEAD_M, l.person.pos[2]];
      const d = Math.hypot(over[0] - eye[0], over[1] - eye[1], over[2] - eye[2]);
      if (d > CREW_SAY_RANGE) continue;
      const at = projectToScreen(over, w, h, proj, view, rect);
      if (!at.front || at.x < -80 || at.x > w + 80 || at.y < -40 || at.y > h + 40) continue;
      const key = `road:${id}`;
      if (cx.crewSight.blocked(cx.player.collider, eye, key, over)) continue;   // behind a hill, unheard
      points.push({ x: at.x, y: at.y, text: l.text, name: cx.livingRelations.known(id) ? firstNameOf(l.person.nameNPC) : null, who: key, kind: 'talk', distance: d });
    }
  }
  /** CARDS4b: the card table's regulars' lines (world/card/cardRegulars.js regularBark) as the crew layer's points - over each
   *  seated head, within the crew's range, in front of the eye. */
  function cardBarkPoints(proj, view, eye, w, h, rect) {
    const points = [];
    for (const b of cx._cardBarks) {
      const over = [b.feet[0], b.feet[1] + CARD_REGULAR_HEAD_M, b.feet[2]];
      const d = Math.hypot(over[0] - eye[0], over[1] - eye[1], over[2] - eye[2]);
      const at = projectToScreen(over, w, h, proj, view, rect);
      if (d > CREW_SAY_RANGE || !at.front) continue;
      points.push({ x: at.x, y: at.y, text: b.text, who: `card:${b.id}`, kind: 'talk', distance: d, name: firstNameOf(b.name) });
    }
    return points;
  }
  /**
   * The regulars' lines alone, the living world off (no room's talk shares the layer). The layer is told once more
   * when the last line ends: an early return kept "Ralf: I'll see that." on the screen for good, in every room after.
   */
  let _cardBarksShown = false;
  function cardBarkLines(proj, view, eye, dt) {
    if (!cx._cardBarks.length && !_cardBarksShown) return;
    _cardBarksShown = cx._cardBarks.length > 0;
    const covered = cx.townTalk.overlayActive || cx.gamePaused() || !!cx.townTalk.hudHidden || cx._mode() !== 'interior';
    const w = canvas.clientWidth, h = canvas.clientHeight;
    drawCrewLines(covered ? [] : cardBarkPoints(proj, view, eye, w, h, worldViewportRect(w, h)), { covered, dt: cx.gamePaused() ? 0 : dt, scale: enhancedHudScale() });
  }
  /**
   * The room's talk: the lines of the residents in the building the player is in (scenes/livingWorld/livingIndoors.js
   * speech: a table's circle's, a word to the player), through the interior's own matrices, on the crew's one layer
   * by its range, sight and names. The building mode's HUD pass calls it (`host.livingSpeech`); nothing before the
   * living world had stood a room.
   */
  function livingRoomLines(proj, view, eye, dt = 0) {
    if (!cx.livingIndoors && typeof document !== 'undefined') { cardBarkLines(proj, view, eye, dt); return; }   // CARDS4b: a card table's regulars talk with the living world off too
    if (!cx.livingIndoors || typeof document === 'undefined') return;
    const covered = cx.townTalk.overlayActive || cx.gamePaused() || !!cx.townTalk.hudHidden || cx._mode() !== 'interior';
    const points = [];
    if (!covered) {
      const w = canvas.clientWidth, h = canvas.clientHeight, rect = worldViewportRect(w, h);
      points.push(...cardBarkPoints(proj, view, eye, w, h, rect));   // CARDS4b: the regulars' play over their seated heads, with the room's talk
      for (const l of cx.livingIndoors.speech(eye)) {
        const id = l.person.living?.id;
        if (!id || !l.person.pos) continue;
        const over = [l.person.pos[0], l.person.pos[1] + LIVING_HEAD_M, l.person.pos[2]];
        const d = Math.hypot(over[0] - eye[0], over[1] - eye[1], over[2] - eye[2]);
        if (d > CREW_SAY_RANGE) continue;
        const at = projectToScreen(over, w, h, proj, view, rect);
        if (!at.front || at.x < -80 || at.x > w + 80 || at.y < -40 || at.y > h + 40) continue;
        const key = `in:${id}`;
        if (cx.crewSight.blocked(cx.player.collider, eye, key, over)) continue;   // behind a wall of the room, unheard
        points.push({ x: at.x, y: at.y, text: l.text, who: key, kind: 'talk', distance: d, name: cx.livingRelations.known(id) ? firstNameOf(l.person.nameNPC) : null });
      }
    }
    drawCrewLines(points, { covered, dt: cx.gamePaused() ? 0 : dt, scale: enhancedHudScale() });
  }
  /**
   * The "!" over each wilderness foe alerted to me (systems/encounters.js foeAlerted): it stands while a fast
   * traveller's clock is held for it, else WILD_MARK_S from the moment it noticed; never in a town (a town's foes
   * keep the town's law), under a window or under the Overworld (its marks carry their own "!"). Through the frame's
   * own matrices, as the crew's lines are.
   */
  const _wildMarkKeys = new WeakMap();
  const _wildMarkAt = new WeakMap();
  let _wildMarkKey = 0;
  function wildMarksFrame(proj, view, eye) {
    if (typeof document === 'undefined') return;
    const covered = cx.townTalk.overlayActive || cx.gamePaused() || !!cx.townTalk.hudHidden || cx._mode() !== 'exterior' || !!cx.travelView?.active;
    const points = [];
    if (!covered) {
      const w = canvas.clientWidth, h = canvas.clientHeight, rect = worldViewportRect(w, h), t = performance.now() / 1000;
      for (const f of cx.exteriorFoes.foes) {
        if (f.dead || !f.ai?.feet || !foeAlerted(f)) { _wildMarkAt.delete(f); continue; }
        if (!_wildMarkAt.has(f)) _wildMarkAt.set(f, t);
        if (!cx._wildGate && t - _wildMarkAt.get(f) > WILD_MARK_S) continue;
        if (cx._inAnyLocationRect(f.ai.feet)) continue;
        const head = [f.ai.feet[0], f.ai.feet[1] + (f.ai.height ?? CAPSULE_HEIGHT) + 0.35, f.ai.feet[2]];
        const d = Math.hypot(head[0] - eye[0], head[1] - eye[1], head[2] - eye[2]);
        if (d > WILD_MARK_RANGE) continue;
        const at = projectToScreen(head, w, h, proj, view, rect);
        if (!at.front || at.x < -60 || at.x > w + 60 || at.y < -60 || at.y > h + 60) continue;
        let key = _wildMarkKeys.get(f);
        if (key == null) { key = `wild:${++_wildMarkKey}`; _wildMarkKeys.set(f, key); }
        points.push({ key, x: at.x, y: at.y, distance: d });
      }
    }
    drawWildMarks(points, { covered, scale: enhancedHudScale() });
  }
  /** The helm's readout, under every window and with the HUD - `dt` the frame's (the card's hull bar's loss readout). */
  function navalHud(dt = 0) {
    if (!navalOn()) return;
    const model = cx._mode() === 'exterior' ? cx.naval.hudModel() : null;
    const covered = cx.townTalk.overlayActive || cx.gamePaused() || !!cx.townTalk.hudHidden;
    // (FIELD BUGS): nothing to show (no ship near, the HUD covered) reads its clock and takes the
    // plate down (ui/naval/navalHud.js drawNavalHud returns there) - the keys' names, the HUD's rects and the compass box
    // were made for it every frame ashore, three walks of the bindings among them
    if (!model || covered) { drawNavalHud(model, { dt: cx.gamePaused() ? 0 : dt, covered }); return; }
    const family = controllerLook() ? padFamily() : null;   // AUDIT NAV1: the pad in hand - its buttons named, not the keys
    const pad = family ? navalPadCodes() : null;
    drawNavalHud(model, {
      dt: cx.gamePaused() ? 0 : dt,
      covered,
      keys: pad ? { aim: pad.aim ? hdGlyphName(family, pad.aim) : null, board: pad.board ? hdGlyphName(family, pad.board) : null, brace: pad.brace ? hdGlyphName(family, pad.brace) : null }
        : { aim: navalKeyName('SwingWeapon'), board: navalKeyName('Interact'), brace: navalKeyName('Crouch') },
      scale: enhancedHudScale(),
      under: enhancedHelmBar(),   // THE MERGE with CSA-L: the helm panel stands under the compass too - the card under its foot (drawn earlier this frame)
      vitals: enhancedHudBottom(), quick: enhancedHudQuick(),   // AUDIT NAV1: the vitals' column the plate keeps clear of, the quick block the card aside does
      compass: null,   // AUDIT NAV1: the classic compass the plate stands over
      touch: !!cx.touch,   // a finger's screen: the plate over the touch corner's presses, the hints a finger's
      glassUp: cx.spyglass.up,   // SPYGLASS: the plate's Glass brass while the glass is up
    });
  }
  let _navalWordKey = null;   // the word my last foes frame carried ('' none stood; null: none said yet)
  let _navalWordMade = null;   // AUDIT NAV1 (#14): this tick's word and its key, { at: the tick's send time, rec, key }
  /**
   * My sea for the others (systems/naval/navalWire.js): the ships I stand, my volleys and barrels, on every full foes
   * frame and on a changed word between them (a volley is news at once); the arc off, one null. Made once a tick: the
   * moved test and the frame it rides ask the same word, which was built and keyed twice a tick (the foes tick's own
   * send time tells the one tick from the next).
   */
  function navalWord(frame, full) {
    if (!navalOn()) { if (!_navalWordKey) return false; if (frame) { frame.nv = null; _navalWordKey = ''; } return true; }
    if (_navalWordMade?.at !== cx._foesSentAt) { const made = cx.naval.word(cx.campToWire); _navalWordMade = { at: cx._foesSentAt, rec: made, key: navalRecordKey(made) }; }
    const { rec, key } = _navalWordMade;
    if (!full && key === _navalWordKey) return false;
    if (frame) { frame.nv = rec; _navalWordKey = key; }
    return true;
  }
  /** STEED-UI: THE SADDLE PANEL (ui/enhanced/enhancedSaddle.js, scenes/saddleHost.js) - Enhanced Plus, outdoors, astride a horse
   *  or on a wagon's bench. Once a frame from the frame's own top, as the helm is (a door, a death, the skin turned take
   *  it down); hidden under the helm's own covers - a window over the HUD, the HUD toggled off, a pause, a journey. */
  function saddleDrawPanel() {
    const show = typeof document !== 'undefined' && cx.walkMode && cx.playerSpawned && cx._mode() === 'exterior' && !(cx.townTalk.overlay instanceof DeathScreen);
    cx.saddleHost.frame({
      show, mode: cx.player.transportMode,
      covered: cx.townTalk.hudCovered || (cx.modes?.hudCovered ?? false) || cx.gamePaused() || !hudRenderEnabled() || !!cx.travelView?.active || !!cx._travelUIHolder.ui?.isShowing,
      touch: !!cx.touch, mouseFree: show && (cursorActive() || cx.pointerSurfaces.size > 0 || !document.pointerLockElement),
      freeKey: csaKeyLabel('FreeMouse'), keyOf: csaKeyLabel,
      toggle: show && hccActionPressed('SaddlePanel'),   // UI-CALM: the panel's key (F2) - up and away
    });
  }
  /** CSA-L: THE HELM PANEL (ui/enhanced/enhancedHelm.js) - Enhanced Plus, at the helm, or aboard another's boat (whose). Once a
   *  frame from the frame's own top (every mode: a dungeon's water is sailed too), hidden under a window over the HUD,
   *  the HUD toggled off, or a pause; taken down with the skin, the mod or the helm. */
  const csaHelmHooks = {
    press: (action, withHeld) => csaHelmPress(action, withHeld),
    hold: (action, on) => csaHelmHold(action, on),
    position: () => csaCall(() => { const b = cx.csaRuntime?.state?.CurrentBoat; if (b) cx.csaRuntime.StartShowBoatPosition(b); }),   // the position box's reading, from the wheel (DECLARED: the box itself is out of reach there)
    orders: () => { const b = cx.csaRuntime?.state?.CurrentBoat; if (b) navalOrders(b); },   // her captain's orders, from the wheel
  };
  /** a boat of mine's orders as a list (shipCrew.js orderRows) - the one picked given (navalHost giveOrder). */
  function navalOrders(boat) {
    if (!navalOn() || !cx.naval || !boat) return false;
    const c = cx.naval.crewOf?.(boat);
    if (!c) return false;
    const rows = orderRows({ crewed: c.crewed, order: c.order });
    csaOpenListPicker(rows.map((r) => r.label), (i) => {
      if (cx._csaPicker) { cx.modes?.closeWindow?.(cx._csaPicker); cx._csaPicker = null; }
      if (rows[i]) cx.naval.giveOrder?.(boat, rows[i].id);
    });
    return true;
  }
  /** CREW-COMPANIONS: the place the player stands in, as the companion layer (crewAshore.js) asks it - its key (the
   *  pool itself: the street's, a building's, a dungeon's), how a companion stands there (the player's ally, loose of
   *  every cap, out of the place's own save - the layer's catch-up comes long before the street's cull) and goes, and where behind the player a
   *  body may stand (the place's collider swept from the player's feet). None while the player is not afoot in it: a
   *  door or a load in flight, at a helm, in the travel view, or the naval arc off. GATE-ALONE (Nerd-Garden-Co: "We need
   *  to not allow followers inside the oblivion gates"): and none in an Oblivion Gate's court - the layer lifts every
   *  companion as the player steps in (health and spells carried) and stands them behind the player again out of it.
   *  SD-ALONE (Nerd-Garden-Co: "We need to make sure companions dont enter the rift"): nor in the Shattered Hour, the
   *  same way - lifted as the player steps through the Rift, stood behind them again out of the Hour. */
  function companionPlace({ crew = true } = {}) {   // the sworn's layer asks it without the naval arc's gate
    if ((crew && !navalOn()) || !cx.walkMode || !cx.playerSpawned || cx._loading || cx.modes?.transitioning || cx.travelView?.active || cx.csaRuntime?.isSailing?.()) return null;
    if (cx.modes?.gateArenaDay?.() != null) return null;   // GATE-ALONE: they wait outside the gate
    if (cx.modes?.sdRealmSlot?.() != null) return null;   // SD-ALONE: nor through the Rift - they wait outside the Hour
    const spotOf = (col) => (from, dx, dz) => { const p = [from[0], from[1], from[2]]; try { col?.move(p, dx, 0, dz, 1.8); } catch { /* the leader's own spot */ } return [p[0], p[1], p[2]]; };   // the swept spot's own height (a slope's, a stair's)
    const mode = cx._mode();
    const standIn = (pool) => (mobile, feet, o) => pool.spawnFoe(mobile, feet, { yaw: o.yaw, gender: o.gender, allied: true, loose: true, transient: true });
    // `has`: a place's clear empties its list and marks nobody (the street's clearLive), so the layer asks the list
    // itself whether a body still stands there. Each place's portals (`fx`) are drawn by the pool with its foes.
    // `turn`: a betrayer stood hostile where its body stood (its record's
    // stand at its feet: no band, no return counted).
    const turnIn = (pool) => (r, feet, yaw) => pool.spawnFoe(r.mobileType, feet, { yaw, feetGiven: true, loose: true, band: false, turned: true, ...revenantSpawnOptions(r, effectiveLevel(playerEntity)) });   // `loose`: no encounter's slot - it stands whatever the pool holds
    if (mode === 'exterior') return { key: cx.exteriorFoes, spawn: standIn(cx.exteriorFoes), remove: (f) => cx.exteriorFoes.removeFoe(f), has: (f) => cx.exteriorFoes.foes.includes(f), spot: spotOf(cx.collider), fx: cx.exteriorFoes.companionFx, turn: turnIn(cx.exteriorFoes) };
    if (mode === 'interior') {
      const pool = cx.modes?.interiorPool?.();
      return pool ? { key: pool, spawn: standIn(pool), remove: (f) => pool.removeFoe(f), has: (f) => pool.foes.includes(f), spot: spotOf(cx.modes?.interiorCollider), fx: pool.companionFx, turn: turnIn(pool) } : null;
    }
    const d = cx._dungeonPool();
    if (!d?.spawnLooseFoe || !d.removeLooseFoe) return null;
    return {
      key: d,
      // a companion rides the room's own lane as a loose stand - the frame's `cp` names him, and everyone in
      // the room stands him as my ally (dungeonContext.js companionPuppet); off the lane he was nobody's to see
      spawn: (mobile, feet, o) => d.spawnLooseFoe(mobile, feet, { yawRad: o.yaw, allied: true, gender: o.gender }),
      remove: (f) => d.removeLooseFoe(f), has: (f) => d.foes.includes(f), spot: spotOf(d.collider), fx: d.companionFx ?? null,
      turn: (r, feet, yaw) => { const so = revenantSpawnOptions(r, effectiveLevel(playerEntity)); return d.spawnLooseFoe(r.mobileType, feet, { yawRad: yaw, revenant: r, turned: true, gender: so.gender, level: so.level }); },   // RVN11c
    };
  }
  /** RVN10: FELLED - my companion knocked out by `by`'s blow (the pool's record the
   *  knock-out arm noted; none for a spell's, or a foe on another's machine): the deed `felled` on it, the companion's
   *  name on it, and its card. */
  const felledBy = (by, ally) => {
    const r = by ? revenantFelled(playerEntity, by, ally) : null;
    if (r) revenantSay(revenantFelledEvent(r, ally, { archive: by.archive ?? by.mobileArchive ?? null }), (l) => cx.townTalk.say(l));
  };
  /** WAGONS1: whether my wagon goes with me now - trailing my cart, or my team following me: my companions ride in its
   *  back (systems/wagon/wagonSeats.js companionSeats); parked, they get down and walk at heel. */
  const wagonCarriesCompanions = () => { const k = cx.hcc.shown()?.wagon?.kind; return k === HCC_WIRE_KIND.Trailing || k === HCC_WIRE_KIND.Following; };
  const crewCount = () => (navalOn() ? cx.naval?.companions?.party?.length ?? 0 : 0);

  const revenantCompanionSay = (kind, id, body = null) => {
    const r = revenantRecord(playerEntity, id);
    if (r) revenantSay(revenantMomentEvent(kind, r, playerEntity?.name, body ? { body } : {}), (l) => cx.townTalk.say(l));
  };

  /** a sworn one called to the player's side - it says so as it steps through. */
  const noteRevenantArrival = (id) => cx._revenantArrivals.add(id);

  /** AUDIT : the sworn's layer lifted for a load - its bodies, the words still to say, and every member (so
   *  no spell the last game's body wore stands with the loaded one). */
  const clearSworn = () => { cx.revenantAshore.clear(); cx._revenantArrivals.clear(); cx._revenantDepartures.length = 0; cx._revenantBetrayals.length = 0; forgetSwornMember(); };   // AUDIT FEUD: and a turning queued under a window - the loaded game's is its own

  const _barkAt = new Map();
  let _barkLast = 0;
  function revenantCompanionBarks() {
    const now = Date.now();
    for (const rec of cx.revenantAshore.bodies()) {
      const id = rec.revenantCompanion;
      if (!id || rec.dead || !rec.ai) continue;
      const tgt = rec.ai.target && rec.ai.target.entity ? rec.ai.target : null;
      const was = rec._barkTgt ?? null;
      rec._barkTgt = tgt;
      let kind = null;
      if (was && was !== tgt && (was.dead || !(was.entity?.health > 0))) kind = Math.random() < cx.BARK.kill ? 'kill' : null;
      else if (tgt && !was) kind = Math.random() < cx.BARK.battle ? 'battle' : null;
      if (!kind || now - _barkLast < cx.BARK.party || now - (_barkAt.get(id) ?? -Infinity) < cx.BARK.each) continue;
      _barkLast = now; _barkAt.set(id, now);
      revenantCompanionSay(kind, id);
    }
  }
  let _companionPruneN = 0;
  /** CREW-COMPANIONS: the companion layer's frame, in every mode (the street's frame and the modal one) - and the party
   *  kept to the living hands once a second. */
  /** COMPANION-KIT (Nerd-Garden-Co: "an integration into the party UI"): my companions as the party panel's cards - each his
   *  name, role and effects, his health off his body where one stands here (else as the party carries it, a share of
   *  his whole); none with the arc off. */
  function partyCompanions() {
    if (cx.modes?.gateArenaDay?.() != null) return [];   // GATE-ALONE: none in a gate's court - they wait outside it
    if (cx.modes?.sdRealmSlot?.() != null) return [];   // SD-ALONE: and none in the Shattered Hour
    // none while I sail - the party is lifted aboard (it stood its cards over the ship's plate on a phone)
    const party = navalOn() && !cx.csaRuntime?.isSailing?.() ? cx.naval?.companions?.party ?? [] : [];
    const sworn = swornCards?.() ?? [];   // the sworn's cards after the crew's
    if (!party.length) return sworn;
    const bodies = new Map(cx.crewAshore.bodies().map((r) => [r.companion, r]));
    return [...party.map((c) => {
      const key = `${c.boat}:${c.name}`, rec = bodies.get(key);
      const e = rec && !rec.dead ? rec.entity : null;
      const hm = e?.maxHealth ?? c.maxHealth ?? 100, h = e ? e.health : c.health ?? hm;
      return { key, name: c.name, role: c.role, h, hm, fx: e ? composePartyFx(e) : [] };
    }), ...sworn];
  }
  /** the sworn walking with me, as the party panel's cards - its name, "Sworn" and who it is, its
   *  health off its body where one stands, else as its record carries it; none while I sail. */
  function swornCards() {
    if (cx.csaRuntime?.isSailing?.()) return [];
    const bodies = new Map(cx.revenantAshore.bodies().map((r) => [r.companion, r]));
    return revenantsWithYou().map((r) => {
      const key = `rv:${r.id}`, rec = bodies.get(key);
      const body = rec && !rec.dead ? rec.entity : null;
      const hm = body?.maxHealth ?? r.companion?.maxHealth ?? 100, h = body ? body.health : r.companion?.health ?? hm;
      return { key, name: r.name, role: `Sworn · ${PERSONALITIES[r.personality]?.label ?? 'Revenant'}`, h, hm, fx: body ? composePartyFx(body) : [] };
    });
  }
  /** COMPANION-KIT: offline (no chat links, which draw the panel online) the party panel stands for my companions alone -
   *  made the first time one is ashore, drawn under the HUD's own covering word. */
  /** SOC4: THE party HUD, made in this one place - over `social` in socialStart, or (COMPANION-KIT) over none for my
   *  companions alone offline - with my companions under its seats either way. */
  function makePartyPanel(social) {
    cx.partyPanel = createPartyPanel({ social, art: { fetchBytes, palette: cx.palette }, here: () => cx._partyPose, rowVitals: (m) => cx.online?.rowVitals?.(m.acct) ?? null });   // on the Go lane a member's health and magicka are their server row's
    cx.partyPanel.setCompanions(partyCompanions);   // COMPANION-KIT
    return cx.partyPanel;
  }
  function companionPanelFrame() {
    if (cx.chatLinks && cx.social) return;   // the social picture's panel draws them - online with no account there is none
    if (!cx.partyPanel) {
      if (!partyCompanions().length) return;
      makePartyPanel(null);
    }
    cx.partyPanel.render({ covered: cx.townTalk.hudCovered || (cx.modes?.hudCovered ?? false) || cx.gamePaused() });
  }
  function crewAshoreTick() {
    try { companionPanelFrame(); } catch (e) { console.warn('[companions] panel', e?.message ?? e); }   // COMPANION-KIT
    if (!navalOn()) { cx.crewAshore.clear(); return; }
    if (cx.gamePaused()) return;   // AUDIT CC-A10: no knock, no stand, no catch-up under a window
    if (++_companionPruneN >= 60) { _companionPruneN = 0; cx.naval?.pruneCompanions?.(); }
    try { cx.crewAshore.frame(); } catch (e) { console.warn('[companions]', e?.message ?? e); }
  }
  /** BETRAYED - its card; its body lifted at once (no portal: it turns where
   *  it stood - the layer then finds it swept, never carried off), and the hostile revenant its record now is stood there,
   *  set on me. No body here (another place, or none stood): it comes later, as any living revenant. */
  function turnSworn(r) {
    revenantSay(revenantBetrayEvent(r, { playerName: playerEntity?.name }), (l) => cx.townTalk.say(l));   // RVN12a: its words, my name in them
    const rec = cx.revenantAshore.bodies().find((b) => b.revenantCompanion === r.id && !b.dead && !b._knockedOut && b.ai?.feet);
    const place = rec ? companionPlace({ crew: false }) : null;
    if (!rec || !place?.turn || place.has?.(rec) === false) return;   // AUDIT FEUD: a body a respawn's sweep took is no place to stand it (AUDIT CC-A1's `has`)
    const feet = [rec.ai.feet[0], rec.ai.feet[1], rec.ai.feet[2]], yaw = rec.ai.yaw ?? 0;
    try { place.remove(rec); } catch (e) { console.warn('[companions] a betrayer would not lift', e?.message ?? e); }
    Promise.resolve(place.turn(r, feet, yaw)).then((f) => {
      if (f?.ai && !f.dead) f.ai.makeHostileToPlayer?.(undefined, [cx.player.pos[0], cx.player.pos[1], cx.player.pos[2]]);
    }, (e) => console.warn('[companions] a betrayer would not stand', e?.message ?? e));
  }
  /** the sworn's layer's frame, in every mode beside the crew's - never the naval arc's to stop. */
  function revenantAshoreTick() {
    if (cx.gamePaused()) return;   // the sworn wait out a window too (AUDIT CC-A10's law: no knock, no stand, no catch-up under one)
    while (cx._revenantBetrayals.length) turnSworn(cx._revenantBetrayals.shift());   // RVN11c: before the layer's frame - its body lifted, no portal
    try { cx.revenantAshore.frame(); } catch (e) { console.warn('[companions] the sworn', e?.message ?? e); }
    while (cx._revenantDepartures.length) {   // COMPANION-ROSTER: its parting words, as it goes
      const d = cx._revenantDepartures.shift();
      const body = d.items ? `It hands you back its pack (${d.items === 1 ? 'one item' : `${d.items} items`}).` : null;
      revenantSay(revenantMomentEvent(d.kind, d.r, playerEntity?.name, body ? { body } : {}), (l) => cx.townTalk.say(l));
    }
    // AUDIT : THE SLOTS HOLD. Every way in checks them, but a load stands the crew the save had ashore beside
    // the sworn the mirror has with the player (and the naval arc switched back on counts its hands again): past the
    // slots, the one most lately sworn steps away to wait
    if (companionsWithYou() > COMPANION_SLOTS) {
      const last = revenantsWithYou().sort((a, b) => (b.swornAt ?? 0) - (a.swornAt ?? 0))[0];
      if (last && sendRevenantAway(last.id, { byYou: false })) cx.townTalk.say(`Your companions are full - ${last.name} steps away to wait.`);   // the slots' hold, never the player's sending (no loyalty lost)
    }
    try { revenantCompanionBarks(); } catch { /* a bark is no frame's business */ }
    // a fight won at my side, +3 loyalty
    for (const rec of cx.revenantAshore.bodies()) if (rec.revenantCompanion && !rec.dead && swornFightStep(rec)) swornFightWon(rec.revenantCompanion);
  }

  /** CREW-COMPANIONS: a boat of mine's hands to take ashore (two at most) or send back aboard - a picker of her roster,
   *  a refused row with its reason (crewCompanions.js companionRows), the press the host's (navalHost companionPress). */
  function navalCompanions(boat) {
    if (!navalOn() || !cx.naval || !boat) return false;
    const rows = cx.naval.companionRows?.(boat, Math.floor(cx.playerTicker.ownMinutes));
    if (!rows) return false;
    if (!rows.length) { messageBox([`The ${CSA_HULL_NAMES[boat.hull] ?? 'boat'} has no hands to spare.`]); return true; }
    csaOpenListPicker(rows.map((r) => (r.disabled ? `${r.label} (${r.why})` : r.label)), (i) => {
      if (cx._csaPicker) { cx.modes?.closeWindow?.(cx._csaPicker); cx._csaPicker = null; }
      if (rows[i]) cx.naval.companionPress?.(boat, rows[i].id, Math.floor(cx.playerTicker.ownMinutes));
    });
    return true;
  }
  /** a boat of mine's crew card - her spirits, her order and each hand by name (shipCrew.js crewCard). */
  function navalCrewCard(boat) {
    const c = cx.naval?.crewOf?.(boat);
    if (!c) return false;
    messageBox(c.crewed ? c.card : [`The ${CSA_HULL_NAMES[boat.hull] ?? 'boat'} carries no crew.`]);
    return true;
  }
  function csaDrawHelmPanel() {
    if (!cx.csaRuntime || !csaOn() || typeof document === 'undefined' || !cx.walkMode) { if (enhancedHelmMounted()) hideEnhancedHelm(); cx.csaHelmInput.held.clear(); return; }
    let helm = null;
    csaCall(() => { helm = cx.csaRuntime.helmPanelState(); });
    if (helm) helm = { ...helm, orders: navalOn() };   // the Orders button while the naval arc is on
    if (!helm) cx.csaHelmInput.held.clear();
    const ab = helm ? null : cx.csaAboard.aboard;
    if (!helm && !ab) { drawEnhancedHelm({ helm: null, aboard: null }, csaHelmHooks); return; }   // (FIELD BUGS): no helm, aboard nothing - the panel goes (ui/enhanced/enhancedHelm.js), and the key's name and the cover's reads it never shows are not made every frame ashore
    drawEnhancedHelm({
      helm, aboard: ab ? { hull: ab.boat.hull, owner: cx.peerName(ab.owner) } : null,
      covered: cx.townTalk.hudCovered || (cx.modes?.hudCovered ?? false) || cx.gamePaused() || !hudRenderEnabled() || !!cx.travelView?.active || !!cx._travelUIHolder.ui?.isShowing,   // A first-person journey also owns the helm. AUDIT NAV2 F17: under the travel view a journey holds the helm - its hand sets her sails, the arrows turn the view
      touch: !!cx.touch, mouseFree: cursorActive() || cx.pointerSurfaces.size > 0 || !document.pointerLockElement,
      freeKey: csaKeyLabel('FreeMouse'), keyOf: csaKeyLabel,
    }, csaHelmHooks);
  }
  /**
   * TrailingWagonRuntime.LateUpdate, once a frame and in every mode (the machine gates its own presentation on
   * PlayerEnterExit.IsPlayerInside, and its hotkeys answer indoors with the mod's "outdoors only"). Called from the
   * modal branch (a building, a dungeon) and from the exterior frame after the motor and the recentre and before the
   * world pass draws the wagon, so the mesh and the horse billboard show the same frame.
   */
  const hccTick = (dt, nowMs) => {
    birthHorses(playerEntity.items);   // a horse bought, found or carried in from an older save is born its own look, before anything draws it
    cx.hcc.setEnabled(hccOn()); if (cx.hcc.enabled) hccPollSettings(nowMs); cx.hcc.frame(dt, cx.cam.pos, cx.gamePaused() ? 0 : dt * worldTimeScale());   // AUDIT HCC (branch audit): the runtime's Time.deltaTime - held by the pause, scaled with the world
    // AUDIT HCC U6: HorseNameTooltipController, set right after the LateUpdate that stood the horse - outdoors, walking,
    // IsPlayingGame (no window, no surface holding the mouse), and only where the enhanced plaque is not already naming it
    const tipOn = cx.hcc.enabled && cx.walkMode && cx._mode() === 'exterior' && !worldPlaqueOn() && !cx.gamePaused() && !cx.pointerSurfaces.size;
    horseNameTooltip.set(tipOn ? cx.hcc.tooltipText(cx.cam.pos, [Math.sin(cx.cam.yaw) * Math.cos(cx.cam.pitch), Math.sin(cx.cam.pitch), Math.cos(cx.cam.yaw) * Math.cos(cx.cam.pitch)], cx.collider) : '');
    if (cx._mode() === 'exterior') cx.wagonRiders?.frame();   // WAGONS1: my riders kept to my seats, and me to my seat in another's wagon, as the pool just stood them
    if (cx._mode() !== 'exterior' || !(playerEntity.health > 0)) cx.wagonRiders?.leave();   // WAGONS2 (AUDIT): a door, a death - out of the ride where I stand (the outdoors again would pin me back on the seat)
    if (cx._mode() !== 'exterior') { cx._driverSeat = null; cx._driverBodySeat = null; }   // WAGONS3: a door - off my bench (the exterior frame stands me back on it)
  };
  /** The mod's ModSettingsChanged: the shelf has no event, so the eight keys are re-read once a second. */
  const hccPollSettings = (nowMs) => {
    if (nowMs - cx._hccSettingsAt < 1000) return;
    cx._hccSettingsAt = nowMs;
    const k = JSON.stringify(hccSettings());
    if (k === cx._hccSettingsKey) return;
    if (cx._hccSettingsKey !== null) cx.hccRuntime.handleSettingsChanged();
    cx._hccSettingsKey = k;
  };
  /** the player afloat - at a helm (Come Sail Away sailing), on a boat's deck (its "I'm On A Boat"), aboard
   *  another player's boat, on a sea ship's deck (the naval host's aboard), or swimming. The land's own business - a
   *  bounty's trail, a wilderness band's chase - is none of theirs there. */
  const playerAfloat = () => !!cx.csaRuntime?.isSailing?.() || (playerEntity.activeEffects ?? []).some((e) => isBoatEffectBundle(e?.bundleName))
    || !!cx.csaAboard.aboard?.boat || !!cx.naval?.aboard?.() || (cx.walkMode && cx.playerSpawned && !!cx.player.isPlayerSwimming);

  /** WORLD-HOVER H2: the nearest townsperson as a RAY PICK - the
   *  press's own scan (townTalk's `nearestPerson`, which `tryActivate`
   *  takes too), dressed in the shape the race reads. The RAY's
   *  distance with the MOD's 6.4 beside it, because the band is a gate
   *  inside the handler and not a shorter ray (AUDIT 65 MC-2). */
  const _hoverPersonPick = (eye, dir) => {
    const n = nearestPerson(eye, dir, cx._talkPersons());   // the road's people beside the town's
    return n && Number.isFinite(n.distance)
      ? { key: `mobileNpc:${n.index}`, distance: n.distance, reach: MOBILE_NPC_ACTIVATION_DISTANCE }
      : null;
  };
  /** PEER-PLAQUE1 (Nerd-Garden-Co: "Using the world tooltip implementation for other players and interaction
   *  prompt"): ANOTHER PLAYER AS A RAY PICK - the SAME pick the interact key makes (player/socialPick.js
   *  pickPeerInFront over peersNear(), SOCIAL_REACH, townTalk's rayPersonDistance: SOC5's one law), dressed in the
   *  shape the race reads (peerRayPick), so the plaque can never name a player the key would not reach. `eye` and
   *  `dir` are the HOST's - the street's camera here; the mode's own view indoors and underground, which
   *  worldModes and dungeonContext hand in through `peerHoverPick`. */
  const _hoverPeerPick = (eye, dir) => peerRayPick(peerInSight(eye, dir), SOCIAL_REACH);
  /** AUDIT DISC7 A6: SOC5's pick, and a WALL in front of the player it found blocks it - the live mode's collider
   *  (`player.collider`: the street's, the building's, the dungeon's), the same rule the plaque's other racers keep
   *  (pickActivatableHit's wall test). A player behind a wall is not named, lit or pressed. */
  const peerInSight = (eye, dir) => {
    const hit = pickPeerInFront(eye, dir, openPeers(cx.peersNear(), cx.isPartyMate).filter(cx.crowdDrawnHere), SOCIAL_REACH, rayPersonDistance);   // a player concealed is not there to press - unless they are in my party; nor one a gate's crowd leaves undrawn
    if (!hit) return null;
    const col = cx.player?.collider ?? cx.collider;
    const wall = col?.raycast ? col.raycast(eye, dir, hit.distance) : Infinity;
    return wall < hit.distance - 0.05 ? null : hit;
  };

  return { livingLinePoints, livingRoomLines, wildMarksFrame, navalHud, navalWord, saddleDrawPanel, navalOrders, companionPlace, felledBy, wagonCarriesCompanions, crewCount, revenantCompanionSay, noteRevenantArrival, clearSworn, makePartyPanel, crewAshoreTick, revenantAshoreTick, navalCompanions, navalCrewCard, csaDrawHelmPanel, hccTick, playerAfloat, _hoverPersonPick, _hoverPeerPick, peerInSight };
}
