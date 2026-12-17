// @ts-check
// GUILD-SEA-D: the sea war's words - every line a literal `t()` key with its English inline (the l10n extract regenerates
// the catalog); the refusals one table beside phase A's, B3's and C's (the red lines are the law's own - seaWarLaw.js seaWarRedLine).
import { seaCutoverText } from './seaCutover.js';
import { t } from '../../systems/textManager.js';

export const SEA_WAR_TEXT = Object.freeze({
  section: () => t('sea.war.section', 'Sea war'),
  bannerUp: () => t('sea.war.bannerUp', 'The sea banner is raised: this guild answers war on the sea.'),
  bannerDown: () => t('sea.war.bannerDown', 'The sea banner is furled.'),
  pressBanner: (raised) => (raised ? t('sea.war.furl', 'Furl the banner') : t('sea.war.raise', 'Raise the banner')),
  war: (w) => t('sea.war.row', '{attacker} against {defender}: {state, select, notice {declared, at sea tomorrow} active {at war} ended {ended} other {{state}}}{mutual, select, true {, mutual} other {}}', { attacker: w.attacker_name ?? w.attacker, defender: w.defender_name ?? w.defender, state: w.state, mutual: w.mutual ? 'true' : 'false' }),
  zones: (w) => t('sea.war.zones', 'War zones: {lanes}', { lanes: (w.zones ?? []).join(', ') }),
  allies: (w) => t('sea.war.allies', 'Allies: {names}', { names: (w.allies ?? []).map((a) => a.guild_name ?? a.guild).join(', ') }),
  offer: (o) => t('sea.war.offer', '{kind, select, surrender {A surrender offered} peace {A peace offered} ally {Called to the banner} other {{kind}}} by {by}{gold, plural, =0 {} other {, with # gold}}', { kind: o.kind, by: o.by_name ?? o.by, gold: o.gold ?? 0 }),
  infamy: (i) => t('sea.war.infamy', 'Infamy {points}: {captures, plural, one {# capture} other {# captures}}, {sinks, plural, one {# sink} other {# sinks}}{hunted, select, true { - the navy hunts this guild} other {}}', { points: i.points, captures: i.captures, sinks: i.sinks, hunted: i.hunted ? 'true' : 'false' }),
  capture: (c) => t('sea.war.capture', 'Cargo taken from {captain}: {units} units; a ransom of {ransom} gold stands', { captain: c.captain_name ?? c.captain, units: c.units ?? 0, ransom: c.ransom ?? 0 }),
  none: () => t('sea.war.none', 'The guild stands in no war.'),
  pressMutual: () => t('sea.war.mutual', 'Make it mutual'),
  pressRenew: () => t('sea.war.renew', 'Renew the week'),
  pressAccept: () => t('sea.war.accept', 'Accept'),
  pressRetract: () => t('sea.war.retract', 'Retract'),
  pressRansom: () => t('sea.war.ransom', 'Pay the ransom'),
  refusal: (why) => ({
    'sea-cutover': seaCutoverText(), withheld: t('held.withheld', 'This is not open on this realm yet.'), 'sea-off': t('sea.refuse.off', 'The sea trade is not open.'), 'sea-guild': t('sea.refuse.guild', 'You are in no guild.'), 'sea-rank': t('sea.refuse.rank', 'Your rank may not.'),
    'sea-budget': t('sea.refuse.budget', 'The week\'s budget is spent.'), 'sea-gold': t('sea.refuse.gold', 'Name a whole sum.'), 'sea-not-yours': t('sea.refuse.warNotYours', 'That is not your guild\'s to answer.'),
    'sea-war-self': t('sea.refuse.warSelf', 'A guild wars not on itself.'), 'sea-banner': t('sea.refuse.banner', 'Both banners must be raised.'), 'sea-war-zones': t('sea.refuse.warZones', 'Name one to four sea lanes.'),
    'sea-war-pact': t('sea.refuse.warPact', 'A Pact partner, liege or vassal is no enemy.'), 'sea-war-exists': t('sea.refuse.warExists', 'A war already stands between you.'), 'sea-war-cooldown': t('sea.refuse.warCooldown', 'Too soon after the last war.'),
    'sea-wars-full': t('sea.refuse.warsFull', 'The guild stands in wars enough.'), 'sea-war-state': t('sea.refuse.warState', 'The war is not at that stage.'), 'sea-war-mutual': t('sea.refuse.warMutual', 'A mutual war is not renewed, nor made mutual twice.'),
    'sea-war-party': t('sea.refuse.warParty', 'That guild already stands in the war.'), 'sea-allies-full': t('sea.refuse.alliesFull', 'The banner calls allies enough.'), 'sea-war-offer': t('sea.refuse.warOffer', 'Offer a surrender or a peace.'),
    'sea-no-war': t('sea.refuse.noWar', 'No war stands between you.'), 'sea-not-war-zone': t('sea.refuse.notWarZone', 'This lane is no war zone.'), 'sea-ai-hull': t('sea.refuse.aiHull', 'Her prize is the sea\'s own law.'),
    'sea-boarding-lost': t('sea.refuse.boardingLost', 'The boarding was not won.'), 'sea-ransom-late': t('sea.refuse.ransomLate', 'The capture is past its ransom.'), 'sea-ransom-none': t('sea.refuse.ransomNone', 'Nothing was taken to ransom.'),
    'realm-gold': t('sea.refuse.realmGold', 'Not enough gold on your record.'), 'sea-holder': t('sea.refuse.holder', 'No such hand.'), 'sea-clock': t('sea.refuse.clock', 'The clock is not known.'),
    offline: t('sea.refuse.offline', 'The service did not answer.'),
  })[why] ?? t('sea.refuse.unknown', 'The sea refuses: {why}', { why: String(why ?? '') }),
});
