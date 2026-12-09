// @ts-check
// CRAFT-MINIGAME — THE ONE CRAFTING CRAFT MINI-GAME, AS A PURE STATE MACHINE.
//
// The gather loop has its clean-cut RING (systems/chopAct.js). Crafting needed its own,
// so it would not be a copy of the gather's timing-ring. This is THE CRAFT: a HEAT-AND-
// TEMPERATURE game that drives three disciplines with different skins, drawing on the two
// games the owner named:
//
//   UO OUTLANDS  — a potion's potency is its reagent count and the alchemist's skill; a
//                  Greater potion is the same recipe as a Lesser, just more reagent and a
//                  narrower room for error.
//   RUNESCAPE     — a potion is a TWO-STEP act: clean/identify the grimy herb, then add
//                  the secondary at the right moment. Skill gates WHICH potions you may
//                  attempt; the secondary's timing gates HOW GOOD the result is.
//
// THE MECHANIC — hold the heat inside a moving band, add the finish at the peak.
//   * A heat gauge rises every tick (you feed the coals / the flame).
//   * A BAND slides across the gauge; hold the heat pointer inside it.
//   * The finish (quench / add reagent / take off the fire) must land while the pointer
//     sits in the band, or the piece is COLD (retry, nothing lost) or BURNED (ruined).
//   * The band is NARROWER for a higher tier and WIDER for a better station and a higher
//     skill — so an Exquisite finish demands near-perfect timing, exactly as UO Outlands
//     charges more reagent for a Greater potion.
//
// PURE. No DOM, no renderer, no host clock of its own. A host feeds `tick(dt, input)` each
// frame and asks `state()`. Every discipline is a parameter set over the same machine:

import { CRAFT_TIERS_ASC } from './craftSlotDefs.js';

// ── the parameter set per discipline ─────────────────────────────────
export const MINIGAME = Object.freeze({
  smithing: Object.freeze({ name: 'smithing', heatRate: 0.08, coolRate: 0.16, bandBase: 0.30, peakSkew: 0.55 }),
  alchemy:  Object.freeze({ name: 'alchemy',  heatRate: 0.11, coolRate: 0.20, bandBase: 0.34, peakSkew: 0.48 }),
  cooking:  Object.freeze({ name: 'cooking',  heatRate: 0.06, coolRate: 0.12, bandBase: 0.38, peakSkew: 0.50 }),
  medical:  Object.freeze({ name: 'medical',  heatRate: 0.05, coolRate: 0.10, bandBase: 0.42, peakSkew: 0.52 }),
  tailoring:Object.freeze({ name: 'tailoring',heatRate: 0.07, coolRate: 0.14, bandBase: 0.36, peakSkew: 0.50 }),
  // the three the heat table (net/craft/tables/craft_minigame.json) named that the machine did not - masonry's
  // 0.40 and jewelcrafting's 0.28 fell to the 0.34 fallback below (R-C2's divergence 1); held equal to the table by test
  carpentry: Object.freeze({ name: 'carpentry', heatRate: 0.07, coolRate: 0.14, bandBase: 0.34, peakSkew: 0.52 }),
  masonry:  Object.freeze({ name: 'masonry',  heatRate: 0.05, coolRate: 0.10, bandBase: 0.40, peakSkew: 0.55 }),
  jewelcrafting: Object.freeze({ name: 'jewelcrafting', heatRate: 0.09, coolRate: 0.18, bandBase: 0.28, peakSkew: 0.50 }),
});

/** The result a finish can land on. */
export const FINISH = Object.freeze({ id: 'finish', cold: 'cold', burned: 'burned', idle: 'idle' });

/**
 * Band width for a target quality: the top tier is the narrowest window.
 * @param {number} tierIndex  0=common, 1=fine, 2=superior, 3=masterwork, 4=exquisite
 * @param {number} bandBase   the discipline's base width
 * @returns {number} 0..1
 */
export function bandWidth(tierIndex, bandBase = 0.34) {
  const t = Math.max(0, Math.min(4, tierIndex));
  return Math.max(0.10, bandBase * (1 - t * 0.16));
}

/** Skill narrows the band a little, station widens it, craft count narrows it more.
 * @param {{ tierIndex: number, discipline: string, skillLevel?: number, stationTier?: number, craftCount?: number }} p */
export function effectiveBand({ tierIndex, discipline, skillLevel = 1, stationTier = 1, craftCount = 0 }) {
  const base = MINIGAME[discipline]?.bandBase ?? 0.34;
  const t = bandWidth(tierIndex, base);
  const skill = Math.max(0, Math.min(10, Math.round(skillLevel)));
  const station = Math.max(0, Math.round(stationTier));
  const spec = craftCount >= 50 ? -0.02 : craftCount >= 10 ? -0.01 : 0;
  return Math.max(0.07, t - skill * 0.004 + station * 0.006 + spec);
}

/**
 * CREATE ONE CRAFT. The state machine a host feeds. The craft ends on a FINISH: a landed
 * fresh finish is the answer (its quality = the tier the band was set for); a burned
 * finish ruins the piece; a cold finish keeps it whole and lets the player retry.
 *
 * @param {{ discipline: string, tierIndex: number, skillLevel?: number, stationTier?: number, craftCount?: number }} cfg
 */
export function createCraft({ discipline, tierIndex = 0, skillLevel = 1, stationTier = 1, craftCount = 0 }) {
  const g = MINIGAME[discipline] ?? MINIGAME.alchemy;
  const band = effectiveBand({ tierIndex, discipline, skillLevel, stationTier, craftCount });
  const peak = g.peakSkew;   // where in [0,1] the band sits this craft (its target)

  let heat = 0.15;           // 0..1, the gauge the player holds
  let climate = false;       // true while heat is inside the band
  /** @type {'idle'|'cold'|'burned'|'finish'} */
  let ending = 'idle';
  let t = 0;

  return {
    /** The live state for the host to draw: the gauge, the band, and whether you're in it. */
    state() {
      return {
        heat, band, bandLo: Math.max(0, peak - band / 2), bandHi: Math.min(1, peak + band / 2),
        inBand: heat >= peak - band / 2 && heat <= peak + band / 2,
        ending, t, peak,
      };
    },
    /**
     * Advance one frame. `feed` is whether the player holds the heat key this frame.
     * Nothing to feed = heat falls (the coals cool). The craft ends only on finish().
     * @param {number} dt
     * @param {boolean} feed
     */
    tick(dt, feed = false) {
      if (ending !== 'idle') return;
      t += dt;
      heat += (feed ? g.heatRate : -g.coolRate) * dt;
      heat = Math.max(0, Math.min(1, heat));
    },
    /**
     * The finish action: quench, add the reagent, take off the fire. Lands the craft.
     * @returns {{ kind: 'finish'|'cold'|'burned', quality?: string }}
     */
    finish() {
      if (ending !== 'idle') return { kind: ending };
      const inBand = heat >= peak - band / 2 && heat <= peak + band / 2;
      if (inBand) { ending = 'finish'; return { kind: 'finish', quality: CRAFT_TIERS_ASC[tierIndex] }; }
      if (heat > peak + band / 2) { ending = 'burned'; return { kind: 'burned' }; }   // too hot: ruined
      ending = 'cold'; return { kind: 'cold' };                                        // too cold: whole, retry
    },
    /** A cold craft may be retried: the same piece, the heat reset. */
    retry() { if (ending === 'cold') { ending = 'idle'; heat = 0.15; t = 0; } },
  };
}

/** The answer a finished craft carries, for the forge host to hand to applyRarity. */
/** @param {{ kind: 'finish'|'cold'|'burned', quality?: string }} result */
export function craftQuality(result) {
  return result?.kind === 'finish' ? result.quality : null;
}