// QAE-2 (QUEUE row 16): what the Quest Actions Extension restatements share - Jagget's 2.0.0 sources
// (github.com/Jagget/QuestActionsExtension at 56a407e, Actions/*.cs), one file per verb family beside qaeVitals.js.
// The machine hands `hooks.playerEntity` as a getter (machine.js _buildHooks); the test fixtures hand the entity
// itself, as qaeVitals.js's do - both read here.

/** .NET's Regex.Match over an alternation: the leftmost match, the first alternative there. */
export function firstMatch(alternatives, source) {
  let best = null;
  alternatives.forEach((re, i) => {
    const m = re.exec(source);
    if (m && (!best || m.index < best.m.index)) best = { m, i };
  });
  return best?.m ?? null;
}

export const num = (g, k) => (g?.[k] != null ? Number(g[k]) : 0);

export function playerOf(hooks) {
  const p = hooks?.playerEntity;
  return (typeof p === 'function' ? p() : p) ?? null;
}
