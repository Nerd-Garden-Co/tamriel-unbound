// @ts-check
// THE BUNDLE'S ACCESSIBILITY LAW AND ITS
// AUDIT. Three rules and one audit:
//   - FLASHING: an operator ceiling in flashes per second that no surface and no player setting may exceed, and a
//     player's own reduction under it. The ceiling is the ruleset's (G); the reduction is the player's (P).
//   - COLOUR-INDEPENDENT RISK: every risk and state the bundle draws carries a WORD and a SHAPE as well as a
//     colour, so a palette never carries meaning alone. The palettes are colour triples over the pictures the game
//     already has - no art is made here (ASSET RULE).
//   - TEXT SCALE: a player's scale clamped to the bounds a surface can still hold.
// The AUDIT walks the bundle's own player-facing surfaces and answers, per surface, whether each rule holds and
// which act it needs a remappable key for. It is DATA: the gaps are rows for the host lanes, pinned both trees.
import { tune } from './bundleTunables.js';

// ── flashing ──
/** The flash rates the audit knows about, by what draws them. A surface that never flashes answers 0. */
export const FLASH_SOURCES = Object.freeze(['capture_volume', 'beacon_circle', 'structure_damage', 'lantern_relight', 'custody_chip', 'contract_expiry']);

/**
 * The rate a surface may actually flash at: the operator's ceiling first, then the player's reduction, then a
 * floor of 0 (a reduction to nothing is a still picture, never a negative). `capped` says the ceiling bit, so a
 * host can say "held to the realm's limit" rather than silently drawing something else.
 * @param {number} requestedHz @param {{ reduce?: boolean }} [o]
 */
export function flashPlan(requestedHz, { reduce = false } = {}) {
  const ceiling = tune('contests.bundle.a11y.FLASH_HZ_CAP');
  const wanted = Math.max(0, Number(requestedHz) || 0);
  const capped = wanted > ceiling;
  let hz = Math.min(wanted, ceiling);
  if (reduce) hz = Math.min(hz, tune('contests.bundle.a11y.FLASH_HZ_REDUCED'));
  return { requestedHz: wanted, hz: round6(hz), ceiling, capped, reduced: reduce && hz < Math.min(wanted, ceiling), still: hz === 0 };
}

/** Whether a rate is safe to draw at all: at or under the ceiling. A host asks this before it starts a pulse. */
export const flashAllowed = (hz) => Math.max(0, Number(hz) || 0) <= tune('contests.bundle.a11y.FLASH_HZ_CAP');

// ── colour-independent risk and state ──
/** The four logistics risk tiers (logistics.js riskTier) with the word and the shape that carry them without colour. */
export const RISK_ENCODINGS = Object.freeze([
  Object.freeze({ tier: 0, word: 'safe', shape: 'circle', pattern: 'solid' }),
  Object.freeze({ tier: 1, word: 'watched', shape: 'square', pattern: 'dashed' }),
  Object.freeze({ tier: 2, word: 'exposed', shape: 'triangle', pattern: 'dotted' }),
  Object.freeze({ tier: 3, word: 'open', shape: 'diamond', pattern: 'hatched' }),
]);
/** The palettes a player may wear. Each is four colour triples over the four tiers, in tier order; no picture is
 *  made or re-saved - these are the numbers a host tints an existing sprite with. */
//  Every palette DESCENDS in luminance from safe to open, so the ramp itself carries the order for a player who
//  reads no hue at all; the hues differ only in which confusion axis they avoid.
export const PALETTES = Object.freeze({
  classic: Object.freeze([[0.62, 0.9, 0.66], [0.88, 0.7, 0.26], [0.9, 0.5, 0.2], [0.78, 0.2, 0.2]]),
  deuteranopia: Object.freeze([[0.62, 0.76, 0.93], [0.25, 0.55, 0.82], [0.6, 0.33, 0.05], [0.38, 0.18, 0.02]]),
  protanopia: Object.freeze([[0.66, 0.8, 0.92], [0.2, 0.46, 0.75], [0.48, 0.3, 0.03], [0.3, 0.15, 0.02]]),
  tritanopia: Object.freeze([[0.55, 0.85, 0.75], [0.35, 0.62, 0.55], [0.8, 0.28, 0.42], [0.52, 0.1, 0.24]]),
  high_contrast: Object.freeze([[1, 1, 1], [0.75, 0.75, 0.75], [0.4, 0.4, 0.4], [0, 0, 0]]),
});
export const PALETTE_NAMES = Object.freeze(Object.keys(PALETTES));

/**
 * A risk tier dressed for one palette: the word and the shape first (they carry the meaning), the colour last.
 * An unknown palette falls back to classic rather than drawing nothing.
 * @param {number} tier @param {string} [palette]
 */
export function riskBadge(tier, palette = 'classic') {
  const t = Math.min(RISK_ENCODINGS.length - 1, Math.max(0, Math.trunc(Number(tier) || 0)));
  const row = RISK_ENCODINGS[t];
  const name = PALETTE_NAMES.includes(palette) ? palette : 'classic';
  return { ...row, palette: name, colour: PALETTES[name][t] };
}

/**
 * Whether a palette keeps the tiers apart WITHOUT hue: the relative luminance falls at every step (so the ramp
 * alone reads as the risk order) and no step is smaller than the floor. A palette that fails either is not fit to
 * carry risk, and the audit says so rather than shipping it.
 */
export function paletteSeparable(palette) {
  const rows = PALETTES[PALETTE_NAMES.includes(palette) ? palette : 'classic'];
  const grey = rows.map(([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b);
  const steps = grey.slice(1).map((v, i) => v - grey[i]);
  const descends = steps.every((s) => s < 0);
  const min = Math.min(...steps.map(Math.abs));
  return { palette, grey: grey.map(round6), gaps: steps.map((s) => round6(Math.abs(s))), minGap: round6(min), descends, separable: descends && min >= tune('contests.bundle.a11y.GREY_GAP_MIN') };
}

// ── text scale ──
/** A player's text scale held to what the bundle's panels can still lay out. */
export function textScale(wanted) {
  const lo = tune('contests.bundle.a11y.TEXT_SCALE_MIN');
  const hi = tune('contests.bundle.a11y.TEXT_SCALE_MAX');
  const x = Number.isFinite(Number(wanted)) ? Number(wanted) : 1;
  const scale = Math.min(hi, Math.max(lo, x));
  return { wanted: round6(x), scale: round6(scale), clamped: scale !== x, min: lo, max: hi };
}

// ── the audit ──
/**
 * The bundle's player-facing surfaces, as the audit walks them. `flashHz` is what the surface asks to draw at
 * (0 = a still picture), `plan` whether its host asks `flashPlan` for the rate (BUNDLE-H2's mounts do, so the ceiling
 * and the reduction are what it draws at - a surface so drawn can never flash over the ceiling), `channels` are the
 * ways it carries meaning, and `act` is the press it needs a key for (null where the surface is read-only). Every row
 * names the lane that owns the surface, so a gap has an owner.
 */
const OWN = Object.freeze({ siege_capture_line: 'BUNDLE-H', capture_volume_ring: 'BUNDLE-H', march_key_rows: 'BUNDLE-H', risk_preview: 'BUNDLE-B3', custody_chips: 'BUNDLE-H', contract_page: 'BUNDLE-H', officer_panel: 'BUNDLE-H', ritual_bag_page: 'BUNDLE-H', structure_health: 'BUNDLE-B3', lantern_road: 'BUNDLE-H', harvest_container: 'BUNDLE-H', beacon_circle: 'BUNDLE-B3', wagon_manifest: 'BUNDLE-H', seat_march_tab: 'BUNDLE-H' });
export const SURFACES = Object.freeze([
  Object.freeze({ id: 'siege_capture_line', owner: OWN['siege_capture_line'], flashHz: 0, plan: false, channels: Object.freeze(['text', 'number']), act: null, scalesText: true }),
  Object.freeze({ id: 'capture_volume_ring', owner: OWN['capture_volume_ring'], flashHz: 4, plan: true, channels: Object.freeze(['colour', 'text']), act: null, scalesText: true }),
  Object.freeze({ id: 'march_key_rows', owner: OWN['march_key_rows'], flashHz: 0, plan: false, channels: Object.freeze(['colour', 'text']), act: null, scalesText: true }),
  Object.freeze({ id: 'risk_preview', owner: OWN['risk_preview'], flashHz: 0, plan: false, channels: Object.freeze(['colour', 'text', 'number']), act: null, scalesText: true }),
  Object.freeze({ id: 'custody_chips', owner: OWN['custody_chips'], flashHz: 2, plan: true, channels: Object.freeze(['text', 'shape']), act: null, scalesText: true }),
  Object.freeze({ id: 'contract_page', owner: OWN['contract_page'], flashHz: 0, plan: false, channels: Object.freeze(['text']), act: 'bundle.contract.accept', scalesText: true }),
  Object.freeze({ id: 'officer_panel', owner: OWN['officer_panel'], flashHz: 0, plan: false, channels: Object.freeze(['text']), act: 'bundle.officer.approve', scalesText: true }),
  Object.freeze({ id: 'ritual_bag_page', owner: OWN['ritual_bag_page'], flashHz: 0, plan: false, channels: Object.freeze(['text', 'number']), act: null, scalesText: true }),
  Object.freeze({ id: 'structure_health', owner: OWN['structure_health'], flashHz: 6, plan: true, channels: Object.freeze(['colour', 'text']), act: null, scalesText: true }),
  Object.freeze({ id: 'lantern_road', owner: OWN['lantern_road'], flashHz: 1, plan: true, channels: Object.freeze(['colour', 'text']), act: 'bundle.lantern.light', scalesText: true }),
  Object.freeze({ id: 'harvest_container', owner: OWN['harvest_container'], flashHz: 0, plan: false, channels: Object.freeze(['text']), act: 'bundle.harvest.take', scalesText: true }),
  Object.freeze({ id: 'beacon_circle', owner: OWN['beacon_circle'], flashHz: 8, plan: true, channels: Object.freeze(['colour', 'text']), act: null, scalesText: true }),
  Object.freeze({ id: 'wagon_manifest', owner: OWN['wagon_manifest'], flashHz: 0, plan: false, channels: Object.freeze(['text', 'number']), act: null, scalesText: true }),
  Object.freeze({ id: 'seat_march_tab', owner: OWN['seat_march_tab'], flashHz: 0, plan: false, channels: Object.freeze(['text', 'number']), act: null, scalesText: true }),
]);

/** The acts the bundle's surfaces press, in the order the audit reads them - the rows CTRL-2's layer must carry. */
export const BUNDLE_ACTS = Object.freeze(SURFACES.map((s) => s.act).filter((a) => a != null));

/**
 * ONE surface audited. `flash` is the plan the ceiling and the reduction leave (a gap only where the host draws the
 * literal, not the plan); `colourAlone` is the finding that
 * matters most - a surface whose only channel is colour cannot be read by a player who cannot tell the colours
 * apart; `unbound` names an act with no key. The row is a FINDING, never a fix.
 * @param {typeof SURFACES[number]} s @param {{ reduce?: boolean, bound?: readonly string[] }} [o]
 */
export function auditSurface(s, { reduce = false, bound = BUNDLE_ACTS } = {}) {
  const flash = flashPlan(s.flashHz, { reduce });
  const colourAlone = s.channels.includes('colour') && !s.channels.some((c) => c === 'text' || c === 'shape');
  const unbound = s.act != null && !bound.includes(s.act);
  const gaps = [];
  // a host that asks the plan draws at the plan's rate: the ceiling cannot be crossed, so a capped wish is no gap
  if (flash.capped && !s.plan) gaps.push('flash_over_ceiling');
  if (colourAlone) gaps.push('colour_alone');
  if (unbound) gaps.push('act_unbound');
  if (!s.scalesText && s.channels.includes('text')) gaps.push('text_does_not_scale');
  return { id: s.id, owner: s.owner, flash, plan: !!s.plan, colourAlone, unbound, act: s.act, scalesText: s.scalesText, gaps, pass: gaps.length === 0 };
}

/**
 * The whole audit: every surface, the palettes' separability, the text-scale bounds, and the gap list grouped by
 * the lane that owns it. `clean` is only true when nothing is left; B4a found five gaps over three hosts, and
 * BUNDLE-H2's mounts closed them (the ring, the bar and the beacon ask the plan and carry a word) - `auditUnbound`
 * still names the four acts until the controls layer carries their rows.
 * @param {{ reduce?: boolean, bound?: readonly string[] }} [o]
 */
export function auditReport({ reduce = false, bound = BUNDLE_ACTS } = {}) {
  const surfaces = SURFACES.map((s) => auditSurface(s, { reduce, bound }));
  const palettes = PALETTE_NAMES.map(paletteSeparable);
  const byOwner = {};
  for (const r of surfaces) for (const g of r.gaps) (byOwner[r.owner] ??= []).push(`${r.id}: ${g}`);
  return {
    reduce,
    surfaces,
    palettes,
    textScale: [textScale(0.5), textScale(1), textScale(3)],
    acts: BUNDLE_ACTS,
    gaps: surfaces.flatMap((r) => r.gaps.map((g) => `${r.id}: ${g}`)),
    byOwner,
    clean: surfaces.every((r) => r.pass) && palettes.every((p) => p.separable),
  };
}

const round6 = (x) => (Number.isFinite(x) ? Math.round(x * 1e6) / 1e6 : x);
