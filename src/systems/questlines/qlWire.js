// @ts-check
// THE QUESTLINES' SEAM WITH A MACHINE - what the stripped layer
// (qlLayer.js, 11-04) did between the machine and the law, slimmed to what a quest needs to run online: the six
// questline actions registered, a starting quest stamped (qlLaw.startStamp - a line's own step always, a DFU quest by
// the switch), the acts a feature says heard by every running stamped quest (qlActs.js), `ask` given its showChoice
// hook, a received copy marked received (qlState.receivedState - the holder's own tier, nothing paid), the outcome
// settled as a quest ends, and the step's claims (net/questlineClaims.js) sent through the host's door. The rewards
// (qlRewards.js), the line runner's offers and couriers and the journal rows stay unwired: QV2-report.md.
//
// WHY the instance is wrapped: machine.js is QV1's this round (share/clock/EndQuest) and its hooks are
// a fixed list built per quest (_buildHooks), so the hooks `ask` and `ql gone` read, the received copy's marking and
// the look after each tick are laid over this machine here; the five lines machine.js / questBridge.js should carry
// instead are in QV2-report.md, and once they land this file's wraps are no-ops (each guards on its own mark).
import { questlinesOn, startStamp, isStamped, isEnding, observe, outcomeOf, questTierOf, QUESTLINES_PREF } from './qlLaw.js';
import { freshState, receivedState } from './qlState.js';
import { sheetFor } from './qlSheets.js';
import { questlineActionTemplates } from './qlActions.js';
import { lineStepOf } from './qlLines.js';
import { qlClaimOf, qlStepClaimed } from '../../net/questlineClaims.js';
import { setActSink } from './qlActs.js';
import { declareOnlinePrefs } from '../online/onlineLane.js';
import { wireRewards } from './qlRewardLayer.js';   // the rewards layer, wired over this machine's reward door
import { createLineRunner } from './qlLineRunner.js';   // the line runner - offers taken, couriers, the next step, the retry queue

const WIRED = Symbol.for('tuo.questlines.wired');

/** A claim's choice word: the step's one branch choice (QL_SERVICE_LINES `key.choice` - `keep`), or null. */
const choiceWord = (quest) => {
  const ids = Object.values(quest?.ql?.choices ?? {});
  return ids.length === 1 && /^[a-z]{1,16}$/.test(ids[0]) ? ids[0] : null;
};

/**
 * @param {any} machine the QuestMachine a host built (scenes/quest/questBridge.js, or a harness's)
 * @param {{ showChoice?: ((quest: any, message: any, choices: any[], respond: (index: number|null) => void) => void)|null,
 *   questFoeStands?: ((quest: any, foe: any) => boolean)|null, claim?: ((body: any) => Promise<any>)|null,
 *   level?: () => number, carries?: ((resource: any) => boolean)|null, on?: () => boolean, sink?: boolean,
 *   entity?: () => any, offerPieces?: ((quest: any, pieces: any[], respond: (i: number) => void) => void)|null,
 *   grant?: ((body: any) => Promise<any>)|null, learnRecipe?: ((id: string) => boolean)|null, lineProbe?: any, nowSeconds?: () => number }} [doors]
 *   `showChoice` the ask's box (scenes/world/questlineChoice.js); `questFoeStands` whether a quest foe stands in a
 *   scene now (`ql gone`); `claim` the account service's door for a step's `open` / `end`; `level` the character's
 *   (the stamp's tier); `on` the switch a DFU quest is stamped by (questlinesOn: the player's offline, forced online);
 *   `sink` register as qlActs' one sink (false for a harness with several machines)
 */
export function wireQuestlines(machine, { showChoice = null, questFoeStands = null, claim = null, level = () => 1, carries = null, on = questlinesOn, sink = true,
  entity = () => null, offerPieces = null, grant = null, learnRecipe = null, lineProbe = null, nowSeconds = () => 0 } = {}) {
  // `entity` the player (a piece's fit), `offerPieces` / `grant` / `learnRecipe` the rewards layer's doors
  // (qlRewardLayer.js), `lineProbe` the line runner's (qlLines.js LineProbe - online, registered, a need held), `nowSeconds`
  // the world clock a courier's letter is due by
  if (machine[WIRED]) return machine[WIRED];
  declareOnlinePrefs({ [QUESTLINES_PREF]: true });   // the design's online rule: the layer is forced on online (no Features row carries it yet)
  if (!machine.actionTemplates.some((t) => t.typeName === 'QlAsk')) for (const t of questlineActionTemplates()) machine.registerAction(t);
  const probe = { carries: (r) => !!carries?.(r) };
  /** The claims sent, oldest first - `{ line, step, phase, choice, questName }` - for a host's window and the pins;
   *  a door that refused or threw leaves `answer` with the reason. Not saved: the service holds what it answered. */
  const claims = [];

  const claimStep = (quest, phase) => {
    const at = lineStepOf(quest?.questName);
    if (!at || !qlStepClaimed(at.line.id, at.index)) return null;
    const body = qlClaimOf({ line: at.line.id, step: at.index, phase, choice: phase === 'end' ? choiceWord(quest) : null });
    if (!body) return null;
    const rec = { ...body, questName: quest.questName, answer: null };
    claims.push(rec);
    if (claim) {
      let p;
      try { p = Promise.resolve(claim(body)); } catch (e) { p = Promise.reject(e); }
      p.then((a) => { rec.answer = a ?? null; }, (e) => { rec.answer = { ok: false, error: String(e?.message ?? e) }; });
    }
    return rec;
  };

  const stamp = (quest) => {
    if (!quest || quest.ql) return;
    const step = lineStepOf(quest.questName);
    const st = step ? freshState() : startStamp(!!on());
    if (!st) return;
    st.tier = questTierOf({ level: level(), sheetTier: sheetFor(quest.questName)?.tier ?? null });
    quest.ql = st;
    claimStep(quest, 'open');
  };

  const rewards = wireRewards(machine, { entity, level, offerPieces, grant, learnRecipe });
  const runner = createLineRunner(machine, { probe: { level, online: () => true, ...(lineProbe ?? {}) }, claims, claim, rewards, nowSeconds });

  const ending = (quest) => {
    if (!isStamped(quest) || quest.ql.moved) return;
    const sheet = sheetFor(quest.questName);
    if (sheet) observe(quest, sheet, probe, { settle: true, ending: true });
    quest.ql.moved = true;
    const outcome = sheet ? outcomeOf(quest, sheet) : null;
    if (outcome ? !outcome.failure : quest.questSuccess) claimStep(quest, 'end');
    rewards.settle(quest);   // the outcome's pay through the ledgers (the purse, the reward door, the Roll, the account's door)
    runner.onEnded(quest, outcome);   // the line's next step
  };

  const layer = {
    claims, rewards, runner,
    stamp,
    /** an act the player did, heard by every running stamped quest (a copy set aside or ending hears nothing). */
    act(kind, n = 1) {
      if (typeof kind !== 'string' || !kind || !(n > 0)) return 0;
      let heard = 0;
      for (const quest of machine.quests.values()) {
        if (!isStamped(quest) || isEnding(quest) || quest.questTombstoned || quest.shelvedAt != null) continue;
        quest.ql.acts[kind] = (quest.ql.acts[kind] ?? 0) + Math.floor(n);
        heard++;
      }
      return heard;
    },
    /** After a tick: each stamped quest's sheet latched over its state, and a quest ending settled (its `end quest` ran,
     *  or a partner's final ended it) - before the tombstone disposes what the bindings read. */
    look() {
      for (const quest of machine.quests.values()) {
        if (!isStamped(quest) || quest.questTombstoned) continue;
        if (isEnding(quest)) { ending(quest); continue; }
        const sheet = sheetFor(quest.questName);
        if (sheet) observe(quest, sheet, probe);
      }
    },
  };

  machine.deps.showChoice ??= showChoice;
  machine.deps.questFoeStands ??= questFoeStands;
  const build = machine._buildHooks.bind(machine);
  machine._buildHooks = () => {
    const hooks = build();
    if (hooks.showChoice) return hooks;
    hooks.showChoice = (q, message, choices, respond) => machine.deps.showChoice?.(q, message, choices, respond);
    hooks.questFoeStands = (q, foe) => !!machine.deps.questFoeStands?.(q, foe);
    return hooks;
  };
  const receive = machine.receiveSharedQuest.bind(machine);
  machine.receiveSharedQuest = (questData) => {
    const quest = receive(questData);
    if (quest && questData?.ql) {
      if (quest.ql?.received !== true) quest.ql = receivedState(questData.ql);   // machine.js may mark it first (QV1 took the line): the tier is still set here
      if (quest.ql) quest.ql.tier = questTierOf({ level: level(), sheetTier: sheetFor(quest.questName)?.tier ?? null });
    }
    return quest;
  };
  const tick = machine.tick.bind(machine);
  machine.tick = () => { tick(); layer.look(); runner.tick(); };
  const started = machine.deps.onQuestStarted;
  machine.deps.onQuestStarted = (q) => { stamp(q); started?.(q); };
  const ended = machine.deps.onQuestEnded;
  machine.deps.onQuestEnded = (q) => { ending(q); ended?.(q); };
  if (sink) setActSink((kind, n) => layer.act(kind, n));
  machine[WIRED] = layer;
  return layer;
}
