// NGC-K3 - THE MOUNT, ONE HOME.
//
// Nerd-Garden-Co: "T to mount not working outside interiors."
//
// It was not a missing key. `KeyT` resolves to `Transport`
// (systems/inputActions.js) and `ui/input.js` routes that to
// `ctx.openTransport`, which THREE hosts answered: `world.js` with the
// real picker, and `worldModes.js` and `dungeonContext.js` with the
// indoor refusal line. `scenes/exterior.js` - the FIXED-CITY host, the
// one a player walking round a town is in - answered nothing, so the
// key did nothing at all. THE FOUR HOSTS, three wired and one not, for
// the second time in two days.
//
// And it was not a one-liner either: that host had no transport
// surface whatever. It READ `player.transportMode` (the ray distance
// at :749, the mounted water gate at :3831) and had no way to set it,
// no animator, no art and no sprite - so even had the key been routed
// there was nothing behind it.
//
// SO THE SURFACE MOVED HERE, rather than being copied into a second
// host: HARD2a did this for the activation race and HARD2c for the
// weapon pose, and the reason is the same one exterior.js's own quest
// walk carried until NGC-K2 - "two copies is two laws the day one of
// them moves".
//
// WHAT STAYS WITH THE HOST. The SHIP is not a mode you travel in
// (DFU's own comment on the enum) - it is a teleport - and the one
// that exists is `world.js`'s, wired into its streaming world. A host
// with no world to teleport across hands `onShip: null` and the
// picker's Ship row is dark, which is the truth rather than a button
// that does nothing.

import { TRANSPORT_MODES, isRiding, hasHorse, hasCart, setRideRunGate } from '../systems/transport.js';
import { installHorseVoice, ridingClipFor } from '../scenes/world/soundscape.js';   // the horse heard, and the hooves' loop for the ground - DFU's own while held
import { horseSoundReady } from '../systems/horse/horseVoice.js';
import { horseVolume } from '../systems/animalVolume.js';   // the Audio tab's horse row
import { enhancedSoundsOn } from '../systems/enhancedSounds.js';
import { RidingAnimator, loadRidingArt, ridingRect, ridingLook, RIDING_VOLUME_SCALE } from '../systems/riding.js';
import { betterRidingViewOn, readRidingViewSettings, ridingViewState, ridingViewStep, ridingViewRect } from '../systems/ridingView.js';   // MB-U: Better Riding View's rect
import { riddenHorseLook } from '../systems/horse/horseCoats.js';   // the ridden horse's look, which the sprite wears
import { TransportWindow, transportArtLoaded } from '../ui/transportWindow.js';
import { enhancedWindow } from '../ui/enhanced/enhancedPorts.js';   // the transport picker, in the enhanced skin
import { ownsShip } from '../systems/banking.js';
import { horseOffsetHeight, dockedLargeHudHeight } from '../ui/hud/hudLarge.js';   // ROAD-D D10: LargeHUDOffsetHorse; AUDIT-RR F25: EnhancedRiding's own arm asks LargeHUDDocked (EnhancedRiding.cs:256-257)
import { mwViewHides, mwViewDrawSaddle, mwViewSaddle } from './mwView.js';   // the sprite body on screen hides the FPV horse (Eye Of The Beholder's ToggleBillboard); COATS3D: the 3D horse in its place
import { SOUND } from '../systems/soundClips.js';
import { isShipAvailable } from '../systems/ship.js';   // TransportManager.ShipAvailiable, the delegate
import { NATIVE_SCREEN_HEIGHT } from '../systems/riding.js';   // the 200-line native screen the sprite scales by
import { RR_RIDING, rrTerrainAngle, rrTerrainFollow, rrRidingYAdj, rrRidingNeckBand } from '../systems/roleplayRealism/rrRealism.js';   // EnhancedRiding's draw laws
import { setPitchFloorProvider, setRidePitchFloor } from './lookFilter.js';   // PitchMaxLimit while riding
import { uiCanvas, onUiScreen } from '../ui/uiScreen.js';   // the horse in the pillarbox (TransportManager's CustomScreenRect)
import { noteFirstUse } from '../systems/tutorials.js';   // the first touch of a system pops its tutorial page
import { fpLightingOn } from '../combat/fpsWeapon.js';   // the first-person lighting switch the weapon's tint rides
import { createFreeReinRide } from './freeReinRide.js';
import { setRideForcesProvider } from './moveAxes.js';

/**
 * @param deps {
 *   renderer, canvas (element or () => element), fetchBytes, palette, audio,
 *   player           - the motor (setTransportMode, transportMode, grounded, ...)
 *   playerEntity     - for the picker's three availability questions
 *   showOverlay(win) - the host's own window slot
 *   onShip           - the ship teleport, or null where there is none
 *   paused()         - GameManager.IsGamePaused
 * }
 */
let _brv = null;   // MB-U: Better Riding View's per-ride state, reset as the mount changes
let _brvAt = 0;

export function createMountRig({
  renderer, canvas, fetchBytes, palette, audio,
  player, playerEntity, showOverlay, onShip = null, paused = () => false,
  shipLocation = null,   // RR1: () => ({ locationLoaded, portTown, onShip }) - what TransportManager.ShipAvailiable's replacement reads (RoleplayRealism.cs:610-631); null when the host cannot say
  // the host's reads the component makes - the
  // look's pitch (radians, up-positive) and yaw, the ground's height at a
  // world x/z, and whether the module is on with its two settings
  lookPitch = null, lookYaw = null, groundHeightAt = null, enhancedRiding = null,
  // AUDIT-TO1 J1: TransportManager.RidingVolumeScale, which Travel
  // Options zeroes for an accelerated journey (TravelOptionsMod.cs:1227
  // -1229) and restores at its end (:1264). A host that hands none
  // rides at DFU's own 1.
  ridingVolumeScale = () => 1,
  horseCart = null,   // HCC: () => the Horse Cart and Cargo runtime, or null - TrailingWagonTransportWindow's gate and route
  footstepKind = () => null,   // the ground under the hooves, as the footstep hosts name it (null: DFU's clip)
  foesNear = null,   // () => a foe in sight, for the horse's spook; null asks nothing
  travelling = () => null,
}) {
  const animator = new RidingAnimator();   // the mount's frames, loop and neigh
  const horseVoice = installHorseVoice({ audio });   // the voices over the animator's clock, or none while the soundscape is held
  // RR2: the terrain ring (EnhancedRiding.cs:26-31) and the pitch floor the
  // component sets (`PitchMaxLimit = terrainAngle + 18`, :288) - registered
  // for as long as this rig stands; off the mount, the owner's floor
  const _terrainAngles = new Array(RR_RIDING.samples).fill(0);
  let _sampleIdx = 0;
  let _terrainAngle = 0;
  /** MB-U (Better Riding View, MODS-PLAN row 11): the mod's rect in place of the classic one - the look's offset and
   *  the turn's drift off ridingView.js's LateUpdate law. The jump facts are the motor's where the host publishes them
   *  (`brvJumping` / `brvFalling`); with neither, the mount is on the ground and only the look and the turn move it. */
  function brvRect(ui, mount) {
    const s = readRidingViewSettings();
    const now = performance.now();
    const yaw = ((lookYaw?.() ?? 0) * 180) / Math.PI;
    if (!_brv) _brv = ridingViewState(s, yaw);
    const pitch = ((((lookPitch?.() ?? 0) * -180) / Math.PI) % 360 + 360) % 360;
    const o = ridingViewStep(_brv, s, {
      onFoot: false, pitch, yaw, jumping: !!player.brvJumping, falling: !!player.brvFalling,
      dt: Math.min(0.1, Math.max(0, (now - _brvAt) / 1000)), roll: Math.random(),
    });
    _brvAt = now;
    return ridingViewRect({ x: 0, y: 0, width: ui.width, height: ui.height }, mount, o, horseOffsetHeight());
  }
  /** RR2: EnhancedRiding.OnGUI (:265-322) - TransportManager.DrawHorse is
   *  off and the component draws the mount itself: `yAdj = (Pitch -
   *  terrainAngle - 10) * 2.6` (DFU's Pitch down-positive) lifts the
   *  sprite's bottom edge off the screen's, over the averaged terrain
   *  ring. Rewrites `rect.y`; answers { yAdj, scaleY, c }. */
  function liftForLook(rect, art, enhanced) {
    const c = canvasOf();
    _terrainAngle = rrTerrainFollow(_terrainAngles, enhanced.softenFollow ?? 0, enhanced.terrainFollowing !== false);
    const pitchDeg = -((lookPitch?.() ?? 0) * 180) / Math.PI;
    const yAdj = rrRidingYAdj(pitchDeg, _terrainAngle);
    const scaleY = c.height / NATIVE_SCREEN_HEIGHT;
    // AUDIT-RR F25: `LargeHUD && LargeHUDDocked` (EnhancedRiding.cs:256-257), not TransportManager's OffsetHorse arm - the
    // component draws the mount itself and asks its own question; ridingRect above took the classic arm's offset, so
    // it is taken back out here and the docked height put in
    const offset = Math.trunc(dockedLargeHudHeight());   // AUDIT-RR2 G4: `(int)LargeHUD.ScreenHeight` (EnhancedRiding.cs:257)
    rect.y = c.height - ((art.height + yAdj) * scaleY) - offset;
    return { yAdj, scaleY, c, offset };
  }
  /** OnGUI's neck band (:303-320): when the lifted sprite leaves a gap
   *  under it, a strip of the same riding texture fills it (no neck CFA
   *  here - see rrRealism), `width - 14` wide, from 0.2 of the texture
   *  down by `yAdj / 100`. */
  function drawNeckBand({ yAdj, scaleY, c, offset }, rect, art, r, tint) {
    const drawBottom = rect.y + rect.h - scaleY;
    if (drawBottom >= c.height) return;
    const band = rrRidingNeckBand(yAdj);
    const scaleX = rect.w / art.width;
    renderer.drawScreenQuad(art.frames[r.frame], { x: rect.x, y: drawBottom, w: (art.width - band.widthTrim) * scaleX, h: c.height - drawBottom + scaleY - offset }, { u0: band.u0, v0: band.v0, u1: band.u1, v1: band.v1 }, tint);   // the neck the sprite's own
  }
  const freeRein = createFreeReinRide({ player, audio, renderer, lookYaw: () => lookYaw?.() ?? 0, lookPitch: () => lookPitch?.() ?? 0, paused, groundHeightAt, ridingVolumeScale, travelling });
  setRideForcesProvider((dt, held) => freeRein.axes(dt, held));
  setRideRunGate((mode) => freeRein.runGate(mode));
  setRidePitchFloor(() => freeRein.pitchFloor());
  setPitchFloorProvider(() => (enhancedRiding?.() && isRiding(player.transportMode) && !paused() ? _terrainAngle + RR_RIDING.pitchMaxOffset : null));   // AUDIT-RR2 G26: the else arm (`IsGamePaused || !IsRiding`, :122-131) resets PitchMaxLimit every frame
  let art = null;                          // the four CFA frames of the mount under you
  const canvasOf = () => uiCanvas(typeof canvas === 'function' ? canvas() : canvas);   // RETRO-UI: TransportManager's screenRect is CustomScreenRect (:290-291)

  /**
   * THE ONE PLACE THE MODE CHANGES (U53), and HC1's lesson with it
   * (Nerd-Garden-Co: "audit the horse and cart ... the sprites
   * actually show"): the mount's art loads HERE, not on the T-key pick
   * alone. Three other paths set the mode and used to leave the art
   * null for good - a loaded save on horseback, the Test Room's ride
   * out, and the ship's landing - and a rider from any of them had the
   * speed, the bob and the hoof loop with no horse under them.
   */
  function setMode(mode) {
    player.setTransportMode(mode);   // F-E3: the height action rides with the mode
    _brv = null;   // MB-U: a new mount starts the riding view over
    // DISC29-F (Discord: the gallop kept playing inside a building entered at speed): UpdateMode's first
    // act on EVERY change is "stop any riding sounds playing" (TransportManager.cs:332-336). The loop re-arms itself
    // at each clip's end, and the one thing that stopped it was this component's next frame - which a door never
    // gives: the interior is up before another outdoor frame runs, and the indoor frame returns before it is drawn.
    audio.setLoop('riding', null);
    animator.mount(mode);
    horseVoice.mount(isRiding(mode));
    art = null;
    loadArt(mode);
  }
  /** the look the mount under the player wears now (the cart's sprite is never dyed - riding.js ridingLook). */
  const lookNow = (mode) => ridingLook(mode, riddenHorseLook(playerEntity?.items ?? []));
  /** the mount and look the last load was asked for (`mode:look`) - asked once, loaded or failed, so a failed
   *  load is not asked again every frame (HC1's art is asked by the mode's change alone). */
  let _artFor = null;
  const artKey = (mode) => `${mode}:${lookNow(mode)}`;
  /** the dyed frames of a look no longer worn let go (EVERY ALLOCATION HAS AN OWNER) - the bay's as drawn are
   *  the art's own and stay. */
  const letGo = (a) => { if (a?.look) for (const rec of a.records ?? []) renderer?.evictTexture?.(`img_${rec}`); };
  let _lastArt = null;   // the last load landed - kept past a dismount, so its look is let go when another lands
  let _req = 0;   // the newest load asked; an older one landing late is let go, never drawn
  function loadArt(mode) {
    _artFor = isRiding(mode) ? artKey(mode) : null;
    if (!_artFor) return;
    const id = ++_req;
    loadRidingArt(fetchBytes, palette, renderer, mode, lookNow(mode))
      .then((a) => {
        if (id !== _req) { if (a.look !== art?.look && a.look !== _lastArt?.look && a.look !== lookNow(mode)) letGo(a); return; }   // AUDIT COATS3D A10: never the look the newest load is asking for - its frames are these (uploadTexture's one handle a key)
        if (_lastArt && _lastArt.look !== a.look) letGo(_lastArt);
        _lastArt = a;
        if (player.transportMode === mode) art = a;   // still that mount: a dismount mid-load keeps null
      })
      .catch((e) => console.warn('[transport] mount art unavailable:', e?.message ?? e));
  }

  return {
    setMode,
    /** For a host that needs to know whether the sprite is up. */
    loaded: () => !!art,
    /** Tests only: the art without ARENA2 (RR2's lift and band are drawn off it). */
    _setArt: (a) => { art = a; },

    /**
     * TR3: dfuiOpenTransportWindow (DaggerfallUI.cs:690-700) - indoors
     * refuses with a HUD line (the interior hosts' own arms, not this
     * one), and AIRBORNE is silently ignored (`if (isGrounded)` with no
     * else). Outdoors and grounded, the picker opens.
     */
    open() {
      if (!player.grounded || !transportArtLoaded()) return;
      noteFirstUse('horse');   // the transport window
      // HCC: TrailingWagonTransportWindow.Setup [IL_b008] - with the mod on, the horse and cart rows are live only
      // when the runtime's CanMountHorseFromTransportWindow / CanUseCartFromTransportWindow say so (a horse waiting
      // across the map cannot be mounted from here), and a click goes through TryUseTransport rather than the
      // direct set - the runtime walks the player to the team, or says why not.
      const rt = horseCart?.() ?? null;
      showOverlay(enhancedWindow(new TransportWindow({
        hasHorse: rt ? !!rt.canMountHorseFromTransportWindow() : hasHorse(playerEntity.items ?? []),
        hasCart: rt ? !!rt.canUseCartFromTransportWindow() : hasCart(playerEntity.items ?? []),
        // the row is live when a ship is owned - AND when this
        // host can actually sail it. A fixed city has nowhere to sail
        // to, so the row goes dark rather than opening onto nothing.
        shipAvailable: isShipAvailable({ canSail: !!onShip, ownsShip: ownsShip(playerEntity), ...(shipLocation?.() ?? {}) }),   // through the delegate (DFU's own answer is HasShip)
        onMode: (mode) => {
          if (mode === TRANSPORT_MODES.Ship) { onShip?.(); return; }
          if (rt && (mode === TRANSPORT_MODES.Horse || mode === TRANSPORT_MODES.Cart)) { rt.tryUseTransport(mode); return; }   // HCC: HandleHorseTransportButton / HandleCartTransportButton [IL_b170, IL_b1ac]
          setMode(mode);   // the art loads with the mode, in the one place
        },
      }), 'transport'));
    },

    /**
     * The frame's half: the animator, the audio and the sprite.
     * Called from the host's draw ladder where the classic HUD art is
     * up - OnGUI draws at depth 2, UNDER the HUD's own elements, so it
     * goes in before drawHud.
     */
    frame(dt) {
      const ridePaused = paused();
      const r = animator.update(dt, {
        mode: player.transportMode,
        standingStill: player.standing,
        grounded: player.grounded,
        paused: ridePaused,
        movingLessThanHalfSpeed: player.movingLessThanHalfSpeed,
        running: player.isRunning,
        walking: !!player.rideWalking,   // the walk's slow clop and its slower nod
        soundVolume: ridingVolumeScale(),   // AUDIT-TO1 J1: 0 for the length of an accelerated journey
      });
      const ownRide = freeRein.rides();
      if (!ownRide && !horseVoice.held && enhancedSoundsOn()) {
        // the horse heard: the voices in the mood of the moment on DFU's neigh clock, the hooves' loop for the ground under them
        for (const s of horseVoice.update(dt, { neigh: r.neigh, clip: r.clip, moving: !player.standing, running: !!player.isRunning, pitch: r.pitch, paused: ridePaused, foesNear, ready: horseSoundReady })) audio.playOneShot(s.clip, s.volume * horseVolume() * ridingVolumeScale(), s.pitch);
        audio.setLoop('riding', r.playing ? ridingClipFor(r.clip, footstepKind?.(), horseSoundReady) : null, { volume: r.volume * horseVolume(), pitch: r.pitch });
      } else {
        horseVoice.hush();   // DFU's own two sounds this frame; what the voice owed is let go
        if (r.neigh && !ownRide) audio.playOneShot(SOUND.AnimalHorse, RIDING_VOLUME_SCALE * horseVolume());
        if (!ownRide) audio.setLoop('riding', r.playing ? SOUND[r.clip] : null, { volume: r.volume * horseVolume(), pitch: r.pitch });
      }
      // TR-AUDIT F-E1: OnGUI (:293) refuses to draw AT ALL while the
      // game is paused - `!GameManager.IsGamePaused` sits in the same
      // condition as the Repaint test. Under an open window DFU shows
      // no mount; the first cut froze the frame and kept drawing it.
      // AUDIT-EOTB2 [SETTINGS]: and not while the Eye Of The Beholder body
      // is the one on screen - the horse archives draw the rider WITH the
      // horse, so the FPV horse hides (Compatibility.Don'tHideHorse keeps it)
      // RR2: EnhancedRiding.Update's terrain sample (:139-146) - the ground
      // under the rider against one unit ahead, into a ring of sixteen,
      // while riding and not paused
      const enhanced = enhancedRiding?.() ?? null;
      if (enhanced && isRiding(player.transportMode) && !ridePaused && groundHeightAt && player.pos) {
        const yaw = lookYaw?.() ?? 0;
        const here = groundHeightAt(player.pos[0], player.pos[2]);
        const ahead = groundHeightAt(player.pos[0] + Math.sin(yaw), player.pos[2] + Math.cos(yaw));
        if (Number.isFinite(here) && Number.isFinite(ahead)) { _terrainAngles[_sampleIdx++] = rrTerrainAngle(here, ahead); if (_sampleIdx >= RR_RIDING.samples) _sampleIdx = 0; }
      }
      // a look chosen in the saddle (the Stable card) dresses the sprite - the old one drawn until the new is up
      if (_artFor && isRiding(player.transportMode) && _artFor !== artKey(player.transportMode)) loadArt(player.transportMode);
      if (art && ownRide && !ridePaused && !mwViewHides().horse && !mwViewSaddle()) {
        const ui = canvasOf();
        const own = freeRein.rect(ui, art, horseOffsetHeight());
        const tint = fpLightingOn() ? (renderer?.flatLightAt?.() ?? undefined) : undefined;
        if (own) {
          onUiScreen(renderer, ui, () => {
            renderer.drawScreenQuad(art.frames[freeRein.frameIndex()], own.rect, own.uv, tint);
            freeRein.drawWidget(ui, horseOffsetHeight());
          });
        }
        return r;
      }
      // COATS3D: on the Morrowind body's 3D horse, that horse is the one in first person - drawn here, in the sprite's
      // place (after the world, under the hands), and the sprite stands down
      if (isRiding(player.transportMode) && !ridePaused && !mwViewHides().horse && mwViewDrawSaddle(typeof canvas === 'function' ? canvas() : canvas)) return r;
      if (art && isRiding(player.transportMode) && !ridePaused && !mwViewHides().horse) {
        // ROAD-D D10: horseOffsetHeight (TransportManager.cs :304-309)
        // - the bar the LAST drawHud drew, lifted out from under the
        // mount. Docking is not asked here; DFU's horse arm never asks.
        const ui = canvasOf();
        const rect = ridingRect(ui, art, horseOffsetHeight());
        if (!enhanced && betterRidingViewOn()) Object.assign(rect, brvRect(ui, art));   // MB-U: Better Riding View's own rect
        const lift = enhanced ? liftForLook(rect, art, enhanced) : null;   // EnhancedRiding.OnGUI - the sprite rides the look
        // THE ROOM'S LIGHT ON THE
        // MOUNT. TransportManager.OnGUI (:285-318) draws the ridingTexture white, and so did this - a bright horse's neck
        // under a weapon NGC-I darkens, at night and in the dark. It takes the weapon's tint now (combat/weapon/weaponRig.js
        // fpTint): `flatLightAt` at the camera, under the same switch. The 3D horse (mwViewDrawSaddle, above) is drawn
        // in the world's own space and light, and needs none.
        const tint = fpLightingOn() ? (renderer?.flatLightAt?.() ?? undefined) : undefined;
        onUiScreen(renderer, ui, () => {   // drawn in the pillarbox
          renderer.drawScreenQuad(art.frames[r.frame], rect, undefined, tint);
          if (lift) drawNeckBand(lift, rect, art, r, tint);   // and the gap under it is filled
        });
      }
      return r;
    },
    /** OnGUI's averaged terrain angle, for the look's floor. */
    terrainAngle: () => _terrainAngle,
    freeRein,
  };
}
