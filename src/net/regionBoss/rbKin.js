// @ts-check
// REGION BOSSES B0: what a boss brings - its waves' kin by its base's team, its move-set by its slot, its element.
// Kin are the region's own foes and never a stronger kind than the boss (rbRoster's invariant reads the levels).
import { ENEMY_BASICS } from '../../characters/enemy/enemyBasics.js';
import { MOBILE_TYPES as M } from '../../characters/mobile/mobileTypes.js';

/** The held gate's boss: no roster row and no wave may draw it while the gate lane is held (owner Q4). */
export const RB_HELD_IDS = /** @type {ReadonlyArray<number>} */ (Object.freeze([M.DaedraLord]));

/** Casters among the lords: their set trades the heavy blow for the line and gains the buster. */
export const RB_CASTER_IDS = /** @type {ReadonlyArray<number>} */ (Object.freeze([M.OrcShaman, M.DaedraSeducer, M.Lich, M.AncientLich]));

const kin = (t, size = 1) => Object.freeze({ t, k: 'kin', size });
const caster = (t, size = 1) => Object.freeze({ t, k: 'caster', size });
const shield = (t, size = 1) => Object.freeze({ t, k: 'shield', size });

/** The beasts' families share one host: two of their own kind, a Nymph's lure, a lesser Giant. */
const BEAST_TEAMS = new Set(['Bears', 'Tigers', 'Spiders', 'Scorpions', 'Vermin', 'Harpies', 'Dragonlings', 'Giants']);
const FEY_TEAMS = new Set(['Werecreatures', 'Spriggans', 'Centaurs', 'Nymphs']);

/**
 * The three waves' kinds for a base, in wave order: wave 1 draws from the `kin`, wave 2 the `caster` (+ kin),
 * wave 3 the `shield` (+ kin).
 * @param {number} base
 * @param {'T1'|'T2'} tier
 */
export function rbKinFor(base, tier) {
  const row = ENEMY_BASICS[base];
  const team = row?.team ?? '';
  if (team === 'Daedra') {
    return [kin(M.Imp), kin(M.Daedroth, 0.7), caster(M.DaedraSeducer), shield(base === M.FrostDaedra ? M.FrostDaedra : M.FireDaedra, 0.8)];
  }
  if (team === 'Undead') {
    return [kin(M.SkeletalWarrior), kin(M.Zombie), tier === 'T2' ? caster(M.Lich, 0.8) : caster(M.Mummy), shield(M.SkeletalWarrior)];
  }
  if (team === 'Orcs') return [kin(M.Orc), kin(M.OrcSergeant), caster(M.OrcShaman), shield(M.OrcWarlord, 0.8)];
  if (team === 'Magic') return [kin(M.Imp), kin(base, 0.6), caster(M.Mage), shield(M.IronAtronach, 0.8)];
  if (BEAST_TEAMS.has(team)) return [kin(base, 0.6), kin(base, 0.6), caster(M.Nymph), shield(M.Giant, 0.6)];
  if (FEY_TEAMS.has(team)) return [kin(base, 0.7), caster(M.Healer), shield(M.Knight)];
  if (team === 'Aquatic') return [kin(M.Slaughterfish), kin(M.Dreugh, 0.7), caster(M.Lamia, 0.7), shield(M.Dreugh)];
  if (team === 'KnightsAndMages') return [kin(M.Warrior), kin(M.Archer), caster(M.Mage), shield(M.Knight)];
  return [];
}

const BEAST_P1 = ['heavy', 'charge', 'slam', 'circles'];
const BEAST_P2 = ['heavy', 'slam', 'donut', 'stack'];
const LORD_P1 = ['heavy', 'line', 'circles', 'drink'];
const LORD_P2 = ['line', 'donut', 'spread', 'buster', 'drink'];

/**
 * The move-set by slot: a beast's (`a`) or a lord's (`b`); a caster trades heavy for line and gains the buster; a flyer's
 * charge is the leap.
 * @param {'a'|'b'} slot
 * @param {number} base
 */
export function rbMovesetFor(slot, base) {
  const flyer = ENEMY_BASICS[base]?.behaviour === 'Flying';
  let p1 = slot === 'a' ? BEAST_P1 : LORD_P1;
  let p2 = slot === 'a' ? BEAST_P2 : LORD_P2;
  if (RB_CASTER_IDS.includes(base)) {
    p1 = p1.includes('line') ? p1.filter((k) => k !== 'heavy') : p1.map((k) => (k === 'heavy' ? 'line' : k));
    if (!p2.includes('buster')) p2 = [...p2, 'buster'];
  }
  if (flyer) { p1 = p1.map((k) => (k === 'charge' ? 'leap' : k)); p2 = p2.map((k) => (k === 'charge' ? 'leap' : k)); }
  return { p1: [...p1], p2: [...p2] };
}

/** A second signature named by the base: the liches' line twice, the Giant's harder slam. */
export const rbSignature2For = (base) => (base === M.Lich || base === M.AncientLich ? 'line' : base === M.Giant ? 'slam' : null);

/** The element the saving throw answers (bossRef counts only the plain blows). */
export function rbElementFor(base) {
  if (base === M.FireDaedra || base === M.FireAtronach) return 'fire';
  if (base === M.FrostDaedra || base === M.IceAtronach) return 'frost';
  if (base === M.IronAtronach) return 'shock';
  if (base === M.Lich || base === M.AncientLich || base === M.DaedraSeducer) return 'magic';
  return null;
}
