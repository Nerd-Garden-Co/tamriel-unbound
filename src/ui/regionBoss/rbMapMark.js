// @ts-check
// REGION BOSSES B3: THE BOSSES ON THE HELD MAP - a ring mark per standing boss at its pinned pixel (the gate's mark
// shape, ui/gate/gateMapMark.js readGateMark: `{cx, cy, r, label, phase, tip}` in map pixels, read on the map's own
// poll), each with the EVENT-TIP card a hover asks for (ui/eventMapMarks.js readTip), and the region line the map's
// province label carries - "Bosses: <a> stands / <b> returns in 3h 12m" (net/regionBoss/rbLaw.js rbRegionLine). Pure:
// the host hands the map a FUNCTION (`rbosses: () => marks[]`) and the map learns nothing of a boss.
import { rbRows, rbRosterOf } from '../../net/regionBoss/rbRoster.js';
import { rbPhase, rbRegionName, rbRegionLine, rbReturnsIn, RB_TIMER_DETAIL } from '../../net/regionBoss/rbLaw.js';
import { readTip } from '../eventMapMarks.js';
import { t } from '../../systems/textManager.js';

/** The ring's ink (the design's MARK_INK), the fill under it, the legend's word. */
export const RB_RING_MAP_CSS = '#c8a23a';
export const RB_FILL_CSS = 'rgba(200, 162, 58, 0.14)';
export const RB_MAP_INK = Object.freeze({ ring: RB_RING_MAP_CSS, fill: RB_FILL_CSS });
export const RB_LEGEND_TEXT = () => t('rboss.map.legend', 'A terror of the region');
/** The ring's radius on the map, pixels - the fight's halo, not the pinned spot (a spot would be a dot). */
export const RB_MAP_RING_PX = 1.5;
/** The card's words. */
export const RB_TIP_TEXT = Object.freeze({
  title: (slot, region) => (slot === 'b' ? t('rboss.tip.lord', 'Terror of {region} - Lord', { region: rbRegionName(region) }) : t('rboss.tip.beast', 'Terror of {region} - Beast', { region: rbRegionName(region) })),
  stands: () => t('rboss.tip.stands', 'Stands now'),
  returns: (left) => t('rboss.tip.returns', 'Returns in {left}', { left }),
  detail: () => RB_TIMER_DETAIL,
  slain: (top) => t('rboss.tip.slain', 'Last slain by {top}', { top }),
});

/** The hub's law: a record never heard is a boss that stands (hello says only the fallen and the lately changed). */
export const rbStandsNow = (rec, now) => !rec || rbPhase(rec, now) === 'stands';

/** A boss's card: what it is, where, whether it stands or when it returns, who slew it last. */
export function rbTipOf(row, rec, now) {
  const lines = [`${row.title}, ${rbRegionName(row.region)}`];
  lines.push(rbStandsNow(rec, now) ? RB_TIP_TEXT.stands() : RB_TIP_TEXT.returns(rbReturnsIn(rec.nextAt - now)));
  if (rec?.top?.length) lines.push(RB_TIP_TEXT.slain(rec.top.join(', ')));
  lines.push(RB_TIP_TEXT.detail());
  return readTip({ title: RB_TIP_TEXT.title(row.slot, row.region), lines });
}

/**
 * The marks at `now`: every boss of the roster that STANDS (a fallen one has no ring - its return is the region line's
 * and the card's word), as the gate's reader takes them. `ev(g, s)` the hub's record of a boss, or null.
 * @param {(g: number, s: string) => any} ev @param {number} now @param {ReadonlyArray<any>} [rows]
 */
export function rbMapMarks(ev, now, rows = rbRows()) {
  const out = [];
  for (const row of rows) {
    const rec = ev(row.region, row.slot);
    if (!rbStandsNow(rec, now)) continue;
    out.push({ key: `${row.region}:${row.slot}`, day: 0, cx: row.pixel.x + 0.5, cy: row.pixel.y + 0.5, r: RB_MAP_RING_PX, label: `${row.title} - ${rbRegionName(row.region)}`, phase: 'stands', tip: rbTipOf(row, rec, now) });
  }
  return out;
}
/** What the held map repaints its boss rings on. */
export const rbMarksKey = (marks) => marks.map((m) => `${m.key}|${m.label}|${m.tip?.lines.join('/') ?? ''}`).join(';');

/** The region line for the map's province label, or null for a region without bosses. */
export function rbRegionLineAt(region, ev, now) {
  const pair = rbRosterOf(region);
  if (!pair) return null;
  const recOf = (row) => ev(row.region, row.slot) ?? { ph: 'stands', at: 0, fellAt: 0, nextAt: 0, top: [], n: 0 };
  return rbRegionLine(pair, { a: recOf(pair.a), b: recOf(pair.b) }, now);
}
