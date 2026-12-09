// @ts-check
// M2-13 (HOUSING-DESIGN.md 5.2, 5.5, 16): THE RULES THE DESIGN MAY RE-POINT, kept apart from the catalogue and the
// build loop so a change of mind is one file. WHO may build is never decided here: the owner / co-owner / guild-rank
// verdict is HOUSE-BAY's `houseBuildOk` (a deed, a freehold, a lease) or MARCH-1's `plotBuildOk` (a plot), handed in
// as `{ ok, why }` and read as it stands. What is decided here: building mode's own refusals (a guest inside, the
// switch), who the two placers are, and that a hotspot piece and a free piece are both lockdowns.
import { tune, constructionOn } from './tunables.js';

/** One law, two placers: the player's in-game builder and Raven Wright's house editor. */
export const PLACERS = Object.freeze(['player', 'rw']);
export const placerOk = (p) => typeof p === 'string' && PLACERS.includes(p);
/** The tenures a house record may name (the design's vocabulary); the tenure's own law is HOUSE-BAY's / MARCH-1's. */
export const TENURES = Object.freeze(['deed', 'plot', 'freehold', 'lease']);
export const tenureOk = (t) => typeof t === 'string' && TENURES.includes(t);
/** The building verdict's shape - the seam HOUSE-BAY and MARCH-1 answer through. */
export const verdictOk = (v) => !!v && typeof v === 'object' && typeof v.ok === 'boolean' && (v.ok || typeof v.why === 'string');

/**
 * May building mode open here, now: the switch, the tenure's own verdict as handed in, no guest inside while the rule
 * holds (`housing.build.no_guests`), a known placer. A Raven Wright record needs no tenure verdict (an operator-shipped
 * estate has no owner yet) and no guest rule (nobody is inside an editor).
 */
export function buildModeOk({ verdict = null, guests = 0, placedBy = 'player' } = {}) {
  if (!constructionOn()) return { ok: false, why: 'housing-off' };
  if (!placerOk(placedBy)) return { ok: false, why: 'housing-placer' };
  if (placedBy === 'rw') return { ok: true, why: null };
  if (!verdictOk(verdict)) return { ok: false, why: 'housing-no-verdict' };
  if (!verdict.ok) return { ok: false, why: verdict.why };
  if (tune('housing.build.noGuests') === 1 && Number(guests) > 0) return { ok: false, why: 'housing-guests' };
  return { ok: true, why: null };
}
/** Every standing piece is a lockdown (6.2) - a built one and a free one alike; the counts are HOUSE-BAY's. */
export const LOCKDOWN_KINDS = Object.freeze(['hotspot', 'free', 'own', 'mount', 'yard']);
export const isLockdown = (kind) => LOCKDOWN_KINDS.includes(kind);
