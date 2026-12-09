// @ts-check
// THE NUMBERS of the Bay event grounds -
// where a town's grounds are laid (tools/bayGrounds.mjs reads them when it writes the seed) and what the calendar
// window shows; one frozen map, every key a G tunable (: the ruleset's online and offline, never a player
// setting); the Rust twin declares the same keys as netlaw.events.* in this order. The booking law's own numbers are
// MARCH-1's (marchesTunables.js MARCH_EVENT_TUNABLES) and stay there.
export const DAY_S = 86_400;
/** @type {Readonly<Record<string, number>>} */
export const EVENTS_TUNABLES = Object.freeze({
  'events.grounds.enabled': 1,            // the one switch: Bay event grounds live day 1 (the owner's ruling); the staff turn it off on the ruleset, never a held id
  'events.grounds.minBlocks': 10,         // a town of this many RMB blocks or more (the stead's `town` size and up) gets grounds; smaller places none
  'events.grounds.cityBlocks': 26,        // from this many blocks a town counts as a city (baySteads.js's line)
  'events.grounds.town.count': 1,         // grounds a town is laid
  'events.grounds.city.count': 2,         // grounds a city is laid
  'events.grounds.size.px': 2,            // the square's side in map pixels (MARCHES-DESIGN 8.2: 2 x 2 = 1.64 km)
  'events.grounds.search.px': 6,          // the ring around the town the seed tool searches for a free, flat square
  'events.grounds.rise.max': 6,           // the WOODS height bytes a square may span (8 m a byte) - flatter squares first, none past this
  'events.grounds.capacity.town': 200,    // the ground row's capacity word (the host's crowd cap, not a law of this lane)
  'events.grounds.capacity.city': 500,
  'events.calendar.days': 14,             // days ahead the calendar window shows
  'events.calendar.slot.h': 2,            // the booking length the window offers first (inside MARCH-1's window bounds)
  'events.calendar.past.s': DAY_S,        // a closed booking stays on the ground's calendar this long after its end
});
