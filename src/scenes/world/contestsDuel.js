// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the duels and the sieges - the wedding asked, the blows and spells sent and taken, the spectators' seats, the duel's ring heard, its end and its profile's button (the world.js split, WORLD-SPLIT section 3).
// makeContestsDuel(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { playerPainVoice, playPlayerVoice } from '../hostCombat.js';
import { flashPlayerDamage } from '../../ui/damageFlash.js';
import { markFoeStruck } from '../../ui/hud/hudFoeTarget.js';
import { dfuBlowWear, lowerCondition } from '../../systems/equip.js';
import { reportPlayerAttack } from '../../combat/formulas.js';
import { ENEMY_HIT_VOLUME, hitSoundFor, PLAYER_HIT_VOLUME } from '../../systems/soundClips.js';
import { legacyOn } from '../../systems/legacy/settings.js';
import { audio } from '../../systems/audio.js';
import { CAPSULE_HEIGHT } from '../../player/motor.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { playerMeleeCanHit } from '../../combat/playerWeapon.js';
import { withoutFirmament } from '../../systems/firmamentPowers.js';
import { realmUnions } from '../../systems/realmSaves.js';
import { composeLook } from '../../net/remotePlayers.js';
import { YesNoBoxWindow } from '../../ui/yesNoBox.js';
import { TRY_AGAIN_TEXT } from '../../ui/socialPanel.js';
import { profileDuelLine, profileGateLine, profileRaidLine, profileRenown, profileSdLine, profileSerpentLine } from '../../ui/profileWindow.js';
import { DUEL_RANGE_M } from '../../net/duel/duelSession.js';
import { wedMineText, wedWhyText } from '../../net/wedSession.js';
import { houseLine } from '../../net/houseLaw.js';
import { duelAttackerOf, duelStandIn, duelSwingOf, duelWeaponOf, duelWearDamage, resolveDuelStrike } from '../../combat/duelCombat.js';
import { bloodHit } from '../../combat/blood/bloodDecals.js';
import { SIEGE_HIT as DUEL_REF_KIND, SIEGE_GATEHOUSE, SIEGE_RAM, SIEGE_REACH, SIEGE_UNITS_PER_M, SIEGE_WORK_IDS } from '../../net/siege/siegeRef.js';
import { createSiegeHud } from '../../ui/siegeHud.js';
import { SIEGE_SPELL_BARRED_TEXT, siegeBlowKind, siegeCastClamp, siegeSpellBarred, siegeSpellNumbers } from '../../combat/siegeCombat.js';
import { realmIoNow } from './realmIo.js';
import { challengeRowHidden } from './pvpHold.js';

export function makeContestsDuel(cx) {
  const { _duelSent, campToScene, campToWire, collider, duelBody, duelBodyIn, duelCan, duelMgr, duelNear, hitEffects, legacyRealmLine, peerName, player, realmSession, townTalk, tradeSay, weaponRig } = cx;

  // AUDIT LEGACY III W3: and never while lying dead - an Enduring death in the temple, its rise still to come, wed (the
  // duel's own law, duelCan's 'dead'; a wedding has no word of its own for it, so 'busy')
  // FIELD BUGS (a player: two Enduring or two Bloodlines characters "cannot seem to marry each other" - the
  // button grey everywhere): wedRefusal answers NULL when the one played may wed, and `?? 'house'` read that null as
  // no house - every character refused, at every temple, and every proposal and answer with it. 'house' only for no host.
  const wedCan = () => (playerEntity.health <= 0 || cx.modes?.deathUp?.() ? 'busy'
    : cx.online?.status === 'open' && cx.online.wedOk ? (cx.legacyHost ? cx.legacyHost.wedRefusal() : 'house') : 'busy');
  /** The proposal at me on the town's Yes/No box (the window it stands for, so a proposal taken back closes it). */
  let _wedBox = null;
  let _wedBoxPeer = null;
  const wedAsk = (peerId) => {
    // under another window: the card's button answers it - the street's, AUDIT LEGACY III W3: or the building's own (the
    // temple's pause, its death, its windows - `modes.overlayHeld`), as a notice waits (showNotice)
    if ((townTalk.overlayActive && !townTalk.overlayDone) || (cx.modes?.overlayHeld ?? false) || (cx.modes?.deathUp?.() ?? false)) return false;
    const p = cx.online?.peers.get(peerId);
    const house = p?.house ? houseLine(p.house) : null;
    _wedBoxPeer = peerId;
    _wedBox = new YesNoBoxWindow({
      rows: [`${peerName(peerId) ?? 'Someone'}${house ? `, ${house},` : ''} asks for your hand,`, 'here before the gods. Be wed?'],
      onYes: () => { _wedBox = null; _wedBoxPeer = null; cx.wedMgr.accept(peerId).then((r) => { if (!r.ok && r.why === 'gone') tradeSay('That proposal no longer stands.'); }); },
      onNo: () => { _wedBox = null; _wedBoxPeer = null; cx.wedMgr.decline(peerId); },
    });
    townTalk.showOverlay(_wedBox);
    return true;
  };
  const wedUnask = (peerId) => {
    if (_wedBoxPeer !== peerId || !_wedBox) return;
    townTalk.closeOverlay(_wedBox);
    _wedBox = null; _wedBoxPeer = null;
  };

  /** The Inspect card's Propose button, as the law says it now - shown only to a realm character playing a house. */
  const wedButtonFor = (peerId) => {
    if (!cx.online || !peerId || !realmSession || !legacyOn()) return null;
    const label = 'Propose marriage';
    if (!cx.online.wedOk) return { label, enabled: false, why: 'The server cannot carry a wedding yet.' };
    const st = cx.wedMgr.stateFor(peerId);
    if (st === 'incoming') return { label: 'Answer their proposal', enabled: true };
    if (st === 'outgoing') return { label: 'Proposal sent', enabled: false, why: 'Waiting for their answer.' };
    if (st === 'waiting') return { label: 'Before the altar', enabled: false, why: 'The temple\'s book is being written.' };
    if (st === 'busy') return { label, enabled: false, why: 'Another proposal stands.' };
    const no = wedCan();
    if (no) return { label, enabled: false, why: wedMineText(no) };
    if (!cx.online.peers.get(peerId)?.house) return { label, enabled: false, why: wedWhyText('house') };
    if (!cx.online.reachesPeer(peerId)) return { label, enabled: false, why: 'No link to them.' };
    return { label, enabled: true };
  };
  /** The card's press: their proposal answered on its box, or mine sent - the law asked again first. */
  const wedPropose = (peerId) => {
    if (cx.wedMgr.stateFor(peerId) === 'incoming') { cx.profileWin?.hide(); if (!wedAsk(peerId)) tradeSay('Close the window you have open, then answer.'); return; }
    const r = cx.wedMgr.request(peerId);
    if (!r.ok) tradeSay(r.why === 'link' ? TRY_AGAIN_TEXT : r.why === 'sent' ? 'Your proposal stands - wait for their answer.' : wedMineText(r.why));
    repaintDuelProfile();
  };

  let _unionsAt = -Infinity;
  let _unionsAsking = false;
  const legacyUnionsRead = () => {
    if (!cx._bootLoaded || !legacyRealmLine || !realmSession || realmSession.lost || _unionsAsking) return;   // the house stands first (afterBoot)
    _unionsAsking = true;
    _unionsAt = performance.now();
    realmUnions(realmIoNow()).then((r) => { if (r.ok) cx.legacyHost?.unionsHeard(r.unions); }).catch(() => {}).finally(() => { _unionsAsking = false; });
  };
  /** The wedding's frame: the handshake's clock, a proposal with a player whose row is gone dropped, the unions read. */
  const wedFrame = () => {
    cx.wedMgr.tick();
    for (const p of cx.wedMgr.peers()) if (!cx.online?.reachesPeer(p)) cx.wedMgr.gone(p);
    if (performance.now() - _unionsAt > cx.UNIONS_READ_MS) legacyUnionsRead();
  };
  /** INT8: THE DUEL'S HUD - the referee's vitality (net/duel/duelRef.js: the Royal Tourney's, never my save's health), mine
   *  over theirs, drawn on the battles' readout (ui/siegeHud.js) for the duel's life; its Leave is my yield. */
  let _duelHud = null;
  const duelHudSay = (d) => {
    if (!d) { _duelHud?.hide(); return; }
    _duelHud ??= createSiegeHud(document, { onLeave: () => duelMgr.yieldDuel() });
    const me = cx.online?.id ?? '', h = d.h ?? [];
    const mine = h.find((x) => x[0] === me), theirs = h.find((x) => x[0] !== me);
    const name = peerName(d.peer) ?? 'your opponent';
    _duelHud.update({ bar: [`Duel with ${name}`, theirs ? `${name}: ${theirs[1]} / ${theirs[2]}` : 'The referee sets the bout...'], sides: '', self: mine ? [`Your vitality: ${mine[1]} / ${mine[2]}`] : [], works: '', arms: null, card: null });
  };
  /**
   * The attacker: my blow out, rolled on my own sheet against the neutral stand-in (a body of my own sheet cancelled
   * every attribute I brought and charged me for my own luck; the target's sheet is not mine to read), the number
   * sent for the relay to referee (net/duel/duelRef.js clips it to the weapon my look holds and the arms my token
   * signs). A swing that rolled nothing is a miss, said here; the referee's word on one that landed comes back as
   * `duelHpIn`.
   */
  const duelStrikeOut = (by, weapon, swing, drawMs = 0, to = null, { off = false } = {}) => {   // (AUDIT): `off` - the striking rig's off-hand blow
    if (!duelMgr.fighting) return siegeStrikeOut(to, by, weapon, swing, drawMs, { off });   // AUDIT-SEATS G5: outside a duel, my shaft on a battle's foe (`to`)
    const a = withoutFirmament(playerEntity, () => duelAttackerOf(playerEntity, weapon)), w = duelWeaponOf(weapon), sw = duelSwingOf(swing);
    const at = drawMs > 0 ? { at: Math.min(60000, Math.trunc(drawMs)) } : {};
    const r = resolveDuelStrike({ by, a, ...(w ? { w } : {}), ...(sw ? { sw } : {}), ...at, ...(off ? { off } : {}) }, duelStandIn());
    if (!(r.dmg > 0)) { reportPlayerAttack({ hit: false, damage: 0, critical: false, backstab: false, ineffective: false }); return true; }
    const n = duelMgr.blow('strike', { by, p: campToWire(player.feetAt()), d: Math.trunc(r.dmg), ...(w ? { w } : {}), ...(sw ? { sw } : {}), ...at });
    if (n) { _duelSent.set(n, { kind: 'strike', weapon }); cx._duelLastWeapon = weapon ?? null; if (_duelSent.size > 64) _duelSent.delete(_duelSent.keys().next().value); }
    return !!n;
  };
  /** My spell reached my opponent (the cast engine's duel marks, scenes/hostMagic.js): INT8 - its harm counted on the
   *  neutral stand-in (combat/siegeCombat.js siegeSpellNumbers, a siege's way - AUDIT C&C H5), to the referee as a cast. */
  const duelSpellOut = (peerId, sp) => {
    if (!duelMgr.fighting) return siegeSpellOut(peerId, sp);   // AUDIT-SEATS G5: outside a duel, my spell on a siege's foe
    if (peerId !== duelMgr.opponent) return false;
    const { harm } = withoutFirmament(playerEntity, () => siegeSpellNumbers(sp, Math.max(1, Math.trunc(playerEntity.level || 1)), duelStandIn(), playerEntity));
    if (!(harm > 0)) return false;
    const n = duelMgr.blow('spell', { p: campToWire(player.feetAt()), d: siegeCastClamp(harm, false) });
    if (n) { _duelSent.set(n, { kind: 'spell', weapon: null }); if (_duelSent.size > 64) _duelSent.delete(_duelSent.keys().next().value); }
    return !!n;
  };
  /** The melee arm, offered my swing BEFORE the ladder's pools: my opponent's capsule within a weapon's reach, in view
   *  and in sight - the foes' own test (exteriorFoes.js resolvePlayerHit's canSee). True when the strike left. */
  const duelMeleeHit = (eye, inViewFn) => {
    if (!duelMgr.fighting) return siegeMeleeHit(eye, inViewFn);   // part four: outside a duel, a siege's foe takes the arm's place
    const b = duelBody(duelMgr.opponent);
    if (!b) return false;
    const c = [b.feet[0], b.feet[1] + (b.height ?? CAPSULE_HEIGHT) / 2, b.feet[2]];
    const dx = c[0] - eye[0], dy = c[1] - eye[1], dz = c[2] - eye[2];
    const dist = Math.hypot(dx, dy, dz), l = dist || 1;
    const wall = collider.raycast(eye, [dx / l, dy / l, dz / l], dist);
    if (!playerMeleeCanHit(dist, !!inViewFn?.(c), !Number.isFinite(wall) || wall >= dist - 1e-3)) return false;
    return duelStrikeOut('melee', weaponRig.playerWeapon.strikingWeapon, weaponRig.playerWeapon.machine?.state, 0, null, { off: weaponRig.playerWeapon.offStrike });
  };
  /** part four: THE MELEE ARM IN A SIEGE - the nearest foe (a fighter of the other side) within a weapon's reach,
   *  in view and in sight (the duel's test); my swing rolled on my own sheet against the neutral stand-in, sent to the
   *  relay, which clips it to DFU's range for the weapon my look holds (net/siege/siegeRef.js). True when the swing was theirs. */
  const siegeMeleeHit = (eye, inViewFn) => {
    const battle = cx.royalSession?.active() ? cx.royalSession : cx.siegeSession;   // CROWN1 part two: a Royal Tourney's bout, the same arm
    const foes = battle?.foes() ?? [];
    if (!foes.length) return (battle === cx.siegeSession && siegeWorkHit()) || cx.wildMeleeHit(eye, inViewFn);   // SEAT2b part two (b): no foe - the work in reach; WILD1: no battle at all - a fair player of the open zone
    let best = null, bestD = Infinity;
    const near = cx.peersNear();   // AUDIT SEATS-3 C3: the room's bodies read once for the sweep, not once per foe
    for (const id of foes) {
      const b = duelBodyIn(near, id);
      if (!b) continue;
      const c = [b.feet[0], b.feet[1] + (b.height ?? CAPSULE_HEIGHT) / 2, b.feet[2]];
      const dx = c[0] - eye[0], dy = c[1] - eye[1], dz = c[2] - eye[2];
      const dist = Math.hypot(dx, dy, dz), l = dist || 1;
      const wall = collider.raycast(eye, [dx / l, dy / l, dz / l], dist);
      if (!playerMeleeCanHit(dist, !!inViewFn?.(c), !Number.isFinite(wall) || wall >= dist - 1e-3)) continue;
      if (dist < bestD) { bestD = dist; best = id; }
    }
    if (!best) return battle === cx.siegeSession && siegeWorkHit();   // SEAT2b part two (b): no foe in reach - the work in reach
    siegeStrikeOut(best, 'melee', weaponRig.playerWeapon.strikingWeapon, weaponRig.playerWeapon.machine?.state, 0, { off: weaponRig.playerWeapon.offStrike });
    return true;
  };
  /** SEAT2b part two (b) (Seats-Arc 6.2): MY SWING AT A WORK - an attacker's at the Gatehouse, a defender's at the Ram
   *  before it (siegeSession.workTarget), where my feet stand within a weapon's reach of its body (the Throne's point and
   *  the work's size - the referee allows its slack beyond); rolled on my own sheet as a blow on a foe is, sent to the
   *  relay, which takes a tenth of it into a Gatehouse and the whole into a Ram (net/siege/siegeRef.js refereeWorkBlow - a bow's
   *  shaft batters nothing; the melee arm is a swing's alone). True when the swing was the work's. */
  const siegeWorkHit = () => {
    const to = cx.siegeSession?.workTarget?.() ?? null;
    const at = to ? cx.siegeSession.workPoint() : null;
    if (!at) return false;
    const me = campToWire(player.feetAt());
    const size = to === SIEGE_WORK_IDS.gate ? SIEGE_GATEHOUSE.sizeM : SIEGE_RAM.sizeM;
    if (Math.hypot(me[0] - at[0], me[2] - at[1]) / SIEGE_UNITS_PER_M > SIEGE_REACH.melee + size) return false;
    const weapon = weaponRig.playerWeapon.strikingWeapon;
    const a = withoutFirmament(playerEntity, () => duelAttackerOf(playerEntity, weapon)), w = duelWeaponOf(weapon), sw = duelSwingOf(weaponRig.playerWeapon.machine?.state);
    const r = resolveDuelStrike({ by: 'melee', a, ...(w ? { w } : {}), ...(sw ? { sw } : {}), ...(weaponRig.playerWeapon.offStrike ? { off: true } : {}) }, duelStandIn());
    if (r.dmg > 0) {
      const held = weapon ? (composeLook(playerEntity)?.items ?? []).find((i) => i?.group === 'Weapons' && i.templateIndex === weapon.templateIndex) ?? null : null;
      cx.siegeSession.workBlow(to, { w: weapon ? weapon.templateIndex : -1, m: held?.material ?? 0, d: r.dmg, r: siegeBlowKind('melee') });
    }
    return true;
  };
  /** AUDIT-SEATS G5: MY BLOW ON A BATTLE'S FOE `to` - a swing or a shaft (`by` 'melee' or 'arrow': its kind on the wire,
   *  combat/siegeCombat.js siegeBlowKind - the referee takes a shaft from a bow alone, at a shaft's reach), rolled on my
   *  own sheet against the neutral stand-in (a shaft's the release's StrikeDown and its draw's time), sent to the relay,
   *  which clips it to DFU's range for the weapon my look holds (net/siege/siegeRef.js). True when it was the battle's. */
  const siegeStrikeOut = (to, by, weapon, swing, drawMs = 0, { off = false } = {}) => {
    const battle = cx.royalSession?.active() ? cx.royalSession : cx.siegeSession;
    if (!to || !battle?.active() || !battle.foes().includes(to)) return cx.wildStrikeOut(to, by, weapon, swing, drawMs, { off });   // WILD1: not the battle's - perhaps a fair player of the open zone's
    const a = withoutFirmament(playerEntity, () => duelAttackerOf(playerEntity, weapon)), w = duelWeaponOf(weapon), sw = duelSwingOf(swing);
    const r = resolveDuelStrike({ by, a, ...(w ? { w } : {}), ...(sw ? { sw } : {}), ...(drawMs > 0 ? { at: Math.min(60000, Math.trunc(drawMs)) } : {}), ...(off ? { off } : {}) }, duelStandIn());
    if (r.dmg > 0) {
      const held = weapon ? (composeLook(playerEntity)?.items ?? []).find((i) => i?.group === 'Weapons' && i.templateIndex === weapon.templateIndex) ?? null : null;
      battle.blow(to, { w: weapon ? weapon.templateIndex : -1, m: held?.material ?? 0, d: r.dmg, r: siegeBlowKind(by) });
    }
    return true;
  };
  /** AUDIT-SEATS G5: a battle's foes' bodies (the Royal Tourney's bout's one, or a siege's other side), named - [] outside
   *  a battle (one kept empty list: asked every frame by the arrows). */
  const NO_BODIES = Object.freeze([]);
  const battleFoeBodies = (battle) => {
    if (!battle?.active()) return NO_BODIES;
    const out = [], near = cx.peersNear();   // AUDIT SEATS-3 C3: the room's bodies read once a sweep, not once per foe
    for (const id of battle.foes()) { const b = duelBodyIn(near, id); if (b) out.push(b); }
    return out;
  };
  /** My opponent's body as the arrows' target list takes one (arrowFlight.js foeTargets) - [] outside a fight.
   *  AUDIT-SEATS G5: outside a duel, a battle's foes - each marked a duel's, so a foe's shaft stops on them dealing
   *  nothing and mine is a blow to the referee (`id`, through duelStrikeOut). */
  const duelArrowTargets = () => {
    if (!duelMgr.fighting) {
      const bodies = battleFoeBodies(cx.royalSession?.active() ? cx.royalSession : cx.siegeSession);
      return bodies.length ? bodies.map((b) => ({ feet: b.feet, ref: { duel: true, id: b.id, dead: false, ai: { feet: b.feet, height: b.height ?? CAPSULE_HEIGHT } } })) : cx.wildArrowTargets();   // WILD1: no battle - the open zone's fair players
    }
    const b = duelBody(duelMgr.opponent);
    return b ? [{ feet: b.feet, ref: { duel: true, id: b.id, dead: false, ai: { feet: b.feet, height: b.height ?? CAPSULE_HEIGHT } } }] : [];
  };
  /** AUDIT-SEATS G5: a siege's foes as the cast engine's marks (hostMagic.js duelMarksFor) - my harmful spells reach them,
   *  outside a duel. A Royal Tourney's bout is blows alone (its referee takes no cast). */
  const siegeSpellMarks = () => {
    const bodies = battleFoeBodies(cx.siegeSession);
    return bodies.length ? bodies.map((b) => ({ ...b, name: b.name ?? peerName(b.id) ?? 'a foe' })) : cx.wildSpellMarks();   // SEAT2b part two (c): a guard or a rebel by its own name; WILD1: no siege - the open zone's fair players
  };
  /** AUDIT-SEATS G5: A SPELL OF MINE MET A SIEGE'S FOE - its harm, counted on the neutral stand-in
   *  (combat/siegeCombat.js siegeSpellNumbers), to the referee as a cast (it clips, and bounds the rate). */
  const siegeSpellOut = (peerId, sp) => {
    if (!cx.siegeSession?.isFoe(peerId)) return cx.wildSpellOut(peerId, sp);   // WILD1: not the siege's - perhaps a fair player of the open zone's
    const { harm } = withoutFirmament(playerEntity, () => siegeSpellNumbers(sp, Math.max(1, Math.trunc(playerEntity.level || 1)), duelStandIn(), playerEntity));
    return harm > 0 && cx.siegeSession.cast(peerId, siegeCastClamp(harm, false));
  };
  /** AUDIT-SEATS G5: A GIFT OF MINE ON A SIEGE'S SIDE-MATE - its Heal Health, counted as the mate's own client would land
   *  it, to the referee as a heal (the referee holds the mate's vitality; ALLY-CAST's frame would heal their save). False
   *  for anyone else, or a gift with no heal in it - the ordinary door takes it then. */
  const siegeHealOut = (id, frame) => {
    if (!cx.siegeSession?.active() || !cx.siegeSession.mates().includes(id)) return false;
    const { heal } = siegeSpellNumbers(frame?.spell, Math.max(1, Math.trunc(frame?.level || 1)), duelStandIn(), playerEntity);
    return heal > 0 && cx.siegeSession.cast(id, siegeCastClamp(heal, true), true);
  };
  /** AUDIT-SEATS G5: whether I stand in a siege's own room - its wards hold there (Teleport, Recall, Levitate; the saddle). */
  const inSiegeRoom = () => !!cx.online?.room && cx.online.room === cx.siegeSession?.room();
  /** AUDIT-SEATS G5: the cast engine's word on a spell here (hostMagic.js spellRefusal) - a siege's wards. */
  const battleSpellRefusal = (sp) => (inSiegeRoom() && siegeSpellBarred(sp) ? SIEGE_SPELL_BARRED_TEXT : null);

  /** AUDIT-SEATS G4 (Seats-Arc 6.6, 19: "a free camera (WASD, the mouse, the pad's sticks); nothing they do reaches the
   *  fight"): whether I watch a battle - a siege or a Royal Tourney, on a spectator's pass - from its own room. */
  const spectatingHere = () => {
    const b = cx.siegeSession?.active() ? cx.siegeSession : cx.royalSession;
    return !!b?.active() && b.side() === 'watch' && !!cx.online?.room && cx.online.room === b.room();
  };

  const spectatorFrame = () => {
    const watching = spectatingHere();
    if (watching) { if (!cx._watchedFrom) cx._watchedFrom = campToWire(player.pos); return; }
    if (!cx._watchedFrom) return;
    if ((cx.modes?.mode ?? 'exterior') === 'exterior') {
      const q = campToScene(cx._watchedFrom);
      player.pos[0] = q[0]; player.pos[1] = q[1]; player.pos[2] = q[2];
      player._airVelX = 0; player._airVelZ = 0; player.velY = 0; player.falling = false; player.fallStart = player.pos[1];
    }
    cx._watchedFrom = null;
  };
  /**
   * The referee's word that a blow landed (`dref` `hp`): the bout's vitality on the HUD and my opponent's on the
   * target bar. A blow of mine: the HUD's number, and for a strike the sound, the blood and my weapon's wear
   * (FormulaHelper's DamageEquipment attacker half, on what the referee let land, never past what this weapon could
   * deal). A blow on me: its flash, its sound and my voice, with my save's health untouched (a duel is the referee's
   * bar).
   */
  const duelHpIn = (g) => {
    const d = duelMgr.duel;
    if (!d) return;
    duelHudSay(d);
    const theirs = (g.h ?? []).find((x) => x[0] === d.peer);
    if (cx._duelFoe && theirs) { cx._duelFoe.entity.health = theirs[1]; cx._duelFoe.entity.maxHealth = theirs[2]; }
    const mine = g.by === (cx.online?.id ?? '');
    if (mine) {
      if (cx._duelFoe) markFoeStruck(cx._duelFoe);
      reportPlayerAttack({ hit: true, damage: g.d, critical: false, backstab: false, ineffective: false });
      const b = duelBody(d.peer);
      if (g.r !== DUEL_REF_KIND.Spell && b) {
        audio.play3d(hitSoundFor(cx._duelLastWeapon), b.feet, ENEMY_HIT_VOLUME, { maxDistance: 16 });
        hitEffects.showBloodSplash(0, [b.feet[0], b.feet[1] + (b.height ?? CAPSULE_HEIGHT) / 2, b.feet[2]], null, bloodHit(g.d, { maxHealth: theirs?.[2] ?? 1 }, { fromPlayer: true, weapon: cx._duelLastWeapon }));
      }
      if (g.r !== DUEL_REF_KIND.Spell && cx._duelLastWeapon) {
        let amount = Math.trunc((10 * duelWearDamage(g.d, cx._duelLastWeapon, playerEntity) + 50) / 100);   // AUDIT DUEL1 A2: never past what this weapon could deal
        if (amount === 0 && Math.random() < 0.2) amount = 1;
        if (amount > 0) lowerCondition(cx._duelLastWeapon, dfuBlowWear(amount), playerEntity, (l) => townTalk.say(l));   // a duel's blow wears on the port's scale too; twice DFU's, DFU's again
      }
      return;
    }
    if (g.to === (cx.online?.id ?? '') && g.d > 0) {
      if (g.r !== DUEL_REF_KIND.Spell) audio.playOneShot(hitSoundFor(null), PLAYER_HIT_VOLUME);
      flashPlayerDamage(g.d);
      playPlayerVoice(audio, playerPainVoice(playerEntity, g.d));
    }
  };
  /**
   * The duel is over here. The ring comes down (the wall fades), the target bar and the HUD go, and the Inspect card,
   * if it stands for either of us, reads the record again: the record is the relay's receipt (onReceipt), never a
   * loss of mine reported.
   */
  const duelEnded = (duel) => {
    if (cx._duelWall) cx._duelWall.live = false;
    if (cx._duelFoe) { cx._duelFoe.dead = true; cx._duelFoe = null; }
    duelHudSay(null);
    if (duel.sub) cx.duelRecords.forget(duel.sub);
    repaintDuelProfile();
  };

  /** AUDIT DUEL1 D5: the player is leaving the game - every duel state ends here (duelSession.js reset: a live duel as
   *  `left`, my asks taken back, the asks at me refused). INT8: no heal - a duel never touched the save's health. */
  const duelLeaveNow = () => { duelMgr.reset(); };

  /** The duel's rows on a peer (ui/socialMenu.js): 'Accept duel' + 'Decline duel' while their challenge waits, 'Yield the
   *  duel' while we fight - nothing else (the challenge itself is the Inspect card's). */
  const duelActionsFor = (peerId) => {
    if (!cx.online) return {};
    const st = duelMgr.stateFor(peerId);
    if (st === 'incoming') {
      const why = duelCan() === 'outdoors' ? 'a duel is fought outdoors' : !duelNear(peerId) ? `too far away (max ${DUEL_RANGE_M} m)` : null;
      return { duelRow: { label: 'Accept duel', k: 'duel.accept', enabled: !why && !duelCan(), why: why ?? 'not now' }, canDeclineDuel: true };
    }
    if (st === 'live') return { duelRow: { label: 'Yield the duel', k: 'duel.yield', enabled: true } };
    return {};
  };
  /** The Inspect card's Challenge button, as the law says it now: the label and whether it can go (and why not). */
  const duelButtonFor = (peerId) => {
    if (!cx.online || !peerId || challengeRowHidden()) return null;   // no Challenge row while the ruleset holds pvp
    if (!cx.online.duelOk) return { label: 'Challenge to a duel', enabled: false, why: 'The server cannot carry a duel yet.' };
    const st = duelMgr.stateFor(peerId);
    if (st === 'incoming') return { label: 'Accept duel', enabled: !duelCan() && duelNear(peerId), why: duelCan() === 'outdoors' ? 'A duel is fought outdoors.' : `Stand within ${DUEL_RANGE_M} m of them.` };
    if (st === 'outgoing') return { label: 'Challenge sent', enabled: false, why: 'Waiting for their answer.' };
    if (st === 'live' || st === 'waiting') return { label: 'Duelling', enabled: false, why: null };
    if (st === 'busy') return { label: 'Challenge to a duel', enabled: false, why: 'You are already in a duel.' };
    const no = duelCan();
    if (no === 'outdoors') return { label: 'Challenge to a duel', enabled: false, why: 'A duel is fought outdoors.' };
    if (no === 'dead') return { label: 'Challenge to a duel', enabled: false, why: 'You have fallen.' };
    if (no) return { label: 'Challenge to a duel', enabled: false, why: 'Not connected.' };
    if (!cx.online.reachesPeer(peerId)) return { label: 'Challenge to a duel', enabled: false, why: 'No link to them.' };
    if (!duelNear(peerId)) return { label: 'Challenge to a duel', enabled: false, why: `Stand within ${DUEL_RANGE_M} m of them.` };
    return { label: 'Challenge to a duel', enabled: true };
  };
  /** The Inspect card's press: the law asks again before anything is sent (the button may be a moment old). */
  const duelChallenge = (peerId) => {
    // CROWN1 part two: in a Royal Tourney the card's Challenge is the tourney's - an accept where they challenged me first
    if (cx.royalSession?.active()) { if (!cx.royalSession.challenge(peerId)) tradeSay('You cannot challenge them now.'); repaintDuelProfile(); return; }
    const r = duelMgr.request(peerId);
    if (!r.ok) tradeSay(r.why === 'try again' ? TRY_AGAIN_TEXT : `You cannot duel them: ${r.why}.`);
    repaintDuelProfile();
  };

  /** A profile view with the duel's word on it - the Challenge button as the law says it now, and the record's line
   *  (asked of the account service by the relay's stamp, `_profileSub`; no stamp, no line). The base view is kept, so
   *  the card is re-drawn with the duel's word alone when that moves (a challenge sent, a record landed). */
  const withDuel = (peerId, v) => {
    cx._profileView = profileRenown(v, cx.online?.renownOf?.(peerId) ?? null);   // AUDIT RENOWN1 UI-3: the Renown as the session knows it now
    v = cx._profileView;
    const rec = cx._profileSub ? cx.duelRecords.get(cx._profileSub) : null;
    return { ...v, duel: duelButtonFor(peerId), wed: wedButtonFor(peerId), duels: cx._profileSub ? profileDuelLine(rec) : null, gates: profileGateLine(rec), raids: profileRaidLine(rec), serpents: profileSerpentLine(rec), hours: profileSdLine(rec) };   // LEGACY7 part three: and the Propose button   // WB5b: and the gates they closed, off the same answer   // AUDIT SD II (L5 F1): and the towns defended, the serpents slain and the Hours broken - laid by no host before
  };
  const repaintDuelProfile = () => {
    const id = cx.profileWin?.isOpen() ? cx.profileWin.peerId() : null;
    if (!id || !cx._profileView) return;
    cx.profileWin.update(id, withDuel(id, cx._profileView));
  };

  return { wedCan, wedAsk, wedUnask, wedPropose, wedFrame, duelHudSay, duelStrikeOut, duelSpellOut, duelMeleeHit, NO_BODIES, duelArrowTargets, siegeSpellMarks, siegeHealOut, inSiegeRoom, battleSpellRefusal, spectatingHere, spectatorFrame, duelHpIn, duelEnded, duelLeaveNow, duelActionsFor, duelChallenge, withDuel, repaintDuelProfile };
}
