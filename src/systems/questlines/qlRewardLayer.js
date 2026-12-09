// @ts-check
// THE REWARDS LAYER, WIRED - what a step's outcome pays, read as data (qlStoryline.js
// rewardRecordOf over the sheet's outcome and the manifest's extras) and GRANTED ONLY THROUGH THE LEDGERS THE GAME
// ALREADY OWNS, never minted here:
//   gold         GivePc's own coin, scaled by the outcome's factor at the moment the script pays (qlRewards.js scaleGold)
//                and the coin the settled outcome still owes paid at the end (goldStillOwed) - through hooks.addGold, the
//                purse the script itself pays into; a party's shares as GivePc splits them (hooks.rewardShares)
//   a piece      the outcome's choice (qlRewards.js rollRewardChoice: three pieces, one named) through THE QUEST REWARD
//                DOOR (deps.offerReward - the QuestComplete loot window, the pile at the player's feet); a host with a
//                `offerPieces` door shows the choice, one without is handed the named piece (else the first)
//   reputation   THE ROLL: hooks.changeReputation per standing row, the one ledger the service owns (world.js's
//                npcRollTracker claim); a party's copy moves its own holder's
//   marks        THE ACCOUNT'S MARKS: never granted by the client - a grant `{ kind: 'marks', n }` goes through the
//                host's `grant` door to the account service (server.csv S66: a questline faucet under marksLaw's caps);
//                a door that is not there, or refused, leaves the grant in `owed` for the runner's retry queue
//   titles, key  the service's own on the step's `end` claim (qlWire.js claimStep) - nothing here
//   recipes      a crafting recipe learned through the host's `learnRecipe` door (the professions' book); queued as marks are
// Paid ONCE per copy (`ql.paid` the script's gold moment, `ql.moved` the outcome settled - qlState.js); a received copy
// is paid its own holder's coin, piece and standing, as DFU pays a shared quest's each partner (decision 7).
import { scaleGold, goldStillOwed, rollRewardChoice, rewardSeed, standingMovesOf } from './qlRewards.js';
import { rewardRecordOf } from './qlStoryline.js';
import { rewardExtrasOf } from './qlRegistry.js';
import { sheetFor } from './qlSheets.js';
import { isStamped, outcomeOf, outcomeNow } from './qlLaw.js';
import { lineStepOf } from './qlLines.js';
import { isGoldPieces } from '../inventory.js';

/** What a quest's outcome pays, as one record, or null (no sheet, or no such outcome). */
export const rewardsOf = (questName, outcomeId) => rewardRecordOf(sheetFor(questName), outcomeId, rewardExtrasOf(String(questName ?? '').toUpperCase()) ?? rewardExtrasOf(questName));

/**
 * The layer over one machine. `doors`: `entity()` the player (the fit of a piece), `level()`, `offerPieces(quest,
 * pieces, respond)` a host's choice window (respond with the index kept), `grant(body)` the account door for a mark
 * or a recipe (`{ kind: 'marks'|'recipe', questName, outcome, n?, recipe? }` -> Promise<{ ok }>), `learnRecipe(id)`.
 * Answers `{ paid, owed, settle, retryOwed, records }`.
 * @param {any} machine
 * @param {{ entity?: () => any, level?: () => number, offerPieces?: ((quest: any, pieces: any[], respond: (i: number) => void) => void) | null,
 *   grant?: ((body: any) => Promise<any>) | null, learnRecipe?: ((id: string) => boolean) | null }} [doors]
 */
export function wireRewards(machine, { entity = () => null, level = () => 1, offerPieces = null, grant = null, learnRecipe = null } = {}) {
  /** What GivePc paid each stamped quest: uid -> { base, factor, shares } (the live table; a save rebuilds nothing - the
   *  coin paid rode the purse, and `ql.paid` says the script's moment passed). */
  const paid = new Map();
  /** The grants the account must still answer, oldest first: `{ body, tries, answer }`. */
  const owed = [];
  /** Every settlement, for a host's window and the pins: `{ questName, outcome, gold, piece, standing, marks, recipes }`. */
  const records = [];

  const give = machine.deps.offerReward;
  machine.deps.offerReward = (quest, dfItem) => {
    if (isStamped(quest) && dfItem && isGoldPieces(dfItem) && !quest.ql.paid) {
      const sheet = sheetFor(quest.questName);
      const outcome = (sheet ? outcomeOf(quest, sheet) ?? outcomeNow(quest, sheet, { carries: () => false }) : null) ?? { pay: 'standard' };
      const r = scaleGold(dfItem, outcome, true);
      if (r) paid.set(quest.uid, { base: r.before, factor: r.after / Math.max(1, r.before), shares: quest.hooks?.rewardShares?.(quest) ?? 1 });
      quest.ql.paid = true;
    }
    give?.(quest, dfItem);
  };

  const ask = (body) => {
    const rec = { body, tries: 0, answer: null };
    owed.push(rec);
    return send(rec);
  };
  const send = (rec) => {
    rec.tries++;
    if (!grant) return Promise.resolve(false);
    let p;
    try { p = Promise.resolve(grant(rec.body)); } catch (e) { p = Promise.reject(e); }
    return p.then((a) => { rec.answer = a ?? null; if (a?.ok) owed.splice(owed.indexOf(rec), 1); return !!a?.ok; }, (e) => { rec.answer = { ok: false, error: String(e?.message ?? e) }; return false; });
  };

  return {
    paid, owed, records,
    /** THE SETTLEMENT - the wire's call as a stamped quest ends with its outcome latched (qlWire.js ending). Once a copy. */
    settle(quest) {
      if (!isStamped(quest) || !quest.ql.outcome) return null;
      const sheet = sheetFor(quest.questName);
      const outcome = outcomeOf(quest, sheet);
      const reward = rewardsOf(quest.questName, quest.ql.outcome);
      if (!outcome || !reward || reward.failure) return null;
      const rec = { questName: quest.questName, outcome: outcome.id, gold: 0, piece: null, standing: [], marks: 0, recipes: [] };
      const more = goldStillOwed(paid.get(quest.uid), outcome);
      if (more > 0) { quest.hooks?.addGold?.(more); rec.gold = more; }
      if (reward.gold !== 'none' && ['standard', 'lesser', 'greater', 'double'].includes(reward.gold)) {
        const named = reward.items[0] ?? null;
        const pieces = rollRewardChoice({ seed: rewardSeed(quest), level: level(), tier: quest.ql.tier, entity: entity(), named });
        if (pieces.length) {
          const keep = (i) => { const p = pieces[Math.min(Math.max(0, i | 0), pieces.length - 1)]; rec.piece = { kind: p.kind, named: !!p.named, name: p.item?.name ?? null }; give?.(quest, p.item); };
          if (offerPieces) offerPieces(quest, pieces, keep);
          else keep(Math.max(0, pieces.findIndex((p) => p.named)));
        }
      }
      for (const s of standingMovesOf(outcome)) { quest.hooks?.changeReputation?.(s.factionId, s.amount); rec.standing.push({ name: s.name, amount: s.amount }); }
      const at = lineStepOf(quest.questName);
      if (reward.marks > 0) { rec.marks = reward.marks; ask({ kind: 'marks', questName: quest.questName, outcome: outcome.id, n: reward.marks, line: at?.line.id ?? null, step: at?.index ?? null }); }
      for (const id of reward.recipes) { rec.recipes.push(id); if (!learnRecipe?.(id)) ask({ kind: 'recipe', questName: quest.questName, outcome: outcome.id, recipe: id, line: at?.line.id ?? null, step: at?.index ?? null }); }
      records.push(rec);
      return rec;
    },
    /** The runner's retry: every owed grant asked again (at most `max` each), oldest first. Answers how many were asked. */
    retryOwed(max = 8) {
      let n = 0;
      for (const rec of [...owed]) if (rec.tries < max) { send(rec); n++; }
      return n;
    },
  };
}
