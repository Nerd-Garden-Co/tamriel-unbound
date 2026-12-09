// @ts-check
// BUNDLE-H (B3-1/B3-2/B3-3's windows): THE SEAT TAB'S MARCH KIND - beside the town seat's panels (ui/seatTab.js), a
// march parcel's page: the parcels of the region with life/overlay/owner, the charter badge and its disclosed risk,
// the upkeep line (what is due, how late), the ADM tier (a tier, never the number - the law's own rule), the
// structures with their tier and what the next tier still needs, the defender's windows. A model over server rows.
import { mapOverlay } from '../../net/bundle/parcels.js';
import { charterOf, upkeepState, upkeepDaily, aggregateHoldings, admTier, admClamp } from '../../net/bundle/charters.js';
import { tierRow, kindOf, TIERS } from '../../net/bundle/structures.js';
import { OVERLAY_WORDS } from './marchRows.js';

export const MARCH_PANELS = Object.freeze({ parcels: 'The marches', charter: 'Charter', upkeep: 'Upkeep', adm: 'Defence', structures: 'Structures', windows: 'Defender\'s windows' });
export const UPKEEP_WORDS = Object.freeze({ active: 'paid', delinquent: 'late', grace: 'in grace', reclaimable: 'reclaimable' });
export const ADM_WORDS = Object.freeze({ shell: 'a shell', lived_in: 'lived in', fortress: 'a fortress' });
const DAY_NAMES = Object.freeze(['Sundas', 'Morndas', 'Tirdas', 'Middas', 'Turdas', 'Fredas', 'Loredas']);

/** A parcel row: its words, whether it is the reader's guild's. */
export const parcelRow = (r, guild) => ({ id: r.id, life: r.life, overlay: r.overlay, owner: r.owner, charter: r.charter, mine: !!guild && r.owner === guild, line: `${r.id} - ${r.life}, ${OVERLAY_WORDS[r.overlay] ?? r.overlay}${r.owner ? `, held by ${r.owner}` : ''}` });
/** The charter badge: the kind's words and its disclosed risk. */
export function charterBadge(kind) {
  const c = charterOf(kind);
  if (!c) return null;
  return { kind: c.kind, authority: c.authority, protection: c.protection, services: c.services, risk: c.riskDisclosed, roadTax: c.roadTax, line: `${c.kind}: ${c.authority}; protection ${c.protection}, services ${c.services}${c.riskDisclosed ? ' - at your own risk' : ''}` };
}
/** The upkeep line: due per day over the guild's holdings (own + declared allies), its state against the day paid through. */
export function upkeepLine({ base, own, declared = [], paidThroughDay, nowDay }) {
  const due = upkeepDaily(base, aggregateHoldings({ own, declared }));
  const state = upkeepState(paidThroughDay, nowDay);
  const late = Math.max(0, nowDay - paidThroughDay);
  return { due, state, late, line: `${due} gold a day, ${UPKEEP_WORDS[state]}${late > 0 ? ` (${late} day${late === 1 ? '' : 's'} late)` : ''}` };
}
/** The defence line: the ADM as its tier word alone. */
export const admLine = (adm) => { const tier = admTier(admClamp(adm)); return { tier, line: `The march is ${ADM_WORDS[tier]}.` }; };
/** A structure row: the kind, the tier's name, health over the tier's, what the next tier still needs. */
export function structureRow(s) {
  const k = kindOf(s.kind), t = tierRow(s.tier), next = tierRow(s.tier + 1);
  if (!k || !t) return null;
  const need = next ? Math.max(0, next.materials - s.delivered) : null;
  return { id: s.id, kind: s.kind, role: k.role, tier: s.tier, name: t.name, health: s.health, healthMax: t.health, damaged: !!s.damaged, next: next ? { name: next.name, materials: need, days: next.days } : null,
    line: `${s.kind} (${t.name}) ${s.health}/${t.health}${s.damaged ? ', damaged' : ''}${next ? ` - ${need} materials and ${next.days} days to ${next.name}` : ' - at its height'}` };
}
/** The windows: hour-of-week starts as day names and hours. */
export const windowRows = (windows) => windows.map((h) => ({ hour: h, line: `${DAY_NAMES[Math.floor(h / 24) % 7]} ${String(h % 24).padStart(2, '0')}:00` }));

/** The page: every panel's rows over the server's rows for one region. */
export function seatMarchModel({ parcels, region, guild = null, charter = null, upkeep = null, adm = null, structures = [], windows = [] }) {
  const rows = mapOverlay(parcels).filter((r) => r.region === region).map((r) => parcelRow(r, guild));
  return {
    panels: MARCH_PANELS,
    parcels: rows,
    mine: rows.filter((r) => r.mine).map((r) => r.id),
    charter: charterBadge(charter),
    upkeep: upkeep ? upkeepLine(upkeep) : null,
    adm: adm == null ? null : admLine(adm),
    structures: structures.map(structureRow).filter(Boolean),
    windows: windowRows(windows),
    tiers: TIERS.map((t) => t.name),
  };
}
