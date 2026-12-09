// @ts-check
// (B3-5's host): THE WAGON'S MANIFEST - the hitched wagon carries the cargo manifests in my custody (the
// Trade Pack rides in the pack when no wagon is hitched): the speed factor the motor multiplies, stealth and
// invisibility closed, the cargo rows the Holdings page shows, the risk preview over the route the host hands. With
// the layer off the wagon is the wagon (factor 1, no rows). The manifests are the server's projection.
import { logisticsOn, encumbrance, riskPreview } from '../../net/bundle/logistics.js';

const inHand = (m, account) => m.custodian === account && (m.status === 'sealed' || m.status === 'moving');
/** The carry kind: a wagon when hitched, a pack otherwise, none without a manifest in hand (or with the layer off). */
export function carryKindOf(manifests, account, { wagonHitched = false } = {}) {
  if (!logisticsOn() || !manifests.some((m) => inHand(m, account))) return 'none';
  return wagonHitched ? 'wagon' : 'pack';
}
/** The factor the wagon's (or the walker's) speed is multiplied by. */
export const wagonSpeedFactor = (manifests, account, opts) => encumbrance(carryKindOf(manifests, account, opts)).speedX;
/** A manifest's cargo row for the Holdings page: never the route (the law's `manifestPublic` keeps that private even from the page). */
export const cargoRow = (m) => ({ id: m.id, items: m.items.length, units: m.items.reduce((s, i) => s + i.units, 0), from: m.origin, to: m.destination, status: m.status, value: m.valueSnapshot, contract: m.contractId, sealed: m.seal });
/** The host's bag each frame: the kind, the factor, what is closed, the rows, the preview over the route's legs. */
export function wagonManifestModel(manifests, account, { wagonHitched = false, legs = null, fee = 0 } = {}) {
  const kind = carryKindOf(manifests, account, { wagonHitched });
  const e = encumbrance(kind);
  const mine = logisticsOn() ? manifests.filter((m) => inHand(m, account)) : [];
  const value = mine.reduce((s, m) => s + m.valueSnapshot, 0);
  return { kind, speedX: e.speedX, stealth: e.stealth, invisibility: e.invisibility, travelDoors: e.travelDoors, rows: mine.map(cargoRow), value, preview: legs && mine.length ? riskPreview({ legs, fee, valueSnapshot: value }) : null };
}
