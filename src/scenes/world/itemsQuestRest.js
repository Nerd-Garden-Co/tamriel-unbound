// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the town watch, the rest key outdoors and its deps, the ground under the feet (the world.js split, WORLD-SPLIT section 3).
// makeItemsQuestRest(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { DecisionBoxWindow } from '../../ui/decisionBox.js';
import { restAilmentLines } from '../../systems/rest/restWarning.js';
import { TERRAIN_TILE_DIM } from '../../world/terrain/terrainSurface.js';
import { ownMinutes } from '../../systems/worldTick.js';
import { createRestWindow } from '../../ui/restDoor.js';
import { ActionTextBox } from '../../ui/actionText.js';
import { getPreventedRestMessage, restDecision } from '../../systems/rest/restSession.js';
import { isPlayerInTown } from '../../systems/nearbyObjects.js';
import { racialRestBlock } from '../../systems/vampirism.js';
import { giveOffer } from '../../ui/pendingOffer.js';
import { isTransformedLycanthrope } from '../../systems/lycanthropy.js';
import { areEnemiesNearby, setEnemyAlert } from '../../systems/encounters.js';
import { runTownWatchFrame } from '../../systems/town/townWatch.js';
import { announceLevelUp } from '../../ui/levelUp/levelNotice.js';
import { isInLocationRect, locationWorldRect, mapPixelToWorldCoords, worldCoordToMapPixel } from '../../world/streamingWorld.js';
import { raidDefendingHere } from '../../systems/raidingParties.js';
import { getPref } from '../../systems/uiPrefs.js';
import { isNight } from '../../world/worldClock.js';
import { createRestDeps, plainLines } from '../shared.js';
import { startRestGroundedCheck } from '../../player/motor.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { cancelRequestFor, memberPresent } from '../../systems/party/partyRestLaw.js';
import { YesNoBoxWindow } from '../../ui/yesNoBox.js';
import { setCrimeCommitted } from '../../systems/court.js';
import { minuteNow } from './time.js';

export function makeItemsQuestRest(cx) {
  const { _crimeResponse, _guardPool, _isPlayerInTownStrict, _musicLocationType, built, cam, camps, cityGuards, collider, duelEnemyNear, exteriorFoes, makeCharSheetWindow, navalHostileNear, player, playerTicker, playerTravelPixel, runEncounterTick, state, townTalk, walkMode } = cx;

  const _foeInTownRect = (f) => {
    if (!cx._musicLoc || !f?.ai?.feet) return false;
    const px = playerTravelPixel();
    const wc = state.worldCoords(f.ai.feet);
    return isInLocationRect(wc.x, wc.z, locationWorldRect(cx._musicLoc, px.x, px.y));
  };
  /**
   * One frame of the town watch, after the pools moved (the frame itself is townWatch.js's runTownWatchFrame; this
   * answers where the town is). A transformed lycanthrope is a monster to the town and gets no defenders (the switch
   * reads off, so any standing walk away). A raid on this town (systems/raidingParties.js) brings its defenders
   * whatever the watch's own switch says; the switch alone would send each one home on the frame it came.
   */
  function _townWatchFrame(dt) {
    const px = playerTravelPixel();
    const feet = walkMode && cx.playerSpawned ? player.pos : cam.pos;
    runTownWatchFrame(cx.townWatch, dt, {
      enabled: (getPref('townWatch') !== false || raidDefendingHere()) && !isTransformedLycanthrope(playerEntity),
      inTown: _isPlayerInTownStrict(), crime: !!playerEntity.crimeCommitted, locationKey: `${px.x},${px.y}`,
      foes: exteriorFoes.foes, inTownRect: _foeInTownRect, guards: cityGuards,
      playerFeet: [...feet], playerFwd: [Math.sin(cam.yaw), 0, Math.cos(cam.yaw)], pool: _guardPool,
    });
  }

  // (per-request: "An non initiator MUST cancel the rest for all if he cancels the
  // ongoing resting"): shared by all three hosts (this one directly, worldModes.js/dungeonContext.js via the
  // same host.X forwarding pattern already used for onEnemyBreak/partyRestGate) rather than each keeping its
  // own separate tracker - a player can only ever be resting in one of the three at a time, so "have I
  // already reacted to this restCancelAt" is naturally about ME, not about which host I happen to be in.
  // Checked by RestSession.tick() every frame, exactly like enemiesNearby: true the moment a near party
  // member's own broadcast `restCancelFor` names ME specifically, with a `restCancelAt` I have not already
  // reacted to (tracked here, not against a session-start baseline, so a stale request from a LONG-past
  // mirror can never re-fire, but a genuinely new one - even from the same follower mirroring me again later
  // - always can). Ends this real session the same way pressing Stop myself would.
  // AUDIT PARTY-REST : the marker is its SENDER'S OWN CLOCK (performance.now(), page-relative), so it
  // is compared with that sender's own earlier value alone - never against another follower's, never against
  // mine. The one high-water mark this used to keep across every sender ignored a Stop from a tab younger than
  // the last canceller's, and a reload of my own tab (the mark back at zero) let a follower's old request end
  // my next rest on its first tick. The baseline is the snapshot markPartyRestSpent takes as my rest begins.
  const checkCanceledByFollower = () => {
    const me = cx.social?.acct;   // FRIENDS-SYNC: the id the hub seats me by (a member's restCancelFor names it), not this profile's
    if (!me) return false;   // no picture yet: nobody can be asking ME (a null would match every pose's null restCancelFor)
    // the name test first - this runs every tick of a rest, and the nearness scan walks every peer in the room per member
    const asking = cx.social ? cx.social.others().filter((m) => m.p?.restCancelFor === me && memberPresent(m) && cx.nearAccount(m.acct, m.p)) : [];
    return !!cancelRequestFor(asking, me, cx._cancelSeen);
  };
  const buildOutdoorRestDeps = () => {
  const outdoorRestDeps = createRestDeps(playerEntity, {
    onClosedUnrested: () => cx.cancelPartyRestStart(),   // PARTY-REST29: the window closed with no rest chosen - the leader may vote again at once (restDoor.js)
    partyRest: () => cx.partyRestHere(),   // OVH4: a party's rest opens the party card on either skin (restDoor.js)
    // ROAD-B B5: `uiManager.TopWindow` for TickRest's two top-window
    // tests (:364, :399). B1 made this host's slot the MIRROR OF THE
    // TOP of its window stack, so the slot IS the answer - and the
    // reachable test is the second one, where a quest popup pushed by
    // the rest's own sub-tick suspends it mid-hour.
    topWindow: () => townTalk.overlay,
    // The MASTERY box (RaiseSkills :1390-1401): TEXT.RSC 4020 in a
    // click-anywhere box when a primary skill lands on 100. Same
    // overlay slot the rest window has just vacated.
    box: (rows) => townTalk.showOverlay(new ActionTextBox(rows)),
        ask: (rows, onYes, onNo, opts = {}) => townTalk.showOverlay(new YesNoBoxWindow({ rows, onYes, onNo, ...opts })),   // the Master Skills box - DFU's Yes/No or OK box (both skins)
    // The encounter catch-up rides inside the advance. This host is the only one with a mobile foe pool to spawn
    // into, and its frame body returns at the overlay gate, so left to the frame, a whole rested night's rolls fire
    // in one burst the moment the window closes, the same finding as the magic rounds, one system over.
    advanceMinutes: (n) => { playerTicker.advance(n); runEncounterTick(walkMode && cx.playerSpawned ? player.pos : cam.pos, true); },   // CAMP1-REST: every tick this drives IS a rest   // LIVED1: online the sub-tick's minutes are the character's own, so the roll and the rounds read a night that passed
    // TickRest :379: QuestMachine.Instance.Tick() rides the same sub-tick as the clock, unpaced (DFU calls the
    // machine directly, not through QuestMachine.Update's ticksPerSecond timer). This host's ordinary quest tick is
    // gated on "no overlay up", so without this a rested night ran none at all.
    tickQuests: () => cx.questBridge?.machine?.tick?.(),
    // AreEnemiesNearby's resting variant, over both exterior pools; the city watch counts, since guards on your trail
    // wake you. Asking `activeCount() > 0`, as this host's exhaustion arm does, is for rest a different rule rather
    // than a rough one: a guard spawned anywhere in town would block sleep forever, because guards persist until the
    // crime clears.
    enemiesNearby: () => duelEnemyNear() || areEnemiesNearby(   // DUEL1: nobody sleeps through a duel
      [...cityGuards.guards, ...exteriorFoes.foes], { resting: true }) || navalHostileNear(),   // NAV-H: nor under a hostile ship's guns
    // stamped only on a REAL enemy break (systems/rest/restSession.js's own two call sites) - never on an
    // ordinary wake/healed/loiter-done finish, and never for a follower's own mirror (whose deps never sets this
    // at all). `composePartyPose` broadcasts it as `restEnemyAt`, unconditionally, whether or not `rest` itself
    // is still non-null this frame - a real session moves to 'ended' the same tick the break is discovered, so a
    // follower's own edge-check (`partyRestFollowTick`) needs a value that outlives `rest` going back to null,
    // not a field nested inside it. `performance.now()` is enough here (unlike `voteAt`'s `social.now()`): a
    // follower only ever compares this AGAINST ITS OWN LAST-SEEN COPY of the SAME sender's value, never against
    // its own clock, so nothing has to agree across machines.
    onEnemyBreak: () => { playerEntity._restEnemyBreakAt = performance.now(); },
    // see checkCanceledByFollower's own doc comment above.
    canceledByFollower: () => checkCanceledByFollower(),
    // CAMP-ROLL: the camp's one roll (campRest, below - read at the call, after it stands)
    camp: { open: (night) => cx.campRest.open(night), verdict: () => cx.campRest.verdict(), settle: () => cx.campRest.settle(), close: () => cx.campRest.close() },
    place: () => ({
      inTownOutside: _isPlayerInTownStrict(),
      inTownLocation: isPlayerInTown(_musicLocationType()),
      insideBuilding: false,
    }),
    // PlayerEntity.CrimeCommitted = Vagrancy + SpawnCityGuards(true),
    // on BOTH the refused and the confirmed path (:558-561). The
    // range covers the two crime lines AND the `return alreadyWarned`
    // they sit unconditionally above, because that return is what
    // makes "both paths" true - restSession's twin cites the pair
    // alone (:558-559) since its header carries the claim. The crime
    // is a STRING key here, the shape arrestFlow already reads.
    commitCrime: (crime, spawnGuards) => {
      setCrimeCommitted(playerEntity, crime);   // V4: through the one setter (SuppressCrime)
      if (spawnGuards) _crimeResponse();
    },
    endLines: (id) => townTalk.lines(id),
    // PopToHUD (:730) runs BEFORE RaiseSkills (:731), and onLevelUp
    // below only mounts when the slot is free - so the window has to
    // vacate it first or a rest-end level-up is silently swallowed.
    onClose: () => { if (townTalk.overlay?.isRestWindow) townTalk.closeOverlay?.(); },
    say: (msg) => townTalk.say(msg),
    onLevelUp: () => {
      // THE RISING (Nerd-Garden-Co: "Notify, then you choose"). DFU posts
      // dfuiOpenCharacterSheetWindow here (RaiseSkills :1414) and the
      // CLASSIC skin still does exactly that - the seam takes this
      // host's own `open` thunk and calls it. The ENHANCED skin
      // announces instead and leaves `readyToLevelUp` set, so the
      // constellation window arrives when the player asks the sheet
      // for it rather than over whatever they were doing.
      announceLevelUp(playerEntity, {
        say: (m) => townTalk.say(m),
        open: () => townTalk.showOverlay(makeCharSheetWindow()),
      });
    },
    // CalculateHealthRecoveryRate's flags, live: outdoors, and day by
    // the clock - which is the ONE place RapidHealing InLight differs.
    day: () => !isNight(minuteNow()),
    // AUDIT PARTY-REST: where the sleeper stands, not where this bag was built - a follower's mirror inherits this
    // bag in a dungeon or a building too (partyRestMirrorDeps), and RapidHealing's InLight/InDarkness rate reads it.
    inside: () => (cx.modes?.mode ?? 'exterior') !== 'exterior',
    restKind: () => (cx._restFromBed ? 'bed' : camps.fireNear(walkMode && cx.playerSpawned ? player.pos : cam.pos) ? 'camp' : 'rough'),   // AUDIT REST-PARTY A3: a bed pressed (a ship's) prices as the bed it is named - it slept rough in Hard: half the night, stiff, two ambush asks a minute   // SURV4: a lit fire near is the sleep; the window alone is rough (AUDIT SURV-TIERS: the world's fire, in every tier)
    // REST1: online the rest point - a bed pressed (a ship's, CSA-J's) or a lit fire in reach; the open road alone is none
    restPoint: () => (cx._restFromBed ? { kind: 'bed', where: null } : camps.restPointAt(walkMode && cx.playerSpawned ? player.pos : cam.pos)),   // a fire, or the Bedroll laid
    onNightSlept: () => camps.spendNightNear(walkMode && cx.playerSpawned ? player.pos : cam.pos),   // a night at your own camp spends a charge
  });
    return outdoorRestDeps;
  };

  const toggleRest = () => {
    if (townTalk.overlayActive) return;
    // THE OPEN GATE (DaggerfallUI.cs:651-687), which is scene-free -
    // this host had none of it, because rest was a dungeon feature.
    // Outdoors all three inputs are live: real foes, real water, and a
    // levitating or falling player who cannot lie down.
    // V2b: the vampire's own rest gate - CheckStartRest is LAST in
    // DFU's ladder and the override speaks for itself (TEXT.RSC 36)
    const rb = racialRestBlock(playerEntity, Math.floor(ownMinutes()));   // LIVED1: fed on the character's own clock   // XL-1: the refusal's swim term below is PlayerEnterExit.IsPlayerSwimming (DaggerfallUI.cs:661), not PlayerMotor.IsSwimming
    const d = restDecision({
      enemiesNearby: cx.outdoorRestDeps.enemiesNearby(),
      swimming: !!player.isPlayerSwimming,   // DaggerfallUI.cs:661
      // StartRestGroundedCheck, not the raw flag: a levitating player
      // an inch off the floor reads grounded === false and DFU lets
      // them sleep anyway (PlayerMotor.cs:190-193's own comment) - and
      // up here it is also what lets a page whose motor is never
      // stepped rest at all, since `grounded` sits at its initialiser.
      grounded: startRestGroundedCheck(!!player.grounded, player.pos, collider),
      // ROAD-B B5: the gate's third arm has a producer now. ROAD
      // review-p: the PRODUCER, not a poll - :667-669 fetches it
      // inside the third `else`, after the other two arms have
      // returned.
      preventedMessage: getPreventedRestMessage,
      // AUDIT 58: DaggerfallUI.cs:680's `else if (!GiveOffer())` -
      // a pending `give pc ... notify` offer takes this press and
      // the rest window stays shut (ui/pendingOffer.js).
      giveOffer,
      ...(cx._restFromBed ? { giveOffer: null } : null),
      racialOverrideBlocks: !!rb,
    });
    if (d.kind !== 'rest') {
      // DFU raises the enemy alert on the enemies arm
      // (DaggerfallUI.cs:655 - NOT the rest window's :655, which is
      // DoRestForAWhile; a bare citation here resolves to the wrong
      // file, since every other number in this block is the window's).
      if (d.kind === 'enemies') setEnemyAlert(playerEntity, true, Math.floor(ownMinutes()));   // LIVED1: the alert's decay is the character's
      // the offer took the press - the item was handed
      // over inside GiveOffer() and there is nothing to say.
      if (d.kind === 'offer') return;
      if (d.kind === 'blocked') {
        // V2b: the override's OWN refusal - the unfed vampire's box
        const lines = plainLines(townTalk.lines(rb.textId));
        if (lines) townTalk.showOverlay(new ActionTextBox(lines));
        return;
      }
      // plainLines: TEXT.RSC answers { text, center } ROWS and
      // ActionTextBox iterates STRINGS (V5b's finding).
      const lines = d.message ? [d.message] : plainLines(townTalk.lines(d.textId));
      if (lines) townTalk.showOverlay(new ActionTextBox(lines));
      return;
    }
    // Checked first: a stranger standing close by (players not in a party together cannot rest near each other in a
    // 100 m radius) blocks resting regardless of party status at all, even for a solo player with no party.
    const strangerRefusal = cx.modes ? cx.strangerRestGate() : null;   // AUDIT DROPS D5: same guard as the party gate below
    if (strangerRefusal) { townTalk.showOverlay(new ActionTextBox([strangerRefusal])); return; }
    // PARTY-REST2 (per-request: "we need a party member
    // confirmation like 4/5 party member agree to rest... if not all
    // party members are ready the leader can't rest"): shared with
    // worldModes.js's interior and dungeonContext.js's dungeon - see
    // partyRestGate's own doc comment.
    const partyRefusal = cx.modes ? cx.partyRestGate() : null;   // AUDIT DROPS D5: `modes` is a var assigned after this handler is live - before it, no party can exist (audit24 wave37's law)
    if (partyRefusal) { townTalk.showOverlay(new ActionTextBox([partyRefusal])); return; }
    // poisoned or diseased, the rest asks first (systems/rest/restWarning.js) - the window opens on its Yes, once
    // the box has left the slot
    const restNow = () => { if (cx.modes) cx.markPartyRestSpent(); townTalk.showOverlay(createRestWindow(cx.outdoorRestDeps)); };   // the shared reset every host runs on a granted rest
    const ail = restAilmentLines(playerEntity);
    if (ail) { let yes = false; townTalk.showOverlay(new DecisionBoxWindow({ rows: ail, onYes: () => { yes = true; } }), () => { if (yes) restNow(); }); return; }
    restNow();
  };

  /**
   * The tile under the player, which this host has wanted since the footsteps: the footstep block's own comment says
   * "the path/water tile arms ride the tile-under-player flag", and there was no flag to ride.
   * A terrain tile is 2 x WorldMapTileDim = 256 world units, the same step locationWorldRect walks when it shifts a
   * pixel corner by the location's tile origin (streamingWorld.js:"const minX = origin.x"). Tile rows rise with z,
   * which is why row 127 is north and row 0 south, derived from generateTileData.
   * Answers null off the built world: a pixel still streaming has no tilemap, and a caller must read that as "no
   * information" rather than as any particular tile.
   */
  const TERRAIN_TILE_WORLD = 2 * TERRAIN_TILE_DIM;
  const playerGroundSample = () => groundSampleAt(walkMode ? player.pos : cam.pos);
  /** FIELD BUGS playerGroundSample's own read at any scene point - the fishing cast's. */
  const groundSampleAt = (pos) => {
    const wc = state.worldCoords(pos);
    const p = worldCoordToMapPixel(wc.x, wc.z);
    const built_ = built.get(`${p.x},${p.y}`);
    if (!built_?.tilemap) return null;
    const origin = mapPixelToWorldCoords(p.x, p.y);
    const u = (wc.x - origin.x) / TERRAIN_TILE_WORLD, v = (wc.z - origin.z) / TERRAIN_TILE_WORLD;
    const tx = Math.floor(u);
    const ty = Math.floor(v);
    if (tx < 0 || ty < 0 || tx >= TERRAIN_TILE_DIM || ty >= TERRAIN_TILE_DIM) return null;
    // the feet's fraction inside the tile, the water pass's own frame (fract(vLocalXZ / tile))
    return { tile: built_.tilemap[tx + ty * TERRAIN_TILE_DIM], feet: [u - tx, v - ty] };
  };
  const playerGroundTile = () => playerGroundSample()?.tile ?? null;

  return { _foeInTownRect, _townWatchFrame, checkCanceledByFollower, toggleRest, playerGroundSample, groundSampleAt, playerGroundTile, buildOutdoorRestDeps };
}
