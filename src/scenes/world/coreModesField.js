// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the mode machine's hooks, first half - the cards, the sea, the courts, the Hour, the room's foes, the dungeon's doors (the world.js split, WORLD-SPLIT section 3).
// makeCoreModesField(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { iliacRefusalText } from '../../net/accountClient.js';
import { betterAmbience } from '../../systems/betterAmbience.js';
import { partyOnlyQuestShare } from '../quest/questFoeHost.js';
import { GATE_TEXT } from '../gate/gatePool.js';
import { SD_REALM_FOG } from '../../world/superDungeon/sdRealm.js';
import { SD_SKY_STEPS } from '../../render/superDungeon/sdSky.js';
import { sdLampDimInto } from '../superDungeon/sdArenaWatch.js';
import { SD_HALO_GAIN } from '../../render/superDungeon/sdHalo.js';
import { GATE_NO_TEXT } from '../../net/gate/gateLink.js';
import { sdBeamDraws } from '../superDungeon/sdRemnantRig.js';
import { sdEndingStoneLight } from '../../ui/superDungeon/sdMarksView.js';
import { skyGain } from '../../render/deadlands.js';
import { gateAdmits } from '../../net/gate/gateLaw.js';
import { COURT_FOG } from '../../world/gate/gateArena.js';
import { isIronman } from '../../systems/deathModes.js';
import { worldViewportRect } from '../../ui/hud/hudLarge.js';
import { projectToScreen } from '../../player/tapRay.js';
import { locationBuildings } from '../../systems/talk/talkTopics.js';
import { readBankCabinLink } from '../../systems/boatCabinOwnership.js';
import { getFloat } from '../../systems/settings/settings.js';
import { TERRAIN_SIZE } from '../../world/terrain/terrainSampler.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { applyWeaponPose, weaponPoseOf } from '../../combat/playerWeapon.js';
import { FOES_STALE_MS } from '../../net/online.js';
import { markDungeonStarted } from '../../systems/travel/mapNotes.js';
import { homeTownBlocks } from '../../systems/online/onlineHomes.js';
import { realmGoldAct } from '../../systems/realmSaves.js';
import { characterIdOf } from '../../systems/characterId.js';
import { wildHere } from '../../systems/wild/wildZone.js';
import { sampleWeatherIndoors } from '../../systems/weather/weatherSim.js';
import { isStaff } from '../../net/staffCommands.js';
import { fieldOfPixelLocal } from '../../systems/weather/weatherField.js';
import { DUNGEON_AMBIENT } from '../../world/dungeon/dungeonLights.js';
import { banksOverhaulEnteredBuilding } from '../../systems/banksOverhaulHost.js';
import { isBuildingOpen } from '../../systems/buildingLocks.js';
import { skyMinutes } from '../../systems/worldTick.js';
import { dateFromClassicMinutes } from '../../systems/gameDate.js';
import { ActionTextBox } from '../../ui/actionText.js';
import { wrapTutorialText } from '../../systems/tutorials.js';
import { minuteNow } from './time.js';
import { csaCall } from './sailing.js';
import { rememberTransportOf } from './rememberTransportHost.js';

export function makeCoreModesField(cx) {
  const { NO_SD_BEAMS, NO_SD_LIGHTS, _courtBeds, _courtCentre, _courtSea, _gateFloor, _hoverPeerPick, _musicInLocationRect, _musicLocationType, _noteSpawnCleared, _onlineWorldSession, _questBoxHoldsFoes, _questLoc, _questRegionIndex, _sdBeamDraws, _sdHollowHaze, _sdHourLights, _sdLampDim, _sdRiftSky, _sdStoneLight, _spawnGuards, _spawnLedger, _spawnSeen, _standLooseFoe, actSend, allyMarksNear, allyTargetPick, arenaBouts, arenaRivalBody, arrestFlow, bannerPass, blocks, built, cam, cameraRecoiler, campRest, canPostItemInChat, cancelPartyRestStart, cancelRestArm, canvas, caravanRooms, cardStakes, castAtAllyDoor, checkCanceledByFollower, classicDeathReset, climateAt, climbFeel, courtFogNow, crewAshore, csa, csaActivate, csaActivationPick, csaDrawParticlesBlended, csaDrawParticlesOpaque, csaDrawWindWidget, csaFrame, csaOn, csaOnTransition, csaRuntime, deadlandsPass, deadlandsSeconds, doorToken, drawPeerBodies, drawPeerNames, drawSdArenaReads, drawVeiledPeerBodies, duelEnemyNear, dungeonAuthority, dungeonTierSay, dwPlayer, enterLinkedBankCabin, fallenTargetPick, fieldCookNow, floorPool, gambitClaims, gambitDoor, gamepad, gateCourt, gateLink, gateVeil, handOverRoomFoes, hitSend, iliacClaims, iliacDoor, instanceDoor, keys, latch, legacyDeathReset, livingRoomLines, locationIndex, lockOn, lootLines, makeFamilyBodies, mapNoteIdOf, maps, markPartyRestSpent, navalCrewBars, navalStow, navalTransition, ohDungeonOf, onlineCheckpoint, onlineOn, openCompanionPack, openRevenantFate, outsideView, partyMateLevels, partyOnMaps, partyRestGate, partyRestHere, peerHoverName, peerTorchLights, peersNear, plaquePeerAct, player, playerTicker, playerTravelPixel, pointerSurfaces, postItemInChat, profClickPress, professionMarks, questShareSeam, raiseFallenDoor, realmSession, renderer, respawnOnlinePlayer, restandHeight, revenantAshore, runEncounterTick, sailingCabins, sdBeamPassOf, sdBlows, sdCastBack, sdFightLink, sdFx, sdHallWord, sdHaloPassOf, sdHollowDoorsOf, sdHomeAge, sdHomeAt, sdMotesPassOf, sdRiftLookOf, sdRiftOf, sdRiftPassOf, sdSay, sdSkyClockNow, sdSkyLookNow, sdSkyPassOf, sdSpoilsPool, sdVeilAim, sdWayBack, sdWayHome, seatOut, seatedPeerFeet, socialFwd, state, strangerRestGate, survivalEnvNow, teleportPrompt, touch, townTalk, transferToCemeteryArm, walkMode, wdunLeft, weaponRig, weatherOverride, wildBodiesNow, wildDungeonGate, wildDungeonIsOpenHere, wildHallHere, wildSpellMarks, wildSpellOut, wildStrikeOut, worldPublish } = cx;

  // the mod listens on PlayerEnterExit.OnTransitionInterior, so its bank-quality box rides the door every building passes
  const bankQualityBox = () => {
    const b = cx.modes?.interiorBuilding;
    const line = b ? banksOverhaulEnteredBuilding({ buildingType: b.buildingType, isOpen: isBuildingOpen(b.buildingType, dateFromClassicMinutes(Math.floor(skyMinutes())).hour) }) : null;
    if (line) townTalk.showOverlay(new ActionTextBox(wrapTutorialText(line)));
  };

  return {
    climbFeel,   // CLIMB4: the one body's climb camera - the modal frames take it after their own motor step
    outsideView,   // RW1: the street through a building's glass (render/realWindows.js)
    instanceDoor,   // INSTANCES: public or an instance, at the door (scenes/instanceDoor.js)
    seatedPeers: () => seatedPeerFeet(),   // CARDS2b (AUDIT CARDS B3): the others' seated feet, in this room's scene - their seats are taken
    cardOnline: { ok: () => !!cx.online?.holdemOk, send: (w) => !!cx.online?.sendHoldem(w), id: () => cx.online?.id ?? null, welcomes: () => cx.online?.holdemWelcomes ?? 0, room: () => cx.online?.room ?? null },   // CARDS5: the relay that deals - a word to the room's card table, and who I am at it; CARDS6: the room a stake names
    cardStakes,   // CARDS6: a realm character's stakes at a relay's gold table (null off the realm)
    // CARDS10: the relay that deals Iliac Hand - a word to the room's Iliac table, who I am at it; a ranked seat's deck
    // vouched for by the service (a realm character's own cards, the record checkpointed first); the results carried
    gambitOnline: { ok: () => !!cx.online?.gambitOk, send: (w) => !!cx.online?.sendGambit(w), id: () => cx.online?.id ?? null, now: () => Date.now() + cx._sharedOffsetMs, welcomes: () => cx.online?.holdemWelcomes ?? 0 },   // the relay's King's Gambit table - Iliac Hand's hooks, its own send
    iliacOnline: { ok: () => !!cx.online?.iliacOk, send: (w) => !!cx.online?.sendIliac(w), id: () => cx.online?.id ?? null, now: () => Date.now() + cx._sharedOffsetMs, welcomes: () => cx.online?.holdemWelcomes ?? 0 },   // AUDIT CARDS-6 E5: my socket's welcomes (the card tables' one count)
    iliacRanked: {
      // AUDIT CARDS-6 E14: a guest's account is offered no ranked seat - it was, and every vouch it asked failed
      why: () => (!realmSession ? 'Ranked games are a realm character\'s - its cards are the ones the realm keeps.' : !iliacDoor.me() ? 'Sign in to play ranked.' : iliacDoor.guest() ? iliacRefusalText('ranked-needs-account') : null),
      vouch: async (deck) => {
        if (!realmSession) return { ok: false, why: 'Ranked games are a realm character\'s.' };
        // A read (realmGoldAct's `read`): the order moves nothing on the record, so an answer lost is "not
        // answering", never the session's end. Asked as an act (`needsAnswer`), a lost answer or a `seq` was
        // `unknown`, and the player was thrown to the title menu for asking to play cards.
        const r = await realmGoldAct({ session: realmSession, checkpoint: () => onlineCheckpoint(), read: true, call: (realm) => iliacDoor.deck({ character: characterIdOf(playerEntity), realm, deck }) });
        if (r?.ok && typeof r.data?.order === 'string') return { ok: true, order: r.data.order };
        return { ok: false, why: iliacRefusalText(r?.error, r?.card) };   // AUDIT CARDS-6 E14/D7: in Iliac Hand's words, a short deck's card named
      },
      board: () => iliacDoor.board(),   // the season's board (iliac.js iliacBoardOf)
    },
    iliacClaims,
    gambitSeason: { board: () => gambitDoor.board() },   // The King's Gambit's season board (gambit.js gambitBoardOf)
    gambitClaims,   // its rated results carried to the service
    sailingCabin: sailingCabins,
    caravanRoom: caravanRooms,   // WAGONS1
    linkedBankCabin: () => readBankCabinLink(playerEntity.boatCabinLink),
    enterLinkedBankCabin: () => enterLinkedBankCabin(),
    // WEATHER3b / AUDIT WEATHER3 R3: the world weather map over the place the player is inside - the building's pixel,
    // or the dungeon's own (playerTravelPixel answers both) - every indoor frame; nothing under a ?weather pin
    weatherIndoors: () => {
      if (weatherOverride) return;
      const p = playerTravelPixel();
      sampleWeatherIndoors(Math.floor(playerTicker.classicMinutes), maps.getClimateIndex(p.x, p.y), fieldOfPixelLocal(p.x, p.y, TERRAIN_SIZE / 2, TERRAIN_SIZE / 2), climateAt);
    },
    // TERRAIN-SCALE1: a raw scene height - the interior cache's legacy frame - stood again on today's ground
    restandSceneHeight: (y, x, z, was) => restandHeight(y - state.compensation[1], x, z, was) + state.compensation[1],
    // JAN1: the pose is the player's - a door in or out hands the pair through these (HARD2c's one home).
    // HERE, in the mode machine's own bag - worldModes reads host.weaponPose / host.applyWeaponPose at
    // every door; JAN1 had put them in the inventory window's deps, which never read them, so no door handed the
    // pose and each rig kept its own (a drawn weapon vanished indoors; a left hand came back as a fist).
    weaponPose: () => weaponPoseOf(weaponRig.playerWeapon),
    applyWeaponPose: (p) => applyWeaponPose(weaponRig.playerWeapon, p),
    // PARTY-REST2: shared with this host's own outdoor toggleRest and dungeonContext.js's - see partyRestGate's doc comment.
    partyRestGate: () => partyRestGate(),
    questBoxHoldsFoes: () => _questBoxHoldsFoes(),   // QUEST-POPUP-PAUSE: the interior pools' half - offline, a quest box on top holds them
    // shared with this host's own outdoor toggleRest and dungeonContext.js's, forwarded the same
    // way partyRestGate itself already is - see markPartyRestSpent's own doc comment for the bug this closes.
    markPartyRestSpent: () => markPartyRestSpent(),
    cancelPartyRestStart: () => cancelPartyRestStart(),   // PARTY-REST29: a rest window closed unrested, indoors or underground
    partyRestHere: () => partyRestHere(),   // OVH4: whether a rest here is the party's - the party card on either skin (restDoor.js)
    // shared with this host's own outdoor toggleRest and dungeonContext.js's - see strangerRestGate's doc comment.
    strangerRestGate: () => strangerRestGate(),
    campRest,   // CAMP-ROLL: the camp's one roll, for the dungeon's rest bag (worldModes.js forwards it)
    // shared with this host's own outdoor rest deps and dungeonContext.js's, forwarded the same way
    // partyRestGate/strangerRestGate already are - see outdoorRestDeps' own `onEnemyBreak` doc comment.
    onEnemyBreak: () => { playerEntity._restEnemyBreakAt = performance.now(); },
    // PARTY-REST19: shared with this host's own outdoor rest deps and dungeonContext.js's, forwarded the same
    // way onEnemyBreak already is - see checkCanceledByFollower's own doc comment.
    canceledByFollower: () => checkCanceledByFollower(),
    // ONLINE1: the peers in a modal mode - their billboards on the mode's own pass, their names after its HUD
    // (player report: "Werewolf morrowind sprite not showing online"): AND the peerRiders layer's -
    // a beast walks into a building or a dungeon (a rider never does: a door dismounts), and the modal passes
    // (worldModes' dungeon and interior billboard runs) draw only this hook - without it the lycanthrope that layer
    // now draws, which the enemy sprite gives way to, would be nothing at all indoors and underground
    // (and DISC23-B's walkers: a peer standing as their chosen set gives the class sprite way just the same, so the
    // merge of the two hands their batches here too)
    extraBillboards: () => [...(cx.remotePlayers?.batches() ?? []), ...(cx.peerRiders?.batches() ?? []), ...(cx.peerWalkers?.batches() ?? []), ...(gateCourt?.batches() ?? []), ...(sdSpoilsPool?.batches() ?? []), ...(csaOn() && !cx.modes?.sailingCabin ? csa.batches() : []), ...((cx.modes?.mode ?? 'exterior') === 'dungeon' ? arenaBouts.batches() : []), ...(cx.dungeonServerFoes()?.batches() ?? [])],   // WB4: and the Burning Court's boss; CSA-C: a boat's crew and lanterns where it stands indoors (CABIN-HULL: never in a ship's cabin - the fleet's are the street's)
    // In a dungeon the server runs, its enemies update once per frame and get my swings, shots, and casts first.
    serverFoesFrame: (dt, eye, feet) => { cx.dungeonServerFoes()?.frame(dt, eye, feet); },
    serverStands: () => !!cx.dungeonServerFoes(),
    serverSwing: (weapon, eye, dir, inView, o) => cx.dungeonServerFoes()?.swing(weapon, eye, dir, inView, o) ?? false,
    serverShoot: (weapon, eye, dir, o) => cx.dungeonServerFoes()?.shoot(weapon, eye, dir, o) ?? false,
    serverCast: (sp, eye, dir, cast, o) => cx.dungeonServerFoes()?.cast(sp, eye, dir, cast, o) ?? false,
    serverSpend: (cost) => cx.dungeonServerFoes()?.spend(cost) ?? false,
    drawModeMeshes: () => { cx.dungeonServerFoes()?.drawMeshes(renderer); if (csaOn() && !cx.modes?.sailingCabin) { csa.draw(renderer); csaDrawParticlesOpaque(); } },   // CSA-C: a boat placed on a dungeon's water (UpdateBoatVisibility's inside arm keeps it active there); CSA-F: its wake's and splashes' quads and its flag; CABIN-HULL: never in a ship's cabin - the fleet kept afloat there is the street's, and her hull drawn round the room cut its floor into planks and holes
    csaDrawParticlesBlended: () => { if (csaOn() && !cx.modes?.sailingCabin) csaDrawParticlesBlended(); },   // CSA-F: ...and its drops, after the mode's last world draw (CABIN-HULL: none below deck)
    modeLights: () => (csaOn() && !cx.modes?.sailingCabin ? csa.lights(cam.pos) : []),   // CSA-C: ...and its lit lanterns (CABIN-HULL: none lights her cabin from outside)
    csaActivationPick: (eye, dir) => csaActivationPick(eye, dir),   // CSA-D: ...and the one ray on it, in the building's or the dungeon's ladder
    csaActivate: (pick) => csaActivate(pick),
    livingBillboards: () => (cx.livingIndoors?.batches() ?? []),   // LW8: the residents inside, on the building's own pass
    drawLivingBodies: (canvas, proj, view, eye, dt) => { cx.livingIndoors?.drawBodies(canvas, proj, view, eye, dt); },   // and their Morrowind bodies, before it
    cardRegularBillboards: () => cx.cardRegularBodies?.batches() ?? [],   // CARDS4b: the card table's regulars, on the building's pass beside them
    drawCardRegulars: ({ proj, view, eye }) => cx.cardRegularBodies?.draw(canvas, { proj, view, eye }),   // CARDS4b: their bodies, after the peers'
    cardRegulars: (list, dt, eye) => {
      if (!list?.length) { if (cx.cardRegularBodies) { cx.cardRegularBodies.destroy(); cx.cardRegularBodies = null; } cx._cardBarks = []; return; }   // AUDIT CARDS-3 B10: its doll textures with it
      cx.cardRegularBodies ??= makeFamilyBodies();
      cx.cardRegularBodies.begin();
      for (const m of list) cx.cardRegularBodies.stand(m.res, m.feet, m.yaw, false, m.st);
      cx.cardRegularBodies.end(dt, eye);
      cx._cardBarks = list.filter((m) => m.say).map((m) => ({ id: m.res.id, name: m.res.name, feet: m.feet, text: m.say }));
    },
    livingPersonsAct: (eye, dir, nearer) => !!cx.livingIndoors?.size && townTalk.tryActivate(eye, dir, cx.livingIndoors.seats(), Math.min(nearer, cx.modes?.interiorCollider?.raycast(eye, dir, 80) ?? Infinity)),   // LW8: ...and the street's own talk ray on them - AUDIT LW-ROOMS: never through the room's walls (a bare wall is nothing to press, so the ray reached a drinker behind it)
    livingSpeech: ({ proj, view, eye, dt }) => livingRoomLines(proj, view, eye, dt),   // LW8b: ...and what they say, over their heads
    csaDrawWindWidget: () => csaDrawWindWidget(),   // the wind widget over a mode's HUD
    csaOnPlayerDeath: () => { if (csaRuntime) csaCall(() => csaRuntime.OnPlayerDeath()); },   // (the audit): PlayerEntity.OnDeath and OnExhausted reach ComeSailAway.OnPlayerDeath in every mode (Start 1059-1060)
    csaFrame: (dt, axes) => { cx._csaAxes = axes; csaFrame(dt); },   // CSA-C: a MonoBehaviour's Update and LateUpdate indoors too - a boat placed on a dungeon's water is baked, lit and drawn there; CSA-J (the audit): from the modes' frame, after its motor, on its axes
    onTransitionInterior: () => { navalStow(); csaOnTransition(); navalTransition(); bankQualityBox(); },   // CSA-C: PlayerEnterExit.OnTransitionInterior; NAV-H: a building has no sea
    onTransitionExterior: () => { rememberTransportOf(cx).onExit(); navalStow(); csaOnTransition(); navalTransition(); },   // CSA-C: PlayerEnterExit.OnTransitionExterior; NAV-H: a fresh sea at the door
    gateCourtLights: () => gateCourt?.lights() ?? [],   // WB4: the glow on him, in the court's light channel
    gateBoss: () => gateCourt?.target() ?? null,   // him as a body my blows meet
    gateFloor: () => { _gateFloor.xa = gateLink?.state()?.xa ?? _gateFloor.none; _gateFloor.now = Date.now() + cx._sharedOffsetMs; return _gateFloor; },   // the walkways laid between the courts, on the relay's clock (one object, refilled - AUDIT WB D10's law)
    onBossHit: (hit) => !!gateCourt?.hit(hit),   // a blow's number on him, out to the room
    onBossTrap: (trap) => !!gateCourt?.trapped(trap),   // a soul trap laid on him - the court rolls it at his fall
    bossTrapNow: () => gateCourt?.trapNow?.() ?? null,   // AUDIT WBX F6: my trap running on him, for a recast to renew
    gateCrystals: () => gateCourt?.crystalTargets() ?? null,   // WB9c: the Reckoning's crystals as bodies my blows meet
    onCrystalHit: (hit) => !!gateCourt?.crystalHit(hit),   // WB9c: a blow's number on one, out to the room
    gateHost: () => gateCourt?.hostTargets() ?? null,   // his host as bodies my blows meet
    onHostHit: (hit) => !!gateCourt?.hostHit(hit),   // a blow's number on one, out to the room
    arenaRival: () => arenaRivalBody(),   // my opponent on a relay's sand, as a body my blows meet
    wildBodies: () => wildBodiesNow(),   // PVPDUNGEON: the fair players' bodies, for the dungeon's own swing
    wildStrike: (id, weapon, swing, o) => wildStrikeOut(id, 'melee', weapon, swing, 0, o),
    wildSpellMarks: () => wildSpellMarks(), wildSpellOut: (id, sp) => wildSpellOut(id, sp),   // PVPDUNGEON: spells at strangers underground, as above ground
    onArenaHit: (hit) => !!cx.arenaOnline?.hit(hit),   // a blow's number on them, out to the referee
    // HIS SPOILS ON THE FLOOR, pressed - the pool's resting pieces as targets, their words and their items for the
    // plaque, and the press that takes one into the pack (the court's dungeon arm, worldModes.js standCourt); SD9e: in the
    // Hour, the Brass Remnant's (standSdRealm) - the floor of the place I stand in
    spoilTargets: () => floorPool()?.targets() ?? null,
    spoilName: (key) => floorPool()?.nameOf(key) ?? null,
    spoilContents: (key) => floorPool()?.contentsOf(key) ?? null,
    takeSpoil: (key) => !!floorPool()?.pick(key),
    sdLampDim: () => (sdFightLink ? sdLampDimInto(sdFightLink.state(), sdFightLink.now(), _sdLampDim) : null),   // S7: the Reset's dimming of the arena's lamps (worldModes.js realmLightsWith), kept
    sdRealmLights: () => {   // SD9e: its spoils' light, first in the Hour's channel; SD16: and its landings' flashes
      const lit = sdSpoilsPool?.lights() ?? NO_SD_LIGHTS, fx = sdFx && sdFightLink ? sdFx.lights(sdFightLink.now()) : NO_SD_LIGHTS;
      const stone = sdEndingStoneLight(cx.modes?.sdRealmSlot?.() ?? null, deadlandsSeconds(), _sdStoneLight);   // the Ending's stone in the hall
      const hearts = cx.modes?.dungeonCtx?.sdRemnantLights?.() ?? NO_SD_LIGHTS;   // S8: the hearts' lights first - never the ones dropped
      if (!fx.length && !stone && !hearts.length) return lit;
      // AUDIT SD III (V5): one kept list, filled in place - three spreads and a light made every frame (1.4 KB)
      _sdHourLights.length = 0;
      for (let i = 0; i < hearts.length; i++) _sdHourLights.push(hearts[i]);
      for (let i = 0; i < lit.length; i++) _sdHourLights.push(lit[i]);
      for (let i = 0; i < fx.length; i++) _sdHourLights.push(fx[i]);
      if (stone) _sdHourLights.push(stone);
      return _sdHourLights;
    },
    // the Deadlands' sea and sky, in the dungeon arm's world pass after the court's solid geometry - in the court's
    // own air (the renderer's fog as it set it for the court, the sky's light following the lane's with the fog's colour)
    drawGateBackdrop: ({ proj, view }) => {
      const d = deadlandsPass();
      if (d?.draw(proj, view, _courtSea, deadlandsSeconds(), courtFogNow(), skyGain(renderer._fogColor, COURT_FOG.color))) renderer.markForeignPass();
    },
    // The Hour's sky (render/superDungeon/sdSky.js, Super-Dungeons.md section 7): after the realm's solid geometry,
    // before its flats, on the realm's anchored clock (the Deadlands' own, anchored to the relay's, so every screen
    // shows one moment), in its haze and at its light's gain (skyGain over the realm's fog).
    drawSdSky: ({ proj, view }) => {
      const p = sdSkyPassOf();
      p?.paint(deadlandsSeconds(), courtFogNow(), sdSkyLookNow(), renderer.worldViewportPx ?? [0, 0, renderer.gl.drawingBufferWidth, renderer.gl.drawingBufferHeight]);   // the map's next quadrant, before the fetch
      if (p?.draw(proj, view, deadlandsSeconds(), courtFogNow(), skyGain(renderer._fogColor, SD_REALM_FOG.color), sdSkyClockNow())) renderer.markForeignPass();   // SD-LOOK S7: its face tells the fight
    },
    // (Super-Dungeons-Look.md sections 1-2): THE RIFT'S WINDOW, ITS FLOOR LIGHT AND ITS HEART, THE RETURN'S WINDOW HOME -
    // after the flats, in the place's own air: the window reads the Hour's own painted sky (the very map, painted here a
    // quadrant a frame in the Hollow - in the Hour the sky's own paint keeps it), the Return's the world's hour
    drawSdRift: ({ proj, view, eye, end }) => {
      const sky = sdSkyPassOf(), pass = sdRiftPassOf(), fog = courtFogNow(), inHour = cx.modes?.sdRealmSlot?.() != null;
      if (sky && !inHour) sky.paint(deadlandsSeconds(), _sdHollowHaze, sdSkyLookNow(), renderer.worldViewportPx ?? [0, 0, renderer.gl.drawingBufferWidth, renderer.gl.drawingBufferHeight]);
      if (sky) { _sdRiftSky.map = sky.map.texture; _sdRiftSky.seconds = deadlandsSeconds(); _sdRiftSky.gain = inHour ? skyGain(renderer._fogColor, SD_REALM_FOG.color) : 1; }
      const look = end.sdEndLook?.(eye, sky ? _sdRiftSky : null, minuteNow() / 60);
      sdVeilAim(proj, view, look?.window?.model ?? look?.bay?.model);
      let drew = !!sky && !inHour;
      if (look && pass?.draw(proj, view, look, fog, renderer.lightingLane ? SD_SKY_STEPS.lane : SD_SKY_STEPS.classic)) drew = true;
      if (sdHaloPassOf()?.draw(proj, view, end.sdEndHalos?.() ?? [], fog, renderer.lightingLane ? SD_HALO_GAIN.lane : SD_HALO_GAIN.classic)) drew = true;
      if (drew) renderer.markForeignPass();
    },
    // WB4: the telegraph on the court's floor, in the dungeon arm's world pass - fogged as the floor is; WB6b: and the
    // air's life after it (the embers and the ash, render/deadlands.js drawLife), in the same air and the sky's light
    drawGateBodies: (canvas, proj, view, eye, dt) => { gateCourt?.drawBodies(canvas, proj, view, eye, dt); },   // the court's creatures in their Morrowind bodies
    drawGateCourt: ({ proj, view, eye }) => {
      const fog = courtFogNow();
      const told = gateCourt?.drawPass(proj, view, eye, performance.now() / 1000, fog);
      const glow = skyGain(renderer._fogColor, COURT_FOG.color);
      const lived = deadlandsPass()?.drawLife(proj, view, _courtCentre, deadlandsSeconds(), fog, glow, _courtBeds, renderer.worldViewportPx?.[3]);
      if (told || lived) renderer.markForeignPass();
    },
    // SD8d: the Brass Remnant's blows on the arena's floor, in the dungeon arm's world pass - fogged as the floor is; SD9e:
    // and its spoils' loot lines, in the same pass; and the Hour's motes (render/superDungeon/sdMotes.js), in its fog and its sky's light;
    // and its blows' sparks (scenes/superDungeon/sdFx.js, the gate's spark pass) on the fight's clock; and the Hour-Hand's
    // beam (render/superDungeon/sdBeam.js) out of its pointing hand
    drawSdTelegraph: ({ proj, view, eye }) => { const t = performance.now() / 1000, fog = courtFogNow(); const blows = !!sdBlows?.drawPass(proj, view, eye, t, fog), lines = !!sdSpoilsPool?.drawPass(proj, view, eye, t, fog); const motes = !!sdMotesPassOf()?.draw(proj, view, deadlandsSeconds(), fog, skyGain(renderer._fogColor, SD_REALM_FOG.color), renderer.worldViewportPx?.[3]); const sparks = !!(sdFx && sdFightLink && sdFx.draw(renderer.gl, proj, view, eye, sdFightLink.now(), fog, renderer.worldViewportPx?.[3])); const beams = sdFightLink ? sdBeamDraws(sdFightLink.state(), sdFightLink.now(), _sdBeamDraws) : NO_SD_BEAMS; const beam = beams.length > 0 && !!sdBeamPassOf()?.draw(beams, proj, view, eye, t, fog); const reads = drawSdArenaReads(proj, view, fog); if (blows || lines || motes || sparks || beam || reads) renderer.markForeignPass(); },   // S7: and the arena's reads
    deadlandsSeconds: () => deadlandsSeconds(),   // the court's flash and the shards' drift keep the sky's clock
    staffTeleportHeld: () => cx.staffTeleportHeld,
    canVisitPrivateRoom: () => !seatOut() && isStaff(cx._staffGlyphs) && !!cx.chatLinks.get('world')?.staffTeleportOk,
    gateVeil: () => gateVeil,   // WB6c: the step through the gate's fire, both ways
    // AUDIT WB B5: why the gate's door refuses the step now it has closed, or null - no relay to hold the court, its
    // master fallen, or sealed while the fire burned (the pool's own words where it has them)
    gateRefusal: (g) => (!cx.online?.gateOk || cx.online?.terminal ? GATE_TEXT.notYet
      : Number.isFinite(gateLink?.fellAt(g.day)) ? GATE_NO_TEXT['the gate is closing']
        : !gateAdmits(g.day, Date.now() + cx._sharedOffsetMs) ? GATE_TEXT.sealed : null),
    drawPeerNames: ({ proj, view, eye }) => drawPeerNames(proj, view, eye),
    drawCompanionBars: ({ proj, view, eye }) => navalCrewBars(proj, view, eye),   // CREW-COMPANIONS: my companions' green bars indoors and underground
    drawPeerBodies: ({ proj, view, eye }) => drawPeerBodies(proj, view, eye),
    // (the Loot arc): the lines of light over a body or a pile holding a Rare or better, in the dungeon arm's and the
    // interior arm's world passes - the mode's own finds, fogged as the renderer set the mode's air
    drawLootLines: ({ proj, view, eye, finds }) => {
      if (lootLines.draw(finds, proj, view, eye, performance.now() / 1000, { mode: renderer._fogMode, density: renderer._fogDensity, range: renderer._fogRange, color: renderer._fogColor, camPos: renderer._camPos, focus: renderer._focus })) renderer.markForeignPass();
    },
    peerLights: (o) => peerTorchLights(o),   // the others' torches, for the dungeon's and the interior's light lists   // the others' bodies, after the player's own
    // CROWN-HALL: a crown's banners in its throne room - the street's cloth (render/bannerPass.js) under the dungeon's own
    // light, no wind indoors; `banners` the dungeon host's records, `eye` its view's
    drawDungeonBanners: ({ banners, proj, view, eye }) => {
      if (banners?.length && bannerPass?.draw(banners, proj, view, new Float32Array(eye), performance.now() / 1000, {
        light: { sunDir: renderer._lightDir, amb: renderer._ambient, sunCol: renderer._sunColor, sunScale: renderer._sunScale, moonDir: renderer._moonDir, moonScale: renderer._moonScale, moonCol: renderer._moonColor },
        wind: 0,
        fog: { mode: renderer._fogMode, density: renderer._fogDensity, range: renderer._fogRange, color: renderer._fogColor, camPos: renderer._camPos, dw: renderer._dwFog, focus: renderer._focus },
      })) renderer.markForeignPass();
    },
    drawVeiledPeerBodies: () => drawVeiledPeerBodies(),   // INVIS-LOOK: and the concealed ones, after the opaque world
    // the plaque names another player in a building and underground too - the SAME pick and the SAME
    // words the street uses, over the mode's own eye (peersNear's feet are in whichever scene stands, onlineToScene)
    // AUDIT DROPS E3: the plaque's peer pick is the F KEY's OWN RAY in every mode (`cam.pos` and the same forward
    // socialInteract casts), not the mode's eye - in third person the two differ, and the law is "never name a
    // player the key would not reach"
    peerHoverPick: () => _hoverPeerPick(cam.pos, socialFwd()),
    peerHoverName: (key) => peerHoverName(key),
    allyTarget: allyTargetPick,   // AUDIT ALLY-CAST A3: the dungeon's own cast engine asks the same pick, and leaves through the same door
    castAtAlly: castAtAllyDoor,
    fallenTarget: (eye, dir, reach) => fallenTargetPick(eye, dir, reach),   // RESURRECT1: the dungeon's cast engine raises the same bodies
    raiseFallen: (f) => raiseFallenDoor(f),
    plaquePeerAct: (eye, dir) => plaquePeerAct(eye ?? cam.pos, dir ?? socialFwd()),   // ACT-MENU: the building's and the dungeon's press on a player the plaque lit, on the press's own ray (AUDIT DISC7 A9)
    pointerSurfaceUp: () => pointerSurfaces.size > 0,   // AUDIT DROPS E1: the plaque comes down under the F-menu, the chat and the friends panel indoors and underground too (AUDIT-WH2 L3-F3's law, the street's own term)
    wildDungeonGate: (hit, fromLoad) => wildDungeonGate(hit, fromLoad),   // PVPDUNGEONS: only the day's halls open, an hour's lock after leaving one
    wildDungeonElite: () => wildDungeonIsOpenHere(),   // PVPDUNGEONS: every open hall is an elite dungeon
    wildHallRing: () => wildHallHere()?.ring ?? 0,   // PVPDUNGEONS: its tier
    wildHallEpoch: () => { const h = wildHallHere(); return h ? (cx._wdunEpoch.get(h.key) ?? 0) : 0; },   // PVPDUNGEONS: its reset's epoch
    wildNoBank: () => { if (!wildHere()) return false; townTalk.say('There are no banks in the mountains.'); return true; },
    wildNoHouse: () => { if (!wildHere()) return false; townTalk.say('No house is for sale in the Wrothgarian Mountains.'); return true; },   // PVPDUNGEONS   // PVPDUNGEONS: no banks, so no houses either
    onDungeonLeave: () => { if (cx._wdunInside) wdunLeft(false); const n = handOverRoomFoes(); if (n) console.info(`[foes] handed ${n} quest foe(s) at the dungeon's door`); doorToken.leaving(); cx.gatherHost?.leaveDungeon(); worldPublish(performance.now(), true); },   // WORLD1: the room's memory goes out while the dungeon still stands; QUEST-PARTY phase 3c: my shared quest's foes to the party who stay   // DOOR-TOKEN: the cell outside's token, if the walk to the door did not mint it
    // OH-D: the four DFU events There's a Hole in the Bottom of the Ocean subscribes to (its Install), raised by the doors
    onSetDungeon: (ctx) => { markDungeonStarted(mapNoteIdOf(cx.modes?.layingOutLocation ?? locationIndex.get(`${playerTravelPixel().x},${playerTravelPixel().y}`))); return cx.ohAbyss?.onDungeonSet(ohDungeonOf(ctx)); },   // DaggerfallDungeon.OnSetDungeon (its answer is awaited); the map marks it started
    onTransitionDungeonInterior: (ctx) => { navalStow(); cx.ohAbyss?.onDungeonEntered(ohDungeonOf(ctx)); csaOnTransition(); dungeonTierSay(); navalTransition(); },   // PlayerEnterExit.OnTransitionDungeonInterior (CSA-C: Come Sail Away's OnTransition after OceanHoles' - the mods' load order); TIER1: the tier said, online
    onFailedTransition: () => { cx.ohAbyss?.onTransitionFailed(); },   // PlayerEnterExit.OnFailedTransition
    onTransitionDungeonExterior: () => { rememberTransportOf(cx).onExit(); navalStow(); cx.ohAbyss?.onDungeonExited(); csaOnTransition(); navalTransition(); },   // PlayerEnterExit.OnTransitionDungeonExterior (and Come Sail Away's)
    onEnemySpawn: (rec) => { const d = ohDungeonOf(cx.modes?.dungeonCtx); if (d) cx.ohAbyss?.onEnemySpawned(d, d.foeView(rec)); },   // OH-E: GameManager.OnEnemySpawn
    // OH-E: OceanHoles.LateUpdate's presentation over the bound abyss, or null - off the dungeon's own water fog and
    // PlayerAmbientLight's DungeonAmbientLight (the component the port always has), DungeonAmbientLightScale on top
    abyssPresentation: (ctx) => {
      const fog = cx.ohAbyss && ctx?.abyss?.waterFog?.();
      if (!fog) return null;
      const p = cx.ohAbyss.presentation({ fogColor: [...fog.color].slice(0, 3).concat(1), dungeonAmbient: [...DUNGEON_AMBIENT, 1] }, getFloat('Enhancements', 'DungeonAmbientLightScale', 0, 1));
      return p ? { ...p, fogColor: p.fogColor.slice(0, 3) } : null;
    },
    onInteriorLeave: () => { const n = handOverRoomFoes(); if (n) console.info(`[foes] handed ${n} foe(s) at the building's door`); doorToken.leaving(); worldPublish(performance.now(), true); },   // WORLD6a: and a building's while the building still stands; QUEST-PARTY phase 3b: my foes there to the players who stay   // DOOR-TOKEN: and the street's token
    // The building pool's net: the room's own lane: my foes out, a peer's in as puppets, a blow on a peer's foe to
    // its owner (marked `own`); the frame is the room's, as a pose's is (the interior rides the exterior's frame, so
    // its height sheds the origin's vertical shift). Null offline.
    interiorFoesNet: () => (cx.online ? {
      room: () => cx.online?.room ?? null,
      inRoom: (k) => cx.online?.inRoom?.(k) ?? false,
      selfId: () => cx.online?.id ?? null,
      peers: peersNear,
      now: () => performance.now(),
      staleMs: FOES_STALE_MS,
      onPeerHit: (hit, fate) => hitSend({ ...hit, own: 1 }, fate),   // routed to its `to`, whoever hosts
      toWire: (feet) => [feet[0], feet[1] - state.compensation[1], feet[2]],
      toScene: (p) => [p[0], p[1] + state.compensation[1], p[2]],
    } : null),
    foesQuestShare: () => partyOnlyQuestShare(questShareSeam),   // QUEST-PARTY phase 3b: the party's law for the building's quest foes; QUEST-OWNER: its owner's party's alone, in a building and underground
    onFoeHit: (hit, fate) => hitSend(hit, fate),   // WORLD2: a blow on a puppet goes to the host; AUDIT FOES FOE2: through the pending set, so a refused blow heals; LOOT-DUP: with the frame's own fate
    // WORLD3: a door moved goes to the room (the session refuses it outside a world room); the peers in my room at
    // their scene feet, for the foes to see and a puppet's shaft to fly at; whose blow a puppet's is
    onActions: actSend,   // AUDIT WORLD3 A3: through the pending set, so a refused door heals
    // A container this client has just claimed is the room's now, so the room's memory must say so before the next
    // joiner reads a snapshot that predates the claim and un-empties the chest for everyone. The publish clock is
    // reset, not the publish forced: the frame's own worldPublish sends it this same frame.
    onLootClaimed: () => { cx._worldPublishedAt = -Infinity; },
    partyLevels: () => partyMateLevels(),   // PARTY-LOOT: my party's levels, for the level a room container's base is minted at
    roomHost: () => cx.online?.host ?? null,   // PARTY-LOOT: the relay's seat - whose word a room container's state is (the host grants the takes)
    peers: peersNear,
    postItem: (text) => postItemInChat(text), canPostItem: () => canPostItemInChat(),   // CHAT-POST: the building's and the dungeon's packs post too
    partyNear: () => partyOnMaps(), professionMarks: (feet) => professionMarks(feet),   // the party's bodies, for the dungeon's and the building's plans (pre-merge those drawn here); the dungeon's veins (and a body the knife may skin) on its compass, at its own feet
    allyMarks: (sp) => allyMarksNear(sp),   // onto the dungeon's own cast engine gives to the same mates - and strangers, by the spell
    companionBodies: () => [...crewAshore.bodies(), ...revenantAshore.bodies()],   // COMPANION-KIT: my companions underground, for the dungeon's own cast engine (REVENANT-COMPANION: the sworn too)
    openCompanionPack: (rec) => openCompanionPack(rec),   // COMPANION-KIT: a companion activated indoors or underground - his pack
    openRevenantFate: (rec) => openRevenantFate(rec),   // a beaten revenant indoors or underground - its choice
    shakeCamera: (k) => betterAmbience.weaponKick(k),   // an execution's blow, felt
    selfId: () => cx.online?.id ?? null,
    dungeonAuthority,   // WORLD2: a dungeon built while another hosts starts as puppets
    // The two spawned-dungeon clocks, from the mode machine's dungeon. `onDungeonSpawned` only fires for a
    // synthesized one, so the note is unconditional; `onDungeonCleared` fires for any dungeon, so _noteSpawnCleared
    // checks the pixel first.
    onDungeonSpawned: () => { const p = playerTravelPixel(); _spawnSeen(`${p.x},${p.y}`); },   // OW6L: the one first-entry door (the long clock starts here alone)
    onDungeonCleared: _noteSpawnCleared,
    spawnLedger: () => _spawnLedger,   // TTL1: so a save made INSIDE a dungeon carries the clocks too
    legacyWillRise: () => cx.legacyHost?.willRise() ?? false,   // AUDIT LEGACY B5: Project Legacy will raise this death - Privateer's Hold's start-marker arm takes it offline too
    legacyRiseLine: () => { const o = cx.legacyHost?.deathOutcome(); return o?.kind === 'rise' ? o.line : null; },   // ...and presents the outcome there: the toll's word
    dungeonOnline: () => onlineOn,   // AUDIT WORLD34 B2: online, the dungeon that gets built is the ROOM's - one layout (SD-ONLINE: the world's size for it)
    superRift: (s) => sdRiftOf(s),
    superRiftLook: (s) => sdRiftLookOf(s),   // AUDIT SD V (P1): its look alone, a frame's - nothing made   // a Super dungeon's Rift and Return - their word off the hub's record, the realm's door
    sdWayBack: () => sdWayBack(),   // SD5a: the Shattered Hour's way back, through its Rift into the Hollow
    sdWayHome: () => sdWayHome(),   // the way home, out of the Hour to the Hollow's door
    sdHomeAt: () => sdHomeAt(),   // where it stands - where the Remnant fell, its body sunk
    sdHomeAge: () => sdHomeAge(),   // AUDIT SD II (L6 F16): how long ago it began to rise
    sdTurn: (i, a) => !!cx.online?.sendSdTurn?.(i, a),   // SD6c: a turn of the Orrery's stones, down my socket in the realm
    sdSay: (t, rank) => sdSay(t, rank),   // AUDIT SD II: the Hour's voice, for the hall and the Rift
    sdHallWord: () => sdHallWord(),   // SD6c: the realm's latest word on the hall, for the hall's set
    sdCastBack: () => sdCastBack(),   // the Unmoored Steps' void - stood back on the checkpoint, what it costs
    sdFight: () => sdFightLink,   // the Last Moment's fight as the page holds it, for the arena's set
    sdFightIn: () => !!cx.online?.sendSdIn?.(playerEntity.level),   // my `in` - my level, my game's brain
    sdBlow: (k, f) => !!cx.online?.sendSdBlow?.(k, f),   // a blow of mine on the Remnant, an Echo or a Heart, out to the realm
    sdHollowDoors: (h) => sdHollowDoorsOf(h),   // SD5a: out of the Hour - its end, the way home - before the Hollow's door (AUDIT SD IV F4: a death wakes by the death's own door, SD2d); SD-SKY: in the scene's frame, as doorTargets hands every door (the list's own is its pixel's: the way out stood the player the streamer's vertical shift over the Hollow, in the sky)
    // the death screen's door for the deaths this host does
    // not present itself (a dungeon's, a building interior's -
    // worldModes.js). False (not handled) when this session is not
    // live online play, so the caller falls back to endRunToTitleMenu
    // exactly as it always did offline.
    duelHolds: () => duelEnemyNear(),   // DUEL1: a live duel holds its duellist - no door out of the ring
    onlineRespawn: () => { if (isIronman(playerEntity)) return false; if (legacyDeathReset()) return true; if (!(cx._deathWasOnline ?? _onlineWorldSession())) return false; respawnOnlinePlayer(); return true; },   // an IronMan never rises - the video and the title are its end, online too
    classicReset: () => { if (isIronman(playerEntity)) return false; classicDeathReset(); return true; },   // a classic death in a building or underground goes on from the last save, never to the title
    isIronman: () => isIronman(playerEntity),   // the dungeon's own respawn arm asks before it raises at the start marker   // Project Legacy asked first, in a building and underground too   // a reset that beats the frame's backstop (Enter on the first frame) has no snapshot yet - ask the live answer rather than read null as offline
    exteriorSubmerged: () => !!dwPlayer?.submerged,   // DW-D: the sea's forged isPlayerSubmerged, for the router's avoid-death consult
    activateDir: () => cx._tapDir,   // TI1: the tap's ray for the modal ladders (eyeDir)
    activateLockOnly: () => cx._tapLockOnly,   // TS1: the stick-half tap - the modal ladders stop after the lock pick
    // PROF2: THE DUNGEON VEINS - the gathering host told of the dungeon entered
    // (its identity, its walls, its own flats' doors), the press offered to a vein first, the Pick-Axe in the dungeon
    // rig's hand, and no swing while an act plays. A dungeon a client's hash made answers no identity and grows none -
    // AUDIT 32 H2: but the host is told of it, its bodies nodes (Hunting's: a body names no ground)
    profDungeonEntered: (ctx) => {
      if (!cx.gatherHost) return;
      const id = ctx?.profIdentity?.();
      cx.gatherHost.enterDungeon({
        id: id?.id ?? null, climate: id?.climate ?? null, region: id?.region ?? null, wall: (m, b) => ctx.veinWall(m, b),
        stand: (a, r, s, c, o) => ctx.standProfFlats(a, r, s, c, o), drop: (b) => ctx.dropProfFlats(b),   // `o` a chunks' dynamic batch
      });
    },
    profPress: () => cx.gatherHost?.press() ?? false,
    profClick: () => profClickPress(),   // the activation's click on a node's lit row (the dungeon's ladder)
    profHoverPick: (ray) => cx.gatherHost?.hoverHit?.(ray) ?? null,   // a dungeon vein or body as the plaque's pick
    profHoverName: (key) => cx.gatherHost?.hoverName?.(key) ?? null,   // ...and its list
    profNeed: () => cx.gatherHost?.sayNeed() ?? false,   // E opened nothing underground - the vein it passed on says what it needs
    profActTool: () => cx.gatherHost?.handTool() ?? null,
    profActing: () => cx.gatherHost?.acting() ?? false,
    profClickTaken: (down) => cx.gatherHost?.clickTaken(down) ?? false,   // the click an act took, to its release (the dungeon's ladder)
    currentRegionIndex: () => _questRegionIndex(),   // PlayerGPS.CurrentRegionIndex for the mode machine's mods
    climateIndex: () => maps.getClimateIndex(playerTravelPixel().x, playerTravelPixel().y),   // SURV5: PlayerGPS.CurrentClimateIndex, for the tavern's menu
    survivalEnv: () => survivalEnvNow(),   // the interior ticker's and the dungeon's env; each overrides the flags it owns
    fieldCook: () => fieldCookNow(),   // PROF9: a Field Cook's own Campfire keeps its fuel underground too
    currentLocation: () => _questLoc(),              // PlayerGPS.CurrentLocation
    // AUDIT 62 F8 (review): THE FINGER'S PRESS, published. worldModes
    // owns the interior and world-hosted-dungeon activate gate and has
    // no sight of `_tapArmed` - it is a host-local `let`. While the tap
    // spoke a literal 'Mouse0' the shared `keys` Set carried the press
    // in for free; F8 took the literal out (a rebind of
    // ActivateCenterObject must not kill the finger) and this is the
    // honest replacement, the same shape `activateDir` already had.
    activateDown: () => cx._tapArmed > 0,
    // AUDIT 62 F16/F28: the lock's two doors for the modal ladders.
    // The tap-to-lock arm existed only in this host's EXTERIOR
    // activation and in the standalone dungeon scene, so inside a
    // building or a world-hosted dungeon - which is where the classic
    // start and every shop live - a tap on a live foe fell through to
    // the door/loot ladder and nothing locked, while the standalone
    // host locked on the same surface. And nothing cleared the lock at
    // the door: `lockOn.tick` runs in every mode (correctly - an indoor
    // lock must steer too), so a foe locked in the street kept dragging
    // the camera toward its chest through the shop wall for the whole
    // visit, inside the 32 m break because the interior is parented at
    // the building's world matrix. `unlockOn` is called at every mode
    // transition and wherever the exterior pool is destroyed
    // (destroy() empties it WITHOUT flagging `dead`, so the death break
    // never fires on an orphan).
    lockToggle: (foe) => lockOn.toggle(foe),
    unlockOn: () => { lockOn.unlock(); touch?.setLockDot(null); },
    stickAxes: () => touch?.axes() ?? gamepad?.axes() ?? null,   // TI2: the modal frames' MoveAxes read the same stick; GP1: or the pad's
    // The modal frame's matrices, handed back. Both touch seams read `_lastProj`/`_lastView` (the finger's ray
    // unprojects through them at the top of the frame, and the lock dot projects through them) and only the exterior
    // render wrote them, below the modal early return. So indoors the tap was cast through the last street frame's
    // camera and the dot was never replaced, leaving the newly-armed modal lock aiming at nothing and the last
    // outdoor dot frozen on the glass. One report, both seams; the one-frame lag is the exterior path's own (it
    // writes them after the ray is built too).
    reportFrame: (proj, view) => {
      cx._lastProj = proj; cx._lastView = view;
      if (touch) {
        const _dp = cx._lockChest ? projectToScreen(cx._lockChest, canvas.clientWidth, canvas.clientHeight, proj, view, worldViewportRect(canvas.clientWidth, canvas.clientHeight)) : null;
        touch.setLockDot(_dp && _dp.front ? _dp.x : null, _dp?.y);
      }
    },
    // V2e: worldModes re-registers the infection host on entry, so the
    // cemetery arm rides the bag or it dies at that re-registration.
    transferToCemetery: transferToCemeteryArm,
    cancelRest: cancelRestArm,   // DISC10-D V8: and the rest window the street holds, for the same registration
    // The Recall prompt, handed down so the dungeon context this host mounts raises the same 4000 box
    // (Teleport.cs:81-98) rather than its standalone refusal. The cast engine in this host already routes to it;
    // dungeon mode runs the context's own.
    onTeleport: () => teleportPrompt(),
    standLooseFoe: (mobileType, opts) => _standLooseFoe(mobileType, opts),   // AUDIT 68 CreateFoeSpawner stands wherever the player is - the summoning punishments ride the enchantments' mode-routed stand
    canvas, renderer, player, cam, keys, latch, blocks,
    // V5: PlayerGPS, for CanRest. Only this host knows what kind of
    // place the player is standing in, and the rest law's first two
    // tests are both IsPlayerInTown reads.
    gps: { locationType: () => _musicLocationType(), inLocationRect: () => _musicInLocationRect() },
    // BuildingDirectory for the pixel the player is standing on. Only this host holds the location index, and the
    // houses-for-sale law needs the whole building list rather than the one door the player is looking at.
    buildingDirectory: () => {
      const loc = _questLoc();
      if (!loc) return null;
      // H2: the buildings must carry their KEYS. `loc.exterior.buildings`
      // is the raw BuildingData array and has none - H1 rolled its
      // houses-for-sale over it and handed out `buildingKey: undefined`,
      // so the house you were given was never yours.
      const px = built.get(`${playerTravelPixel().x},${playerTravelPixel().y}`);
      return {
        buildings: px?.locBlocks ? locationBuildings(loc.exterior?.buildings ?? [], px.locBlocks, { locationIndex: loc.locationIndex ?? 0 }) : [],
        mapId: loc.mapTableData?.mapId ?? 0,
        regionIndex: loc.regionIndex ?? 0, townBlocks: homeTownBlocks(loc),   // AUDIT HOME-PRICE C1: the town's size prices a deed the bank buys back online
        locationName: loc.name ?? '',
        regionName: maps.getRegionName(loc.regionIndex ?? 0) ?? '',
        // H3: DFLocation.Exterior.ExteriorData.PortTownAndUnknown
        // (DFLocation.cs:578), read in exactly one place in DFU -
        // DaggerfallBankingWindow.cs:460, which refuses to sell a ship
        // outside a port town. formats/mapsFile.js has parsed the byte
        // since the map reader landed; nothing had ever asked for it.
        portTownAndUnknown: loc.exterior?.exteriorData?.portTownAndUnknown ?? 0,
      };
    },
    // (#22): PlayerEntity.SpawnCityGuards(bool), for the mode
    // machine's private-property theft arm (DaggerfallInventoryWindow
    // .AttemptPrivatePropertyTheft :1848-1859 raises the crime and
    // calls it). worldModes has read this key since the theft landed
    // and NO host supplied it, so the optional call no-opped: the
    // player robbed every house in the Bay and no watch ever came.
    // The immediate/witness split is what the bool means.
    // ROAD-B CLOSED THE FLAG THAT STOOD HERE. It said the indoor arm
    // was unreachable because "this host's pool is the exterior
    // street, so the watch is waiting outside". The mode machine mints
    // its own watch pool with the interior now, and `_spawnGuards`
    // offers it the call first - so DFU's INDOOR arm, 2-5 guards at
    // the interior's lowest outer door (PlayerEntity.cs:628-641), is
    // what answers a theft in a shop, and the street arm is what
    // happens everywhere else, as C# has it.
    spawnCityGuards: (immediate) => _spawnGuards(!!immediate),
    // PlayerEntity.Update's catch-up loop, from the modal frame. The loop runs every Update whatever PlayerEnterExit
    // says (PlayerEntity.cs:479-522) and advances lastGameMinutes at :521, so an indoor minute is consumed as it
    // passes: IntermittentEnemySpawn reads IsPlayerInside (:564) and rolls nothing in a building or an un-rested
    // dungeon. The host's own call sits below its modal early return, so the interior ticker advanced the one world
    // clock while the anchor froze at the door, and an 8-hour tavern sleep was replayed at the door as 480 exterior
    // minutes of location-night/wilderness rolls plus a burst of passive-guard rolls. The mode machine calls this
    // once per modal frame (and from its interior rest), which is where those minutes actually pass.
    encounterTick: () => runEncounterTick(walkMode && cx.playerSpawned ? player.pos : cam.pos),
    cameraRecoilReset: () => cameraRecoiler.reset(),   // a world-hosted dungeon's own load resets the reel, as worldQuickLoad does (CameraRecoiler's OnStartLoad)
    // The arrest interception, for the mode machine's indoor watch. The court flow and the overlay it opens are this
    // host's, so the interior pool asks through here instead of building a second copy. Answers TRUE when the
    // surrender box took the blow.
    onGuardHit: (dmg, apply, hit) => arrestFlow.onGuardHit(dmg, apply, hit),   // the striker's level rides through
  };
}
