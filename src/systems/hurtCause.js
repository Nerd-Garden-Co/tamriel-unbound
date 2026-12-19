// @ts-check
// NAME EVERY HURT. A fall, a need's bite or a drowning changes the bar on this client alone; each says its cause once
// (throttled, so a tick is no spam) and is remembered, so the server's echo of it is named too and never "unseen".
import { t } from './textManager.js';

/** The same cause is said once per this window; the cause is remembered on every hurt. */
export const HURT_CAUSE_SAY_MS = 8000;
/** The cause table: the English line, keyed under hurt.cause.* in Port_Strings. */
const LINES = {
  fall: (n) => t('hurt.cause.fall', 'You fall and hurt yourself (-{n})', { n }),
  cold: (n) => t('hurt.cause.cold', 'You are freezing (-{n})', { n }),
  heat: (n) => t('hurt.cause.heat', 'The heat is scorching you (-{n})', { n }),
  thirst: (n) => t('hurt.cause.thirst', 'You are wasting from thirst (-{n})', { n }),
  nakedCold: (n) => t('hurt.cause.nakedCold', 'The cold bites your bare skin (-{n})', { n }),
  sun: (n) => t('hurt.cause.sun', 'The sun burns your bare skin (-{n})', { n }),
  drown: () => t('hurt.cause.drown', 'You are drowning'),
};
/** @typedef {keyof typeof LINES} HurtCauseKind */
/** @type {{ kind: string, amount: number, at: number }[]} */
const recent = [];
/** @type {Map<string, number>} */
const saidAt = new Map();
const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** The line a cause says, in the player's language. */
export const hurtCauseLine = (/** @type {string} */ kind, amount = 0) => (LINES[/** @type {HurtCauseKind} */ (kind)] ?? LINES.fall)(Math.max(0, Math.round(amount)));

/** A client-side hurt of `amount` from `kind`: remembered, and said (`say`) unless the same cause spoke lately. */
export function noteHurtCause(/** @type {string} */ kind, amount, { say = null, now = clock() } = {}) {
  recent.push({ kind, amount, at: now });
  if (recent.length > 16) recent.shift();
  const last = saidAt.get(kind);
  if (last !== undefined && now - last < HURT_CAUSE_SAY_MS) return false;
  saidAt.set(kind, now);
  say?.(hurtCauseLine(kind, amount));
  return true;
}
/** The newest local cause within `withinMs` of `now`, or null. */
export function recentHurtCause(withinMs, now = clock()) {
  for (let i = recent.length - 1; i >= 0; i--) if (now - recent[i].at <= withinMs) return recent[i];
  return null;
}
export function resetHurtCauses() { recent.length = 0; saidAt.clear(); }
