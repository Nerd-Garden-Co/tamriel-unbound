// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the Shattered Hour's fight - the arena's reads drawn, the boss's count and the fight's word heard, the bodies, the fight's frame, the hall's word, the omen, the air, the banner, the presence and the compass (the world.js split, WORLD-SPLIT section 3).
// makeContestsSdFight(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { spawnedLocationCentreLocal } from '../../world/spawnedDungeons.js';
import { SD_BANNER_M, SD_COMPASS_M, sdAirWeight, sdBannerText, sdOmenSeen } from '../../systems/superDungeon/sdOmen.js';
import { SdOmenPassRenderer } from '../../render/superDungeon/sdOmenPass.js';
import { SD_SKY_STEPS } from '../../render/superDungeon/sdSky.js';
import { sdArenaGlowAt, SdArenaGlowRenderer, sdHourClockOf } from '../../render/superDungeon/sdArenaGlow.js';
import { sdHomeBeacon, SdStompWallRenderer, sdStompWalls } from '../../render/superDungeon/sdStompWall.js';
import { SdPillarPassRenderer } from '../../render/superDungeon/sdPillarPass.js';
import { sdPillarLookAt } from '../superDungeon/sdArenaWatch.js';
import { SD_HALO_GAIN } from '../../render/superDungeon/sdHalo.js';
import { SD_ARENA, dungeonToRealm as sdDungeonToRealm } from '../../net/superDungeon/sdBrain.js';
import { SD_HOME_RISE_MS, SD_HOME_SCALE } from '../superDungeon/sdEnd.js';
import { SD_RETURN_SIZE } from '../../world/superDungeon/sdDungeon.js';
import { drawGateBanner } from '../../ui/gate/gateBanner.js';
import { drawGateGround } from '../../ui/gate/gateGroundView.js';
import { drawGateMarksCard } from '../../ui/gate/gateMarksView.js';
import { sdGroundModel, sdPerilAt } from '../superDungeon/sdArenaRead.js';
import { sdMarksCardModel } from '../../ui/superDungeon/sdMarksView.js';
import { sdMarksOf } from '../../net/superDungeon/sdMarks.js';
import { drawSdTitleCard } from '../../ui/superDungeon/sdTitleCard.js';
import { titleCardModel } from '../../ui/gate/gateTitleCard.js';
import { remnantBarModel, sdBarNear } from '../../ui/superDungeon/sdRemnantBar.js';
import { drawGateBossBar } from '../../ui/gate/gateBossBar.js';
import { setMidScreenText } from '../../ui/midScreenText.js';
import { sampleKernel } from '../../world/terrain/terrainSampler.js';
import { forcePlayerDeath, playerEntity } from '../../characters/playerEntity.js';

export function makeContestsSdFight(cx) {
  const { BOSS_COUNT_FELL_TEXT, cam, gamePaused, heightAt, heightCell, player, playerTravelPixel, renderer, saveSoon, sdArenaHeld, sdBeamPassOf, sdHomeAge, sdHomeAt, sdReceiptsLeft, state, townTalk, walkMode, worldHeight } = cx;

  let _sdFightHeld = false, _sdBarUp = false, _sdGroundUp = false, _sdCardUp = false;   // the ground's rim and the Hour's card up
  let _sdMarksSince = null, _sdMarksUp = false;   // when I stepped into the Hour (its marks' card), and the card up

  /** SD-LOOK S7 (Super-Dungeons-Look.md section 9): THE ARENA'S READS, in the Hour's telegraph pass - its floor telling
   *  the clock's blows (render/superDungeon/sdArenaGlow.js), the Stomp's walls and, while it holds me, the hold's curtain
   *  (render/superDungeon/sdStompWall.js) - built once, lazily (a failure costs the reads, never the game), off the fight this page
   *  holds; and the sky's word for the same fight (`uClock`). Nothing made a frame. SD-LOOK S9: and the Steps' read - their
   *  ghosts where a Beat plate or my Crumble pin will return (scenes/superDungeon/sdSteps.js drawPass, the dungeon host's door).
   *  SD-LOOK S7: and the pillars' watch - their dials' hands on the Remnant, their lanterns, the Reset's dimming
   *  (render/superDungeon/sdPillarPass.js, scenes/superDungeon/sdArenaWatch.js). */
  let _sdGlowPass = null, _sdWallPass = null, _sdPillarPass = null, _sdReadsBroken = false;

  const _sdSkyClock = new Float32Array(4);
  const _sdBeacon = [{ x: 0, z: 0, r: 0, k: 0, h: 0, color: null, beacon: true }];   // S6: the way home's beacon, kept

  function drawSdArenaReads(proj, view, fog) {
    const ghosts = !!cx.modes?.dungeonCtx?.sdStepsDraw?.(proj, view, fog);   // S9: the Steps' ghosts, the fight or none
    if (!cx.sdFightLink || _sdReadsBroken || cx.modes?.sdRealmSlot?.() == null) return ghosts;
    if (!_sdGlowPass) {
      try { _sdGlowPass = new SdArenaGlowRenderer(renderer.gl); _sdWallPass = new SdStompWallRenderer(renderer.gl); _sdPillarPass = new SdPillarPassRenderer(renderer.gl); } catch (e) { _sdReadsBroken = true; console.warn('[sd] the arena\'s reads would not build', e?.message ?? e); return ghosts; }
    }
    const s = cx.sdFightLink.state(), t = cx.sdFightLink.now();
    let drew = _sdGlowPass.draw(proj, view, cx._sdArenaModel, sdArenaGlowAt(s, t, cx._sdGlowMemo), fog, renderer.lightingLane ? SD_SKY_STEPS.lane : SD_SKY_STEPS.classic);
    if (_sdPillarPass.draw(proj, view, sdPillarLookAt(s, t, cx._sdPillarLook, cx._sdGlowMemo), fog, renderer.lightingLane ? SD_SKY_STEPS.lane : SD_SKY_STEPS.classic, renderer.lightingLane ? SD_HALO_GAIN.lane : SD_HALO_GAIN.classic)) drew = true;   // S7: the pillars' watch
    const n = sdStompWalls(s, t, cx._sdWalls);
    if (n > 0 && _sdWallPass.draw(cx._sdWalls, n, proj, view, fog)) drew = true;
    if (sdArenaHeld() && _sdWallPass.draw(cx.SD_HELD_WALLS, 1, proj, view, fog)) drew = true;
    // S6: the column the way home assembles in, then its beacon over it, tall at first, then settled (in the
    // arena's frame, as the walls are)
    const home = s.fell ? sdHomeAt() : null;
    if (home) {
      const b = sdHomeBeacon(sdHomeAge() - SD_HOME_RISE_MS, _sdBeacon[0], SD_RETURN_SIZE.h * SD_HOME_SCALE);
      b.x = home[0] - cx._sdArenaModel[12]; b.z = home[2] - cx._sdArenaModel[14];
      if (_sdWallPass.draw(_sdBeacon, 1, proj, view, fog)) drew = true;
    }
    return drew || ghosts;
  }
  /** The sky's word for the fight this page holds (render/superDungeon/sdSky.js uClock), or none. */
  const sdSkyClockNow = () => (cx.sdFightLink ? sdHourClockOf(cx.sdFightLink.state(), cx.sdFightLink.now(), _sdSkyClock) : null);

  /** SD9e: the floor a press, a plaque and the ray ask of - the Hour's pool in the Hour, the court's anywhere else (the two
   *  are never stood in at once). */
  const floorPool = () => (cx.modes?.sdRealmSlot?.() != null ? cx.sdSpoilsPool : cx.spoilsPool);
  /** INT11/INT12: THE RELAY'S COUNT HAS FALLEN ME (`bd` - a gate's court's or the Hour's word, once its BOSS_BODY line
   *  enforces; net/bossBody.js): a death, the relay's word, whatever this machine's health says - the zone referee's own
   *  door (forcePlayerDeath: no death save, no AvoidDeath). Heard in the fight it came from alone (`inFight`). */
  function bossCountFell(inFight) {
    if (!inFight || !(playerEntity.health > 0)) return;
    setMidScreenText(BOSS_COUNT_FELL_TEXT);
    forcePlayerDeath(playerEntity);
  }
  function sdFightHeard(w) {
    const slot = cx.modes?.sdRealmSlot?.();
    if (w?.k === 'bd') { bossCountFell(slot != null); return; }   // INT12: the relay's count's fall of me - the Hour's one life
    if (!cx.sdFightLink || slot == null || (w.k === 'st' && w.s !== slot)) return;
    _sdFightHeld = true;
    cx.sdFightLink.word(w);
  }

  /** INT15: MY BODY, in my own word, while I fight alive in the Hour's fight that answered me - to a relay that counts it
   *  (net/bossBody.js bodySayer's pace). A frame step of its own beside the fight's. */
  const sdBodyFrame = () => {
    if (!cx.sdFightLink || cx.modes?.sdRealmSlot?.() == null || !cx.online?.bossOk) return;
    if (playerEntity.health > 0 && playerEntity.maxHealth > 0 && cx.sdFightLink.joined()) cx._sdSayBody(playerEntity.health / playerEntity.maxHealth, performance.now());
  };
  /** One online frame of the fight: forgotten out of the realm; its bar (ui/superDungeon/sdRemnantBar.js - the gate's, in brass) over
   *  the screen while I stand near the arena and its fight is one to fight, put away otherwise. */
  let _sdPassesWarm = false;
  const sdFightFrame = () => {
    if (!cx.sdFightLink) return;
    const inRealm = cx.modes?.sdRealmSlot?.() != null;
    if (!inRealm && cx._sdReceipts.size) sdReceiptsLeft();   // AUDIT SD: a receipt that never burst - its spoils into the pack
    // SD9e: whatever is still on the arena's floor into the pack - and AUDIT SD II (L5 F5): a checkpoint asked at once (the
    // Hour refuses every save, so what it gave stood on the device alone until the next one, two minutes on)
    if (!inRealm && _sdFightHeld) { cx.sdSpoilsBurst?.leave(); saveSoon.changed(); }
    if (!inRealm && _sdFightHeld) { cx.sdFightLink.leave(); cx.sdBlows?.leave(); cx.sdRemVoice?.leave(); cx.sdFx?.leave(); _sdFightHeld = false; }
    if (!inRealm) cx.sdFx?.away();   // AUDIT SD V (L5): the next arrival exhales, whatever was heard
    if (!inRealm) cx._sdHall = null;   // AUDIT SD II (L2 F17): the hall's word forgotten out of the realm - kept, the next visit to the slot's Hour turned its stones from stale places and chimed a Concord reached meanwhile
    // AUDIT SD III (V13): the fight's passes built as the Hour is first stood in - the beam, the sparks and the floor's
    // telegraph each compiled on its first use, a stall in the frame its first blow landed in
    if (inRealm && !_sdPassesWarm) { _sdPassesWarm = true; sdBeamPassOf(); cx.sdFx?.warm?.(renderer.gl); cx.sdBlows?.warm?.(); }
    if (inRealm) { try { cx.sdBlows?.frame(); } catch (e) { console.warn('[sd] blows', e?.message ?? e); } }   // its blows on me
    if (inRealm && playerEntity.health > 0) { try { cx.sdRemVoice?.frame(); } catch (e) { console.warn('[sd] voice', e?.message ?? e); } }   // SD14a: its body heard; AUDIT SD III (A5): never by the dead
    if (inRealm) { try { cx.sdFx?.frame(); } catch (e) { console.warn('[sd] fx', e?.message ?? e); } }   // SD16: its blows seen
    if (inRealm) { try { cx.sdSpoilsBurst?.frame(); } catch (e) { console.warn('[sd] spoils', e?.message ?? e); } }   // SD9e: its spoils, thrown and flying
    let bar = null, ground = null, card = null;
    if (inRealm) {
      const [x, , z] = sdDungeonToRealm(player.pos[0], player.pos[1], player.pos[2]);
      const s = cx.sdFightLink.state(), now = cx.sdFightLink.now();
      const near = sdBarNear(x, z);
      if (near) bar = remnantBarModel(s, now);
      // THE ARENA READ (scenes/superDungeon/sdArenaRead.js) - a blow still to land on my feet, and the burning brass under them,
      // on the gate's own rim and warning; the fight's turns on the Hour's own card
      const peril = playerEntity.health > 0 ? sdPerilAt(s, now, x - SD_ARENA.x, z - SD_ARENA.z, cam.yaw, !!cx.sdBlows?.over?.()) : null;   // AUDIT SD III (F8): over a pillar's top, the Hand's shade gone
      ground = sdGroundModel({ burning: !!cx.sdBlows?.burning?.(), el: cx.sdBlows?.burningEl?.() ?? null, now, peril });   // in its element
      const beat = cx.sdBeats.frame(s, now);   // framed wherever I stand, so a turn passed far off is never shown late
      // AUDIT SD IV (T1): the fight's turns on the card where its bar stands (L6 F15, its voice's law) - the wake, the
      // Dragon Break and the Last Moment stood over the Steps' jumps; its last minute and its fall are the whole Hour's
      card = beat && (near || beat.kind === 'last' || beat.kind === 'fell') ? titleCardModel(beat, now) : null;
    } else cx.sdBeats.leave();
    // THE HOUR'S MARKS (ui/superDungeon/sdMarksView.js) - its Ending and its omens on the gate's own card as I step into the Hour
    let marks = null;
    if (inRealm) {
      const nowMs = performance.now();
      if (_sdMarksSince === null && !cx.gateVeil?.busy) _sdMarksSince = nowMs;   // AUDIT SD III (T18): its nine seconds from the veil's opening - they ran out under it
      marks = _sdMarksSince === null ? null : sdMarksCardModel(cx.sdFightLink.state()?.mk ?? sdMarksOf(cx.modes?.sdRealmSlot?.() ?? null), { since: _sdMarksSince, now: nowMs });   // AUDIT SD III: guarded on the object - this runs above `var modes` (audit24 wave37's law)
    } else _sdMarksSince = null;
    const hidden = gamePaused() || !!townTalk.hudHidden || !!cx.gateVeil?.busy;   // AUDIT SD III (T18): the Hour's readouts under the veil as the court's are (scenes/gate/gateCourt.js)
    if (bar || _sdBarUp) { drawGateBossBar(bar, { hidden }); _sdBarUp = !!bar; }
    if (ground || _sdGroundUp) { drawGateGround(ground, { hidden }); _sdGroundUp = !!ground; }
    if (card || _sdCardUp) { drawSdTitleCard(card, { hidden }); _sdCardUp = !!card; }
    if (marks || _sdMarksUp) { drawGateMarksCard(marks, { hidden }); _sdMarksUp = !!marks; }   // SD18b
  };
  /** No online frame: the Remnant's bar put away. */
  const sdFightAway = () => {
    if (_sdBarUp) { drawGateBossBar(null); _sdBarUp = false; }
    if (_sdGroundUp) { drawGateGround(null); _sdGroundUp = false; }   // SD15
    if (_sdCardUp) { drawSdTitleCard(null); _sdCardUp = false; }
    if (_sdMarksUp) { drawGateMarksCard(null); _sdMarksUp = false; }   // SD18b
  };
  /** The hall's word for the realm I stand in, or null; and whether its Concord holds (the edge widens with it). */
  const sdHallWord = () => (cx._sdHall && cx._sdHall.s === cx.modes?.sdRealmSlot?.() ? cx._sdHall : null);
  const sdConcordHere = () => !!sdHallWord()?.ok && cx.modes?.dungeonCtx?.sdHallBridgeLaid?.() !== false;   // AUDIT SD V (L2): and its bridge drawn - the floor never stands under nothing
  /** SD2c: THE HOLLOW'S OMEN (render/superDungeon/sdOmenPass.js) - a column of brass-gold light over a Super dungeon's pixel from its
   *  rise to its end (sdHost omen: the record's own light), seen from SD_OMEN_PX map pixels round, outside alone. Its foot
   *  is the built ground under the Hollow's centre, or on a pixel not built yet the terrain sampler's own kernel there
   *  (GATE-SEEN's law, its own memo - a slot's pixel never moves). The pass is built the first time a column stands. */
  let _sdOmenPass;   // undefined until asked; null when it would not build
  const sdOmenPassOf = () => {
    if (_sdOmenPass === undefined) { try { _sdOmenPass = new SdOmenPassRenderer(renderer.gl); } catch (e) { console.warn('[sd] the omen could not be built', e); _sdOmenPass = null; } }
    return _sdOmenPass;
  };
  let _sdFoot = { key: '', local: 0 };
  const sdOmenNow = () => {
    const o = cx.sdHost?.omen();
    if (!o || (cx.modes?.mode ?? 'exterior') !== 'exterior') return null;
    const p = playerTravelPixel();
    const { site, loc, key } = o.hollow;
    if (!sdOmenSeen(site, p.x, p.y)) return null;
    const t = state.pixelTranslation(site.px, site.py);
    const [lx, lz] = spawnedLocationCentreLocal(loc);
    let y = heightAt(t[0] + lx, t[2] + lz);
    if (!Number.isFinite(y)) {
      if (_sdFoot.key !== key) { const k = cx.woods ? sampleKernel(cx.woods, site.px, site.py) : null; _sdFoot = { key, local: k ? k(lx / heightCell, lz / heightCell) * worldHeight : 0 }; }
      y = _sdFoot.local + t[1];
    }
    return { origin: [t[0] + lx, y, t[2] + lz], fade: o.light };
  };
  /** a standing Hollow's centre in THIS scene - `[x, z]` - or null (the compass's and the air's). */
  const sdHollowAt = (h) => { const t = state.pixelTranslation(h.site.px, h.site.py), [lx, lz] = spawnedLocationCentreLocal(h.loc); return [t[0] + lx, t[2] + lz]; };
  /** THE BRASS AIR (systems/superDungeon/sdOmen.js sdAirWeight) - by its column's light, the eye's distance and the hour; 0 with no
   *  Hollow standing, or anywhere but outside. */
  const sdAirNow = (eye, minuteNow) => {
    const o = cx.sdHost?.omen();
    if (!o?.hollow?.site || (cx.modes?.mode ?? 'exterior') !== 'exterior' || !eye) return 0;
    const [x, z] = sdHollowAt(o.hollow);
    return sdAirWeight(o.light, Math.hypot(eye[0] - x, eye[2] - z), minuteNow);
  };
  /** THE BANNER AT ITS DOOR (systems/superDungeon/sdOmen.js sdBannerText) and its marks on the gate's own card ('gate' mode) -
   *  within SD_BANNER_M of its centre while it stands; `{ text, card }` or null. */
  const sdBannerNow = () => {
    const h = cx.sdHost?.hollow(), rec = cx.sdHost?.record();
    if (!h?.site || !rec || rec.s !== h.s || !walkMode || !cx.playerSpawned || (cx.modes?.mode ?? 'exterior') !== 'exterior') return null;
    if (!['risen', 'found', 'fell'].includes(cx.sdHost.phase())) return null;
    const [x, z] = sdHollowAt(h), f = player.feetAt();
    if (Math.hypot(f[0] - x, f[2] - z) > SD_BANNER_M) return null;
    const t = Date.now() + cx._sharedOffsetMs;
    return { text: sdBannerText(h.loc?.name, rec, t), card: cx.sdHost.phase() === 'fell' ? null : sdMarksCardModel(sdMarksOf(h.s), { mode: 'gate' }) };
  };

  const presenceFrame = () => {
    const sb = cx.sdHost ? sdBannerNow() : null, hidden = gamePaused() || !!townTalk.hudHidden || !!cx.gateVeil?.busy;
    drawGateBanner(cx._gateBannerWish ?? sb?.text ?? null, { hidden, look: cx._gateBannerWish == null && sb ? 'brass' : 'gate' });   // AUDIT SD III (T3): an Abyss Dungeon's door in the Hour's brass
    drawGateMarksCard(cx._gateMarksWish ?? sb?.card ?? null, { hidden });
  };
  /** SD2c: the compass's mark - a found Hollow's centre, in THIS scene, while the player stands outside within
   *  SD_COMPASS_M of it (section 4's kilometre); before it is found it is a find, and nothing points at it. */
  const sdCompassMark = () => {
    const h = cx.sdHost?.mapMark() ? cx.sdHost.hollow() : null;
    if (!h?.site || (cx.modes?.mode ?? 'exterior') !== 'exterior') return null;
    const t = state.pixelTranslation(h.site.px, h.site.py);
    const [lx, lz] = spawnedLocationCentreLocal(h.loc);
    const at = [t[0] + lx, t[2] + lz];
    const f = player.feetAt();
    return Math.hypot(at[0] - f[0], at[1] - f[2]) <= SD_COMPASS_M ? at : null;
  };

  return { drawSdArenaReads, sdSkyClockNow, floorPool, bossCountFell, sdFightHeard, sdBodyFrame, sdFightFrame, sdFightAway, sdHallWord, sdConcordHere, sdOmenPassOf, sdOmenNow, sdAirNow, presenceFrame, sdCompassMark };
}
