// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the cards' quest ends, the quest videos and foes, and the quest bridge's hooks (the world.js split, WORLD-SPLIT section 3).
// makeItemsQuestBridge(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { REVENANT_MIN_RENOWN } from '../../systems/revenant/revenant.js';
import { advanceOwnMinutes, ownMinutes, raisedMinutes, sharedClockOn, skyMinutes } from '../../systems/worldTick.js';
import { canFindPlace } from '../../ui/travel/travelMapDoor.js';
import { cureVampirism } from '../../systems/vampirism.js';
import { cureLycanthropy } from '../../systems/lycanthropy.js';
import { startInfection } from '../../systems/infection.js';
import { PLAYED_STEP_MAX_SECONDS } from '../../systems/quest/clock.js';
import { dateFromClassicMinutes, dateTimeString, midDateTimeString } from '../../systems/gameDate.js';
import { regionPriceAdjustment } from '../../systems/shopStock.js';
import { addGold, deductGold, deductGoldPieces, goldAmount, totalGoldAmount, setCrimeCommitted } from '../../systems/court.js';
import { announceQuestFoeSlain, questFoeName } from '../../ui/levelUp/levelNotice.js';
import { addEscortFace, dropEscortFace, escortQuestEnded } from '../../ui/hud/hudEscortFaces.js';
import { music } from '../../systems/music.js';
import { playerEntity, surfacePlayer } from '../../characters/playerEntity.js';
import { addItem } from '../../systems/inventory.js';
import { guildCardRoll, guildNameOfFaction } from '../../systems/card/cardSources.js';
import { iliacCardName, mintIliacCard } from '../../systems/iliac/iliacItems.js';
import { storedSession } from '../../net/accountClient.js';
import { tuoQuestEnded } from '../../systems/guild/tuoServices.js';
import { lootRarityOn } from '../../systems/loot/lootRarity.js';
import { renownOpens } from '../../systems/sigil/sigil.js';
import { appStorage } from '../../systems/appStorage.js';
import { createQuestBridge, tokensToRows } from '../quest/questBridge.js';
import { changeReputation, getReputation } from '../../systems/faction/factionRep.js';
import { isEquipped, unequipSlot } from '../../systems/equip.js';
import { makeItemPermanent } from '../../systems/quest/item.js';
import { activeMemberships, guildFactionIdOfGroup, guildInitiationQuestEnded, guildOfFaction, membershipOf } from '../../systems/guild/guilds.js';
import { resolveVariantGuild } from '../../systems/guild/guildVariants.js';
import { QUEST_INFO_RESOURCE_TYPE } from '../../systems/topicTree.js';
import { BUILDING_TYPES as TALK_BUILDING_TYPES } from '../../world/buildingNames.js';
import { raceDisplayName } from '../../systems/talk/talkSession.js';
import { endDisease, startDisease } from '../../systems/diseases.js';
import { getLocalizedLocationName, getLocalizedRegionName } from '../../systems/textManager.js';
import { _heldItemIndex } from './heldItems.js';
import { questlineHostDoors } from './questlineChoice.js';
import { breachNeedHolds } from '../../systems/questlines/qlLines.js';
import { gambitTableOn } from '../gambitTableGame.js';

export function makeItemsQuestBridge(cx) {
  const { _isPlayerInTownStrict, _makeEnemiesHostile, _questLoc, _questRegionIndex, _questStore, _spawnGuards, cam, cityGuards, exteriorFoes, foragingWait, giveReward, lockOn, mapDict, maps, navalOn, npcSession, player, playerTicker, questChatLine, questPack, questPlacePixel, questWorld, revealMemberGuildHalls, rumorMill, showQuestBox, topicTree, townTalk, undiscoverBuildingHere, voice, walkMode } = cx;

  // CARDS9 ("A guild's quest can pay a card of that guild"):
  // a guild quest done pays one of its guild's cards one time in three - the best its quester's rank in that guild
  // reaches (systems/card/cardSources.js guildCardRoll) - once a quest, however its end is heard again. Offline and online
  // alike: a card is an item, and the realm bounds what crosses (net/card/cardWorthLaw.js customs).
  // AUDIT CARDS-6 (the lane's latent): THE ONCE IS A CHARACTER'S. The set lives as long as the host, and an offline load
  // restores another character in place (save.js restorePlayer) with its quests at their own saved uids - so the bare uid
  // a first character was paid for stopped a second's restored quest of the same uid from paying. Keyed by the
  // character's id with the quest's. AUDIT CARDS-6 A4: and a temple's hall walked to its divine (the faction table).
  const cardQuestPaid = new Set();
  const cardQuestEnded = (q) => {
    if (!q?.questSuccess || !(q.factionId > 0)) return;
    const quest = String(q.uid ?? q.questName ?? '');
    const key = `${playerEntity.characterId ?? ''}|${quest}`;
    if (!quest || cardQuestPaid.has(key)) return;
    cardQuestPaid.add(key);
    const dict = townTalk.factionDict ?? null;
    const name = guildNameOfFaction(q.factionId, dict);
    const rank = Object.values(activeMemberships(playerEntity)).find((m) => m?.guild === name)?.rank ?? 0;
    const id = guildCardRoll(q.factionId, rank, Math.random, dict);
    const card = id ? mintIliacCard(id) : null;
    if (!card) return;
    addItem(playerEntity.items, card);
    try { townTalk.say(`The guild adds a card to your reward: ${iliacCardName(card).replace(/^Card: /, '')}.`); } catch { /* no talk host yet: the card is in the pack */ }
  };

  // MT-iii: ChangeFoeInfighting / ChangeFoeTeam's instance walk.
  // DFU filters the active-enemy database on QuestSpawn and matches
  // QuestResourceBehaviour.TargetSymbol; the port's quest-spawned
  // foes carry that behaviour at f.questBehaviour (questFoeHost's
  // bindQuestFoeHost), so HAVING one is being a quest spawn. The
  // symbol compare is name equality - the port mints a fresh
  // QuestSymbol per read, which no reference compare could match
  // (the same law AUDIT 24 recorded for isNPCDataEqual).
  const _questFoeInstances = (symbol) => {
    const want = symbol?.name ?? null;
    if (want == null) return [];
    // MT-iv: DFU's ActiveGameObjectDatabase is ONE database across
    // the scene, so the walk unions the INSIDE pool too - a quest
    // foe standing in a dungeon was unreachable, and since
    // SetComplete sits inside the instance loop the action re-ran
    // every machine tick for ever rather than completing.
    return [...exteriorFoes.foes, ...cityGuards.guards, ...(cx.modes?.liveQuestFoes?.() ?? [])].filter((f) =>
      !f.dead && f.questBehaviour && f.questBehaviour.targetSymbol?.name === want);
  };
  const buildQuestBridge = () => {
    const { _questVideos, questAudioSource } = cx;
    let questBridge;
  questBridge = createQuestBridge({
    data: questPack,
    world: questWorld,
    // the questlines' doors - the ask's box over this host's quest box, a quest foe standing in the
    // live pool (`ql gone`: exteriorFoes / the guards / the inside pool, by its behaviour's quest + symbol, the dead not
    // standing); the account service's claim door waits on its route (server.csv S12)
    ...questlineHostDoors({ showQuestBox, questFoeStands: (q, foe) => [...exteriorFoes.foes, ...cityGuards.guards, ...(cx.modes?.insideFoes?.() ?? [])].some((f) => !f.dead && f.questBehaviour?.questUID === q.uid && f.questBehaviour?.targetSymbol?.name === foe?.symbol?.name), claim: null, voice }),
    // GUIDE4: the two questions the quest lens asks of a target (GUIDE2's gates, the pause bag's own answers) - is the
    // place on the player's map, and which place does the player stand in - so the HUD's quest card can say "(you are
    // here)" and name only what the map holds.
    questWhere: { canFindPlace: (regionName, name) => canFindPlace(maps, mapDict, regionName, name, questPlacePixel), currentLocationName: () => _questLoc()?.name ?? '' },   // AUDIT GUIDE O3: every tick, so through the host's memo
    // TK-ii: the topic/dialog seams land in the tree (TalkManager's
    // own methods, 1:1; the machine's dialogLink/addDialog arg shapes
    // are already the C# ones)
    addQuestTopics: (quest) => topicTree.addQuestTopicsForQuest(quest),
    hasQuestTopics: (quest) => topicTree.dictQuestInfo.has(quest.uid),   // QREPAIR: a quest the talk never heard of (a received shared quest) gets its topics; one that has them is not re-added (that un-discovers residences)
    relinkQuestTopics: (quest) => topicTree.relinkQuestResources(quest),   // AUDIT 68 S29-share-topics: a shared-quest resync rebuilt its resources
    dialogLink: (uid, name, type, name2, type2) => topicTree.dialogLinkForQuestInfoResource(uid, name, type, name2 ?? null, type2 ?? QUEST_INFO_RESOURCE_TYPE.NotSet),
    addDialog: (uid, name, type, instantRebuild) => topicTree.addDialogForQuestInfoResource(uid, name, type, instantRebuild),
    removeQuestInfoTopics: (uid) => topicTree.removeQuestInfoTopicsForSpecificQuest(uid),
    // AUDIT 63 F0: Quest.cs:655's tombstone sweep - the SECOND of
    // DFU's two quest-side UndiscoverBuilding callers, through the same
    // closure the talk seam above takes.
    undiscoverBuilding: undiscoverBuildingHere,
    forceTopicListsUpdate: () => topicTree.forceTopicListsUpdate(),
    // FE1: the HUD escorting faces - AddFace/DropFace's world half
    // (declared by the bridge since Q4, mounted now) and the
    // quest-end sweep off the tombstone's OnQuestEnded.
    addFace: (r) => addEscortFace(r),
    dropFace: (r) => dropEscortFace(r),
    onQuestEnded: (q) => {
      // F96: GuildManager's ctor-registered listener (:45-47, :53-67),
      // which is the ONLY way into the Thieves Guild or the Dark
      // Brotherhood - their initiation quests carry no join action and
      // neither guild has a walk-in. FIRST, because GuildManager is
      // constructed long before the HUD; and SILENT, because
      // AddMembership pushes no welcome window the way the walk-in join
      // does.
      const initiated = guildInitiationQuestEnded(activeMemberships(playerEntity), q?.questName ?? '',
        !!q?.questSuccess, dateFromClassicMinutes(playerTicker.ownMinutes), _questStore());   // AUDIT-RR F2: the store, so Join()'s rep floor (RR1) runs on the initiation path too
      // AUDIT 63 F9: both guilds override Join() to reveal their hall
      // on the town map at once (ThievesGuild.cs:168-173,
      // DarkBrotherhood.cs:177-182) - the join is one of DFU's three
      // moments, and the only one that does not wait for a location.
      if (initiated.length) revealMemberGuildHalls();
      escortQuestEnded(q);
      cx.renownQuestEnded?.(q);   // RENOWN1: a quest done online pays its Renown XP
      cardQuestEnded(q);   // CARDS9: and a guild's quest, now and then, one of its guild's cards
      tuoQuestEnded(q, playerEntity);   // TUO-GUILDS: a quest done well raises the Adventurers Guild's regard
      cx.naval?.raidEnded(q);   // NAV-D: a raid the sea fight started - won (its leader down) or run out - ends its boarding
      cx.goQuest?.ended(q);   // the Go lane: the waves the server stands for it end with it, and the router's count of open quests frees its seat
    },
    // TK-i: the six rumor seams land in the mill (TalkManager's own
    // methods, 1:1)
    addQuestRumor: (uid, m) => rumorMill.addQuestRumorToRumorMill(uid, m),
    addProgressRumor: (uid, m) => rumorMill.addOrReplaceQuestProgressRumor(uid, m),
    addQuestorPostMessage: (uid, m) => rumorMill.addQuestorPostQuestMessage(uid, m),
    removeProgressRumors: (uid) => rumorMill.removeQuestProgressRumorsFromRumorMill(uid),
    removeQuestorPostMessage: (uid) => rumorMill.removeQuestorPostQuestMessage(uid),
    removeQuestRumors: (uid) => rumorMill.removeQuestRumorsFromRumorMill(uid),
    classicSeconds: () => playerTicker.ownMinutes * 60,   // TIME3 (Online-Time-Arc.md 6.3): the quest's clock is the CHARACTER's own - its countdowns, intervals and tombstones; a rest spends it (the one clock offline)
    skySeconds: () => skyMinutes() * 60,   // TIME3: a quest's hour, date and season are the sky's
    worldSeconds: () => playerTicker.classicMinutes * 60,   // TIME3: the event clock - the journal's dates are stamped on it
    raisedSeconds: () => raisedMinutes() * 60,   // TIME3: the session's raises - QCLOCK-WORLD: a countdown charges none of them
    questClockStepMax: () => (sharedClockOn() ? PLAYED_STEP_MAX_SECONDS : Infinity),   // WORLD7: online a quest clock charges PLAYED time - one step a frame, the time away forgiven (WORLD5 stood every clock down, and no delay ever ran)
    sharedClock: () => sharedClockOn(),   // GUARD-ONLINE: a guarded quest's window online is the player's arrival's
    handOver: (q, hand) => (cx.realmSession ? Promise.resolve(cx.realmSession.hand(hand)).then((r) => { if (r?.ok) cx.saveSoon?.changed?.(); return r; }) : { ok: false, error: 'realm-only' }),   // the grant is the realm character's this tab joined; no session, nothing asked. A granted item lives only in this tab's document, so a save follows at once: a checkpoint already in flight carries a copy from before it
    // the storyline layer's doors. No three-card picker and no S66 grant route stand in this host yet
    // (the layer hands the named piece through offerReward and queues marks/recipes until the route answers), and no
    // professions-book door learns a recipe by id; a `starfall` need never holds - no Festival host is in this tree.
    offerPieces: null,
    questlineGrant: null,
    learnRecipe: () => false,
    registered: () => { const s = storedSession(appStorage()); return !!s && s.kind !== 'guest'; },
    need: (n) => (n === 'lootRarity' ? lootRarityOn() : n === 'kingsGambit' ? gambitTableOn() : n === 'naval' ? navalOn() : n === 'renown' ? renownOpens(REVENANT_MIN_RENOWN) : n === 'breach' ? breachNeedHolds() : n !== 'starfall'),   // DAGON-Q: the held breach step stays shut in the game as in the harness
    giverPlace: () => ((cx.modes?.mode ?? 'exterior') === 'interior' && cx.modes?.interiorBuilding?.buildingType === TALK_BUILDING_TYPES.Tavern ? 'tavern' : null),   // QV6: the social door's place - someone with work in a tavern
    playerEntity,
    // AUDIT 24 (the seven-slice sweep): three more seams the bridge has
    // declared since Q2/Q3 that this host never answered. The bridge's
    // ctx surface has the same trapdoor questWorld had - every read is
    // `ctx.x?.()`, so an unmounted one evaporates in silence.
    //
    // TalkManager.RemoveNpcQuestor (:2602-2605): the offer window's ONE
    // constructor side effect. npcSession has carried it since TK-iv
    // and nothing called it, so a townsperson who was offered work
    // stayed in npcsWithWork for ever - re-offering the same quest
    // every time the player talked to them.
    removeNpcQuestor: (seed) => npcSession.removeNpcQuestor(seed),
    // MakePcDiseased / CurePcDisease over the S18 system, which has
    // been ported since its own slice and wired to nothing here.
    makePcDiseased: (diseaseType) => { startDisease(playerEntity, diseaseType, Math.floor(ownMinutes() / 1440)); surfacePlayer(); },   // AUDIT LIVED1 B (P1/S2/R1): the disease's day is the CHARACTER's - its rounds walk their clock, and a world's-day stamp days away gave back or billed the gap at once
    // QAE-2: InfectPlayerWith - the stage-one infection through the S18 system, the bite path's own acceptance law
    infectPlayer: (key) => { startInfection(playerEntity, key, { day: Math.floor(ownMinutes() / 1440), regionIndex: _questRegionIndex() }); surfacePlayer(); return true; },
    // QAE-2: WithinUnits / CurrentInBlockPixel read the feet the standing watch reads
    playerScenePosition: () => [...(walkMode && cx.playerSpawned ? player.pos : cam.pos)],
    cureDisease: (diseaseType) => {
      for (const a of playerEntity.activeEffects ?? []) {
        if (a.kind === 'disease' && a.disease === diseaseType && !a.ended) endDisease(a);
      }
      surfacePlayer();
    },
    // V2d: CurePcDisease's other two arms (`cure vampirism` /
    // `cure lycanthropy` - $CUREVAM's and $CUREWER's own last acts),
    // declared by the bridge since Q4 and wired to nothing here. The
    // RaiseTime(60) minute is the bare clock move both cures take.
    endVampirism: () => {
      if (cureVampirism(playerEntity, { advanceMinutes: (m) => advanceOwnMinutes(m) })) surfacePlayer();   // LIVED1: the cure's minute is the character's own time (AUDIT LIVED1b D3: DFU's RaiseTime(60) is SECONDS - VampirismEffect.cs:302/308)
    },
    endLycanthropy: () => {
      if (cureLycanthropy(playerEntity, {
        nowMinutes: Math.floor(ownMinutes()),
        advanceMinutes: (m) => advanceOwnMinutes(m),   // LIVED1: the cure's minute, the character's own (AUDIT LIVED1b D3: LycanthropyEffect.cs:473/487)
      })) surfacePlayer();
    },
    // Q5: the un-pended quest actions' doors. setPlayerCrime rides
    // the ONE setter (V4's SuppressCrime gate); the pieces pair is
    // PayMoney's `gold` arm (coins alone, letters excluded);
    // raiseTime is TrainPc's bare three-hour move; the guards call
    // is F036's witness-arm caller with the live pool; the enemy
    // pair walks THIS host's exterior pools (a foe already dead or
    // a guard already spawned simply passes through).
    setPlayerCrime: (crime) => setCrimeCommitted(playerEntity, crime),
    getGoldPieces: () => goldAmount(playerEntity),
    deductGoldPieces: (n) => deductGoldPieces(playerEntity, n),
    raiseTime: (seconds) => advanceOwnMinutes(seconds / 60),   // LIVED1: a quest's RaiseTime (TrainPc's hours) is the character's own time - offline the one clock
    waitOnline: (seconds, quest) => { foragingWait.add(seconds, quest?.displayName ?? null); },   // FORAGE4: online, QAE's raise time is a wait too (MERGE 2: and the character's own time, raiseTime above)
    ownMinutes: () => ownMinutes(),   // AUDIT LIVED1 D: TrainPc's training stamp, on the clock the guild's gate reads
    // ROAD-B: through the host's ONE entry, so a quest that calls the
    // watch on a player standing in a tavern gets the indoor arm too.
    spawnCityGuards: (immediate) => _spawnGuards(!!immediate),
    // ROAD-B: GameManager.cs:790-806 through the ONE law
    // (hostCombat.makeEnemiesHostile), over the whole active database
    // (`_liveEnemyDatabase` - the inside host's pool included; a quest
    // that turns the room hostile fires wherever the player is).
    // The private copy this replaced also called makeHostileToPlayer
    // on every foe it flipped, which is a DIFFERENT law
    // (MakeEnemyHostileToAttacker) that DFU does NOT run here - it
    // handed the player's position and a 200-tick pursuit to every
    // enemy in the scene where C# sets one boolean and lets them find
    // the player through their own senses.
    makeEnemiesHostile: _makeEnemiesHostile,
    clearEnemies: () => {
      for (const f of [...exteriorFoes.foes]) { if (!f.dead) exteriorFoes.removeFoe(f); }
      lockOn.unlock();   // AUDIT 62 F16: a removed foe is never flagged dead, so the lock must be let go here
    },
    questFoeInstances: _questFoeInstances,
    // QAE-2: WithinUnits' standing resource - the foe's feet off the MT-iv walk; a quest item's flat waits on worldModes' own seam
    resourcePosition: (r) => (r?.isFoe
      ? (_questFoeInstances(r.symbol)[0]?.ai?.feet ? [..._questFoeInstances(r.symbol)[0].ai.feet] : null)
      : r?.isItem ? (cx.modes?.questItemPosition?.(r) ?? null) : null),
    playerRaceName: () => (playerEntity.race ? raceDisplayName(playerEntity.race) : null),   // %ra is BirthRaceTemplate.Name (MacroHelper.cs:942-945) - "Dark Elf", not the CamelCase key
    getReputation: (fid) => { const s = _questStore(); return s ? getReputation(s, fid) : 0; },
    changeReputation: (fid, amount, propagate) => { const s = _questStore(); if (s) changeReputation(s, fid, amount, propagate); },
    changeLegalRep: (amount) => questWorld.changeLegalRep(amount),
    // AUDIT 39: PayMoney's `money` arm gates on GetGoldAmount - coins
    // PLUS letters of credit - which is what deductGold then spends.
    getTotalGold: () => totalGoldAmount(playerEntity),
    deductGold: (n) => deductGold(playerEntity, n),
    addGold: (n) => addGold(playerEntity, n),
    addHUDText: (t) => townTalk.say(t),
    // The tokens arrive ALREADY expanded and already chunked - the
    // read moved back to queue time where Quest.cs:785 does it.
    showPopup: (q, tokens) => {
      const rows = tokensToRows(tokens);
      if (!rows.length) return;
      showQuestBox({ rows });
      voice.popup(q, tokens);
      questChatLine(rows.join(' '));   // QUEST-NOTE: the box's words kept in the chat, where a box closed too soon can be read again
    },
    // QUEST-NOTE (a player: "killed the mage in question, but TUO never popped up saying the mage was killed"):
    // a quest's foe fell - the HUD strip's row and a chat line, whatever the quest's script says
    questFoeKilled: (q, foe) => {
      const who = questFoeName(foe);
      const quest = q?.displayName || null;
      const of = Math.max(1, foe?.spawnCount | 0), done = Math.max(0, foe?.killCount | 0);
      announceQuestFoeSlain({ who, quest, done, of, key: `${q?.uid}|${foe?.symbol?.name ?? who}` }, { say: (t) => townTalk.say(t) });
      questChatLine(`${who} slain${of > 1 ? ` (${Math.min(done, of)}/${of})` : ''}.`);
    },
    showPrompt: (q, message, respond) => {
      const tokens = message.getTextTokens(-1, q.rolls);
      voice.popup(q, tokens);
      return showQuestBox({
        rows: tokensToRows(tokens),
        buttons: 'YesNo',
        onYes: () => { respond(true); return []; },
        onNo: () => { respond(false); return []; },
      });
    },
    // QG1: PromptMulti's 2-4 button box. The buttons are BUTTONS.RCI
    // record numbers (the C# casts them to MessageBoxButtons unchecked
    // and the box loads the art by record); the click answers the
    // NUMBER back and the action routes by value. No cancel and no
    // click-through - AllowCancel false, ClickAnywhereToClose false
    // (PromptMulti.cs:87-88) - which is ServiceFlowWindow's
    // buttonsMulti contract.
    showPromptMulti: (q, message, buttons, respond) => {
      const tokens = message.getTextTokens(-1, q.rolls);
      voice.popup(q, tokens);
      return showQuestBox({
        rows: tokensToRows(tokens),
        buttonsMulti: buttons,
        onButton: (b) => { respond(b); return []; },
      });
    },
    // QV1: PlayVideo's door, live - ten corpus quests write `play
    // video N` (the main-quest ANIMs) and the line warned-and-dropped.
    // The player is the infection lane's own mount (ui/videoPlayer,
    // the DaggerfallVidPlayerWindow shape; it owns the frame loop for
    // its lifetime), pushed OFF the tick's frame for the same
    // re-entrancy reason. EndOnAnyKey is FALSE - PlayVideo.cs:78's
    // own assignment - and Escape still skips any video (AUDIT 26
    // F151: GetBackButtonDown is its own disjunct). NEVER TRAPS: a
    // missing or undecodable ANIM costs the video and the quest rolls
    // on - SetComplete already ran at the push, exactly as in C#.
    // CRUX1: IN TURN. Two videos due on one tick (the ending's video
    // 3 and the totem-holder's) used to start two players over one
    // canvas; DFU pushes each onto the UI stack and the second shows
    // when the first pops (systems/quest/videoQueue.js). Still off the
    // tick's frame, still never trapping.
    playVideo: (name) => { _questVideos(name); },
    // E6: THE BUSY SKIP, DFU's own. PlaySound.cs:110-116 is
    // `if (source != null && !source.IsPlaying()) { source.PlayOneShot(
    // ...); lastTimePlayed = gameSeconds; }` over the ONE
    // DaggerfallAudioSource the QuestMachine carries - so a quest sound
    // that comes due while the last one is still ringing is DROPPED,
    // and because lastTimePlayed is only re-stamped by a real play the
    // interval stays due and the action tries again on the next tick.
    // (timesPlayed has already been spent by then, at PlaySound.cs:106
    // - the count budget burns down whether or not a sound came out.
    // That half is the action's, and it has always been verbatim.)
    // The stamp is returned WHENEVER the source was idle, even if the
    // clip itself failed to start: DFU stamps it beside PlayOneShot,
    // which swallows a missing clip in silence.
    // AUDIT 58: the id is the Quests-Sounds table's `id` column, a
    // DAGGER.SND record ID - PlaySound.cs:74-75 resolves it through
    // SoundReader.GetSoundIndex before :112 plays the INT overload.
    // The port moved the resolution behind this hook (Ledger A), and
    // the hook never did it: `386, vengence` rang record INDEX 386
    // (MaleGasp) instead of the record whose id is 386, and the
    // table's out-of-range ids (`11146, halt`) rang nothing at all.
    // QUIET-VENGEANCE: the skip, the ID door and the quiet sounds are the source's one body (playQuestSound).
    playSound: (id) => questAudioSource.playQuestSound(id),
    // PlaySong hands a MIDI.BSA record name; the SongFiles member was
    // resolved in the action (systems/song/songFiles.js), which is where
    // DaggerfallSongPlayer.Play does it. DFU's quest song plays ONCE
    // and SongManager's `!songPlayer.IsPlaying` arm then restores the
    // context track; the port's songs LOOP (Ledger A, "THE SONG
    // SCHEDULER"), so a quest song holds until the music context
    // changes instead. That is the loop row's consequence, not a
    // second departure.
    playSong: (name) => music.playSong(name),
    giveItemToPlayer: (dfItem, front = false) => { playerEntity.items = playerEntity.items || []; addItem(playerEntity.items, dfItem, front ? 'front' : 'back'); surfacePlayer(); },   // AUDIT 64 F54: GivePc.cs:179/:186 and GetItem.cs:83 pass AddPosition.Front; QuestResourceBehaviour.cs:421 passes none (Back)
    removeItemFromPlayer: (dfItem) => {
      const items = playerEntity.items ?? [];
      const i = _heldItemIndex(dfItem);
      if (i < 0) return;
      if (isEquipped(items[i])) unequipSlot(playerEntity, items[i].equipSlot);
      items.splice(i, 1);
      surfacePlayer();
    },
    playerHasItem: (dfItem) => _heldItemIndex(dfItem) >= 0,
    carriesQuestItem: (res) => (playerEntity.items ?? []).some((it) =>
      it.questItem && it.questUID === res.parentQuest?.uid && it.questSymbol?.name === res.symbol?.name),
    releaseQuestItem: (uid, res) => {
      // ReleaseQuestItemForReoffer's player-side sweep: unequip + drop
      // every held copy of the quest item.
      const items = playerEntity.items ?? [];
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        if (!(it.questItem && it.questUID === uid && it.questSymbol?.name === res.symbol?.name)) continue;
        if (isEquipped(it)) unequipSlot(playerEntity, it.equipSlot);
        items.splice(i, 1);
      }
      surfacePlayer();
    },
    makeHeldQuestItemsPermanent: (uid, sym) => {
      for (const it of playerEntity.items ?? []) {
        if (it.questItem && it.questUID === uid && it.questSymbol?.name === sym?.name) makeItemPermanent(it);
      }
    },
    // RW1: OfferToPlayerWithQuestComplete's world half (GivePc.cs
    // :150-171 + :189-196). The reward is a DROPPED LOOT container at
    // the player - "CreateDroppedLootContainer(PlayerObject, ...)" -
    // and the inventory opens over it as its remote target when the
    // QuestComplete box the action just raised CLOSES (the
    // messageBox.OnClose law). The mode that owns the ground mints
    // the pile: the dungeon through its own droppedLoot, everywhere
    // else this host's - the same split the inventory's onDrop rides.
    // A reward left untaken stays a pile at the player's feet,
    // exactly as DFU's container persists.
    offerReward: (q, dfItem) => {
      // FORAGE4: behind the wait, after its box - the box's order kept. AUDIT 28 F6: and KEPT - the item rides the wait's
      // record in the save, so a reload mid-wait gives it still (a closure held in memory went with the page)
      if (foragingWait.holds()) foragingWait.hold(() => giveReward(dfItem), { reward: dfItem });
      else giveReward(dfItem);
    },
    // IsPlayerInTown(true, true), through the one closure S40 gave it.
    // That closure replaced `locationType <= 2`, which is City /
    // Hamlet / Village and drops the four types PlayerGPS also counts
    // (HomeFarms, HomeWealthy, the standalone Tavern and
    // ReligionTemple) - and which never tested `mustBeOutside` at all,
    // so "in town, outdoors" was true while standing in a shop.
    isPlayerInTown: () => _isPlayerInTownStrict(),
    partySize: () => cx.social?.party?.members?.length ?? 1,   // REALM P0.4: a shared quest's gold is paid in the party's shares (online; offline no party)
    getGuild: (fid) => {
      const dict = townTalk.factionDict ?? null;
      const g = guildOfFaction(fid, resolveVariantGuild(dict), dict);
      if (!g) return null;
      const m = membershipOf(activeMemberships(playerEntity), g);
      return { guildGroup: g.guildGroup, rank: m?.rank ?? 0, power: _questStore()?.dict.get(g.factionId)?.power ?? 0, isNonMember: !m };
    },
    regionPriceAdjustment: () => regionPriceAdjustment(playerEntity, _questLoc()?.regionIndex ?? 0),
    // ROAD-B B4: the offer flow's own seam. The FLAG that stood here
    // ("this host never stands inside a castle interior") named the
    // wrong question - IsPlayerInsideCastle is not a building-side
    // check at all, it is the DUNGEON block's CastleBlock flag
    // (GameManager.cs:420-423 -> PlayerEnterExit.cs:136-139/:338), and
    // this host mounts the dungeon. Hardcoded false, GetQuest's castle
    // arm (DaggerfallQuestOfferWindow.cs:34) removed the questor from
    // every castle NPC it offered from, and the failed-get-quest
    // message (:86, "do not appear inside castles in classic") printed
    // in the throne room.
    isPlayerInsideCastle: () => cx.modes?.insideDungeonCastle ?? false,
    getGuildFactionId: (g) => guildFactionIdOfGroup(g),
    // the notebook's headers (DaggerfallDateTime's two shapes, the
    // gameDate laws; CityName is the current location's name with the
    // region as DFU's no-location fallback)
    dateTimeString: () => dateTimeString(dateFromClassicMinutes(skyMinutes())),   // TIME1: the date the player sees
    midDateTimeString: () => midDateTimeString(dateFromClassicMinutes(skyMinutes())),
    // L10N3e: MacroHelper.CityName as it is shown (PlayerNotebook.cs:114) - the location by its MapId
    // (MacroHelper.cs:571), else the region by its index (:573); the header is written in the language of the moment
    cityName: () => { const loc = _questLoc(); return loc?.name != null ? getLocalizedLocationName(loc.mapTableData?.mapId, loc.name) : getLocalizedRegionName(_questRegionIndex(), () => questWorld.currentRegionName()); },
    // L10N5: what a header records, for a load to draw it in its own language - the minute, and the place as ids
    noteMinutes: () => skyMinutes(),
    notePlace: () => { const loc = _questLoc(); return loc?.name != null ? { mapId: loc.mapTableData?.mapId ?? null, name: loc.name } : { region: _questRegionIndex(), name: questWorld.currentRegionName() }; },
  }, { label: 'world.js' });
    return questBridge;
  };

  return { buildQuestBridge };
}
