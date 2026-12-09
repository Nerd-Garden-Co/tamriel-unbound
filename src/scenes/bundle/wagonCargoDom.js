// @ts-check
// BUNDLE-H2 (the mount of BUNDLE-H's wagonManifest.js): THE STABLE PAGE'S CARGO SECTION - the manifests in my custody
// as the Holdings page lists them (never the route), the value carried, the carry kind's cost (speed, stealth,
// invisibility) in words. Nothing to show with no manifest in hand: the section stands down, the Stable is the Stable.
import { el, divider } from '../../ui/bundle/bundleDom.js';
import { t } from '../../systems/textManager.js';

export const CARGO_WORDS = Object.freeze({
  title: () => t('bundle.cargo.title', 'Cargo'),
  row: (r) => `${r.id}: ${r.items} item${r.items === 1 ? '' : 's'}, ${r.units} units, ${r.from} to ${r.to} (${r.status})`,
  value: (v) => `${v} ${t('bundle.cargo.value', 'gold under seal')}`,
  speed: (x) => `${t('bundle.cargo.speed', 'Speed')} ${Math.round(x * 100)}%`,
  closed: () => t('bundle.cargo.closed', 'no stealth, no invisibility while it rides'),
});

/** The section, or null when the page has no cargo to show. */
export function cargoSectionNode(m) {
  if (!m.rows.length) return null;
  const sec = el('div', `hld-cargo carry-${m.kind}`);
  sec.append(divider(CARGO_WORDS.title()));
  const list = el('div', 'hld-list');
  for (const r of m.rows) { const row = el('div', 'hld-cargo-row', CARGO_WORDS.row(r)); row.setAttribute('data-manifest', r.id); list.append(row); }
  sec.append(list);
  const cost = [CARGO_WORDS.speed(m.speedX)];
  if (!m.stealth || !m.invisibility) cost.push(CARGO_WORDS.closed());
  sec.append(el('p', 'px-note', `${CARGO_WORDS.value(m.value)}; ${cost.join('; ')}`));
  return sec;
}
