// @ts-check
// (the hosts of B2-3, B3-5, B3-7): THE CUSTODY DOORS - Recall, the travel map, the mailbox and the instance
// exit ask one question over the three custody laws (a tribute batch, a cargo manifest in my custody, a boss trophy
// carried) and hear one word. The records are the server's projection on hello, kept here until the next one; the
// doors themselves (world.js recallToAnchor / openTravelMap, the PostBox, the instance exit) call `ask` first.
import { travelRefusal, TRAVEL_DOORS, CARGO_HELD_WORD } from '../../net/bundle/tribute.js';
import { cargoTravelRefusal } from '../../net/bundle/logistics.js';
import { trophyRefusal } from '../../net/bundle/bossEncounter.js';
import { t } from '../../systems/textManager.js';

/** The three custodies a door asks, in the order the first refusal wins. */
export const CUSTODY_KINDS = Object.freeze(['tribute', 'cargo', 'trophy']);
export { TRAVEL_DOORS, CARGO_HELD_WORD };

/** @typedef {{ tribute: any|null, manifests: readonly any[], harvests: readonly any[] }} CustodyProjection */
/** @returns {CustodyProjection} */
export const emptyCustody = () => ({ tribute: null, manifests: [], harvests: [] });

/**
 * The door's answer: `{ word, kind }` for the first custody that binds `account` at `door`, else null. An unknown door
 * is no door (the laws' own rule).
 * @param {CustodyProjection} p
 */
export function custodyRefusal(p, account, door) {
  if (!TRAVEL_DOORS.includes(door)) return null;
  if (p.tribute && travelRefusal(p.tribute, account, door)) return { word: CARGO_HELD_WORD, kind: 'tribute' };
  for (const m of p.manifests) if (cargoTravelRefusal(m, account, door)) return { word: CARGO_HELD_WORD, kind: 'cargo' };
  for (const h of p.harvests) if (trophyRefusal(h, account, door)) return { word: CARGO_HELD_WORD, kind: 'trophy' };
  return null;
}
/** The one line shown (B2's catalog row). */
export const custodyLine = () => t('held.withheldCargo', 'The tribute you carry binds you to the road.');
/** What a bound player carries, for the HUD chip: the custodies that would refuse a journey now. */
export const custodyChips = (p, account) => CUSTODY_KINDS.filter((k) => custodyRefusal(p, account, 'fast_travel')?.kind === k || (k !== 'tribute' && custodyRefusal({ ...p, tribute: null, manifests: k === 'cargo' ? p.manifests : [], harvests: k === 'trophy' ? p.harvests : [] }, account, 'fast_travel')?.kind === k));

/** THE HOST: the projection heard from hello (`{ tribute, manifests, harvests }`), asked at each door.
 *  @param {{ account: () => string, say?: (line: string) => void }} deps */
export function createCustodyDoors({ account, say = () => {} }) {
  let projection = emptyCustody();
  return {
    hear(p) { projection = { tribute: p?.tribute ?? null, manifests: p?.manifests ?? [], harvests: p?.harvests ?? [] }; },
    ask: (door) => custodyRefusal(projection, account(), door),
    /** The door's one-liner: true when refused (and the line said). */
    refuse(door) { const r = custodyRefusal(projection, account(), door); if (r) say(custodyLine()); return r != null; },
    chips: () => custodyChips(projection, account()),
    get projection() { return projection; },
  };
}
