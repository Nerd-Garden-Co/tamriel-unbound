// @ts-check
// every number of the protection layer - escort bounties on
// receipts, guild-posted bounties on named pirates, patrol writs, protection contracts (a player or an order's ship on a
// guild's lane), guild underwriting (reserves, rates, solvency). The dues cap and the office's premium are phase A's
// and B3's, read here, never redeclared (owner Q10).
import { SEA_CONTRACT_TUNABLES as CT } from './seaContractLaw.js';
import { SEA_BOOK_TUNABLES as BT } from './seaGuildBookLaw.js';
import { PAY_BASE, STANDING_DONE } from '../../systems/naval/harbourBoard.js';
import { DEED_STANDING } from '../../systems/naval/captainLedger.js';

export const SEA_PROTECT_TUNABLES = Object.freeze({
  'seaProtect.deed.bonusMax': CT['seaContract.bonus.max'],      // a deed's bounty, the hunt's own pay
  'seaProtect.deed.max': CT['seaContract.deeds.max'],
  'seaProtect.deed.standingSunk': DEED_STANDING.sunk,            // the crown's thanks per receipt kind (captainLedger)
  'seaProtect.deed.standingTaken': DEED_STANDING.taken,
  'seaProtect.deed.standingRepelled': DEED_STANDING.repelled,
  'seaProtect.bounty.base': PAY_BASE.bounty,                     // the harbour board's own bounty purse
  'seaProtect.bounty.max': 2000,
  'seaProtect.bounty.days': 7,
  'seaProtect.bounty.open': 10,                                  // a guild's open bounties at once
  'seaProtect.patrol.minutesMin': 10,
  'seaProtect.patrol.minutesMax': 120,
  'seaProtect.patrol.encountersMax': 10,
  'seaProtect.patrol.payPerEncounter': PAY_BASE.hunt,
  'seaProtect.patrol.payPerMinute': 1,
  'seaProtect.patrol.standing': STANDING_DONE.hunt,
  'seaProtect.patrol.days': 3,
  'seaProtect.protection.legsMax': 10,
  'seaProtect.protection.payMaxShare': CT['seaContract.escort.payMaxShare'],   // a leg's pay bounded as an escort's is
  'seaProtect.protection.orderFeePerLeg': 120,                   // a knightly order's ship, a leg
  'seaProtect.guildCut.default': 50,                             // the captain's cut of a guild-held contract's pay
  'seaProtect.guildCut.max': 100,
  'seaProtect.premium.minPct': 10,                               // an underwriter's rate, bounded
  'seaProtect.premium.maxPct': 40,
  'seaProtect.premium.officePct': Math.round(100 / BT['seaBook.policy.divisor']),   // the office's own fifth, the competitor
  'seaProtect.reserve.min': 1000,                                // the least a guild stands to list
  'seaProtect.solvency': 0.5,                                    // reserve >= open policies' worth x this
  'seaProtect.standing.defaultBar': 3,                           // defaults past which the guild lists nothing
  'seaProtect.claim.disputeS': CT['seaContract.dispute.s'],
  'seaProtect.host.receiptsKept': 64,                           // SEA-H2: the deed receipts a session keeps for its claims
  'seaProtect.host.presenceKept': 64,                           // SEA-H2: the rooms a session keeps for a patrol's claim
});
