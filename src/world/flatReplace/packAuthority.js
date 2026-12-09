// @ts-check
// WHOSE SWITCH IS IT. A flat pack's `Enabled` either changes the GAME - who stands in a street, who can be
// talked to, what a rule allows - or it changes nothing but how this one player's screen looks. The first kind
// is the server's, offline as well as online, and is read off the ruleset row (`flat_replace.packs.<slug>
// .enabled`, a tuo_tunables row carried by the ruleset and twinned in
// crates/tuo-world/src/flat_replace/tunables.rs); the second kind stays the player's.
//
// A pack with no class named here is treated as the server's: the safe end of an unknown.
export const AUTHORITY = Object.freeze({
  // Street people appear and disappear, 60 new quest markers come with them, and every other player in the room
  // sees the same street - a whole-mod on/off for a content mod, which this file calls G.
  'lively-cities': 'G',
  // Today the pack carries riding-widget pictures only; the law it waits on is riding speed and stamina, which the
  // plan names G outright. Shipped off, and the switch is the ruleset's from the start so turning the law on later
  // needs no migration.
  'free-rein': 'G',
  // Owner call. The pack is resources (it changes no rule, no spawn and no outcome, which reads as P), but what it
  // paints is a person, and which race stands in a doorway is a world fact every player in the room shares. Listed
  // for the owner and treated as G until they say otherwise, as the rule asks.
  'elves-beastfolk': '?',
});
export const PLAYER_CLASSES = Object.freeze(['P']);
/** Whether this pack's switch belongs to the player (`P`) or to the ruleset (`G`, `?`, or a pack not named). */
export const isPlayerSwitch = (vendor) => PLAYER_CLASSES.includes(AUTHORITY[vendor]);

/**
 * The switch a flat pack actually runs behind.
 *
 * A player-class pack reads the player's own setting. A game-class pack reads the ruleset's row and, where the
 * ruleset carries none, the pack's own SHIPPED default - never the player's stored value, which is exactly the
 * local override a client must reject.
 *
 * @param {string} vendor
 * @param {{ruleset?: (key: string) => (boolean|undefined|null), shipped?: (vendor: string) => boolean, player?: (vendor: string) => boolean}} doors
 */
export function flatPackOn(vendor, { ruleset = () => undefined, shipped = () => false, player = () => false } = {}) {
  if (isPlayerSwitch(vendor)) return !!player(vendor);
  const row = ruleset(rulesetKey(vendor));
  return row == null ? !!shipped(vendor) : !!row;
}
/** The tunables row a game-class pack's switch lives in, named once here and twinned in the Rust. */
export const rulesetKey = (vendor) => `flat_replace.packs.${String(vendor).replace(/-/g, '_')}.enabled`;
/** Every game-class pack of a vendor list, with the row each needs on the ruleset. */
export const rulesetRows = (vendors) => vendors.filter((v) => !isPlayerSwitch(v)).map((v) => ({ vendor: v, key: rulesetKey(v), class: AUTHORITY[v] ?? 'G' }));
