// The target frame is the last foe the player struck, not a reticle raycast: that answers the same question for free.
// It fades rather than latches, because a bar for a foe left thirty seconds ago is furniture; it clears at once when the foe dies.
import { foeTitle } from '../../systems/foeTitle.js';   // What a special foe is called, one home

export const FOE_TARGET_SECONDS = 6;
/** LOOT7 (the Loot arc): a CHAMPION's trait before its name; ELITE FOES: "Elite" before it; REVENANT: its own name -
 *  systems/foeTitle.js, the one home every surface asks (a leaf, as this one is). */
const titled = (e, base) => foeTitle(e, base);

let _foe = null;
let _left = 0;
/** TELL9: seconds since the player last struck a foe (markFoeStruck) - a threat yields to a foe struck this recently. */
let _sinceStruck = Infinity;
/** TELL9: a foe that winds up at me takes the bar unless I struck another in
 *  the last THREAT_YIELD_S seconds. */
export const THREAT_YIELD_S = 2;
/** TELL9: the poise track's reader - `(foe) => { state, fill, word } | null` - registered by the host that knows the
 *  brain (scenes/hostCombat.js: ai/tactics.js poiseTrack); this leaf imports none. */
let _poiseOf = null;
export function setFoePoiseReader(fn) { _poiseOf = typeof fn === 'function' ? fn : null; }

/** The one call both damage paths make. `fromPlayer` is already the
 *  flag each of them takes, so this asks nothing new of either. */
export function markFoeStruck(foe, { fromPlayer = true } = {}) {
  if (!fromPlayer || !foe?.entity) return;
  // AUDIT PRE-MERGE 1003 U3: a fighter of the bout on the sand (its `entity.bout` tag - scenes/arena/arenaBouts.js) is the
  // versus bar's, which names it and draws its health already (ui/arena/arenaHud.js): the frame stood on every ladder bout
  // from the first blow, under the bar, its name bleeding through. The undercroft's chained beasts carry a tag too
  // (world/arena/arenaUndercroft.js chainTag) and no bar stands for them - they keep the frame.
  const bout = foe.entity.bout;
  if (bout && !bout.chained) return;
  _foe = foe;
  _left = FOE_TARGET_SECONDS;
  _sinceStruck = 0;   // TELL9: a threat yields to it for THREAT_YIELD_S
}

/** TELL9 (11.1): a foe began a wind-up at the local player (scenes/hostCombat.js tellCues, at its wind's start): it is
 *  the bar's foe now, unless I struck another in the last THREAT_YIELD_S - the foe I am fighting keeps it; its own
 *  wind-up refreshes its welcome. A bout's fighter is the versus bar's (as markFoeStruck); a dead foe has none. */
export function markFoeThreat(foe) {
  if (!foe?.entity || foe.dead) return;
  const bout = foe.entity.bout;
  if (bout && !bout.chained) return;
  if (_foe && _foe !== foe && !_foe.dead && (_sinceStruck < THREAT_YIELD_S || _foe.duel)) return;   // AUDIT TELL U7: nor while my duel's opponent holds it (its health comes only as the duel's word does)
  _foe = foe;
  _left = FOE_TARGET_SECONDS;
}

/** Per-frame decay, from the one host-agnostic HUD call. */
export function tickFoeTarget(dt = 0) {
  _sinceStruck += dt;
  if (!_foe) return;
  _left -= dt;
  if (_left <= 0 || _foe.dead) { _foe = null; _left = 0; }
}

/**
 * What the HUD should show, or null. Pure read: name, health, max, and
 * how much of its welcome is left (for a fade).
 */
export function foeTarget() {
  const e = _foe?.entity;
  if (!e || _foe.dead) return null;
  const max = e.maxHealth || e.health || 1;
  return {
    name: String(titled(e, e.name ?? e.career?.name ?? 'Foe')),   // LOOT7: a champion's trait before its name; ELITE FOES: an elite's word; REVENANT: its own name
    health: Math.max(0, e.health ?? 0),
    maxHealth: max,
    fade: Math.min(1, _left / 1.5),   // the last second and a half
    poise: _poiseOf ? _poiseOf(_foe) ?? null : null,   // TELL9: the poise track under the health (null: none drawn)
  };
}

/** WHICH foe the target frame shows - the entity itself, not its name.
 *  Two rats are two foes: the HUD's loss readout keys on this, so a
 *  switch between same-named foes does not carry one's lost health onto
 *  the other's bar. Null when there is no target. */
export function foeTargetRef() {
  const e = _foe?.entity;
  return e && !_foe.dead ? e : null;
}

/** A host tearing down, and the tests. */
export function clearFoeTarget() { _foe = null; _left = 0; _sinceStruck = Infinity; }
