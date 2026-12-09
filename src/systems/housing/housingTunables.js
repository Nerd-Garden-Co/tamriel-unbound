// @ts-check
// THE NUMBERS of the Bay housing laws, one frozen map, every key a G
// tunable (- the ruleset's online and offline, never a player setting); the Rust twin declares the same
// keys as netlaw.housing.* in this order. Section 5's build-loop numbers (tiers, materials, the servant) are M2-13's.
import { HOME_CAP } from '../../net/homeLaw.js';
import { DECOR_CAP, DECOR_OPS_MAX } from '../../net/decorLaw.js';
import { GUILD_RANK_OFFICER } from '../../net/guild/guildLaw.js';
import { bumpedPrice, PRICE_BUMP_KEY } from '../onlinePrices.js';   // the online ruleset's price row on a home's purchase rows

export const DAY_S = 86_400;
/** @type {Readonly<Record<string, number>>} */
export const HOUSING_TUNABLES = Object.freeze({
  'housing.enabled': 1,                            // the one switch: Bay housing live day 1 (the owner's ruling); the staff turn it off on the ruleset, never a held id
  'housing.cap.houses': HOME_CAP,                  // deeds + plots + freeholds a character (the owner's 3); HOME_CAP is the deed slice's read of it
  'housing.cap.leases': 1,                         // a long lease (a week or more) a character, on top of the houses
  'housing.cap.camps': 1,
  'housing.cap.towers': 1,                         // inside the houses
  'housing.cap.keepsPerGuild': 1,
  'housing.cap.guildTowers': 2,
  'housing.class.m2.small': 150,                   // the class lines on a shell's footprint; keep = past the hall line
  'housing.class.m2.medium': 400,
  'housing.class.m2.large': 1000,
  'housing.class.m2.hall': 2500,
  'housing.class.secures.small': 3,
  'housing.class.secures.medium': 5,
  'housing.class.secures.large': 8,
  'housing.class.secures.hall': 12,
  'housing.class.secures.keep': 20,
  'housing.class.expansions.small': 2,
  'housing.class.expansions.medium': 3,
  'housing.class.expansions.large': 4,
  'housing.class.expansions.hall': 6,
  'housing.class.expansions.keep': 8,
  'housing.lockdownPerSecure': 60,                 // the Outlands formula at TUO's frame budget
  'housing.lockdown.deedFloor': DECOR_CAP,         // today's 200 stays the floor of an existing deed's lockdowns
  'housing.expand.price': 700_000,                 // x n for the nth expansion: optional storage past a house's own counts, the end game's sink
  'housing.place.clearCityPx': 2,
  'housing.place.clearSitePx': 1,
  'housing.place.clearRoadM': 30,
  'housing.place.clearRoadKeepM': 100,
  'housing.place.clearStructM': 48,
  'housing.place.clearKeepM': 300,
  'housing.place.clearSiteM': 100,
  'housing.place.maxRiseM': 6,
  'housing.place.maxRiseKeepM': 12,
  'housing.place.perPixelMax': 8,                  // the pixel never becomes a town
  'housing.place.keepsPerPixel': 1,
  'housing.place.failMax': 10,                     // failed placements an hour before the lockout
  'housing.place.failLockS': 3600,
  'housing.place.perDay': 5,                       // placements an account a day
  'housing.place.replaceHoldS': 1800,              // after a demolition the site is the owner's alone
  'housing.place.collapseHoldMinS': 3600,          // after a collapse the site stays empty a random while
  'housing.place.collapseHoldMaxS': DAY_S,
  'housing.place.nudgeM': 10,
  'housing.place.nudgeS': 300,
  'housing.place.campClearPct': 50,                // a camp's clearances at half
  'housing.stead.hamlet': 2,                       // player plots on a town stead by the town's blocks
  'housing.stead.village': 4,
  'housing.stead.town': 8,
  'housing.stead.city': 16,
  'housing.stead.guildVillage': 1,
  'housing.stead.guildTown': 1,
  'housing.stead.guildCity': 2,
  'housing.deed.price.cottage': 140_000,           // the deed of kind at a town's bank, the placing ticket of a freehold: a house is a
  'housing.deed.price.homestead': 280_000,         // mid-to-end game buy (UO Outlands' ladder counted in weeks of inn rent), the
  'housing.deed.price.farm': 420_000,              // inn's leased bed the home until then
  'housing.deed.price.cabin': 70_000,
  'housing.deed.price.tower': 1_050_000,
  'housing.deed.price.keep': 14_000_000,           // a guild's treasury buys it, a season's goal for a real guild
  'housing.deed.price.camp': 0,
  'housing.coownersMax': 10,                       // accounts (UO)
  'housing.friendsMax': 24,                        // handles (today's FRIENDS_MAX)
  'housing.bansMax': 50,
  'housing.guild.buildRank': GUILD_RANK_OFFICER,
  'housing.keys': 0,                               // keys as items: off on day 1
  'housing.keysMax': 6,
  'housing.doorsPickable': 0,
  'housing.friendTheftUnfriend': 1,
  'housing.refreshS': 35 * DAY_S,                  // a deed untouched this long starts its stages
  'housing.inactiveGraceS': 90 * DAY_S,            // an account away altogether waits this long instead
  'housing.decay.stageS': 7 * DAY_S,
  'housing.decay.stageJitterMaxS': DAY_S,
  'housing.deed.taxPerDay': 0,
  'housing.upkeep.perDay.small': 15,
  'housing.upkeep.perDay.medium': 40,
  'housing.upkeep.perDay.large': 100,
  'housing.upkeep.perDay.hall': 250,
  'housing.upkeep.perDay.keep': 600,
  'housing.upkeep.prepayMaxDays': 60,
  'housing.upkeep.ownerOnly': 1,
  'housing.upkeep.comfortDays': 30,
  'housing.upkeep.delinquentS': 7 * DAY_S,
  'housing.upkeep.graceS': 14 * DAY_S,
  'housing.decay.fallS': DAY_S,
  'housing.decay.salvageS': 12 * 3600,
  'housing.offline.decay': 0,
  'housing.lease.termMinDays': 7,
  'housing.lease.termMaxDays': 90,
  'housing.lease.autoRenew': 1,
  'housing.lease.noticeDays': 7,
  'housing.lease.roomSecures': 1,
  'housing.lease.roomLockdowns': 30,
  'housing.lease.friendsMax': 4,
  'housing.inn.secures.small': 1,                  // the held backup service's two inn rooms (innOffers.js)
  'housing.inn.secures.large': 2,
  'housing.inn.lockdowns.small': 60,
  'housing.inn.lockdowns.large': 120,
  'housing.inn.beds': 1,                           // a tavern lets its beds; the staff close the board, never a running lease
  'housing.inn.keep_free': 1,                      // a tavern's last beds stay the night's, so a one-bed tavern lets none
  'housing.inn.per_account_town': 1,               // beds an account holds in one town, whatever its characters
  'housing.inn.idle_days': 14,                     // a bed not slept in this long goes back to the town
  'housing.inn.warn_days': 7,                      // the letter that it will
  'housing.inn.week_price': 7_300,                 // a week's cost at the counter before its haggle, flat (a week is rent, not seven nights): a plain inn asks ~5,000 online, an hour of mid play
  'housing.inn.starter_weeks': 2,                  // an account's first inn bed runs these weeks prepaid, once an account and rent only: a casual can start a lease; the service grants it
  'housing.inn.renew_reprice': 0,                  // 1 renews a bed at the week the tenant pays now, 0 at the week it was taken at (the clerk's letter announces the switch)
  'housing.inn.secures': 2,                        // the chests at the bed: storage worth a week's rent
  'housing.inn.lockdowns': 10,                     // a common room shared by every tenant holds few pieces each
  'housing.inn.bed_r_m': 2.5,                      // a tenant's pieces stand this near their bed
  'housing.guild.compoundMax': 6,
  'housing.guild.compoundRM': 300,
  'housing.guild.taxPct': 0,
  'housing.hp.small.t1': 20_000,
  'housing.hp.small.t2': 30_000,
  'housing.hp.small.t3': 40_000,
  'housing.hp.medium.t1': 40_000,
  'housing.hp.medium.t2': 60_000,
  'housing.hp.medium.t3': 80_000,
  'housing.hp.large.t1': 80_000,
  'housing.hp.large.t2': 120_000,
  'housing.hp.large.t3': 160_000,
  'housing.hp.hall.t1': 150_000,
  'housing.hp.hall.t2': 220_000,
  'housing.hp.hall.t3': 300_000,
  'housing.hp.keep.t1': 400_000,
  'housing.hp.keep.t2': 600_000,
  'housing.hp.keep.t3': 800_000,
  'housing.repair.matPct': 10,
  'housing.camp.lifeS': 7 * DAY_S,
  'housing.camp.counts': 0,
  'housing.camp.secures': 1,
  'housing.camp.lockdowns': 10,
  'housing.freeholdFastTravel': 1,                 // 0 none, 1 the owner and friends, 2 everyone
  'housing.ops.perHour': DECOR_OPS_MAX,
});

/** The rows a home is BOUGHT at - a deed of kind, an expansion's step - which the online price row raises; an upkeep is
 *  the running cost of a house already held, and the ledger tunes it, so the upkeep, the taxes and every other row stand
 *  as they are. A bed's week is no row: the tavern's counter asks it (innBeds.js), and the row raises it there. */
export const HOUSING_PURCHASE_KEYS = Object.freeze(Object.keys(HOUSING_TUNABLES).filter((k) => k === 'housing.expand.price' || k.startsWith('housing.deed.price.')));
/** A row as the online ruleset prices it (`tunables`, net/rulesetTunables.js rows): a purchase row at the price row's
 *  bump, any other as it stands. @param {string} key @param {Readonly<Record<string, number>>|null} [tunables] */
export const housingPriceOf = (key, tunables = null) => (HOUSING_PURCHASE_KEYS.includes(key) ? bumpedPrice(HOUSING_TUNABLES[key], tunables, PRICE_BUMP_KEY) : HOUSING_TUNABLES[key]);
