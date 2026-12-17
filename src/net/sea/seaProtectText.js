// @ts-check
// GUILD-SEA-C: the protection layer's words - every line a literal `t()` key with its English inline (the l10n extract
// regenerates the catalog); the refusals one table beside phase A's and B3's.
import { seaCutoverText } from './seaCutover.js';
import { t } from '../../systems/textManager.js';

export const SEA_PROTECT_TEXT = Object.freeze({
  section: () => t('sea.protect.section', 'Protection'),
  reserve: (gold) => t('sea.protect.reserve', 'Underwriting reserve: {gold} gold', { gold }),
  listed: (rate) => t('sea.protect.listed', 'Listed at {rate}% of the cargo\'s worth', { rate }),
  unlisted: () => t('sea.protect.unlisted', 'Not listed as an underwriter'),
  standing: (s) => t('sea.protect.standing', '{honored, plural, one {# policy} other {# policies}} honored, {defaulted} defaulted', { honored: s?.honoured ?? 0, defaulted: s?.defaulted ?? 0 }),
  policy: (p) => t('sea.protect.policy', 'Underwritten: {worth} gold for {premium} at {rate}%', { worth: p.worth, premium: p.premium, rate: p.rate }),
  bounty: (b) => t('sea.protect.bounty', 'Bounty on {name}: {gold} gold', { name: b.pirate_name || b.pirate_seed, gold: b.gold }),
  patrol: (c) => t('sea.protect.patrol', 'Patrol the {lane} lane {minutes} minutes, {encounters, plural, =0 {no encounters asked} one {# encounter} other {# encounters}}', { lane: c.terms?.lane ?? '', minutes: c.terms?.minutes ?? 0, encounters: c.terms?.encounters ?? 0 }),
  protection: (c) => t('sea.protect.protection', '{order, select, none {An escort hull} other {The {order}}} on the {lane} lane, {legs, plural, one {# leg} other {# legs}}', { order: c.terms?.order ?? 'none', lane: c.terms?.lane ?? '', legs: c.terms?.legs ?? 0 }),
  cut: (pct) => t('sea.protect.cut', 'The captain\'s cut of a guild-held contract: {pct}%', { pct }),
  none: () => t('sea.protect.none', 'The guild stands no protection.'),
  pressAccept: () => t('sea.protect.accept', 'Take it'),
  pressClaim: () => t('sea.protect.claim', 'Claim'),
  pressWithdraw: () => t('sea.protect.withdraw', 'Withdraw'),
  pressDone: () => t('sea.protect.done', 'Legs sailed'),
  refusal: (why) => ({
    'sea-cutover': seaCutoverText(),
    'sea-off': t('sea.refuse.off', 'The sea trade is not open.'), 'sea-guild': t('sea.refuse.guild', 'You are in no guild.'), 'sea-rank': t('sea.refuse.rank', 'Your rank may not.'),
    'sea-budget': t('sea.refuse.budget', 'The week\'s budget is spent.'), 'sea-lane': t('sea.refuse.lane', 'No such lane.'), 'sea-legs': t('sea.refuse.legs', 'A protection sails one leg to ten.'),
    'sea-order': t('sea.refuse.order', 'No such order sails here.'), 'sea-pay': t('sea.refuse.pay', 'That pay is outside the articles.'), 'sea-pirate': t('sea.refuse.pirate', 'Name the pirate as the sea knows her.'),
    'sea-bounty': t('sea.refuse.bounty', 'A bounty is the board\'s purse at least and the treasury\'s bound at most.'), 'sea-receipt': t('sea.refuse.receipt', 'No receipt of her end.'), 'sea-wrong-ship': t('sea.refuse.wrongShip', 'That receipt names another ship.'),
    'sea-not-yours': t('sea.refuse.notYours', 'That deed was another captain\'s.'), 'sea-receipt-late': t('sea.refuse.receiptLate', 'The receipt is outside the bounty\'s days.'), 'sea-patrol': t('sea.refuse.patrol', 'A patrol is ten minutes to two hours, ten encounters at most.'),
    'sea-patrol-short': t('sea.refuse.patrolShort', 'The lane was not held the minutes asked.'), 'sea-patrol-quiet': t('sea.refuse.patrolQuiet', 'Not enough encounters were resolved.'), 'sea-enemy': t('sea.refuse.enemy', 'A guild at war with the convoy\'s guild escorts nothing of theirs.'),
    'sea-gold': t('sea.refuse.gold', 'Name a whole sum.'), 'sea-reserve-short': t('sea.refuse.reserveShort', 'The reserve holds less than that.'), 'sea-insolvent': t('sea.refuse.insolvent', 'The reserve would not cover the open policies.'),
    'sea-rate': t('sea.refuse.rate', 'A rate is ten to forty parts in the hundred.'), 'sea-reserve-min': t('sea.refuse.reserveMin', 'The reserve is below the least an underwriter stands.'), 'sea-defaulted': t('sea.refuse.defaulted', 'A guild that defaulted lists nothing until it has made good.'),
    'sea-underwriter': t('sea.refuse.underwriter', 'That guild underwrites nothing here.'), 'sea-underwriter-room': t('sea.refuse.underwriterRoom', 'That guild\'s reserve will not stretch to your cargo.'), 'sea-own-guild': t('sea.refuse.ownGuild', 'A rank that posts may not carry its own guild\'s run.'),
    'sea-short': t('sea.refuse.short', 'Not enough gold on the record for the escrow.'), 'sea-state': t('sea.refuse.state', 'The contract is not open to that.'), 'sea-policy-lapsed': t('sea.refuse.policyLapsed', 'The policy was not in force.'),
    'sea-policy-cause': t('sea.refuse.policyCause', 'The office pays for the sea and for pirates, not for that.'), withheld: t('held.withheld', 'This is not open on this realm yet.'),
  })[why] ?? t('sea.refuse.other', 'The harbormaster will not have it.'),
});
