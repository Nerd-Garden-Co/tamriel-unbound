// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the Oblivion Gate's court and the Old Coil (held, behind their switches) - the gate's scan, the relay's clock and rolls, the spoils granted and recovered, the court's fog and floor, the omen's site, the serpent's frame, the scores, the veil and the ground (the world.js split, WORLD-SPLIT section 3).
// makeContestsGate(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { ARENA_SCORE_SILENCE, arenaScoreSongs } from '../../systems/arena/arenaScore.js';
import { bossStandIn } from '../../world/gate/gateBoss.js';
import { SAND_R } from '../../world/arena/arenaFloor.js';
import { findGateSite, gateScanner } from '../../systems/gate/gateSite.js';
import { sdPhase } from '../../net/superDungeon/sdLaw.js';
import { dungeonToRealm as sdDungeonToRealm } from '../../net/superDungeon/sdBrain.js';
import { drawGateBanner } from '../../ui/gate/gateBanner.js';
import { drawGateMarksCard } from '../../ui/gate/gateMarksView.js';
import { GATE_NO_TEXT } from '../../net/gate/gateLink.js';
import { readReceipt } from '../../net/gate/gateReceipt.js';
import { readRaidReceipt } from '../../net/raid/raidReceipt.js';
import { RAID_SPOILS_KEYS, RAID_SPOILS_TEXT, raidSpoilsDay, raidSpoilsList } from '../../systems/raidSpoils.js';
import { insideSerpentRing } from '../../systems/serpent/serpentOmen.js';
import { readSerpentReceipt } from '../../net/serpent/serpentReceipt.js';
import { SerpentRenderer } from '../../render/serpentRender.js';
import { serpentBarModel } from '../../ui/serpentBar.js';
import { drawGateBossBar } from '../../ui/gate/gateBossBar.js';
import { SERPENT_SPOILS_KEYS, SERPENT_SPOILS_TEXT, serpentSpoilsDay, serpentSpoilsList } from '../../systems/serpent/serpentSpoils.js';
import { readSdReceipt } from '../../net/superDungeon/sdReceipt.js';
import { SD_SPOILS_KEYS, SD_SPOILS_TEXT, sdSpoilsDay, sdSpoilsList } from '../../systems/superDungeon/sdSpoils.js';
import { serpentBossById } from '../../net/serpent/serpentLaw.js';
import { courtSaySeconds } from '../gate/gateCourt.js';
import { GATE_SONGS, gateScoreSongs, SCORE_SILENCE } from '../../systems/gate/gateScore.js';
import { SD_SCORE_SILENCE, sdScorePlace, sdScoreSongs } from '../../systems/superDungeon/sdScore.js';
import { recoverSpoils, SPOILS_SPENT_RESEND_MS, SPOILS_TEXT, spoilsLevel } from '../spoilsPool.js';
import { BREACH_BOOK_TEXT, breachBookFor } from '../../systems/breachBook.js';
import { GATE_COLLAPSE_MS, gateTimes } from '../../net/gate/gateLaw.js';
import { COURT_TEXT } from '../../world/gate/gateArena.js';
import { enumerateSaves } from '../../systems/save/saveSlots.js';
import { setMidScreenText } from '../../ui/midScreenText.js';
import { DeathScreen } from '../../ui/deathScreen.js';
import { companionsWithYou } from '../../systems/companionSlots.js';
import { HEIGHTMAP_DIMENSION, sampleKernel, TERRAIN_SIZE } from '../../world/terrain/terrainSampler.js';
import { music } from '../../systems/music.js';
import { CAPSULE_HEIGHT } from '../../player/motor.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { addItem } from '../../systems/inventory.js';
import { hallRememberLine } from '../../net/npcChapterLaw.js';
import { characterIdOf } from '../../systems/characterId.js';
import { spoilsLock, takeSpoil } from './heldItems.js';
import { isFeatureHeld } from '../../systems/heldFeatures.js';
import { GATE_HELD_ID } from '../../systems/gate/gateOmen.js';

export function makeContestsGate(cx) {
  const { _spawnSalt, arenaBouts, cam, ejectFromCourt, gambitClaims, gamePaused, heightCell, iliacClaims, landform, landformsHere, leaveBattle, maps, motherlodeBook, player, playerTravelPixel, profBook, renderer, rollTracker, seatBook, socialLink, state, terrainGen, townTalk, worldHeight } = cx;

  /** AUDIT WB C7: THE SITE'S SCAN (systems/gate/gateSite.js gateScanner) - begun in the browser's idle moments once the relay's
   *  clock is read, a few rows a slice, so no frame pays for the half-million pixels; a site asked before it is done
   *  finishes it there and then. A scan that throws is begun again from nothing, not resumed. */
  const gateScanOf = (more) => {
    if (cx._gateScan || !maps) return cx._gateScan;
    try {
      cx._gateScanner ??= gateScanner(maps, { spawnSalt: _spawnSalt, heightAt: (x, y) => cx.woods.getHeightMapValue(x, y) });   // AUDIT WB C1: the height bytes say where the sea is - the climate page has been spread into it
      return (cx._gateScan = cx._gateScanner.step(more));
    } catch (e) { cx._gateScanner = null; throw e; }
  };
  let _gateWarming = false;
  const warmGateScan = () => {
    if (cx._gateScan || _gateWarming || !maps || typeof globalThis.requestIdleCallback !== 'function') return;
    _gateWarming = true;
    globalThis.requestIdleCallback(function slice(deadline) {
      // a page that is never idle still gets there: a slice the timeout forced takes 4 ms of rows and asks again soon
      const until = performance.now() + (deadline.didTimeout ? 4 : 0);
      try { if (!gateScanOf(() => deadline.timeRemaining() > 2 || performance.now() < until)) { globalThis.requestIdleCallback(slice, { timeout: 250 }); return; } } catch (e) { console.warn('[gate] no site', e?.message ?? e); }
      _gateWarming = false;
    }, { timeout: 4000 });
  };

  /** AUDIT ONLINE2 F2: THE RELAY'S CLOCK, in seconds - null until a welcome has said it. A receipt's life is the relay's
   *  (it stamped it); a device a week ahead of it let every receipt go unasked, its Renown never counted. */
  const relayNowS = () => (cx._sharedClockHeard ? Math.floor((Date.now() + cx._sharedOffsetMs) / 1000) : null);
  /** (Seats-Arc 4.2): a kill's REGION, as this client's own scan of the map puts the day's gate - the service counts
   *  the kill's influence where three claims agree on it - and the character claiming (its guild's war); null before the
   *  scan has finished, and the kill is claimed as before. */
  const gateSeatWord = (r) => {
    const c = readReceipt(r);
    let site = null;
    try { site = c && cx._gateScan ? findGateSite(c.d, cx._gateScan) : null; } catch { site = null; }
    const character = characterIdOf(playerEntity);
    // SILVER-WAYS: the claiming character always - its guild's deed asks it, where the scan has not found the region
    return site ? { region: site.region, character } : character ? { character } : null;
  };
  /** (Chapters-Arc 3.3, 4): a receipt the service credited to the character's chapters moved its Roll on the
   *  service - the tab asks the Roll's word at once (npcRollTracker.js refresh) and the guilds' memory is said. */
  const rollHeard = (/** @type {any} */ a) => {
    const c = a?.ok ? a.data?.chapters : null;
    if (c?.counted) {
      rollTracker?.refresh();
      // AUDIT CHAP3 C8: and the Merit its chapters counted it, as a member's own writ's line says its own
      const merit = (c.merit ?? []).reduce((n, /** @type {any} */ x) => n + (Number(x?.amount) || 0), 0);
      const line = hallRememberLine((c.credited ?? []).map((x) => x.f), merit);
      if (line) cx.chatNotice(line);
    }
    return a;
  };
  /** AUDIT CHAP3 C3: a kept receipt's claim, offered as the page comes up, waits for the gate's scan - its region is the
   *  seats' and the chapters' word, and a claim without one counts for neither - GATE_SCAN_WAIT_MS at most; past it the
   *  claim goes as before, with no region. */
  const GATE_SCAN_WAIT_MS = 90_000;

  const gateClaimReady = () => {
    if (cx._gateScan || Date.now() - cx._gateClaimsFrom >= GATE_SCAN_WAIT_MS) return true;
    warmGateScan();
    return false;
  };

  /** AUDIT 625 P2: A BOUT BETWEEN PLAYERS IS A DUEL. While I fight in one on a relay's sand (its call to its end), the
   *  duel's word stands (duelFrame: systems/sigil/sigil.js setSigilDueling) and every power that sleeps in a duel sleeps - the
   *  sets, the loot's powers, the weapon's sigil. My opponent is a Daedra Lord's stand-in for the formulas (below), no
   *  player, so the gates that refuse a blow at a player never saw one: a set's Constrict, a sigil's per cent, a
   *  Legendary's thorns all bit in the ring, and the sets' shields stood. */
  const arenaPvpLive = () => { const b = cx.arenaOnline?.bout(), r = arenaBouts.relay(); return !!b && b.kind === 'pvp' && !!r?.me; };
  /** MY OPPONENT on a relay's sand, as a body my blows meet (scenes/dungeonContext.js arenaRivalBody): the one
   *  body the bout's room draws (the stands have none), its stand-in for the formulas - unarmoured, every blow's number
   *  the referee's to judge. Null outside a bout between players. */
  let _arenaRivalEntity = null;
  function arenaRivalBody() {
    const b = cx.arenaOnline?.bout(), r = arenaBouts.relay();
    if (!b || b.kind !== 'pvp' || !r || !r.me) return null;
    const sand = cx.modes?.arenaFloorStage?.()?.centre?.() ?? null, me = player.feetAt(), vsName = b.vs?.n ?? null, onSand = (cx.peersNear() ?? []).filter((p) => p?.feet && (!sand || (Math.hypot(p.feet[0] - sand[0], p.feet[2] - sand[2]) <= SAND_R && Math.abs(p.feet[1] - sand[1]) < 2))).sort((x, y) => Math.hypot(x.feet[0] - me[0], x.feet[2] - me[2]) - Math.hypot(y.feet[0] - me[0], y.feet[2] - me[2])); const peer = onSand.find((p) => vsName && cx.online?.peers?.get?.(p.id)?.name === vsName) ?? onSand[0];   // HOTFIX 1003j (live: "PVP isn't working. Players arent taking damage now"): world156 draws the stands, so the room's first peer was often a watcher - my blows met a body standing where a spectator stood; my opponent is the one on the sand (by name, else the nearest) - HOTFIX 1003k: the floor's sand, never the bout driver's ring (a ladder bout's alone: null in every bout between players, so the filter fell through to the nearest peer, a watcher's whenever one stood nearer)
    if (!peer?.feet) return null;
    if (!_arenaRivalEntity) { _arenaRivalEntity = bossStandIn({ mobile: 0 }, b.vs?.n ?? 'Your opponent'); _arenaRivalEntity.armor = 100; _arenaRivalEntity.armorValues = new Array(7).fill(100); _arenaRivalEntity.skills = 0; _arenaRivalEntity.spareGear = true; }
    _arenaRivalEntity.name = b.vs?.n ?? _arenaRivalEntity.name;
    return { i: r.me === 'p0' ? 'p1' : 'p0', entity: _arenaRivalEntity, feet: peer.feet, height: peer.height ?? CAPSULE_HEIGHT, radius: 0.4, yaw: 0 };
  }

  /** a breach's spoil into the pack - and the first ember brings On the Burning Doors (systems/breachBook.js).
   *  a serpent's hoard pays the gate's embers too, and takes its spoils by this door - a first ember won at
   *  sea brings the book as a breach's does. */
  const takeGateSpoil = (p) => {
    takeSpoil(p);
    const book = p.kind === 'item' ? breachBookFor(p.item) : null;
    if (book) { addItem(playerEntity.items, book); cx.chatNotice(BREACH_BOOK_TEXT); }
  };

  /**
   * The spoils with no floor: a receipt that comes while this player is not in its court (cast out before the kill,
   * gone, handed it by the hub's next hello) is its spoils straight into the pack; in its court the burst gives them.
   * Once a receipt either way: the pool keeps which are spent.
   */
  function grantSpoilsOutside(r) {
    const c = readReceipt(r);
    if (!c || !cx.spoilsPool || cx.modes?.gateArenaDay?.() === c.d) return;
    spoilsLock(() => cx.spoilsPool.grant({ day: c.d, seed: c.c, level: spoilsLevel(playerEntity.level ?? 1, c.l), acct: c.s, claims: c, text: c.x === 'rite' ? SPOILS_TEXT.rite : SPOILS_TEXT.granted }))   // AUDIT WBX S2: never past the level the fight admitted; the rite's ember
      .catch((e) => console.warn('[gate] spoils', e?.message ?? e));
  }
  /** A TOWN'S THANKS, off a receipt the relay signed at the cleanse - AUDIT RAID R4: given when the account
   *  service says this claim is the (raid, account)'s (net/raid/raidClaims.js onSpoils: a second browser, a phone or a hub's
   *  hello handing the receipt again is answered no), rolled at the level the character fought at, straight into the
   *  pack when that character stands here - else kept on the device for it, as a crash's record is - once a receipt and
   *  account, one tab at a time. */
  function grantRaidSpoils(entry) {
    const c = readRaidReceipt(entry?.r);
    if (!c) return;
    const level = Math.max(1, Math.floor(Number(entry.lv) || playerEntity.level || 1));
    spoilsLock(() => cx.raidSpoils.grant({ day: raidSpoilsDay(c.w), acct: c.s, roll: (d) => raidSpoilsList(c.c, level, c.y, d), text: RAID_SPOILS_TEXT.granted,   // `d` the service's draws the pool heard, null for the client's roll
      owner: entry.ch, kept: RAID_SPOILS_TEXT.kept(entry.nm) }))
      .catch((e) => console.warn('[raid] spoils', e?.message ?? e));
  }

  /** `asked` = the account service will answer this receipt (sdClaims.asks) - its spoils then wait for the answer
   *  (the carrier's onSpoils comes back here with `asked` false); a realm's own receipt waits for its burst either way. */
  function sdSpoilsReceipt(r, room, asked = false) {
    const c = readSdReceipt(r);
    if (!c) return;
    // AUDIT SD II (L1 F4, L5 C2): a receipt for the Hour I stand in waits for its throw WHICHEVER link handed it - the
    // hub's (my realm's socket blinking at the kill) went straight into the pack, and the floor then said "No spoils"
    if (cx.modes?.sdRealmSlot?.() === c.d) { cx._sdReceipts.set(c.d, r); return; }
    if (!asked) grantSdSpoils(c);
  }
  /** Its spoils straight into the pack - once a receipt and account (the pool refuses one already thrown or given). */
  function grantSdSpoils(c) {
    const level = spoilsLevel(playerEntity.level ?? 1, c.l);
    spoilsLock(() => cx.sdSpoilsPool.grant({ day: sdSpoilsDay(c.d), acct: c.s, roll: (d) => sdSpoilsList(c.c, level, d), text: SD_SPOILS_TEXT.granted }))   // `d` the service's draws the pool heard, null for the client's roll
      .catch((e) => console.warn('[sd] spoils', e?.message ?? e));
  }
  /** AUDIT SD: OUT OF THE REALM, a receipt kept for a burst that never came (left before it - the way back, a death, the
   *  Hour's end) is its spoils straight into the pack, not a week's wait for the hub's next hello. */
  function sdReceiptsLeft() {
    for (const r of cx._sdReceipts.values()) { const c = readSdReceipt(r); if (c) grantSdSpoils(c); }
    cx._sdReceipts.clear();
  }
  function grantSerpentSpoils(entry) {
    const c = readSerpentReceipt(entry?.r);
    if (!c) return undefined;
    // AUDIT SERPENT D2: never past the level the fight admitted (the receipt's), nor the standing character's own
    const level = spoilsLevel(entry.ch === characterIdOf(playerEntity) ? playerEntity.level ?? 1 : Number(entry.lv) || c.l || 1, c.l);
    // AUDIT SERPENT D6: its promise is the carrier's - a grant that fails leaves the receipt unsettled, asked again
    const boss = serpentBossById(c.b);
    return spoilsLock(() => cx.serpentSpoils.grant({ day: serpentSpoilsDay(c.d), acct: c.s, roll: (d) => serpentSpoilsList(c.c, level, c.x, d), text: SERPENT_SPOILS_TEXT.granted(boss),   // `d` the service's draws
      owner: entry.ch, kept: SERPENT_SPOILS_TEXT.kept(entry.nm, boss) }));
  }

  const _courtFog = { mode: 0, density: 0, range: null, color: null, camPos: null };
  const courtFogNow = () => { _courtFog.mode = renderer._fogMode; _courtFog.density = renderer._fogDensity; _courtFog.range = renderer._fogRange; _courtFog.color = renderer._fogColor; _courtFog.camPos = renderer._camPos; return _courtFog; };

  const spoilsRecoverFrame = () => {
    if (!cx.playerSpawned) return;
    const who = characterIdOf(playerEntity);
    if (who === cx._spoilsAskedFor) return;
    cx._spoilsAskedFor = who;
    try { if (recoverSpoils(cx._spoilsStore, takeGateSpoil, { who, saves: enumerateSaves().info.values(), onHanded: (rec) => cx.spoilsPool.adopt(rec), inSave: cx._spoilsInSave })) setMidScreenText(SPOILS_TEXT.gathered); } catch (e) { console.warn('[gate] spoils', e?.message ?? e); }   // AUDIT WBX S3: in the pack now - the next save clears it
    try { if (recoverSpoils(cx._spoilsStore, takeSpoil, { who, saves: enumerateSaves().info.values(), onHanded: (rec) => cx.raidSpoils.adopt(rec), key: RAID_SPOILS_KEYS.store, inSave: cx._spoilsInSave })) setMidScreenText(RAID_SPOILS_TEXT.recovered); } catch (e) { console.warn('[raid] spoils', e?.message ?? e); }   // a town's thanks, the same door
    try { if (recoverSpoils(cx._spoilsStore, takeGateSpoil, { who, saves: enumerateSaves().info.values(), onHanded: (rec) => cx.serpentSpoils.adopt(rec), key: SERPENT_SPOILS_KEYS.store, inSave: cx._spoilsInSave })) setMidScreenText(SERPENT_SPOILS_TEXT.recovered); } catch (e) { console.warn('[serpent] spoils', e?.message ?? e); }   // SERPENT1: the Old Coil's hoard, the same door; SERPENT-SET: its embers by the gate's
    try { if (recoverSpoils(cx._spoilsStore, takeSpoil, { who, saves: enumerateSaves().info.values(), onHanded: (rec) => cx.sdSpoilsPool.adopt(rec), key: SD_SPOILS_KEYS.store, inSave: cx._spoilsInSave })) setMidScreenText(SD_SPOILS_TEXT.recovered); } catch (e) { console.warn('[sd] spoils', e?.message ?? e); }   // SD9e: the Brass Remnant's spoils, the same door
    cx._spoilsInSave = null;   // AUDIT RESCUE-SAVE A1: the boot's load alone - a load in the session is its own pack
  };

  /**
   * This game's word of where the gate stands, to the hub (net/online.js sendGateSite, once a socket and day): the
   * clearing's own site, the gate the clock is about, from its scan's end on, about 85 real minutes before its omen.
   * The hub names the place in its Discord posts once two accounts agree (net/gate/gateHerald.js).
   */
  const reportGateSite = () => {
    const s = cx._gateClearNow() ? cx._gateClearOf.site : null;
    if (s) socialLink()?.sendGateSite?.(s.day, s.px, s.py, s.place);
  };
  /** AUDIT SD II (L5 F4): THE SPENT WORDS A POOL STILL OWES THE HUB (scenes/spoilsPool.js `resendSpent`) - said again
   *  every few seconds while the hub's link stands: a word that could not go (the link between sockets, its bucket spent)
   *  was never said again, and past the hold another device of the account was handed the receipt and granted the same
   *  spoils. */
  let _spentResendAt = -Infinity;
  const resendSpentWords = () => {
    const t = performance.now();
    if (t - _spentResendAt < SPOILS_SPENT_RESEND_MS) return;
    _spentResendAt = t;
    if (socialLink()?.status !== 'open') return;
    try { cx.spoilsPool.resendSpent(); cx.sdSpoilsPool.resendSpent(); } catch (e) { console.warn('[spoils] owed words', e?.message ?? e); }
  };
  /** GATE-ALONE (Nerd-Garden-Co: "We need to not allow followers inside the oblivion gates"): no companion stands in a
   *  gate's court (companionPlace answers none there), and a fighter who steps in with any at their side is told so -
   *  once each time they step in, when the step's fire has opened over the court (the veil covers the HUD); owed again
   *  once they are out. */
  let _courtAloneSaid = false;
  const courtAloneFrame = () => {
    if (cx.modes?.gateArenaDay?.() == null) { _courtAloneSaid = false; return; }
    if (_courtAloneSaid || cx.modes?.transitioning || cx.gateVeil?.busy || gamePaused()) return;
    _courtAloneSaid = true;
    if (companionsWithYou() > 0) setMidScreenText(COURT_TEXT.noCompanions, courtSaySeconds(COURT_TEXT.noCompanions));
  };
  /** the gate's frame - its line when a new moment comes. Runs before the death return, as the chat's does. */
  const gateFrame = () => {
    try { cx.gateOmen?.frame(); } catch (e) { console.warn('[gate] frame', e?.message ?? e); }
    cx.gateClaims?.tick();   // WB5b: what the account service has not counted yet, offered again on its own clock
    if (cx.gateOmen && !isFeatureHeld(GATE_HELD_ID)) reportGateSite();   // DISCORD-GATES: where the gate stands, to the hub
    resendSpentWords();   // AUDIT SD II (L5 F4): the spent words a pool still owes the hub
    cx.raidClaims?.tick();   // and the raids' receipts, on theirs
    if (profBook?.state.open === true) { try { motherlodeBook?.tick({ sense: profBook.track('mining').specs?.[100] === 'motherlode-sense' }); } catch (e) { console.warn('[motherlode] frame', e?.message ?? e); } }   // the day's Motherlodes read, warned of and stood
    if (seatBook?.claimWatchDue()) seatBook.claimWatch();   // SEAT1b: the Watch's kept ticks, claimed a claim's worth or ten minutes at a time   // AUDIT-SEATS C12: asked in sync first - no Promise a frame
    { const g = cx.guildBook?.guild?.id ?? null; if (g && seatBook?.towersDue(g)) seatBook.towers(g, (t) => townTalk.say(t, 6)).catch(() => {}); }   // SEAT2b part two (7.5): the Watchtowers' word to a holder's member, ten minutes apart
    seatBook?.redTick();   // CROWN2: the seats' list read again for the server's red lines
    if (cx.siegeClaims?.due()) cx.siegeClaims.offer();   // AUDIT-SEATS C5: a battle's receipt the service has not settled, offered again on its own clock (SIEGE_CLAIM_RETRY_MS)
    if (cx.royalClaims?.due()) cx.royalClaims.offer();   // AUDIT-SEATS C5: and a bout's - before its week is over and the service answers `royal-over`
    cx.siegeHerald?.tick();   // AUDIT-SEATS G1: the battles announced in red, at their marks
    if (townTalk.overlay instanceof DeathScreen || cx.modes?.deathUp?.()) { leaveBattle(); cx._watchedFrom = null; }   // AUDIT-SEATS C1: the dead fight in no battle - its HUD stood frozen over the death screen (the battle's tick is the living online frame's); G4: and a spectator's spot is the respawn's to replace
    if ((cx.gatePool || cx.sdHost) && (cx.modes?.mode ?? 'exterior') !== 'exterior') drawGateBanner(null);   // WB2: the countdown is the street's; the pool's own frame runs there alone (SD19: and a Hollow's door's)
    if ((cx.gatePool || cx.sdHost) && (cx.modes?.mode ?? 'exterior') !== 'exterior' && cx.modes?.gateArenaDay?.() == null && cx.modes?.sdRealmSlot?.() == null) drawGateMarksCard(null);   // WB9a: the gate's card is the street's, the court draws its own - anywhere else, none (SD18b: the Hour draws its own marks on it)
    // WB3b: the court stands until its gate's day is over - then it comes apart around whoever is in it, who land
    // before the gate; out of it, its state is forgotten (its falls and receipts are kept)
    const courtDay = cx.modes?.gateArenaDay?.() ?? null;
    if (courtDay != null && Date.now() + cx._sharedOffsetMs >= gateTimes(courtDay).wrathAt + GATE_COLLAPSE_MS) {
      // AUDIT WBX F10: a screen asleep through midnight and the collapse lands the Wrath first (the court's own frame,
      // once) - the collapse carried it out of the court alive; now it goes by the death's own door (ejectFromCourt)
      try { cx.gateCourt?.frame(); } catch (e) { console.warn('[gate] court', e?.message ?? e); }
      ejectFromCourt(COURT_TEXT.collapse);
    }
    else if (courtDay != null && cx.online?.terminal) ejectFromCourt(GATE_NO_TEXT[cx.online.error] ?? COURT_TEXT.lost);   // AUDIT WB B5: a socket closed for good (a hello refused - its own words - or replaced) holds no fight: its boss would stand frozen
    else if (courtDay != null && cx.gateCourt?.silent()) ejectFromCourt(COURT_TEXT.lost);   // AUDIT GATE-FBX C1: a court gone silent (a stalled relay, a room that never answered, a socket still retrying) - no door stands in it until he falls
    else if (courtDay == null && cx.gateLink && cx.gateLink.state().day != null) cx.gateLink.leave();
    try { cx.gateCourt?.frame(); } catch (e) { console.warn('[gate] court', e?.message ?? e); }   // WB4: the fight on this screen (out of the court it puts itself away)
    courtAloneFrame();   // GATE-ALONE: my companions wait outside - said as I step in
  };

  /** Its renderer, made the first time a fight is drawn - a pass that will not build costs the serpent its body, never
   *  the game. */
  let _serpentRender;
  const serpentRenderer = () => {
    if (_serpentRender !== undefined) return _serpentRender;
    try { _serpentRender = new SerpentRenderer(renderer); } catch (e) { console.warn('[serpent] the renderer would not build', e?.message ?? e); _serpentRender = null; }
    return _serpentRender;
  };

  let _serpentBarUp = false;

  /** The serpent's frame (the online frame's, after the gate's): its omen's line, its receipts offered, and - on the
   *  street, alive - the fight on this screen and its bar. */
  const serpentFrame = () => {
    try { cx.serpentOmen?.frame(); } catch (e) { console.warn('[serpent] omen', e?.message ?? e); }
    // Where the serpent lies, to the hub (once a socket and day: net/online.js sendSerpentSite): its Discord herald
    // names the place from the bells on, and posts the kill at the site the most accounts agree on.
    try { const a = cx.serpentOmen?.ahead?.(); if (a) socialLink()?.sendSerpentSite?.(a.day, a.site.sx, a.site.sz, a.site.near); } catch (e) { console.warn('[serpent] site word', e?.message ?? e); }
    cx.serpentClaims?.tick();
    cx.sdClaims?.tick();   // SD9b: what the account service has not counted yet, offered again on its own clock
    iliacClaims?.tick();   // CARDS10: and the ranked Iliac games', on theirs
    gambitClaims?.tick();   // and The King's Gambit's rated games', on theirs
    cx._serpentFight = false;
    if (!cx.serpentHost) return;
    const street = (cx.modes?.mode ?? 'exterior') === 'exterior' && cx.playerSpawned && playerEntity.health > 0 && !cx.modes?.deathUp?.();
    let fight = false;
    try { fight = street && cx.serpentHost.frame(); } catch (e) { console.warn('[serpent] frame', e?.message ?? e); }
    cx._serpentFight = !!fight;
    const bar = fight ? cx.serpentHost.bar() : null;
    if (bar || _serpentBarUp) {
      drawGateBossBar(bar ? serpentBarModel(bar) : null, { hidden: gamePaused() || !!townTalk.hudHidden });
      _serpentBarUp = !!bar;
    }
  };
  /** No online frame (offline, a load): the bar put away; offline, the fight forgotten - my ship let go of its coil. */
  const serpentAway = (offline) => {
    if (_serpentBarUp) { drawGateBossBar(null); _serpentBarUp = false; }
    if (offline) { cx.serpentHost?.leave(); cx.serpentOmen?.reset(); }   // AUDIT SERPENT L4: offline, no ring and no compass mark stand
  };
  /** SERPENT1: the compass's mark - where it hunts, in THIS scene, while it swims and the player stands in its ring. */
  const serpentCompassMark = () => {
    const sw = cx.serpentOmen?.swimming?.();
    const mark = sw ? cx.serpentOmen.mapMark() : null;
    if (!sw || !mark || (cx.modes?.mode ?? 'exterior') !== 'exterior') return null;
    const p = playerTravelPixel();
    return insideSerpentRing(mark, p.x, p.y) ? state.localFromWorld(sw.site.sx, sw.site.sz) : null;
  };
  /** the Deadlands' air while the court stands under me - silent, and nothing left looping, the frame it does
   *  not. Ticked on the main frame, online or not: the court's ways out include going offline, and the online frame
   *  does not run then. */
  /**
   * The warden's score (systems/gate/gateScore.js): while the court stands under me its music is the fight's, not the
   * director's: the war song of his phase, his fall's fanfare, then quiet. The songs are made the first time a court
   * is stood in; the music is let go the frame the court is gone (the song faded, never cut) and the director's next
   * frame plays its own as the fade ends. Answers whether the court holds the music this frame.
   */
  let _scoreHeld = false, _scoreMade = false;

  const gateScoreFrame = () => {
    if (cx.modes?.gateArenaDay?.() == null) {
      if (_scoreHeld) { _scoreHeld = false; music.fadeOut(); }
      return false;
    }
    if (!_scoreMade) { _scoreMade = true; for (const song of Object.values(gateScoreSongs())) music.registerSong(song.name, song); }
    _scoreHeld = true;
    const want = cx._courtScore.want(cx.gateLink?.state?.() ?? null, Date.now() + cx._sharedOffsetMs) ?? GATE_SONGS.war1;   // the court before its fight's first word: the fight is there all the same
    if (want === SCORE_SILENCE) { if (music.current !== null) music.fadeOut(); } else music.playSong(want);   // AUDIT WB D2: the quiet after the fanfare is its ending, faded - not a cut
    return true;
  };
  /**
   * The score of the Hour (systems/superDungeon/sdScore.js): while I stand in a Hollow or its Hour the music is
   * theirs, not the director's: the Hollow's walk; in the Hour the hall's, the Steps', the arena's war by its phase
   * and its last minute, the fall's song, then the collapse's (which the Hollow plays too while it collapses). The
   * songs are made the first time either is stood in; let go (the song faded, the director's next frame plays its
   * own) the frame I stand in neither. Answers whether the Hour holds the music this frame. Held through the veil
   * while the world moves under it (a Rift's step played the street's song between the Hollow's and the hall's, cut
   * both ways); let go by a fade, never a cut; silent while I lie dead in it (the war played on over the death);
   * where I stand held a few metres past each change (sdScorePlace's `was`).
   */
  let _hourScoreHeld = false, _hourScoreMade = false, _hourPlace = null;

  const sdScoreWhere = () => {
    if ((cx.modes?.mode ?? 'exterior') !== 'dungeon') return (_hourPlace = null);
    if (cx.modes?.sdRealmSlot?.() != null) { const [x, , z] = sdDungeonToRealm(player.pos[0], player.pos[1], player.pos[2]); return (_hourPlace = sdScorePlace(x, z, _hourPlace)); }
    return (_hourPlace = cx.modes?.dungeonLocation?.superTier ? 'hollow' : null);
  };
  const hourScoreFrame = () => {
    const place = sdScoreWhere();
    if (place == null) {
      if (_hourScoreHeld && (cx.modes?.stepping || cx.modes?.transitioning)) return true;   // A1: the world moving under the veil
      if (_hourScoreHeld) { _hourScoreHeld = false; music.fadeOut(); }   // A4: an ending, not a cut
      return false;
    }
    if (!_hourScoreMade) { _hourScoreMade = true; for (const song of Object.values(sdScoreSongs())) music.registerSong(song.name, song); }
    _hourScoreHeld = true;
    const slot = cx.modes?.dungeonLocation?.sdSlot ?? cx.modes?.sdRealmSlot?.() ?? null;
    const now = cx.sdFightLink?.now?.() ?? Date.now() + cx._sharedOffsetMs, rec = cx.sdHost?.record?.() ?? null;
    const collapsing = rec != null && rec.s === slot && sdPhase(rec, now) === 'fell';
    const want = !(playerEntity.health > 0) ? SD_SCORE_SILENCE : cx._hourScore.want(place, place === 'hollow' ? null : cx.sdFightLink?.state?.() ?? null, now, collapsing);   // A5: no war over the dead
    if (want === SD_SCORE_SILENCE) { if (music.current !== null) music.fadeOut(); } else music.playSong(want);
    return true;
  };
  /** ARENA2: THE ARENA'S MUSIC (systems/arena/arenaScore.js) - while a bout is heard here, the march, then the fanfare, then
   *  quiet through the healers; let go (the song faded - AUDIT SD III, A4: it was cut - the director's next frame plays
   *  its own) the frame there is none. The songs are made the first time a bout is heard. Answers whether the arena
   *  holds the music this frame. */
  let _arenaScoreHeld = false, _arenaScoreMade = false;
  const arenaScoreFrame = () => {
    const want = arenaBouts.scoreWant();
    if (want == null) {
      if (_arenaScoreHeld) { _arenaScoreHeld = false; music.fadeOut(); }
      return false;
    }
    if (!_arenaScoreMade) { _arenaScoreMade = true; for (const song of Object.values(arenaScoreSongs())) music.registerSong(song.name, song); }
    _arenaScoreHeld = true;
    if (want === ARENA_SCORE_SILENCE) { if (music.current !== null) music.fadeOut(); } else music.playSong(want);
    return true;
  };
  const deadlandsAirFrame = () => { if (cx.modes?.gateArenaDay?.() != null) cx.deadlandsAir.frame(cx.deadlandsSeconds(), cam.pos, cx.courtFireBeds); else cx.deadlandsAir.stop(); };
  /** THE HOUR'S AIR (scenes/superDungeon/sdAir.js) - its beds and its far events while I stand in the Shattered Hour, on the sky's
   *  clock; silent, nothing left looping, the frame I do not. */
  const sdAirFrame = () => { if (cx.modes?.sdRealmSlot?.() != null) cx.sdAir.frame(cx.deadlandsSeconds(), cam.pos); else cx.sdAir.stop(); };

  /** AUDIT WB D5: the veil built ahead - in the browser's idle time the first frame a gate stands - so the first step
   *  through it does not pay for its program as the fire begins to close. */
  let _veilWarmed = false;
  const warmGateVeil = () => {
    if (_veilWarmed || !cx.gateVeil) return;
    _veilWarmed = true;
    const idle = globalThis.requestIdleCallback ? (f) => globalThis.requestIdleCallback(f, { timeout: 4000 }) : (f) => setTimeout(f, 1500);
    idle(() => { try { cx.gateVeil.warm(); } catch { /* the step builds it then */ } });
  };
  /**
   * The ground under a spot on a pixel not built yet: the terrain sampler's own kernel over WOODS.WLD, the samples
   * the pixel will be built from (a gate stands where no location is within a pixel, so no blending moves them). One
   * kernel for the gate's pixel, kept while it stays the same.
   */
  let _gateKernel = null, _gateKernelAt = '';
  const gateGroundAt = (px, py, x, z) => {
    if (!cx.woods) return -Infinity;
    const key = `${px},${py},${landform && terrainGen.roads() ? 1 : 0}`;   // LANDFORM1-3: and kept again once the network lands - the pixel is cut along it
    if (key !== _gateKernelAt) { _gateKernelAt = key; _gateKernel = sampleKernel(cx.woods, px, py, HEIGHTMAP_DIMENSION, true, landformsHere()); }
    const t = state.pixelTranslation(px, py);
    const lx = x - t[0], lz = z - t[2];
    if (!(lx >= 0 && lz >= 0 && lx <= TERRAIN_SIZE && lz <= TERRAIN_SIZE)) return -Infinity;
    return _gateKernel(lx / heightCell, lz / heightCell) * worldHeight + t[1];
  };

  return { gateScanOf, warmGateScan, relayNowS, gateSeatWord, rollHeard, gateClaimReady, arenaPvpLive, arenaRivalBody, takeGateSpoil, grantSpoilsOutside, grantRaidSpoils, sdSpoilsReceipt, sdReceiptsLeft, grantSerpentSpoils, courtFogNow, spoilsRecoverFrame, gateFrame, serpentRenderer, serpentFrame, serpentAway, serpentCompassMark, gateScoreFrame, hourScoreFrame, arenaScoreFrame, deadlandsAirFrame, sdAirFrame, warmGateVeil, gateGroundAt };
}
