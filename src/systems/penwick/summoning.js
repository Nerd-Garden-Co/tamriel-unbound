// MB-L3b: The Penwick Papers' Create Atronach and Summon Imp, the law off the IL [CreateAtronach::Start, ::RollChance,
// ::TryGetSpellComponent, ::TryGetSpawnLocation, ::Summon, ::AdjustAtronach; SummonImp::Start, ::TryGetSpawnLocation,
// ::Summon]: the four variants and their components, the spawn scan, the atronach's health and allegiance, the imp.
// The raycast and capsule probes, the enemy prefab, the egg and the cloud are the host's.
import { PENWICK_TUNABLES } from './penwickTunables.js';

const T = PENWICK_TUNABLES;
const toRad = Math.PI / 180;

export const ATRONACH_KEY = 'Create-Atronach';
export const IMP_KEY = 'Summon-Imp';
/** The IL's MagicSkill 27 for both. */
export const SUMMON_SKILL = 27;
export const ATRONACH_COSTS = Object.freeze({ chance: [10, 40, 120], magnitude: [14, 50, 140] });
export const IMP_COSTS = Object.freeze({ chance: [4, 16, 0] });
export const IMP = 1;
export const EGG_ASSET = 13;
export const IMP_CLOUD = Object.freeze({ archive: 379, record: 0, placeholderWait: 0.05 });
export const SUMMON_TEXT = Object.freeze({ MissingComponent: 'MissingComponent', CantCreateFireAtronachSubmerged: 'CantCreateFireAtronachSubmerged' });
/** The four variants in the mod's order [CreateAtronach::.cctor]. */
export const VARIANTS = Object.freeze([
  Object.freeze({ subGroup: 'Fire', mobileType: 35, eggColor: [255, 140, 4, 255], itemGroup: 21, itemIndex: 69 }),
  Object.freeze({ subGroup: 'Flesh', mobileType: 37, eggColor: [80, 175, 40, 255], itemGroup: 20, itemIndex: 62 }),
  Object.freeze({ subGroup: 'Ice', mobileType: 38, eggColor: [50, 100, 255, 255], itemGroup: 20, itemIndex: 59 }),
  Object.freeze({ subGroup: 'Iron', mobileType: 36, eggColor: [80, 80, 90, 255], itemGroup: 21, itemIndex: 68 }),
]);
export const FIRE_ATRONACH = 35;
/** The spawn scan [::.cctor]: reaches, then pitches (down first), then yaws. */
export const SCAN_DISTANCES = Object.freeze([2, 3, Math.fround(1.2)]);
export const SCAN_PITCHES = Object.freeze([45, 30, 0, -30, -45]);
export const SCAN_YAWS = Object.freeze([0, 5, -5, 15, -15, 30, -30, 45, -45]);

/**
 * The spots tried in order [::TryGetSpawnLocation]: caster rotation x Euler(pitch, yaw, 0) x forward, out by the reach,
 * lifted for the imp. basis: {right, up, forward}. Each: {distance, pitch, yaw, direction, spot}.
 */
export function spawnCandidates(position, basis, lift = 0) {
  const out = [];
  for (const distance of SCAN_DISTANCES) for (const pitch of SCAN_PITCHES) for (const yaw of SCAN_YAWS) {
    const p = pitch * toRad, y = yaw * toRad;
    const local = [Math.cos(p) * Math.sin(y), -Math.sin(p), Math.cos(p) * Math.cos(y)];
    const direction = [0, 1, 2].map((i) => basis.right[i] * local[0] + basis.up[i] * local[1] + basis.forward[i] * local[2]);
    const spot = [position[0] + direction[0] * distance, position[1] + direction[1] * distance + lift, position[2] + direction[2] * distance];
    out.push({ distance, pitch, yaw, direction, spot });
  }
  return out;
}

/** The first candidate the probes clear: probe(c) -> {blocked, occupied}; null when none. The capsule is spot +- 0.4 up, radius 0.4. */
export function chooseSpawn(candidates, probe) {
  for (const c of candidates) {
    const r = probe(c);
    if (r.blocked || r.occupied) continue;
    return c;
  }
  return null;
}
export const SPAWN_CAPSULE = () => ({ halfHeight: T['penwick.summon.capsuleHalf'], radius: T['penwick.summon.capsuleRadius'] });

/** The component in the bag [::TryGetSpellComponent]: the variant's (group, index), else MissingComponent with the item's name and the sub group. */
export function spellComponent(variant, items) {
  const v = VARIANTS[variant];
  const i = items.findIndex((it) => it.group === v.itemGroup && it.template === v.itemIndex);
  if (i < 0) return { found: null, message: { key: SUMMON_TEXT.MissingComponent, args: ['template', v.subGroup] } };
  return { found: i, message: null };
}

/**
 * The cast [CreateAtronach::Start]: a fire atronach never under water; the component, then a spot, then the summon and
 * the component spent; else the cost refunded.
 */
export function atronachCast({ variant, submerged, items, spot }) {
  const v = VARIANTS[variant];
  if (v.mobileType === FIRE_ATRONACH && submerged) return { cast: false, why: 'submerged', messages: [SUMMON_TEXT.CantCreateFireAtronachSubmerged], refund: true, component: null };
  const c = spellComponent(variant, items);
  if (c.found === null) return { cast: false, why: 'component', messages: [c.message], refund: true, component: null };
  if (!spot) return { cast: false, why: 'no-spot', messages: [], refund: true, component: c.found };
  return { cast: true, why: null, messages: [], refund: false, component: c.found, mobileType: v.mobileType, egg: { asset: EGG_ASSET, color: v.eggColor }, name: `Penwick Summoned[${v.mobileType}]` };
}

/** The atronach's chance [::RollChance]: Dice100 of the spell's chance + Intelligence / 4 in 3..97. */
export function atronachChance(chanceValue, intelligence, roll) {
  const chance = Math.min(Math.max(chanceValue + Math.trunc(intelligence / T['penwick.summon.chanceIntelligenceDivisor']), T['penwick.summon.chanceMin']), T['penwick.summon.chanceMax']);
  return { chance, success: Math.trunc(roll * 100) < chance };
}

/** The atronach's health and allegiance [::AdjustAtronach]: 23 + the magnitude clamped 1..100, + Luck / 12 at most; the caster's team when the chance held. */
export function adjustAtronach({ magnitude, luck, chanceSuccess, casterIsPlayer, casterTeam }) {
  const m = Math.min(Math.max(magnitude, T['penwick.summon.magnitudeMin']), T['penwick.summon.magnitudeMax']);
  const minHealth = T['penwick.summon.atronachHealth'] + m;
  return { minHealth, maxHealth: minHealth + Math.trunc(luck / T['penwick.summon.luckHealthDivisor']), team: chanceSuccess ? (casterIsPlayer ? 1 : casterTeam) : null };
}

/** The imp [SummonImp::Start, ::Summon]: a failed chance spends the spell for nothing; no spot refunds; the imp is the player's. */
export function impCast({ chanceSuccess, spot }) {
  if (!chanceSuccess) return { cast: false, why: 'chance', refund: false };
  if (!spot) return { cast: false, why: 'no-spot', refund: true };
  return { cast: true, why: null, refund: false, mobileType: IMP, allied: true, cloud: IMP_CLOUD, name: `Penwick Summoned[${IMP}]` };
}
