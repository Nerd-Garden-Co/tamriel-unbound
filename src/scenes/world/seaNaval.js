// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the crossing of the Veil, the naval frame, the spyglass, the crew's bars, frame and lines (the world.js split, WORLD-SPLIT section 3).
// makeSeaNaval(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { GLASS_PAD_ZOOM } from '../../ui/gamepadInput.js';
import { sharedClockOn, skyMinutes, worldMinutes } from '../../systems/worldTick.js';
import { setSyntheticTimeIncrease } from '../../systems/effectBroker.js';
import { hudFade } from '../../ui/fadeLayer.js';
import { timeScale as worldTimeScale } from '../../systems/timeScale.js';
import { CROSS_LAND_PX, CROSS_X, inEther, veilhaven } from '../../world/ethericSea.js';
import { mwViewHoldFirst } from '../../player/mwView.js';
import { setMidScreenText } from '../../ui/midScreenText.js';
import { DeathScreen } from '../../ui/deathScreen.js';
import { hudScale } from '../../ui/hud/hud.js';
import { largeHudWorldAspect, worldViewportRect } from '../../ui/hud/hudLarge.js';
import { projectToScreen, worldRectPx } from '../../player/tapRay.js';
import { cargoModWords } from '../../systems/comeSailAway/comeSailAway.js';
import { NAVAL_TAG_RANGE } from '../naval/navalHost.js';
import { CROSS_CHECK_S, CROSS_DAYS, CROSS_FAILED, CROSS_REFUSED, CROSS_STALE, crossingRows, crossingTarget, crossingWayAt, crossingWords } from '../../systems/naval/etherCrossing.js';
import { drawSpyglass, easeLens, GLASS_FIELD, GLASS_NEAR_MIN, glassClearDepth, glassEyeOverSea, glassFov, glassNear, nextGlassZoom, spyglassTaps } from '../../ui/spyglassView.js';
import { GLASS_ZOOM_MAX, GLASS_ZOOM_MIN } from '../../systems/naval/shipKnowledge.js';
import { CREW_BAR_RANGE, CREW_SAY_RANGE, crewBarPoint, drawCrewBars, drawCrewLines, drawNavalHud, drawNavalTags, navalTouchBrace, navalTouchGlass } from '../../ui/naval/navalHud.js';
import { CREW_KEEP, CREW_RANGE } from '../naval/navalCrew.js';
import { asleepHour } from '../../systems/naval/shipWatch.js';
import { crewRoster } from '../../systems/naval/crewLife.js';
import { hullBuild } from '../../systems/naval/navalShips.js';
import { isShipmate } from '../../combat/friendlyFire.js';
import { padFamily } from '../../ui/padGlyphs.js';
import { hdGlyphName } from '../../ui/padGlyphsHD.js';
import { glassPadWords } from '../glassPad.js';
import { closeNavalPlunder, closeNavalYard } from '../../ui/naval/navalPlunderDoor.js';
import { installNavalSounds } from '../../systems/naval/navalSounds.js';
import { intoDeck } from '../../systems/naval/navalDeck.js';
import { NATIVE_PIXEL as RAID_NATIVE_PIXEL } from '../../systems/seaRaiders.js';
import { hourOf } from '../../world/worldClock.js';
import { audio } from '../../systems/audio.js';
import { CAPSULE_HEIGHT } from '../../player/motor.js';
import { enhancedHudScale } from '../../ui/enhanced/enhancedHud.js';
import { YesNoBoxWindow } from '../../ui/yesNoBox.js';
import { composePartyFx } from '../../net/partyBuffs.js';
import { controllerLook } from '../../player/lookFilter.js';
import { fieldOfView } from '../../ui/viewSettings.js';
import { held } from '../../ui/input.js';
import { minuteNow } from './time.js';
import { _crewOwner, _crewSeed, csaCall } from './sailing.js';
import { clearTravelHint, hintTravel } from '../../net/travelHint.js';
import { navalKeyName } from './sailingKeys.js';

export function makeSeaNaval(cx) {
  const { canvas, captainSay, captainSayFlush, csaPassengersOn, csaPixelAt, csaSyncColliders, csaTerrainOf, hccActionPressed, navalHostileNear, navalOn } = cx;

  let _crossCheckT = 0;
  /** A map pixel's distance to the nearest land (Chebyshev, map pixels), out to CROSS_LAND_PX (Infinity past it) - the
   *  map's one water law (seaPixel), asked once a pixel. */
  let _crossLandAt = null;
  const crossLandPx = (px, py) => {
    const key = `${px},${py}`;
    if (_crossLandAt?.key === key) return _crossLandAt.d;
    let d = Infinity;
    ring: for (let r = 0; r <= CROSS_LAND_PX; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) === r && !cx.seaPixel(px + dx, py + dy)) { d = r; break ring; }
      }
    }
    _crossLandAt = { key, d };
    return d;
  };
  /** The way the helm's waters offer now: 'out' only where the crossing out is this game's (AUDIT CAPTAIN'S SEA G2), 'home'
   *  in the Veil under any skin. */
  const crossWayHere = () => {
    const p = cx.playerTravelPixel();
    return crossingWayAt(p.x, p.y, cx.etherOut && p.x < CROSS_X && !inEther(p.x, p.y) ? crossLandPx(p.x, p.y) : 0);
  };
  /** Why the crossing may not be sailed now - CROSS_REFUSED's key (an enemy near, another player aboard) - or null. */
  const crossRefusal = () => (navalHostileNear() ? 'hostile' : csaPassengersOn(cx.csaRuntime?.state?.CurrentBoat) > 0 ? 'passengers' : null);
  let _crossBox = null, _crossSaid = null;   // the question up; the waters a refusal was said in
  /** AUDIT CAPTAIN'S SEA X2: the question taken back unanswered - a load, a jump, a door (navalTransition). */
  function withdrawCrossing() {
    if (_crossBox && !_crossBox.done) _crossBox.withdraw();
    _crossBox = null;
  }
  /**
   * The helm's waters asked every CROSS_CHECK_S: a way they offer, not asked since the ship came into them, asked, or
   * said refused once in those waters (an enemy near, another player aboard) and asked as soon as the deck is clear.
   * A refusal marked the way asked, and the question never came back while she stayed in those waters; and never
   * while the world is being moved (a party member's helm through the arrival's wait).
   */
  function etherCrossStep(dt) {
    if (!cx.etherSea || cx._etherCrossing || !cx.csaRuntime?.isSailing?.()) return;
    _crossCheckT -= dt;
    if (_crossCheckT > 0) return;
    _crossCheckT = CROSS_CHECK_S;
    if (cx.gamePaused() || cx._loading || cx.townTalk.overlayActive || cx.modes?.transitioning || cx.worldMoveBusy() || cx._partyArrivalPending || cx._mode() !== 'exterior') return;
    const way = crossWayHere();
    if (way !== _crossSaid) _crossSaid = null;
    if (!cx.crossGate.offer(way)) return;
    const why = crossRefusal();
    if (why) { if (_crossSaid !== way) { _crossSaid = way; cx.townTalk.say(CROSS_REFUSED[why], 4); } return; }
    cx.crossGate.asked(way);
    const boat = cx.csaRuntime.state.CurrentBoat;
    _crossBox = new YesNoBoxWindow({ rows: crossingRows(way), onYes: () => { _crossBox = null; crossYes(way, boat); }, onNo: () => { _crossBox = null; } });
    cx.townTalk.showOverlay(_crossBox);
  }
  /** AUDIT CAPTAIN'S SEA X2: Yes is the question as it stands NOW - the same helm, the same waters, no enemy, no passenger,
   *  the world still (a Yes after a load sailed the loaded helm out from wherever it stood, and kept that as the way out). */
  function crossYes(way, boat) {
    if (cx._etherCrossing || cx.worldMoveBusy() || cx._partyArrivalPending || !cx.csaRuntime?.isSailing?.() || cx.csaRuntime.state.CurrentBoat !== boat || crossWayHere() !== way) {
      cx.crossGate.asked(null);   // asked afresh in its own waters
      cx.townTalk.say(CROSS_STALE, 4);
      return;
    }
    const why = crossRefusal();
    if (why) { cx.crossGate.asked(null); _crossSaid = way; cx.townTalk.say(CROSS_REFUSED[why], 4); return; }
    etherCross(way).catch((e) => console.warn('[ether] the crossing:', e?.message ?? e));
  }
  /** A boat's heading in the scene's XZ, off her root's rotation (her bow: +Z in her own frame). */
  const boatForward = (boat) => {
    const q = boat?.GameObject?.rotation;
    if (!q) return [Math.sin(cx.cam.yaw), 0, Math.cos(cx.cam.yaw)];
    const fx = 2 * (q[0] * q[2] + q[3] * q[1]), fz = 1 - 2 * (q[0] * q[0] + q[1] * q[1]);
    const l = Math.hypot(fx, fz) || 1;
    return [fx / l, 0, fz / l];
  };
  /** THE VOYAGE: the captain and the ship at whose helm they stand carried across (out to Veilhaven's waters; home to the
   *  Bay's the last crossing out set sail from), CROSS_DAYS on the clock. Answers whether she crossed. AUDIT CAPTAIN'S SEA
   *  X9: a voyage that could not be made brings her and her captain back where they set out, at her helm. */
  async function etherCross(way) {
    const boat = cx.csaRuntime?.state?.CurrentBoat ?? null;
    if (cx._etherCrossing || !boat || !cx.csaRuntime.isSailing() || cx.worldMoveBusy() || cx._partyArrivalPending) return false;
    cx._etherCrossing = true;
    const here = cx.playerTravelPixel();
    const departure = { pixel: { x: here.x, y: here.y }, native: cx.state.worldCoords(boat.GameObject.position), dir: boatForward(boat), was: cx.captainLedger.crossedFrom() };
    try {
      const to = crossingTarget(way, cx.captainLedger.crossedFrom());
      if (way === 'out') cx.captainLedger.setCrossedFrom({ px: here.x, py: here.y });
      const minutes = CROSS_DAYS * 1440;
      const dir = way === 'out' ? [-1, 0, 0] : [1, 0, 0];   // her bow on Veilhaven's quay, west - or on the Bay, east
      hudFade.smashHUDToBlack();
      csaCall(() => cx.csaRuntime.StopSailing());   // the helm let go: she lies where she is until she is brought across
      try {
        hintTravel('SYSTEM', { x: to.px, y: to.py });   // the far side of the Veil is never walked: the realm logs the crossing as a feature's jump
        await cx._teleportToPixel(to.px, to.py, null, {
          arriveMinutes: sharedClockOn() ? skyMinutes() : worldMinutes() + minutes,
          modEvent: 'travel',
          // the landfall's pixel built: the ship brought round onto its middle, where she floats, and the captain on her deck
          resolveArrival: () => {
            const [x, z] = cx.state.localFromWorld((to.px + 0.5) * RAID_NATIVE_PIXEL, (499 - to.py + 0.5) * RAID_NATIVE_PIXEL);
            csaCall(() => cx.csaRuntime.RepositionBoat(boat, [x, cx.tvSeaY(), z], dir, csaTerrainOf(csaPixelAt(x, z))));
            return { pos: [x, cx.tvSeaY() + 1, z], yaw: Math.atan2(dir[0], dir[2]) };
          },
        });
      } catch (error) {
        // AUDIT CAPTAIN'S SEA X9: back where she set out - the departure's pixel built, her hull where she lay, her helm
        console.warn('[ether] the crossing failed:', error?.message ?? error);
        cx.captainLedger.setCrossedFrom(departure.was);
        try {
          hintTravel('SYSTEM', departure.pixel);   // the way back is the crossing's own, whatever the server copy last saw
          await cx._teleportToPixel(departure.pixel.x, departure.pixel.y, null, {
            resolveArrival: () => {
              const [x, z] = cx.state.localFromWorld(departure.native.x, departure.native.z);
              csaCall(() => cx.csaRuntime.RepositionBoat(boat, [x, cx.tvSeaY(), z], departure.dir, csaTerrainOf(csaPixelAt(x, z))));
              return { pos: [x, cx.tvSeaY() + 1, z], yaw: Math.atan2(departure.dir[0], departure.dir[2]) };
            },
          });
          csaCall(() => cx.csaRuntime.StartSailing(boat));
        } catch (e) { console.warn('[ether] the way back:', e?.message ?? e); } finally { clearTravelHint(); }   // landed or lost, nothing is left to spend its word: a way back that lands where it set out leaves no gap for the pose to take it on
        cx.townTalk.say(CROSS_FAILED, 5);
        return false;
      }
      setSyntheticTimeIncrease(true); cx.playerTicker.advance(minutes);
      csaCall(() => cx.csaRuntime.StartSailing(boat));
      cx.captainLedger.crossed();
      if (way === 'out') cx.captainLedger.chartIsle(veilhaven().key);   // the landfall's port, on the charts from the first
      else cx.crossGate.asked('out');   // home in the crossing waters: not asked out again until she has left them
      setMidScreenText(crossingWords(way), 7);
      const heavy = cargoModWords(cx.csaRuntime.state.boatCargoMod);   // FB1012d ETHER-STRAND: the crossing's words cover the helm's - her load said again beneath them, or the boat that came home never says why she will not move
      if (heavy) cx.townTalk.say(heavy, 7);
      captainSay();
      return true;
    } finally {
      cx._etherCrossing = false;
      hudFade.fadeHUDFromBlack();
    }
  }
  let _navalWasOn = null;
  /** The frame: the switch read, the sounds loaded at the first sea, the host's step, the flames' clock. */
  let _officeTickT = 0;   // the contracts' terms asked after every OFFICE_TICK_S
  function navalFrame(dt) {
    if (!cx.gamePaused() && !cx._loading) captainSayFlush();   // AUDIT CAPTAIN'S SEA L9
    _officeTickT -= dt;
    if (_officeTickT <= 0 && !cx.gamePaused() && !cx._loading) {
      _officeTickT = 2; cx.harbourOffice.tick(); captainSay();   // a term run out
      if (cx.etherSea && cx._mode() === 'exterior') { const p = cx.playerTravelPixel(); if (inEther(p.x, p.y)) { cx.etherHost.sight(p.x, p.y); captainSay(); } }   // the isles in sight charted, the depth kept
    }
    if (!cx.gamePaused() && !cx._loading) etherCrossStep(dt);   // ETHER-CROSSING: the helm's waters asked
    const on = navalOn();
    if (on !== _navalWasOn) { _navalWasOn = on; cx.naval.setEnabled(on); if (!on) { cx.navalFlames.clear(); closeNavalPlunder(); closeNavalYard(); drawNavalHud(null); drawNavalTags([]); } }
    if (!on) return;
    if (cx.csa.seaBoats.length || cx.csaRuntime.isSailing()) installNavalSounds(audio);   // once: the first sea (the loader keeps its promise)
    if (cx._mode() === 'exterior' && !cx.gamePaused() && !cx._loading) cx.laneShips();   // SEA-LANES: the Bay's packets about the player, stood and steered before the frame poses them
    cx.naval.frame(dt * worldTimeScale(), { paused: cx.gamePaused() || cx._loading, outdoors: cx._mode() === 'exterior', brace: cx.csaRuntime.isSailing() && (held(cx.keys, 'Crouch') || navalTouchBrace()) });   // the brace: ducking behind the rail - the Crouch action at the helm (AUDIT NAV1: or the plate's Brace under a finger)
    // AUDIT NAV1 (the frame's cost, #12): the sea's ships stand in the world's collider where this frame posed them - the
    // sync in the mod's own step runs before the sea's, so their decks and hulls stood a frame behind the hulls drawn;
    // carried (csaCarry), a second sync is their poses alone
    if (cx.naval.collidable().length) csaSyncColliders();
    cx.navalFlames.tick(cx.gamePaused() ? 0 : dt);
  }

  /** whether a point projected (player/tapRay.js projectToScreen) stands nearer than the glass's focus - cut
   *  from its view, and the tag, bar, line or name over it with it (her own hands', on my deck). */
  const glassCuts = (at) => at.front && at.depth < cx.spyglass.near;

  /** Whether the glass may be up this frame. AUDIT CAPTAIN'S SEA S1: never while a door builds or the world is moved -
   *  the exterior's frame runs through a door's build, and the modal arms return before this step once it stands. */
  const spyglassAllowed = () => navalOn() && !!cx.naval?.aboard?.() && cx._mode() === 'exterior' && cx.walkMode && cx.playerSpawned && !cx._loading && !cx.gamePaused()
    && !cx.townTalk.overlayActive && !cx.travelView?.active && !cx.naval?.aiming && !(cx.townTalk.overlay instanceof DeathScreen)
    && !cx.modes?.transitioning && !cx.worldMoveBusy();
  /** AUDIT CAPTAIN'S SEA S1/S15: THE GLASS DOWN AT ONCE - every door, load and move of the world (navalClear's), and a
   *  video over the world: the arms that take those frames return before spyglassStep, so a glass up through a cabin's
   *  door stood frozen indoors (its window, its lens slowing the look, the wheel eaten, the head held). */
  function lowerGlass() {
    cx.spyglass.up = false;
    cx.spyglass.lens = 1;
    cx.spyglass.near = GLASS_NEAR_MIN;   // GLASS-CLEAR
    cx.glassDoorPress = false;
    mwViewHoldFirst(false);
    cx.naval?.glass?.(0, { up: false, zoom: cx.spyglass.zoom });
    drawSpyglass(null);
    spyglassTaps();
  }
  /** The glass's frame: its press read (the key's edge, the plate's tap, the host's door, a finger's Lower), lowered where
   *  it may not be up, the head held for it, its lens eased, the ship it holds made out and its window drawn. */
  function spyglassStep(dt) {
    const taps = spyglassTaps();
    const pressedNow = hccActionPressed('Spyglass') || navalTouchGlass() || cx.glassDoorPress || (taps.lower && cx.spyglass.up);
    cx.glassDoorPress = false;
    if (pressedNow && (cx.spyglass.up || spyglassAllowed())) cx.spyglass.up = !cx.spyglass.up;
    if (cx.spyglass.up && !spyglassAllowed()) cx.spyglass.up = false;
    if (taps.zoom && cx.spyglass.up) cx.spyglass.zoom = nextGlassZoom(cx.spyglass.zoom);   // AUDIT CAPTAIN'S SEA S3: a finger's Magnify
    mwViewHoldFirst(cx.spyglass.up);
    cx.spyglass.lens = easeLens(cx.spyglass.lens, cx.spyglass.up ? cx.spyglass.zoom : 1, dt);
    const fovY = glassFov(fieldOfView() + cx.climbFeel.fovRad(), cx.spyglass.lens);
    // AUDIT CAPTAIN'S SEA S19: the glass holds no ship outside its own circle - the tube's radius, at the lens drawn
    const field = Math.atan(Math.tan(fovY / 2) * GLASS_FIELD * Math.min(1, largeHudWorldAspect(canvas.clientWidth, canvas.clientHeight) || 1));
    // The ship blocked the view most of the time when using the spyglass. The glass's focus is just past the ship I
    // stand aboard as its lens comes on (the frame's lens below takes it: her own masts, sails and hands out of the
    // view, every ship beyond her in it), never so far that the sea at the view's foot is cut (ui/spyglassView.js
    // glassNear); last frame's eye.
    const pitch = cx.cam.pitch + cx.climbFeel.pitch();
    cx.spyglass.near = cx.spyglass.lens > 1 && navalOn() && cx.naval ? glassNear({ lens: cx.spyglass.lens, zoom: cx.spyglass.zoom, fovY, pitch,
      own: glassClearDepth({ box: cx.naval.ownExtent(), eye: cx.cam.pos, yaw: cx.cam.yaw, pitch, field }),
      eyeOverSea: glassEyeOverSea({ eyeX: cx.cam.pos[0], eyeZ: cx.cam.pos[2], yaw: cx.cam.yaw, eyeY: cx.cam.pos[1], seaY: cx.tvSeaY(), fovY, pitch, groundAt: cx.heightAt }) }) : GLASS_NEAR_MIN;
    const card = navalOn() && cx.naval ? cx.naval.glass(dt, { up: cx.spyglass.up, zoom: cx.spyglass.zoom, field, near: cx.spyglass.near }) : null;   // and none it is not focused on
    const padHand = controllerLook() ? padFamily() : null;   // the pad in hand: its button named, not the key
    const w = canvas.clientWidth, h = canvas.clientHeight;
    drawSpyglass(cx.spyglass.up ? { card, zoom: cx.spyglass.zoom } : null, {
      keys: { glass: padHand ? glassPadWords(padHand) : navalKeyName('Spyglass'), zoom: padHand ? hdGlyphName(padHand, GLASS_PAD_ZOOM) : null },
      scale: enhancedHudScale(), touch: !!cx.touch, pad: !!padHand, covered: !!cx.townTalk.hudHidden,
      rect: w > 0 && h > 0 ? worldRectPx(worldViewportRect(w, h), w, h) : null,   // AUDIT CAPTAIN'S SEA S10: the world's strip
    });
  }
  /** SPYGLASS: the wheel turns the glass while it is up - a notch up doubles its magnification, a notch down halves it. */
  function spyglassWheel(deltaY) {
    if (!cx.spyglass.up || !deltaY) return false;
    cx.spyglass.zoom = Math.max(GLASS_ZOOM_MIN, Math.min(GLASS_ZOOM_MAX, deltaY < 0 ? cx.spyglass.zoom * 2 : cx.spyglass.zoom / 2));
    return true;
  }

  /** The attack let go (every door's release, beside the rig's and as ungated): a laid broadside fires - unless a window
   *  came up over the aim, or the world under it went, which puts it down unfired. */
  function navalRelease() {
    if (!cx.naval?.aiming) return;
    if (cx.townTalk.overlayActive || cx.gamePaused() || cx.modeNow() !== 'exterior') cx.naval.cancelAim();
    else cx.naval.attackInput(false);
  }
  /** AUDIT NAV1 (the presentation): the classic HUD's compass box in CSS px - COMPBOX.IMG at the classic scale, flush in the
   *  bottom right (ui/hud/hud.js) - where the sea fight's plate would stand; the plate stands over it. */
  const classicCompassBox = () => {
    const s = hudScale(canvas.width, canvas.height), k = canvas.width > 0 && canvas.clientWidth > 0 ? canvas.clientWidth / canvas.width : 1;
    return { w: cx.hudArt.compassBox.w * s * k, h: cx.hudArt.compassBox.h * s * k };
  };

  function navalTags(proj, view, eye) {
    if (!navalOn() || typeof document === 'undefined') return;
    const covered = cx.townTalk.overlayActive || cx.gamePaused() || !!cx.townTalk.hudHidden || cx._mode() !== 'exterior' || !!cx.travelView?.active;
    const w = canvas.clientWidth, h = canvas.clientHeight, rect = worldViewportRect(w, h);
    const points = [];
    for (const t of covered ? [] : cx.naval.tags()) {
      const at = projectToScreen(t.point, w, h, proj, view, rect);
      if (!at.front || at.x < -60 || at.x > w + 60 || at.y < -40 || at.y > h + 40) continue;
      if (glassCuts(at)) continue;   // GLASS-CLEAR: nearer than the glass is focused
      if (cx.shipSight.blocked(cx.player.collider, eye, t.id, t.point)) continue;
      points.push({ ...t, x: at.x, y: at.y });
    }
    const r = worldRectPx(rect, w, h);   // the crosshair - the world strip's middle - picks the one tag that reads her line
    drawNavalTags(points, { covered, scale: enhancedHudScale(), reach: NAVAL_TAG_RANGE, focus: { x: r.x + r.w / 2, y: r.y + r.h / 2 } });
  }

  const _crewKeys = new WeakMap();
  let _crewKey = 0;
  function navalCrewBars(proj, view, eye) {
    if (typeof document === 'undefined') return;
    const covered = cx.townTalk.overlayActive || cx.gamePaused() || !!cx.townTalk.hudHidden || !!cx.travelView?.active;
    const points = [];
    if (!covered) {
      const w = canvas.clientWidth, h = canvas.clientHeight, rect = worldViewportRect(w, h);
      // CREW-COMPANIONS: indoors and underground, my companions' (the street's pool holds them outdoors, with the rest)
      for (const f of cx._mode() === 'exterior' ? cx.exteriorFoes.foes : cx._insidePool()) {   // indoors and underground the place's own list - a peer's companions too   // mine on a deck, and a room's crew its owner names (exteriorFoes.js `cw`)
        const feet = f.ai?.feet;
        if (!isShipmate(f) || !feet || !f.entity) continue;
        const d = Math.hypot(feet[0] - eye[0], feet[1] - eye[1], feet[2] - eye[2]);
        if (d > CREW_BAR_RANGE) continue;
        const head = crewBarPoint(feet, f.ai.height ?? CAPSULE_HEIGHT, cx.player.collider);   // CEIL-GHOST: under the ceiling
        const at = projectToScreen(head, w, h, proj, view, rect);
        if (!at.front || at.x < -40 || at.x > w + 40 || at.y < -20 || at.y > h + 20) continue;
        if (glassCuts(at)) continue;   // GLASS-CLEAR: a hand the glass's focus cut from its view wears no bar over it
        let key = _crewKeys.get(f);
        if (key == null) { key = `crew:${++_crewKey}`; _crewKeys.set(f, key); }
        if (cx.crewSight.blocked(cx.player.collider, eye, key, head)) continue;
        const max = f.entity.maxHealth;
        // COMPANION-KIT: a companion's bar says who he is, his health and his effects (mine live here; another player's
        // companion is a puppet whose effects are his owner's - his name alone)
        const mate = f.companion != null;
        points.push({ x: at.x, y: at.y, share: max > 0 ? Math.max(0, f.entity.health) / max : 1, distance: d,
          // another player's companion, his own name as his owner's frame gives it (his class's never) and no more
          ...(mate ? (f.puppet ? { name: f.companionName || 'Companion', fx: [] } : { name: f.entity.name || 'Companion', hp: f.entity.health, hpMax: max, fx: composePartyFx(f.entity) }) : {}) });
      }
    }
    drawCrewBars(points, { covered, scale: enhancedHudScale() });
  }
  /**
   * Living crew (scenes/naval/navalCrew.js, systems/naval/crewLife.js): crew members navigate the deck, talk with
   * each other, blurb and sing shanties rather than stand as static sprites. The crews on the decks within CREW_RANGE
   * of the eye (my crewed boats', their count off my boat's crew; a room's, her owner's word's, her hull's own till
   * the host says it; and the sea's, her muster, what her crew has left) are stepped and carried, each told her guns
   * (`battle`), her colours (`struck`), a grapple's side or a boarding's at hand (both crews to the rail facing the
   * other) and where I stand on her (never walked through). A Warm Ashes raid holds my crew off my deck (its own
   * allies are them), and a fight's end brings my hands home; the arc off, none stands.
   */
  let _crewBoarding = null;
  /** a boat of mine's deck roster - each place the class and sex of the hand her saved crew named there
   *  (shipCrew.js), the seed's roll only past them. The crew seed moves with the session (online the tab's id and the
   *  boat's place among the active), and "Hilda, Bard" floated over a male Warrior. */
  const navalMyRoster = (boat, seed, crew) => {
    const hands = cx.naval?.crewOf?.(boat)?.hands ?? [];
    return crewRoster({ hull: boat.hull, seed, crew }).map((r, i) => (hands[i] ? { mobile: hands[i].mobile, gender: hands[i].gender === 'female' ? 'female' : 'male' } : r));
  };
  /** my boats always say who is away - an empty set brings the last of the party home onto her deck. */
  const NO_HANDS_AWAY = new Set();
  const _crewCtx = { battle: false, struck: false, muster: 0, way: null, avoid: null, order: null, sings: true, line: null, asleep: false, work: 0, call: null, roles: null, lookout: -1 }, _crewMe = [0, 0, 0], _crewThem = [0, 0, 0];
  /** AUDIT NAV2 F9: my boat's crew seeded as a room seeds her (comeSailAwayPeers peerKey, `${whose}:${which}` - which,
   *  her place among my word's boats: csaWord's order, the active ones) so her owner and every reader stand one crew;
   *  offline her deed's uid. */
  const _crewSeedOf = (boat) => {
    const id = cx.online?.id ?? null;
    if (id && cx.csaRuntime) { let n = 0; for (const x of cx.csaRuntime.AllBoats) { if (x === boat) return _crewSeed(`${id}:${n}`); if (x.GameObject?.activeSelf) n++; } }
    return (boat.uid ?? 1) >>> 0;
  };
  function navalCrewFrame(dt) {
    // AUDIT NAV2 F52: the naval arc off, Come Sail Away stands as the mod stands - its own people flats, no living crew
    if (!navalOn() || !cx.csa?.deckOf || (cx.modes?.mode ?? 'exterior') !== 'exterior') { cx.navalCrew.clear(); return; }
    const b = cx.naval?.boarding ?? null;
    if (_crewBoarding && !b) for (const boat of cx.csa.boats) cx.navalCrew.reset(boat);   // the fight over: my hands come home
    _crewBoarding = b;
    const eye = cx.cam.pos, list = [];
    const near = (key, pos) => !!pos && Math.hypot(pos[0] - eye[0], pos[2] - eye[2]) < (cx.navalCrew.has(key) ? CREW_KEEP : CREW_RANGE);
    for (const boat of cx.csa.boats) {
      if (!boat?.crewed || !boat.GameObject?.activeSelf || !near(boat, boat.GameObject.position)) continue;
      const mine = cx.naval?.myCrew?.(boat) ?? null, crew = mine?.crew ?? hullBuild(boat.hull).crew, seed = _crewSeedOf(boat);
      // AUDIT NAV2 F43: a Warm Ashes raid on her deck is fought by its own `_ally_`, her crew (AUDIT NAV1 B2) - her living
      // crew held off her deck till it ends, never walking and singing among the raiders
      const raid = !!b?.quest && b.boat === boat;
      list.push({ key: boat, boat, deck: cx.csa.deckOf(boat.hull, boat.variant ?? 0), count: cx.crewCount({ hull: boat.hull, crew }), rosterOf: () => navalMyRoster(boat, seed, crew), seed, faction: null, battle: !!mine?.battle, way: mine?.way ?? null, toward: mine?.toward ?? null, hold: raid, mine, away: cx.naval?.awayOf?.(boat) ?? NO_HANDS_AWAY });   // SHIP-CREW: `mine` her order, spirits and lines - CREW-COMPANIONS: `away` her hands ashore, off her deck
    }
    for (const boat of cx.csa.peerBoats) {
      if (!boat?.crewed || !boat.GameObject?.activeSelf || !near(boat, boat.GameObject.position)) continue;
      // AUDIT NAV2 F9: her crew and her fight as her owner's word says them (the host's peerBoat) - her hull's whole
      // crew, at peace, until it does
      const word = cx.naval?.peerBoat?.(_crewOwner(boat)) ?? null;
      const crew = Math.round(hullBuild(boat.hull).crew * (word?.crewShare ?? 1)), seed = _crewSeed(boat.peerKey ?? '');
      list.push({ key: boat, boat, deck: cx.csa.deckOf(boat.hull, boat.variant ?? 0), count: cx.crewCount({ hull: boat.hull, crew }), rosterOf: () => crewRoster({ hull: boat.hull, seed, crew }), seed, faction: null, battle: !!word?.battle, work: word?.work ?? 0 });   // her hurts as her word says them, mended on every screen
    }
    for (const s of cx.naval?.crewShips?.() ?? []) {
      if (!near(s.key, s.pos)) continue;
      list.push({ key: s.key, boat: s.boat, deck: cx.csa.deckOf(s.boat.hull, s.boat.variant ?? 0), count: cx.crewCount({ hull: s.boat.hull, shipClass: s.shipClass, crewShare: s.crewShare }), rosterOf: () => crewRoster({ hull: s.boat.hull, seed: s.seed, shipClass: s.shipClass, crewShare: s.crewShare }), seed: s.seed, faction: s.faction, battle: s.battle, struck: s.struck, way: s.way ?? null, toward: s.toward, hold: s.hold, work: s.work ?? 0 });   // her hurts, mended
    }
    cx.navalCrew.sync(list);
    const grapple = b?.phase === 'grapple' ? b : null;
    const asleep = asleepHour(hourOf(minuteNow()));   // every crew's night, but its watch
    cx.navalCrew.frame(dt, eye, (key, ship) => {
      const m = ship.boat.MeshObject.worldMatrix();
      _crewCtx.battle = ship.battle; _crewCtx.struck = ship.struck; _crewCtx.muster = 0; _crewCtx.way = null; _crewCtx.avoid = null;
      _crewCtx.order = ship.mine?.order ?? null; _crewCtx.sings = ship.mine?.sings ?? true; _crewCtx.line = ship.mine?.line ?? null;   // SHIP-CREW
      // the night, her work (mine's off her hurts and her order, the sea's off hers) and my lookout's cry -
      // said once (the host hands it over once)
      _crewCtx.asleep = asleep; _crewCtx.work = ship.mine ? ship.mine.work ?? 0 : ship.work ?? 0;
      _crewCtx.call = ship.mine?.call ?? null;
      if (ship.mine) ship.mine.call = null;
      _crewCtx.lookout = ship.mine?.lookout ?? -1;   // her card's Lookout at her bow (the sea's and a peer's: none named)
      _crewCtx.roles = ship.mine?.roles ?? null;   // HOLDINGS: each of my hands at his role's post (the sea's and a peer's: none)
      if (cx.walkMode && cx.playerSpawned) {   // me on her deck: never walked through
        intoDeck(m, cx.player.pos, _crewMe);
        if (Math.abs(_crewMe[1] - (ship.deck.heightAt(_crewMe[0], _crewMe[2]) || 0)) < 2) _crewCtx.avoid = _crewMe;
      }
      const other = grapple ? (key === grapple.shipId ? grapple.boat : key === grapple.boat ? cx.naval.boatOf(grapple.shipId) : null) : null;
      // AUDIT NAV2 F40: or a boarding at hand (navalHost crewShips/myCrew `toward`) - the rail on the side it lies on
      const toward = other?.GameObject ? other.GameObject.position : ship.toward;
      if (toward) { intoDeck(m, toward, _crewThem); _crewCtx.muster = _crewThem[0] >= 0 ? 1 : -1; }
      // (FIELD BUGS): and her side of it - the grapple's kind from her deck (the boarded ship's crew
      // repels), else the host's word with her `toward` (navalHost crewShips/myCrew `way`)
      if (toward) _crewCtx.way = other ? (key === grapple.shipId ? (grapple.kind === 'board' ? 'repel' : 'board') : grapple.kind) : ship.way ?? null;
      return _crewCtx;
    });
  }
  /** LIVING CREW: the lines over the crew's heads within CREW_SAY_RANGE, through the frame's own matrices, behind the
   *  land by the crew's own sight cache, under the covers the bars keep. */
  const _sayKeys = new WeakMap();
  let _sayKey = 0;
  function navalCrewLines(proj, view, eye, dt = 0) {
    if (typeof document === 'undefined') return;
    const covered = cx.townTalk.overlayActive || cx.gamePaused() || !!cx.townTalk.hudHidden || cx._mode() !== 'exterior' || !!cx.travelView?.active;
    const points = [];
    if (!covered) {
      const w = canvas.clientWidth, h = canvas.clientHeight, rect = worldViewportRect(w, h);
      for (const l of cx.navalCrew.speech()) {
        const d = Math.hypot(l.head[0] - eye[0], l.head[1] - eye[1], l.head[2] - eye[2]);
        if (d > CREW_SAY_RANGE) continue;
        const at = projectToScreen(l.head, w, h, proj, view, rect);
        if (!at.front || at.x < -80 || at.x > w + 80 || at.y < -40 || at.y > h + 40) continue;
        if (glassCuts(at)) continue;   // GLASS-CLEAR: nor a line
        let key = _sayKeys.get(l.member);
        if (key == null) { key = `say:${++_sayKey}`; _sayKeys.set(l.member, key); }
        if (cx.crewSight.blocked(cx.player.collider, eye, key, l.head)) continue;
        // a hand of mine speaks by his name (his first) - the sea's crews and another player's by none.
        // FIELD BUGS the name rides beside the line, so a line many say at once (the chorus) is laid
        // once and by no name - six copies each behind its own name stood over each other (ui/naval/navalHud.js layoutCrewLines)
        const name = cx.csa.boats.includes(l.key) ? cx.naval?.crewName?.(l.key, l.member.i) : null;
        points.push({ x: at.x, y: at.y, text: l.text, name: name ? name.split(' ')[0] : null, who: key, kind: l.kind, distance: d });   // FIELD BUGS: `who`, the speaker - his talk is his own
      }
      cx.livingLinePoints(points, w, h, rect, proj, view, eye);   // LW2: the living world's residents speak through the one layer
    }
    drawCrewLines(points, { covered, scale: enhancedHudScale(), dt: cx.gamePaused() ? 0 : dt });
  }

  return { withdrawCrossing, boatForward, navalFrame, glassCuts, lowerGlass, spyglassStep, spyglassWheel, navalRelease, navalTags, navalCrewBars, _crewSeedOf, navalCrewFrame, navalCrewLines };
}
