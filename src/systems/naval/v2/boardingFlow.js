// @ts-check
// NAVAL-V2 4 - THE BOARDING FLOW and its four outcomes: "Prepare to board" (the rail order, sails to easy), a navy
// captain of dutiful temper yields at half his muster once he is down, CAPTURE as it stands, SCUTTLE (her hold as
// flotsam, she sinks, notoriety as a sink), RANSOM (a lawful captain taken alive, a ledger contract paid at her crown's
// office - refused a quarter of the time in the crown whose ship she was), FLEE as it stands. Off: v1's answers.
import { BOARD_RANGE, BOARD_SPEED, boardingWon, SURRENDER_SHARE } from '../navalBoarding.js';
import { flotsamKeys } from '../navalPlunder.js';
import { SINK_SECONDS, SHIP_STATES } from '../navalDamage.js';
import { TEMPERS } from '../navalAI.js';
import { t } from '../../textManager.js';

export const SURRENDER_SHARE_NAVY = 0.5;
export const NIMBLE_GAP = 1.5;
export const OUTCOMES = Object.freeze(['capture', 'scuttle', 'ransom', 'flee']);
export const RANSOM_REFUSED = 0.25;
export const RANSOM_GOLD = Object.freeze({ merchantCoaster: 300, merchantGalleon: 900, merchantCarrack: 1500, navyCutter: 1200, navyGalley: 2500, merchantDhow: 300, navyGalleon: 2200, crownGalley: 2500 });
export const FLOW_WORDS = Object.freeze({
  prepare: () => t('naval.v2.board.prepare', 'Prepare to board'),
  scuttle: () => t('naval.v2.board.scuttle', 'Scuttle her'),
  ransom: () => t('naval.v2.board.ransom', 'Hold her captain for ransom'),
  ransomPaid: (gold) => t('naval.v2.board.ransomPaid', 'The office pays {gold} gold for the captain.', { gold }),
  ransomRefused: () => t('naval.v2.board.ransomRefused', 'The office refuses the ransom. The hostage walks.'),
  fightCard: (theirs, ours) => t('naval.v2.board.fightCard', '{theirs} of theirs, {ours} of ours', { theirs, ours }),
});
/**
 * The HUD prompt: she is within BOARD_RANGE, my way on her under BOARD_SPEED, and she is boardable (struck, or a
 * nimble class over the gap). Answers `{ prompt, order, sail }` - the rail order and easy sail - or null.
 */
export function prepareToBoard({ range, relSpeed, herState, nimble = false, on = true }) {
  if (!on) return null;
  const boardable = herState === SHIP_STATES.struck || nimble;
  if (!boardable || !(range <= BOARD_RANGE) || !(Math.abs(relSpeed) < BOARD_SPEED)) return null;
  return { prompt: FLOW_WORDS.prepare(), order: 'rail', sail: 'easy' };
}
/** The grapple's reach for a class: NIMBLE_GAP over the gap for a nimble class, the refit's share else. */
export const grappleGapK = (nimble, refitK = 1, on = true) => (on ? (nimble ? NIMBLE_GAP : 1) * refitK : 1);
/** boardingWon with the navy's determined defence: a dutiful navy captain yields at half his muster once down. */
export function boardingWonV2(tally, { faction = 'pirate', temper = /** @type {string} */ (TEMPERS.bold), on = true } = {}) {
  if (!on || !(faction === 'navy' && temper === TEMPERS.dutiful)) return boardingWon(tally);
  if (tally.total <= 0 || tally.down >= tally.total) return true;
  return tally.captainDown && tally.down / tally.total >= SURRENDER_SHARE_NAVY;
}
/** The fight card's counts. */
export const fightCard = (theirs, ours) => ({ theirs: Math.max(0, theirs | 0), ours: Math.max(0, ours | 0), text: FLOW_WORDS.fightCard(Math.max(0, theirs | 0), Math.max(0, ours | 0)) });
/** SCUTTLE: her hold's flotsam, her sinking, and the act the law counts it as. */
export function scuttleOf(shipClass, seed, on = true) {
  if (!on) return null;
  return { flotsam: flotsamKeys(shipClass, seed), sinkSeconds: SINK_SECONDS, act: 'sink' };
}
/** RANSOM: a lawful captain taken alive (the fight won by share, not slain). The row for the ledger, or null. */
export function ransomOf(shipClass, crown, { captainSlain = false, on = true } = {}) {
  if (!on || captainSlain || !shipClass || shipClass.faction === 'pirate') return null;
  const gold = RANSOM_GOLD[shipClass.id];
  if (!gold) return null;
  return { kind: 'ransom', classId: shipClass.id, crown: crown ?? null, gold, act: 'board' };
}
/** The office's answer: refused RANSOM_REFUSED of the time in the crown whose ship she was. */
export function ransomPaid(row, officeCrown, r) {
  if (!row) return { paid: 0, refused: false };
  const home = row.crown && officeCrown === row.crown;
  if (home && r() < RANSOM_REFUSED) return { paid: 0, refused: true };
  return { paid: row.gold, refused: false };
}
/** The prize window's rows under v2: the four as they stand and the second row's scuttle and ransom. */
export function prizeRowsV2(rows, { ransom = null, on = true } = {}) {
  if (!on) return rows;
  const out = [...rows, { id: 'scuttle', title: FLOW_WORDS.scuttle(), useful: true }];
  if (ransom) out.push({ id: 'ransom', title: FLOW_WORDS.ransom(), useful: true, gold: ransom.gold });
  return out;
}
/** The outcome of a boarding as the host reads it: won and a choice, lost or abandoned. */
export function outcomeOf({ won, abandoned = false, choice = null, repelled = false }) {
  if (repelled) return 'flee';
  if (abandoned) return 'flee';
  if (!won) return null;
  return choice === 'scuttle' ? 'scuttle' : choice === 'ransom' ? 'ransom' : 'capture';
}
export { SURRENDER_SHARE };
