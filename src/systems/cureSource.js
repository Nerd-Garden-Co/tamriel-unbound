// @ts-check
// Which door ended a rider row of mine, for the cure the Go lane is told (scenes/serverRiders.js). The values are the
// wire's CureIntent sources (net/goGateway.js CURE_SOURCE, pinned equal); a cure no door names is 5, other.
export const CURE_DOOR = Object.freeze({ POTION: 1, TEMPLE: 2, ITEM: 3, INDOOR: 4, OTHER: 5 });
const DOORS = new Set(Object.values(CURE_DOOR));

let door = CURE_DOOR.OTHER;
/** @type {WeakMap<object, number>} */
const cured = new WeakMap();

/** every cure `fn` makes is the door's; nested, the innermost wins (a werewolf's turn inside an indoor cast is no cure of it) */
export function withCureDoor(source, fn) {
  const before = door;
  door = DOORS.has(source) ? source : CURE_DOOR.OTHER;
  try { return fn(); } finally { door = before; }
}

// a side table, never a field: the row may stay in a save's list (a drain ends in place) and must not carry the door there
export function stampCure(row) {
  if (row && typeof row === 'object') cured.set(row, door);
}

export const curedBy = (row) => (row && typeof row === 'object' ? cured.get(row) ?? CURE_DOOR.OTHER : CURE_DOOR.OTHER);
