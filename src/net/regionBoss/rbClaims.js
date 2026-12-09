// @ts-check
// REGION BOSSES B2: THE REGION BOSS RECEIPTS THIS DEVICE CARRIES TO THE ACCOUNT SERVICE - the serpent's carrier
// (net/serpent/serpentClaims.js), rung for rung, on its own key and route (`/v1/region-boss/claim` -
// server-account/src/regionBosses.js claimRegionBoss). A receipt the cell hands this socket at the kill (or the hub at
// a later hello) is kept with the character that fought it and its level, offered at once and again at most every
// RB_CLAIM_RETRY_MS while kept; an answer that settles it lets it go, one that does not keeps it (the gate's verdict
// law). The service's draws (`spoils`) are this claim's alone - `onSpoils` hears them, awaited, before the receipt is
// settled. Only the signed-in account's receipts are offered. Pure - the call, the store and the clocks are handed in.
import { readRbReceipt, rbStandKey } from './rbReceipt.js';
import { RB_CLAIMS_KEY, RB_SETTLED_KEY, RB_CLAIMS_MAX, RB_SETTLED_MAX, RB_CLAIM_RETRY_MS, RB_ME_POLL_MS } from './rbClock.js';
import { rbRegionName } from './rbLaw.js';
import { t } from '../../systems/textManager.js';

export { RB_CLAIMS_KEY, RB_SETTLED_KEY, RB_CLAIMS_MAX, RB_CLAIM_RETRY_MS };

/** The words - each read when it is said, in the player's language. */
export const RB_CLAIM_TEXT = Object.freeze({
  recorded: (n, xp, region) => t('rboss.claim.recorded', '{region} will remember it. Terrors felled: {n}.{xp}', { region: rbRegionName(region), n, xp: xp > 0 ? ` +${xp} Renown.` : '' }),
  guest: () => t('rboss.claim.guest', 'This kill is not on your record yet: only registered accounts keep one. Add a username this week and it counts.'),
  warden: (region) => t('rboss.honour.warden', 'The Bay names you Warden of {region}.', { region: rbRegionName(region) }),
  bane: () => t('rboss.honour.bane', 'The Bay names you Bane of the Bay.'),
});

/** The refusals the service can mend (the gate's GATE_CLAIM_MENDABLE): kept for the week the receipt carries. */
export const RB_CLAIM_MENDABLE = Object.freeze(['signature', 'verify-threw', 'future', 'clock']);

/** What the service's answer does to a kept receipt: 'done' (let it go) or 'keep'. */
export function rbClaimVerdict(answer) {
  if (answer?.ok) return answer.data?.why === 'guest' ? 'keep' : 'done';
  if (answer?.error === 'renown-character') return 'done';
  return answer?.error === 'receipt' && !RB_CLAIM_MENDABLE.includes(answer.why) ? 'done' : 'keep';
}

/** The record as the account card says it - "3", "None yet" - or null for no record. */
export function rbRecordText(rec) {
  if (!rec || typeof rec !== 'object' || !Number.isSafeInteger(rec.slain) || rec.slain < 0) return null;
  return rec.slain > 0 ? String(rec.slain) : 'None yet';
}

const settledKeyOf = (c) => `${rbStandKey(c)}|${c.a}`;

/**
 * @param {{
 *   claim: (receipt: string, character: string, name: string|null) => Promise<any>,
 *   store?: { get: (k: string) => any, set: (k: string, v: any) => void }|null,
 *   nowS?: () => (number|null), nowMs?: () => number, say?: (text: string) => void,
 *   onRecorded?: (data: any, entry: { r: string, ch: string, nm: string|null, lv: number }) => void,
 *   onSpoils?: (entry: { r: string, ch: string, nm: string|null, lv: number }, data: any) => (void|Promise<any>),
 *   me?: () => (string|null), announce?: (kind: 'title', text: string) => void,
 * }} deps `claim` is net/accountClient.js accountRegionBosses' - `{ ok, data }` or `{ ok: false, error, why? }`, never a throw
 */
export function createRbClaims({ claim, store = null, nowS = () => Math.floor(Date.now() / 1000), nowMs = () => Date.now(), say = () => {}, onRecorded = () => {}, onSpoils = () => {}, me = () => null, announce = () => {} }) {
  /** the offer under way (its promise - a caller that asks meanwhile waits on it, and one more follows it); the last offer's time */
  let inflight = null, again = false, lastAt = -Infinity;
  let lastMe, meAt = -Infinity;
  const settled = new Set(), guestSaid = new Set();
  const live = (r) => { const c = typeof r === 'string' ? readRbReceipt(r) : null; const t0 = nowS(); return c && c.signed && (t0 == null || c.e > t0) ? c : null; };
  const entry = (e) => (e && typeof e === 'object' && live(e.r) && typeof e.ch === 'string' && e.ch ? e : null);
  const settledHere = () => { let v; try { v = store ? store.get(RB_SETTLED_KEY) : undefined; } catch { v = undefined; } return Array.isArray(v) ? v.filter((k) => typeof k === 'string') : []; };
  const markSettled = (c) => { if (!c) return; const list = settledHere().filter((k) => k !== settledKeyOf(c)); try { store?.set(RB_SETTLED_KEY, [...list, settledKeyOf(c)].slice(-RB_SETTLED_MAX)); } catch { /* the session's own set holds it */ } };
  const hear = (fn, ...args) => { try { fn(...args); } catch (e) { console.warn('[rboss] claim hook', e?.message ?? e); } };
  const granted = async (fn, ...args) => { try { await fn(...args); return true; } catch (e) { console.warn('[rboss] claim hook', e?.message ?? e); return false; } };
  let memory = [];
  function kept() {
    let v;
    try { v = store ? store.get(RB_CLAIMS_KEY) : undefined; } catch { v = undefined; }
    return (Array.isArray(v) ? v : v === undefined ? memory : []).filter((e) => entry(e));
  }
  const keep = (list) => { memory = list; try { store?.set(RB_CLAIMS_KEY, list); } catch { /* memory holds it */ } };

  function flush() {
    if (inflight) { again = true; return inflight; }
    inflight = offer().finally(() => { inflight = null; if (again) { again = false; void flush(); } });
    return inflight;
  }
  async function offer() {
    lastAt = nowMs();
    let recorded = 0;
      const list = kept();
      keep(list);
      const mine = me();
      for (const e of list) {
        const c = live(e.r);
        if (!mine || c?.a !== mine) continue;
        let answer;
        try { answer = await claim(e.r, e.ch, e.nm ?? null); } catch { answer = { ok: false, error: 'offline' }; }
        const given = answer?.ok && answer.data?.spoils && typeof answer.data.spoils === 'object' ? await granted(onSpoils, e, answer.data) : true;
        if (answer?.ok && answer.data?.recorded === true) {
          recorded++;
          const n = Number.isSafeInteger(answer.data.slain) ? answer.data.slain : null;
          const xp = Number.isSafeInteger(answer.data.renown?.credited) ? answer.data.renown.credited : 0;
          if (n != null) say(RB_CLAIM_TEXT.recorded(n, xp, c.g));
          if (answer.data.title === 'warden') { say(RB_CLAIM_TEXT.warden(c.g)); if (answer.data.titleNew === true) hear(announce, 'title', RB_CLAIM_TEXT.warden(c.g)); }
          if (answer.data.bane === true) { say(RB_CLAIM_TEXT.bane()); if (answer.data.baneNew === true) hear(announce, 'title', RB_CLAIM_TEXT.bane()); }
          hear(onRecorded, answer.data, e);
        } else if (answer?.ok && answer.data?.why === 'guest' && !guestSaid.has(e.r)) {
          guestSaid.add(e.r);
          say(RB_CLAIM_TEXT.guest());
        }
        if (given && rbClaimVerdict(answer) === 'done') { settled.add(e.r); markSettled(c); keep(kept().filter((k) => k.r !== e.r)); }
      }
    return recorded;
  }

  return {
    /** A receipt the relay handed this socket, with the character that fought it and its level: kept (one a stand AND
     *  account - the cell re-sends the same one; never one this device settled) and offered at once. */
    add(r, character, name = null, level = 1) {
      const c = live(r);
      if (!c || settled.has(r) || settledHere().includes(settledKeyOf(c)) || typeof character !== 'string' || !character) return false;
      const list = kept();
      if (!list.some((k) => { const o = readRbReceipt(k.r); return k.r === r || (o && settledKeyOf(o) === settledKeyOf(c)); })) {
        keep([...list, { r, ch: character, nm: typeof name === 'string' ? name : null, lv: Math.max(1, Math.floor(Number(level) || 1)) }].slice(-RB_CLAIMS_MAX));
      }
      void flush();
      return true;
    },
    /** A frame: what is kept is offered again once RB_CLAIM_RETRY_MS has passed - the first frame of a session at
     *  once, and the first after another account signs in. */
    tick() {
      if (inflight) return false;
      const t0 = nowMs(), due = t0 - lastAt >= RB_CLAIM_RETRY_MS;
      if (!due && t0 - meAt < RB_ME_POLL_MS) return false;
      meAt = t0;
      const mine = me(), signedIn = mine !== lastMe;
      lastMe = mine;
      if (!signedIn && !due) return false;
      if (!kept().some((e) => mine && live(e.r)?.a === mine)) { lastAt = nowMs(); return false; }
      void flush();
      return true;
    },
    flush,
    kept,
  };
}
