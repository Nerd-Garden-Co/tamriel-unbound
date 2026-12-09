// @ts-check
// M2-6: RodDurabilityHandler [IL_1ac4] - the rod in hand's kind decides which rods are looked at: one worn to the break
// point is lost with the lure; otherwise the healthiest of the damaged ones (or any, none damaged) loses ten.
import { tune } from './fishingTunables.js';
import { FISHING_TEXT } from './fishingText.js';

/**
 * @param {readonly {premium: boolean, condition: number}[]} rods   the collection's rods, in its order
 * @param {boolean} premium   the rod in hand (usingPremium)
 * @param {() => number} rolls   Random.Range(0, n)
 */
export function rodDurability(rods, premium, rolls) {
  const mine = (rods ?? []).filter((r) => !!r.premium === !!premium);
  const broken = mine.find((r) => r.condition <= tune('fishing.rod.breakAt'));
  if (broken) return { broke: broken, worn: null, points: 0, hud: FISHING_TEXT.rodBroke, lureLost: true, rodDown: true };
  const below = premium ? tune('fishing.rod.premiumDamagedBelow') : tune('fishing.rod.oldDamagedBelow');
  const damaged = mine.filter((r) => r.condition < below);
  let pool = mine;
  if (damaged.length) {
    const top = Math.max(...damaged.map((r) => r.condition));
    pool = damaged.filter((r) => r.condition === top);
  }
  // the mod indexes Random.Range(0, 0) into an empty list and throws: no rod of the kind in hand wears nothing
  if (!pool.length) return { broke: null, worn: null, points: 0, hud: null, lureLost: false, rodDown: false };
  const pick = pool[Math.floor(rolls() * pool.length)];
  return { broke: null, worn: pick, points: tune('fishing.rod.wear'), hud: premium ? FISHING_TEXT.premiumWorn : FISHING_TEXT.rodWorn, lureLost: false, rodDown: false };
}
