// @ts-check
// MARCH-1: the plot and event-ground words, every key literal for the extractor.
import { t } from '../textManager.js';

export const MARCH_TEXT = Object.freeze({
  plotSize: (s) => ({ player: t('marches.plot.size.player', 'Homestead plot'), guild: t('marches.plot.size.guild', 'Guild hall plot') })[s] ?? s,
  plotState: (s) => ({ available: t('marches.plot.state.available', 'Unclaimed'), active: t('marches.plot.state.active', 'Held'), delinquent: t('marches.plot.state.delinquent', 'Upkeep owed'), grace: t('marches.plot.state.grace', 'Notice to quit'), reclaimable: t('marches.plot.state.reclaimable', 'Forfeit pending') })[s] ?? s,
  plotNotice: (s) => ({ delinquent: t('marches.plot.notice.delinquent', 'The upkeep on your plot is owed.'), grace: t('marches.plot.notice.grace', 'Your plot stands under notice: pay its upkeep or lose it.'), reclaimable: t('marches.plot.notice.reclaimable', 'Your plot is forfeit; the march reclaims it in {days} days.', { days: 7 }), reclaimed: t('marches.plot.notice.reclaimed', 'The march has reclaimed your plot.') })[s] ?? '',
  eventKind: (k) => ({ festival: t('marches.event.kind.festival', 'Festival'), market: t('marches.event.kind.market', 'Market'), fair: t('marches.event.kind.fair', 'Fair'), tournament: t('marches.event.kind.tournament', 'Tournament'), race_start: t('marches.event.kind.raceStart', 'Race start'), race_finish: t('marches.event.kind.raceFinish', 'Race finish'), muster: t('marches.event.kind.muster', 'Guild muster'), guild_war: t('marches.event.kind.guildWar', 'Guild war') })[k] ?? k,
  eventState: (s) => ({ booked: t('marches.event.state.booked', 'Booked'), open: t('marches.event.state.open', 'Under way'), done: t('marches.event.state.done', 'Done'), cancelled: t('marches.event.state.cancelled', 'Canceled'), no_show: t('marches.event.state.noShow', 'Never opened'), forfeited: t('marches.event.state.forfeited', 'Left standing'), disputed: t('marches.event.state.disputed', 'Disputed') })[s] ?? s,
  refusal: (why) => ({
    'plot-account': t('marches.refuse.account', 'Registered accounts alone may hold land.'), 'plot-held': t('marches.refuse.held', 'A held character may hold nothing.'), 'plot-state': t('marches.refuse.plotState', 'The plot is not open to that.'),
    'plot-size': t('marches.refuse.size', 'No plot of that size stands here.'), 'plot-owner': t('marches.refuse.owner', 'That plot is not yours to deal with.'), 'plot-rank': t('marches.refuse.rank', 'Your guild rank does not reach that far.'),
    'plot-full': t('marches.refuse.full', 'You hold as much land as the march allows.'), 'plot-barred': t('marches.refuse.barred', 'The march will not have you back on that plot yet.'), 'plot-prepay': t('marches.refuse.prepay', 'The upkeep is paid as far ahead as the march takes.'),
    'plot-days': t('marches.refuse.days', 'Name whole days.'), 'plot-price': t('marches.refuse.price', 'That price is outside the march\'s bounds.'), 'plot-self': t('marches.refuse.self', 'A plot cannot pass to its own holder.'), 'plot-kind': t('marches.refuse.kind', 'No such transfer.'),
    'plot-early': t('marches.refuse.early', 'The notice has not run its course.'), 'plot-short': t('marches.refuse.short', 'Not enough gold on the record for the bond.'),
    'event-account': t('marches.refuse.account', 'Registered accounts alone may hold land.'), 'event-held': t('marches.refuse.held', 'A held character may hold nothing.'), 'event-ground': t('marches.refuse.ground', 'No such ground.'),
    'event-kind': t('marches.refuse.eventKind', 'No such event is held here.'), 'event-booker': t('marches.refuse.booker', 'That booking is not yours.'), 'event-rank': t('marches.refuse.rank', 'Your guild rank does not reach that far.'),
    'event-lead': t('marches.refuse.lead', 'Book at least an hour ahead and no more than a month.'), 'event-window': t('marches.refuse.window', 'That window is outside what the ground takes.'), 'event-taken': t('marches.refuse.taken', 'The ground is booked then.'),
    'event-full': t('marches.refuse.eventFull', 'You have as many bookings open as the march allows.'), 'event-late': t('marches.refuse.late', 'The hour to open the event has passed.'), 'event-state': t('marches.refuse.eventState', 'The booking is not open to that.'),
    'event-structures': t('marches.refuse.structures', 'No such structure stands on a ground.'), 'event-structures-many': t('marches.refuse.structuresMany', 'Too many structures for one event.'), 'event-short': t('marches.refuse.short', 'Not enough gold on the record for the bond.'),
    withheld: t('held.withheld', 'This is not open on this realm yet.'),
  })[why] ?? t('marches.refuse.other', 'The march warden will not have it.'),
});
