// @ts-check
// NAVAL-V2 RIGGING (owner addition 2026-11-29): a system that reads what EXISTS on a ship model by named parts and
// drives it - sails set/furl/reef per yard by the sail state, yards braced to the apparent wind, sheets and halyards
// following the sails, stays and shrouds swaying and tensioning with heel and roll, rigging damage (a stay shot away,
// a yard down) fed to the damage model and the draw, flags streaming with the apparent wind. The naming contract the
// modeller follows is docs/naval-rigging.md; the existing models' parts (Come Sail Away's node names) are read through
// LEGACY_PATTERNS; a missing part degrades gracefully - nothing is invented. Pure: a pose is numbers the draw applies.
import { stateOf } from './sailStates.js';

/** The contract: `<Kind>_<Mast>_<n>` names; +z forward, +y up, +x starboard, metres; pivots as the doc says. */
export const PART_KINDS = Object.freeze(['mast', 'yard', 'sail', 'boom', 'gaff', 'stay', 'shroud', 'ratline', 'sheet', 'halyard', 'flag', 'bowsprit']);
export const SAIL_KINDS = Object.freeze(['square', 'gaff', 'stay', 'lateen']);
export const MASTS = Object.freeze(['fore', 'main', 'mizzen', 'bowsprit']);
/** The contract's name: Kind_Mast_Index (Sail_Square_Main_1 / Stay_Fore_Main / Shroud_Main_S). */
export const CONTRACT = /^(Mast|Yard|Sail|Boom|Gaff|Stay|Shroud|Ratline|Sheet|Halyard|Flag|Bowsprit)(?:_(Square|Gaff|Stay|Lateen))?(?:_(Fore|Main|Mizzen|Bowsprit))?(?:_(\w+))?$/;
/** The existing models' names (Come Sail Away's prefabs, world/ships/*Rig.js): what each word means. */
export const LEGACY_PATTERNS = Object.freeze([
  [/lateen/i, 'sail', 'lateen'], [/square/i, 'sail', 'square'], [/gaff/i, 'sail', 'gaff'], [/stay/i, 'sail', 'stay'], [/jib/i, 'sail', 'stay'],
  [/boom/i, 'boom', null], [/yard/i, 'yard', null], [/mast/i, 'mast', null], [/shroud/i, 'shroud', null], [/ratline/i, 'ratline', null], [/flag/i, 'flag', null], [/bowsprit/i, 'bowsprit', null],
]);
const mastOf = (name) => (/fore/i.test(name) ? 'fore' : /mizzen/i.test(name) ? 'mizzen' : /bowsprit|jib/i.test(name) ? 'bowsprit' : /main/i.test(name) ? 'main' : null);
const sizeOf = (name) => (/small/i.test(name) ? 'small' : /large/i.test(name) ? 'large' : null);
/** A part classified: `{ name, kind, sail, mast, index, size, contract }` or null for a part the rig does not know. */
export function classifyPart(name) {
  const n = String(name ?? '');
  const m = CONTRACT.exec(n);
  if (m) return { name: n, kind: m[1].toLowerCase(), sail: m[2] ? m[2].toLowerCase() : null, mast: m[3] ? m[3].toLowerCase() : null, index: m[4] ? Number(m[4]) || m[4] : null, size: null, contract: true };
  for (const [re, kind, sail] of /** @type {readonly (readonly [RegExp, string, string|null])[]} */ (/** @type {unknown} */ (LEGACY_PATTERNS))) if (re.test(n)) return { name: n, kind, sail, mast: mastOf(n), index: null, size: sizeOf(n), contract: false };
  return null;
}
/** The rig read off a model's part names: lists per kind, `unknown` what the contract does not name, `coverage`. */
export function readRig(names) {
  const rig = { masts: [], yards: [], sails: [], booms: [], gaffs: [], stays: [], shrouds: [], ratlines: [], sheets: [], halyards: [], flags: [], bowsprits: [], unknown: [] };
  for (const name of names ?? []) {
    const p = classifyPart(name);
    if (!p) { rig.unknown.push(String(name)); continue; }
    (/** @type {any} */ (rig))[`${p.kind}s`].push(p);
  }
  for (const k of Object.keys(rig)) if (k !== 'unknown') rig[k].sort((a, b) => (a.mast ?? '').localeCompare(b.mast ?? '') || String(a.index ?? '').localeCompare(String(b.index ?? '')) || a.name.localeCompare(b.name));
  const has = PART_KINDS.filter((k) => rig[`${k}s`].length > 0);
  return { ...rig, has, coverage: Math.round((has.length / PART_KINDS.length) * 1000) / 1000 };
}
/** What each sail state does per sail kind: `set` 0 furled, 1 set; square sails by their rung (lower first). */
export const STATE_SETS = Object.freeze({
  stowed: Object.freeze({ square: 0, gaff: 0, stay: 0, lateen: 0 }),
  easy: Object.freeze({ square: 0, gaff: 1, stay: 1, lateen: 1 }),
  half: Object.freeze({ square: 0.5, gaff: 1, stay: 1, lateen: 1 }),
  full: Object.freeze({ square: 1, gaff: 1, stay: 1, lateen: 1 }),
  hove: Object.freeze({ square: 0, gaff: 0.5, stay: 1, lateen: 0.5 }),
});
export const BRACE_MAX = Object.freeze({ square: 45, gaff: 90, lateen: 90, stay: 60 });
export const STAY_SWAY_PER_DEG = 0.004;
export const STAY_TENSION_PER_DEG = 1 / 30;
export const FLAG_STREAM_MIN = 0.1;
const r4 = (x) => Math.round(x * 10000) / 10000;
/** A square sail's set by its rung among its mast's square sails: at `half` the lower half set, the upper furled. */
function squareSet(sail, siblings, share) {
  if (share >= 1 || share <= 0) return share;
  const i = siblings.indexOf(sail), n = siblings.length;
  return i < Math.ceil(n * share) ? 1 : 0;
}
/**
 * The rig's pose this frame: per part `{ name, set | brace | tension | sway | stream | down }`.
 * `apparentWind` degrees off the bow the apparent wind comes FROM (+ starboard); `heel`/`roll` degrees;
 * `damage` { sailShare 0..1, staysShot: number, yardsDown: number }.
 */
export function rigPose(rig, { sailState = 'full', apparentWind = 0, apparentSpeed = 1, heel = 0, roll = 0, damage = null, on = true } = {}) {
  const sets = on ? STATE_SETS[sailState] ?? STATE_SETS.full : STATE_SETS.full;
  const wind = Math.max(-180, Math.min(180, Number(apparentWind) || 0));
  const sailShare = Math.max(0, Math.min(1, damage?.sailShare ?? 1));
  const staysShot = Math.max(0, damage?.staysShot | 0), yardsDown = Math.max(0, damage?.yardsDown | 0);
  const out = { sails: [], yards: [], booms: [], gaffs: [], stays: [], shrouds: [], ratlines: [], sheets: [], halyards: [], flags: [], masts: [], bowsprits: [] };
  const squaresByMast = new Map();
  for (const s of rig.sails) if (s.sail === 'square') { if (!squaresByMast.has(s.mast)) squaresByMast.set(s.mast, []); squaresByMast.get(s.mast).push(s); }
  const downYards = new Set(yardsDown ? rig.yards.slice(-yardsDown).map((y) => y.name) : []);
  const downSails = new Set(yardsDown ? rig.sails.filter((s) => s.sail === 'square').slice(-yardsDown).map((s) => s.name) : []);
  for (const s of rig.sails) {
    const kind = s.sail ?? 'square';
    let set = kind === 'square' ? squareSet(s, squaresByMast.get(s.mast) ?? [s], sets.square) : sets[kind] ?? 1;
    if (downSails.has(s.name)) set = 0;
    set = r4(set * sailShare);
    const brace = r4(Math.max(-BRACE_MAX[kind], Math.min(BRACE_MAX[kind], kind === 'square' ? wind / 2 : wind)) * (set > 0 ? 1 : 0.3));
    out.sails.push({ name: s.name, set, brace });
  }
  for (const y of rig.yards) out.yards.push({ name: y.name, brace: downYards.has(y.name) ? 0 : r4(Math.max(-BRACE_MAX.square, Math.min(BRACE_MAX.square, wind / 2))), down: downYards.has(y.name) });
  for (const b of rig.booms) out.booms.push({ name: b.name, brace: r4(Math.max(-BRACE_MAX.gaff, Math.min(BRACE_MAX.gaff, wind))) });
  for (const g of rig.gaffs) out.gaffs.push({ name: g.name, brace: r4(Math.max(-BRACE_MAX.gaff, Math.min(BRACE_MAX.gaff, wind))) });
  const anySet = out.sails.some((s) => s.set > 0);
  for (const s of rig.sheets) out.sheets.push({ name: s.name, tension: anySet ? 1 : 0.2 });
  for (const h of rig.halyards) out.halyards.push({ name: h.name, tension: anySet ? 1 : 0.4 });
  const sway = r4(STAY_SWAY_PER_DEG * (Math.abs(heel) + Math.abs(roll)));
  const tension = r4(1 + Math.abs(heel) * STAY_TENSION_PER_DEG);
  rig.stays.forEach((s, i) => { const shot = staysShot > 0 && i >= rig.stays.length - staysShot; out.stays.push({ name: s.name, sway, tension: shot ? 0 : tension, shot }); });
  for (const s of rig.shrouds) out.shrouds.push({ name: s.name, sway, tension: (s.mast === 'main' || !s.mast) && /S$|starboard/i.test(s.name) === (heel < 0) ? tension : r4(Math.max(0.3, 2 - tension)) });
  for (const s of rig.ratlines) out.ratlines.push({ name: s.name, sway });
  for (const f of rig.flags) out.flags.push({ name: f.name, stream: r4(Math.max(FLAG_STREAM_MIN, Math.min(1, apparentSpeed / 8))), angle: r4(wind) });
  for (const m of rig.masts) out.masts.push({ name: m.name, lean: r4(heel * 0.1) });
  for (const b of rig.bowsprits) out.bowsprits.push({ name: b.name, lean: 0 });
  return out;
}
/** Rigging damage from the damage model's canvas: stays shot as the canvas goes, the top yard down under a third. */
export function rigDamageOf(rig, sailShare, on = true) {
  if (!on) return { sailShare: 1, staysShot: 0, yardsDown: 0 };
  const k = Math.max(0, Math.min(1, Number(sailShare) || 0));
  return { sailShare: k, staysShot: Math.floor((1 - k) * rig.stays.length), yardsDown: k < 1 / 3 && rig.yards.length ? 1 : 0 };
}
