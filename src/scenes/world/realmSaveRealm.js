// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the exit autosave, the online and realm checkpoints, a character born online, Project Legacy's boot (the world.js split, WORLD-SPLIT section 3).
// makeRealmSaveRealm(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { ownWalkWaiting } from '../../systems/worldTick.js';
import { exitAutosaveNames, QUICK_SAVE_NAME } from '../../systems/save/saveSlots.js';
import { DeathScreen } from '../../ui/deathScreen.js';
import { BOOT_DOOR_KEYS } from '../../systems/online/onlineLane.js';
import { legacyOn } from '../../systems/legacy/settings.js';
import { successionOpen } from '../../ui/legacy/legacyDoor.js';
import { realmSaveSink } from '../shared.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { REALM_EXIT_WAIT_MS, realmBootSearch, realmCreate, realmPut, realmSummaryOf } from '../../systems/realmSaves.js';
import { stampItemIds } from '../../systems/item/itemIds.js';
import { checkpointAllowed } from '../../systems/online/onlineCheckpoint.js';
import { watchRealmUnsaved } from '../../systems/online/realmUnsavedNotice.js';
import { releaseUnloadGuard } from '../../systems/unloadGuard.js';
import { realmIoNow, realmLost } from './realmIo.js';
import { setRealmSignOut } from '../../systems/online/realmSignOut.js';

export function makeRealmSaveRealm(cx) {

  // (Discord request: does the game save
  // when you leave online?): unloadGuard.js's own header explains why
  // it only ASKS and never saves, as a general rule - `beforeunload`
  // gives no time for async work, and a save begun there is as often
  // half-written as not. worldModes.quickSaveNow (and, in exterior
  // mode, worldQuickSave under it) is the one exception to that rule:
  // every composer it can reach is fully synchronous end to end
  // (saveSlot writes straight to localStorage, no await anywhere in
  // either chain), so it completes INSIDE this handler before the
  // page can actually go - none of the corruption risk the general
  // warning is about.
  //
  // Online only (`online`, the live session - see worldQuickLoad's own
  // header for why that is the correct signal and not `onlineOn`), and
  // only once there is a character worth saving (`playerSpawned`): an
  // abrupt close mid-session - the tab, Back, Ctrl-W, exactly what the
  // guard above exists to catch - no longer costs the whole session's
  // progress the way it could before. Playing offline is unchanged:
  // the browser's own unload prompt still asks either way, and a
  // player who saved five minutes ago and means to quit without saving
  // again keeps that choice offline; online, the choice of losing nothing
  // is made for them, the same way loading already is.
  //
  // EVERY SLOT THIS CHARACTER ALREADY HAS, by explicit request (Discord,
  //) - QuickSave, AutoSave, and any save under a name the
  // player chose themselves - all brought to the state the player is
  // leaving in, not only the two the port itself manages. Nothing NEW is
  // created (saveKeysOfCharacter names only slots that already exist),
  // but a NAMED save is no longer a safe rollback point once this
  // character has played online: leaving online overwrites it too, same
  // as QuickSave/AutoSave always did.
  //
  // AND NEVER A CORPSE. Closing the tab on the death screen
  // wrote the dead, still-poisoned player into every one of those slots
  // (Discord: "it overwrote all my saves"), and each of them loaded
  // straight back into the same death. exitAutosaveNames answers no
  // slot at all while the player is dead or any host's death screen is
  // up - DFU never saves during a death.
  // FIELD BUGS 29h: registered with the checkpoint's other doors, below the duel's (THE CHECKPOINT'S DOORS).
  const exitAutosave = () => {
    // AUDIT ONESEAT H4: and never from a tab another took the seat from - it is offline, and its every slot
    // of the character would be written over what the tab that has the seat saved (the same character, played on there)
    if (!cx.online || !cx.playerSpawned || cx.seatOut()) return;
    // AUDIT DUEL1 D5 + B4: a duel in play ends here as `left` (the opponent is told now, not after DUEL_GONE_MS) and its
    // heal runs now - the exit autosave below must not keep a duel's 1 health or its opponent's spells
    try { cx.duelLeaveNow(); } catch { /* no duel was built: nothing to end */ }
    // REALM P1.3: a realm character writes no local slot. AUDIT REALM2 C2: nor gives its lease up here - this comes before
    // the unload guard's "Leave site?" is answered, and a Stay played on in a session already left (every checkpoint
    // refused, F9 saying "saved"); the leave is the page's going (pagehide, whenPageGoes below)
    if (cx.realmSession) return;   // the realm's: no slot
    const save = (saveName) => (cx.modes ? cx.modes?.quickSaveNow(saveName) : cx.worldQuickSave(saveName));   // `?.` even inside the ternary: audit24 wave37's gate above the declaration is all-or-nothing
    for (const saveName of exitAutosaveNames(playerEntity, { deathUp: cx.townTalk.overlay instanceof DeathScreen || !!cx.modes?.deathUp?.() || successionOpen() })) save(saveName);   // AUDIT LEGACY B1: the Succession is a death up
  };

  const onlineCheckpoint = ({ sink = null } = {}) => {   // AUDIT PRE-MERGE 1003 O10: `sink` a realm save's sink of the caller's (onlineCheckpointLanded)
    if (!checkpointAllowed({ online: !!cx.online, spawned: cx.playerSpawned, seatOut: cx.seatOut(), duel: !!cx.duelMgr?.duel, walkWaiting: ownWalkWaiting(playerEntity) })) return false;   // AUDIT LIVED1b S1
    cx._checkpointAt = performance.now();
    try {
      // REALM P1.3: a realm character's checkpoint is ONE, the service's - the composer's sink sends it, no slot is written
      if (cx.realmSession) return realmCheckpoint({ sink });
      // AUDIT LEGACY B1: the Succession is a death up
      const names = exitAutosaveNames(playerEntity, { deathUp: cx.townTalk.overlay instanceof DeathScreen || !!cx.modes?.deathUp?.() || successionOpen() });
      for (const saveName of names) {
        if (cx.modes) cx.modes?.quickSaveNow(saveName, { quiet: true });   // `?.` inside the test: audit24 wave37's gate above the declaration is all-or-nothing
        else cx.worldQuickSave(saveName, { quiet: true });
      }
      return names.length > 0;
    } catch (e) { console.error('[online] checkpoint failed', e); return false; }   // never the frame's end: the next is due in two minutes
  };
  // The player is told while their play is not reaching the realm: heard at every answered put, and at every checkpoint
  // call that hands nothing over (the gate shut, the composer refusing), which comes each frame while that lasts. A save
  // handed over is heard by its put's answer, so the periodic call's own clock never reads as unsaved.
  let unsaved = null;
  const heardCheckpoint = (/** @type {any} */ opts) => {
    if (cx.realmSession) unsaved ??= watchRealmUnsaved(cx.realmSession, { say: (text) => cx.townTalk.say(text) });
    const handed = onlineCheckpoint(opts);
    if (!handed) unsaved?.tick();
    return handed;
  };
  /** REALM P1.3: THE REALM'S CHECKPOINT - the character composed by the standing host and handed to the session by the
   *  composer's sink. Refused as the exit save is on the death screen: a dead character is never the realm's save. */
  function realmCheckpoint({ sink = null } = {}) {
    if (!cx.realmSession || cx.realmSession.lost) return false;
    if (cx.townTalk.overlay instanceof DeathScreen || cx.modes?.deathUp?.() || !(playerEntity.health > 0)) return false;
    // AUDIT REALM2 M5: the composer's own answer - a save it refused (the court, the Ocean Holes descent) is no checkpoint,
    // and a trade's hold (realmTradeEscrow's `=== false`) must not begin over the older record the service holds
    stampItemIds(playerEntity);   // INT4: every valuable piece in the character's own lists carries its id into the realm's save
    const opts = sink ? { quiet: true, sink } : { quiet: true };   // AUDIT PRE-MERGE 1003 O10: a caller's sink, to hear the put's answer
    return !!(cx.modes ? cx.modes?.quickSaveNow(QUICK_SAVE_NAME, opts) : cx.worldQuickSave(QUICK_SAVE_NAME, opts));   // `?.` even inside the ternary: audit24 wave37's gate above the declaration is all-or-nothing
  }
  /** AUDIT PRE-MERGE 1003 O10: A CHECKPOINT THAT LANDED - for a door that must not say a thing done before the save that
   *  holds it is the realm's (systems/online/onlineHomes.js moveArenaHomes: a displaced home's move said read). A realm
   *  character's checkpoint answers the realm's word on the PUT that carried it (the composer's sink - scenes/shared.js
   *  realmSaveSink, `{ ok }`), not the save handed over: `onlineCheckpoint` answers true the moment the save is handed to
   *  the session, the put still out - refused, or the page gone first, it left the record's old scene full and the move
   *  read, the case the ARENA4b record says the order prevents. False when refused outright; a slot's answer at once. */
  const onlineCheckpointLanded = () => {
    const into = cx.realmSession ? realmSaveSink() : null;
    if (!into) return onlineCheckpoint();
    let put = null;
    if (!onlineCheckpoint({ sink: (snap) => { put = into(snap); return put; } })) return false;
    return put ?? false;
  };
  // the account card's Sign out (systems/online/realmSignOut.js): saved and left while the token still works, as the
  // title exit does, then to the door - a signed-out page plays no realm character
  setRealmSignOut({
    live: () => !!cx.realmSession && !cx.realmSession.lost,
    save: () => { try { cx.duelLeaveNow(); } catch { /* no duel stands to end */ } return onlineCheckpointLanded(); },
    leave: () => cx.realmSession.leave(),
    ended: () => realmLost('signed-out'),
  });

  /** REALM P1.3: A CHARACTER BORN ONLINE - made at the service once chargen is done, its first save the service's
   *  checkpoint at sequence 1, and then the one online boot there is, from the service. Any refusal goes to the door. */
  async function realmBirth() {
    const io = realmIoNow();
    if (!io) { realmLost('signed-out'); return; }
    for (let i = 0; !cx.playerSpawned && i < 240; i++) await new Promise((r) => { setTimeout(r, 250); });   // the world stands before it is saved
    // the founder of a house is born as its first member - the line the realm's before the character is
    const made = await realmCreateLegacy(io);
    if (!made.ok) { realmLost(made.error); return; }
    const put = await realmFirstSave(io, made);
    if (!put.ok) { realmLost(put.error); return; }
    releaseUnloadGuard();
    location.replace(`${location.pathname}${realmBootSearch(location.search, made.data.id, BOOT_DOOR_KEYS)}`);
  }
  /** LEGACY7: THE REALM'S CHARACTER MADE for the one in the world - as the person of Project Legacy's line they play,
   *  when they play one (server-account/src/legacy.js: a living member no realm character has played) - its id the
   *  realm's from here, in the entity and in the family's record (legacyHost.rebind). The line is written to the realm
   *  first: the service reads the person off it. A refusal the network made is asked again, twice. */
  async function realmCreateLegacy(io) {
    await cx.legacyRealmLine?.flush();
    const fam = cx.legacyHost?.family ?? null;
    const me = cx.legacyHost?.current() ?? null;
    const born = fam && me && legacyOn() ? { lineage: fam.id, person: me.id } : null;
    // AUDIT LEGACY III O2/P1: THE LINE STANDS AT THE REALM FIRST - the service reads the person off it. One the network
    // kept is asked again, twice; one the realm refused is the reason the door says (its own word, never the birth's
    // "they cannot take up the line" for a person the realm was never shown)
    for (let i = 0; born && cx.legacyRealmLine?.unwrittenOf(fam.id) && !cx.legacyRealmLine.refusalOf(fam.id) && i < 2; i++) {
      await new Promise((r) => { setTimeout(r, 2000 * (i + 1)); });
      await cx.legacyRealmLine.flush();
    }
    const unwritten = born ? cx.legacyRealmLine?.unwrittenOf(fam.id) ?? null : null;
    if (unwritten) return { ok: false, error: unwritten };
    let made = null;
    for (let i = 0; i < 3; i++) {
      made = await realmCreate(io, playerEntity.name || 'Traveller', realmSummaryOf(playerEntity), born, playerEntity.deathMode);
      if (made.ok || !['offline', 'server'].includes(made.error)) break;
      await new Promise((r) => { setTimeout(r, 2000 * (i + 1)); });
    }
    if (!made?.ok) return made ?? { ok: false, error: 'server' };
    const was = playerEntity.characterId;
    playerEntity.characterId = made.data.id;   // the realm's id, never the client's
    cx.legacyHost?.rebind(was, made.data.id);
    await cx.legacyRealmLine?.flush();
    return made;
  }
  /** REALM P1.3: A CHARACTER'S FIRST SAVE, the realm's checkpoint at sequence 1 (packed when it said so). */
  async function realmFirstSave(io, made) {
    let text = null;
    const sink = (snap) => { text = JSON.stringify(snap); };
    if (cx.modes) cx.modes?.quickSaveNow(QUICK_SAVE_NAME, { quiet: true, sink });
    else cx.worldQuickSave(QUICK_SAVE_NAME, { quiet: true, sink });
    if (!text) return { ok: false, error: 'server' };
    return realmPut(io, made.data.id, { lease: made.data.lease, seq: 1, summary: realmSummaryOf(playerEntity) }, text, { gzip: made.data.gzip === true });
  }
  /** AN HEIR (or a member played for the first time) BORN ONLINE - the realm's character made as their person,
   *  and the birth's first save the realm's (legacyHost.onBorn waits on it: the birth stands only with its save); then
   *  the realm's own boot. */
  async function legacyRealmBirth(host) {
    const io = realmIoNow();
    if (!io) { realmLost('signed-out'); return; }
    for (let i = 0; !cx.playerSpawned && i < 240; i++) await new Promise((r) => { setTimeout(r, 250); });   // the world stands before it is saved
    const made = await realmCreateLegacy(io);
    if (!made.ok) { realmLost(made.error); return; }
    let refused = 'server';
    cx.legacyFirstSave = () => realmFirstSave(io, made).then((r) => { if (!r.ok) refused = r.error; return !!r.ok; });
    const ok = await Promise.resolve(host.onBorn()).finally(() => { cx.legacyFirstSave = null; });
    if (!ok) { realmLost(refused); return; }
    await cx.legacyRealmLine?.flush();
    releaseUnloadGuard();
    location.replace(`${location.pathname}${realmBootSearch(location.search, made.data.id, BOOT_DOOR_KEYS)}`);
  }
  /** PROJECT LEGACY'S BOOT - a switch, a succession, a birth. Offline at once; online once the line is the
   *  realm's and the session's last save has landed and its lease is given up (the next of the account joins after it). */
  async function legacyBoot(search) {
    if (cx.legacyRealmLine) {
      const wait = () => new Promise((r) => { setTimeout(r, REALM_EXIT_WAIT_MS); });
      await Promise.race([cx.legacyRealmLine.flush(), wait()]);
      if (cx.realmSession && !cx.realmSession.lost) await Promise.race([cx.realmSession.leave(), wait()]);
    }
    releaseUnloadGuard();
    location.replace(`${location.pathname}${search}`);
  }

  return { exitAutosave, onlineCheckpoint: heardCheckpoint, realmCheckpoint, onlineCheckpointLanded, realmBirth, realmCreateLegacy, realmFirstSave, legacyRealmBirth, legacyBoot };
}
