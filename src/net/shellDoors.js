// @ts-check
// The desktop's game window is the origin dagger://game, which no account host lists and no cross-site cookie reaches:
// the shell takes its account calls same-origin and forwards them itself (app/lib/onlineDoors.cjs). A page with no
// shell, and a host the shell does not carry, dials the base as before.

/** @param {string} base @param {any} [shell] @returns {string} */
export function viaShell(base, shell = /** @type {any} */ (globalThis).daggerShell) {
  const via = typeof shell?.accountVia === 'function' ? shell.accountVia(base) : null;
  return typeof via === 'string' && via ? via : base;
}
