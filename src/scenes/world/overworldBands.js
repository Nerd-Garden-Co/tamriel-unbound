// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the roaming bands and the wild gate - their make, place, chase, stand and word, the camps standing about, the ground's generation (the world.js split, WORLD-SPLIT section 3).
// makeOverworldBands(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { isLocalPlayerTarget } from '../../characters/enemy/enemyTargets.js';
import { skyMinutes } from '../../systems/worldTick.js';
import { timeScale as worldTimeScale } from '../../systems/timeScale.js';
import { WILD_PACK_MULT } from '../exteriorFoes.js';
import { foeAlerted, foeHostile } from '../../systems/encounters.js';
import { onBayOrEther } from '../../world/ethericSea.js';
import { etherPlaceIsle } from '../../world/etherPlaces.js';
import { RITE_TEXT } from '../riteHost.js';
import { SIGHT_RADIUS } from '../../characters/enemy/enemyMotor.js';
import { createBandSprites } from '../../world/bandSprites.js';
import { markShown } from '../../systems/travel/travelViewFilters.js';
import { NATIVE_PER_M } from '../../systems/travel/travelDungeons.js';
import { BAND_CONTACT_M, BAND_LIFE_MS, BAND_STAND_M, BAND_STAND_MIN_M, BAND_STAND_RETRY_MS, BAND_STAND_TRIES, bandChaseStep, bandLevelOf, bandMakeSeed, bandSight, bandSizeOf, bandsNear, wanderAt, BAND_WORD_MS, bandLifeOf, bandNearMe, bandPixelOf, BANDS_WIRE_MAX, bandWordOf, chaseYields, validBandWord } from '../../systems/travel/travelBands.js';
import { PACK_ALERT_RADIUS, PACK_SPACING, rollGroupComposition } from '../../systems/campEncounters.js';
import { seededRng } from '../../systems/wind/wind.js';
import { enemyDisplayName } from '../../characters/enemy/enemyBasics.js';
import { groupCamps } from '../../world/campShared.js';
import { concealmentFlags } from '../../systems/effects.js';
import { getPref } from '../../systems/uiPrefs.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { skyClassicMinutes } from '../../net/skyLaw.js';
import { wildInside, wildMaskOf } from '../../systems/wild/wildZone.js';
import { wildStealth } from './hero.js';

export function makeOverworldBands(cx) {
  const { _bandChase, _bandMake, _bandPeer, _bandPlacePixels, _bandPos, _bandSpent, _bandSpentAt, _inAnyLocationRect, _standCampEncounter, built, campMembers, exteriorFoes, gamePaused, getTexture, journeyMet, maps, owSaySpent, player, playerAfloat, playerTravelPixel, renderer, riteHost, state, travelControlUI, tvSceneOf, tvSeaY, tvWater, uploadRecordFrame, walkMode, wildBands, worldMoveBusy } = cx;

  // The roaming bands (systems/travel/travelBands.js). Born of the land and the shared clock (the same for every
  // player about), wandering a seeded walk off the water and out of the towns, made of Daggerfall's own themed
  // groups; under the Overworld one that sees me chases, and one that reaches me (or comes within the stand-off with
  // the view down) stands as exactly those foes. The enhanced interface, outdoors.
  const bandNowMs = () => Date.now() + (cx.online ? cx._sharedOffsetMs : 0);

  const wildTravelling = () => (!!travelControlUI?.isShowing && !!cx.travelOptions?.state?.autopilot) || cx.tvWalking > 0;
  // The motor's journey is out of doors (CLIMB-TRAVEL's `travelling`), as the wild gate's is: the keys' travel is the
  // exterior frame's (its governor alone writes tvWalking, and no indoor frame runs it), so a load or a door taken
  // with the keys held left it standing, and no wall indoors could be climbed until the player walked out again.
  const travellingOutdoors = () => wildTravelling() && (cx.modes?.mode ?? 'exterior') === 'exterior';
  /** A foe the gate holds off me: mine (a puppet is its owner's), out in the wilderness (a town's foes keep the town's
   *  law), and not yet alerted to the fast traveller. */
  const wildGated = (f) => cx._wildGate && !f.puppet && !cx.wildFoes.alerted(f) && !!f.ai?.feet && !_inAnyLocationRect(f.ai.feet);
  /** The foes a fast traveller's stops and the view's danger count: none the gate holds. */
  const wildSeen = (foes) => (cx._wildGate ? foes.filter((f) => !wildGated(f)) : foes);
  /** The gate's frame, before the pools move: each of my hostile wilderness foes in reach checked (systems/wild/wildAlert.js
   *  step - its sight its reach, my Stealth, the frame on the traveller's clock); one already on me is alerted. */
  function wildFoesFrame(dt) {
    cx._wildGate = wildTravelling() && (cx.modes?.mode ?? 'exterior') === 'exterior' && walkMode && cx.playerSpawned;
    if (!cx._wildGate) return;
    // the checks are a classic minute of the game's clock apart - a window that holds the game holds them (the
    // journey kept its scale under a pause, and a camp beside the road rolled twelve times a second while the calendar stood)
    const fx = player.feetAt(), stealth = wildStealth(), hid = concealmentFlags(playerEntity), sdt = gamePaused() ? 0 : dt * worldTimeScale(), now = performance.now() / 1000;   // INVIS-SWING: my concealment, the check's
    for (const f of exteriorFoes.foes) {
      if (f.dead || f.puppet || !f.ai?.feet || !foeHostile(f)) continue;
      if (isLocalPlayerTarget(f.ai.target)) { cx.wildFoes.alert(f, now); continue; }
      if (_inAnyLocationRect(f.ai.feet)) continue;
      const s = cx.wildFoes.step(f, { distM: Math.hypot(f.ai.feet[0] - fx[0], f.ai.feet[2] - fx[2]), reachM: f.ai.sightRadius ?? SIGHT_RADIUS, stealth, scaledDt: sdt, now, seesThrough: !!f.ai.seesThroughInvisibility, concealment: hid });
      if (s.noticed) exteriorFoes.noticedPlayer?.(f, fx);   // noticed, it comes - on me now: the "!", the clock held, the meeting
    }
  }
  const bandNight = (ms) => { const m = ((cx.online ? skyClassicMinutes(ms) : skyMinutes()) % 1440 + 1440) % 1440; return m < 360 || m > 1080; };   // TIME1: the sky's night at the instant given (the life's middle) - a pure function of the relay's ms, the same for every player
  /** The land a band may stand on: a map pixel with no water and no place in it (native units). ETHER-OW (the
   *  owner: "Enemies should show on the world map just like in the bay"): the Bay's map or the Eltheric Ocean's box
   *  (ethericSea.js onBayOrEther, the nodes' own ground) - an isle's land, never its town's or its ruin's pixel. */
  const bandOk = (x, z) => {
    const px = Math.floor(x / 32768), py = 499 - Math.floor(z / 32768);
    return onBayOrEther(px, py) && !tvWater(px, py) && !_bandPlacePixels.has(`${px},${py}`) && !etherPlaceIsle(px, py);   // AUDIT OW4 B2
  };
  function travelViewBands() {
    const at = bandPixelOf(playerTravelPixel()), ms = bandNowMs(), life = Math.floor(ms / BAND_LIFE_MS);   // AUDIT OW4 B1: the bands' own rows
    if (!(cx.tvBandSeen.at && cx.tvBandSeen.at.x === at.x && cx.tvBandSeen.at.y === at.y && cx.tvBandSeen.life === life)) {
      if (cx.tvBandSeen.life !== life) bandPrune(life);
      // AUDIT OW3 T7-8: the life's night read ONCE - offline the clock is the game's, and a dusk crossed mid-life turned
      // the bands about me over at the next pixel
      const night = cx.tvBandSeen.life === life ? cx.tvBandSeen.night : bandNight(life * BAND_LIFE_MS + BAND_LIFE_MS / 2);   // AUDIT TIME: at the life's MIDDLE - a twelve-minute life against the sky's fifteen-minute nights, the night most of the life sees (it was the start's: two in five of a life out of step)
      cx.tvBandSeen = { at, life, night, list: bandsNear({ at, ms, night, ok: bandOk }) };
    }
    return cx.tvBandSeen.list;
  }
  /** AUDIT OW3 T7-9: a life turned over - what is kept of the bands two lives gone goes (a chase's own band stays). */
  function bandPrune(life) {
    for (const m of [_bandMake, _bandPos, _bandPeer]) for (const id of m.keys()) if (bandLifeOf(id) < life - 1 && !_bandChase.has(id)) m.delete(id);
    wildBands.prune((id) => bandLifeOf(id) >= life - 1 || _bandChase.has(id));   // WILD-ALERT: a band's notice goes with its life
    for (const id of _bandSpent) if (bandLifeOf(id) < life - 1) _bandSpent.delete(id);
    for (let i = _bandSpentAt.length - 1; i >= 0; i--) if (bandLifeOf(_bandSpentAt[i]) < life - 1) _bandSpentAt.splice(i, 1);   // AUDIT OW4 B7: said no more
  }
  /** A band's make, once: the themed group its seed rolls from its birthplace's table (the climate x day/night). */
  /** PVPDUNGEONS: was this pixel in the open zone (the mask every client builds alike - a band's size is the same everywhere)? */
  function wildBornHere(px, py) { const m = wildMaskOf(maps); return !!m && wildInside(m, px, py); }
  function bandMake(b) {
    if (_bandMake.has(b.id)) return _bandMake.get(b.id);
    const px = Math.floor(b.born.x / 32768), py = 499 - Math.floor(b.born.z / 32768);
    // Overworld enemies should spawn in varying numbers and persist between players: the number is its own roll (one
    // to six), and online its tables are read at the band's own level, so every player sees the same band, the same
    // kind and number over it (each viewer's own level made two players read two bands).
    const hit = rollGroupComposition({ climateIndex: maps.getClimateIndex(px, py), playerLevel: cx.online ? bandLevelOf(b) : playerEntity.level, inLocationRect: false,
      gameMinutes: b.night ? 0 : 720, size: bandSizeOf(b) * (wildBornHere(px, py) ? WILD_PACK_MULT : 1) }, seededRng(bandMakeSeed(b)));   // PVPDUNGEONS: a pack born in the zone is four times as many   // AUDIT OW3 T7-4: its own stream; T7-8: its life's night
    const mk = hit?.mobileTypes?.length ? { mobileTypes: hit.mobileTypes, name: enemyDisplayName(hit.mobileTypes[0]) } : null;
    _bandMake.set(b.id, mk);
    return mk;
  }
  /** Where a band is now: its chase's place (mine, or a peer's they said within BAND_WORD_MS), or its wander's (kept a
   *  quarter second - it walks a metre a second). */
  function bandPlace(b, ms) {
    const c = _bandChase.get(b.id);
    if (c) return c.pos;
    const pc = bandPeerChase(b.id);
    if (pc) return pc;
    const k = _bandPos.get(b.id);
    if (k && ms - k.ms < 250) return k;
    const p = wanderAt(b, ms, bandOk);
    const v = { ms, x: p.x, z: p.z };
    _bandPos.set(b.id, v);
    return v;
  }

  const _bandFeetHold = new Map();
  function tvBandSpritesStep(dt, tvf, eye) {
    const off = !tvf || !(tvf.blend > 0) || getPref('wildernessCamps') === false || playerEntity.preventEnemySpawns;
    if (off) { if (cx.bandSprites?.size) cx.bandSprites.clear(); _bandFeetHold.clear(); return; }
    cx.bandSprites ??= createBandSprites({ renderer, getTexture, uploadRecordFrame });
    const bms = bandNowMs(), here = state.worldCoords(player.pos);
    const list = [...travelViewBands()];
    for (const c of _bandChase.values()) if (!list.some((o) => o.id === c.band.id)) list.push(c.band);
    const out = [], keep = new Set();
    for (const b of list) {
      if (_bandSpent.has(b.id)) continue;
      const chasing = _bandChase.has(b.id);
      if (!markShown({ kind: chasing ? 'band chase' : 'band' })) continue;   // Enemies off, their sprites off (a chaser stays)
      const mk = bandMake(b);
      if (!mk?.mobileTypes?.length) continue;
      const p = bandPlace(b, bms);
      const distM = Math.hypot(p.x - here.x, p.z - here.z) / NATIVE_PER_M;
      if (distM > 520) continue;   // past the fade's far edge and then some: nothing to draw, nothing to hold
      let h = _bandFeetHold.get(b.id);
      if (!h) { h = {}; _bandFeetHold.set(b.id, h); }
      keep.add(b.id);
      out.push({ id: b.id, mobileType: mk.mobileTypes[0], feet: tvSceneKept(h, p.x, p.z, 0), distM });
    }
    for (const id of [..._bandFeetHold.keys()]) if (!keep.has(id)) _bandFeetHold.delete(id);
    cx.bandSprites.sync(out, { dt, eye, grow: tvf.grow, fade: tvf.blend });
  }
  /** AUDIT OW5b E1: the encounter pool has room for the band's members, grown by the party it meets - a band it cannot
   *  stand is neither stood nor MET (no journey is stopped for a band that never comes; it tries again). */
  // on the Go lane the wild's bands are the server's: none is stood here, so none is met either - no journey stops for a band that never comes
  function bandRoom(mk) { return cx.online?.lane !== 'go' && campMembers(mk.mobileTypes).length <= (exteriorFoes.encounterRoom?.() ?? Infinity); }
  /** Contact: the band stands as its foes, on its own bearing from the traveller - or, where the road or a town refuses
   *  that bearing (a chase down a road ends on it), a quarter turn either way, then behind (AUDIT OW3 T7-1). Whether it
   *  stood. */
  function bandStand(mk, yaw, dist) {
    if (!bandRoom(mk)) return false;
    const fx = player.feetAt();
    // AUDIT OW5b B2: WHERE IT IS - its anchor at the band's own distance, a pack's spacing about it (never nearer than
    // BAND_STAND_MIN_M). Every band stood at 18-32 m: a band met with the view down at BAND_STAND_M (140 m, Nerd-Garden-Co's
    // no pack lands beside the player out of nowhere) was brought a hundred metres nearer and stood beside them
    const minDistance = Math.max(BAND_STAND_MIN_M, dist - PACK_SPACING), maxDistance = Math.max(BAND_STAND_MIN_M, dist) + PACK_SPACING;
    for (const turn of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
      const stood = _standCampEncounter({ kind: 'band', mobileTypes: mk.mobileTypes, spacing: PACK_SPACING, alertRadius: PACK_ALERT_RADIUS,
        minDistance, maxDistance, bearingDegrees: 0, yawRad: yaw + turn }, fx);
      if (!stood) continue;
      // A BAND THAT CAUGHT ME STANDS ON ME - it chased me: each member alerted (never the gate's) and come for me,
      // as a noticed foe comes (exteriorFoes.js noticedPlayer). Stood unaware, the gate held them off me and the keys'
      // travel ran on through them
      stood.foes.then((fs) => { for (const f of fs) if (f && !f.dead) { cx.wildFoes.alert(f, performance.now() / 1000); exteriorFoes.noticedPlayer?.(f, player.feetAt()); } }).catch(() => {});
      return true;
    }
    return false;
  }
  /** AUDIT OW4 B4: the bearing a band came from, read at its FIRST contact and kept - a refused stand's chase closes on to
   *  the feet themselves, and a bearing read there was float noise (the retries stood the band anywhere). */
  function bandYaw(pos) {
    const fx = player.feetAt(), sp = tvSceneOf(pos.x, pos.z, 0);
    return Math.atan2(sp[0] - fx[0], sp[2] - fx[2]);
  }
  /** AUDIT OW3 T7-7: every chase ended at once - SPENT, never forgotten (a dip in the water was a fresh chase). */
  function bandDrop() { for (const id of _bandChase.keys()) bandSpend(id); _bandChase.clear(); }
  /** a peer's chase of a band, while their word is fresh. */
  function bandPeerChase(id) {
    const p = _bandPeer.get(id);
    if (!p) return null;
    if (performance.now() - p.at > BAND_WORD_MS) { _bandPeer.delete(id); return null; }
    return p;
  }
  /** a band spent here - gone for its life, and said on my frames so the others spend it too. */
  function bandSpend(id) {
    _bandSpent.add(id);
    owSaySpent(id);   // OW6L: and the cell keeps it, for everyone there and whoever comes
    const k = _bandSpentAt.indexOf(id);
    if (k >= 0) _bandSpentAt.splice(k, 1);
    _bandSpentAt.unshift(id);
    if (_bandSpentAt.length > BANDS_WIRE_MAX) _bandSpentAt.length = BANDS_WIRE_MAX;
  }
  /** a peer's band word, heard off their foes frame (past the room test): their chases shown where they are - one
   *  I chase too goes to the lower id - and their spent bands spent here. */
  function bandHear(from, raw) {
    const now = performance.now(), at = bandPixelOf(playerTravelPixel()), life = Math.floor(bandNowMs() / BAND_LIFE_MS);   // AUDIT OW4 B1
    for (const [id, x, z, flag] of validBandWord(raw)) {
      if (!bandNearMe(id, at, life)) continue;   // AUDIT OW3 T7-9: only a band that can be about me
      if (flag === 2) { _bandSpent.add(id); _bandChase.delete(id); _bandPeer.delete(id); continue; }
      _bandPeer.set(id, { x, z, at: now, from });
      if (_bandChase.has(id) && chaseYields(cx.online?.id ?? '', from)) { _bandChase.delete(id); wildBands.forget(id); }   // the peer's chase now - its notice of me with it (a stale word was a chase again from anywhere, unchecked)
    }
  }
  /** my band word, on the cell's foes frame - asked with `frame` null whether it must ride (a chase moves every
   *  frame; a spent band is said on the full frames too), then written into the frame. */
  let _bandWordKey = '';
  function bandWord(frame, full) {
    if (!_bandChase.size && !_bandSpentAt.length) { if (!_bandWordKey) return false; if (frame) { frame.bd = []; _bandWordKey = ''; } return true; }
    const word = bandWordOf(_bandChase, _bandSpentAt);
    const key = JSON.stringify(word);
    if (!full && !_bandChase.size && key === _bandWordKey) return false;
    if (frame) { frame.bd = word; _bandWordKey = key; }
    return true;
  }
  /**
   * The bands' frame: a wanderer that sees me (under the view) chases; a chase closes (at the journey's pace), stands
   * its foes at contact (the view's own reach, or the stand-off with the view down) or gives up. `dt` is the frame's
   * (its 0.1 s clamp), the clock the traveller's motor and the raiders' chase run on; the chase used to keep its own,
   * clamped at a quarter second, and on every frame slower than ten a second (a phone's hitch, the frame after an
   * arrival) a band gained up to two and a half times the ground the traveller could put between them.
   */
  let _bandClock = 0;   // AUDIT OW5b B4: the chases' own clock (ms) - it runs only on the frames the chases step
  function bandFrame(now, dt) {
    if (worldMoveBusy()) return;   // AUDIT OW3 D2: the feet read mid-arrival lie up to a kilometre from where they land - no sight, no chase, no stand
    const up = !!cx.travelView?.active;
    if (!up && !_bandChase.size) return;
    // AUDIT OW4 B9: dead, or a window holding the game, a chase HOLDS (the foe pools' own pause) - no pack stood by a death
    // screen or under a quest box; aboard a boat it ends (a band never walks the sea to stand five refusals at the shore).
    // AUDIT OW5 B1: and its PATIENCE holds with it - BAND_GIVE_UP_MS since it last closed ran on the shared clock, so two
    // minutes in the inventory lost every chase on the first frame after, the band held still the whole while. AUDIT OW5b
    // B4 found the same; the one fix is the chases' own clock (`_bandClock`, below), which stands still on EVERY frame a
    // chase does not step - this hold, a world being moved, the view down with none - so nothing is carried over by hand
    if (playerEntity.health <= 0 || cx.modes?.deathUp?.() || gamePaused()) return;
    const aboard = playerAfloat();   // a sea ship's deck and another's boat too - the one afloat
    if ((cx.modes?.mode ?? 'exterior') !== 'exterior' || !walkMode || !cx.playerSpawned || getPref('wildernessCamps') === false
      || playerEntity.preventEnemySpawns || player.isPlayerSwimming || aboard
      || _inAnyLocationRect(player.feetAt())) { bandDrop(); return; }   // AUDIT OW3 T7-7: nor into a town - a band gives up at its edge
    const ms = bandNowMs(), n = state.worldCoords(player.pos), feet = { x: n.x, z: n.z };
    // AUDIT OW5b B4: a chase's patience (BAND_GIVE_UP_MS without a metre gained) runs on its OWN clock, the frames it steps -
    // it ran on the shared clock, which a hold never stops: two minutes of a death screen, a window or the travel map
    // over a held chase, and its first frame back gave the band up (spent, and said to everyone)
    _bandClock += dt * 1000;
    const listed = travelViewBands(), sight = bandSight(cx.tvBandSeen.night);   // AUDIT OW4 B8: the sight of the night the bands were made in
    // AUDIT OW3 T7-2: THE CHASES, each on its own band - one runs on though its life has turned over or the bands about
    // me have changed (a chase that left the list was never stepped again, and held the two chasers' places for ever)
    for (const [id, c] of _bandChase) {
      const s = bandChaseStep({ pos: c.pos, feet, dt, scale: worldTimeScale(), contact: up ? BAND_CONTACT_M : BAND_STAND_M, gainAt: c.gainAt, now: _bandClock, best: c.best });
      c.pos = s.pos; c.best = s.best; c.gainAt = s.gainAt; c.dist = s.dist;
      if (s.what === 'lost') { _bandChase.delete(id); bandSpend(id); }
      else if (s.what === 'contact' && !(c.retryAt > now)) {
        // The contact is the encounter: a walking journey is stopped here, the frame the band reaches the traveller
        // and before a member stands. It used to be stopped by the members' own senses, which in this port answer
        // after their loads and a real-time classic tick, and at the journey's scale the traveller ran on through the
        // band (on a horse, out of its members' sight for good). A cautious traveller's won roll: the band loses the
        // trail, and never stands. A won roll's grace still running: the chase runs on and asks again. A band the
        // full foe pool cannot stand meets nobody.
        const mk = bandMake(c.band);
        const met = bandRoom(mk) ? journeyMet() : null;
        if (met === 'avoided') { _bandChase.delete(id); bandSpend(id); continue; }
        if (met === 'ignored') { c.retryAt = now + BAND_STAND_RETRY_MS; continue; }
        c.yaw ??= bandYaw(c.pos);   // AUDIT OW4 B4
        if (bandStand(mk, c.yaw, c.dist) || ++c.tries >= BAND_STAND_TRIES) { _bandChase.delete(id); bandSpend(id); }   // AUDIT OW3 T7-1: spent once it STOOD
        else c.retryAt = now + BAND_STAND_RETRY_MS;
      }
    }
    // A WANDERER THAT NOTICES ME, under the view, chases - WILD-ALERT: within its sight, on a stealth check a classic
    // minute apart (systems/wild/wildAlert.js); one that has not noticed me wanders on
    const sdt = dt * worldTimeScale(), stealth = wildStealth();
    for (const b of listed) {
      if (_bandSpent.has(b.id) || _bandChase.has(b.id)) continue;
      if (!up || cx.online?.lane === 'go' || _bandChase.size >= 2 || bandPeerChase(b.id)) continue;   // nor a band a peer's chase already holds
      const p = bandPlace(b, ms);
      const d = Math.hypot(p.x - feet.x, p.z - feet.z) / NATIVE_PER_M;
      if (!wildBands.step(b.id, { distM: d, reachM: sight, stealth, scaledDt: sdt, now: now / 1000 }).alerted) continue;
      const mk = bandMake(b);
      if (!mk) { _bandSpent.add(b.id); continue; }
      _bandChase.set(b.id, { band: b, pos: { x: p.x, z: p.z }, gainAt: _bandClock, best: d, dist: d, tries: 0, retryAt: 0 });
    }
  }
  /** WILD-ALERT: the camps (travelViewCamps' keys) a living member of which is alerted to me (systems/encounters.js
   *  foeAlerted) - mine by their campId, a peer's by the tag its frames carry. */
  function wildCampKeys() {
    const out = new Set();
    for (const f of exteriorFoes.foes) {
      if (f.dead || !foeAlerted(f)) continue;
      if (f.puppet) { if (f._pupCamp) out.add(`${f.puppet}:${f._pupCamp.id}`); } else if (f.campId != null) out.add(`me:${f.campId}`);
    }
    return out;
  }
  /** OW6: THE CAMPS STANDING ABOUT (world/campShared.js groupCamps) - my own camp members (their `campId`, their kind)
   *  and my peers' puppets tagged with their owner's camp, living ones alone, grouped one camp a group. */
  function travelViewCamps() {
    const members = [];
    const rite = riteHost?.siteNow() ?? null;   // AUDIT WB12d (C15): the breach's faithful are the rite's, mine or a peer's - never a "Mage pack"
    for (const f of exteriorFoes.foes) {
      if (f.dead || !f.ai?.feet) continue;
      if (rite && f.site === rite) members.push({ camp: `rite:${rite}`, kind: 'rite', type: f.mobileType, feet: f.ai.feet });
      else if (f.puppet) { if (f._pupCamp) members.push({ camp: `${f.puppet}:${f._pupCamp.id}`, kind: f._pupCamp.kind, type: f.mobileType, feet: f.ai.feet }); }
      else if (f.campId != null) members.push({ camp: `me:${f.campId}`, kind: f.campKind ?? 'pack', type: f.mobileType, feet: f.ai.feet });
    }
    return groupCamps(members, enemyDisplayName).map((c) => (c.kind === 'rite' ? { ...c, label: RITE_TEXT.mark(c.n) } : c));
  }
  // THE GROUND'S GENERATION - moves whenever a scene point's place or height can have: a pixel built or dropped,
  // the floating origin re-anchored (and every half second besides, for whatever that signature cannot see). The marks,
  // the route and the cap's count are kept between its moves instead of re-read off the terrain every frame.
  const _tvGround = [NaN, NaN, NaN, NaN, NaN, NaN, -Infinity];

  function tvGroundGenNow() {
    const k = _tvGround, c = state.compensation, t = performance.now();
    if (k[0] !== built.size || k[1] !== state.mapOrigin.x || k[2] !== state.mapOrigin.y || k[3] !== c[0] || k[4] !== c[1] || k[5] !== c[2] || t - k[6] > 500) {
      k[0] = built.size; k[1] = state.mapOrigin.x; k[2] = state.mapOrigin.y; k[3] = c[0]; k[4] = c[1]; k[5] = c[2]; k[6] = t;
      cx.tvGroundGen += 1;
    }
    return cx.tvGroundGen;
  }
  /** a native point's scene point, kept on `holder` while the ground under it cannot have moved. */
  function tvSceneKept(holder, nx, nz, lift, onSea = false) {
    const gen = tvGroundGenNow();
    if (holder._tvGen !== gen || holder._tvNx !== nx || holder._tvNz !== nz || holder._tvSea !== onSea) {
      holder._tvAt = tvSceneOf(nx, nz, lift); holder._tvGen = gen; holder._tvNx = nx; holder._tvNz = nz; holder._tvSea = onSea;
      if (onSea) holder._tvAt[1] = Math.max(holder._tvAt[1], tvSeaY() + lift);   // a ship rides the sea's top, never the seabed Deep Waters carves under it
    }
    return holder._tvAt;
  }

  return { bandNowMs, wildTravelling, travellingOutdoors, wildGated, wildSeen, wildFoesFrame, travelViewBands, bandMake, bandPlace, tvBandSpritesStep, bandDrop, bandHear, bandWord, bandFrame, wildCampKeys, travelViewCamps, tvGroundGenNow, tvSceneKept };
}
