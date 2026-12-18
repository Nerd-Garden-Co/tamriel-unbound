// The dev probe's read of the open spellbook (window.__spellbook): the classic window has fields, the enhanced one is a DOM overlay with none.
export function spellbookProbeState(sb) {
  if (!sb || sb.done) return null;
  const labels = typeof sb.effectLabels === 'function' ? (i) => sb.effectLabels(i) : () => ['', ''];
  return {
    skin: typeof sb.effectLabels === 'function' ? 'classic' : 'enhanced',
    buyMode: sb.buyMode, selected: sb.selectedIndex, scroll: sb.scrollIndex, top: sb.top,
    name: sb.selected?.name ?? null,
    effects: [0, 1, 2].map(labels),
    rows: (sb._rows ?? []).map((r) => ({ text: r.text, dim: r.dim })),
  };
}
