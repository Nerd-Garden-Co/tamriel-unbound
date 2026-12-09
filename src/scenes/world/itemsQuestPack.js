// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the street's quarry, the use hooks and quickslots, the pack, spellbook, sheet and journal windows, the quest share (the world.js split, WORLD-SPLIT section 3).
// makeItemsQuestPack(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { livingWorldOn } from '../../systems/livingWorld/livingSwitch.js';
import { makeQuarry } from '../../systems/livingWorld/quarry.js';
import { peoplePage } from '../../systems/livingWorld/people.js';
import { createSpellbookWindow } from '../../ui/spellbookDoor.js';
import { calculateCastCost } from '../../systems/spellcost.js';
import { skyMinutes } from '../../systems/worldTick.js';
import { isPlayerInTown } from '../../systems/nearbyObjects.js';
import { canFindPlace } from '../../ui/travel/travelMapDoor.js';
import { prepareQuestShare, prepareShareData, SHARE_REFUSAL_TEXT, shareSignature } from '../../systems/quest/questShare.js';
import { quickLootTake } from '../../systems/quickLoot.js';
import { showPickups } from '../../ui/pickupFeed.js';
import { lootPile } from '../../player/lootStack.js';
import { setMidScreenText } from '../../ui/midScreenText.js';
import { charSheetDoorReady, createCharSheetWindow } from '../../ui/charSheetDoor.js';
import { preloadQuestJournalArt } from '../../ui/quest/questJournal.js';
import { createChronicleWindow } from '../../ui/chronicleDoor.js';
import { createInventoryWindow, inventoryDoorReady } from '../../ui/inventoryDoor.js';
import { useItem } from '../../systems/useItem.js';
import { isEnchanted } from '../../systems/inventory.js';
import { offHandOffersSwap, offHandQuickslot, spellQuickslotPress, swapQuickslot, tickQuickslotHold, useQuickslot } from '../../systems/quickslots.js';
import { containerDropPos } from '../droppedLoot.js';
import { fetchBytes, sensesContext } from '../shared.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { quickslotHand } from '../../ui/quickslotTags.js';
import { discoverRandomLocation } from '../../systems/discovery.js';
import { scryRows } from '../../systems/loot/lootScry.js';
import { held } from '../../ui/input.js';
import { getLocalizedLocationName } from '../../systems/textManager.js';

export function makeItemsQuestPack(cx) {
  const { REVEAL_NOTE_TEXT, _livePersons, _mode, _musicInLocationRect, _musicLocationType, cam, camps, cityGuards, dropFeet, droppedLoot, exteriorFoes, gamePaused, getTexture, hccRuntimeOn, livingTownOfId, locationIndex, magic, mapDict, maps, openBookHook, palette, player, playerTicker, playerTravelPixel, renderer, state, townTalk, uploadRecord, voice, weaponRig } = cx;

  // THE STREET'S PEOPLE AS A MONSTER'S QUARRY (systems/livingWorld/quarry.js) - the living world's
  // townspeople on the street, none of the watch, each a body at their world feet that a hostile monster fighting hand to
  // hand may hunt (characters/enemy/enemyTargets.js huntsCivilians); struck, killed by another hand (livingTown.js killed)
  const _quarryOf = new WeakMap();
  const livingQuarry = () => {
    if (!livingWorldOn() || _mode() !== 'exterior') return [];
    const out = [];
    for (const seat of _livePersons) {
      const p = seat.person, living = p?.living;
      if (!living?.town || p.guard) continue;
      let q = _quarryOf.get(p);
      if (!q || q.living !== living) { q = makeQuarry(p, (body) => body.living.town.killed(body.person)); _quarryOf.set(p, q); }   // a row dressed anew: another body
      if (q.entity.health <= 0) continue;
      q.ai.feet[0] = seat.pos[0]; q.ai.feet[1] = seat.pos[1]; q.ai.feet[2] = seat.pos[2]; q.ai.yaw = p.yaw;
      out.push(q);
    }
    return out;
  };
  // the monsters a town's people run from (livingTown.js PANIC_M) - this host's foes, alive, hostile, and
  // neither the player's ally nor a companion, at their feet in the location frame of the town at px, py
  const livingDangers = (px, py, locOrigin) => {
    const tr = state.pixelTranslation(px, py), out = [];
    for (const f of exteriorFoes.foes) {
      if (f.dead || !f.ai?.isHostile || f.companion != null || f.entity?.team === 'PlayerAlly') continue;
      out.push([f.ai.feet[0] - locOrigin[0] - tr[0], f.ai.feet[2] - locOrigin[2] - tr[2]]);
    }
    return out;
  };
  /**
   * The senses context every foe pool owes its foes, built once per frame for all of them. This host used to pass `{
   * playerInvisible }` alone, which left Chameleon and Shade inert, read the player's Stealth as 0, tallied it never,
   * and, because gameMinutes defaulted to 0, froze each foe's detection on its first roll for the rest of its life.
   */
  const _foeSenses = () => sensesContext(playerEntity, playerTicker.ownMinutes, {
    movingLessThanHalfSpeed: player.movingLessThanHalfSpeed ?? true, playerHeight: player.height, playerCrouching: !!player.crouching,   // AUDIT 62 F23: playerHeight is the LIVE capsule (crouch 0.9, ride 2.6, swim), not the standing constant   // ROAD-H H1b: PlayerMotor.IsCrouching, the LATCHED state an enemy archer's dip reads (DaggerfallMissile.cs:584) - a swimming player is 0.9 tall too and takes none
    // MT-ii: THE SHARED CANDIDATE LIST - DFU's
    // ActiveGameObjectDatabase.GetActiveEnemyBehaviours (EnemySenses
    // .cs:741-749), which is ONE database across every enemy in the
    // scene. This host owns BOTH exterior pools and already hands
    // them the same builder, so the join here is what lets a
    // spawned monster and a city watchman see each other at all.
    // Corpses and culled records leave it the same frame they die -
    // DFU's database yields only ACTIVE behaviours. Passing the
    // getter (not the array) keeps one live view per frame with no
    // pool importing the other.
    // and the street's people, the living world's (livingQuarry, above)
    candidates: () => [...cityGuards.guards, ...exteriorFoes.foes, ...livingQuarry()].filter((f) => !f.dead && !f.puppet),   // AUDIT WORLD6b B8: a puppet is nobody's target here - it lands no blow and takes none of mine (a foe hunting a peer is 6b-ii's)
    playerEntity,
    wildUnaware: (f) => cx.wildGated(f),   // WILD-ALERT: a wilderness foe that has not noticed a fast traveller leaves them off its list
  });
  // One construction for the world inventory and spellbook: F6 and Backspace open them, and so do the character
  // sheet's buttons. The `extra` bag is the choose-one seam (and whatever a later service needs). One builder per
  // host, still: the service asks the host for its own window rather than assembling a second one from a different
  // dependency list.
  /** U53's ONE-BUILDER LAW, held: the three host-owned use hooks live
   *  HERE, once, and both readers take them - the inventory builder
   *  below and UI1's use-magic-item pick. UI1's first cut copied the
   *  bag and test/systems/potions.test.js caught it (two drink hooks where the
   *  law says one). */
  const useHooks = {
    // U44: RecordLocationFromMap's reveal. DFU's own note key for the
    // map ITEM is `readMap`, the third caller of this one seam.
    revealMap: () => { const r = revealLocation('readMap'); return r ? r.shown || r.name : null; },   // L10N3e: record 499's %map is the place as shown (DaggerfallInventoryWindow.cs:1832); the gate is its canonical name (:1828), so a translation's empty row still reads as found
    drinkPotion: (key, potent) => magic.drinkPotion(key, potent),   // U44: DrinkPotion through the ONE cast engine; PROF12: a Potent potion's share
    // QuestMachine.GetQuest - the window's quest reach: the use-click
    // block (DaggerfallInventoryWindow.cs:1673) and ResolveItemLongName's
    // quest-letter arm (ItemHelper.cs:338) both go through it.
    getQuest: (uid) => cx.questBridge?.machine.getQuest(uid) ?? null,
  };

  /** THE QUICKSLOT PERFORMERS (Nerd-Garden-Co: the Demon's Souls
   *  diamond on the enhanced HUD's bottom-left).
   *
   *  THE HOOKS ARE THE WINDOW'S OWN. `useHooks` above is U53's one bag and
   *  this adds the three the window adds at its own call site - the clock, the
   *  enchanted test and the TEXT.RSC reader - so a potion drunk from the key
   *  goes through exactly the ladder the Use button goes through, refusals and
   *  all. A second bag here is how the two would drift into two behaviours for
   *  one potion.
   *
   *  BOTH ANSWER TRUE. The press is the port's and it has been spent: an empty
   *  slot SAYS it is empty (QUICKSLOT_TEXT), which is an answer, and letting
   *  the key fall through to whatever else the ladder gives it would be a
   *  number key doing two things at once.
   *
   *  AND THE SWAP TELLS THE RIG. `swapQuickslot` equips through `equipItem`,
   *  which writes the equip table; the rig reads that table on its own frame
   *  (weaponRig syncWorn) and the ladder answers ahead of the frame, so the
   *  refresh is asked for here rather than waited for. */
  /** UI2: THE PACK'S THREE WINDOW DOORS, one bag - the pack is handed them, and so is a hotbar slot's Use (a book on
   *  the bar is read, the spellbook item opens the book, a tent or a fire is placed), so the two cannot differ. */
  const packDoors = {
    openBook: openBookHook,   // B1: the use-mode book arm
    placeCamp: (item, list) => camps.placeItem(item, list ?? playerEntity.items ?? []),   // SURV3: Camping Equipment and the Campfire Kit are placed on this host's ground - AUDIT SURV-TIERS: off the list they were used from (the pack or the wagon)
    openPortal: (item, list) => cx.openPortalStone(item, list),   // PORTAL1: a Portal Stone - the travel map in teleport mode, a portal where the player stands (a building's pack is this one too, and says why not)
    // U42: USING the Spellbook item opens the book
    // (DaggerfallInventoryWindow.cs:1748-1764). showOverlay REPLACES
    // the slot, so this bypasses toggleSpellbook's already-open guard
    // - the inventory has just run its own close law.
    openSpellbook: () => { const b = makeSpellbookWindow(); if (b) townTalk.showOverlay(b); },
  };
  const quickslotHooks = (rig = weaponRig) => ({
    ...useHooks,
    isEnchanted,
    nowMinute: () => Math.floor(playerTicker.ownMinutes ?? 0),
    rows: (id, pick) => townTalk.lines(id, pick),
    hand: () => quickslotHand(rig),   // DISC21-C: an empty press names the key that readies a sheathed weapon
    ...packDoors,   // UI2: a hotbar slot's Use opens what the pack's Use opens
  });
  const quickUse = (n, rig = weaponRig) => {   // DISC21-C: the rig in the player's hands - worldModes hands its own indoors, as LH1's swap does
    useQuickslot(n === 1 ? 'c1' : 'c2', {
      entity: playerEntity, items: playerEntity.items ?? [], hooks: quickslotHooks(rig), say: (l) => townTalk.say(l),
    });
    return true;
  };
  const quickSwap = (rig = weaponRig) => {   // the rig in the player's hands - worldModes hands its own indoors
    swapQuickslot({ entity: playerEntity, say: (l) => townTalk.say(l), rows: (id, pick) => townTalk.lines(id, pick), hand: rig.handDoor() });
    weaponRig.refreshWorn();
    return true;
  };
  /**
   * The spell slot's press. Every law about readying is the cast engine's (the silence gate, the spell-point refusal,
   * the CasterOnly instant cast, the line it says), so this host names the entity, the engine and the popup channel
   * and nothing else.
   */
  const quickSpell = () => {
    spellQuickslotPress({ entity: playerEntity, magic, say: (l) => townTalk.say(l) });
    return true;
  };
  /** QS4: the off-hand cell's press. The light is the MOD's, so the act is
   *  the rig's door onto it and this host only names the entity and the line.
   *
   *  QS6: AND THE SWAP, when that is what the cell is showing. The swap gave up
   *  Digit3 to the spell slot and the cell it is drawn in is this one, so the
   *  key does what the cell shows - which is the law the diamond has had since
   *  QS4, applied to the one state that had two keys and now has one. */
  const quickOffHand = () => {
    if (offHandOffersSwap(playerEntity)) return quickSwap();
    offHandQuickslot({ entity: playerEntity, say: (l) => townTalk.say(l), switchHand: () => weaponRig.switchHand(), toggleLight: () => weaponRig.toggleLight() });   // the hand's own act beside the light's
    return true;
  };
  /** the main cell's press - the weapon in hand's own act is the
   *  OTHER hand (SwitchHand, H): the same door the key's release edge
   *  takes in the frame, so the diamond and the key cannot differ. */
  const quickSwitchHand = () => { weaponRig.switchHand(); return true; };
  /** ONE FRAME of the hold machine, in the host's own words. A tap
   *  performs the slot; a hold cycles what is in it. The three keys are
   *  POLLED_ACTIONS (ui/input.js) because only the frame can tell those apart,
   *  so this is their ONE door for a key here, exactly as the Z and H latches
   *  below are theirs. `blocked` is the same gate a gameplay key takes. */
  const tickQuickHold = (dt) => tickQuickslotHold(dt, {
    isHeld: (a) => held(cx.keys, a),
    blocked: gamePaused(),   // `townTalk.overlayActive || modes.overlayHeld` - the same door every gameplay key takes
    entity: playerEntity,
    onTap: (slot) => (slot === 'spell' ? quickSpell() : quickUse(slot === 'c1' ? 1 : 2)),
  });

  /** UI1: MagicItemPicker_OnItemPicked's two arms (:91-97) through the
   *  port's ONE use seam - systems/useItem.js, the same call the
   *  inventory's use mode makes, on the same hooks. */
  const useMagicItem = (item) => {
    const r = useItem(item, playerEntity.items ?? [], {
      ...useHooks,
      entity: playerEntity,
      localItems: playerEntity.items ?? [],
      spellCount: () => playerEntity.spells?.length ?? 0,
      isEnchanted,
      nowMinute: Math.floor(playerTicker.ownMinutes ?? 0),
    });
    if (r?.text) townTalk.say(r.text);
  };

  const makeInventoryWindow = (extra = {}) => createInventoryWindow({
    ...packDoors,   // UI2: the book, the camp and the spellbook - one bag with the hotbar's Use
    postItem: (text) => cx.postItemInChat(text), canPostItem: () => cx.canPostItemInChat(),   // CHAT-POST: an item on the chat's open tab
    say: (l) => townTalk.say(l),   // (F128): the "Equipping %s" cue on close
    items: () => (playerEntity.items ??= []),
    wagonItems: () => (playerEntity.wagonItems ??= []),   // W-slice: the cart's collection
    bagItems: () => (playerEntity.bagItems ??= []),   // the Materials Bag's own list
    horseCart: hccRuntimeOn,   // HCC: the wagon's storage access is the runtime's word (TrailingWagonInventoryWindow)
    entity: playerEntity,
    icons: { getTexture, uploadRecord, textures: renderer.textures },
    rows: (id, pick) => townTalk.lines(id, pick),   // U25: the real item info + use text (TEXT.RSC)
    usingRightHand: () => (cx.modes?.liveArm?.()?.rig ?? weaponRig).playerWeapon.usingRightHand, handArm: () => (cx.modes?.liveArm?.()?.rig ?? weaponRig).handArm?.(),   // DISC12: the pack's figure holds the hand in USE - the live rig's, the pose's own read; TWO-HANDS (AUDIT 2): both of a pair, through its door
    openCharSheet: () => { if (charSheetDoorReady()) townTalk.showOverlay(makeCharSheetWindow()); },   // the pack's other window key crosses over rather than doing nothing - the same door the sheet's own Items button takes back the other way
    ...useHooks,   // U53: the one bag (revealMap, drinkPotion, getQuest)
    nowMinute: () => Math.floor(playerTicker.ownMinutes),
    // OnPop mints the world pile, stamped with its map pixel. `icon` is the drop icon the player cycled to on the
    // remote panel (null = CreateDroppedLootContainer's -1 roll), and `at` is the loot target the window replaced:
    // :710-714 keeps that container's x and z and takes only the new pile's own y.
    onDrop: (items, icon = null, at = null) => droppedLoot.dropPile(
      items, containerDropPos(at, dropFeet()), `${playerTravelPixel().x},${playerTravelPixel().y}`, icon),
    // PI1: Physical Items' shift-drop - each item its own pile, laid out ahead of the player (droppedLoot.js dropPhysical)
    physicalDropOn: () => droppedLoot.physical.on(),
    physicalDrop: (items) => droppedLoot.dropPhysical(items, dropFeet(), [Math.sin(cam.yaw), 0, Math.cos(cam.yaw)], `${playerTravelPixel().x},${playerTravelPixel().y}`),
    ...extra,
  });
  /**
   * The corpse door: the pool's own `takeLoot` (the empty body's refusal, the arrows pickup, a puppet's ask), handed
   * the window. The window carries the pile under the reticle as tabs (player/lootStack.js lootPile), and a tab comes
   * back through this same door with the pile in hand. Quick loot takes on a press only: a tab is a request for that
   * body's window. A pile may mix the two pools, so each key answers to its own.
   */
  const bodyPool = (lootKey) => (lootKey.startsWith('foeCorpse:') ? exteriorFoes : cityGuards);
  const openBodyLoot = (lootKey, pileKeys = null) => {
    bodyPool(lootKey).takeLoot(lootKey, (l) => townTalk.say(l),
      inventoryDoorReady() ? (loot) => {
        if (!pileKeys && quickLootTake(lootKey, loot, playerEntity, (l) => townTalk.say(l), { getQuest: (uid) => cx.questBridge?.machine.getQuest(uid) ?? null, took: showPickups })) return true;   // AUDIT QL-WEIGHT1: the window's own resolver; PICKUP-FEED: the cards
        const pile = lootPile(lootKey, { keys: pileKeys, describe: (k) => bodyPool(k).pileBody(k), open: openBodyLoot });
        const w = makeInventoryWindow({ loot: pile ? { ...loot, pile } : loot });
        if (w) townTalk.showOverlay(w);   // DISC10-E L3: a refused pack is null
        return !!w;   // AUDIT 625 D6: whether it OPENED - the corpse door rolls a body's silver on this answer alone
      } : null);
  };
  // U42: the CLASSIC spellbook. PlayerEntity.GetSpells() is the
  // player's own array and the window WRITES to it (delete, swap,
  // sort, rename), so it is handed by reference - the save envelope
  // reads the same array and carries the new order.
  /** PlayerGPS.DiscoverRandomLocation over the CURRENT region, plus
   *  the notebook note its caller names. Three callers now: the two
   *  guild map reveals (G8) and U44's map ITEM, whose note key is
   *  DFU's own `readMap` (DaggerfallInventoryWindow.cs:1833-1834).
   *  Only this host has a region index to walk - the standalone town
   *  and dungeon pages legitimately answer nothing.
   *
   *  L10N3e: it answers the place as DiscoverRandomLocation's DFLocation
   *  does, or null - `name` the canonical one (the discovery's key, and
   *  the callers' gate: DaggerfallInventoryWindow.cs:1828,
   *  ThievesGuild.cs:112), its `mapId`, and `shown`, the name as the
   *  map item shows it (GetLocalizedLocationName, :1831). */
  const revealLocation = (noteKey) => {
    const dfLoc = locationIndex.get(`${playerTravelPixel().x},${playerTravelPixel().y}`);
    const region = dfLoc ? maps.getRegion(dfLoc.regionIndex) : null;
    if (!region) return null;
    const rows = region.mapTable.map((row, i) => ({
      mapId: row.mapId, discovered: row.discovered,
      name: region.mapNames[i], regionName: region.name,
    }));
    const picked = discoverRandomLocation(rows);
    if (!picked) return null;
    const shown = getLocalizedLocationName(picked.mapId, picked.name);
    // ThievesGuild.cs:114-116 / DarkBrotherhood.cs:107-109 -
    // `GetLocalizedText(noteKey).Replace("%map", name)`, verbatim: the
    // guilds' notes name revealedDungeon.Name, the canonical one, and the
    // map item's names the place as shown (DaggerfallInventoryWindow.cs:1834).
    cx.questBridge?.notebook?.addNote(REVEAL_NOTE_TEXT[noteKey]?.replace('%map', noteKey === 'readMap' ? shown : picked.name) ?? '');
    // PlayerGPS.LocationRevealedByMapItem (DiscoverRandomLocation :1092-1095 sets it) - the quest macro
    // table's %map reads it through the world hook below; it answered null here since the table was written.
    // L10N3e: the name as shown - DFU stores the localized one (DaggerfallInventoryWindow.cs:1832)
    cx._locationRevealedByMapItem = shown;
    return { name: picked.name, mapId: picked.mapId, shown };
  };

  /** LOOT19 (the Loot arc II): THE REGION A SCRYING READS - the current
   *  region's map table as systems/loot/lootScry.js reads it, and the player's map pixel; null only where the region's table
   *  cannot load (AUDIT LOOT II B7: getRegionIndexAt always answers a region - the coast's 31, out of range the first -
   *  and a guild hall stands in one). The Mages Guild's window asks it through the interior host (scenes/worldModes.js
   *  openReforge). */
  const scryWhere = () => {
    const at = playerTravelPixel();
    const region = maps.getRegion(maps.getRegionIndexAt(at.x, at.y));
    return region ? { rows: scryRows(region), at: { x: at.x, y: at.y } } : null;
  };

  // the book's ONE door (ui/spellbookDoor.js). This host hands it
  // only what this host knows - the entity, the engine, the cost and
  // the way it reaches TEXT.RSC.
  const makeSpellbookWindow = () => (cx._spellbook = createSpellbookWindow({
    entity: playerEntity,
    magic,
    castCost: (sp) => calculateCastCost(sp, playerEntity).sp,
    rows: (id, pick) => townTalk.lines(id, pick),
  }));
  const toggleSpellbook = () => {
    if (townTalk.overlayActive) return;
    const w = makeSpellbookWindow();
    if (!w) { townTalk.say('(the spellbook art is unavailable)'); return; }
    townTalk.showOverlay(w);
  };
  // One construction for the character sheet too. It was built inline in this host's keydown, which meant the
  // interior host, which mounts this host's windows rather than building its own, had no way to reach it, and F5 in a
  // shop did nothing. A host mounting this sheet in its own place (worldModes' building) hands its own pack
  // (`inventory`): the sheet's Items button and its F5 page's Pack opened the street's, whose drop put the pile in
  // the street's pool, with no visitor's refusal and nobody inside ever seeing it.
  const makeCharSheetWindow = ({ inventory = null, pause = null } = {}) => createCharSheetWindow({
    entity: playerEntity,
    artDeps: { renderer, fetchBytes, palette },
    rows: (id, pick) => townTalk.lines(id, pick),   // the eight attribute popups' TEXT.RSC records 0..7
    inventory: inventory ?? (() => (inventoryDoorReady() ? makeInventoryWindow() : null)),
    spellbook: makeSpellbookWindow,
    pause: pause ?? (() => cx.pauseDoorHooks()),   // F5-QUESTS: the enhanced F5 page is the pause window - handed this host's own bag; ESC-BOOK: or the mounting host's (a building's), whose arms open its doors in ITS slot
    // Q4-v: the live machine's log walk and the player's notebook
    questMessages: () => cx.questBridge?.machine.getAllQuestLogMessages() ?? [],
    notebook: () => cx.questBridge?.notebook ?? null,
    // ...and the sheet's LOGBOOK button opens the same journal the HUD
    // key does, so it gets the same find-place seam (THE FOUR HOSTS).
    currentLocationName: () => cx._questLoc()?.name ?? '',
    canFindPlace: (regionName, name) => canFindPlace(maps, mapDict, regionName, name),
    gotoPlace: (place) => cx.toggleTravelMap(place),
  });
  // the Share button's own two seams - OURS, not DFU's. Named
  // functions, not inlined into makeJournalWindow's deps, because the
  // dungeon needs the SAME two answers and reaches them through the
  // host-delegation chain worldModes.js already runs for
  // useMagicItem/dungeonOnline/survivalEnv (host.X?.() out of
  // worldModes.js, opts.X?.() into dungeonContext.js) - one function,
  // three callers, never three copies of the law.
  const partyMembersHere = () => cx.social?.others() ?? [];

  let _questSyncCheckAt = -Infinity;
  const QUEST_SYNC_CHECK_MS = 2000;
  /** Runs once a frame in every mode (below, above the modal gate - AUDIT DISC28 QS-2) -
   *  every synced quest's own signature (DISC28-I), checked at most once every
   *  QUEST_SYNC_CHECK_MS; a change re-shares it QUIETLY (no on-screen
   *  note - a background sync, not a deliberate click), and only while
   *  actually partied (no party, nothing to resync to at all). */
  const questSyncTick = () => {
    const machine = cx.questBridge?.machine;
    if (!machine) return;
    // A FINISH IS SAID FIRST, before anything below can return: the tombstone that ends a shared copy takes it
    // out of sharedQuestNames in the same tick, so the walk below never sees an ending. Each final envelope goes out
    // once (sync + final); with no party here there is nobody to tell, and it is dropped with the quest. AUDIT DISC28
    // QS-1: and it is SETTLED only once it has left - the client's floor between two quest frames (QUEST_SEND_MS), a
    // closed socket or a refusal keeps it for the next frame, oldest first (the ordinary sync's own law, AUDIT DROPS
    // C1). Drained whole and sent once, a final the floor refused was lost: anything synced in the ten seconds before
    // the end (a blow, a kill, the reward) and the partner's copy never ended.
    for (let data = machine.nextFinishedShare?.() ?? null; data; data = machine.nextFinishedShare()) {
      if (partyMembersHere().length) {
        const prepared = prepareShareData(data);
        if (prepared.ok && !cx.socialLink()?.shareQuest({ questName: prepared.questName, displayName: prepared.displayName, data: { ...prepared.data, sync: 1, final: 1 } })) break;
      }
      machine.settleFinishedShare(data);
      cx._questSyncSeen.delete(data.questName);
    }
    if (!machine.sharedQuestNames.size) return;
    const now = performance.now();
    if (now - _questSyncCheckAt < QUEST_SYNC_CHECK_MS) return;
    _questSyncCheckAt = now;
    if (!partyMembersHere().length) return;
    for (const questName of machine.sharedQuestNames) {
      const quest = machine.sharedCandidateNamed(questName);   // never a week-old tombstone of it
      if (!quest) { cx._questSyncSeen.delete(questName); continue; }
      // AUDIT DISC28 QS-1/QS-3/QS-5: NOTHING IS SYNCED FROM EndQuest's GRACE - the copy is ending, and its final (or the
      // partner's, which ended it) is the word. A grace sync spent the floor the final needed, handed a member with no
      // copy an ending quest and its reward, and sent a copy a partner's final had ended back to that partner as 'done'.
      if (quest.ticksToEnd > 0) continue;
      const count = shareSignature(quest);   // every change a partner's copy can take, not the log's length alone
      const seen = cx._questSyncSeen.get(questName);
      if (seen === undefined) { cx._questSyncSeen.set(questName, count); continue; }   // first sight: baseline only
      if (count === seen) continue;   // unchanged: nothing to resync
      const prepared = prepareQuestShare(machine, quest.uid);
      // AUDIT DROPS C1: `seen` moves only when the share LEFT - one refused by the client's own floor (QUEST_SEND_MS)
      // is tried again next tick instead of being forgotten
      if (prepared.ok && cx.socialLink()?.shareQuest({ questName: prepared.questName, displayName: prepared.displayName, data: { ...prepared.data, sync: 1 } })) cx._questSyncSeen.set(questName, count);   // a sync, whose refusal is said once
    }
  };
  const shareQuestWithParty = (uid, questName, displayName) => {
    const prepared = prepareQuestShare(cx.questBridge?.machine, uid);
    if (!prepared.ok) { setMidScreenText(SHARE_REFUSAL_TEXT[prepared.reason] ?? 'Could not share that quest.'); return; }
    const link = cx.socialLink();
    const sent = link?.shareQuest({ questName: prepared.questName, displayName: prepared.displayName || displayName || questName, data: prepared.data });
    if (sent) {
      // LIVE SYNC: from here on, MY later progress on this quest
      // resyncs the party too (questSyncTick, above) - and so does
      // theirs, back to me, the moment they receive it (machine.js's own
      // receiveSharedQuest marks it the same way).
      cx.questBridge?.machine.markQuestShared(prepared.questName);
      cx._questSyncSeen.set(prepared.questName, shareSignature(cx.questBridge.machine.getQuest(uid)));
    }
    setMidScreenText(sent ? `Shared "${prepared.displayName || displayName || questName}" with your party.` : 'Could not share that quest right now.');
  };
  /** U43: the two journal doors (GameManager.cs:541-548), ONE window
   *  either way - LogBook opens it as it stands, NoteBook on the
   *  Notebook page (DaggerfallUI.cs:704-711). */
  const makeJournalWindow = (mode) => {
    preloadQuestJournalArt({ renderer, fetchBytes, palette });
    // Through the door. The enhanced chronicle window was built behind ui/chronicleDoor.js and the door hung on
    // nothing, so the seam had zero callers, the chronicle was unreachable in play and the Stats page's Chronicle
    // button opened the classic journal. This is the same shape spellbookDoor's callers use: the host hands over what
    // only it knows, and the door picks the skin.
    return createChronicleWindow({
      entity: playerEntity,
      // the walk the Quests section draws - the bridge's one.
      questLog: () => cx.questBridge?.questLog() ?? { active: [], finished: [] },
      questlineRows: () => cx.questBridge?.questlineRows() ?? [],   // the storylines' rows beside the quests
      questlineVoice: (line) => voice.line(line.id, 'lead', line.lead),   // a line's lead said as its card opens
      // This read `mode === 'messages' ? 'messages' : 'notes'`, with the note that "the two quest modes land on Notes
      // because the pause window has carried quests since", which made the L key, InputManager's own `LogBook`, open
      // the player's notebook. The chronicle now has a Quests section (ui/enhanced/enhancedChronicle.js) fed by the
      // same walk the pause tab uses, so each classic mode lands on the page that holds what it names.
      section: mode === 'messages' ? 'messages'
        : (mode === 'notebook' ? 'notes' : 'quests'),
      questMessages: () => cx.questBridge?.machine.getAllQuestLogMessages() ?? [],
      notebook: () => cx.questBridge?.notebook ?? null,
      shelfDoor: () => cx.questBridge?.journalClean ?? null,   // QUEST-SHELF-MAIN: the chronicle's Abandon, the pause tab's own door
      // the Share button's own two hooks - named above (with the
      // dungeon delegation this now feeds explained there).
      partyMembers: partyMembersHere,
      shareQuest: shareQuestWithParty,
      // JOURNAL1: a note's Share - who a page can be held out to, and the letter (pageShareHere, below)
      pageShare: () => cx.pageShareHere(),
      mode,
      // HandleQuestClicks' three world questions (:439-466). This is the host that owns the travel map, so this is
      // the host that answers them; the dungeon context and the standalone town page have no map to be sent to and
      // leave gotoPlace unset, which is the same nothing a CanFindPlace miss produces.
      currentLocationName: () => cx._questLoc()?.name ?? '',
      canFindPlace: (regionName, name) => canFindPlace(maps, mapDict, regionName, name),
      gotoPlace: (place) => cx.toggleTravelMap(place),
      // GUIDE2: the ENHANCED chronicle's way there - offered only where the map can open. This builder is the
      // interior host's too (host.makeJournal), and indoors DFU's own door refuses the map (IsPlayerInside), so a
      // journal opened in a building draws the where line and no door, rather than a door that only ever says no.
      // The classic logbook keeps gotoPlace above and DFU's box-then-refusal.
      showQuestPlace: (cx.modes?.mode ?? 'exterior') === 'exterior' ? (find) => cx.showQuestPlace(find) : undefined,
      // THE PEOPLE WHO KNOW YOU - the living world's residents the character has met, by name and town, their
      // standing and their fate (systems/livingWorld/people.js), where the living world is on
      people: livingWorldOn() ? () => peoplePage(cx.livingRelations, Math.floor((skyMinutes() - 240) / 1440), livingTownOfId) : undefined,
    });
  };
  /** S40: THE REST KEY, OUTDOORS. CanRest's FIRST arm - the one that
   *  makes camping in a city a crime - was unreachable until now,
   *  because rest existed only in the dungeon host. `place` answers
   *  the strict IsPlayerInTown and nothing else: outdoors there is no
   *  building, so the second arm cannot fire and the third (rest
   *  freely) is the wilderness.
   *
   *  IsPlayerInTown(true, true) itself gets ONE home below - the quest
   *  bridge's `isPlayerInTown` reads the same closure. It used to test
   *  `locationType <= 2`, which is City/Hamlet/Village and drops the
   *  four types PlayerGPS also counts (HomeFarms, HomeWealthy, the
   *  standalone Tavern and ReligionTemple), and it never tested
   *  `mustBeOutside` at all - so "in town" was true in a shop. */
  const _isPlayerInTownStrict = () => _musicInLocationRect()
    && isPlayerInTown(_musicLocationType(), {
      mustBeInLocationRect: true, mustBeOutside: true,
      inLocationRect: true, inside: (cx.modes?.mode ?? 'exterior') !== 'exterior',
    });
  /** WHERE THE STORES ARE REACHED - in a town, on its streets or in any of its
   *  buildings: DFU's IsPlayerInTown(mustBeInLocationRect: true), not its mustBeOutside; never below ground. The Stores are a
   *  character's storage kept in town, and the bag is what is carried between. */
  const _storesReached = () => (cx.modes?.mode ?? 'exterior') !== 'dungeon' && _musicInLocationRect()
    && isPlayerInTown(_musicLocationType(), { mustBeInLocationRect: true, mustBeOutside: false, inLocationRect: true, inside: (cx.modes?.mode ?? 'exterior') !== 'exterior' });

  return { livingDangers, _foeSenses, useHooks, quickUse, quickSwap, quickSpell, quickOffHand, quickSwitchHand, tickQuickHold, useMagicItem, makeInventoryWindow, openBodyLoot, revealLocation, scryWhere, makeSpellbookWindow, toggleSpellbook, makeCharSheetWindow, partyMembersHere, questSyncTick, shareQuestWithParty, makeJournalWindow, _isPlayerInTownStrict, _storesReached };
}
