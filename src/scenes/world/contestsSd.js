// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the Shattered Hour's realm - its voice, its skies and their passes, the realm's frame, the slots kept, the rift entered and the way home, the Hollow's door, the hall's word heard, the cast back (the world.js split, WORLD-SPLIT section 3).
// makeContestsSd(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { INTERIOR_SEASON } from '../../world/climateSwaps.js';
import { flashPlayerDamage } from '../../ui/damageFlash.js';
import { arenaHolds, isSdRealm, SD_REALM_TEXT } from '../../world/superDungeon/sdRealm.js';
import { SD_SKY_STEPS } from '../../render/superDungeon/sdSky.js';
import { SdRiftRenderer } from '../../render/superDungeon/sdRiftPass.js';
import { SdHaloRenderer } from '../../render/superDungeon/sdHalo.js';
import { SD_HALL_TEXT } from '../superDungeon/sdHall.js';
import { SD_CAST_BACK_LOSS } from '../../world/superDungeon/sdSteps.js';
import { SD_STEPS_TEXT } from '../superDungeon/sdSteps.js';
import { inOrreryHall, SD_ARENA, SD_FRAY_LASH, SD_TURN_WAIT_LINE, dungeonToRealm as sdDungeonToRealm, realmToDungeon as sdRealmToDungeon } from '../../net/superDungeon/sdBrain.js';
import { SD_REM_SINK_MS } from '../superDungeon/sdRemnant.js';
import { SD_HOME_SAY_MS, SD_HOME_TEXT } from '../superDungeon/sdEnd.js';
import { riftLook, SD_ENTERED_MAX, sdReturnStands, sdRiftCount, sdRiftWord } from '../../world/superDungeon/sdDungeon.js';
import { SdMotesRenderer } from '../../render/superDungeon/sdMotes.js';
import { SD_ENDINGS, sdEndingOf, sdMarksOf } from '../../net/superDungeon/sdMarks.js';
import { SdBeamRenderer } from '../../render/superDungeon/sdBeam.js';
import { sdBarNear } from '../../ui/superDungeon/sdRemnantBar.js';
import { SD_VOICE_RANK } from '../superDungeon/sdVoice.js';
import { clearOfPillars } from '../superDungeon/sdSpoils.js';
import { companionsWithYou } from '../../systems/companionSlots.js';
import { dungeonEntranceLanding, repositionFeetY } from '../../player/enterExit.js';
import { hurtPlayer, playerEntity } from '../../characters/playerEntity.js';
import { appStorage } from '../../systems/appStorage.js';
import { arriveOrStand, journeyStoodText } from '../../systems/travel/arrivalSafety.js';
import { hintTravel } from '../../net/travelHint.js';

export function makeContestsSd(cx) {
  const { _teleportToPixel, cam, collider, gamePaused, player, renderer, sdHollowDoorsOf, walkMode } = cx;

  /** SD9e: THE BRASS REMNANT'S SPOILS (systems/superDungeon/sdSpoils.js) - thrown on the arena's floor from where it fell
   *  (scenes/superDungeon/sdSpoils.js, the court's burst), under keys of their own; a spent receipt said to the hub as its slot, so no
   *  other tab or device gives it again. Made online or not, as the pools are: it keeps the crash's records a save clears. */
  /**
   * The Hour's voice (scenes/superDungeon/sdVoice.js): every line the arc says over the screen, each standing for its
   * length and none cut by a less urgent one: the fight's turns, then the floor's words, then the readouts.
   * `sdNearArena`: the fight's lines are said to whoever stands near its arena (the Steps heard the Dragon Break and
   * the End, which never touch them). Covered while a window is up over the label: hud.js ticks DFU's label only with
   * no window up (the dungeon slot's), and a window that stops the game draws no HUD at all; the voice ran on under
   * it, the lines it passed written over the hidden one.
   */
  const sdVoiceCovered = () => !!cx.modes?.dungeonCtx?.overlayWindow?.() || !!cx.modes?.dungeonCtx?.uiOverlayActive;

  const sdSay = (t, rank = SD_VOICE_RANK.turn, key = null) => { cx.sdVoice.say(t, rank, key); return true; };
  const sdNearArena = () => {
    if (cx.modes?.sdRealmSlot?.() == null) return false;
    const [x, , z] = sdDungeonToRealm(player.pos[0], player.pos[1], player.pos[2]);
    return sdBarNear(x, z);
  };
  let _sdVoiceIn = false;
  /** One frame of the voice - and what waits for the Hour let go as it is left (a readout of a collapse I am out of; its
   *  turns, the way out's words among them, still said - AUDIT SD III, H5). */
  const sdVoiceFrame = () => {
    const inHour = cx.modes?.sdRealmSlot?.() != null;
    if (_sdVoiceIn && !inHour) cx.sdVoice.leave();
    _sdVoiceIn = inHour;
    cx.sdVoice.frame();
  };

  /** AUDIT SD IV (F39): the Hollow host's scan, a row an ask - the rest the idle warm's (`warmScan`, AUDIT WB C7's
   *  slices): unbudgeted, the first frame after the hub's word paid the whole scan's remainder, and the warm never ran. A
   *  row an ask still gets there on a page with no idle callback (warmGateScan asks for one). */
  const _sdScanRow = () => false;

  /** the Rift's pass and the halos (render/superDungeon/sdRiftPass.js, render/superDungeon/sdHalo.js) - made the first time a Super dungeon's
   *  end is drawn, null where a context cannot (its meshes stand regardless). */
  let _sdRiftPass, _sdHaloPass;
  const sdRiftPassOf = () => {
    if (_sdRiftPass === undefined) { try { _sdRiftPass = new SdRiftRenderer(renderer.gl); } catch (e) { console.warn('[sd] the Rift\'s window could not be built', e); _sdRiftPass = null; } }
    return _sdRiftPass;
  };
  const sdHaloPassOf = () => {
    if (_sdHaloPass === undefined) { try { _sdHaloPass = new SdHaloRenderer(renderer.gl); } catch (e) { console.warn('[sd] the halos could not be built', e); _sdHaloPass = null; } }
    return _sdHaloPass;
  };
  /** the Hour's sky's look - the pixel law's steps on this lane; in the Hour, its Hollow's own Ending burning in
   *  its light on the face (a Hollow's: its marks by its slot). */
  const sdSkyLookNow = () => {
    // AUDIT SD V (P4): one kept record, made again only as the slot or the lane changes (it was made, and the Ending
    // found, every frame)
    const s = cx.modes?.sdRealmSlot?.() ?? cx.modes?.dungeonLocation?.sdSlot ?? null, lane = !!renderer.lightingLane;
    if (s !== _sdSkyLookFor || lane !== _sdSkyLookLane) {
      _sdSkyLookFor = s; _sdSkyLookLane = lane;
      const E = s == null ? null : sdEndingOf(sdMarksOf(s));
      _sdSkyLook.steps = lane ? SD_SKY_STEPS.lane : SD_SKY_STEPS.classic; _sdSkyLook.ending = E?.light ?? null; _sdSkyLook.endingIdx = E ? SD_ENDINGS.indexOf(E) : -1;
    }
    return _sdSkyLook;
  };
  const _sdSkyLook = { steps: 0, ending: null, endingIdx: -1 };
  let _sdSkyLookFor, _sdSkyLookLane = null;

  /** the Hour-Hand's beam (render/superDungeon/sdBeam.js) - made the first time one sweeps, null where a context cannot. */
  let _sdBeamPass;
  const sdBeamPassOf = () => {
    if (_sdBeamPass === undefined) { try { _sdBeamPass = new SdBeamRenderer(renderer.gl); } catch (e) { console.warn('[sd] the Hour-Hand\'s beam could not be built', e); _sdBeamPass = null; } }
    return _sdBeamPass;
  };
  /** the Hour's motes (render/superDungeon/sdMotes.js) - made the first time the Hour is drawn, null where a context cannot. */
  let _sdMotesPass;
  const sdMotesPassOf = () => {
    if (_sdMotesPass === undefined) { try { _sdMotesPass = new SdMotesRenderer(renderer.gl); } catch (e) { console.warn('[sd] the Hour\'s motes could not be built', e); _sdMotesPass = null; } }
    return _sdMotesPass;
  };
  /** SD2b: the Hollow stood or taken down, its find, its lines. SD2d: called from the online frame, above the modal
   *  return, in every mode - a Hollow's end reaches a player standing inside it. It stood in the exterior's half of the
   *  frame, which the dungeon's frame never reaches: underground nothing moved the Hollow on. */
  const sdFrame = () => { try { cx.sdHost?.frame(); } catch (e) { console.warn('[sd] host', e?.message ?? e); } sdRealmFrame(); sdAloneFrame(); cx.sdFightFrame(); cx.sdBodyFrame(); sdVoiceFrame(); };   // INT15: and my body, said
  /**
   * Out of an Hour that will not have me: its room's hello refused for good (the Rift's own words: the Hour full, or
   * closed) or its socket replaced. Cast out before the Hollow's door (the mode machine's own exit, where the realm's
   * way out lands) with the relay's words, once, as the court casts out (ejectFromCourt), never left standing in a
   * room nobody else can reach. A player dead there is the death's.
   */
  let _sdOut = false;
  const sdRealmFrame = () => {
    if (cx.modes?.sdRealmSlot?.() == null) { _sdOut = false; return; }
    if (_sdOut || !cx.online?.terminal || !(playerEntity.health > 0) || cx.modes?.deathUp?.()) return;
    _sdOut = true;
    cx.gateVeil?.flash('hourCast');   // AUDIT SD II (L6 F8): out of the Hour in its own veil - forced, its face shattered
    if (cx.modes?.unstuck?.()) sdSay(/^The Hour /.test(cx.online.error ?? '') ? cx.online.error : SD_REALM_TEXT.lost);
  };
  /**
   * No companion stands in the Shattered Hour (companionPlace answers none there, as in a gate's court), and a player
   * who steps through the Rift with any at their side is told so, once each time they step in, when the step's veil
   * has opened over the Hour; owed again once they are out.
   */
  let _sdAloneSaid = false;
  const sdAloneFrame = () => {
    if (cx.modes?.sdRealmSlot?.() == null) { _sdAloneSaid = false; return; }
    if (_sdAloneSaid || cx.modes?.transitioning || cx.gateVeil?.busy || gamePaused()) return;
    _sdAloneSaid = true;
    if (companionsWithYou() > 0) sdSay(SD_REALM_TEXT.noCompanions);
  };
  /**
   * A Super dungeon's end, for the dungeon host (through the mode machine): the Rift's own word off the hub's record
   * for the Hollow's slot `s` (null: step through), whether the Return still stands (until the boss falls), and the
   * realm's door (the step through to the Shattered Hour, taken under the veil). Null offline, since no Hollow stands
   * there.
   */
  /**
   * A set of Hollows' slots kept on the device under `key`, its last SD_ENTERED_MAX (a store that refuses: the
   * session's). It is one account's: under the signed-in account's own key (`<key>:<id>`; with none, the device's, as
   * it was), as the realm keeps its dead by the token's account (SD_NO_FALLEN), because one account's death refused
   * another on the same device a Hollow its realm would admit. And it is read as it is asked: a second tab's write is
   * merged, never written over (each tab wrote its own boot-time copy back over the other's). A read the store has
   * not changed is not parsed again.
   */
  const sdSlotsKept = (key) => {
    const read = new Map(), own = new Map();   // per key: the store's last read ({ raw, set }), and this session's own adds
    const keyNow = () => { const me = cx._accountSds.me(); return me ? `${key}:${me}` : key; };
    const stored = (k) => {
      let raw = null;
      try { raw = appStorage()?.getItem?.(k) ?? null; } catch { raw = null; }
      let r = read.get(k);
      if (!r || r.raw !== raw) {
        let list = [];
        try { const v = JSON.parse(raw ?? '[]'); if (Array.isArray(v)) list = v.filter(Number.isSafeInteger); } catch { list = []; }
        r = { raw, set: new Set(list) };
        read.set(k, r);
      }
      return r.set;
    };
    return {
      has: (s) => { const k = keyNow(); return stored(k).has(s) || !!own.get(k)?.has(s); },
      add: (s) => {
        const k = keyNow();
        if (!own.has(k)) own.set(k, new Set());
        own.get(k).add(s);
        const now = stored(k);
        if (now.has(s)) return;
        try { appStorage()?.setItem?.(k, JSON.stringify([...now, s].slice(-SD_ENTERED_MAX))); } catch { /* this session's memory holds it */ }
      },
    };
  };

  const sdRiftOf = (s) => {
    if (!cx.sdHost) return null;
    const rec = cx.sdHost.record(), now = Date.now() + cx._sharedOffsetMs;
    const seen = { entered: cx._sdEntered.has(s), fallen: cx._sdFallen.has(s) };
    return { word: sdRiftWord(rec, s, now, seen), returns: sdReturnStands(rec, s, now), count: sdRiftCount(rec, s, now), look: riftLook(rec, s, now, seen), enter: () => sdEnterRealm(s) };   // AUDIT SD II (L6 F5): and its count; and its look - its state, read off the same record
  };
  /** AUDIT SD V (P1): the Rift's look alone, every frame it is drawn - none of the word, the count or the step's door
   *  sdRiftOf makes (it was made four times a frame for the look, ~2.4 KB); its `seen` kept. */
  const _sdSeen = { entered: false, fallen: false };
  const sdRiftLookOf = (s) => {
    if (!cx.sdHost) return null;
    _sdSeen.entered = cx._sdEntered.has(s); _sdSeen.fallen = cx._sdFallen.has(s);
    return riftLook(cx.sdHost.record(), s, Date.now() + cx._sharedOffsetMs, _sdSeen);
  };
  /**
   * Where the Hour's veil closes: the Rift's window (or the Return's) on the screen each frame it is drawn, in screen
   * radii (the corners at 1 - render/superDungeon/sdVeil.js uCentre), handed to the veil (ui/gate/gateVeil.js aim):
   * its blades pivot on it. With no allocation: the model's place through the view and the projection, by hand.
   */
  function sdVeilAim(proj, view, m) {
    if (!m || !cx.gateVeil) return;
    const x = m[12], y = m[13], z = m[14];
    const vx = view[0] * x + view[4] * y + view[8] * z + view[12], vy = view[1] * x + view[5] * y + view[9] * z + view[13];
    const vz = view[2] * x + view[6] * y + view[10] * z + view[14], vw = view[3] * x + view[7] * y + view[11] * z + view[15];
    const cw = proj[3] * vx + proj[7] * vy + proj[11] * vz + proj[15] * vw;
    if (!(cw > 1e-3)) return;   // behind the eye: the veil closes on the screen's middle
    const W = renderer.gl.drawingBufferWidth, H = renderer.gl.drawingBufferHeight, d = Math.hypot(W, H) || 1;
    cx.gateVeil.aim?.(((proj[0] * vx + proj[4] * vy + proj[8] * vz + proj[12] * vw) / cw) * (W / d), ((proj[1] * vx + proj[5] * vy + proj[9] * vz + proj[13] * vw) / cw) * (H / d));
  }
  /**
   * Through the Rift: out of the Hollow and into the Shattered Hour, under the veil (scenes/worldModes.js
   * stepThroughFire). The Hollow is left as a teleport leaves a dungeon, the player at its pixel outside (the staff
   * teleport's way: the street streamed under them, so the way out of the Hour has a door to land before) and stood
   * before that door, then the realm built and entered (enterSdRealm), its room the relay's `sd:<s>`, whose hello
   * asks the Rift's law again. The Rift's word is asked once more under the veil, since the Hour can close while it
   * does. Answers whether the step began; null while another step is under way (the way back's landing, still under
   * its veil): not refused, not yet. The step used to refuse it in silence and its walk-in was spent.
   */
  function sdEnterRealm(s) {
    const h = cx.sdHost?.hollow();
    if (!h || h.s !== s || !h.site || !cx.modes?.stepThroughFire) return false;   // AUDIT SD II (L1): a Hollow known by another slot's memo carries no site
    if (cx.modes?.stepping) return null;   // audit24 wave37's law: guarded on the object (this runs above `var modes`)
    const hollow = { key: h.key, px: h.site.px, py: h.site.py, name: h.loc.name };
    const site = { climateBase: h.loc.climate?.climateType ?? 2, season: INTERIOR_SEASON, climate: h.loc.climate, regionIndex: h.loc.regionIndex ?? -1, regionName: h.loc.regionName ?? '' };
    cx.modes?.stepThroughFire(async () => {
      if ((cx.modes?.mode ?? 'exterior') !== 'dungeon' || !(playerEntity.health > 0)) return false;
      const word = sdRiftOf(s)?.word;
      if (word) { sdSay(word); return false; }
      cx.modes?.forceExitToExterior();
      hintTravel('SYSTEM', { x: hollow.px, y: hollow.py });   // the Hour's own step out of its Hollow: the realm logs it as a feature's jump
      if (!await arriveOrStand(() => _teleportToPixel(hollow.px, hollow.py))) { sdSay(journeyStoodText()); return false; }   // out of the Hollow with no way back in: set down by its pixel's edge, the step not taken
      standBeforeHollowDoor(hollow.key);   // AUDIT SD IV (F40): before its door, never its pixel's middle
      // AUDIT SD II (L1 F3): its word asked again after the walk - the end may have overtaken the step (outside, before its door)
      const late = sdRiftOf(s)?.word;
      if (late) { sdSay(late); return false; }
      if (await cx.modes?.enterSdRealm?.({ s, hollow, site })) { cx._sdEntered.add(s); return true; }   // AUDIT SD: through - its Rift admits me again in its collapse
      sdSay(SD_REALM_TEXT.lost);   // the realm would not build: outside, before the Hollow's door
      return false;
    }, 'hourIn');   // AUDIT SD II (L6 F8): through the Hour's own veil - SD-LOOK: its blades closing on the Rift
    return true;
  }
  /**
   * Before the Hollow's door, outside, after a step out to its pixel (into the Hour, or back when its door would not
   * open): the mode machine's own landing for it (exitDungeonNow's, off the same doors), so a step refused there, a
   * realm that would not build and the way out's `from` stand on the street. The pixel's middle is where the Hollow
   * stands (spawnedLocationCentreLocal), its keep's roof, which the guard never asked. Answers whether it stood me.
   */
  function standBeforeHollowDoor(key) {
    const at = walkMode ? dungeonEntranceLanding(sdHollowDoorsOf({ key })) : null;
    if (!at) return false;
    player.spawn(at.pos[0], repositionFeetY(collider.heightAt(at.pos[0], at.pos[2]), at.pos[1]), at.pos[2]);
    cx.playerSpawned = true;
    cam.yaw = Math.atan2(at.normal[0], at.normal[2]); cam.pitch = 0;
    cam.pos = player.eyeAt();
    return true;
  }
  /** (Super-Dungeons.md section 11's collapse): WHERE THE WAY HOME STANDS - where the Remnant fell, once its body has
   *  sunk (scenes/superDungeon/sdRemnant.js SD_REM_SINK_MS), on the arena's floor, for as long as the fight this page holds says it
   *  fell - one place a fall; null otherwise (the dungeon host takes it down). */
  let _sdHome = null;
  const sdHomeAt = () => {
    const s = cx.sdFightLink?.state();
    if (!s?.fell || cx.sdFightLink.now() < s.fell.at + SD_REM_SINK_MS) return null;
    // AUDIT SD: one place a FALL (its instant - a fight's number begins again in every Hollow's Hour), clear of the pillars
    if (_sdHome?.fell !== s.fell.at) {
      const [x, z] = clearOfPillars(s.rem.x, s.rem.z);
      _sdHome = { fell: s.fell.at, at: sdRealmToDungeon(SD_ARENA.x + x, 0, SD_ARENA.z + z) };
      if (sdHomeAge() < SD_HOME_SAY_MS) sdSay(SD_HOME_TEXT.rises);   // AUDIT SD II (L6 F16): said as it rises, never long after
    }
    return _sdHome.at;
  };
  /** AUDIT SD II (L6 F16): how long ago the way home began to rise (ms, the fight's clock) - its rise drawn from it
   *  (scenes/superDungeon/sdEnd.js standReturn); null while the fight this page holds has not fallen. */
  const sdHomeAge = () => {
    const s = cx.sdFightLink?.state();
    return s?.fell ? cx.sdFightLink.now() - (s.fell.at + SD_REM_SINK_MS) : null;
  };
  /** AUDIT SD III (F2): whether the arena holds me now - joined to its living fight and standing inside its rim. */
  const sdArenaHeld = () => {
    if (!cx.sdFightLink?.joined?.()) return false;
    const [x, , z] = sdDungeonToRealm(player.pos[0], player.pos[1], player.pos[2]);
    return arenaHolds(true, x, z);
  };
  /** THE WAY HOME, walked into or pressed - out of the Hour under the veil, before the Hollow's door outside (the
   *  mode machine's own exit: the realm's way out lands there, as its end casts a player out), the floor's spoils
   *  gathered as the Hour is left. Answers whether it carried me. */
  function sdWayHome() {
    if (!isSdRealm(cx.modes?.dungeonLocation) || !(playerEntity.health > 0) || cx.modes?.deathUp?.()) return false;
    cx.gateVeil?.flash('hourHome');   // SD-LOOK: the way home's veil - its crack mended
    if (!cx.modes?.unstuck?.()) return false;
    sdSay(SD_HOME_TEXT.taken);
    return true;
  }
  /** SD5a: BACK THROUGH THE RIFT - out of the Hour and into its Hollow, beside its Rift, under the veil: the realm left,
   *  the player at the Hollow's pixel outside, the Hollow entered by its own door (startInDungeon - the door at this
   *  pixel) and stood beside its Rift (the Return's place - dungeonContext.js sdRiftLanding). A Hollow gone meanwhile:
   *  outside, at its pixel; a door that would not open: before it (AUDIT SD IV F40). AUDIT SD III (H6): null while
   *  another step is under way. */
  function sdWayBack() {
    const loc = cx.modes?.dungeonLocation;
    if (!isSdRealm(loc) || !cx.modes?.stepThroughFire) return false;
    if (cx.modes?.stepping) return null;
    const back = loc.sdHollow;
    cx.modes?.stepThroughFire(async () => {
      if (!isSdRealm(cx.modes?.dungeonLocation) || !(playerEntity.health > 0)) return false;
      cx.modes?.forceExitToExterior();
      if (!back) return true;
      hintTravel('SYSTEM', { x: back.px, y: back.py });   // out of the Hour to its Hollow: the realm logs it as a feature's jump
      if (!await arriveOrStand(() => _teleportToPixel(back.px, back.py))) { sdSay(journeyStoodText()); return true; }   // out of the Hour with no way back: set down by the Hollow's edge
      if (cx.sdHost?.hollow()?.key !== back.key) return true;   // its end overtook the step: outside, where it stood
      if (!(await cx.modes?.startInDungeon?.())) { standBeforeHollowDoor(back.key); return true; }   // AUDIT SD IV (F40): before its door
      const at = cx.modes?.dungeonCtx?.sdRiftLanding?.();
      if (at) cx.modes?.setPlayerLocalPosition?.(at);
      return true;
    }, 'hourBack');   // AUDIT SD II (L6 F8) - in silver, its face still cracked
    return true;
  }

  function sdHallHeard(w) {
    cx._sdHall = w;
    if (cx.modes?.sdRealmSlot?.() !== w.s) return;
    if (w.w === 1) { sdSay(SD_TURN_WAIT_LINE); return; }
    if (w.x !== 1) return;
    const [x, , z] = sdDungeonToRealm(player.pos[0], player.pos[1], player.pos[2]);
    if (playerEntity.health > 0 && inOrreryHall(x, z) && !!cx.online?.id && (w.ls ?? []).includes(cx.online.id)) {
      const dmg = Math.max(1, Math.round((playerEntity.maxHealth ?? 0) * SD_FRAY_LASH));
      hurtPlayer(playerEntity, dmg, { bypassShield: true, spare: () => {} });   // AUDIT SD III (F10): it leaves me at one, never dead - one life a Hollow
      flashPlayerDamage(dmg);
    }
    sdSay(SD_HALL_TEXT.snap);
  }
  /** THE HOUR CASTS ME BACK (the mode machine has stood me on my span's checkpoint - scenes/superDungeon/sdSteps.js): what the
   *  void costs, a share of my health no shield takes, and the line. */
  function sdCastBack() {
    if (playerEntity.health > 0) {
      const dmg = Math.max(1, Math.round((playerEntity.maxHealth ?? 0) * SD_CAST_BACK_LOSS));
      hurtPlayer(playerEntity, dmg, { bypassShield: true, spare: () => {} });   // AUDIT SD III (F10): a setback, never a death - one life a Hollow
      flashPlayerDamage(dmg);
    }
    sdSay(SD_STEPS_TEXT.cast);
  }

  return { sdVoiceCovered, sdSay, sdNearArena, _sdScanRow, sdRiftPassOf, sdHaloPassOf, sdSkyLookNow, sdBeamPassOf, sdMotesPassOf, sdFrame, sdSlotsKept, sdRiftOf, sdRiftLookOf, sdVeilAim, sdHomeAt, sdHomeAge, sdArenaHeld, sdWayHome, sdWayBack, sdHallHeard, sdCastBack };
}
