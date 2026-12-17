// @ts-check
// THE LANDING'S OWN POOLS. ServerLanded carries my sheet after the landing in whole points (health, max_health,
// magicka), ahead of the row's coarser percent, and the world read only the feel words off it. The points go on the
// bars at once, and the percent the row will say for the same sheet is stood on the session first, so the row's word
// for this very landing is a repeat and not a second hurt rounded off a percent.

/** The daemon's percent of a sheet (partd spells/land.rs health_pct: the floor, clamped). */
export const healthPctOf = (health, maxHealth) => Math.max(0, Math.min(100, Math.floor((Math.max(0, health) * 100) / Math.max(1, maxHealth))));

/**
 * Lay a landing's pools on my entity: health when the landing names a sheet (max_health > 0), held under this side's
 * maximum; magicka only while my row carries a pool (`session.ownMagicka` not null - the minted defaults of an older
 * daemon are no pool). Answers what was laid, or null for a landing that names no sheet.
 * @param {any} me @param {any} l @param {{ ownHealthPct?: number | null, ownMagicka?: number | null } | null} [session]
 */
export function landedPools(me, l, session = null) {
  if (!me || !l || !(l.maxHealth > 0) || !Number.isFinite(l.health)) return null;
  const maxHealth = me.maxHealth > 0 ? me.maxHealth : l.maxHealth;
  me.health = Math.max(0, Math.min(maxHealth, l.health));
  const out = { health: me.health, magicka: /** @type {number | null} */ (null), pct: healthPctOf(l.health, l.maxHealth) };
  if (session) session.ownHealthPct = out.pct;
  if (session && session.ownMagicka !== null && session.ownMagicka !== undefined && Number.isFinite(l.magicka) && Number.isFinite(me.magicka)) {
    const maxMagicka = me.maxMagicka > 0 ? me.maxMagicka : l.magicka;
    me.magicka = Math.max(0, Math.min(maxMagicka, l.magicka)); out.magicka = me.magicka;
    session.ownMagicka = me.magicka;
  }
  return out;
}
