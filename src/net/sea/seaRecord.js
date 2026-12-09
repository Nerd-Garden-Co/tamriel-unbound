// @ts-check
// GUILD-SEA-A (GUILD-SEA-PLAN 1.4, 5.4; S79): THE SEA RECORD on the character page - the holder's voyages done, lost
// to the sea and abandoned, as sea_reputation keeps them. It rides the Record group's own visibility tier (BIO1's
// law untouched): a `sea` object on the group's value, drawn as one line, nothing when the service has not said one.
import { t } from '../../systems/textManager.js';

/** The record group's sea line, or null where the row carries no sea record. */
export function profileSeaLine(record) {
  const s = record?.sea;
  if (!s || typeof s !== 'object') return null;
  const n = (k) => (Number.isSafeInteger(s[k]) && s[k] >= 0 ? s[k] : 0);
  if (!n('done') && !n('failed') && !n('abandoned')) return null;
  return t('sea.record.line', 'Sea: {done, plural, one {# voyage} other {# voyages}}, {failed} lost to the sea, {abandoned} abandoned', { done: n('done'), failed: n('failed'), abandoned: n('abandoned') });
}

/** The snapshot's sea facts off the host's record: what the owner's own page pushes beside its guilds and professions. */
export const seaRecordOf = (rep) => (rep ? { done: rep.done | 0, failed: rep.failed | 0, abandoned: rep.abandoned | 0 } : null);
