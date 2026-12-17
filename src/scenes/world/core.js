// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the hosts registry's first section - the season, the exhaustion, the ticker's and the talk host's hooks, the location seam (the world.js split, WORLD-SPLIT section 3).
// createCore(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { climateSeasonFromMinutes, SEASON } from '../../world/climateSwaps.js';
import { livingWorldOn } from '../../systems/livingWorld/livingSwitch.js';
import { regardBadge } from '../../systems/livingWorld/people.js';
import { skyMinutes } from '../../systems/worldTick.js';
import { exhaustionOutcome } from '../../systems/rest/rest.js';
import { ActionTextBox } from '../../ui/actionText.js';
import { clampFatigue, maxFatigue } from '../../systems/statMods.js';
import { isHouseOwned } from '../../systems/banking.js';
import { areEnemiesNearby } from '../../systems/encounters.js';
import { markOutCold } from '../../systems/survival/needs.js';
import { sunlit } from '../../systems/survival/temperature.js';
import { liveLycanthropy } from '../../systems/lycanthropy.js';
import { elementalResistanceChance, ELEMENTS } from '../../systems/spellcast.js';
import { dateFromClassicMinutes, MINUTES_PER_DAY, seasonAt } from '../../systems/gameDate.js';   // WEATHER-COORD: the one season reader
import { announceLevelUp } from '../../ui/levelUp/levelNotice.js';
import { DeathScreen } from '../../ui/deathScreen.js';
import { isIronman } from '../../systems/deathModes.js';
import { pointNearPath, UNITS_PER_METRE } from '../../world/road/roadClearance.js';
import { isInLocationRect, locationWorldRect, mapPixelToWorldCoords, nearestFirstFrom, worldCoordToMapPixel } from '../../world/streamingWorld.js';
import { SCALED_OCEAN_ELEVATION, STREAMING_TERRAIN_SCALE } from '../../world/terrain/terrainSampler.js';
import { isNight } from '../../world/worldClock.js';
import { endRunToTitleMenu, fetchBytes } from '../shared.js';
import { SKILLS, tallySkill } from '../../systems/skills.js';
import { hurtPlayer, playerEntity, surfacePlayer } from '../../characters/playerEntity.js';
import { homeDecorShown } from '../../net/homeVoteLaw.js';
import { activeMemberships } from '../../systems/guild/guilds.js';
import { avoidDeath, avoidDeathText } from '../../systems/guild/guildServices.js';
import { discoverBuilding, getDiscoveredBuilding, undiscoverBuilding } from '../../systems/discovery.js';
import { weatherSunlightScale } from '../../world/weather.js';
import { homeLookRemap } from '../../world/homeLook.js';
import { homeLookSig } from '../../net/homeLaw.js';
import { currentWeather, fallingWeather } from '../../systems/weather/weatherSim.js';
import { gatesOf } from '../../net/staffGlyph.js';
import { minuteNow } from './time.js';
import { csaCall } from './sailing.js';

export function createCore(cx) {
  const { _lookPreview, _reskin, built, canvas, caravanHostOf, deepWaters, destroyPixel, dwPlayer, locationIndex, lookOfHome, maps, onlineHomes, palette, pipeline, queue, renderer, seasonPin, seasons, state, terrainGen, voice } = cx;

  const _tvSeaT = [0, 0, 0];
  /** The sea's surface in the scene (y) - Deep Waters' own, or the ground's clamp at OceanElevation; one for every pixel.
   *  FIELD BUGS (UNSTUCK-OUT's audit): declared here, beside `state`, not with the travel view far below - a
   *  fast-travel landing held in a rock asks it (its open ground is above the sea), and the boot's own load lands before
   *  that line ran: a const read in its dead zone threw. */
  const tvSeaY = () => (deepWaters?.oceanLocalY ?? SCALED_OCEAN_ELEVATION * STREAMING_TERRAIN_SCALE) + state.pixelTranslation(state.current.x, state.current.y, _tvSeaT)[1];

  /** Re-read the cached season off the one clock. Answers true when it
   *  MOVED, so the caller can decide what to do about geometry that
   *  already stands - a teleport is about to rebuild the world anyway
   *  and only wants the cache straight BEFORE its pixels build.
   *  @param {number} [atMinutes] the clock to read. The frame reads the
   *   LIVE one; a fast travel reads the minute it is ABOUT to arrive
   *   at, because performFastTravel raises time only after
   *   TeleportToCoordinates (DaggerfallTravelPopUp.cs:333, :344) and
   *   the destination must not build in the departure month.
   *  @returns {boolean} */
  /** SIB1: WorldTime.OnNewMonth, which SeasonHelper subscribes - the
   *  four-valued season can only turn on a month boundary, so the day
   *  poll that found the boundary is where the mod hears it.
   *  ApplyCurrentSeason(false) installs the season's atlases and asks
   *  for the refresh; a turn the climate season does not share (Summer
   *  to Fall, Spring to Summer) reaches the standing world through that
   *  refresh alone. Called ABOVE the ?season pin: the pin is the CLASSIC
   *  skin's three-valued shot pin and cannot name the mod's Fall or
   *  Spring, and a latched day is what SeasonHelper reads through the
   *  fast-travel latch. */
  function seasonsMonthTurn(atMinutes) {
    const four = seasonAt(atMinutes);
    if (four === cx._fourSeason) return;
    cx._fourSeason = four;
    if (cx.seasonsActive) seasons.onNewMonth().catch((e) => console.warn('[seasons] month turn:', e?.message ?? e));
  }
  function refreshSeason(atMinutes = skyMinutes()) {   // TIME1: the sky's season
    const day = Math.floor(atMinutes / MINUTES_PER_DAY);
    if (day === cx._seasonDay) return false;
    cx._seasonDay = day;
    seasonsMonthTurn(atMinutes);
    if (seasonPin !== null) return false;   // ?season pins the world for a shot
    const want = climateSeasonFromMinutes(atMinutes);
    if (want === cx.season) return false;
    cx.season = want;
    // SetSunlightScale (WeatherManager.cs:309-319) reads the same
    // SeasonValue, and its winter arm is the FIRST thing it applies.
    cx.weatherSun = weatherSunlightScale(cx.weather, cx.season === SEASON.Winter);
    return true;
  }

  // The re-skin's motor hold: the key of the pixel the player stood on when the flip tore the world down, null when
  // nothing is held. DaggerfallLocation re-skins standing geometry in place (:118-130 -> ApplyTimeAndSpace ->
  // ApplyClimateSettings), so the reference has no outage to survive; this host bakes its swaps into GL uploads and
  // has to rebuild the pixel, and destroyPixel takes the collider bucket and the terrain floor with it (heightAt
  // answers -Infinity for a key that has left `built`, and Collider's `feet[1] < floor + SKIN` can never fire against
  // that). A live motor would free-fall through the whole rebuild, a cold one because the flip is the first time the
  // winter archives are fetched, and AcrobatMotor bills the entire drop the moment the ground returns. Every other
  // full teardown in this host ends in player.spawn; this one holds instead, which is nearer the reference still: the
  // player does not move at all.
  /** HOME-LOOK: THE HOMES REPAINTED, whenever the registry moves (a town heard, a look written) or the painter tries one -
   *  each home drawn on its own takes its new table when it is ready (the older ask never lands over a newer); a pixel
   *  that merged a home which is painted now is rebuilt, the season's own teardown (tickSeason), once. */
  function refreshHomeLooks() {
    if (!onlineHomes) return;
    const v = onlineHomes.version() * 1024 + cx._lookPreviewGen;
    if (v === cx._homeLookV) return;
    cx._homeLookV = v;
    for (const [key, p] of built) {
      // each pixel from the registry as its build read it - an answer landing mid-build is never spent before
      // the pixel stands (the publish asks for a refresh)
      if (!p.homeTown || p._lookV === v) continue;
      const homes = onlineHomes.homesIn(p.homeTown);
      if (!homes) continue;
      p._lookV = v;
      let merged = false;
      // a home the merge swallowed rebuilds its pixel once a look is WRITTEN on it, or once it is this account's - never
      // for the painter's preview (a colour tried tore the owner's street down under the open panel)
      // HOME-VOTE: a look shown - a shunned home's stands in the merge for everyone but its insiders (never lookOfHome: the
      // painter's preview would tear the owner's street down)
      for (const [bk, row] of homes) if (!p.homeKeys.has(bk) && p.buildingKeys.has(bk) && ((row?.look && homeDecorShown(row)) || row?.mine || row?.keeper)) merged = true;   // a hall kept
      if (merged) { _reskin.mark(key); continue; }
      for (const m of p.models) {
        if (!m._home) continue;
        const look = lookOfHome(p.homeTown, m._home.bk, homes.get(m._home.bk));
        const sig = homeLookSig(look);
        if (sig === m._home.sig) continue;
        m._home.sig = sig;
        const seq = ++m._home.seq;
        if (!look) { m.texRemap = null; continue; }   // the town's own: the pixel's table
        homeLookRemap(m.gpu.subMeshes, p.texRemap, look, p.season, pipeline).then((map) => { if (m._home.seq === seq) m.texRemap = map; }, () => {});
      }
    }
  }

  /** HOME-LOOK: the painter's preview of a look on a home (null: put away) - the owner's own screen alone. */
  function previewHomeLook(mapId, bk, look) {
    const k = `${mapId}:${bk}`;
    if (look === undefined) { if (_lookPreview.delete(k)) cx._lookPreviewGen++; return; }
    _lookPreview.set(k, look);
    cx._lookPreviewGen++;
  }

  function tickSeason() {
    if (cx._seasonStraightening) return;   // the FRAME's poll only (see above)
    if (refreshSeason()) _reskin.markAll();   // the CLASSIC flip re-skins every pixel: the ground atlas, the tiles and the climate swaps all turn (ROAD A1)
    // A pixel whose textures are still crossing must publish before its key can be torn down, the same hazard pump
    // re-checks for after its await (buildPixel publishes only at its very end, so a teardown against a key that has
    // no entry yet frees nothing and the finished build orphans everything it made). The flip waits a frame; the
    // season turns twice a game year.
    if (!_reskin.pending || cx.building) return;
    const keys = _reskin.take(built);   // ROAD-H H3: every key on the classic flip, the MARKED ones alone on the mod's refresh - RefreshLoadedNatureBatches asks only the batches whose archive it has EVER managed, and re-applies every one it asks, FORCED (SetMaterial's early return keys on the archive INDEX - DaggerfallBillboardBatch.cs:73, :283-284, :360 - which a seasonal atlas swap does not change, so an unforced walk would refresh nothing). The archive filter is the reference's; the install-generation filter is this host's, a re-apply being free there and a teardown here
    if (!keys.length) return;   // ...and every marked key had left the grid: nothing standing to re-apply
    // ...and the hold is armed BEFORE the ground goes, on the pixel
    // the streamer says the player is standing on (the same pixel the
    // nearest-first rebuild below puts back first) - and only if that pixel is one of the ones going down, since a re-skin that leaves it standing takes no ground from under him.
    if (cx.walkMode && cx.playerSpawned && keys.includes(`${state.current.x},${state.current.y}`)) cx._seasonHoldKey = `${state.current.x},${state.current.y}`;
    for (const key of keys) {
      const [bx, by] = key.split(',').map(Number);
      destroyPixel(bx, by, { collectLoose: false });
    }
    // Nearest-first, the load list's own order (StreamingWorldState
    // ._loadList): the pixel under the player comes back first.
    const rebuild = keys.map((key) => {
      const [px, py] = key.split(',').map(Number);
      return { px, py };
    }).sort(nearestFirstFrom(state.current));
    queue.push(...rebuild);
    console.log(`[season] ${cx.season === SEASON.Winter ? 'winter' : 'summer'} - re-skinning ${rebuild.length} pixels`);
  }

  /** U53's one-builder law: ONE place changes the mode, and both the
   *  T-key pick and the interior hosts' dismount take it. TR5. */
  // the mount is `player/mountRig.js`'s now - the mode, the
  // art, the animator, the audio, the picker and the sprite. It moved
  // because `scenes/exterior.js` had NONE of it and the T key there did
  // nothing at all; copying it would have been two laws.
  // F3: `let mountRig = null` with `mountRig?.setMode(...)`
  // here, which is what NGC-K3 shipped, made a SILENT no-op out of
  // every mode change the rig could not answer - a loaded save on
  // horseback, the Test Room's ride, the ship's landing. The `?.` read
  // like a guard against the build order and guarded nothing: the rig
  // is built unconditionally at the top level of this same function,
  // and every caller is inside a closure that cannot run before the
  // body has. So it is a `const` (declared below, at the build) and
  // the call is direct - if the order is ever broken it throws where
  // it broke, instead of quietly leaving the player on foot.
  //
  // `scenes/exterior.js` already had this shape; two hosts, two
  // spellings of one seam is how they drift.
  const setTransportModeHere = (mode) => cx.mountRig.setMode(mode);

  // onLevelUp. Without it advancement.js takes its headless arm, `spendPoolLowest`, which dumps every point into your
  // lowest stats with no message and no choice. Cross a level threshold walking a town and you got a different
  // character than crossing it in a dungeon, off the same XP. The dungeon host has passed one for a long time; the
  // three carriers above ground passed only `say`.
  // `townTalk` is declared further down this function and the closure only runs once time has passed, so it is
  // initialised by then. The exhaustion collapse is exterior.js's twin.
  let _inExhaustion = false;
  // DFU's popup guard (PlayerEntity.cs:2385-2391 displayingExhaustedPopup: "Somnalius poison after first exhaustion
  // drop. Subsequent exhaustion events would otherwise stack on popup per poison round remaining"), as the dungeon's
  // has been: while the collapse's box stands, a drain to nothing collapses nobody again. It holds in both lanes, as
  // DFU's own does: keeping it online alone meant that offline a Hard jump's replay collapsed the body again and
  // again under one box after another (eighty-three on a three-day journey).
  let _exhaustedBox = null;
  const exhaustedShowing = () => !!_exhaustedBox && !_exhaustedBox.done && cx.townTalk.containsOverlay(_exhaustedBox);
  function onExhaustedExterior() {
    if (_inExhaustion || exhaustedShowing()) return;
    _inExhaustion = true;
    try {
      const out = exhaustionOutcome({
        // CollapseFromExhaustion (PlayerEntity.cs:2397) asks
        // GameManager.AreEnemiesNearby() - the STRICT variant (no
        // resting narrowing), over EVERY active enemy behaviour: one
        // that can see the player or would have spawned in classic.
        // Both of this host's pools answer it, the watch and the
        // encounter foes, exactly as the rest deps ask them.
        enemiesNearby: areEnemiesNearby([...(cx.cityGuards?.guards ?? []), ...(cx.exteriorFoes?.foes ?? [])]),
        swimming: !!cx.player.isPlayerSwimming, entity: playerEntity,   // XL-1: PlayerEntity.cs:2406/:2426 read PlayerEnterExit.IsPlayerSwimming - PlayerMotor.IsSwimming is false outdoors (:421)
        day: !isNight(minuteNow()), inside: false,
      });
      // SWIM-SPENT (rest.js): in the water the drain to nothing is a share of the health and a line - no box, so the
      // swimmer can make for the shore; Come Sail Away hears no death
      if (out.kind === 'drown') { cx.townTalk.say(out.line); hurtPlayer(playerEntity, out.damage, { bypassShield: true }); return; }
      // (rest.js): on dry feet with foes about the same share and a line - no box, no death heard; the
      // fighter can get clear (DFU SetHealth(0)s them there, whatever the health)
      if (out.kind === 'spent') { cx.townTalk.say(out.line); hurtPlayer(playerEntity, out.damage, { bypassShield: true }); return; }
      if (cx.csaRuntime) csaCall(() => cx.csaRuntime.OnPlayerDeath());   // CSA-D: PlayerEntity.OnExhausted -> ComeSailAway.OnPlayerDeath
      const lines = ['You collapse from exhaustion.'];
      // ROAD-B B5: a PUSH. PlayerEntity's OnExhausted handler is a plain
      // DaggerfallUI.MessageBox, and DaggerfallUI.MessageBox is
      // `new DaggerfallMessageBox(...); mb.Show()` -> uiManager
      // .PushWindow (DaggerfallUI.cs:1330-1360) - it has never asked
      // whether something else is open. Collapsing from exhaustion
      // WITH A WINDOW UP is not exotic: the fatigue drain runs through
      // the inventory, the map and the spellbook alike, and the
      // refusal meant the one message that explains the lost hour (or
      // the drowning) was dropped.
      _exhaustedBox = new ActionTextBox(lines);
      cx.townTalk.pushOverlay(_exhaustedBox);
      if (out.kind === 'rest') {
        markOutCold(playerEntity);   // AUDIT C&C N2: the needs feel the hour as a night on the ground (the body is out cold)
        cx.playerTicker.advance(60);
        // the forced hour is a rest - its minutes are spent HERE, through the same tick the rest window uses, so the
        // frame never replays them as walking time (which is what let the 15-minute camp timer fire on waking)
        cx.runEncounterTick(cx.walkMode && cx.playerSpawned ? cx.player.pos : cx.cam.pos, true);
        playerEntity.health = Math.min(playerEntity.maxHealth, playerEntity.health + out.health);
        playerEntity.fatigue = Math.min(maxFatigue(playerEntity), (playerEntity.fatigue ?? 0) + out.fatigue);
        playerEntity.magicka = Math.min(playerEntity.maxMagicka ?? Infinity, (playerEntity.magicka ?? 0) + out.magicka);
        tallySkill(playerEntity, SKILLS.Medical);
        surfacePlayer();
      }
    } finally { _inExhaustion = false; }
  }
  const drainExteriorFatigue = (n) => {
    if (n <= 0) return;
    playerEntity.fatigue = clampFatigue(playerEntity, (playerEntity.fatigue ?? 0) - n);   // AUDIT C&C N5: SetFatigue's clamp, the ceiling too
    surfacePlayer();
    if (playerEntity.fatigue <= 0 && playerEntity.health > 0) onExhaustedExterior();
  };

  // The survival env: where the player stands, for the minute law (survival/env.js survivalFeed builds the body's
  // half from the entity). Read each tick by this host's ticker; the mode machine's interior ticker and the dungeon's
  // own tick read the same function through the host bag (survivalEnv, below) and override the flags they own: the
  // roof, the floor, the dungeon's fire.
  const survivalEnvNow = () => {
    const m = cx._mode();
    const feet = cx.walkMode && cx.playerSpawned ? cx.player.pos : cx.cam.pos;
    const wm = skyMinutes();   // TIME1: the air's month and hour are the sky's
    const weather = currentWeather();   // AUDIT TEMP-UI E11: the weather the land wears - the Sun Baby's clear day too ( the sim's rain soaked a body under a clear sky
    const lyc = liveLycanthropy(playerEntity);
    const hour = (((wm % 1440) + 1440) % 1440) / 60;
    const sheltered = m === 'exterior' && !!playerEntity.isResting && !!cx.camps.tentNear(feet);   // AUDIT C&C I2: a rest at a tent sleeps under its roof
    return {
      climateIndex: maps.getClimateIndex(cx.playerTravelPixel().x, cx.playerTravelPixel().y),
      month: dateFromClassicMinutes(wm).month, hour, weather, falling: fallingWeather(weather),   // WET-FALL: the skin reads what the street's frame saw fall
      insideBuilding: m === 'interior', insideDungeon: m === 'dungeon',
      inSunlight: m === 'exterior' && sunlit({ hour, weather, sheltered }),   // AUDIT C&C: the sun's one law, the replay's too
      swimming: m === 'exterior' && !!(cx.walkMode && cx.playerSpawned && cx.player.isPlayerSwimming), transport: !!cx.player.riding,
      submerged: m === 'exterior' && !!dwPlayer?.submerged,   // AUDIT C&C (lens T D3): the head under the sea soaks at once; a swim on the surface wades (env.js)
      byFire: m === 'exterior' && cx.camps.byFire(feet), sheltered,
      resting: !!playerEntity.isResting, sleeping: playerEntity.isResting && !playerEntity.isLoitering ? (playerEntity.restKind ?? 'rough') : null,
      lycanthrope: !!lyc, beastForm: !!lyc?.isTransformed,
      fireResist: elementalResistanceChance(playerEntity, ELEMENTS.Fire), frostResist: elementalResistanceChance(playerEntity, ELEMENTS.Frost),
    };
  };

  const tickerHooks = () => ({
    // PlayerEnterExit.IsPlayerInside, the crime-guild letter's gate. The same predicate this host already hands the
    // quest machine at :1064, so the two cannot disagree about where the player is standing.
    isInside: () => (cx.modes?.mode ?? 'exterior') !== 'exterior',
    onExhausted: onExhaustedExterior,
    // the dungeon's own tick feeds its own.
    //
    // (Nerd-Garden-Co): "remove the changes the past session
    // did to the traveling system... journeys no longer sit as resting
    // (needs charge normally again, health ticks back)."
    //
    // sat an accelerated journey as `resting` to take the
    // port's own fatigue surcharge off a 60x ride. It is REMOVED on
    // Nerd-Garden-Co's word, and the whole of it: `resting` is not a fatigue knob,
    // it is the needs' one word for "sat still", and other laws read
    // it. It held the bare-skin block's naked-cold and sunburn ticks
    // and the byFire exposure damage (needs.js:"&& !vampire && !ctx.beastForm", needs.js:"if (!resting || !env.byFire)") - the health
    // Nerd-Garden-Co wants ticking. One flag, several laws; the journey takes the
    // world as it finds it.
    //
    // WHAT THIS RESTORES, said plainly so it is not rediscovered as a
    // bug: the needs stack starving 4, parched 6 or dehydrated 12,
    // exhausted 8, heat 6 and bare feet 4 on top of DFU's own 11 a
    // minute, on a traveller who by construction never stops to eat,
    // drink or sleep. A RECKLESS journey has no stop of its own and can
    // collapse; a CAUTIOUS one is paused at the fatigue floor by the
    // mod's own watch (TravelOptionsMod.cs:1079). That is the loop as
    // Nerd-Garden-Co wants it played - camp out, stop at inns, or travel
    // cautiously - and the survival mod's own switch turns all of it
    // off for anyone who would rather it did not.
    survivalEnv: () => (cx._mode() === 'dungeon' ? (playerEntity.isResting ? cx.modes?.dungeonCtx?.survivalEnvNow?.() ?? null : null) : survivalEnvNow()),   // AUDIT SURV-TIERS (the second pass): a party rest MIRRORED in a dungeon runs on this ticker (partyRestMirrorDeps' advanceMinutes) while its window holds the dungeon's frame - underground the dungeon's own reader, or the night paid no sleep
    // AUDIT 64 F27: the ticker's lines are HUD POPUPS, not a log.
    // LoanChecker.CheckOverdueLoans posts its two 6/3/1-month reminders
    // with DaggerfallUI.AddHUDText (LoanChecker.cs:42-45) - the only
    // warning before a default raids the account and takes
    // Crimes.LoanDefault reputation - and the same sink carries the
    // magic-round disease/poison lines, the lycanthropy round and the
    // torch's burn-out. Two of the four ticker hosts spoke and two
    // console.logged; this is the outdoor one where day changes (and
    // every fast travel) actually happen. The delay rides through:
    // townTalk.say forwards it to HudText.add, whose default parameter
    // restores PopupText.popDelay when it is undefined.
    say: (msg, delay) => cx.townTalk.say(msg, delay),
    onLevelUp: () => {
      console.log('[player] You have gained a level!');
      // THE RISING (Nerd-Garden-Co: "Notify, then you choose"). DFU posts
      // dfuiOpenCharacterSheetWindow here (RaiseSkills :1414) and the
      // CLASSIC skin still does exactly that - the seam takes this
      // host's own `open` thunk and calls it. The ENHANCED skin
      // announces instead and leaves `readyToLevelUp` set, so the
      // constellation window arrives when the player asks the sheet
      // for it rather than over whatever they were doing.
      announceLevelUp(playerEntity, {
        say: (m) => cx.townTalk.say(m),
        open: () => cx.townTalk.showOverlay(cx.makeCharSheetWindow()),
      });
    },
  });

  // (hosts lane, F6): this host's death presenter. Guard damage,
  // fall damage and the ticker's disease/poison sink all reach the one damage
  // door in playerEntity.js; the door calls this. Registered here rather than
  // passed down four call chains, because there is one player and one death.
  const deathPresenter = () => {
    cx.poiEditorLeave?.('back');   // AUDIT POI E14: a death ends the POI editor - the eye back in the body the sequence sinks from, the motor its own again
    if (cx.csaRuntime) csaCall(() => cx.csaRuntime.OnPlayerDeath());   // CSA-D: PlayerEntity.OnDeath -> ComeSailAway.OnPlayerDeath
    // DC1: the sequence starts from the LIVE eye and capsule, the way
    // PlayerEntity_OnDeath reads mainCamera.localPosition.y and
    // playerController.height at the death - a crouched death sinks
    // from the crouched eye toward a quarter of the CROUCHED capsule
    // below the feet, not the standing pair.
    if (!(cx.townTalk.overlay instanceof DeathScreen)) {
      // captured HERE, synchronously, the instant death is
      // known - not on the next `onlineFrame` tick, which LEAVES the
      // room the moment the death screen is up and would read "not
      // online" a frame later; and not on the reset, which a fast F11
      // reaches before that frame. The reset reads this snapshot.
      cx._deathWasOnline = cx._onlineWorldSession();
      cx.townTalk.showOverlay(new DeathScreen({ eyeHeight: cx.player.eye[1] - cx.player.pos[1], capsuleHeight: cx.player.height, onReset: () => (isIronman(playerEntity) ? endRunToTitleMenu(renderer) : (cx.legacyDeathReset() || (cx._deathWasOnline ? cx.respawnOnlinePlayer() : cx.classicDeathReset()))), rises: () => cx.legacyHost?.willRise() ?? false }));   // D1; online play respawns instead of ending the run; Project Legacy asked first; and the screen knows a rise is coming (the respawn's loss stated)
      // (a player: "fast travelling while playing online ...
      // climb a wall that was in the way and died"): A DEATH ENDS THE
      // JOURNEY - the mod's own "pauseTravel" message (TravelOptionsMod
      // MessageReceiver; CloseWindow -> InterruptTravel, the destination
      // kept for the map's resume). Its autopilot runs on under a paused
      // window (:1343-1345 - the travel map's case), so under the death
      // screen it kept the x60 scale and its arrival test live: the
      // respawn's teleport moves the origin a whole build before it
      // stands the player, and `worldPos` read through the new origin can
      // land in the destination's rect - "You have arrived" pushed over
      // the screen (the stack's half: ui/windowStack.js holdsTop). And a
      // respawned player walked on from the temple at the journey's pace.
      // AUDIT RISE-REST F4: AFTER the screen, and guarded - this runs
      // inside the one damage door, and a throw from the journey's stop
      // (the junction map's draw, the weather's switches) raised before
      // the screen left a dead player standing with none: AUDIT 21 F6's
      // failure, the one the door exists to prevent.
      try { cx.travelOptions?.messages.pauseTravel(); } catch (e) { console.error('[travel] the journey did not stop at the death:', e?.message ?? e); }
    }
  };

  // F117: Stendarr's rank-in-fifty, consulted by the door before the
  // presenter. This host has no submersion model of its own, so submerged
  // is false on land - DW-D: and the carved sea's forge where it holds
  // (Iliac Puddle No More writes PlayerEnterExit.isPlayerSubmerged, which
  // Temple.AvoidDeath reads: a Stendarr priest drowning at sea is not saved).
  const avoidDeathHook = () => {
    if (!avoidDeath(activeMemberships(playerEntity), { submerged: !!dwPlayer?.submerged })) return false;
    cx.townTalk.say(avoidDeathText());
    return true;
  };

  const gameDaysNow = () => Math.floor(cx.playerTicker.classicMinutes / 1440);

  // AUDIT 24 (the seven-slice sweep): the seam above USED to answer
  // `_musicLoc !== null` - "this map pixel carries a location" - and
  // called that DFU's IsPlayerInLocationRect. It is not. C#'s own
  // comment at PlayerGPS.cs:687 says so in as many words: "Player can
  // be inside a map pixel with location but not inside location rect".
  // The real test is a WORLD-COORDINATE one against the town's
  // footprint widened by one full city block, and a map pixel is up to
  // seven times that area. Every consumer read the widened answer: the
  // quest machine's `when pc enters/exits`, CreateFoe's `send` gate,
  // isPlayerInTown, and the music director's location context.
  const _musicInLocationRect = () => {
    if (!cx._musicLoc) return false;
    const px = cx.playerTravelPixel();
    const wc = state.worldCoords(cx.walkMode ? cx.player.pos : cx.cam.pos);
    return isInLocationRect(wc.x, wc.z, locationWorldRect(cx._musicLoc, px.x, px.y));
  };

  /** a scene point inside ANY location's widened rect - the
   *  pixel it stands in and its eight neighbours, since a rect widened
   *  by a block can cross its own pixel's edge. The camp gate's
   *  question (campEncounters.js: "camps are a wilderness thing"):
   *  `_musicInLocationRect` answers for the PLAYER against the location
   *  syncTopics last resolved, which on the very frame a new pixel is
   *  entered - the camp roll's frame - is still the old pixel's, and it
   *  says nothing about where the group is put 14-26 units away. */
  /** (Nerd-Garden-Co: "Camps ... shouldnt be placed on roads"): is a scene position within `radiusM`
   *  metres of a road or track's painted band (world/road/roadClearance.js), in its pixel or the next? False until the
   *  network lands - a camp rolled that early stands where it rolled. */
  const _nearRoad = (pos, radiusM) => {
    const net = terrainGen.roads();
    if (!net) return false;
    const wc = state.worldCoords(pos);
    const p = worldCoordToMapPixel(wc.x, wc.z);
    const o = mapPixelToWorldCoords(p.x, p.y);
    return pointNearPath(net, p.x, p.y, wc.x - o.x, wc.z - o.z, radiusM * UNITS_PER_METRE);
  };
  const _inAnyLocationRect = (pos) => {
    const wc = state.worldCoords(pos);
    const px = worldCoordToMapPixel(wc.x, wc.z);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const loc = locationIndex.get(`${px.x + dx},${px.y + dy}`);
        if (loc?.exterior?.exteriorData && isInLocationRect(wc.x, wc.z, locationWorldRect(loc, px.x + dx, px.y + dy))) return true;
      }
    }
    return false;
  };

  /** AUDIT-SEATS C4: whether the player still stands in the location `mapId` names - the rect's own edge, and that
   *  location (an arrival said late, once the seats' read answers, is said only there). */
  const stillAt = (mapId) => cx._wasInLocationRect && cx._musicLoc?.mapTableData?.mapId === mapId;
  const _musicLocationType = () => cx._musicLoc?.mapTableData?.locationType ?? 0xffff;
  const _musicLocationIndex = () => cx._musicLoc?.locationIndex ?? -1;

  /** AUDIT 63 F0: PlayerGPS.UndiscoverBuilding for the CURRENT
   *  location, the one closure DFU's quest-side callers share.
   *  TalkManager.cs:2958 (the add-dialog scrub) and Quest.cs:655 (the
   *  tombstone sweep) pass the identical (key, onlyIfResidence:true,
   *  buildingName) triple, so the topic tree and the quest bridge take
   *  the SAME function rather than each minting one.
   *
   *  Keying on the current location is the law, not a shortcut:
   *  PlayerGPS.cs:987-999 resolves the dict from CurrentLocation and
   *  returns early when none is loaded, so a quest that tombstones
   *  while the player is elsewhere is a no-op in DFU too. */
  const undiscoverBuildingHere = (buildingKey, buildingName) => undiscoverBuilding(
    `${cx._questLoc()?.regionIndex ?? -1}:${cx._questLoc()?.name ?? ''}`, buildingKey, true, buildingName ?? null);

  /** QUEST-HOME (Nerd-Garden-Co: "Close both"): every quest site not yet reached whose building a player's home is now,
   *  chosen again in its own town (QuestMachine.reseatHomedSites) - asked whenever the online homes learn of one (the
   *  boot's read, the hub's word, a town's answer) and after a load's layouts stand. Before the quest machine stands it
   *  asks nothing; the load's own ask finds the sites. */
  function homesLearned() {
    try {
      const n = cx.questBridge?.machine?.reseatHomedSites?.() ?? 0;
      if (n) console.log(`[quest] ${n} quest site(s) chosen again: their building is a player's home now`);
    } catch (e) { console.error('[quest] homed sites:', e?.message ?? e); }
  }
  /** QUEST-HOME: a homed site moved - its map mark with it. The old building's record is undiscovered when it bears the
   *  quest's name (the tombstone's own undiscover, Quest.cs:655: residences only, the name matched), and where it did, the
   *  new building is discovered under the quest's name in its town (a record the player's map had, moved). */
  function questSiteMovedHere(place, was) {
    const town = `${was?.regionIndex ?? -1}:${was?.locationName ?? ''}`;
    const had = getDiscoveredBuilding(town, was?.buildingKey);
    const marked = !!had && had.displayName === was.buildingName;
    undiscoverBuilding(town, was?.buildingKey, true, was?.buildingName ?? null);
    const b = marked ? place.siteBuilding?.(cx.questBridge?.machine?.deps?.world ?? null) : null;
    if (b) discoverBuilding(town, { ...b, name: '' }, place.siteDetails.buildingName, questBuildingSource);
  }

  /** AUDIT 63 F49: PlayerGPS.DiscoverBuilding's quest name-override
   *  pair (PlayerGPS.cs:945-959) - CurrentMapID and
   *  TalkManager.IsBuildingQuestResource. Every DiscoverBuilding
   *  caller in DFU takes this arm, so ONE object rides to all three
   *  the port has (the door at worldModes' building entry, the talk
   *  map reveal, and the quest bridge's own hook) rather than each
   *  minting its own. Both members are deferred reads: `topicTree` and
   *  `_questLoc` are declared further down and this object is only
   *  ever CALLED at discovery time. scenes/exterior.js mounts no topic
   *  tree (its own note at the stamp seam records the same stance), so
   *  that host hands nothing and the member behaves as it always did. */
  const questBuildingSource = {
    currentMapID: () => cx._questLoc()?.mapTableData?.mapId ?? 0,
    isBuildingQuestResource: (mapID, buildingKey) => cx.topicTree.isBuildingQuestResource(mapID, buildingKey),
    // AUDIT DISC28 QS-K1: DaggerfallBankManager.IsHouseOwned - DISC28-K's re-stamp (discovery.js restampQuestName)
    // never renames the player's own house, whose stored name is the purchase's, not a quest's
    ownsHouse: (buildingKey) => isHouseOwned(playerEntity.houses ?? [], cx._questRegionIndex(), buildingKey),
  };

  const townTalkHooks = () => ({
    talkEngine: () => cx.talkEngineRef,
    voice,   // a talk answer's voiced line
    renderer, canvas, fetchBytes, playerEntity, palette,
    // LW2: the living world's two doors - an enemy's refusal, and a word noted in the resident's regard (the body's
    // own town answers both: systems/livingWorld/livingTown.js)
    livingTalk: { refuses: (person) => person?.living?.town?.refuses(person) ?? null, talked: (person) => person?.living?.town?.talked(person), caught: (person) => person?.living?.town?.caught?.(person),
      regard: (person) => regardBadge(person?.living?.town?.regardCard?.(person) ?? null),   // the talk panel's regard badge
      kin: (person, talk) => cx.legacyMeetKin(person, talk),   // LEGACY-HOME: one of the player's line, met
      offers: (person, talk) => (livingWorldOn() ? caravanHostOf().offers(person, talk) || (cx._mode() === 'dungeon' && !!cx.livingDivers?.offers(person, talk)) : false) },   // LW11: a caravan's merchant, a pedlar, a carter asks first; LW14: a company below - AUDIT LW-II-2 D4: below alone (one met there and left holding never answers the street's talk)
    legacyTopics: (person) => cx.legacyTopicRows(person),   // LEGACY5: courting, the proposal, the wedding, the family
    livingTone: (person, taste) => person?.living?.town?.toned?.(person, taste),   // LW7: a question's tone, in a resident's regard - TONE-TASTE: as they took it
    // a GETTER, not startLoc's number - see the note above. It is
    // declared below this call, so the arrow defers the read to call
    // time, which is what makes it live in the first place.
    regionIndex: () => cx._questRegionIndex(),
    onCrime: () => cx._crimeResponse(),   // G1: late-bound - the guards mount below
    // GetBuildingList's questor half lands in the pool. Late-bound
    // like onCrime - npcSession mounts below, and the first topics set
    // (the streaming update) runs long after boot.
    onBuildingList: (buildings) => cx.npcSession.buildQuestorPool(buildings),
    // AUDIT 63 F49: TalkManager.cs:1290's map reveal is a plain
    // DiscoverBuilding, which asks IsBuildingQuestResource for itself
    // (PlayerGPS.cs:945-959) - so the seam rides to every caller, not
    // just the door.
    questBuildingSource,
    // AUDIT 58 (talk lane): the mode keys sit UNDER the window gate, and
    // this host's second slot is the mode machine's - a window held
    // there is invisible to townTalk's own `overlay`. `modes` is
    // declared below, so the read is deferred (the regionIndex idiom).
    otherOverlayActive: () => cx.modes?.overlayHeld ?? false,
    otherHudCovered: () => cx.modes?.hudCovered ?? false,   // AUDIT ENH-NOTICE3 C2: the previousWindow chain on the mode host's stack, for the toasts
    keysLive: () => cx._worldKeysLive,   // MODE-WHEEL (AUDIT): KEY-BOOT's gate, for the wheel this rung opens above it - declared below, read deferred
  });

  const staffGates = () => gatesOf(cx._staffHello, Date.now() / 1000);

  return { tvSeaY, refreshSeason, refreshHomeLooks, previewHomeLook, tickSeason, setTransportModeHere, drainExteriorFatigue, survivalEnvNow, gameDaysNow, _musicInLocationRect, _nearRoad, _inAnyLocationRect, stillAt, _musicLocationType, _musicLocationIndex, undiscoverBuildingHere, homesLearned, questSiteMovedHere, questBuildingSource, staffGates, tickerHooks, townTalkHooks, deathPresenter, avoidDeathHook };
}
