// @ts-check
// every number of guild-vs-guild naval war - the declaration's
// price and clocks, the zones, the allies, the ends' cool-downs, the capture's ransom, the prize law's shares, infamy,
// the war policy's premium. The declaration's price is the guild rename's (owner Q10: D14 taken as the plan's default);
// the prize share, the crew share and the hunted mark are the naval laws' own numbers, carried here by value so this
// table imports no scene (navalPlunder.js / navalDirector.js reach the hull tables) - test/sea/sea_war_law.test.js
// pins them equal to their sources.
import { GUILD_RENAME_GOLD } from '../guild/guildLaw.js';

const DAY_S = 86_400;

export const SEA_WAR_TUNABLES = Object.freeze({
  'seaWar.declare.gold': GUILD_RENAME_GOLD,   // 4.1: the rename's price, a week of war
  'seaWar.notice.s': DAY_S,                   // 4.1: the start-up - no fighting until the day is out
  'seaWar.term.s': 7 * DAY_S,                 // 4.1: a paid week; renewed by paying again before it ends
  'seaWar.zones.max': 4,                      // 4.2: lanes a war names
  'seaWar.allies.max': 4,                     // 4.1: the defender's allies, each a separate acceptance
  'seaWar.open.max': 3,                       // 5.3's spirit: a guild's wars at once, declared or defended
  'seaWar.cooldown.s': 14 * DAY_S,            // 4.4: no re-declaration both ways after a surrender or a peace
  'seaWar.retract.s': DAY_S,                  // 4.4: a mutual war's aggressor retracts after a day's cool-down
  'seaWar.ransom.share': 0.6,                 // 4.3: the struck captain buys his cargo back at this share of its worth
  'seaWar.ransom.s': 600,                     // 4.3: "on the spot" - the window the capture stands open for a ransom
  'seaWar.prize.guildShare': 0.25,            // 4.3: the boarder's guild treasury (navalPlunder.js PRIZE_DEED_SHARE)
  'seaWar.prize.crewShare': 0.2,              // 4.3: the crew's shares by the Quartermaster's book (v2/crewPay.js CREW_SHARE)
  'seaWar.infamy.capture': 5,                 // 4.3: a capture's points
  'seaWar.infamy.sink': 10,                   // 4.3: a sink's
  'seaWar.infamy.hunted': 50,                 // 4.3: the navy hunts past this (navalDirector.js HUNTER_AT)
  'seaWar.infamy.decayPerDay': 1,             // 4.3: the points that fade a day
  'seaWar.policy.warPremiumX': 2,             // 4.3: a WAR policy's premium against the office's or an underwriter's rate
  'seaWar.events.max': 64,                    // the war's record the page shows; the service keeps every row (S67's shape)
});
