// @ts-check
import { ActionTemplate, GetItem } from './actions.js';
import { Symbol as QuestSymbol } from './symbol.js';
import { playerOf } from './qaeCommon.js';
import { setLightSource } from '../lightSource.js';
import { isLightSource } from '../item/itemKinds.js';
import { shownItemName } from '../item/itemInfo.js';
import { GROUP_TEMPLATE_INDICES, mintCondition, templateByIndex } from '../item/itemTemplates.js';
import { isGoldPieces } from '../inventory.js';
import { t } from '../textManager.js';
import { rulesetRows } from '../rulesetRows.js';
import { tunableOf } from '../../net/rulesetTunables.js';
import { accountRefusalText } from '../../net/accountClient.js';

const PATTERN = /^\s*hand pc (?<anItem>[a-zA-Z0-9_.]+)(?<lit> lit)?\s*$/;

// The names the realm's hand-over door knows (POST /v1/realm/hand); a hand-over not listed here has no server grant yet.
export const SERVER_HANDS = Object.freeze([
  Object.freeze({ quest: '_TUTOR_TUO', item: '_torch_', hand: 'starter-torch' }),
]);
// An absent or refusing service is asked again a game minute later, never on every tick.
export const HAND_RETRY_SECONDS = 60;
// A stored record that does not open is usually laid over by the lease-holding tab's next checkpoint, so it is asked
// again quietly, each wait twice the last up to the ceiling; past SAY_AFTER the player is told once and the hand-over
// stays owed. Quest-clock seconds, twelve to a real one online.
export const HAND_LOST_TUNABLES = Object.freeze({
  'quest.hand.saveLost.RETRY_MAX_SECONDS': 600,
  'quest.hand.saveLost.SAY_AFTER_SECONDS': 3600,
});
/** @param {keyof typeof HAND_LOST_TUNABLES} key @param {Readonly<Record<string, number>>|null} [tunables] */
export const handLostTune = (key, tunables = rulesetRows()) => tunableOf(tunables, key, HAND_LOST_TUNABLES[key]);

export const serverHandOf = (quest, symbol) =>
  SERVER_HANDS.find((h) => h.quest === quest?.questName && h.item === symbol?.original)?.hand ?? null;

// The server names the item; an answer that is not a Daggerfall item places nothing and the hand-over stays owed.
export function itemOfAnswer(answer) {
  const named = answer?.ok ? answer.data?.item : null;
  const ofGroup = typeof named?.group === 'string' && Object.hasOwn(GROUP_TEMPLATE_INDICES, named.group) && GROUP_TEMPLATE_INDICES[named.group].includes(named.templateIndex);
  return ofGroup ? mintCondition({ group: named.group, templateIndex: named.templateIndex, name: templateByIndex(named.templateIndex)?.name }) : null;
}

export function lightCarried(entity, item) {
  if (!entity || !isLightSource(item) || !((item.currentCondition ?? 0) > 0) || !(entity.items ?? []).includes(item)) return false;
  setLightSource(entity, item);
  return true;
}

export class HandPc extends ActionTemplate {
  static typeName = 'HandPc';
  get saveShape() { return [['itemSymbol', 'sym'], ['lit']]; }
  constructor(parentQuest) {
    super(parentQuest);
    // saved complete and never rearmed: a reload, a second meeting or a return to the place hands nothing
    this.allowRearm = false;
    this.itemSymbol = null;
    this.lit = false;
    this.asking = false;
    this.askAfter = -Infinity;
    // the session's alone: a reload starts the quiet asks and the one line afresh
    this.lostSince = null;
    this.lostAsks = 0;
    this.lostSaid = false;
  }
  get pattern() { return PATTERN; }
  createNew(source, parentQuest) {
    const match = this.test(source);
    if (!match?.groups) return null;
    const action = new HandPc(parentQuest);
    action.itemSymbol = new QuestSymbol(match.groups.anItem);
    action.lit = !!match.groups.lit;
    return action;
  }
  update(caller) {
    const quest = this.parentQuest;
    const hooks = quest?.hooks;
    // Online an item is the server's to grant: the client places only what the realm's hand-over door answers.
    if (hooks?.sharedClock?.()) { this.askServer(quest, hooks); return; }
    const give = Object.assign(new GetItem(quest), { itemSymbol: this.itemSymbol });
    give.update(caller);
    if (!give.isComplete) return;
    this.received(hooks, quest.getItem(this.itemSymbol)?.daggerfallUnityItem ?? null);
  }
  askServer(quest, hooks) {
    const hand = serverHandOf(quest, this.itemSymbol);
    const at = quest.nowSeconds?.() ?? 0;
    if (!hand || this.asking || at < this.askAfter) return;
    this.asking = true;
    new Promise((resolve) => { resolve(hooks.handOver?.(quest, hand)); })
      .then((answer) => this.answered(hooks, answer, at), () => this.answered(hooks, null, at));
  }
  answered(hooks, answer, at) {
    this.asking = false;
    // the wait counts from the answer: a door slow to fail is not asked again on the tick after it
    const now = this.parentQuest?.nowSeconds?.() ?? at;
    const item = itemOfAnswer(answer);
    if (item) {
      hooks?.giveItemToPlayer?.(item, true);
      this.received(hooks, item);
    } else if (answer?.ok === false && answer.error === 'handed') {
      this.setComplete();
    } else if (answer?.ok === false && answer.error === 'save-lost') {
      this.stillLost(hooks, now);
    } else {
      this.askAfter = now + HAND_RETRY_SECONDS;
    }
  }
  stillLost(hooks, at) {
    this.lostSince ??= at;
    this.lostAsks += 1;
    this.askAfter = at + Math.min(handLostTune('quest.hand.saveLost.RETRY_MAX_SECONDS'), HAND_RETRY_SECONDS * 2 ** (this.lostAsks - 1));
    if (this.lostSaid || at - this.lostSince < handLostTune('quest.hand.saveLost.SAY_AFTER_SECONDS')) return;
    this.lostSaid = true;
    hooks?.addHUDText?.(accountRefusalText('save-lost'));
  }
  received(hooks, item) {
    if (item && !isGoldPieces(item)) hooks?.addHUDText?.(t('quest.startingSet.given', 'You receive {item}.', { item: shownItemName(item) }));
    if (this.lit) lightCarried(playerOf(hooks), item);
    this.setComplete();
  }
}

export const handPcTemplates = () => [new HandPc(null)];
