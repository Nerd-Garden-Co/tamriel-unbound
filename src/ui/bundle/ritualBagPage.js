// @ts-check
// BUNDLE-H (B2-3's UI seam): THE RITUAL BAG - a pause-face page over tribute.js's `ritualBag`: each live batch of
// mine as a row (its token, its units, carried or in transit, when a transit's drop would expire), the total, and the
// road's refusal line while anything is carried. The ledger is the server's projection; nothing here moves a token.
import { ritualBag, travelRefusal, carriedOf } from '../../net/bundle/tribute.js';
import { custodyLine } from '../../scenes/bundle/custodyDoors.js';

export const RITUAL_BAG_WORDS = Object.freeze({
  title: 'Ritual bag', empty: 'You carry no tribute.', carried: 'carried', in_transit: 'in hand-off',
  total: (n) => `${n} shard${n === 1 ? '' : 's'} of tribute`,
  expires: (s) => `drops in ${s} s`,
});
const stateWord = (s) => (s === 'in_transit' ? RITUAL_BAG_WORDS.in_transit : RITUAL_BAG_WORDS.carried);

/** The page's model: rows, the total, the empty line, the refusal line (null while free to travel). */
export function ritualBagModel(ledger, me, nowMs) {
  const rows = ritualBag(ledger, me, nowMs).map((b) => ({
    token: b.token, units: b.units, state: b.state, word: stateWord(b.state),
    expires: b.expiresAt == null ? null : RITUAL_BAG_WORDS.expires(Math.max(0, Math.ceil((b.expiresAt - nowMs) / 1000))),
  }));
  const total = carriedOf(ledger, me) + rows.filter((r) => r.state === 'in_transit').reduce((s, r) => s + r.units, 0);
  return {
    title: RITUAL_BAG_WORDS.title, rows, total,
    totalLine: rows.length ? RITUAL_BAG_WORDS.total(total) : RITUAL_BAG_WORDS.empty,
    refusal: travelRefusal(ledger, me, 'fast_travel') ? custodyLine() : null,
  };
}
