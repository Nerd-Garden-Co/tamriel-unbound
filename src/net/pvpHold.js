// @ts-check
// PVP HOLD: the one law every PvP surface reads. `pvp` is held by the SERVER RULESET per
// environment (prod + qa hold it, ptr opens it) and never by the static list; until a server has said its list the
// answer is held. One refusal word on the wire (`withheld`), one line shown.
import { isFeatureHeld, setServerHeld, serverHeldKnown, SERVER_HELD_ID } from '../systems/heldFeatures.js';
import { setLongSkyHeld } from './firmament/firmamentLaw.js';
import { t } from '../systems/textManager.js';

export const PVP_HELD_ID = SERVER_HELD_ID;
/** The wire's refusal word - the account service's, the relay's, tuo-entity held.rs HELD_WORD. */
export const PVP_HELD_WORD = 'withheld';
/** The ids a server may say (the shape every door checks before it is believed). */
const HELD_ID_RE = /^[a-z][a-z0-9-]{1,40}$/;
const HELD_LIST_MAX = 64;

/** Whether PvP is open on this realm now. */
export const pvpOpen = () => !isFeatureHeld(PVP_HELD_ID);
/** The wire word while held, else null - what a `can()` answers first. */
export const pvpHeldWhy = () => (pvpOpen() ? null : PVP_HELD_WORD);
/** The one line shown for a held act (D3: one line, not a per-surface text). */
export const pvpHeldLine = () => t('held.withheld', 'This is not open on this realm yet.');
/** Whether a wire's refusal word is the hold's. */
export const isHeldWord = (why) => why === PVP_HELD_WORD;

/** Speed's 125 opens only on a server's word: isFeatureHeld is fail-open for every id but pvp, so before the first list the sky reads held. */
export const LONG_SKY_HELD_ID = 'long-sky';
setLongSkyHeld(() => !serverHeldKnown() || isFeatureHeld(LONG_SKY_HELD_ID));

/** A held list as a server said it, or null where the field is not a list (an older server: nothing learned). @param {unknown} x */
export const heldListOf = (x) => (Array.isArray(x) ? x.filter((id) => typeof id === 'string' && HELD_ID_RE.test(id)).slice(0, HELD_LIST_MAX) : null);

/** A door's word on the ruleset: the Go hello's `held_features`, the relay welcome's `hd`, the account read's `held`.
 *  @param {unknown} list @param {'go'|'relay'|'account'} source */
export function serverSaidHeld(list, source) {
  const l = heldListOf(list);
  if (l) setServerHeld(l, source);
  return l;
}
