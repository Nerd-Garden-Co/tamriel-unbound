// @ts-check
// Revoked first, the token took the realm session with it: the leave was refused, the save was never sent, the progress
// was lost and the lease stayed held ("Playing now"). So a sign-out ends the realm session while the token still works.
import { REALM_EXIT_WAIT_MS } from '../realmSaves.js';

/** @typedef {{ live: () => boolean, save: () => unknown, leave: () => unknown, ended?: () => void }} RealmSignOutStep */

/** @type {RealmSignOutStep | null} */
let step = null;

/** @param {RealmSignOutStep | null} s */
export function setRealmSignOut(s) {
  step = s && typeof s.live === 'function' && typeof s.save === 'function' && typeof s.leave === 'function' ? s : null;
}

const NO_ANSWER = Symbol('no answer');

// a hung network must not hold the card on "Signing out" for good
function within(/** @type {() => unknown} */ ask, /** @type {number} */ ms) {
  return new Promise((settle) => {
    const timer = setTimeout(() => settle(NO_ANSWER), ms);
    let asked;
    try { asked = ask(); } catch (e) { console.warn('[realm] the sign-out step failed', e); asked = null; }
    Promise.resolve(asked).then(
      (v) => { clearTimeout(timer); settle(v); },
      (e) => { console.warn('[realm] the sign-out step failed', e); clearTimeout(timer); settle(null); },
    );
  });
}

const isLive = (/** @type {RealmSignOutStep} */ s) => {
  try { return s.live() === true; } catch { return false; }   // asked before the world holds its session: none plays yet
};

/**
 * `{ ok: false }` keeps the token: a save that did not land is the player's to give up, never ours. With `anyway` they
 * have; the leave still sends the save waiting, and whatever never lands stays on the device. A leave refused or
 * unanswered does not hold the token: the lease lapses on the service's own clock.
 * @param {{ anyway?: boolean, wait?: number }} [opts]
 * @returns {Promise<{ ok: boolean, error: string | null, ended: (() => void) | null }>}
 */
export async function realmSignOutFirst({ anyway = false, wait = REALM_EXIT_WAIT_MS } = {}) {
  const s = step;
  if (!s || !isLive(s)) return { ok: true, error: null, ended: null };
  if (!anyway) {
    const saved = /** @type {any} */ (await within(s.save, wait));
    if (saved === NO_ANSWER) return { ok: false, error: 'offline', ended: null };
    if (!saved || (saved !== true && saved.ok !== true)) return { ok: false, error: saved && typeof saved.error === 'string' ? saved.error : 'not-saved', ended: null };
  }
  await within(s.leave, wait);
  return { ok: true, error: null, ended: typeof s.ended === 'function' ? s.ended : null };
}
