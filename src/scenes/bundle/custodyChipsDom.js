// @ts-check
// BUNDLE-H2 (the mount of BUNDLE-H's custodyDoors.js chips): THE HUD'S CUSTODY CHIPS beside B1's signage chip - one
// chip per custody that would refuse a journey now, its word and its shape class the meaning, the pulse (2 Hz asked,
// the plan's rate drawn) only the eye's.
import { el, pulse, surfaceHz } from '../../ui/bundle/bundleDom.js';
import { t } from '../../systems/textManager.js';

export const CHIP_PULSE_HZ = () => surfaceHz('custody_chips');
export const CHIP_WORDS = Object.freeze({
  tribute: () => t('bundle.custody.tribute', 'tribute'),
  cargo: () => t('bundle.custody.cargo', 'cargo'),
  trophy: () => t('bundle.custody.trophy', 'trophy'),
});

export function custodyChipsNode(chips, deps = {}) {
  const wrap = el('span', 'hud-custody');
  for (const k of chips) {
    const chip = el('span', `hud-chip custody-${k}`, CHIP_WORDS[k]?.() ?? k);
    chip.setAttribute('data-kind', k);
    pulse(chip, CHIP_PULSE_HZ(), deps);
    wrap.append(chip);
  }
  if (!chips.length) wrap.setAttribute('hidden', '');
  return wrap;
}
