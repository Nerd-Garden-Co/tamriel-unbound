// The classic scope: where the enhanced skin must not reach.
// A player who chose the classic travel map keeps its prompts and lists, so the shared hooks ask this first.

let depth = 0;

/** Is a classic-by-choice window drawing right now? */
export const inClassicScope = () => depth > 0;

/** Run `fn` with the enhanced hooks stood down. */
export function classicScope(fn) {
  depth++;
  try { return fn(); } finally { depth--; }
}
