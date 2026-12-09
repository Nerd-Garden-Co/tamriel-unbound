// @ts-check
// the catch online - M2-6's server row ("the client proposes the hook-in, the server answers the items").
// Offline the step's own roll is minted at once (the shipped path). Online the hook-in goes out as a proposal through
// the room's durable-action door (net/goGateway.js sendLoot's receipt contract: APPLIED | REJECTED | UNKNOWN |
// NOT_ENABLED) and only the answer's items come into the pack, the two catch lines held until it comes; a room with
// no catch door yet answers NOT_ENABLED, which is the shipped path again - the server row is proposed, not built.
import { FISHING_TEXT as T } from '../../systems/fishing/fishingText.js';
import { PEARL } from '../../systems/fishing/fishingCatch.js';

export const CATCH_INTENT = 'fishingCatch';
export const CATCH_STATUS = Object.freeze({ APPLIED: 'APPLIED', REJECTED: 'REJECTED', UNKNOWN: 'UNKNOWN', NOT_ENABLED: 'NOT_ENABLED' });
/** The step's hook-in lines that belong to the answer while the catch is the server's. */
export const HELD_LINES = Object.freeze(/** @type {string[]} */ ([T.caughtAFish, T.caughtAPearl]));

/**
 * The proposal: the client's own roll beside what it was rolled from, so a server may stand it or roll its own.
 * @param {readonly number[]} roll @param {{ luck: number, puddleOn?: boolean, climateIndex?: number, depthFraction?: number }} ctx @param {boolean} premium
 */
export function catchProposal(roll, ctx, premium) {
  return Object.freeze({
    intent: CATCH_INTENT, roll: Object.freeze([...roll]), luck: ctx.luck, puddleOn: ctx.puddleOn === true,
    climateIndex: ctx.climateIndex ?? 223, depthFraction: ctx.depthFraction ?? 0, premium: !!premium,
  });
}

/** The two lines for what came up: the fish always, the pearl's when the pearl is among the items. */
export const catchLines = (items) => (items.includes(PEARL.templateIndex) ? [T.caughtAFish, T.caughtAPearl] : [T.caughtAFish]);

/**
 * What an answer does - the items into the pack and the lines said: APPLIED grants the answer's items (none listed =
 * the proposal stood); REJECTED grants nothing and says the fish got away; UNKNOWN grants nothing and says nothing
 * (it may or may not have applied - never assume); NOT_ENABLED is the room without a catch door, the client's roll.
 * @param {{ status?: string, items?: any } | null | undefined} answer @param {readonly number[]} roll
 * @returns {{ status: string, grant: number[], say: string[] }}
 */
export function catchAnswerActs(answer, roll) {
  const status = typeof answer?.status === 'string' && Object.hasOwn(CATCH_STATUS, answer.status) ? answer.status : CATCH_STATUS.UNKNOWN;
  if (status === CATCH_STATUS.APPLIED) {
    const items = Array.isArray(answer?.items) ? answer.items.filter((t) => Number.isInteger(t) && t >= 0) : [...roll];
    return { status, grant: items, say: items.length ? catchLines(items) : [] };
  }
  if (status === CATCH_STATUS.NOT_ENABLED) return { status, grant: [...roll], say: catchLines(roll) };
  if (status === CATCH_STATUS.REJECTED) return { status, grant: [], say: [T.fishGotAway] };
  return { status, grant: [], say: [] };
}

/**
 * @param {{
 *   online?: (() => boolean) | null,
 *   door?: { propose: (proposal: any) => Promise<{ status?: string, items?: number[] }> } | null,
 *   grant: (templates: readonly number[]) => void, say: (line: string) => void,
 * }} deps
 */
export function createCatchSeam(deps) {
  let pending = 0;
  const apply = (acts) => { if (acts.grant.length) deps.grant(acts.grant); for (const l of acts.say) deps.say(l); };
  return {
    /** The catch is the server's this frame: the step's hook-in lines are held for the answer. */
    holds: () => deps.online?.() === true,
    /**
     * The hook-in: offline the roll is granted now ('offline'); online it goes out ('proposed') or, with no door in
     * the room, stands as the client's own ('not-enabled').
     * @param {readonly number[]} roll @param {{ luck: number, puddleOn?: boolean, climateIndex?: number, depthFraction?: number }} ctx @param {boolean} premium
     */
    offer(roll, ctx, premium) {
      if (!roll.length) return 'nothing';
      if (deps.online?.() !== true) { deps.grant(roll); return 'offline'; }
      if (!deps.door) { apply(catchAnswerActs({ status: CATCH_STATUS.NOT_ENABLED }, roll)); return 'not-enabled'; }
      const proposal = catchProposal(roll, ctx, premium);
      pending++;
      Promise.resolve().then(() => deps.door?.propose(proposal))
        .then((answer) => apply(catchAnswerActs(answer, roll)), () => apply(catchAnswerActs({ status: CATCH_STATUS.UNKNOWN }, roll)))
        .finally(() => { pending--; });
      return 'proposed';
    },
    pending: () => pending,
  };
}
