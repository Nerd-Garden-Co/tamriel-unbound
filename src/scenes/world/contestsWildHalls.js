// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the Wild Zone's dungeons and giants - the zone's mask on the wire, the halls rolled and stood, the gate to a hall, the giants' field, their leash, their fall and their notices, the crows (the world.js split, WORLD-SPLIT section 3).
// makeContestsWildHalls(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { DecisionBoxWindow } from '../../ui/decisionBox.js';
import { WILD_GIANT_RESPAWN_MS, WILD_GIANT_STAND_M, wildGiantsAt } from '../../systems/wild/wildGiants.js';
import { LOCATION_TYPES } from '../../formats/mapsFile.js';
import { betterAmbience } from '../../systems/betterAmbience.js';
import { areEnemiesNearby } from '../../systems/encounters.js';
import { setMidScreenText } from '../../ui/midScreenText.js';
import { locationWorldRect, worldCoordToMapPixel } from '../../world/streamingWorld.js';
import { playerEntity, staffPowers } from '../../characters/playerEntity.js';
import { wildHallAt } from '../../systems/wild/wildDungeons.js';
import { wildHere, wildInside, wildMaskOf, wildNear, GREATER_GIANT_CALL, GREATER_GIANT_CALL_AT, WILD_GIANT, wildRingName } from '../../systems/wild/wildZone.js';
import { spawnedHallMapId, WDUN_HERE_MS, WDUN_LOCK_MS, WILD_REMAINS_MS } from '../../net/wire.js';

export function makeContestsWildHalls(cx) {
  const { TEST_GODMODE, _insideSpawn, _onlineWorldSession, _wildHallKeys, campToWire, cityGuards, duelEnemyNear, exteriorFoes, heightAt, locationIndex, maps, player, playerTravelPixel, socialLink, state, townTalk, wdunDayNow, wildActiveOf, wildHallFree, wildHallStandOf } = cx;

  // ═══ WILD1: THE OPEN ZONE - THE WROTHGARIAN MOUNTAINS ═════════════════════════
  // The owner: "Wrothgarian mountains need to be turned into a open pvp zone". The law is in its own modules - the zone
  // and its numbers (systems/wild/wildZone.js), what a death drops and keeps (systems/wild/wildDeath.js), the fights and a body's
  // one piece (net/wild/wildFight.js), the room's remains as piles (net/wild/wildRemains.js); this block joins them to this
  // scene's socket, bodies, pack and windows. THE FOUR HOSTS RULE: this host (the street, the fights and the remains in
  // its pool) WIRED; worldModes.js (a building's pool, the remains) and dungeonContext.js (a dungeon's pool, its foes
  // and piles four times and twice) WIRED; exterior.js, the offline fixed city, NOT WIRED on purpose - the zone is
  // online's alone.
  /** The zone's mask over the maps file - for the maps, online alone (offline the mountains are Daggerfall's own). */
  const wildMapMask = () => (_onlineWorldSession() ? wildMaskOf(maps) : null);
  /** Is a world-frame point (natives on x and z) in the zone - or, `near`, within its band? */
  const wildAtWire = (p, near = false) => {
    const m = wildMaskOf(maps);
    if (!m || !p) return false;
    const px = worldCoordToMapPixel(p[0], p[2]);
    return near ? wildNear(m, px.x, px.y) : wildInside(m, px.x, px.y);
  };
  const wildOutdoors = () => (cx.modes?.mode ?? 'exterior') === 'exterior';

  // The zone's own halls (systems/wild/wildDungeons.js picks them; the hub keeps them, net/wild/wildLaw.js). The day
  // is the relay's (`st`), so every client stands the same halls; the hour's lock, who is inside, the empty hall's
  // reset and the crows are the hub's word. With no hub to ask (an older relay, a lost socket) the day falls back to
  // this machine's clock and the lock to this session's own memory, so the halls still stand and the rules still hold
  // for me.
  let _wdunLink = null, _wdunHiAt = 0, _wdunHeard = false;   // (_wdunSkew, the hub's clock less mine, is declared above the pixel builder - BOOT-TDZ2)

  let _wdunWait = null;           // the entry asked of the hub: { h, done }

  const _giantsDown = new Map();  // giant -> when it walks again (this machine's clock)
  const _giantsStood = new Map(); // giant -> { foe, promise } - the one stood here
  let _giantsAt = 0;
  const _giantHeight = (x, y) => cx.woods.getHeightMapValue(x, y);   // the low ground's test
  /** where on the ground a giant at scene point `at` stands - the flattest open spot within 160 m, never on a
   *  peak or a slope: each candidate's ground read at its four sides four metres out (the steepest step its slope), and
   *  one standing higher than the ring round it marked down (a crest). Null when no spot is flat enough. */
  const giantFieldSpot = (at) => {
    let best = null, bestScore = Infinity;
    for (let r = 0; r <= 160; r += 20) {
      const n = r === 0 ? 1 : Math.max(6, Math.round(r / 10));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, x = at[0] + Math.cos(a) * r, z = at[2] + Math.sin(a) * r;
        const h = heightAt(x, z);
        if (!Number.isFinite(h)) continue;
        let slope = 0, ring = 0, m = 0;
        for (const [dx, dz] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) { const q = heightAt(x + dx, z + dz); if (Number.isFinite(q)) slope = Math.max(slope, Math.abs(q - h)); }
        for (let k = 0; k < 8; k++) { const b = (k / 8) * Math.PI * 2, q = heightAt(x + Math.cos(b) * 30, z + Math.sin(b) * 30); if (Number.isFinite(q)) { ring += q; m++; } }
        const crest = m ? Math.max(0, h - ring / m) : 0;
        if (slope > 1.6 || crest > 4) continue;   // a slope steeper than ~22 degrees, or a rise over its surroundings
        { const c = state.worldCoords([x, h, z]), w = worldCoordToMapPixel(c.x, c.z); if (cx.tvWater(w.x, w.y)) continue; const zm = wildMapMask(); if (zm && !wildInside(zm, w.x, w.y)) continue; }   // never in the water; never outside the zone
        const score = slope * 4 + crest * 2 + r * 0.02;
        if (score < bestScore) { bestScore = score; best = [x, h, z]; }
      }
      if (best && bestScore < 1.5) break;   // flat enough near its place: no need to look farther
    }
    return best;
  };
  /** the eight giants' walks now (the relay's clock), the dead left out. */
  const wildGiantsNow = () => {
    const mask = wildMapMask();
    if (!mask) return [];
    const now = Date.now();
    return wildGiantsAt(mask, wildHallFree, now + cx._wdunSkew, (g) => (_giantsDown.get(g) ?? 0) > now, _giantHeight);
  };
  // When a giant dies, the ground shakes for everyone in the zone; the notice is a Plus box to click away, held while
  // I am in a fight and shown the moment it ends; and the giant's skull stays on the map, crossed out, where it fell
  // until it walks again.
  const _giantFalls = new Map();   // giant -> { x, y, said } - where it fell (map pixels), once its fall was told here
  let _giantNotice = [];           // notices held while I fight
  const giantFallPlace = (g) => {
    const mask = wildMapMask();
    const until = _giantsDown.get(g) ?? Date.now();
    const at = until - WILD_GIANT_RESPAWN_MS + cx._wdunSkew;
    return mask ? (wildGiantsAt(mask, wildHallFree, at, () => false, _giantHeight).find((q) => q.g === g) ?? null) : null;
  };
  const giantFell = (g, where = null) => {
    if (_giantFalls.get(g)?.said) return;
    const p = where ?? giantFallPlace(g);
    _giantFalls.set(g, { x: p?.x ?? null, y: p?.y ?? null, ring: p?.ring ?? Math.floor(g / 2) + 1, said: true });
    if (!wildHere()) return;   // the zone's own news - told to those in it
    for (let k = 0; k < 6; k++) setTimeout(() => { try { betterAmbience.weaponKick(k === 0 ? 6 : 3.5 - k * 0.5); } catch { /* no shaker */ } }, k * 220);
    const ring = p?.ring ?? Math.floor(g / 2) + 1;
    _giantNotice.push(['A Greater Giant has fallen!', `${wildRingName(ring)} trembles as it hits the ground.`, 'It will rise again in half an hour.']);
    townTalk.say(`A Greater Giant has fallen in ${wildRingName(ring)}.`);
  };
  /** the held notices, one box at a time, once no foe is near and no box stands. */
  const giantNoticeFrame = () => {
    if (!_giantNotice.length || playerEntity.health <= 0) return;
    const fighting = duelEnemyNear() || areEnemiesNearby((cx.modes?.mode ?? 'exterior') === 'exterior' ? [...exteriorFoes.foes, ...cityGuards.guards] : (cx.modes?.insideFoes?.() ?? [])) || cx.wildFight.inFight?.();
    if (fighting || townTalk.overlay) return;
    const rows = _giantNotice.shift();
    townTalk.showOverlay(new DecisionBoxWindow({ rows, ok: true }));
  };
  /** the giants for the maps - a giant stood in my world at its body's own place, the rest on their walk. */
  const wildGiantMarks = () => {
    if (!wildMapMask()) return [];
    const now = Date.now();
    const fallen = [];
    for (const [g, f] of _giantFalls) {
      if (!((_giantsDown.get(g) ?? 0) > now)) { _giantFalls.delete(g); continue; }   // up again: its walk comes back
      if (f.x != null) fallen.push({ g, ring: f.ring, x: f.x, y: f.y, dead: true });
    }
    return [...fallen, ...wildGiantsNow().map((gi) => {
      const st = _giantsStood.get(gi.g)?.foe ?? exteriorFoes.foes.find((f) => f?.puppet && !f.dead && f.entity?.zoneGiant === gi.g);   // GREATER-GIANT: someone else's, where its body stands
      const feet = st && !(st.entity?.health <= 0) ? (st.ai?.feet ?? st.feet) : null;
      if (feet) { const w = campToWire(feet); return { ...gi, x: w[0] / 32768, y: 500 - w[2] / 32768, here: true }; }
      return gi;
    })];
  };
  // When players try to leash giants out of the zone into the non-zone area, the moment I step out of the zone every
  // giant stood here drops me and walks back GIANT_RETREAT_M into the zone (its own walk, by the motor's run:
  // EnemyMotor.flee steered at its goal each frame), and only then is a foe again. Still outside when it gets there
  // and it comes for the border, it turns back again; the border's wall holds it meanwhile.
  // A watch on every journey to a zone hall, whichever door began it (the map's Begin journey, the Overworld's plate,
  // a resume, a party's walk): the moment I stand at its door (its pixel, inside its ground grown by HALL_ARRIVE_M)
  // or go down into it, the journey is over: the bar closed, the clock back to one, said once, so the travel bar can
  // never stay up.
  const HALL_ARRIVE_M = 40;
  const hallArrivalWatch = () => {
    const st = cx.travelOptions?.state;
    if (!st || !cx.travelOptions.isTravelActive) return;
    const summary = st.route?.summary ?? st.destinationSummary ?? null;
    const named = /\((\d{1,3}),(\d{1,3})\)\s*$/.exec(String(st.route?.name ?? st.destinationName ?? summary?.name ?? ''));
    const px = summary?.pixel?.x ?? (named ? Number(named[1]) : null), py = summary?.pixel?.y ?? (named ? Number(named[2]) : null);
    if (px == null || py == null) return;
    const hallLoc = summary?.loc?.wildHall ? summary.loc : (wildHallAt(wildActiveNow(), px, py) ? locationIndex.get(`${px},${py}`) : null);
    if (!hallLoc?.wildHall) return;
    let there = (cx.modes?.mode ?? 'exterior') === 'dungeon';
    if (!there) {
      const at = playerTravelPixel();
      if (at && at.x === px && at.y === py) {
        const r = locationWorldRect(hallLoc, px, py), n = state.worldCoords(player.feetAt()), g = HALL_ARRIVE_M * 40;   // native units: 40 a metre
        there = ![r?.minX, r?.maxX, r?.minZ, r?.maxZ].every(Number.isFinite) || (n.x >= r.minX - g && n.x <= r.maxX + g && n.z >= r.minZ - g && n.z <= r.maxZ + g);   // no ground to read: its pixel is its door
      }
    }
    if (!there) return;
    cx.travelOptions.interruptTravel?.();
    cx.travelOptions.clearTravelDestination();
    townTalk.say('You have arrived.');
  };
  /** GREATER-GIANT (the owner: "Name the giant Greater Giant which spawns 10 normal gants when half health"): its call -
   *  GREATER_GIANT_CALL giants stood in a ring about it, 10 to 18 m out, each on the zone's own ground (never past its
   *  border), ordinary (never an elite, never a champion) and on the fight at once; the ground shakes and it is said. */
  const greaterGiantCall = (f, mask) => {
    if (cx.online?.lane === 'go') return;   // the zone's giants on the Go lane are the server's - called here, the bellow would bring nobody another player sees
    const c = f.ai.feet;
    let stood = 0;
    for (let k = 0; k < GREATER_GIANT_CALL * 2 && stood < GREATER_GIANT_CALL; k++) {
      const a = (k / GREATER_GIANT_CALL) * Math.PI * 2 + (k >= GREATER_GIANT_CALL ? 0.3 : 0), r = 10 + ((k * 7) % 9);
      const x = c[0] + Math.cos(a) * r, z = c[2] + Math.sin(a) * r, h = heightAt(x, z);
      if (!Number.isFinite(h)) continue;
      const [mx, my] = giantMapAt([x, h, z]);
      if (!wildInside(mask, mx, my)) continue;
      stood++;
      exteriorFoes.spawnFoe(WILD_GIANT, [x, h, z], { yaw: Math.atan2(c[0] - x, c[2] - z), eliteFoe: false, champion: null, transient: true })
        .then((g) => { if (g) { g.ai.target = f.ai.target ?? g.ai.target; g.ai.makeHostileToPlayer?.(undefined, g.ai.feet); } })
        .catch(() => {});
    }
    try { betterAmbience.weaponKick(5); } catch { /* no shaker */ }
    const line = 'The Greater Giant bellows - the giants of the mountains answer its call!';
    setMidScreenText(line, 4); townTalk.say(line);
  };
  const GIANT_RETREAT_M = 200;
  const giantMapAt = (p) => { const w = campToWire(p); return [w[0] / 32768, 500 - w[2] / 32768]; };
  /** Where a giant at `feet` retreats to: of sixteen ways out GIANT_RETREAT_M long, the ones whose whole line stays inside
   *  the zone, the deepest at its end (the farthest from the border) - null when none does. */
  const giantRetreatGoal = (mask, feet) => {
    let best = null, bestDepth = -1;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
      let ok = true;
      for (const r of [50, 100, 150, GIANT_RETREAT_M]) { const [mx, my] = giantMapAt([feet[0] + dx * r, feet[1], feet[2] + dz * r]); if (!wildInside(mask, mx, my)) { ok = false; break; } }
      if (!ok) continue;
      const to = [feet[0] + dx * GIANT_RETREAT_M, feet[1], feet[2] + dz * GIANT_RETREAT_M];
      const [mx, my] = giantMapAt(to);
      const d = mask.depth?.[Math.floor(my) * mask.width + Math.floor(mx)] ?? 0;
      if (d > bestDepth) { bestDepth = d; best = to; }
    }
    if (best) { const h = heightAt(best[0], best[2]); if (Number.isFinite(h)) best[1] = h; }
    return best;
  };
  /**
   * Every frame, a giant stood here that has stepped over the zone's edge is put back where it last stood inside; the
   * edge is a wall to it, so a giant cannot walk out of the zone. And with me out of the zone, it walks back into it.
   */
  const giantLeashFrame = () => {
    if (!_giantsStood.size) return;
    const mask = wildMapMask();
    if (!mask) return;
    const now = Date.now();
    const meOut = cx.playerSpawned && (cx.modes?.mode ?? 'exterior') === 'exterior' && (() => { const [mx, my] = giantMapAt(player.feetAt()); return !wildInside(mask, mx, my); })();
    for (const s of _giantsStood.values()) {
      const f = s.foe, feet = f?.ai?.feet;
      if (!feet || f.entity?.health <= 0) continue;
      // GREATER-GIANT: at half its health, once a life, it calls ten giants of the ordinary kind about it
      if (!s.called && f.entity.maxHealth > 0 && f.entity.health <= f.entity.maxHealth * GREATER_GIANT_CALL_AT) { s.called = true; greaterGiantCall(f, mask); }
      const [mx, my] = giantMapAt(feet);
      const inside = wildInside(mask, mx, my);
      if (inside) s.inside = [feet[0], feet[1], feet[2]];
      else if (s.inside) { feet[0] = s.inside[0]; feet[1] = s.inside[1]; feet[2] = s.inside[2]; }
      if (!meOut) s.retreated = false;   // back in the zone: the next step out sends it back again
      // the retreat under way: steered at its goal every frame, done there (or after a minute, whatever held it)
      if (s.retreat) {
        const r = s.retreat, d = Math.hypot(r.to[0] - feet[0], r.to[2] - feet[2]);
        if (d < 12 || now > r.until) { f.ai.fleeLeft = 0; s.retreat = null; if (f.entity && f.entity.maxHealth > 0) f.entity.health = f.entity.maxHealth; continue; }   // (the owner: "The giant should heal then yes"): back in the zone, whole again
        const ux = (r.to[0] - feet[0]) / d, uz = (r.to[2] - feet[2]) / d;
        f.ai.fleeFrom = [feet[0] - ux * 10, feet[1], feet[2] - uz * 10];   // it runs FROM a point behind it - toward its goal
        if (!(f.ai.fleeLeft > 1)) f.ai.fleeLeft = 5;
        continue;
      }
      // the moment I am out (once a step out), or it is pressed at the border while I stay out (every ten seconds)
      const pressed = !inside && now - (s.retreatAt ?? 0) > 10_000;
      if (meOut && (!s.retreated || pressed)) {
        const to = giantRetreatGoal(mask, feet);
        s.retreated = true; s.retreatAt = now;
        if (!to) continue;
        s.retreat = { to, until: now + 60_000 };
        f.ai.flee([feet[0] * 2 - to[0], feet[1], feet[2] * 2 - to[2]], 60, 1.4);   // drops me, and walks
      }
    }
  };
  /** each half second outdoors in the zone - a giant whose walk has come near me stands on the ground at its
   *  place (by the party's roller, as a wanderer is - its puppet for the rest); a stood one that fell is told to the hub,
   *  down for everyone; one the pool let go is free to stand again. */
  const wildGiantsFrame = () => {
    const now = Date.now();
    if (now - _giantsAt < 500) return;
    _giantsAt = now;
    for (const [g, u] of _giantsDown) if (u <= now) _giantsDown.delete(g);
    for (const [g, s] of [..._giantsStood]) {
      const f = s.foe;
      if (!f) { if (s.at && now - s.at > 15_000) _giantsStood.delete(g); continue; }   // a stand that never came
      if (f.entity?.health <= 0) {
        _giantsStood.delete(g);
        _giantsDown.set(g, now + WILD_GIANT_RESPAWN_MS);
        { const feetF = f.ai?.feet ?? f.feet; const w = feetF ? campToWire(feetF) : null; giantFell(g, w ? { x: w[0] / 32768, y: 500 - w[2] / 32768, ring: Math.floor(g / 2) + 1 } : null); }   // where its body lies
        const link = socialLink();
        if (link?.wdunGiantsOk && link.status === 'open') link.sendWdun({ k: 'gk', g });
        continue;
      }
      if (!exteriorFoes.foes.includes(f)) _giantsStood.delete(g);   // let go (far behind me): it walks on, on its path
    }
    if (!wildOutdoors() || !wildHere() || playerEntity.health <= 0 || cx.modes?.mode !== 'exterior' || cx.online?.lane === 'go') return;   // on the Go lane the zone's giants are the server's - one stood or adopted here would be a giant no other player shares
    // GREATER-GIANT ONE-FOR-ALL (the owner: "everyone in the zone should see the same"): ONE copy of each giant for
    // everyone near it - party or stranger. A giant already streamed to me (a puppet with its `gg`) is someone's: never
    // stood twice. One handed to me as an heir is mine now (adopted below). Of the players near its place, the lowest
    // id stands it - every client asks the same question of the same peers, so one answers yes.
    const pool = exteriorFoes.foes;
    for (const f of pool) {
      const g = f?.entity?.zoneGiant;
      if (!Number.isInteger(g) || f.puppet || f.dead || _giantsStood.get(g)?.foe === f) continue;
      _giantsStood.set(g, { foe: f, at: now, inside: null });   // handed to me: its leash, its call and its death are mine
    }
    const feet = player.feetAt();
    const peers = cx.peersNear() ?? [];
    for (const gi of wildGiantsNow()) {
      if (_giantsStood.has(gi.g)) continue;
      if (pool.some((f) => f?.puppet && !f.dead && f.entity?.zoneGiant === gi.g)) continue;   // someone else's - I see theirs
      const near = cx.tvSceneOf(gi.x * 32768, (500 - gi.y) * 32768, 0);
      if (!near || !Number.isFinite(near[1])) continue;
      if (Math.hypot(near[0] - feet[0], near[2] - feet[2]) > WILD_GIANT_STAND_M) continue;
      const me = String(cx.online?.id ?? '');
      if (me && peers.some((p) => p?.id != null && String(p.id) < me && Array.isArray(p.feet) && Math.hypot(p.feet[0] - near[0], p.feet[2] - near[2]) <= WILD_GIANT_STAND_M + 150)) continue;   // a lower id is as near: theirs
      const at = giantFieldSpot(near);   // on open, flat ground - never a peak or a slope
      if (!at) continue;
      const rec = { foe: null, at: now };
      _giantsStood.set(gi.g, rec);
      exteriorFoes.spawnFoe(WILD_GIANT, [at[0], at[1], at[2]], { yaw: Math.atan2(feet[0] - at[0], feet[2] - at[2]), zoneGiant: gi.g, transient: true })
        .then((f) => { if (f) rec.foe = f; else _giantsStood.delete(gi.g); })
        .catch(() => { _giantsStood.delete(gi.g); });
    }
  };
  /** The hub's word on the halls. */
  const wdunWord = (w) => {
    const now = Date.now();
    if (w.k === 'st') {
      _wdunHeard = true;
      if (Number.isFinite(w.now)) cx._wdunSkew = w.now - now;
      cx._wdunLocks.clear(); for (const [h, left] of w.locks) cx._wdunLocks.set(h, now + left);
      cx._wdunCrows.clear(); for (const [h, left] of w.crows) cx._wdunCrows.set(h, now + left);
      _giantsDown.clear(); for (const [g, left] of w.giants ?? []) _giantsDown.set(g, now + left);   // ZONE-GIANTS
      return;
    }
    if (w.k === 'gd') {   // ZONE-GIANTS
      const before = new Set(_giantsDown.keys());
      _giantsDown.clear(); for (const [g, left] of w.giants) _giantsDown.set(g, now + left);
      for (const g of _giantsDown.keys()) if (!before.has(g)) giantFell(g);   // a giant down that was not
      return;
    }
    if (w.k === 'cr') {
      const before = new Set(cx._wdunCrows.keys());
      cx._wdunCrows.clear(); for (const [h, left] of w.crows) cx._wdunCrows.set(h, now + left);
      // crows over a hall that had none - never told to the fallen's own party (nor the fallen)
      const kin = !!w.who && (!!cx.social?.inMyParty?.(w.who) || w.who === cx.social?.myAcct?.());
      if (!kin) for (const h of cx._wdunCrows.keys()) if (!before.has(h)) crowsSay(h);
      return;
    }
    if (w.k === 'lk') { cx._wdunLocks.set(w.h, now + w.left); return; }
    if ((w.k === 'ok' || w.k === 'no') && _wdunWait?.h === w.h) { const d = _wdunWait.done; _wdunWait = null; d(w); }
  };
  // Crows gathering over a hall are told to everyone in the zone (its name and its tier, on the screen and in the
  // chat) so players get a message about the crows when a player dies. My own death there is not news to me (the
  // death screen said it).
  const crowsSay = (h) => {
    if (!wildHere()) return;
    if (cx._wildMine?.dungeon === h && Date.now() - (cx._wildMine.until - WILD_REMAINS_MS) < 30_000) return;
    const [x, y] = h.split(',').map(Number);
    const hall = wildHallAt(wildActiveNow(), x, y);
    const name = locationIndex.get(h)?.name ?? 'an elite hall';
    const line = `Crows gather over ${name}${hall ? ` in ${wildRingName(hall.ring)}` : ''} - someone has fallen there.`;
    setMidScreenText(line, 5);
    townTalk.say(line);
    cx._wildLineHold = { line, until: Date.now() + WILD_LINE_HOLD_MS };   // real seconds, whatever the journey's pace
  };
  /** Each frame: the hub's word wired to the social link (a new link, or the old one back, says hello again), the
   *  heartbeat while I stand in a hall, and the halls of a day gone taken off the map. */
  const wdunFrame = () => {
    const link = socialLink(), now = Date.now();
    if (link !== _wdunLink) { _wdunLink = link; _wdunHiAt = 0; if (link) link.onWdun = (w) => wdunWord(w); }
    const open = !!link?.wdunOk && link.status === 'open';
    if (!open) _wdunHiAt = 0;
    else if (!_wdunHiAt || now - _wdunHiAt > 10 * 60_000) { if (link.sendWdun({ k: 'hi' })) _wdunHiAt = now; }
    if (cx._wdunInside && open && now - cx._wdunInside.hereAt >= WDUN_HERE_MS) { link.sendWdun({ k: 'here', h: cx._wdunInside.h }); cx._wdunInside.hereAt = now; }
    for (const [h, u] of cx._wdunCrows) if (u <= now) cx._wdunCrows.delete(h);
    wildHallsRoll();
  };
  /** The day's halls `[{ x, y, ring, key }]` (null where there is no zone) - over the session's mask (the
   *  picks themselves, wildActiveOf, are declared above the pixel builder that stands them). */
  const wildActiveNow = () => wildActiveOf(wildMapMask());
  let _wildHallsDay = null;
  /** A day gone: its halls leave the index (the one I stand in stays until I leave it). */
  const wildHallsRoll = () => {
    const day = wildMapMask() ? wdunDayNow() : null;
    if (day == null || day === _wildHallsDay) return;
    _wildHallsDay = day;
    for (const key of [..._wildHallKeys]) if (locationIndex.get(key)?.wildHallDay !== day && !_insideSpawn(key)) { locationIndex.delete(key); _wildHallKeys.delete(key); cx._locIndexGen += 1; }
  };
  /** The hall on this pixel today, or null - stood over the session's mask (wildHallStandOf, above the pixel
   *  builder that asks it first). */
  const wildHallStand = (px, py) => wildHallStandOf(wildMapMask(), px, py);
  /** The halls as the maps' own place rows (ui/heldMap.js marks them as it marks every place - a door in the map's
   *  ink, seen by everyone in the zone, explored or not). */
  const wildHallSummaries = () => (wildActiveNow() ?? []).map((h) => {
    const loc = wildHallStand(h.x, h.y);
    const lt = loc?.mapTableData?.locationType;
    return {
      id: h.y * 1000 + h.x, mapID: spawnedHallMapId(h.x, h.y), mapId: spawnedHallMapId(h.x, h.y), regionIndex: maps.getRegionIndexAt(h.x, h.y), mapIndex: -1,
      locationType: lt === LOCATION_TYPES.DungeonLabyrinth || lt === LOCATION_TYPES.DungeonRuin ? lt : LOCATION_TYPES.DungeonKeep,
      dungeonType: loc?.mapTableData?.dungeonType ?? 0,
      wildHall: { ring: h.ring, key: h.key, name: loc?.name ?? `Elite hall (${h.x},${h.y})`, crows: cx._wdunCrows.has(h.key) },
    };
  });
  const wildHallHere = () => { const a = wildActiveNow(), p = playerTravelPixel(); return a && p ? wildHallAt(a, p.x, p.y) : null; };
  const wildDungeonIsOpenHere = () => !!wildHallHere();
  const wdKey = () => { const p = playerTravelPixel(); return `${p.x},${p.y}`; };
  /** May I go down into the dungeon at this door. In the zone only the day's halls open, and the hub says whether my
   *  hour's lock still holds (lifted while my own remains lie inside); with no hub, this session's own lock. */
  const wildDungeonGate = async (hit, fromLoad = false) => {
    const mask = wildMapMask();
    if (!mask || fromLoad) return true;
    const p = playerTravelPixel();
    if (!wildInside(mask, p.x, p.y)) return true;
    const hall = wildHallHere();
    // TESTBUILD: god mode walks into a sealed door - but a HALL keeps its hour's lock for god mode too (HALL-LOCK, the
    // owner: "i can still leave and reenter the dungeon as much as i want in the zone" - god mode skipped the whole gate,
    // so no hall was ever marked as entered, and nothing locked behind it)
    if (!hall) {
      if (TEST_GODMODE && staffPowers().god) return true;
      townTalk.say('The way in is sealed - only the halls marked on the map are open today.'); return false;
    }
    const lockSay = (left) => setMidScreenText(`You cannot enter this hall again for ${Math.max(1, Math.ceil(left / 60000))} minute${Math.ceil(left / 60000) === 1 ? '' : 's'}.`, 4);
    // this machine's own memory of the lock answers first - a hub that never heard my way out (a word lost on
    // a closed socket) must not open the door again
    {
      const left = (cx._wdunLocks.get(hall.key) ?? 0) - Date.now();
      const myPile = !!cx._wildMine && cx._wildMine.dungeon === hall.key && cx._wildMine.until > Date.now();
      if (left > 0 && !myPile) { lockSay(left); return false; }
    }
    const link = socialLink();
    if (link?.wdunOk && link.status === 'open' && !_wdunWait) {
      const w = await new Promise((done) => {
        _wdunWait = { h: hall.key, done };
        if (!link.sendWdun({ k: 'in', h: hall.key })) { _wdunWait = null; done(null); return; }
        setTimeout(() => { if (_wdunWait?.done === done) { _wdunWait = null; done(null); } }, 4000);
      });
      if (w?.k === 'no') { cx._wdunLocks.set(hall.key, Date.now() + w.left); lockSay(w.left); return false; }
      if (w?.k === 'ok') { cx._wdunEpoch.set(hall.key, w.ep ?? 0); cx._wdunInside = { h: hall.key, hereAt: Date.now() }; return true; }
    }
    // no hub's word: this session's own memory of the lock (and my remains' way back)
    const left = (cx._wdunLocks.get(hall.key) ?? 0) - Date.now();
    const myPile = !!cx._wildMine && cx._wildMine.dungeon === hall.key && cx._wildMine.until > Date.now();
    if (left > 0 && !myPile) { lockSay(left); return false; }
    cx._wdunInside = { h: hall.key, hereAt: Date.now() };
    return true;
  };
  /** I left the hall I stood in (walked out, unstuck, fell): the hub told, my hour's lock started here too. */
  const wdunLeft = (died = false) => {
    const h = cx._wdunInside?.h;
    if (!h) return;
    cx._wdunInside = null;
    cx._wdunLocks.set(h, Date.now() + WDUN_LOCK_MS);
    if (died) cx._wdunCrows.set(h, Date.now() + WILD_REMAINS_MS);
    socialLink()?.sendWdun?.({ k: died ? 'die' : 'out', h });
  };

  const WILD_LINE_HOLD_MS = 7000;

  return { wildMapMask, wildAtWire, wildOutdoors, giantNoticeFrame, wildGiantMarks, hallArrivalWatch, giantLeashFrame, wildGiantsFrame, wdunFrame, wildActiveNow, wildHallStand, wildHallSummaries, wildHallHere, wildDungeonIsOpenHere, wdKey, wildDungeonGate, wdunLeft, WILD_LINE_HOLD_MS };
}
