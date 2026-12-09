// @ts-check
// ONE LAW, TWO PLACERS.
//
// A rule reached by the table (a block's own flat standing where Daggerfall put it) and a rule reached by a Raven
// Wright record (an author dropping that person into a handcrafted street) run the SAME swap - `flatSwapOf` - so a
// hand-placed villager and a table-placed one are the same billboard with the same portrait and the same size law.
// The only thing the record adds is WHERE, and that the place conditions are not asked: the author already decided.
import { flatSwapOf } from './apply.js';

/** The rules of one pack keyed by id, for a record that names one. */
export const flatRuleIndex = (rules) => new Map(rules.map((r) => [r.id, r]));

/**
 * A hand-placed record (`rw-palette.json`'s `flat` entry shape) resolved against a pack's rules. The record names
 * the rule by id; `at` is the point the editor wrote, in the scene frame the reader hands over. A record whose
 * rule is not in the pack answers null and the caller says so - never a silent empty street.
 * @param {{placed_by?:string, flat?:string, id?:string, at?:number[], yaw?:number}} record
 */
export function placedFlat(record, index) {
  const id = record?.flat ?? record?.id;
  const rule = id == null ? null : index.get(id);
  if (!rule) return null;
  const swap = flatSwapOf(rule);
  return Object.freeze({
    placed_by: 'rw',
    rule: rule.id,
    archive: swap.archive, record: swap.record,
    exact: swap.exact, portrait: swap.portrait,
    at: Object.freeze([...(record.at ?? [0, 0, 0])]),
    yaw: Number.isFinite(record?.yaw) ? record.yaw : 0,
  });
}

/** Every placed record of one pack, the unreadable ones named. */
export function placedFlats(records, rules) {
  const index = flatRuleIndex(rules);
  const placed = [];
  const refused = [];
  for (const r of records ?? []) {
    const p = placedFlat(r, index);
    if (p) placed.push(p); else refused.push(`${r?.flat ?? r?.id ?? '(no id)'}: no rule of this pack`);
  }
  return { placed: Object.freeze(placed), refused: Object.freeze(refused) };
}
