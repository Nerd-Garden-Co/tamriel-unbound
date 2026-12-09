// @ts-check
// BUNDLE-H2 (the mount of BUNDLE-H's contractPage.js): THE CONTRACT PAGE as a board tab's cork - a card per contract
// (the public row's words, the time left, the collateral, the risk preview with its badge), the acts this reader may
// press as buttons the host routes (`bundle:contract-<act>:<id>`); `accept` is the act the controls layer binds.
import { el, actButton, keyOf, riskNode } from './bundleDom.js';
import { CONTRACT_WORDS } from './contractPage.js';
import { t } from '../../systems/textManager.js';

export const CONTRACT_ACT_KEY = 'bundle.contract.accept';
export const CONTRACT_PAGE_WORDS = Object.freeze({
  open: (n) => `${n} ${t('bundle.contract.open', 'open')}`,
  card: (type, reward) => `${type}: ${reward} ${t('bundle.gold', 'gold')}`,
  state: (state, left) => `${state}, ${left}`,
});

/** One contract's card. */
export function contractCardNode(card, deps = {}) {
  const sec = el('section', `notice-panel contract-card${card.mine ? ' mine' : ''}${card.taken ? ' taken' : ''}`);
  sec.setAttribute('data-contract', card.id);
  sec.append(el('h3', null, CONTRACT_PAGE_WORDS.card(card.type, card.reward)));
  sec.append(el('p', 'contract-line', CONTRACT_PAGE_WORDS.state(card.state, card.expiresLine)));
  sec.append(el('p', 'contract-line', card.collateralLine));
  if (card.preview) {
    const risk = el('p', 'contract-risk');
    risk.append(riskNode(card.preview.risk, deps), el('span', 'contract-risk-line', card.previewLine ?? ''));
    sec.append(risk);
  }
  if (card.acts.length) {
    const acts = el('div', 'hld-acts');
    for (const a of card.acts) {
      const accept = a === 'accept';
      acts.append(actButton(accept ? 'primary' : '', CONTRACT_WORDS[a], { action: `bundle:contract-${a}:${card.id}`, act: accept ? CONTRACT_ACT_KEY : null, key: accept ? keyOf(deps, CONTRACT_ACT_KEY) : null }));
    }
    sec.append(acts);
  }
  return sec;
}
/** The page: the title with the open count, the empty line, the cards in the model's order. */
export function contractPageNode(page, deps = {}) {
  const cork = el('div', 'notice-cork notice-contracts');
  const head = el('section', 'notice-panel contract-head');
  head.append(el('h3', null, page.title), el('p', 'notice-seat-mine', CONTRACT_PAGE_WORDS.open(page.open)));
  cork.append(head);
  if (page.empty) cork.append(el('p', 'notice-empty', page.empty));
  for (const c of page.cards) cork.append(contractCardNode(c, deps));
  return cork;
}
