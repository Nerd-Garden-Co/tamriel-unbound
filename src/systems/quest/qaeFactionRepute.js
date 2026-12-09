// QUEST-3: PlayerFactionReputeIs.cs - `player faction-repute with <individualNpcName> is lower|higher than N` and
// `... with-faction-id <id> ...`, an always-on trigger over the faction store's rep (lower holds at rep <= N,
// higher at rep >= N). The parse refuses neither-nor-both (DFU logs and drops the line), names an unknown faction
// id or NPC by throwing (DFU error-terminates the quest at parse) and refuses a NPC whose record is not an
// Individual (type 4); like WhenNpcIsAvailable's port, the record checks run only where a world answers
// `getFactionData` - a headless parse keeps the line. Jagget's 2.0.0 (56a407e), restated.
import { ActionTemplate } from './actions.js';
import { parseInt as questParseInt } from './parseUtils.js';
import { getIndividualFactionID, getFactionDataOrThrow } from './person.js';
import { firstMatch } from './qaeCommon.js';

const FACTION_REPUTE = Object.freeze([
  /player faction-repute with (?<individualNpcName>[a-zA-Z0-9_.-]+) is (?<lower>lower) than (?<amount>[+-]?\d+)/,
  /player faction-repute with (?<individualNpcName>[a-zA-Z0-9_.-]+) is (?<higher>higher) than (?<amount>[+-]?\d+)/,
  /player faction-repute with-faction-id (?<anyFactionID>\d+) is (?<lower>lower) than (?<amount>[+-]?\d+)/,
  /player faction-repute with-faction-id (?<anyFactionID>\d+) is (?<higher>higher) than (?<amount>[+-]?\d+)/,
]);
const FACTION_TYPE_INDIVIDUAL = 4;

export class PlayerFactionReputeIs extends ActionTemplate {
  static typeName = 'PlayerFactionReputeIs';
  get saveShape() { return [['amount'], ['lower'], ['npcName'], ['npcFactionID'], ['anyFactionID'], ['useAnyFactionID']]; }
  constructor(parentQuest) {
    super(parentQuest);
    this.isTriggerCondition = true;
    this.isAlwaysOnTriggerCondition = true;
    this.amount = 0; this.lower = false; this.npcName = null; this.npcFactionID = 0; this.anyFactionID = 0; this.useAnyFactionID = false;
  }
  get pattern() { return FACTION_REPUTE[0]; }
  test(source) { return firstMatch(FACTION_REPUTE, source); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const lower = m.groups.lower != null;
    const higher = m.groups.higher != null;
    if (!lower && !higher) return null;
    if (lower === higher) return null;
    const world = parentQuest?.hooks?.world ?? null;
    const a = new PlayerFactionReputeIs(parentQuest);
    a.amount = questParseInt(m.groups.amount);
    a.lower = lower;
    if (m.groups.anyFactionID != null) {
      const anyFactionID = questParseInt(m.groups.anyFactionID);
      if (world?.getFactionData && !world.getFactionData(anyFactionID)) throw new Error(`PlayerFactionReputeIs: Could not find FactionID ${anyFactionID}`);
      a.anyFactionID = anyFactionID;
      a.useAnyFactionID = true;
      return a;
    }
    const name = m.groups.individualNpcName;
    const factionID = getIndividualFactionID(name);
    if (factionID === -1) throw new Error(`PlayerFactionReputeIs: Could not find individualNpcName ${name}`);
    if (world?.getFactionData) {
      const data = getFactionDataOrThrow(world, factionID);
      if (data.type !== FACTION_TYPE_INDIVIDUAL) throw new Error(`PlayerFactionReputeIs: NPC ${name} with FactionID ${factionID} is not an individual NPC`);
    }
    a.npcName = name;
    a.npcFactionID = factionID;
    return a;
  }
  checkTrigger(_caller) {
    const factionID = this.useAnyFactionID ? this.anyFactionID : this.npcFactionID;
    const data = this.parentQuest?.hooks?.world?.getFactionData?.(factionID) ?? null;
    if (!data) return false;
    return this.lower ? data.rep <= this.amount : data.rep >= this.amount;
  }
}

export const qaeFactionReputeTemplates = () => [new PlayerFactionReputeIs(null)];
