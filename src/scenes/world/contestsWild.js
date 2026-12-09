// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the Wild Zone's fight - the truce, the blows and spells sent, the health heard, the fallen and the seized, the bodies and their drops, the ghost, the rise and the zone's frame (the world.js split, WORLD-SPLIT section 3).
// makeContestsWild(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { ownWalkWaiting } from '../../systems/worldTick.js';
import { playerPainVoice, playPlayerVoice } from '../hostCombat.js';
import { flashPlayerDamage } from '../../ui/damageFlash.js';
import { nearestSafeLocationAnywhere } from '../../systems/deathRespawn.js';
import { QUICK_SAVE_NAME } from '../../systems/save/saveSlots.js';
import { dfuBlowWear, lowerCondition, isEquipped, unequipItem, wearableItem } from '../../systems/equip.js';
import { reportPlayerAttack } from '../../combat/formulas.js';
import { nativeToMapPoint } from '../../systems/map/mapWaypoints.js';
import { setPaceZoneCap, WILD_PACE_CAP } from '../../systems/travel/travelPace.js';
import { midScreenText as _wildMidText, setMidScreenText } from '../../ui/midScreenText.js';
import { ENEMY_HIT_VOLUME, hitSoundFor, PLAYER_HIT_VOLUME } from '../../systems/soundClips.js';
import { audio } from '../../systems/audio.js';
import { CAPSULE_HEIGHT } from '../../player/motor.js';
import { forcePlayerDeath, playerEntity } from '../../characters/playerEntity.js';
import { playerMeleeCanHit } from '../../combat/playerWeapon.js';
import { withoutFirmament } from '../../systems/firmamentPowers.js';
import { itemLongName } from '../../systems/item/itemInfo.js';
import { realmGoldAct } from '../../systems/realmSaves.js';
import { isCellRoom, WILD_DATA_MAX, WILD_ITEMS_MAX, WILD_REMAINS_MS } from '../../net/wire.js';
import { checkpointAllowed } from '../../systems/online/onlineCheckpoint.js';
import { isWildRegion, setWildDeath, setWildHere, WILD_DEATH_HOLD_S, WILD_NAME, WILD_TEXT, wildDeath, wildEnterText, wildHere, wildInside, wildMaskOf, wildNear, wildWalkIntoText, setWildMask, WILD_RINGS, wildMask, wildRingAt } from '../../systems/wild/wildZone.js';
import { wildChunks, wildRecord, wildSpawnSpot, wildTakeTook, wornOffer } from '../../systems/wild/wildDeath.js';
import { wildCartWord } from '../../systems/wild/wildCart.js';
import { readWildReceipt, WILD_FALL_GRACE_S } from '../../net/wild/wildReceipt.js';
import { WILD_REF, wildKin } from '../../net/wild/wildRef.js';
import { WILD_NO_STORE, WILD_PILE_ICON } from '../../net/wild/wildRemains.js';
import { keepMine, keptMine, markRemains, remainsMarkTick } from '../../systems/wild/wildRemainsWaypoint.js';
import { setLootMarksLive } from '../lootLines.js';
import { validLootList } from '../../systems/loot/loot.js';
import { duelAttackerOf, duelStandIn, duelSwingOf, duelWeaponOf, duelWearDamage, resolveDuelStrike } from '../../combat/duelCombat.js';
import { CRIMES, setCrimeCommitted } from '../../systems/court.js';
import { bloodHit } from '../../combat/blood/bloodDecals.js';
import { SIEGE_HIT as DUEL_REF_KIND } from '../../net/siege/siegeRef.js';
import { createSiegeHud } from '../../ui/siegeHud.js';
import { siegeCastClamp, siegeSpellNumbers } from '../../combat/siegeCombat.js';
import { noteFirstUse } from '../../systems/tutorials.js';
import { wildPvpOpen } from './pvpHold.js';

export function makeContestsWild(cx) {
  const { NO_BODIES, WILD_LINE_HOLD_MS, _crimeResponse, _isPlayerInTownStrict, _onlineWorldSession, _questRegionIndex, cam, campToWire, collider, droppedLoot, duelBody, duelMgr, duelWorldOf, exteriorFoes, giantLeashFrame, giantNoticeFrame, hallArrivalWatch, hccOn, hccRuntime, heightAt, hitEffects, makeInventoryWindow, maps, myGuildTag, onlineCheckpoint, peerName, player, playerTravelPixel, realmSession, seatOut, townTalk, tradeSay, wdKey, wdunFrame, wdunLeft, weaponRig, wildAccount, wildAtWire, wildGiantsFrame, wildOutdoors, worldQuickSave } = cx;

  const wildCan = () => wildPvpOpen() && !!cx.online?.wildOk && cx.online.status === 'open' && wildHere() && (wildOutdoors() || cx.modes?.mode === 'dungeon') && playerEntity.health > 0 && !cx.modes?.deathUp?.();   // PVPDUNGEON: players fight in the zone's dungeons too

  const wildFair = (peerId) => {
    if (!peerId || !wildPvpOpen() || !wildCan()) return false;   // held = the PvE-only arm, no player is fair
    if (wildKin({ party: !!cx.social?.isPartyPeer(peerId) || cx._wildTruce.holds(peerId, Date.now()), duel: duelMgr.live && duelMgr.opponent === peerId, guilds: [myGuildTag(), cx.online?.guildTagOf?.(peerId) ?? null] })) return false;
    return wildAtWire(duelWorldOf(peerId));
  };
  /** PARTY-TRUCE: the row a party's walk asks with when it ends in the zone or at its edge - the walk is the one door
   *  into it no journey's gate asks (wildJourney: "The Overworld map's journeys are walked, never asked"). */
  const wildWalkRow = (x, y) => { const m = wildMask(); return cx.online?.wildOk && m && wildNear(m, x, y) ? wildWalkIntoText() : null; };   // wildNear: inside, or within its band
  /** The fair players' bodies in this scene (peersNear's { id, feet, height }). */
  const wildBodiesNow = () => {
    if (!wildCan()) return NO_BODIES;
    const out = [];
    for (const b of cx.peersNear() ?? []) if (wildFair(b.id)) out.push(b);
    return out;
  };
  let _wildLastWeapon = null;   // INT9: the weapon of my last strike that left - the referee's word on it wears it

  let _zoneWatchAt = -Infinity;
  const zoneWatchCall = () => {
    const mode = cx.modes?.mode ?? 'exterior';
    const inTown = mode === 'interior' || (mode === 'exterior' && _isPlayerInTownStrict());
    if (!inTown || !wildHere()) return;
    const now = performance.now();
    if (now - _zoneWatchAt < 10_000) return;
    _zoneWatchAt = now;
    setCrimeCommitted(playerEntity, CRIMES.Assault);
    _crimeResponse();
    townTalk.say('The town watch has seen you strike - the guards are coming!');
  };
  /**
   * My blow on a fair player `to`, a swing or a shaft: rolled on my own sheet against the neutral stand-in (a siege's
   * way: the target's sheet is not mine to read), the number sent for the relay to referee (net/wild/wildRef.js clips
   * it to the weapon my look holds and the arms my token signs); a swing that rolled nothing is a miss, said here,
   * and the referee's word on one that landed comes back as `wildHpIn`. True when the swing was the zone's.
   */
  const wildStrikeOut = (to, by, weapon, swing, drawMs = 0, { off = false } = {}) => {
    if (!wildFair(to)) return false;
    const a = withoutFirmament(playerEntity, () => duelAttackerOf(playerEntity, weapon)), w = duelWeaponOf(weapon), sw = duelSwingOf(swing);
    const at = drawMs > 0 ? { at: Math.min(60000, Math.trunc(drawMs)) } : {};
    const r = resolveDuelStrike({ by, a, ...(w ? { w } : {}), ...(sw ? { sw } : {}), ...at, ...(off ? { off } : {}) }, duelStandIn());
    if (!(r.dmg > 0)) { reportPlayerAttack({ hit: false, damage: 0, critical: false, backstab: false, ineffective: false }); zoneWatchCall(); return true; }
    const n = cx.wildFight.blow(to, 'strike', { by, p: campToWire(player.feetAt()), d: Math.trunc(r.dmg), ...(w ? { w } : {}), ...(sw ? { sw } : {}), ...at });
    if (n) { _wildLastWeapon = weapon ?? null; zoneWatchCall(); }
    return !!n;
  };
  /** My harmful spell met a fair player (the cast engine's marks): INT9 - its harm counted on the neutral stand-in
   *  (combat/siegeCombat.js siegeSpellNumbers, a siege's way), to the referee as a cast (it clips, and bounds the rate). */
  const wildSpellOut = (peerId, sp) => {
    if (!wildFair(peerId)) return false;
    const { harm } = withoutFirmament(playerEntity, () => siegeSpellNumbers(sp, Math.max(1, Math.trunc(playerEntity.level || 1)), duelStandIn(), playerEntity));
    if (!(harm > 0)) return false;
    const n = cx.wildFight.blow(peerId, 'spell', { p: campToWire(player.feetAt()), d: siegeCastClamp(harm, false) });
    if (n) zoneWatchCall();
    return !!n;
  };
  /** The melee arm in the zone: the nearest fair body within a weapon's reach, in view and in sight (the duel's test). */
  const wildMeleeHit = (eye, inViewFn) => {
    let best = null, bestD = Infinity;
    for (const b of wildBodiesNow()) {
      const c = [b.feet[0], b.feet[1] + (b.height ?? CAPSULE_HEIGHT) / 2, b.feet[2]];
      const dx = c[0] - eye[0], dy = c[1] - eye[1], dz = c[2] - eye[2];
      const dist = Math.hypot(dx, dy, dz), l = dist || 1;
      const wall = collider.raycast(eye, [dx / l, dy / l, dz / l], dist);
      if (!playerMeleeCanHit(dist, !!inViewFn?.(c), !Number.isFinite(wall) || wall >= dist - 1e-3)) continue;
      if (dist < bestD) { bestD = dist; best = b.id; }
    }
    return best ? wildStrikeOut(best, 'melee', weaponRig.playerWeapon.strikingWeapon, weaponRig.playerWeapon.machine?.state, 0, { off: weaponRig.playerWeapon.offStrike }) : false;
  };
  /** The fair bodies as the arrows' targets (each marked a duel's: a shaft stops on it dealing nothing here, and the
   *  blow is the referee's - INT9), and as the cast engine's marks. */
  const wildArrowTargets = () => {
    const bodies = wildBodiesNow();
    return bodies.length ? bodies.map((b) => ({ feet: b.feet, ref: { duel: true, id: b.id, dead: false, ai: { feet: b.feet, height: b.height ?? CAPSULE_HEIGHT } } })) : NO_BODIES;
  };
  const wildSpellMarks = () => {
    const bodies = wildBodiesNow();
    return bodies.length ? bodies.map((b) => ({ ...b, name: peerName(b.id) ?? 'another player' })) : null;
  };
  // ── INT9: THE REFEREE'S WORD (net/wild/wildRef.js - the relay holds the zone's fights) ──
  /** THE ZONE'S HUD - the referee's vitality (the Royal Tourney's, never my save's health: that is the foes' alone), mine
   *  and my last foe's, on the battles' readout (ui/siegeHud.js, with nothing to leave) while the fight is fresh - the
   *  referee makes a fighter no player has struck for WILD_REF.mendMs whole again. */
  let _wildHud = null;
  let _wildVit = null;   // { mine: [hp, max] | null, foe: { id, hp, max } | null, at }
  const wildHudSay = () => {
    if (!_wildVit) { _wildHud?.hide(); return; }
    _wildHud ??= createSiegeHud(document);
    const f = _wildVit.foe, name = f ? (peerName(f.id) ?? 'another player') : '';
    _wildHud.update({ bar: [WILD_NAME, f ? `${name}: ${f.hp} / ${f.max}` : ''], sides: '', self: _wildVit.mine ? [`Your vitality: ${_wildVit.mine[0]} / ${_wildVit.mine[1]}`] : [], works: '', arms: null, card: null });
  };
  const wildHudFrame = () => { if (_wildVit && (Date.now() - _wildVit.at > WILD_REF.mendMs || !wildHere())) { _wildVit = null; wildHudSay(); } };
  /**
   * A blow or a cast landed (`wref` `hp`): the HUD's vitality; a blow of mine gives the HUD's number, and for a
   * strike the sound, the blood and my weapon's wear (FormulaHelper's DamageEquipment attacker half, on what the
   * referee let land, the duel's own); a blow on me gives its flash, its sound and my voice.
   */
  const wildHpIn = (g) => {
    const me = cx.online?.id ?? '';
    if (g.by !== me && g.to !== me) return;
    const foeId = g.by === me ? g.to : g.by;
    const mine = g.h.find((x) => x[0] === me), theirs = g.h.find((x) => x[0] === foeId);
    _wildVit = { mine: mine ? [mine[1], mine[2]] : (_wildVit?.mine ?? null), foe: theirs ? { id: foeId, hp: theirs[1], max: theirs[2] } : null, at: Date.now() };
    wildHudSay();
    if (g.by === me) {
      reportPlayerAttack({ hit: true, damage: g.d, critical: false, backstab: false, ineffective: false });
      const b = duelBody(g.to);
      if (g.r !== DUEL_REF_KIND.Spell && b) {
        audio.play3d(hitSoundFor(_wildLastWeapon), b.feet, ENEMY_HIT_VOLUME, { maxDistance: 16 });
        hitEffects.showBloodSplash(0, [b.feet[0], b.feet[1] + (b.height ?? CAPSULE_HEIGHT) / 2, b.feet[2]], null, bloodHit(g.d, { maxHealth: theirs?.[2] ?? 1 }, { fromPlayer: true, weapon: _wildLastWeapon }));
      }
      if (g.r !== DUEL_REF_KIND.Spell && _wildLastWeapon) {
        let wear = Math.trunc((10 * duelWearDamage(g.d, _wildLastWeapon, playerEntity) + 50) / 100);
        if (wear === 0 && Math.random() < 0.2) wear = 1;
        if (wear > 0) lowerCondition(_wildLastWeapon, dfuBlowWear(wear), playerEntity, (l) => townTalk.say(l));
      }
      return;
    }
    if (g.d > 0) {
      if (g.r !== DUEL_REF_KIND.Spell) audio.playOneShot(hitSoundFor(null), PLAYER_HIT_VOLUME);
      flashPlayerDamage(g.d);
      playPlayerVoice(audio, playerPainVoice(playerEntity, g.d));
    }
  };
  let _wildFell = null;           // my fall, the referee's word: { r, by, room, at }
  const _wildSeize = new Map();   // a fall I won, signed: r -> { rc, room, p, due, tries } - its drop the fallen's tab's first
  const _wildFellAt = new Map();  // AUDIT INT9: where a fall I won lay, in its room's frame, when the referee called it: r -> p
  /** A FALL (`wref` `fell`): mine - a death in the zone, the referee's word, whatever my save's health says; my foe's at my
   *  hand - its body's offer awaited under the fall's id, from the room that refereed it. */
  const wildFellIn = (g, room) => {
    const me = cx.online?.id ?? '';
    if (g.id === me) {
      _wildFell = { r: g.r, by: g.by, room, at: Date.now() };
      _wildVit = null; wildHudSay();
      // AUDIT INT9: THE REFEREE'S FALL IS A DEATH, whatever this machine would say - no guild's AvoidDeath, no withheld
      // blow, no save (the SetHealth(0) door turned it aside, and the fallen stood with a fall already called on it)
      forcePlayerDeath(playerEntity);
      return;
    }
    if (g.by !== me) return;
    cx.wildFight.fell(g.id, g.r, room);
    { const p = duelWorldOf(g.id); if (p) { _wildFellAt.set(g.r, p); if (_wildFellAt.size > 16) _wildFellAt.delete(_wildFellAt.keys().next().value); } }   // AUDIT INT9: the seizure lays the remains where the body fell
    if (_wildVit?.foe?.id === g.id) { _wildVit = null; wildHudSay(); }
  };
  /** A FALL SIGNED (`wref` `rc`, net/wild/wildReceipt.js): mine - my drop taken off my record against it, now; my foe's - theirs
   *  to carry first, mine to carry once WILD_FALL_GRACE_S has gone by with no remains of theirs in the room. */
  const wildRcIn = (g, room) => {
    const c = readWildReceipt(g.rc), me = cx.social?.acct ?? null;
    if (!c || c.r !== g.r || !me) return;
    if (c.f === me) { wildTakeDrop(g.rc, room); return; }
    if (c.k !== me || _wildSeize.has(c.r)) return;
    _wildSeize.set(c.r, { rc: g.rc, room, p: _wildFellAt.get(c.r) ?? null, due: Date.now() + (WILD_FALL_GRACE_S + 5) * 1000, tries: 0 });
    if (_wildSeize.size > 16) _wildSeize.delete(_wildSeize.keys().next().value);
  };
  const wildRefIn = (g, room) => {
    if (g.k === 'hp') wildHpIn(g);
    else if (g.k === 'fell') wildFellIn(g, room);
    else if (g.k === 'rc') wildRcIn(g, room);
  };

  // ── A BODY'S ONE PIECE (the killer's side) ──
  /** My victims' bodies I may take from: peer -> { pile, minted, name } - an unseen pile under their body in the
   *  street's pool, opened in choose-one (the pack's own reward mode, on either skin). */
  const _wildBodies = new Map();
  const wildBodyGone = (peer) => { const b = _wildBodies.get(peer); if (b) { droppedLoot.removePile(b.pile); _wildBodies.delete(peer); } };
  const wildBodyArrived = (from, body) => {
    wildBodyGone(from);
    cx.remotePlayers?.holdCorpse?.(from, WILD_DEATH_HOLD_S * 1000);   // "the body ... disappears in 2 minutes"
    // Each record is minted alone, its place in the offer kept: a record the law refused shifted every later one, and
    // the pick named another piece. And a worn offer holds what can be worn (systems/wild/wildDropLaw.js wornOffer:
    // the fallen's worn pieces alone): a coin pile in one went through the window's gold arm, which pays the purse
    // and answers before the choice, so a modified client's offer paid its killer up to a million gold and was never
    // chosen.
    const minted = (Array.isArray(body.items) ? body.items : []).map((it) => { const r = validLootList([it])?.[0] ?? null; return r && wearableItem(r) ? r : null; });
    const items = minted.filter(Boolean);
    if (!items.length || !wildOutdoors()) return;
    const mark = cx.remotePlayers?.corpseMarks?.(cx.onlineToScene)?.find((c) => c.id === from) ?? null;
    if (!mark) return;
    const name = peerName(from) ?? 'Another player';
    const pile = droppedLoot.seedPile(items, mark.feet, WILD_PILE_ICON, null, null, { unsaved: true, drawn: false, owner: 'wild' });
    pile.noStore = WILD_NO_STORE; pile.wildBody = from; pile.label = `${name}'s body`;
    _wildBodies.set(from, { pile, minted, name });
    tradeSay(`${name} has fallen by your hand - search their body to take one piece of their gear.`);
  };
  /** The body pressed: the pack in choose-one over its worn pieces - "players can choose 1 item of the equipped ones". */
  const openWildBody = (pile) => {
    const peer = pile.wildBody, b = _wildBodies.get(peer);
    if (!b || !cx.wildFight.body(peer)) { wildBodyGone(peer); townTalk.say(WILD_TEXT.gone); return; }
    const w = makeInventoryWindow({ chooseOne: { items: pile.items, title: `${b.name} - choose one`, onChoose: (taken) => wildBodyChosen(peer, taken) } });
    if (w) townTalk.showOverlay(w);
  };
  /**
   * The choice made: what the window put in my pack goes straight back out, and the pick goes to the relay, which
   * signs the fall with it; the service takes that piece off the fallen's record, and it reaches me from their
   * remains (net/wild/wildRemains.js asks for it the moment the room says them).
   */
  const wildBodyChosen = (peer, taken) => {
    const b = _wildBodies.get(peer);
    const list = playerEntity.items ?? [];
    const at = taken ? list.indexOf(taken) : -1;
    if (at >= 0) { if (isEquipped(taken)) unequipItem(playerEntity, taken); list.splice(at, 1); }
    const i = b && taken ? b.minted.indexOf(taken) : -1;
    wildBodyGone(peer);
    if (i < 0 || !cx.wildFight.pick(peer, i)) { townTalk.say(WILD_TEXT.gone); return; }
    townTalk.say(WILD_TEXT.chosen(b.name, itemLongName(taken)));
  };

  const WILD_GHOST_HOLD_MS = 15_000;

  let _wildBody = null;    // where my body lies: { p, room, dungeon, px } - read at the death, for the deposit that follows
  // (FIELD BUGS): kept on the device for the character that fell, and read back once - a game that
  // crashed or closed inside the remains' ten minutes knows them again (systems/wild/wildRemainsWaypoint.js)
  const wildWho = () => (realmSession?.id != null ? `realm:${realmSession.id}` : playerEntity?.name ? `name:${playerEntity.name}` : null);
  let _wildMineRead = false;
  /** THE ZONE'S DEATH CHECKPOINT. A dead character is never the realm's save (realmCheckpoint), and a death in the zone
   *  takes things out of the pack that the room then holds for anyone - so a game closed on the death screen must not
   *  come back with them (a copy in the pack and on the ground). The character is saved AS IT WILL RISE: one health,
   *  where it fell, without what it dropped. Answers whether a save was handed over. */
  const wildDeathCheckpoint = () => {
    const allowed = checkpointAllowed({ online: !!cx.online, spawned: cx.playerSpawned, seatOut: seatOut(), duel: !!duelMgr?.duel, walkWaiting: ownWalkWaiting(playerEntity) });   // the periodic checkpoint's own gate
    if (!allowed) return false;
    const hp = playerEntity.health;
    if (!(hp > 0)) playerEntity.health = 1;
    try {
      cx._checkpointAt = performance.now();
      if (realmSession) {
        if (realmSession.lost) return false;
        return !!(cx.modes ? cx.modes?.quickSaveNow(QUICK_SAVE_NAME, { quiet: true }) : worldQuickSave(QUICK_SAVE_NAME, { quiet: true }));
      }
      return onlineCheckpoint();
    } catch (e) { console.error('[wild] the death checkpoint failed', e); return false; } finally { playerEntity.health = hp; }
  };
  const _wildTaking = new Set();   // the falls whose drop this tab has asked for (a receipt said twice is one act)
  /**
   * INT9: MY DROP, TAKEN OFF MY RECORD BY THE ACCOUNT SERVICE (server-account/src/wild.js) - against the fall the relay
   * signed (`rc`), or none (a death to a foe: my tab's nonce). The record's own act (systems/realmSaves.js realmGoldAct):
   * checkpointed as it will rise, the service asked - naming the room my remains will lie in - and on its answer EXACTLY
   * WHAT IT TOOK taken out of my pack (systems/wild/wildDropLaw.js wildTakeTook - AUDIT INT9: this game ran the law again
   * without the ledger's word, and took what the service kept), the room given the service's records on its order
   * (wildDeposit). The answer is needed: a landed act whose answer was lost ends the session, and the join reads the record.
   */
  const wildTakeDrop = (rc, room) => {
    const c = rc ? readWildReceipt(rc) : null;
    const nonce = c ? null : [...globalThis.crypto.getRandomValues(new Uint8Array(8))].map((x) => x.toString(16).padStart(2, '0')).join('');
    const key = c ? c.r : nonce;
    const body = _wildBody;
    const lay = room ?? body?.room ?? null;
    if (!realmSession || realmSession.lost || !lay || _wildTaking.has(key)) return;
    _wildTaking.add(key);
    if (_wildTaking.size > 32) _wildTaking.delete(_wildTaking.values().next().value);
    realmGoldAct({
      session: realmSession,
      checkpoint: () => wildDeathCheckpoint(),
      needsAnswer: true,
      call: (at) => wildAccount.fall({ ...(c ? { receipt: rc } : { n: nonce }), realm: at, room: lay, ...(cx.online?.wildCollectAt?.(lay) ? { collect: 1 } : {}), ...wildCartWord(hccOn(), hccRuntime.getSaveData(), wildMaskOf(maps)) }),   // NGC : my killer's piece into escrow where its room signs the collect; CART-AWAY (Nerd-Garden-Co): my wagon's word - parked off the zone, stabled or none, the cart keeps its cargo (systems/wild/wildCart.js)
      apply: (a) => wildDropTaken(a?.data ?? null, body, lay),
    }).catch((e) => console.warn('[wild] the drop failed', e?.message ?? e));
  };
  /** The service's answer to my drop: what it took off my record goes out of my pack (a worn piece unequipped), the death
   *  screen says what fell - or, risen since, a line says it - and the records go to the room on the service's order. */
  const wildDropTaken = (d, body, room) => {
    if (!d) return;
    const out = wildTakeTook(playerEntity, d.took, d.gold, (it) => { if (isEquipped(it)) unequipItem(playerEntity, it); });
    const n = Array.isArray(d.items) ? d.items.length : 0;
    const dd = wildDeath();
    const claimed = d.wi === 0 && out.length && d.took?.[0] ? itemLongName(out[0]) : null;
    // NGC (the two-phase handoff): the piece my killer claimed is in the service's escrow until they collect it
    const held = d.wi === 0 && !!d.escrow?.r;
    if (dd) setWildDeath({ killer: dd.killer, dropped: d.order ? n : 0, claimed, held });
    else if (out.length || d.gold?.purse || d.gold?.cart) townTalk.say(WILD_TEXT.dropLate);   // AUDIT INT9: a receipt that found me risen
    if (held) cx.wildEscrow.held(d.escrow, { killer: dd?.killer ?? null, name: claimed });
    if (d.order && n && body) wildDeposit({ r: d.r, items: d.items, o: d.order, p: body.p, room, mine: body });
  };

  const wildDeposit = (dep) => {
    if (cx._wildDeposits.some((x) => x.r === dep.r)) return;
    // AUDIT INT9: chunked by their bytes too - each frame and its order inside the wire's bound
    const room = WILD_DATA_MAX - JSON.stringify({ k: 'fall', r: dep.r, p: dep.p, items: [], last: 0, o: dep.o }).length - 16;
    cx._wildDeposits.push({ ...dep, chunks: wildChunks(dep.items, WILD_ITEMS_MAX, room), k: 0, at: Date.now() });
  };
  const wildDepositFrame = () => {
    for (const dep of [...cx._wildDeposits]) {
      while (dep.k < dep.chunks.length && cx.online?.sendWild({ k: 'fall', r: dep.r, p: dep.p, items: dep.chunks[dep.k], last: dep.k === dep.chunks.length - 1 ? 1 : 0, o: dep.o }, { room: dep.room })) {
        if (dep.k === 0 && dep.mine) wildMineLies(dep);
        dep.k++;
      }
      if (dep.k >= dep.chunks.length || Date.now() - dep.at > 50_000) {
        cx._wildDeposits.splice(cx._wildDeposits.indexOf(dep), 1);
        if (dep.mine && cx._wildGhostEndAt != null) cx._wildGhostEndAt = Math.min(cx._wildGhostEndAt, Date.now());   // AUDIT INT9: a hall's or a building's ghost lingers no longer
      }
    }
  };
  /** My remains lie: the world map's mark, kept on the device (WILD-KEEP), and a followed flag where they lie
   *  (WILD-WAYPOINT - the street's point, or a building's or a dungeon's door). */
  const wildMineLies = (dep) => {
    const b = dep.mine;
    cx._wildMine = { r: dep.r, room: dep.room, p: dep.p, until: Date.now() + WILD_REMAINS_MS, dungeon: b.dungeon };   // PVPDUNGEONS: a death underground locks the hall for the hour; my pile's life is the key back in
    keepMine(cx._wildMine, wildWho());
    const at = isCellRoom(dep.room) ? nativeToMapPoint(dep.p[0], dep.p[2]) : (b.px ? { mx: b.px.x + 0.5, my: b.px.y + 0.5 } : null);
    if (at) markRemains({ mx: at.mx, my: at.my, until: cx._wildMine.until, r: dep.r });
  };
  /** A FALL I WON whose fallen let the grace go by with no remains in the room: its drop taken by me, a SEIZURE (the
   *  service moves their record where it stands), and deposited where they fell. */
  const wildSeizeFrame = () => {
    const now = Date.now();
    for (const [r, s] of [..._wildSeize]) {
      if (now < s.due) continue;
      _wildSeize.delete(r);
      if (cx.wildRemains.has(r)) continue;   // their tab took it: its remains stand (or stood)
      const p = s.p ?? campToWire(player.feetAt());   // AUDIT INT9: where the body fell, in its room's frame
      wildAccount.fall({ receipt: s.rc, room: s.room, ...(cx.online?.wildCollectAt?.(s.room) ? { collect: 1 } : {}) }).then((a) => {   // NGC : my piece in escrow where the room signs my collect
        const d = a?.ok ? a.data : null;
        if (d?.order && Array.isArray(d.items) && d.items.length) { wildDeposit({ r: d.r, items: d.items, o: d.order, p, room: s.room, mine: null }); return; }
        // AUDIT INT9: a word that says nothing of the fall (offline, the service's own error, the rate, a record that moved
        // under the seizure) is asked again, a few times
        if (['offline', 'server', 'rate', 'seq', 'no-session'].includes(a?.error) && s.tries < 3) _wildSeize.set(r, { ...s, due: Date.now() + 5_000 * (s.tries + 1), tries: s.tries + 1 });
      }).catch(() => { /* the fallen's own tab, or nobody: the receipt's hour is theirs */ });
    }
  };
  /**
   * The first dead frame in the zone (onlineFrame's dead branch, the room still mine): at another player's hand (the
   * referee's word, `_wildFell`) my worn pieces are shown to my killer and the drop waits on the fall the relay
   * signs; to a foe, my drop is taken off my record now. Either way my socket stays in the room while my body lies,
   * so the deposit and the receipt reach it. Answers whether the death was the zone's.
   */
  const wildDeathBegin = () => {
    if (!wildHere() || !cx.online?.wildOk || cx.online.status !== 'open' || !cx.online.room || !cx._deadMark) return false;
    const fell = _wildFell && Date.now() - _wildFell.at < 15_000 ? _wildFell : null;
    _wildBody = { p: [cx._deadMark.x, cx._deadMark.y, cx._deadMark.z], room: cx.online.room, dungeon: cx.modes?.mode === 'dungeon' ? (cx._wdunInside?.h ?? wdKey()) : null, px: playerTravelPixel() };
    // A death in a hall always locks it and sets the crows over it, whether or not the pack had anything to drop (the
    // crows must show circling the dungeon where the player died on the zone map).
    if (cx.modes?.mode === 'dungeon' && cx._wdunInside) wdunLeft(true);
    setWildDeath({ killer: fell ? (peerName(fell.by) ?? 'Another player') : null, dropped: 0 });
    _wildVit = null; wildHudSay();   // AUDIT INT9: the readout goes with the life
    cx._wildGhost = true;
    // AUDIT INT9: a cell keeps my body's socket while it lies; a hall's or a building's room keeps it only until my deposit
    // has gone (its fall is signed at once), or a moment - a ghost there held the room's world as its host
    cx._wildGhostEndAt = isCellRoom(cx.online.room) ? null : Date.now() + WILD_GHOST_HOLD_MS;
    if (fell) {
      const worn = isCellRoom(cx.online.room) ? wornOffer(playerEntity.items) : [];
      if (worn.length) cx.wildFight.offerWorn(fell.by, fell.r, worn.map(wildRecord));
    } else wildTakeDrop(null, cx.online.room);
    return true;
  };
  /** My body is gone (the rise, a party mate's Resurrect, the game left): the cell let go. */
  const wildGhostEnd = () => {
    setWildDeath(null);
    _wildFell = null;
    wildGhostLeave();
  };
  /** The ghost's socket let go - its room left, the dead stay dead. */
  const wildGhostLeave = () => {
    cx._wildGhostEndAt = null;
    if (!cx._wildGhost) return;
    cx._wildGhost = false;
    if (cx.online?.room) { cx.online.leave(); exteriorFoes.clearPuppets(); cx.modes?.clearOwnPuppets?.(); cx._foesRoom = null; }
  };
  /**
   * The rise out of the zone: the nearest town or temple outside the zone, never the mountains' own, where the next
   * fight waits. A player who respawns in a town near the zone brings the cart with them.
   */
  const wildRiseSite = (px, inDungeon = false) => {
    const m = wildMaskOf(maps);
    // A death in a hall rises in the town nearest the hall, in the mountains too, so the way back to the remains is a
    // run, not a journey (dying in a dungeon respawns you in the city near the dungeon).
    if (inDungeon && m && wildInside(m, px.x, px.y)) {
      const near = nearestSafeLocationAnywhere(maps, px, (hit) => hit.kind === 'city');
      if (near) return near;
    }
    return nearestSafeLocationAnywhere(maps, px, (hit) => (hit.kind === 'city' || hit.kind === 'temple') && !(m && wildNear(m, hit.mapPixel.x, hit.mapPixel.y)));
  };
  /** "make sure it doesnt stuck the player when he spawns and other players": stood clear of every other body here and
   *  facing open ground for the team that follows (wildDeath.js wildSpawnSpot) - after the arrival, before the team
   *  is placed behind the player. */
  const wildClearSpawn = () => {
    const bodies = (cx.peersNear() ?? []).map((b) => b.feet);
    const eye = (pos) => [pos[0], pos[1] + 1, pos[2]];
    const clear = (pos, yaw) => {
      const back = [-Math.sin(yaw), 0, -Math.cos(yaw)];   // the horse and the wagon stand behind the player
      const hit = collider.raycast(eye(pos), back, 7);
      return !Number.isFinite(hit) || hit >= 7;
    };
    const spot = wildSpawnSpot(player.feetAt(), { bodies, clear, yaw: cam.yaw });
    if (spot.pos[0] !== player.feetAt()[0] || spot.pos[2] !== player.feetAt()[2]) {
      const y = heightAt(spot.pos[0], spot.pos[2]);
      player.spawn(spot.pos[0], (Number.isFinite(y) ? y : spot.pos[1]) + 0.15, spot.pos[2]);
    }
    cam.yaw = spot.yaw; cam.pos = player.eyeAt();
  };

  // ── THE ZONE'S FRAME ──
  let _wildWas = false;
  let _wildRingWas = 0;   // the ring last said

  /** Every frame (onlineFrame, the dead's too): the zone under my feet and its crossing said, the fights' clocks, my
   *  victims' bodies, the room's remains in this host's pool, my remains' time. */
  const wildFrame = () => {
    if (!wildMask() && maps) setWildMask(wildMaskOf(maps));
    try { wdunFrame(); } catch (e) { console.warn('[wdun]', e?.message ?? e); }   // PVPDUNGEONS: the hub's word, the heartbeat, the day's halls
    const here = _onlineWorldSession() && !!cx.online?.wildOk && isWildRegion(_questRegionIndex()) && cx.playerSpawned && (() => { const px = playerTravelPixel(); return !!px && wildRingAt(px.x, px.y) > 0; })();   // the cut zone, not the whole region
    if (false) void 0;   // the rings' mask, for the hosts with no map of their own
    if (cx._wildTruce.frame(cx.social?.partyPeers?.() ?? new Set(), Date.now()).length && here) townTalk.say(WILD_TEXT.truce);   // PARTY-TRUCE
    if (playerEntity.health > 0 && !cx.modes?.deathUp?.()) {
      // the ring under my feet (a building's or a dungeon's: its door's pixel) - 1 the outer, 4 the heart
      let ring = 0;
      if (here) { const px = playerTravelPixel(); ring = wildRingAt(px.x, px.y) || WILD_RINGS; }
      setWildHere(here, ring);
      if (here !== _wildWas) {
        _wildWas = here;
        _wildRingWas = ring;
        const line = here ? `${wildEnterText()} ${WILD_TEXT.ring(ring)}` : WILD_TEXT.leave;
        if (here) noteFirstUse('wild-zone');   // TUT1: the first step into the open zone
        setMidScreenText(line);
        townTalk.say(line);
        cx._wildLineHold = { line, until: Date.now() + WILD_LINE_HOLD_MS };
      } else if (here && ring !== _wildRingWas) {
        const deeper = ring > _wildRingWas;
        _wildRingWas = ring;
        setMidScreenText(WILD_TEXT.ringCross(ring, deeper));
        townTalk.say(WILD_TEXT.ringCross(ring, deeper));
        cx._wildLineHold = { line: WILD_TEXT.ringCross(ring, deeper), until: Date.now() + WILD_LINE_HOLD_MS };
      }
    }
    // The zone's warning message stayed up for only a fraction of a second: the label counts game seconds
    // (ui/midScreenText.js tick, at the time scale), and the zone is crossed at a journey's pace, so at 20x its 1.5 s
    // were 75 ms. The crossing's line is held for WILD_LINE_HOLD_MS of real time: put back whenever the label has
    // gone blank (a later message of its own still shows, and the line after it).
    if (cx._wildLineHold) {
      if (Date.now() > cx._wildLineHold.until) cx._wildLineHold = null;
      else if (!_wildMidText.text) setMidScreenText(cx._wildLineHold.line);
    }
    setPaceZoneCap(wildHere() ? WILD_PACE_CAP : null);   // WILD3: "max 20x in the wilds and 40x on the roads"
    cx.wildStrangersFrame();
    try { wildGiantsFrame(); } catch (e) { console.warn('[giants]', e?.message ?? e); }   // ZONE-GIANTS
    try { giantLeashFrame(); } catch (e) { console.warn('[giants] leash', e?.message ?? e); }   // GIANT-LEASH
    try { hallArrivalWatch(); } catch (e) { console.warn('[halls] arrival', e?.message ?? e); }   // HALL-ARRIVE2
    try { giantNoticeFrame(); } catch (e) { console.warn('[giants] notice', e?.message ?? e); }   // GIANT-FALL
    cx.wildFight.tick();
    for (const peer of [..._wildBodies.keys()]) if (!cx.wildFight.body(peer)) wildBodyGone(peer);
    cx.online?.setWildZone?.(wildCan() ? 1 : 0);   // INT9: my word on the zone, for its referee - standing in it, alive, where it fights
    wildDepositFrame(); wildSeizeFrame(); wildHudFrame();   // INT9: a drop's deposit, a fall to seize, the referee's readout
    cx.wildEscrow.frame();   // NGC (the two-phase handoff): my piece in escrow asked back, my collect carried
    cx.wildRemains.setRooms(cx.online?.status === 'open' ? cx.online.heldRooms() : []);   // my room and the halo's
    cx.wildRemains.setPool(wildOutdoors() ? droppedLoot : (cx.modes?.droppedPool?.() ?? null));
    cx.wildRemains.tick();
    setLootMarksLive(cx.wildRemains.hasMine());   // my remains' red line stands with the rarity row off too
    if (!_wildMineRead) { _wildMineRead = true; cx._wildMine ??= keptMine(Date.now(), wildWho()); }   // back from a crash or a close
    if (cx._wildMine && Date.now() > cx._wildMine.until) { cx._wildMine = null; keepMine(null); }
    remainsMarkTick(Date.now());   // the flag goes with its remains' time
  };

  return { wildCan, wildFair, wildWalkRow, wildBodiesNow, wildStrikeOut, wildSpellOut, wildMeleeHit, wildArrowTargets, wildSpellMarks, wildRefIn, wildBodyArrived, openWildBody, wildDeathBegin, wildGhostEnd, wildGhostLeave, wildRiseSite, wildClearSpawn, wildFrame };
}
