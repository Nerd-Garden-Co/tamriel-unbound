// @ts-check
// BUNDLE-H2 (the mounts of BUNDLE-H's bossV2Arms.js): THE REMAINS CONTAINER at a kill (a row per part with Take
// where it still lies - the act the controls layer binds - and what a part still needs), and THE BEACON on the map
// (B4a's beacon_circle gap: the circle pulses at the plan's rate, 8 Hz asked, and the word "beacon" stands on it).
import { el, actButton, keyOf, pulse, surfaceHz } from '../../ui/bundle/bundleDom.js';
import { t } from '../../systems/textManager.js';

export const HARVEST_ACT_KEY = 'bundle.harvest.take';
export const BEACON_PULSE_HZ = () => surfaceHz('beacon_circle');
export const BOSS_DOM_WORDS = Object.freeze({
  take: () => t('bundle.harvest.take', 'Take'),
  beacon: () => t('bundle.beacon.word', 'beacon'),
  expires: (ms) => (ms <= 0 ? t('bundle.harvest.gone', 'gone') : `${Math.ceil(ms / 60_000)} ${t('bundle.harvest.minLeft', 'min left')}`),
});

export function harvestContainerNode(arm, nowMs, deps = {}) {
  const sec = el('section', 'notice-panel harvest-container');
  sec.append(el('h3', null, arm.line));
  const ul = el('ul', 'harvest-rows');
  for (const r of arm.rows) {
    const li = el('li', `harvest-row${r.taken ? ' taken' : r.loose ? ' loose' : ' needs'}`);
    li.setAttribute('data-part', r.kind);
    li.append(el('span', 'harvest-word', r.line));
    if (!r.taken) li.append(actButton(r.loose ? 'primary' : '', BOSS_DOM_WORDS.take(), { action: `bundle:harvest-take:${r.kind}`, act: HARVEST_ACT_KEY, key: keyOf(deps, HARVEST_ACT_KEY) }));
    ul.append(li);
  }
  sec.append(ul, el('p', 'notice-seat-mine', BOSS_DOM_WORDS.expires(arm.expiresAt - nowMs)));
  return sec;
}
export function beaconNode(b, deps = {}) {
  const n = el('div', `map-beacon${b.circle ? ' carried' : ''}`);
  n.setAttribute('data-kill', `${b.killPx[0]},${b.killPx[1]}`);
  const ring = el('span', 'beacon-ring');
  if (b.circle) { ring.setAttribute('data-at', `${b.circle.at[0]},${b.circle.at[1]}`); ring.setAttribute('data-r', String(b.circle.r)); }
  pulse(ring, BEACON_PULSE_HZ(), deps);
  n.append(ring, el('span', 'beacon-word', BOSS_DOM_WORDS.beacon()));
  n.setAttribute('title', b.line);
  return n;
}
