// MB-0: which vendor packs stand ON once every switch is read. A pack.json may say `switch.requires`
// (the packs it cannot load without - Basic Wilderness Encounters DEX needs the DEE foe ids) and `switch.excludes`
// (two packs replacing the same file - Rebalanced Vanilla Quests and Unleveled Quests both ship QuestList-Classic);
// `adult: true` puts the pack behind ChildGuard/PlayerNudity, and online behind the room's say. The same three
// readers (vendorPacks.js, the tool's pack_manifest.py, tuo-dfmod pack_switches.rs) give the same answers.

/** Why a pack is off, as the three readers spell it. */
export const OFF_SWITCHED = 'switched off';
export const OFF_ADULT = 'adult: behind the nudity setting';
export const OFF_ROOM = 'adult: refused by the room';
const offRequires = (name) => `requires "${name}"`;
const offExcluded = (name) => `excluded by "${name}"`;

/**
 * An adult pack reads only when the player shows nudity (ChildGuard/PlayerNudity, DFU's own gate on the X-flagged
 * quests) and, online, only when the room's ruleset allows adult packs. The reason it is off, or null.
 * @param {{ adult: boolean }} def
 * @param {{ nudity?: boolean, online?: boolean, roomAdult?: boolean }} env
 */
export function adultPackOff(def, { nudity = false, online = false, roomAdult = false } = {}) {
  if (!def.adult) return null;
  if (online && !roomAdult) return OFF_ROOM;
  return nudity ? null : OFF_ADULT;
}

/**
 * The packs on, in name order, and the ones off with their reasons. `enabled(name)` is the player's switch; the
 * requires close over the set until nothing more drops; of two packs that exclude each other and are both on, the
 * EARLIER NAME stands and the later is off - so the owner's `switch.default` picks the pair's default and a player
 * who turns both on gets the alphabetical one, warned. Unknown names in `requires` keep the pack off; unknown names
 * in `excludes` exclude nothing. `enabled` answers true, false, or the reason a pack is off.
 * @param {ReadonlyArray<{ name: string, switch: { excludes: readonly string[], requires: readonly string[] } }>} defs
 * @param {(name: string) => boolean | string} enabled
 * @returns {{ on: readonly string[], off: readonly { name: string, reason: string }[] }}
 */
export function resolvePackSwitches(defs, enabled) {
  const sorted = [...defs].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const byName = new Map(sorted.map((d) => [d.name, d]));
  const off = new Map();
  for (const d of sorted) {
    const e = enabled(d.name);
    if (e !== true) off.set(d.name, typeof e === 'string' ? e : OFF_SWITCHED);
  }
  const isOn = (n) => byName.has(n) && !off.has(n);
  const excludedBy = (d, other) => d.switch.excludes.includes(other.name) || other.switch.excludes.includes(d.name);
  let changed = true;
  while (changed) {
    changed = false;
    for (const d of sorted) {
      if (off.has(d.name)) continue;
      const missing = d.switch.requires.find((r) => !isOn(r));
      if (missing !== undefined) { off.set(d.name, offRequires(missing)); changed = true; continue; }
      const earlier = sorted.find((o) => o.name < d.name && isOn(o.name) && excludedBy(d, o));
      if (earlier) { off.set(d.name, offExcluded(earlier.name)); changed = true; }
    }
  }
  return Object.freeze({
    on: Object.freeze(sorted.filter((d) => !off.has(d.name)).map((d) => d.name)),
    off: Object.freeze(sorted.filter((d) => off.has(d.name)).map((d) => Object.freeze({ name: d.name, reason: off.get(d.name) }))),
  });
}

/** The two laws together: the adult gate folds into the switch, then the links resolve. */
export function packsOn(defs, enabled, env = {}) {
  return resolvePackSwitches(defs, (name) => enabled(name) && (adultPackOff(defs.find((d) => d.name === name) ?? { adult: false }, env) ?? true));
}
