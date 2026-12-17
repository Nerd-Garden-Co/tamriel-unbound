// @ts-check
// THE HELLO'S SHEET ON MY OWN BARS. On the Go lane my health and magicka are the server's: the hello carries the pools
// it holds of me (CharacterFacts cur/max health and magicka, the save's held under the game server's last word), so the
// bars stand from them at the join instead of waiting for the first own row - which the daemon births at 100 before it
// lays the sheet, and which the world host had to read as "not a heal" by a guess. A hello with no sheet (an older
// server, maxHealth 0) lays nothing and the guess stands.

/**
 * Lay the hello's pools on my entity: health to the server's current, never past this side's own maximum (the
 * projection's), magicka the same where the entity keeps one. Answers what was laid, or null for a hello that carries
 * no sheet.
 * @param {any} me @param {{maxHealth?: number, curHealth?: number, maxMagicka?: number, curMagicka?: number} | null} facts
 * @returns {{ health: number | null, magicka: number | null } | null}
 */
export function laySheetFacts(me, facts) {
  if (!me || !facts || !(facts.maxHealth > 0)) return null;
  const out = { health: /** @type {number | null} */ (null), magicka: /** @type {number | null} */ (null) };
  const maxHealth = me.maxHealth > 0 ? me.maxHealth : facts.maxHealth;
  if (Number.isFinite(facts.curHealth)) { me.health = Math.max(0, Math.min(maxHealth, Math.round(facts.curHealth))); out.health = me.health; }
  if (facts.maxMagicka > 0 && Number.isFinite(facts.curMagicka) && Number.isFinite(me.magicka)) {
    const maxMagicka = me.maxMagicka > 0 ? me.maxMagicka : facts.maxMagicka;
    me.magicka = Math.max(0, Math.min(maxMagicka, Math.round(facts.curMagicka))); out.magicka = me.magicka;
  }
  return out;
}
