// @ts-check
// DECOR-B: THE NUMBERS of the display law - every one a G key, the ruleset's row, never
// a player's. One frozen map both ends read (the Rust twin declares the same keys as netlaw.housing.*); the account
// Worker judges a hall's rule by the same defaults (server-account/src/decorDisplay.js).
//
// The placement, lock-down and permission rules live here on their own, apart from the take-down law, and are named
// as the housing design (section 14) names them: `housing.guild.build_rank` and
// `housing.friend_theft_unfriend` are the design's own rows (HOUSE-BAY declares them again in its accessLaw - one
// value, two readers until the WIRE lane folds them); the `housing.display.*` rows are DECOR-B's additions the design
// leaves to this lane (section 16). A fixture is one lockdown (section 6.1); a piece in a slot is free - so the mount
// bound below is a bound on a room's list, never a lockdown.
import { DECOR_OPS_MAX, DECOR_MOUNT_LIFT } from '../../net/decorLaw.js';
import { GUILD_RANK_OFFICER, GUILD_RANK_RECRUIT } from '../../net/guild/guildLaw.js';

export const DECOR_DISPLAY_TUNABLES = Object.freeze({
  'housing.guild.build_rank': GUILD_RANK_OFFICER,     // the rank at most (0 = master) that builds, hangs, lays out in a guild's house
  'housing.friend_theft_unfriend': 1,                 // a friend who takes what is not theirs loses the friend role at once
  'housing.display.take_rank': GUILD_RANK_RECRUIT,    // the rank at most that takes the GUILD'S piece down to use (any member)
  'housing.display.put_rank': GUILD_RANK_RECRUIT,     // ... that puts one back
  'housing.display.own_take': 1,                      // 1: a member or a friend always takes their OWN piece back, whatever their rank
  'housing.display.mounts_max': 60,                   // mounts one room's list holds at most (a bound, not a lockdown - 6.1)
  'housing.display.slots_max': 16,                    // slots one fixture may expose at most (a bound on the index)
  'housing.display.slot_spread': 0.8,                 // the share of a fixture's width its slots are laid across
  'housing.display.slot_lift': DECOR_MOUNT_LIFT,      // how far a hung piece stands off its fixture, metres
  'housing.display.outline_alpha': 0.35,              // the emptied slot's faint outline
  'housing.display.log_keep': 200,                    // log rows one house keeps (the house_log of 7.1, the display's rows)
  'housing.display.ops_per_hour': DECOR_OPS_MAX,
  'housing.display.theft_offline': 1,                 // 1: offline, taking another's piece where you have no right is Theft (7.3)
  'housing.display.bin_online': 1,                    // 1: online the hung item is the service's (a bin), 0: it stays in the hanger's save
});
