// @ts-check
// GUILD-SEA-A (GUILD-SEA-PLAN 1.5): THE SEA VOYAGE WIRE - a NEW word, `sv`, a SIBLING of the land `tg` on the cell
// foes frame, carried opaque by the relay as `tg` is (no relay change; an older client drops the field). State, said
// again on every full frame while the convoy stands. The land word, its validator and its caps are not touched.
import { validPeerId } from '../../systems/wagon/wagonSeats.js';
import { SEA_ID_RE } from './seaContractLaw.js';

export const SV_WORD = 'sv';
export const SV_CONTRACTS_MAX = 12;
export const SV_POSTS_MAX = 12;
export const SV_ESCORTS_MAX = 8;
export const SV_SIGNAL_MAX = 4;
export const SV_OFFERS_MAX = 12;
const idOk = (v) => typeof v === 'string' && SEA_ID_RE.test(v);
const pairs = (raw, max, ok) => {
  if (!Array.isArray(raw)) return [];
  const seen = new Set(), out = [];
  for (const e of raw.slice(0, max)) if (Array.isArray(e) && e.length === 2 && ok(e[0], e[1]) && !seen.has(e[0])) { seen.add(e[0]); out.push([e[0], e[1]]); }
  return out;
};

/**
 * THE MASTER'S WORD: `cv` the convoy, `of` [[contract, peer, postKey]...] the offers standing, `ct` [[contract,
 * holderPeer]...] the posts signed, `post` [[peer, postKey]...] who stands what, `sig` the fleet signal nibble, `esc`
 * [[peer, boatUid]...] the escorts on station. THE HAND'S WORD: `sg` [[contract, rank]...] the posts signed at the
 * service at the hand's own rank, said until the master's word carries them. A field that is not one is dropped alone; null for nothing.
 */
export function validSeaVoyageWord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = /** @type {any} */ (raw);
  /** @type {any} */ const out = {};
  if (idOk(r.cv)) out.cv = r.cv;
  if (Array.isArray(r.of)) {
    const seen = new Set(), of = [];
    for (const e of r.of.slice(0, SV_OFFERS_MAX)) if (Array.isArray(e) && e.length === 3 && idOk(e[0]) && validPeerId(e[1]) && typeof e[2] === 'string' && e[2].length > 0 && e[2].length <= 24 && !seen.has(e[0])) { seen.add(e[0]); of.push([e[0], e[1], e[2]]); }
    if (of.length) out.of = of;
  }
  const ct = pairs(r.ct, SV_CONTRACTS_MAX, (a, b) => idOk(a) && validPeerId(b)); if (ct.length) out.ct = ct;
  const post = pairs(r.post, SV_POSTS_MAX, (a, b) => validPeerId(a) && typeof b === 'string' && b.length > 0 && b.length <= 24); if (post.length) out.post = post;
  if (Number.isInteger(r.sig) && r.sig >= 0 && r.sig <= SV_SIGNAL_MAX) out.sig = r.sig;
  const esc = pairs(r.esc, SV_ESCORTS_MAX, (a, b) => validPeerId(a) && Number.isSafeInteger(b) && b >= 0); if (esc.length) out.esc = esc;
  const sg = pairs(r.sg, SV_CONTRACTS_MAX, (a, b) => idOk(a) && Number.isInteger(b) && b >= 0 && b <= 3); if (sg.length) out.sg = sg;
  return Object.keys(out).length ? out : null;
}

/** The word as the frame carries it, or null when nothing stands (the field is then omitted). */
export function seaVoyageWordOf({ convoy = null, offers = [], contracts = [], posts = [], signal = 0, escorts = [], signed = [] } = {}) {
  /** @type {any} */ const out = {};
  if (convoy) out.cv = convoy;
  if (offers.length) out.of = offers.slice(0, SV_OFFERS_MAX);
  if (contracts.length) out.ct = contracts.slice(0, SV_CONTRACTS_MAX);
  if (posts.length) out.post = posts.slice(0, SV_POSTS_MAX);
  if (signal) out.sig = signal;
  if (escorts.length) out.esc = escorts.slice(0, SV_ESCORTS_MAX);
  if (signed.length) out.sg = signed.slice(0, SV_CONTRACTS_MAX);
  return Object.keys(out).length ? out : null;
}
export const seaVoyageWordKey = (w) => JSON.stringify(w ?? null);
