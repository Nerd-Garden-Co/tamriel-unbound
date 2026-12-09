// @ts-check
// REGION BOSSES B3: WHAT THE CLIENT HOLDS OF A REGION BOSS'S FIGHT - the cell room's `{t:'rboss', g, s, k, ...}` frames
// (net/regionBoss/rbBrain.js, B1's shapes) folded into one state, the gate link's way (net/gate/gateLink.js foldGate):
// `st` replaces everything it names, the rest move their own fields, a frame of another boss than the state's changes
// nothing but a whole state. The hub's `ev`/`evs` records (the 7 h clock) are kept beside the fight, by boss. Pure in
// its fold; the link around it keeps the state, the falls, the receipts and the words.
import { RB_ATTACKS } from '../../net/regionBoss/rbMechanics.js';
import { rbChargeHead, rbLeapAt } from '../../net/regionBoss/rbStrike.js';
import { rbEvOfRow, rbEvKey } from '../../net/regionBoss/rbLaw.js';
import { t } from '../../systems/textManager.js';

/**
 * @typedef {{i: number, k: number, h: number, m: number, x: number, z: number, t: number, sz: number, rose: number}} RbAdd
 * @typedef {{g: number|null, s: string|null, boss: number|null, tier: string|null, title: string|null, phase: number, hp: number, max: number,
 *   x: number, z: number, yaw: number, move: any, atk: any, shieldUntil: number, fighters: number, waves: number, ads: ReadonlyArray<RbAdd>,
 *   gone: ReadonlyArray<{i: number, k: number, x: number, z: number, w: number, at: number}>, drink: {at: number}|null, enr: number, enrageAt: number,
 *   resets: number, stunUntil: number, fell: any, openUntil: number, body: {r: number, h: number}, el: string|null, heardAt: number}} RbState
 */
/** The empty state: nothing heard yet. @type {Readonly<RbState>} */
export const RB_STATE_EMPTY = Object.freeze({
  g: null, s: null, boss: null, tier: null, title: null, phase: 1, hp: 0, max: 0, x: 0, z: 0, yaw: 0, move: null, atk: null, shieldUntil: 0,
  fighters: 0, waves: 0, ads: Object.freeze([]), gone: Object.freeze([]), drink: null, enr: 0, enrageAt: 0, resets: 0, stunUntil: 0, fell: null,
  openUntil: 0, body: Object.freeze({ r: 1.5, h: 3.2 }), el: null, heardAt: 0,
});
/** How many gone adds the fold keeps for the host to play out. */
export const RB_GONE_KEPT = 16;

const addOfRow = (t, rose) => ({ i: t[0], k: t[1], h: t[2], m: t[3], x: t[4], z: t[5], t: t[6], sz: t[7], rose });
const sameBoss = (s, g) => s.g === g.g && s.s === g.s;
const atkOf = (g) => ({ i: g.i, a: g.a, at: g.at, x: g.x, z: g.z, yw: g.yw, tg: Array.isArray(g.tg) ? g.tg : [], mk: Array.isArray(g.mk) ? g.mk : [], ...(Number.isFinite(g.ps) ? { ps: g.ps } : {}) });

/**
 * One frame folded into the fight's state. A fall freezes the body where it stood at the kill's moment (`place`: the
 * host's own rbBodyAt, which knows a charge's head and a leap's flight).
 * @param {Readonly<RbState>} s @param {any} g @param {number} now @param {(s: Readonly<RbState>, now: number) => number[]} [place]
 * @returns {Readonly<RbState>}
 */
export function foldRb(s, g, now, place = rbBodyAt) {
  if (!g) return s;
  if (g.k === 'st') {
    const same = sameBoss(s, g);
    const had = same ? s.ads : [];
    return {
      g: g.g, s: g.s, boss: g.b, tier: g.tr, title: g.ti, phase: g.ph, hp: g.h, max: g.m, x: g.x, z: g.z, yaw: g.yw, move: g.mv ?? null, atk: g.atk ? atkOf(g.atk) : null,
      shieldUntil: g.sh ?? 0, fighters: g.n | 0, waves: g.wv | 0, ads: (g.ads ?? []).map((t) => addOfRow(t, had.find((a) => a.i === t[0])?.rose ?? -Infinity)),
      gone: same ? s.gone : [], drink: g.dr ? { at: g.dr.at } : null, enr: g.en | 0, enrageAt: g.ea ?? 0, resets: g.rs | 0, stunUntil: g.su ?? 0, fell: g.fell ?? null,
      openUntil: g.op ?? 0, body: g.body ? { r: g.body.r, h: g.body.h } : s.body, el: g.el ?? null, heardAt: now,
    };
  }
  if (s.g === null || !sameBoss(s, g)) return s;
  switch (g.k) {
    case 'hp': return { ...s, hp: g.h, max: g.m, heardAt: now };
    case 'mv': return { ...s, atk: null, move: { x: g.x, z: g.z, tx: g.tx, tz: g.tz, v: g.v, at: g.at }, x: g.x, z: g.z, yaw: g.v > 0 ? Math.atan2(g.tx - g.x, g.tz - g.z) : s.yaw, heardAt: now };
    case 'atk': return { ...s, atk: atkOf(g), move: null, x: g.x, z: g.z, yaw: g.yw, heardAt: now };
    case 'ph': return { ...s, phase: g.ph, shieldUntil: g.sh ?? 0, atk: null, move: null, drink: null, stunUntil: 0, heardAt: now };
    case 'wave': {
      const fresh = (g.ads ?? []).map((t) => addOfRow(t, g.at ?? now));
      return { ...s, waves: Math.max(s.waves, g.n | 0), ads: [...s.ads.filter((a) => !fresh.some((f) => f.i === a.i)), ...fresh], heardAt: now };
    }
    case 'ad': {
      if (g.gone != null) {
        const a = s.ads.find((q) => q.i === g.i);
        const gone = a ? [...s.gone, { i: a.i, k: a.k, x: a.x, z: a.z, w: g.gone, at: g.at ?? now }].slice(-RB_GONE_KEPT) : s.gone;
        return { ...s, ads: s.ads.filter((q) => q.i !== g.i), gone, heardAt: now };
      }
      return { ...s, ads: s.ads.map((a) => (a.i === g.i ? { ...a, h: g.h } : a)), heardAt: now };
    }
    case 'dr':
      if (g.broke) return { ...s, drink: null, atk: null, move: null, stunUntil: g.su ?? 0, heardAt: now };
      if (g.healed) return { ...s, drink: null, hp: g.h, max: g.m, heardAt: now };
      return { ...s, drink: { at: g.at }, heardAt: now };
    case 'enr': return { ...s, enr: g.n | 0, heardAt: now };
    case 'reset': return { ...s, phase: 1, hp: s.max, shieldUntil: 0, stunUntil: 0, waves: 0, ads: [], gone: [], drink: null, atk: null, move: null, x: 0, z: 0, yaw: 0, enr: 0, enrageAt: (g.at ?? now), resets: g.n | 0, heardAt: now };
    case 'fell': {
      if (s.fell) return g.dm && !s.fell.dm ? { ...s, fell: { ...s.fell, dm: g.dm }, heardAt: now } : { ...s, heardAt: now };
      const [x, z] = place(s, g.at);
      return { ...s, fell: { at: g.at, top: g.top ?? [], n: g.n | 0, ...(g.dm ? { dm: g.dm } : {}) }, x, z, hp: 0, atk: null, move: null, ads: [], heardAt: now };
    }
    default: return s;
  }
}

/** Where the body stands at `now`: its walk carried on (the gate's bossAt), the charge's head down its lane, the leap's flight. */
export function rbBodyAt(s, now) {
  if (s.atk) {
    const head = rbChargeHead(s.atk, now);
    if (head) return head;
    const air = s.atk.a === RB_ATTACKS.leap.id ? rbLeapAt(s.atk, now) : null;
    if (air) return air;
    if (s.atk.a === RB_ATTACKS.charge.id && now > s.atk.at + RB_ATTACKS.charge.active && s.atk.tg?.[0]) return [s.atk.tg[0][0], s.atk.tg[0][1]];
    if (s.atk.a === RB_ATTACKS.leap.id && now >= s.atk.at && s.atk.tg?.[0]) return [s.atk.tg[0][0], s.atk.tg[0][1]];
  }
  const m = s.move;
  if (!m || !(m.v > 0)) return [s.x, s.z];
  const len = Math.hypot(m.tx - m.x, m.tz - m.z);
  if (len < 1e-6) return [m.tx, m.tz];
  const along = Math.min(len, (Math.max(0, now - m.at) / 1000) * m.v);
  return [m.x + ((m.tx - m.x) / len) * along, m.z + ((m.tz - m.z) / len) * along];
}

/** The relay's refusals of my `in`, as the player reads them (net/wire.js RB_NO_WORDS). */
export const RB_NO_TEXT = Object.freeze({
  'no such boss': () => t('rboss.no.noSuchBoss', 'No terror stands here.'),
  'it is fallen': () => t('rboss.no.fallen', 'It has fallen - it returns seven hours after its death.'),
  'the ring is full': () => t('rboss.no.full', 'The ring is full.'),
  'it is already slain': () => t('rboss.no.slain', 'It is already slain.'),
  'too far from the ring': () => t('rboss.no.far', 'Come to the ring.'),
  reload: () => t('rboss.no.reload', 'Your game is older than this fight - save, then reload (or update the app) to join.'),
});
export const rbRefusalText = (word) => RB_NO_TEXT[word]?.() ?? String(word ?? '');

/**
 * The link: the fight's state, the hub's records by boss, the falls and the receipts by boss, the words said.
 * `onReceipt(r, g, s)` is told every receipt the relay hands this socket (B2's rbReceipt/rbClaims carry it on);
 * `onEv(g, s, rec)` every hub record heard; `onRefused(why)` the relay's refusal of my `in`.
 * @param {{now: () => number, say?: (t: string) => void, onFell?: (g: number, s: string, fell: any) => void, onReceipt?: (r: string, g: number, s: string) => void,
 *   onRefused?: (why: string) => void, onEv?: (g: number, s: string, rec: any) => void, place?: (s: Readonly<RbState>, now: number) => number[]}} deps
 */
export function createRbLink({ now, say = () => {}, onFell = () => {}, onReceipt = () => {}, onRefused = () => {}, onEv = () => {}, place = rbBodyAt }) {
  /** @type {Readonly<RbState>} */
  let state = RB_STATE_EMPTY;
  const falls = new Map(), receipts = new Map(), evs = new Map();
  const ev = (g, s, rec) => { evs.set(rbEvKey(g, s), rec); onEv(g, s, rec); };
  return {
    /** A frame from the cell room or the hub. */
    word(g) {
      if (!g || g.t !== 'rboss') return;
      if (g.k === 'no') { say(rbRefusalText(g.m)); onRefused(g.m); return; }
      if (g.k === 'rcpt') { if (typeof g.r === 'string' && g.r) { receipts.set(rbEvKey(g.g, g.s), g.r); onReceipt(g.r, g.g, g.s); } return; }
      if (g.k === 'ev') { ev(g.g, g.s, { ph: g.ph === 'fallen' ? 'fallen' : 'stands', at: g.at, nextAt: g.nextAt, fellAt: g.fellAt ?? 0, top: Array.isArray(g.top) ? g.top : [], n: g.n | 0 }); return; }
      if (g.k === 'evs') { for (const row of g.rows ?? []) { const rec = rbEvOfRow(row); if (rec) ev(row[0], row[1], rec); } return; }
      if (g.k === 'fell' && Number.isSafeInteger(g.g)) {
        const key = rbEvKey(g.g, g.s);
        if (!falls.has(key)) { const f = { at: g.at, top: g.top ?? [], n: g.n | 0 }; falls.set(key, f); onFell(g.g, g.s, f); }
      }
      state = foldRb(state, g, now(), place);
    },
    state: () => state,
    /** The hub's record of a boss, or null (none heard: it stands - the hub says only the fallen and the lately changed). */
    ev: (g, s) => evs.get(rbEvKey(g, s)) ?? null,
    fellAt: (g, s) => falls.get(rbEvKey(g, s))?.at ?? null,
    receipt: (g, s) => receipts.get(rbEvKey(g, s)) ?? null,
    /** Out of the ring: the fight forgotten (the records, the falls and the receipts outlive it). */
    leave() { state = RB_STATE_EMPTY; },
  };
}
