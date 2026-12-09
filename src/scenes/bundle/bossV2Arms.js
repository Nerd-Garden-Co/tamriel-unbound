// @ts-check
// BUNDLE-H (B3-7's arms, beside scenes/regionBoss/rbHost.js - CONTESTS-2's host is read-only): WORLD BOSS v2's FLEE
// and HARVEST arms over bossEncounter.js - the hub's `rbev` row read into the body's words (the sprite's part states,
// the scar name, the fled phase), the flee route the body walks when the row says `fled`, the harvest container as
// the remains book's shape at the kill, the trophy's custody, the beacon only where exposed and open. With every V2
// layer off the arms answer nothing and B0-B4 keep their byte. The server runs the law; the client reads.
import { flee, shouldFlee, openHarvest, harvestPart, takeTrophy, bankTrophy, beaconPublished, PART_KINDS, HARVEST_TOOLS } from '../../net/bundle/bossEncounter.js';
import { pvpOpen } from '../../net/pvpHold.js';

export const BOSS_ARM_WORDS = Object.freeze({ fled: 'It flees toward its lair.', harvest: 'The carcass may be harvested.', trophy: 'You take the trophy.', beacon: 'A beacon burns over the kill.', needs: (t) => `This part needs a ${t.replace(/_/g, ' ')}.`, taken: 'Nothing is left of it.' });

/** The body's words off an encounter: each part's sprite state, the name the scars give, the phase. */
export function bossBodyState(e) {
  return {
    parts: e.parts.map((p) => ({ kind: p.kind, state: p.broken ? 'broken' : 'whole', effect: p.broken ? p.brokenEffect : null })),
    name: e.nameSuffix, scars: [...e.scars], phase: e.phase, flights: e.flights, effects: [...e.effects],
  };
}
/** The flee arm: when the row says the boss should flee, the route the body walks (null with the layer off or no flights left). */
export function fleeArm(e, { health, phaseTimeUp = false, from, lair }) {
  if (!shouldFlee(e, { health, phaseTimeUp })) return null;
  const f = flee(e, { from, lair });
  return f && { route: f.route, remanifestAt: f.remanifestAt, dropped: f.dropped, scar: e.nameSuffix, phase: f.phase, toTheDeathNext: f.toTheDeathNext, line: BOSS_ARM_WORDS.fled };
}
/** The harvest arm at the kill: the container as the remains book reads it (one row per part, its tool), the beacon. */
export function harvestArm(e, { nowMs, tier, open = pvpOpen() }) {
  const h = openHarvest(e, { nowMs, tier, open });
  if (!h) return null;
  return { harvest: h, rows: h.container.map((p) => ({ kind: p.kind, material: p.material, loose: p.loose, needs: p.needs, taken: p.taken, line: p.loose ? `${p.kind}: lies loose` : BOSS_ARM_WORDS.needs(p.needs ?? '') })), expiresAt: h.expiresAt, beacon: h.beaconAt != null, line: BOSS_ARM_WORDS.harvest };
}
/** A press on a container row: the part harvested (with the hunt's provenance) or the word why not. */
export function harvestPress(h, kind, { tool = null, nowMs, by }) {
  const r = harvestPart(h, kind, { tool, nowMs, by });
  if (r) return { ok: true, material: r.material, provenance: r.provenance };
  const p = h.container.find((x) => x.kind === kind);
  return { ok: false, why: !p || nowMs >= h.expiresAt ? 'closed' : p.taken ? 'taken' : 'tool', line: !p || nowMs >= h.expiresAt ? BOSS_ARM_WORDS.taken : p.taken ? BOSS_ARM_WORDS.taken : BOSS_ARM_WORDS.needs(p.needs ?? '') };
}
/** The trophy's press and its banking. */
export const trophyPress = (h, by, nowMs) => (takeTrophy(h, by, nowMs) ? { ok: true, line: BOSS_ARM_WORDS.trophy } : { ok: false, line: '' });
export const trophyBank = (h, by) => bankTrophy(h, by);
/** The beacon's circle the map shows after the delay: the kill site, the carrier's approximate circle. */
export const beaconArm = (h, nowMs, { killPx, carrierPx = null, radiusPx = 3 }) => (beaconPublished(h, nowMs) ? { killPx, circle: carrierPx ? { at: carrierPx, r: radiusPx } : null, line: BOSS_ARM_WORDS.beacon } : null);
/** The sprite's part-state table: every part kind's broken effect and the scar name it earns (the states over existing art). */
export const partStateTable = () => Object.entries(PART_KINDS).map(([kind, k]) => ({ kind, broken: k.broken, scar: k.scar, material: k.material, tool: HARVEST_TOOLS[kind] }));
