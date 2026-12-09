// @ts-check
// BUNDLE-H2 (the mounts of BUNDLE-H's marchRows.js): the siege HUD's CAPTURE LINE with its ring (B4a's
// capture_volume_ring gap: the ring pulses at the plan's rate, 4 Hz asked, and the state word beside it carries the
// meaning), and the HELD MAP's march key row (heldMap.js's key row shape: who, kinds, a swatch per parcel whose class
// is the overlay word, and the label beside it).
import { el, pulse, surfaceHz } from './bundleDom.js';
import { MARCH_KEY_TITLE } from './marchRows.js';

/** The ring's asked rate is the audit's row; what it draws at is the plan's. */
export const CAPTURE_RING_HZ = () => surfaceHz('capture_volume_ring');

export function siegeVolumeNode(line, deps = {}) {
  const row = el('div', 'sg-works sg-volume');
  const ring = el('span', 'sg-ring');
  pulse(ring, line ? CAPTURE_RING_HZ() : 0, deps);
  row.append(ring, el('span', 'sg-volume-line', line));
  if (!line) row.setAttribute('hidden', '');
  return row;
}
export function marchKeyRowNode(rows, title = MARCH_KEY_TITLE) {
  const row = el('div', 'hmkeyrow hmkeymarch');
  row.append(el('span', 'hmkeywho', title));
  const kinds = el('div', 'hmkeykinds');
  for (const r of rows) {
    const item = el('span', 'hmkeykind');
    const chip = el('span', `hmkeychip hmkeyswatch-${r.swatch}`);
    chip.setAttribute('data-overlay', r.overlay);
    chip.setAttribute('data-life', r.life);
    item.append(chip, el('span', 'hmkeyname', r.label));
    kinds.append(item);
  }
  row.append(kinds);
  return row;
}
