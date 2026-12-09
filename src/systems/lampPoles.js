// @ts-check
// LAMPS1 (the owner, 2026-11-23; review/PROGRAM-2026-11-23/BRIEF-109.md L1): I LOVE LAMP IS THE STREET'S. The lamp keeper's
// shop is retired (systems/lampKeeper.js LAMPS1_KEEPER_RETIRED); the title is earned by standing beside the towns' own
// street lamp-posts - archive 210's two posts, records 28 and 29 (world/imperialFabricLights.js FABRIC_LAMPS.posts, the
// freeware's commonest light flats) - for DWELL_MS unbroken within DWELL_RADIUS of one. A post counts once per character
// (`${mapId}|${blockIndex}|${recordIndex}`, the pole key), the set of posts walked rides the character's save
// (systems/save/save.js), and every new post is reported to the account service as the count so far (net/accountClient.js
// accountLamp.claim(poles)); at LAMP_POLES_FOR_TITLE distinct posts the service lays the title on the row and this
// carrier says so and raises the banner (ui/lootBanner.js announceHonour), as the keeper's carrier did.
//
// THE NODE ROUTE (server.csv): POST /v1/lamp/claim becomes a counted claim - body `{ poles }` (the client's count so far,
// an integer >= 0); the row keeps `players.lamp_poles INTEGER NOT NULL DEFAULT 0` (a new migration) as
// `max(lamp_poles, poles)`, never down; the title is laid by one UPDATE `SET lamp_title = 1 WHERE id = ?1 AND lamp_title = 0
// AND lamp_poles >= 500`; the answer is `{ poles, granted, why? }` - `granted: true` on the write that lays it, `why: 'held'`
// after, `why: 'short'` under 500, `why: 'guest'` for a row with no handle (nothing written). Today's one-shot UPDATE on the
// bare body grants at the first word; the client already sends the count.
//
// Pure but for the text core and the store; the clock, the feet and the posts are handed in each tick. Not a DFU member.

import { t } from './textManager.js';
import { LAMP_TITLE, LAMP_TEXT } from './lampKeeper.js';

/** The posts' archive (world/city/cityLights.js LIGHTS_ARCHIVE - every archive-210 flat is a light) and the two
 *  street lamp-post records among them (FABRIC_LAMPS.posts). A brazier, a fire bowl or a hanging lantern is no post. */
export const LAMP_POLE_ARCHIVE = 210;
export const LAMP_POLE_RECORDS = Object.freeze([28, 29]);
/** How close "beside" is, in world units on the ground (the post's own foot is its light's XZ). */
export const DWELL_RADIUS = 3;
/** How long a stand beside one post must go unbroken before it counts. */
export const DWELL_MS = 3000;
/** Distinct posts walked for the title. */
export const LAMP_POLES_FOR_TITLE = 500;

/** Is the flat a street lamp-post? */
export const isLampPoleFlat = (archive, record) => archive === LAMP_POLE_ARCHIVE && LAMP_POLE_RECORDS.includes(record);
/** A post's key: the town, the block's index in the town's layout, the light's index in the block's light walk
 *  (world/city/cityLights.js collectCityLights - misc flats then subrecord flats, the layout's own order). */
export const lampPoleKey = (mapId, blockIndex, recordIndex) => `${(mapId ?? 0) >>> 0}|${blockIndex | 0}|${recordIndex | 0}`;

/** The posts this character has stood beside - one module-level store, as systems/discovery.js keeps its, because there
 *  is one character playing; the save carries it (snapshotLampPoles / restoreLampPoles). */
let _poles = new Set();
/** How many distinct posts so far. */
export const lampPolesCount = () => _poles.size;
/** Was this post counted already? */
export const hasLampPole = (key) => _poles.has(key);
/** Count the post; false when it was counted before (once per character). */
export function noteLampPole(key) {
  if (typeof key !== 'string' || !key || _poles.has(key)) return false;
  _poles.add(key);
  return true;
}
/** Enough posts for the title? */
export const lampTitleEarned = (n = _poles.size) => n >= LAMP_POLES_FOR_TITLE;
/** The save's field: every post's key. */
export function snapshotLampPoles() { return { poles: [..._poles] }; }
/** A load replaces the store; a save from before LAMPS1 carries no field and restores an empty one. */
export function restoreLampPoles(snap) {
  _poles = new Set(Array.isArray(snap?.poles) ? snap.poles.filter((k) => typeof k === 'string' && k) : []);
}
/** Tests: the store emptied. */
export function _resetLampPolesForTests() { _poles = new Set(); }

/** The words, read when spoken; the guest and sign-in lines are the keeper's own (one title, one wording). */
export const LAMP_POLE_TEXT = Object.freeze({
  granted: () => t('lamps.granted', 'The lamps have noticed you. You have earned the title I Love Lamp.'),
  offline: () => t('lamps.offline', 'I Love Lamp is an account\'s title - walk the lamp-posts online to earn it.'),
  guest: () => LAMP_TEXT.guest(),
  signin: () => LAMP_TEXT.signin(),
  /** The Record row on the account card: the count beside the title's name. */
  standing: (n, at = LAMP_POLES_FOR_TITLE) => t('account.card.lamps', '{n} of {at} lamp-posts', { n, at }),
});

/**
 * THE COUNTED CLAIM'S CARRIER: `report(n)` at every new post. The service answers `granted` once - its line said and its
 * banner raised; `held` (laid before, on any device) and a grant say nothing more for that account; a guest, a page with
 * no session (or one the service stopped honouring) and a host with no account service are told once - the host with
 * none only when the count reaches the title, since the count itself is the save's and needs no service; a failed call
 * (the network) is asked again at the next post, which carries the count so far anyway. One call at a time: a count
 * that lands while one is out is sent after it. All of it is the signed-in account's, as the keeper's carrier was
 * another `account` is asked afresh, and an answer that lands for an account no longer signed in
 * is not kept. Answers what it did: 'granted' | 'held' | 'guest' | 'signin' | 'offline' | 'busy' | 'failed' | 'done' |
 * 'counted'.
 * @param {{ claim?: ((poles: number) => Promise<any>) | null, account?: () => (string|null), say?: (text: string) => void, announce?: (kind: 'title', key: string) => any }} deps
 *   `claim` net/accountClient.js accountLamp's - `{ ok, data: { poles?, granted, why? } }` or `{ ok: false, error }`, never a
 *   throw; null where the host has no account service
 */
export function createLampClaim({ claim = null, account = () => null, say = () => {}, announce = () => {} } = {}) {
  let busy = false, done = false, whose = /** @type {string|null|undefined} */ (undefined), pending = /** @type {number|null} */ (null);
  const told = new Set();
  const tell = (k, text) => { if (!told.has(k)) { told.add(k); say(text); } };
  const who = () => account?.() ?? null;
  async function report(n) {
    const id = who();
    if (id !== whose) { whose = id; done = false; told.clear(); }
    if (done) return 'done';
    if (!claim) { if (lampTitleEarned(n)) tell('offline', LAMP_POLE_TEXT.offline()); return 'offline'; }
    if (busy) { pending = n; return 'busy'; }
    busy = true;
    let a;
    try { a = await claim(n); } catch { a = { ok: false, error: 'offline' }; } finally { busy = false; }
    if (who() !== id) return 'failed';
    let out;
    if (a?.ok && a.data?.granted === true) { done = true; say(LAMP_POLE_TEXT.granted()); announce('title', LAMP_TITLE); out = 'granted'; }
    else if (a?.ok && a.data?.why === 'held') { done = true; out = 'held'; }
    else if (a?.ok && a.data?.why === 'guest') { tell('guest', LAMP_POLE_TEXT.guest()); out = 'guest'; }
    else if (a?.ok) out = 'counted';
    else if (a?.error === 'no-session' || a?.error === 'auth') { tell('signin', LAMP_POLE_TEXT.signin()); out = 'signin'; }
    else out = 'failed';
    if (pending !== null) { const p = pending; pending = null; if (!done) void report(p); }
    return out;
  }
  return { report };
}

/**
 * THE DWELL LAW: `tick(now, feet, poles)` each frame with the clock in ms, the player's feet (world frame) and the posts
 * in reach as `{ key, x, z }` (world frame; a caller may hand one scratch object over and over - only its key and distance
 * are read). The nearest post within DWELL_RADIUS is the one stood beside; stepping to another post, or out of reach of
 * every post, starts the stand over; a stand of DWELL_MS unbroken counts the post once per character (the store), reports
 * the count, and answers `{ key, count }` that tick; every other tick answers null. A post counted before never counts
 * again, however long the stand.
 * @param {{ claim?: ((poles: number) => Promise<any>) | null, account?: () => (string|null), say?: (text: string) => void, announce?: (kind: 'title', key: string) => any, radius?: number, dwellMs?: number }} deps
 */
export function createLampWalk({ claim = null, account = () => null, say = () => {}, announce = () => {}, radius = DWELL_RADIUS, dwellMs = DWELL_MS } = {}) {
  const carrier = createLampClaim({ claim, account, say, announce });
  let nearKey = /** @type {string|null} */ (null), since = 0;
  const r2 = radius * radius;
  return {
    tick(now, feet, poles) {
      let bestKey = null, bestD = r2;
      for (const p of poles) {
        const dx = p.x - feet[0], dz = p.z - feet[2];
        const d = dx * dx + dz * dz;
        if (d <= bestD) { bestD = d; bestKey = p.key; }
      }
      if (bestKey === null) { nearKey = null; return null; }
      if (bestKey !== nearKey) { nearKey = bestKey; since = now; }
      if (now - since < dwellMs) return null;
      if (!noteLampPole(bestKey)) return null;
      const count = lampPolesCount();
      void carrier.report(count);
      return { key: bestKey, count };
    },
    /** The post stood beside now, or null. */
    near: () => nearKey,
    /** The count so far reported again (a sign-in after posts were walked, a failed call). */
    resend: () => carrier.report(lampPolesCount()),
  };
}
