// @ts-check
// MARCH-1: THE NUMBERS of the plot and event-ground laws, one frozen map each,
// read by both ends (the Rust twin declares the same keys as netlaw.marches.*). Independent of any march's geometry:
// a plot or a ground is a record the server keeps wherever MARCH-2 lays it, or on the Bay map when the owner says so.
import { WRIT_OPS_MAX } from '../../net/writLaw.js';
import { MARKET_TAX_PCT } from '../../net/marketLaw.js';
import { GUILD_RANK_OFFICER } from '../../net/guild/guildLaw.js';

export const DAY_S = 86_400;
export const MARCH_PLOT_TUNABLES = Object.freeze({
  'marches.plots.deposit.player': 500,            // the bond a claim posts, returned at a release, spent on unpaid upkeep at a reclaim
  'marches.plots.deposit.guild': 5000,
  'marches.plots.upkeep.player': 10,              // gold a day
  'marches.plots.upkeep.guild': 100,
  'marches.plots.prepay.maxDays': 90,
  'marches.plots.graceDays': 7,                   // unpaid: active -> delinquent for this long
  'marches.plots.reclaimDays': 14,                // then grace, visible notice, for this long
  'marches.plots.reclaimHoldDays': 7,             // then reclaimable: the notice stands this long before the service frees it
  'marches.plots.perCharacter': 1,                // player plots a character holds in one march
  'marches.plots.perAccount': 2,                  // player plots an account holds across every march
  'marches.plots.perGuild': 1,                    // guild halls a guild holds in one march
  'marches.plots.guild.rankMax': GUILD_RANK_OFFICER,   // the rank at most (0 = master) that claims, transfers or releases for a guild
  'marches.plots.guild.buildRankMax': GUILD_RANK_OFFICER,
  'marches.plots.sale.max': 1_000_000,
  'marches.plots.tax.pct': MARKET_TAX_PCT,
  'marches.plots.abandonBarDays': 30,             // a reclaimed owner cannot claim the same plot again for this long
  'marches.plots.dispute.s': DAY_S,
  'marches.plots.disputeSettle.s': 2 * DAY_S,
  'marches.plots.ops.perHour': WRIT_OPS_MAX,
});
export const MARCH_EVENT_TUNABLES = Object.freeze({
  'marches.events.lead.minS': 3600,               // a booking is made this long ahead at least
  'marches.events.lead.maxS': 30 * DAY_S,
  'marches.events.window.minS': 1800,
  'marches.events.window.maxS': 2 * DAY_S,
  'marches.events.gap.s': 1800,                   // the clear-down gap between two bookings on one ground
  'marches.events.perBooker.open': 3,
  'marches.events.perGuild.open': 6,
  'marches.events.deposit.base': 200,             // x the kind's tier
  'marches.events.open.graceS': 3600,             // the window's first hour to open the event on the ground, else a no-show
  'marches.events.noShow.forfeitPct': 50,
  'marches.events.cancel.fullRefundS': DAY_S,     // cancelled a day or more ahead: the deposit home whole
  'marches.events.cancel.lateRefundPct': 50,
  'marches.events.structures.max': 20,
  'marches.events.structures.perKindMax': 8,
  'marches.events.clear.graceS': 3600,            // after the window: structures still standing past this forfeit the deposit
  'marches.events.clear.forfeitPct': 100,
  'marches.events.tax.pct': MARKET_TAX_PCT,
  'marches.events.dispute.s': DAY_S,
  'marches.events.disputeSettle.s': 2 * DAY_S,
  'marches.events.ops.perHour': WRIT_OPS_MAX,
});
