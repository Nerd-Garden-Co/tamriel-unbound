// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the talk host - the topic tree, the NPC session, the answer pipeline (the world.js split, WORLD-SPLIT section 3).
// makeItemsQuestTalk(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { revenantRumor } from '../../systems/revenant/revenant.js';
import { racialSuppressTalk } from '../../systems/lycanthropy.js';
import { getNameBankOfRegion, getRandomFullName, GENDERS, fullName as nameHelperFullName } from '../../characters/nameHelper.js';
import { plainLines } from '../shared.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { isShelved } from '../../systems/quest/quest.js';
import { activeMemberships } from '../../systems/guild/guilds.js';
import { tokenRows } from '../../ui/messageBox.js';
import { messageBox } from '../../systems/notify.js';
import { isFaction2RelatedToFaction1 } from '../../systems/faction/factionRelations.js';
import { expandQuestMessage } from '../../systems/quest/questMacros.js';
import { QUESTION_TYPE, TopicTree } from '../../systems/topicTree.js';
import { NPCSession } from '../../systems/npcSession.js';
import { getCourtOfCurrentRegion, getPeopleOfCurrentRegion, getReactionToPlayer } from '../../systems/talk/talk.js';
import { BUILDING_TYPES as TALK_BUILDING_TYPES } from '../../world/buildingNames.js';
import { AnswerPipeline, specialDungeonName, TALK_STRINGS } from '../../systems/answerPipeline.js';
import { expandMessageBoxTokens, expandRandomTextRecord as expandTalkRecord } from '../../systems/talk/talkMacros.js';
import { TOKEN_TEXT } from '../../formats/textRsc.js';
import { OATH_RACE_INDEX } from '../../systems/talk/talkSession.js';
import { bumpSeed } from '../../formats/dfRandom.js';
import { discoverBuilding, discoveredBuildings } from '../../systems/discovery.js';
import { localizedText } from '../../systems/textManager.js';

export function makeItemsQuestTalk(cx) {
  const { RACE_BY_NAME_BANK, _questLoc, _questRegionIndex, _questStore, expandQuestTokens, maps, questBuildingSource, questWorld, rumorHere, rumorMill, talkBuildingCompassDirection, townTalk, undiscoverBuildingHere } = cx;

  // The topic tree beside the mill. The quest topic/dialog-link seams land here; the tree's window consumers (the
  // Tell-me-about page, the quest Where-is entries) mount later, and the position half of BuildingInfo (the compass)
  // rides a separate step. QuestMachine.GetAllActiveQuests (:849-859) has one definition: the topic tree reads it,
  // and so does the exterior automap's residence-plate arm (ExteriorAutomap.cs:686), which walks the same set.
  const activeQuestIds = () => [...(cx.questBridge?.machine.quests.values() ?? [])].filter((q) => !q.questTombstoned && !isShelved(q)).map((q) => q.uid);   // QUEST-SHELF: a quest set aside is no live one
  const buildTopicTree = () => {
  const topicTree = new TopicTree({
    getQuest: (questID) => cx.questBridge?.machine.getQuest(questID) ?? null,
    getAllActiveQuestIds: activeQuestIds,
    currentRegionIndex: () => _questRegionIndex(),
    currentRegionName: () => questWorld.currentRegionName(),
    currentLocationName: () => _questLoc()?.name ?? '',
    currentMapId: () => _questLoc()?.mapTableData?.mapId ?? 0,
    isPlayerInside: () => (cx.modes?.mode ?? 'exterior') !== 'exterior',
    isPlayerInsideBuilding: () => (cx.modes?.mode ?? 'exterior') === 'interior',
    isPlayerInsideCastle: () => cx.modes?.insideDungeonCastle ?? false,   // ROAD-B B4: GameManager.IsPlayerInsideCastle, LIVE (see the note on the pipeline mount below)
    currentBuildingKey: () => cx.modes?.interiorBuilding?.buildingKey ?? -1,
    getBuildingList: () => townTalk.directory,
    exteriorBuildings: () => _questLoc()?.exterior?.buildings ?? null,
    factionName: (id) => townTalk.factionDict?.get(id)?.name ?? '',   // the record's own name: the tree shows it through GetLocalizedFactionName by the id (L10N3e, topicTree.js; GetFactionName, PersistentFactionData.cs:307-313)
    addOrReplaceQuestProgressRumor: (uid, m) => rumorMill.addOrReplaceQuestProgressRumor(uid, m),
    // F099: TalkManager.cs:2958 passes onlyIfResidence=TRUE and the
    // quest Place's buildingName - the bridge used to drop both, so
    // the store's refusals were never reachable from the talk seam.
    undiscoverBuilding: undiscoverBuildingHere,
    talkPartner: () => cx.npcSession.lastTargetStaticNPC ?? cx.npcSession.lastTargetMobileNPC ?? null,
    onTopicListsUpdated: () => {},   // the talk window's refresh is TK-v's
  });
    return topicTree;
  };
  const buildNpcSession = () => {
    const { topicTree } = cx;
  // TK-iv: THE NPC SESSION - the module that chooses the NPC the mill,
  // the tree and the pipeline all answer for. Its questor door is what
  // finally opens a quest offer from a plain static-NPC click.
  const npcSession = new NPCSession({
    // TalkManager.cs:2620-2628: the racial override is TalkToNpc's first door ("Also doing suppression here to
    // prevent talk window flashing open and closed in some cases", :2620-2621), before the reaction/rejection gate at
    // :2630 and before any greeting is computed. This dep had no writer, so the port ran the whole greeting body (the
    // mid-greeting rejection's DFRandom draw, ResetNPCKnowledge and the three tone resets) and only refused at the
    // window door. LycanthropyEffect.cs:423-437 is the one override that answers true.
    suppressTalk: () => racialSuppressTalk(playerEntity)?.text ?? null,
    factionData: (id) => _questStore()?.dict.get(id) ?? null,
    factionName: (id) => _questStore()?.dict.get(id)?.name ?? '',
    peopleOfCurrentRegion: () => getPeopleOfCurrentRegion(_questStore()?.dict ?? null, _questLoc()?.regionIndex ?? -1)?.id ?? 0,
    // PlayerGPS.GetCourtOfCurrentRegion, through the same store and the same region index its People sibling below
    // reads. This was hardcoded 0, which is not "absent": 0 is a real faction id, so a palace interior and the three
    // generic Random_* factions resolved to whatever faction 0 is rather than to nothing. A region whose court cannot
    // be resolved answers 0 as the bridge's own no-faction value (DFU throws; talk.js's getter returns null and the
    // decision is made here, its sibling's convention).
    courtOfCurrentRegion: () => getCourtOfCurrentRegion(_questStore()?.dict ?? null, _questLoc()?.regionIndex ?? -1)?.id ?? 0,
    currentLocationIndex: () => _questLoc()?.locationIndex ?? 0,
    nameBankOfCurrentRegion: () => getNameBankOfRegion(_questRegionIndex()),   // the POLITIC-derived index, like every other region read - the location's is -1 across the whole wilderness
    // GetQuestorName (TalkManager.cs:2586-2590) is srand(entry nameSeed) then NameHelper.FullName over the entry's
    // own nameBank, not the region's, so this is not talkMcp's one-argument form. Unmounted, %pqn in the "any work"
    // answers (8076/8077) named nobody while still spending the seeded roll.
    fullName: (nameBank, gender) => nameHelperFullName(nameBank, gender),
    buildingType: () => (cx.modes?.interiorBuilding?.buildingType === TALK_BUILDING_TYPES.Palace ? 'Palace' : null),
    isPlayerInsideCastle: () => cx.modes?.insideDungeonCastle ?? false,   // ROAD-B B4: GameManager.IsPlayerInsideCastle, LIVE (see the note on the pipeline mount below)
    guildMemberships: () => Object.entries(activeMemberships(playerEntity))
      .map(([factionId]) => ({ factionId: Number(factionId) })),
    guildOfBuildingFaction: () => null,   // TK-v wires the guild MCP
    sgroupReputation: (sgroup) => playerEntity.sGroupReputations?.[sgroup] ?? 0,
    reactionToPlayer: (faction) => (faction ? getReactionToPlayer(faction, playerEntity) : 0),
    // TalkToNpc (TalkManager.cs:2649) expands the greeting through ExpandRandomTextRecord (:3580-3587): one random
    // variant, the full macro pass, TokensToString with no separator. The same seam the pipeline below is given: the
    // greeting ladder (7206-7209) and the guild table (8550-8571) carry %pcf/%pcn/%cn/%oth, and a line-join printed
    // those raw. `talkMcp` is the next statement's closure and only runs at talk time.
    expandRandomTextRecord: (id) => expandTalkRecord(id, talkMcp()),
    randomTokens: (id) => townTalk.variantTokens(id),
    questorPostMessages: () => rumorMill.dictQuestorPostQuestMessage,
    getQuest: (questID) => cx.questBridge?.machine.getQuest(questID) ?? null,
    isNPCDataEqual: (a, b) => !!cx.questBridge?.machine.isNPCDataEqual(a, b),
    isLastNPCClickedAnActiveQuestor: () => !!cx.questBridge?.machine.isLastNPCClickedAnActiveQuestor(),
    expandQuestMessage: (quest, tokens, reveal) => expandQuestMessage(quest, tokens, reveal),
    assembleTopicListPerson: () => topicTree.assembleTopicListPerson(),
    assembleTopicLists: () => topicTree.assembleTopicLists(),
    // `rebuildTopicLists` is ONE TalkManager field: the tree raises it
    // and StartNewConversation spends it
    needsTopicListRebuild: () => topicTree.rebuildTopicLists,
    clearTopicListRebuild: () => { topicTree.rebuildTopicLists = false; },
    raiseTopicListRebuild: () => { topicTree.rebuildTopicLists = true; },
    getBuildingList: () => topicTree.getBuildingList(),
    clearQuestInfo: () => topicTree.dictQuestInfo.clear(),
    clearRumorMill: () => { rumorMill.listRumorMill.length = 0; },
    setupRumorMill: () => {},   // the mill's list is never null in JS - TK-i recorded the no-op
    resetNPCKnowledge: () => topicTree.resetNPCKnowledge(),
    resetToneSession: () => cx.answerPipeline.resetToneSession(),
    resetQuestionSession: () => cx.answerPipeline.startNewConversation(),
    /** AUDIT 63 F3: DaggerfallUI.MessageBox, all three overloads
     *  TalkToNpc uses (DaggerfallUI.cs:1328, :1346, :1355). Every one
     *  builds a DaggerfallMessageBox and lands in
     *  DaggerfallMessageBox.SetTextTokens (:432-441), whose body is
     *  `if (expandMacros) MacroHelper.ExpandMacros(ref tokens, mcp);
     *  label.SetText(tokens);` - so the box ALWAYS expands, and it is
     *  a modal ClickAnywhereToClose parchment, never AddHUDText.
     *
     *  This seam did neither. It joined raw tokens with ' ' and handed
     *  the result to hud.add, so the mid-greeting rejection
     *  (TalkManager.cs:2641-2646, ~31% of first conversations with a
     *  non-Province-parented static NPC at rep 0) printed literal
     *  %pcf/%pcn/%cn from the 8550-8571 guild table as a HUD line -
     *  the same table the ACCEPTED arm two rows up already expands.
     *
     *  Three arms, each DFU's:
     *  - int   -> GetRSCTokens(id), the WHOLE record with no draw
     *            (DaggerfallMessageBox.cs:443-450 / TextProvider.cs
     *            :167-188). The old `lines(x)` was GetRandomTokens'
     *            sibling and additionally burned a rolls() value per
     *            refusal that DFU never spends.
     *  - array -> the tokens as given (:1355-1362).
     *  - string-> SetText(string) tokenizes into one Text token and
     *            falls into the same SetTextTokens (:405-408), so the
     *            suppressTalk message expands too.
     *  The macro pass is NULL-mcp - see expandMessageBoxTokens. */
    messageBox: (x) => {
      const tokens = typeof x === 'number' ? townTalk.recordTokens(x)
        : (Array.isArray(x) ? x : [{ formatting: TOKEN_TEXT, text: String(x ?? '') }]);
      // tokenRows answers { text, center } records (TEXT.RSC carries
      // its own per-row alignment); plainLines is the port's
      // established flattening for ActionTextBox's string rows.
      const rows = plainLines(tokenRows(expandMessageBoxTokens(tokens, talkMcp()))) ?? [];
      // the ROWS are AUDIT 63 F3's, untouched - the three
      // arms, the expansion and the flattening all still mint what
      // they minted. Only the WINDOW moved: townTalk.showBox built an
      // ActionTextBox in the town's slot by hand, and the three talk
      // refusals (TalkManager.cs:2626/:2632/:2645) are
      // DaggerfallUI.MessageBox, i.e. a PushWindow over the talk
      // window the player is standing in (DaggerfallUI.cs:1346-1353,
      // UserInterfaceManager.cs:79-91). The seam's default push is
      // that, and it now reaches an interior or dungeon host too.
      messageBox(rows.length ? rows : [localizedText('youGetNoResponse', 'You get no response.')]);
    },
    pushTalkWindow: () => {},   // TK-v opens the window
    onTargetChanged: () => {},  // TK-v repaints the portrait and name
    rolls: Math.random,
  });
    return npcSession;
  };
  /** NameHelper.FullName for the current region's bank - the two name
   *  macros (%fn, %mn) draw it (TalkManagerMCP.cs:60-71).
   *  the bank is PlayerGPS.CurrentRegionIndex's, which is
   *  the POLITIC-derived index _questRegionIndex answers - the current
   *  LOCATION's regionIndex is -1 across the whole wilderness and fell
   *  through getNameBankOfRegion to Breton, the same drift AUDIT 24
   *  fixed on the quest side. */
  const talkFullName = (gender) => nameHelperFullName(getNameBankOfRegion(_questRegionIndex()), gender);

  /** TalkManagerMCP's context: the two engine objects plus the host
   *  data the thirteen handlers read. Built lazily because the
   *  pipeline it names is constructed on the next statement. */
  const talkMcp = () => ({
    pipeline: cx.answerPipeline,
    session: cx.npcSession,
    randomTokens: (id) => townTalk.variantTokens(id),
    // TextProvider.GetRandomText picks ONE Text token out of
    // the record's flat pool (:250-268). Joining every line of every
    // variant with a space is not that - %oth read all eight oaths at
    // once, in one breath.
    randomText: (id) => townTalk.randomText(id),
    // TalkManagerMCP.Name (:51-58): an empty GreetingNameNPC falls through to MacroHelper.GetRandomFullName, whose
    // gender is a coin flip on the DFRandom stream (:333-341), not Male. One home, in nameHelper.js beside its
    // GetRandomNameBank sibling.
    randomFullName: () => getRandomFullName(_questRegionIndex()),
    fullName: (gender) => talkFullName(gender === 'female' ? GENDERS.Female : GENDERS.Male),
    localizedText: (key) => TALK_STRINGS[key] ?? '',
    // E7: THE ONE GAMEMANAGER. MacroHelper's GLOBAL rows read
    // `GameManager.Instance` - PlayerEntity, PlayerGPS, WorldTime -
    // and DFU has exactly one of it whichever context provider is
    // expanding. The port's stand-in is the quest machine's macro
    // hooks (questWorld + the player/clock seams), so the talk MCP
    // rides the SAME bundle rather than a private copy: %pcn/%pcf/
    // %pcl/%ra/%cn/%crn/%dat/%tim/%ltn/%ct/%fa..%fpa and the rest of
    // the table resolve here exactly as they do in a quest message.
    // (AUDIT 39 #107 had wired four of them by hand - playerName,
    // playerRace, cityName - because expandTalkMacros substituted the
    // empty string for everything its 26-row table missed. The table
    // is whole now and those hand-wires are the hooks'.)
    hooks: cx.questBridge?.machine.macroContext()?.hooks ?? null,
    playerGender: () => playerEntity.gender,   // Honorific's read (GetHonoric)
    toneIndex: () => townTalk.toneIndex(),
    // PlayerGPS.GetRaceOfCurrentRegion, through the same REGION_RACES
    // table getNameBankOfRegion reads
    // over the POLITIC-derived region index, like every
    // other region read - the location's regionIndex is -1 across the
    // whole wilderness and sent this to Breton everywhere outdoors.
    raceOfCurrentRegion: () => (RACE_BY_NAME_BANK[getNameBankOfRegion(_questRegionIndex())] ?? 'Breton'),
    factionRaceId: (race) => (OATH_RACE_INDEX[race] ?? 0),
    // GetMacroDataSource copies potentialQuestorGender only when the current question is Work and there are NPCs with
    // work (TalkManagerMCP.cs:32-36); otherwise the context field keeps the Genders enum default, Male. So %g..%g4 in
    // a non-Work record resolve male in DFU whatever questor is remembered; the port read the questor unconditionally
    // and could say "she" there.
    questorGender: () => {
      const q = cx.answerPipeline.currentQuestionListItem;
      if (q?.questionType !== QUESTION_TYPE.Work || !cx.npcSession.workAvailable) return null;   // null -> the male branch (HasNPCsWithWork)
      return cx.npcSession.getQuestorGender();
    },
    bumpSeed: (delta) => bumpSeed(delta),
  });

  const buildAnswerPipeline = () => {
    const { npcSession, topicTree } = cx;
  // TK-iii: THE ANSWER PIPELINE over the tree, the mill and the
  // session. Its window consumers mount with TK-v; what is live here
  // is the ladder every answer already runs through.
  const answerPipeline = new AnswerPipeline({
    tree: topicTree,
    npcSession: () => npcSession.npcData,
    npcsKnowEverything: () => false,
    localizedText: (key) => TALK_STRINGS[key] ?? '',
    // TK-v: ExpandRandomTextRecord (:3580-3587) whole - a random
    // variant as TOKENS, the talk MCP over them, and TokensToString
    // with NO separator. This is what makes %n and the %hnt fork real.
    expandRandomTextRecord: (id) => expandTalkRecord(id, talkMcp()),
    // GetAnswerFromTokensArray (TalkManager.cs:3554-3556) always runs ExpandQuestMessage(..., reveal: true) over its
    // cloned tokens before TokensToString; that reveal is what makes asking about a quest topic mark its
    // dialog-linked resources. Unset, every %hnt answer printed its macros raw. It is the mill's seam, one home.
    expandQuestTokens,
    getNewsOrRumors: (session) => cx.sdHost?.rumor(rumorHere(), session) ?? revenantRumor(rumorHere(), session) ?? rumorMill.getNewsOrRumors(session),   // RVN7b: a revenant's lair near, the news may be of it; SD2c: a Super dungeon by this city first - the taverns' word of it
    isPlayerInside: () => (cx.modes?.mode ?? 'exterior') !== 'exterior',
    /** ROAD-B B4: GameManager.IsPlayerInsideCastle (GameManager.cs:420-423)
     *  is PlayerEnterExit.IsPlayerInsideDungeonCastle and nothing else, and
     *  that flag is `playerDungeonBlockData.CastleBlock` for the block the
     *  player is standing in (PlayerEnterExit.cs:338). All four talk/quest
     *  mounts in this host hardcoded `false`, so every arm that forks on it
     *  took its outside-a-castle branch forever:
     *    - GetAnswerWhereAmI's dungeon arm (TalkManager.cs:1539) - the
     *      Castle Daggerfall throne room answered as if it were a street;
     *    - the castle QUESTOR door (TalkManager.cs:2558) and its two
     *      `Work`-topic forks (:3161-3164, :3451-3453);
     *    - DaggerfallQuestOfferWindow's two castle carve-outs (:34, :86),
     *      which reach here through the bridge's offer flow.
     *  The mode host publishes it (worldModes.insideDungeonCastle); the
     *  dungeon context has computed the block flag since AUDIT 21. */
    isPlayerInsideCastle: () => cx.modes?.insideDungeonCastle ?? false,
    isPlayerInsideDungeon: () => (cx.modes?.mode ?? 'exterior') === 'dungeon',
    currentLocationName: () => _questLoc()?.name ?? '',
    currentRegionName: () => questWorld.currentRegionName(),
    // GetAnswerWhereAmI's dungeon arm (TalkManager :1537-1541) asks the dungeon for its special name and its region.
    // Neither hook was ever supplied, so "Where am I?" underground formatted with two empty strings. Both are the
    // current location's, which is what Dungeon.Summary carries.
    specialDungeonName: () => specialDungeonName(
      // TextProvider.GetText is `tokens[0].text` (TextProvider.cs:241-248) - the ROW'S TEXT; the row object
      // itself answered "You are in [object Object] in Daggerfall."
      questWorld.currentRegionName(), _questLoc()?.name ?? '', (id) => {
        const r = townTalk.lines(id)?.[0];
        return r == null ? null : (typeof r === 'string' ? r : r.text ?? null);
      }),
    dungeonRegionName: () => questWorld.currentRegionName(),
    // (#111): the REGION WALK, mounted. GetLocationWith-
    // RegionalBuilding (TalkManager.cs:1891-1918) counts the region's
    // map-table keys and re-walks to the pick, then answers
    // MapFileReader.GetLocation(CurrentRegionIndex, i). Hardcoded
    // null, the count loop never ran, so every Regional row - "Any
    // tavern", the ten knightly orders - answered record 11, the
    // not-found line, and %fcn stayed empty forever. This is the plain
    // reader, not the quest layer's dungeon-sized adapter: TalkManager
    // reads MapFileReader directly.
    currentRegion: () => maps.getRegion(_questRegionIndex()) ?? null,
    getLocation: (r, i) => maps.getLocation(r, i),
    currentRegionIndex: () => _questRegionIndex(),
    currentExteriorDoorBuildingKey: () => cx.modes?.interiorBuilding?.buildingKey ?? null,
    getAnyBuilding: (buildingKey) => discoveredBuildings(`${_questLoc()?.regionIndex ?? -1}:${_questLoc()?.name ?? ''}`)
      .find((b) => b.buildingKey === buildingKey) ?? null,
    discoverBuilding: (buildingKey) => discoverBuilding(
      `${_questLoc()?.regionIndex ?? -1}:${_questLoc()?.name ?? ''}`,
      (topicTree.listBuildings ?? []).find((b) => b.buildingKey === buildingKey) ?? { buildingKey },
      null, questBuildingSource),   // AUDIT 63 F49: the quest name-override arm (PlayerGPS.cs:945-959)
    // S44: the real member (PersistentFactionData.cs:675-689). This hook
    // answered a hardcoded `false` from the talk arc onward, so
    // answerPipeline's faction-relation gate could never fire once.
    isFaction2RelatedToFaction1: (id1, id2) => {
      const d = _questStore()?.dict;
      return d ? isFaction2RelatedToFaction1(d, id1, id2) : false;
    },
    // GetKeySubjectLocationCompassDirection (TalkManager.cs:1189-1201)
    // ends in GetBuildingCompassDirection; unwired, every directional
    // where-is answer expanded %di to '...never mind...'.
    buildingCompassDirection: (buildingKey) => talkBuildingCompassDirection(buildingKey),
    setRandomQuestor: () => npcSession.setRandomQuestor(),
    // The tone gate's two seams. C# recomputes the reaction tier inside GetAnswerText when the tone changed
    // (:1994-1995), so the pipeline owns the gate and the host owns only the tone itself and the computation.
    toneIndex: () => townTalk.toneIndex(),
    reactionTier: (questionType, socialGroup) => townTalk.computeTier(questionType, socialGroup),
    rolls: Math.random,
  });
    return answerPipeline;
  };

  return { activeQuestIds, talkMcp, buildTopicTree, buildNpcSession, buildAnswerPipeline };
}
