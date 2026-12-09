// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the respawns - a quest's site, the Veil's port, the Resurrect, the court cast out, the classic and the Legacy deaths, the online rise (the world.js split, WORLD-SPLIT section 3).
// makeTravelDeath(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { RESURRECT_HEALTH_PCT, RESURRECT_TEXT } from '../../systems/resurrect.js';
import { forgetLastSlew, revenantTakes } from '../../systems/revenant/revenant.js';
import { endPlayerFights } from '../../systems/harmMark.js';
import { longitudeLatitudeToMapPixel } from '../../formats/mapsFile.js';
import { ActionTextBox } from '../../ui/actionText.js';
import { liveStat } from '../../systems/statMods.js';
import { skillValue, SKILLS } from '../../systems/skills.js';
import { inEther, islesNear, veilhaven } from '../../world/ethericSea.js';
import { COURT_TEXT, gateLandingFor } from '../../world/gate/gateArena.js';
import { nearestSafeLocation, nearestSafeLocationAnywhere, respawnFlavorText, reviveForPlay } from '../../systems/deathRespawn.js';
import { setMidScreenText } from '../../ui/midScreenText.js';
import { DeathScreen } from '../../ui/deathScreen.js';
import { REPOSITION } from '../../systems/ship.js';
import { applyDeathPenalty, deathPenaltyText, statedDeathLoss, stateDeathLoss } from '../../systems/deathPenalty.js';
import { LEGACY_TEXT } from '../legacyHost.js';
import { createKinOverlay, createSuccessionOverlay, successionOpen } from '../../ui/legacy/legacyDoor.js';
import { getInt } from '../../systems/settings/settings.js';
import { endRunToTitleMenu, exitToTitleMenu } from '../shared.js';
import { playerEntity, surfacePlayer } from '../../characters/playerEntity.js';
import { wildDeath } from '../../systems/wild/wildZone.js';
import { setLootMarksLive } from '../lootLines.js';
import { houseWord } from '../../systems/legacy/houseName.js';
import { CRIMES, setCrimeCommitted } from '../../systems/court.js';
import { currentWeather, weatherRespawn } from '../../systems/weather/weatherSim.js';
import { releaseUnloadGuard } from '../../systems/unloadGuard.js';
import { arriveOrStand, journeyStoodText } from '../../systems/travel/arrivalSafety.js';
import { livingRegardDay } from './living.js';
import { legacyIdentity } from './legacyBook.js';
import { hintTravel } from '../../net/travelHint.js';

export function makeTravelDeath(cx) {
  const { _teleportToPixel, _townOfMapId, applyWeather, arrestFlow, cam, climateAt, etherSea, fieldXZ, hccRuntimeOn, heightAt, livingRegardOf, maps, ohTeleportToWorld, player, playerTicker, playerTravelPixel, renderer, state, townTalk, weatherOverride } = cx;

  async function _respawnAtSite(loc) {
    cx.modes?.forceExitToExterior();
    const px = longitudeLatitudeToMapPixel(loc.mapTableData.longitude, loc.mapTableData.latitude);
    hintTravel('SYSTEM', px);   // a quest's site the player may never have walked: the realm logs the jump as a feature's, never a bare resync
    if (!await arriveOrStand(() => _teleportToPixel(px.x, px.y))) { townTalk.say(journeyStoodText()); cx.ohAbyss?.onRespawnerComplete(); surfacePlayer(); return; }   // outside, as the respawner's all-else-fails arm
    // PlayerEnterExit_OnRespawnerComplete (WeatherManager.cs:514-522) belongs to the respawner alone: quest teleports
    // and respawns, not fast travel (OnInitWorld's array slot) and not quickload (the restored weather stands).
    if (!weatherOverride && weatherRespawn(Math.floor(playerTicker.classicMinutes), maps.getClimateIndex(px.x, px.y), Math.random, fieldXZ(), climateAt)) {   // the field's word at the destination on the lane
      applyWeather(currentWeather());
    }
    // insideDungeon TRUE always (TeleportPc.cs:116) - never a site-type
    // dispatch; the entrance failing IS the exterior fallback.
    const entered = await cx.modes?.startInDungeon();
    if (!entered) console.warn('[quest] respawn: no dungeon entrance at site - exterior landing (the C# fallback arm)');
    cx.ohAbyss?.onRespawnerComplete();   // OH-D: RaiseOnRespawnerCompleteEvent, the Respawner's last
    surfacePlayer();
  }

  // V2e: DeployFullBlownVampirism's cemetery transfer (:164-175) -
  // GetRandomCemetery over the CURRENT region's mapTable, then the
  // same pixel arrival fast travel takes (_teleportToPixel re-inits
  // the streamer; _lastEncMinutes is the PreventEnemySpawns parity -
  // "intentionally not spawning enemies, for this time the PLAYER is
  // the monster"). DFU's RespawnPlayer lands the player INSIDE the
  // cemetery crypt (insideDungeon true): CRUX1 gave the port the
  // door-less dungeon start (StartDungeonInterior(location), through
  // modes.startInDungeon's dungeonStartSite arm), so the vampire wakes
  // in the crypt now, as recorded before as a divergence. Off the
  // tick's frame like the videos.
  // V4: FROM ANY CONTEXT. RespawnPlayer destroys whatever the
  // player stands in before it moves the world (PlayerEnterExit.cs
  // :430-556), so a vampire who turns in a shop, a tavern bed or a
  // dungeon still wakes in the crypt. This arm used to refuse every mode
  // but the exterior - and the turn most often comes in a rented bed. The
  // port's own composer is _respawnAtSite's (above): force the exterior,
  // then arrive. The region is read FIRST, where the player stood
  // (GetRandomCemetery's CurrentRegionIndex, :196), and the dungeon this
  // host mounts carries this same arm (worldModes' buildDungeonContext
  // opts), so a dungeon's registration no longer drops it.
  /** AUDIT CAPTAIN'S SEA P4: where a death past the Veil rises - the nearest port isle's town within ETHER_RISE_PX, else
   *  Veilhaven: the Bay's temples are a crossing away. */
  const ETHER_RISE_PX = 60;
  const etherRisePort = (x, y) => islesNear(x, y, ETHER_RISE_PX).find((i) => i.kind === 'port') ?? veilhaven();

  /**
   * The online death's reset, in place of endRunToTitleMenu.
   * Classic single-player death is "you die, you load a save"; online the rest of the party is still playing, and
   * ending the run, or loading a save that unwinds everyone's progress, is the wrong cost for one death in co-op. So
   * the same death sequence plays (the sink, the fade, the sound) and then, instead of the video and the title menu,
   * the player wakes at the nearest fitting safe point with a fraction of their health back and a line saying so.
   * Died in a dungeon: the door out is the same pixel the player is already on (a dungeon moves nothing on the map,
   * only what is drawn over it), so this is `transferToCemeteryArm`'s own exterior-forcing pattern with no location
   * lookup at all: exit to the surface, land on the door.
   * Died outdoors or in a town: `nearestSafeLocation` picks whichever of a temple, a town or a graveyard is closest,
   * over the same region-mapTable search the cemetery transfer already makes.
   * Either way: half health back (systems/deathRespawn.js), a flavour line in the death screen's place, and play
   * continues, with no video, no title menu, no save to load.
   */
  /** RESURRECT1: RISEN WHERE I FELL - a party member's Resurrect. The heal first (NGC-D3's order), then the screen
   *  closed in place with no exit and no teleport; the next frame rejoins the room from right here. */
  function resurrectInPlace(rez) {
    if (cx._respawning) return;
    cx.wildGhostEnd();   // WILD1: a body raised in the open zone - its offer over (what it dropped stays dropped), its cell let go to be joined again
    cx._rezSeen = null;
    cx._deadMark = null; cx._partyComposedAt = -Infinity;   // my body is gone - my party pose says so at once
    reviveForPlay(playerEntity, { force: true });
    forgetLastSlew();   // AUDIT FEUD (RVN8): no respawn - its killer takes nothing, now or at a later death
    playerEntity.health = Math.max(1, Math.round((playerEntity.maxHealth ?? playerEntity.health) * RESURRECT_HEALTH_PCT / 100));
    player.stopAutorun();   // AUDIT 27h S2: SEA-RISE's law for every rise - a drowned autorunner raised on the seabed walked on
    cx._deathWasOnline = null;
    const spared = statedDeathLoss() ?? 0;
    stateDeathLoss(null);   // AUDIT 28 B5: a rescue is no respawn - the screen's loss is withdrawn, and said so
    closeDeathScreen();
    townTalk.say(RESURRECT_TEXT.raised(rez.name));
    if (spared > 0) townTalk.say(RESURRECT_TEXT.spared(spared));
  }
  /** the street's slot down through each window's own close, the top first and then each it was laid over -
   *  never the death screen (closeDeathScreen's) - and, under ANY death screen (the street's, a building's, a dungeon's),
   *  every window waiting beneath it disposed uncalled. A building's or a dungeon's windows over the slot are their mode's
   *  (forceExitToExterior's); a load reaches those only from the pause, which opens over none. Bounded: a close that
   *  keeps opening a successor stops at 16. */
  function closeWindowsForLoad() {
    for (let n = 0; n < 16 && townTalk.overlay && !(townTalk.overlay instanceof DeathScreen); n++) townTalk.closeOverlay();
    // and what waits BENEATH the death screen - a window a box covered when the death took the top, a
    // box pushed while it stands (holdsTop) - goes uncalled: closeDeathScreen uncovered it over the loaded game. The
    // modes drain their own (a building's stack, a dungeon's - worldModes.js discardBeneathDeath)
    if (townTalk.overlay instanceof DeathScreen) townTalk.discardBeneath(townTalk.overlay);
    cx.modes?.discardBeneathDeath?.();
  }
  /** AUDIT RISE-REST F1: CLOSE WHICHEVER DEATH SCREEN IS UP - townTalk's slot (a death outdoors) or the mode's own (a
   *  building's, a dungeon's: modes.clearDeath), the fall's pitch handed back either way. The Resurrect's close and a
   *  respawn that threw share it: the respawn's catch knew townTalk's slot alone, so a death in a building or a
   *  dungeon whose rise threw before (or inside) forceExitToExterior kept its screen, its one reset spent. */
  function closeDeathScreen() {
    const ov = townTalk.overlay;
    if (ov instanceof DeathScreen) { ov.restoreView(); townTalk.closeOverlay(ov); }
    else cx.modes?.clearDeath?.();
  }
  /** WB3b: the player stood before the gate outside, turned away from it (world/gate/gateArena.js gateLandingFor) - the way
   *  home's landing, for a death cast out of the court and a court that came apart. False off the built ground. */
  function landBeforeGate(g) {
    const l = gateLandingFor(g, { pixelTranslation: (px, py) => state.pixelTranslation(px, py), heightAt: (x, z) => heightAt(x, z) });
    if (!l) return false;
    player.spawn(l.pos[0], l.pos[1] + 0.15, l.pos[2]);
    cam.yaw = Math.atan2(l.normal[0], l.normal[2]); cam.pitch = 0;
    cam.pos = player.eyeAt();
    return true;
  }
  /** WB3b: out of the court by force - its gate's day is over, or online is gone (the court is online's alone) - landed
   *  before its gate, its state forgotten, the reason said. */
  function ejectFromCourt(words) {
    const g = cx.modes?.gateArenaGate?.() ?? null;
    if (!g) return;
    // AUDIT WB B1: a player dead in the court when it is taken from them is cast out ALIVE, by the death's own door (the
    // heal first - NGC-D3's order - then before the gate): landed at no health, the next frame's watcher would kill
    // them again in Tamriel and send them to a temple
    if (!(playerEntity.health > 0) || cx.modes?.deathUp?.()) { respawnOnlinePlayer(); return; }
    cx.gateVeil?.flash();   // WB6c: the court comes apart in fire
    cx.modes?.forceExitToExterior?.();
    landBeforeGate(g);
    cx.gateLink?.leave();
    setMidScreenText(words);
  }
  /**
   * The death's reset, asked of Project Legacy first, by the street's death screen and, through `onlineRespawn`, by
   * the building's and the dungeon's. Answers whether it took the death: an Enduring member rises (the respawn, with
   * Arkay's toll, offline too), a member who falls for good opens the Succession. False: the host's own death stands
   * (DFU's title menu offline, the online respawn online).
   */
  /**
   * A classic death never leaves the page. Offline the run goes on from the most recent save, loaded in place
   * (worldQuickLoad's own path: the screen down, the windows closed); with no save to load, or a load that could not
   * run (a journey in flight, a load already running), the player rises as an online death does, half health, the
   * nearest safe place, rather than standing dead. The title menu is an IronMan's end alone.
   */
  function classicDeathReset() {
    const risen = () => { if (!(playerEntity.health > 0)) { respawnOnlinePlayer(); townTalk.say('You wake where it is safe.'); } };
    Promise.resolve().then(() => cx.worldQuickLoad({ mostRecent: true })).then(risen, (e) => { console.warn('[death] the last save did not load:', e?.message ?? e); risen(); });
    return true;
  }
  function legacyDeathReset() {
    const out = cx.legacyHost?.deathOutcome() ?? { kind: 'none' };
    if (out.kind === 'rise') {
      // The respawn is the online respawn's own. Offline it takes the toll and the tenth: the death screen stated the
      // respawn's loss (DeathScreen `rises`), and the respawn takes it, as online; a revenant's theft stays online's.
      if (!(cx._deathWasOnline ?? cx._onlineWorldSession())) forgetLastSlew();
      respawnOnlinePlayer();
      townTalk.say(out.line);   // Arkay's years, on the notices over the waking
      return true;
    }
    if (out.kind !== 'fall') return false;
    openLegacySuccession(out);
    return true;
  }
  /** LEGACY3: THE SUCCESSION over the fallen - every living member of the blood, a newborn heir when the heir answer
   *  allows, and the line's end. The world is left first (the respawn's own order) so the window stands in the street's
   *  slot whatever mode the death came in; AUDIT LEGACY B1: it IS the death's screen while it stands (the DEATH-KEPT
   *  backstop and the exit autosave read successionOpen). `past` - the window over a save of the past (a dead or retired
   *  member's): the same choices, its title the past's own. The fall waits on the record until it is answered
   *  (legacyHost family.pending), so a window that goes unanswered is raised again by the slow step. */
  function openLegacySuccession(out, past = null) {
    if (successionOpen()) return;
    if ((cx.modes?.mode ?? 'exterior') !== 'exterior') cx.modes?.forceExitToExterior();
    const fam = cx.legacyHost?.family;
    const fallen = out.fallen;
    const choices = out.choices.map((p) => ({
      key: `p${p.id}`, who: p, name: legacyFullName(p),
      sub: `${legacyIdentity(p)} - ${p.characterId ? 'their journey picks up where they left it' : 'sets out from the family seat'}`,
      act: `Carry on as ${p.given}`,
    }));
    if (out.newborn) choices.push({ key: 'newborn', who: null, name: `A child of ${fallen.given}`, sub: `Born of the blood, raised in ${legacyHouse(fam)} - a new heir comes of age`, act: 'Raise an heir' });
    const retired = !fallen.died;
    const final = retired ? `${legacyFullName(fallen)} retires to keep the house` : fallen.died.cause === 'years' ? `${legacyFullName(fallen)} has died of their years` : `${legacyFullName(fallen)} has fallen`;   // AUDIT LEGACY III F11d: where they keep it is the house's (household.js)
    const lines = [
      ...(past && past.id !== fallen.id ? [past.died ? LEGACY_TEXT.deadLoad(legacyFullName(past)) : LEGACY_TEXT.retiredLoad(legacyFullName(past))] : []),
      // AUDIT LEGACY III F11c: the mod's "your descendant" only where a descendant is offered - a sibling or a parent is kin
      retired ? `${fallen.given} has carried the house long enough. The mantle passes on.` : out.newborn ? LEGACY_TEXT.heir : choices.length ? LEGACY_TEXT.kin : LEGACY_TEXT.noHeir,
      choices.length ? `${legacyHouse(fam, 'The')} goes on. Who carries the line now?` : `There is no one left of ${legacyHouse(fam)}. The line ends here, and its tree is kept in the Hall of Ancestors.`];
    if (out.estate > 0 && choices.length) lines.push(`The estate - ${out.estate} gold - passes to whoever takes up the name.`);
    const ov = createSuccessionOverlay({
      title: final, lines, choices, faces: cx.legacyFaces,
      choose: (key) => {
        const ok = key === 'newborn' ? cx.legacyHost?.succeed({ newborn: true }) : cx.legacyHost?.succeed({ personId: Number(key.slice(1)) });
        return ok ? { ok: true } : { ok: false, why: 'That one cannot take up the name now.' };
      },
      end: { label: choices.length ? 'Let the line end' : 'The line ends', ask: 'Yes - let the line end', act: () => { cx.legacyHost?.endLine(); releaseUnloadGuard(); endRunToTitleMenu(renderer); } },
    });
    if (ov) townTalk.showOverlay(ov);
    else { cx.legacyHost?.endLine(); endRunToTitleMenu(renderer); }   // no document: the classic death stands
  }
  /** an Enduring elder passes the mantle - retired to the seat, alive and kept, and the Succession asked. The
   *  pause is already down (the Family page's door, ui/enhanced/enhancedMenu.js pauseFamily). */
  function legacyPassMantle() {
    const out = cx.legacyHost?.passMantle() ?? null;
    if (!out?.ok) return { ok: false, why: out?.why ?? 'Not now.' };
    openLegacySuccession(out.outcome);
    return { ok: true };
  }
  /** + AUDIT LEGACY A2/A5: A SAVE OF THE PAST, loaded - a dead or retired member's. The line's waiting Succession
   *  when there is one, else the one who carries the line now; while it stands nothing of this save is the line's. */
  function openLegacyDeadLoad({ past, fall }) {
    if (successionOpen()) return;
    if (fall) { openLegacySuccession(fall, past); return; }
    const fam = cx.legacyHost?.family;
    const cur = fam ? fam.people.find((p) => p.id === fam.currentId && !p.died && p.retired == null) : null;
    const ov = createSuccessionOverlay({
      title: past.died ? LEGACY_TEXT.deadLoad(legacyFullName(past)) : LEGACY_TEXT.retiredLoad(legacyFullName(past)),
      lines: [cur ? `${legacyHouse(fam, 'The')} is carried by ${legacyFullName(cur)} now.` : `${legacyHouse(fam, 'The')} has ended. Its tree is kept in the Hall of Ancestors.`],
      choices: cur ? [{ key: `p${cur.id}`, who: cur, name: legacyFullName(cur), sub: legacyIdentity(cur), act: `Play as ${cur.given}` }] : [],
      faces: cx.legacyFaces,
      choose: (key) => ({ ok: !!cx.legacyHost?.succeed({ personId: Number(key.slice(1)) }) }),
      end: { label: 'Return to the menu', ask: 'Return to the menu', act: () => { releaseUnloadGuard(); exitToTitleMenu(); } },
    });
    if (ov) townTalk.showOverlay(ov);
  }
  const legacyFullName = (p) => (p.surname ? `${p.given} ${p.surname}` : p.given); const legacyHouse = (fam, the = 'the') => `${the} house${houseWord(fam?.surname) ? ` of ${houseWord(fam.surname)}` : ''}`;   // "the house of Sentinel", never "of of" (one line, so the cites below it hold)
  /** LEGACY5: the talk's rows for a Living World resident - their regard of the one played today, the one played's
   *  Personality and Etiquette, the town's name (legacyHost.topicRows). */
  function legacyTopicRows(person) {
    const res = person?.living?.res;
    if (!res || !cx.legacyHost) return [];
    const day = livingRegardDay();
    return cx.legacyHost.topicRows(res, {
      regard: livingRegardOf(res, day), personality: liveStat(playerEntity, 'personality'),   // LW16: a stranger's by the town's repute
      etiquette: skillValue(playerEntity, SKILLS.Etiquette), townName: _townOfMapId.get(res.town >>> 0)?.name ?? '',   // their own town's - the street's, a room's or a road's alike
    });
  }
  /** LEGACY-HOME: ONE OF THE LINE, MET (townTalk's kin door) - their card and greeting; Play as them, the town's own
   *  conversation (`talk`), or goodbye. Answers whether the meeting took the activation (not one of this line's: the
   *  town's talk, as anyone's). */
  function legacyMeetKin(person, talk) {
    const kin = cx.legacyHost?.kinOfResident(person?.living?.res) ?? null;
    if (!kin) return false;
    const resId = person.living.res.id;
    const ov = createKinOverlay({
      title: kin.name, lines: [kin.is, ...kin.lines], who: kin.person, name: kin.name, sub: legacyIdentity(kin.person),
      act: LEGACY_TEXT.playAs(kin.person.given), why: kin.refusal, faces: cx.legacyFaces,
      play: () => cx.legacyHost?.switchTo(kin.person.id, { here: true }) ?? { ok: false, why: LEGACY_TEXT.notSaved },   // a member never played is born where they were met
      // AUDIT LEGACY II B6: the body may have gone on its way under the card (online the world's clock runs, and a walker
      // gone indoors is let go and dressed as someone else) - talked to only while it is still them
      talk: () => { if (person.living?.res?.id === resId) talk(); else townTalk.say(`${kin.person.given} has gone on their way.`); },
    });
    if (!ov) return false;
    townTalk.showOverlay(ov);
    return true;
  }
  let _legacyT = 0;
  /** Project Legacy's slow tick (once a second, every mode): the seat, the elder, the estate, a dead load. */
  function legacyStep(dt) {
    _legacyT -= dt;
    if (_legacyT > 0 || !cx.legacyHost) return;
    // AUDIT FB1013d A2: and never while the world is moved (AUDIT 68 S22's one question) - a load replaces the record's
    // lists once its awaits are done (legacyHost.js adopt), and a list opened or a body stood over them in between
    // outlived them: a take from it was a take from no record
    if (cx.worldMoveBusy()) return;
    _legacyT = 1;
    const said = cx.legacyHost.tick();
    // the house's fallen stood where they lie - after the tick, which lays the bones again before a
    // list is made ready (legacyHost.js remainsToStand; a claim that lapses there lays its bones at once, AUDIT FB1013d A1);
    // their line of light under the house's name
    setLootMarksLive(cx.legacyRemainsStand.frame(cx.legacyHost.remainsToStand()) > 0, 'legacy');
    // AUDIT LEGACY A2: asked every second until it is shown - never dropped under a window that stood when it was first asked
    if (!said || successionOpen() || (townTalk.overlayActive && !townTalk.overlayDone) || cx.modes?.deathUp?.()) return;
    if (said.past) openLegacyDeadLoad(said);
    else if (said.fall) openLegacySuccession(said.fall);
  }
  function respawnOnlinePlayer() {
    cx._rezSeen = null;
    cx._deadMark = null; cx._partyComposedAt = -Infinity;   // PCORPSE3   // RESURRECT1: armed fresh for the next death
    // (Discord: "stuck in an infinite
    // deathloop. Instant death after respawning"): THE PLAYER IS
    // BROUGHT BACK TO LIFE FIRST, AND EXACTLY ONCE.
    //
    // This used to heal on the LAST line, after `await
    // _teleportToPixel` - so for the whole of that await the player
    // stood at zero health with the death screen already torn down by
    // forceExitToExterior below. The frame loop's death watcher only
    // holds off while a DeathScreen is up (:2225), so the very next
    // frame saw a dead player and no screen, raised death again, and
    // that death's reset called back in here. A teleport loads a map
    // pixel; under the lag spike a player described the window is many
    // frames wide, and the loop is unbreakable from inside the game
    // because every pass tears the screen down again.
    //
    // The dungeon arm of the same law already had this right
    // (worldModes.js's Privateer's Hold respawn: spawn, heal, THEN
    // clear the overlay, all synchronous). This is that order.
    if (cx._respawning) return;   // and a second death mid-flight cannot start a second respawn
    cx._respawning = true;
    endPlayerFights();   // RVN10 (Feud-Arc.md 21.2): the death ended every fight - the respawn's jump routs nobody (a death no hurt told)
    cx.wagonRiders?.leave();   // WAGONS2 (AUDIT): a death ends a ride in another's wagon - the risen body is never pinned back on its seat
    // WILD1: a death in the open zone rises OUT of it - the nearest town beyond the mountains - its body's offer over and
    // its cell let go (the ghost), the team brought along whatever its settings say
    const wildRise = !!wildDeath();
    cx.wildGhostEnd();
    // DEATHLOOP1: the health AND the cause. NGC-D3 put the heal first
    // so no frame could see a dead player with no death screen; this
    // also ends the drains that were emptying the bar, because a
    // poisoned player revived at half health is back at zero within
    // seconds and the whole respawn runs again (a player: "its
    // basically permanent death for your character").
    reviveForPlay(playerEntity, { force: true });
    surfacePlayer();
    player.stopAutorun();   // SEA-RISE: a player raised from death does not come up running - the latch walked them back into the sea
    const goldLost = wildRise ? 0 : applyDeathPenalty(playerEntity);   // WILD GOLD: the zone takes half into the remains instead of the usual penalty
    // DEATH-PENALTY: once per death - the _respawning guard above is what makes it once
    // AUDIT REP, Nerd-Garden-Co's call ("What do you think? I trust you"): A DEATH ENDS THE CHASE. The respawn is handled as the
    // journey it most resembles (HCC H2, below) and the travel map's arrival clears the crime (PostFastTravel), but the
    // teleport raised neither, so a criminal woke at the nearest temple still wanted - and with a watchman slain in the
    // chase, the next wave's killing blow waited there too. The crime goes with the death, before the teleport's await
    // (no guard's blow lands in it); a charge already laid stays whole - only a sentence gives any of it back.
    setCrimeCommitted(playerEntity, CRIMES.None);
    arrestFlow.abandon();   // the surrender question withdrawn, the chase's charge and slain watchman forgotten
    const took = revenantTakes(playerEntity, { online: true });   // a revenant's kill takes one piece - online alone, once a death (the same guard)
    cx._deathWasOnline = null;   // armed fresh for the NEXT death
    const mode = cx.modes?.mode ?? 'exterior';
    const wasInDungeon = mode === 'dungeon';
    const diedInHour = cx.modes?.sdRealmSlot?.() != null;   // AUDIT SD II (L6 F4): a death in the Shattered Hour is the Hour's - its veil and its words, read while the Hour stands
    // AUDIT OH-F B5: a death in the drowned dungeon wakes at ITS door - the pit (the dungeon's own pixel is the borrowed
    // template's, perhaps across the map), stood on the entrance as the way up stands it. Read before the exit clears it.
    const ohReturn = wasInDungeon ? cx.ohAbyss?.returnPoint() ?? null : null;
    // (FIELD BUGS lumin's "Respawning high in the air after death": "dying inside a dungeon
    // and it would respawn me high above a nearby city"): THE PIXEL THE PLAYER FELL ON, read while the mode they fell in
    // still stands. playerTravelPixel answers a dungeon's entrance only while the dungeon is mounted; read after the exit
    // (which leaves the player at the dungeon's own coordinates), it read those through the open world's origin - a body
    // west or south of the dungeon's corner (a negative x or z) woke on the neighbouring pixel
    const px = ohReturn?.pixel ?? playerTravelPixel();
    const courtGate = cx.modes?.gateArenaGate?.() ?? null;   // WB3b: a death in the Burning Court is CAST OUT - before its gate, not at a temple
    Promise.resolve().then(async () => {
      if (courtGate) {
        cx.modes?.forceExitToExterior();
        if (landBeforeGate(courtGate)) { cx.gateVeil?.flash(); townTalk.showOverlay(new ActionTextBox([COURT_TEXT.castOut])); return; }   // WB6c: cast out through the fire
      }
      // Any mode but the open world is left FIRST - the cemetery
      // transfer's own order - and forceExitToExterior clears the
      // modal host's death screen with the rest of its slot (a
      // building's interiorOverlay, a dungeon's activeOverlay).
      if (mode !== 'exterior') cx.modes?.forceExitToExterior();
      // (Nerd-Garden-Co: "make sure privateers hold does not apply to the respawn mechanic - that
      // would just skip the dungeon when you die and spawn in front of it"): THE TUTORIAL DUNGEON IS THE ONE
      // DUNGEON THE DOOR OUT IS NOT A MERCY. D-ONLINE1 respawns a dungeon death at the dungeon's own pixel -
      // right outside the door the player came in by - which is the whole point everywhere else and a free pass
      // out of Privateer's Hold, the one dungeon the game means you to solve before you leave it. Read off the
      // SAME configured start cell the classic start itself reads (StartCellX/Y, 109/158 shipped), never a
      // hardcoded pixel, so a custom start cell is honoured here exactly as it is there. Falling through costs
      // the player nothing they were owed: the else arm below is the ordinary death search, and
      // nearestSafeLocation only ever answers a temple, a city or a graveyard, so it cannot bounce them back
      // into the Hold. (Tagged D-ONLINE2, not PH1 - PH1 is the collider's one-way floor, and one tag is one law.)
      const isPrivateersHold = wasInDungeon
        && px.x === getInt('Startup', 'StartCellX') && px.y === getInt('Startup', 'StartCellY');
      let kind, land = px;
      // WILD1: a death in the open zone - the nearest town or temple OUTSIDE it, a dungeon's death too (its door is in
      // the mountains, and the mountains' own towns are the next fight)
      const wildSite = wildRise ? cx.wildRiseSite(px, wasInDungeon) : null;
      if (wildSite) { land = wildSite.mapPixel; kind = wildSite.kind; }
      else if (wasInDungeon && !isPrivateersHold) kind = 'dungeon';   // the door out: the pixel already under the player
      else if (etherSea && inEther(px.x, px.y)) {
        // AUDIT CAPTAIN'S SEA P4: past the Veil, the nearest port isle's town - the region's search read Betony's rows, and
        // the dead woke at a Bay temple a crossing away (the ship and her hold left past the Veil)
        const port = etherRisePort(px.x, px.y);
        land = { x: port.px, y: port.py }; kind = 'city';
      } else {
        const mapTable = maps.getRegion(cx._questRegionIndex())?.mapTable ?? [];
        // the open sea's region holds none of the three - the nearest in any region, never the seafloor
        const safe = nearestSafeLocation(mapTable, px) ?? nearestSafeLocationAnywhere(maps, px);
        if (safe) { land = safe.mapPixel; kind = safe.kind; }
        else kind = 'city';   // the region carries none of the three - stand where they fell rather than fail loudly
      }
      // RandomStartMarker, as TeleportAway names it (AUDIT 64 F19): a
      // location's start marker - a town's gate, a cemetery's, a
      // dungeon's door - not the terrain tile's dead centre.
      // HCC (AUDIT HCC H2): the online respawn is the port's own teleport - DFU raises no event for it (a death there
      // is a load) - and a following team left on its old pixel's coordinates stands nowhere. It is handled as the
      // journey it most resembles: the travel map's (fastTravelTo below), the FollowFastTravel setting deciding.
      // WILD1 (the owner: "when the players respawns in a town near the zone the cart comes with him"): out of the zone the
      // team comes along whatever Follow Fast Travel says - a waiting or following team is called to follow first
      hintTravel('RESPAWN', ohReturn?.pixel ?? land);   // a temple the dead never walked to: the Go lane judges the rise by the place it fell
      if (wildRise) hccRuntimeOn()?.forceNextFastTravel?.();   // WILD1: this journey's pair is a forced one
      hccRuntimeOn()?.handlePreFastTravel();
      let arrived = false;   // a dead body has no departure to go back to: tried again, then set down on open ground (the pit's own way says so)
      try {
        if (ohReturn) { arrived = await ohTeleportToWorld(ohReturn.worldX, ohReturn.worldZ); if (arrived) await cx.ohAbyss.standAtPit(ohReturn); }   // AUDIT OH-F B5
        else arrived = await arriveOrStand(() => _teleportToPixel(land.x, land.y, null, { reposition: REPOSITION.RandomStartMarker }));
      } finally { hccRuntimeOn()?.handlePostFastTravel(); }   // AUDIT HCC (branch audit): a teleport that threw still lifts the following team's suspension
      // WILD1: stood clear of the others and of the walls the team stands against - before the team is placed (the post
      // only arms the team's relocation; it lands behind the player on a later frame, tryCompleteFastTravelHorseRelocation)
      if (wildRise && arrived) cx.wildClearSpawn();
      cx._lastEncMinutes = Math.floor(playerTicker.ownMinutes);   // PreventEnemySpawns parity, the cemetery transfer's own line
      // the heal is at the TOP now, before anything is torn
      // down or awaited. Re-asserted here only because a teleport can
      // cross a cell that re-reads vitals; it is the same value, so
      // this is idempotent rather than a second mercy.
      if (!(playerEntity.health > 0)) { reviveForPlay(playerEntity); surfacePlayer(); }
      cx.ohAbyss?.onRespawnerComplete();   // OH-D: the port's own respawn - a respawn anywhere but the bound abyss clears it, as the respawner's does
      if (diedInHour) { cx.gateVeil?.flash('hourCast'); kind = 'hour'; }   // AUDIT SD II (L6 F4): the Hour's veil, and its own words; its face shattered
      townTalk.showOverlay(new ActionTextBox([arrived ? respawnFlavorText(kind) : ohReturn ? null : journeyStoodText(), deathPenaltyText(goldLost), took?.line].filter(Boolean)));   // DEATH-PENALTY: and what the fall cost; RVN8: and what it took
    }).catch((e) => {
      // A RISE THAT THREW STILL RISES. The heal ran first
      // (NGC-D3), so the player is alive; a screen left up here has its
      // one reset spent and nothing would ever take it down.
      console.error('[respawn] failed - the player stands where they fell:', e?.message ?? e);
      closeDeathScreen();   // AUDIT RISE-REST F1: whichever host holds it
    }).finally(() => { cx._respawning = false; });
  }

  return { _respawnAtSite, etherRisePort, resurrectInPlace, closeWindowsForLoad, closeDeathScreen, landBeforeGate, ejectFromCourt, classicDeathReset, legacyDeathReset, legacyPassMantle, legacyTopicRows, legacyMeetKin, legacyStep, respawnOnlinePlayer };
}
