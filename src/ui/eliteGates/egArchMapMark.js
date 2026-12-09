// @ts-check
// An elite breach's arch on the held map: the gate's ring's twin, in the arch's gold.
// It is not a place in MAPS.BSA, so the classic region page draws none; the held map and the compass say where it is.

/** The ring's ink and the fill under it - the arch's gold (scenes/eliteGates/egArch.js EG_ARCH_GOLD), apart from the gate's red, the
 *  serpent's sea-green, the Abyss Dungeon's brass and the party's green. */
export const EG_ARCH_RING_CSS = '#ffd56a';
export const EG_ARCH_FILL_CSS = 'rgba(255, 213, 106, 0.18)';
export const EG_ARCH_LEGEND_TEXT = 'Elite Breach';
/** The painter's colours (ui/ink/inkMap.js paintGateRing's `ink`). */
export const EG_ARCH_MAP_INK = Object.freeze({ ring: EG_ARCH_RING_CSS, fill: EG_ARCH_FILL_CSS });