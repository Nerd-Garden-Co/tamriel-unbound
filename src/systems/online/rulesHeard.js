// @ts-check
// An online world plays on the server's rules or not at all: a page that has not heard the account read's `tunables`
// block reads every operator-set rule at its shipped default (rulesetRows.js), whatever the realm set. So the realm join
// waits for that word, and a refusal or a realm silent past the ceiling goes back to the Online door instead; a request
// rate that never clears leaves at the ceiling in its own words. Once it
// joins, those rows are seated for the page (rulesetRows.js), so a later read without the block cannot undo them.
import { readAccount } from '../../net/accountClient.js';
import { jittered } from '../../net/backoff.js';
import { appStorage } from '../appStorage.js';
import { REALM_ACT_TRANSIENT, realmIo, realmRefusalText, setRealmNotice } from '../realmSaves.js';
import { seatServerTunables, serverTunablesKnown } from '../rulesetRows.js';
import { t } from '../textManager.js';

export const RULES_WAIT_FIRST_MS = 1_000;
export const RULES_WAIT_MAX_MS = 30_000;
/** The loading screen's own measure of a load short of a player giving up (ui/loadingScreen.js HOLD_MAX_MS). */
export const RULES_WAIT_CEILING_MS = 180_000;

export const rulesWaitingText = () => t('realm.rules.waiting', 'Waiting for the realm to send its rules. The online world opens when they arrive.');
export const rulesNotHeardText = () => t('realm.rules.notHeard', 'The realm did not send its rules, so the online world did not open. Try again in a moment.');

/** The world host joins the realm on these keys alone (scenes/world.js realmNew, realmBoot) and plays any other online
 *  boot offline, where no rule is the server's. @param {URLSearchParams} params */
export const realmBootAhead = (params) => params.has('online') && (params.has('realmnew') || (params.has('realm') && params.has('load')));

// The words an act asks again on (realmSaves.js REALM_ACT_TRANSIENT: no answer, the service's fault, the account's request
// rate) and a busy answer. A rate refusal is the account's minute running out for the whole tab, which clears on its own, so
// it waits on the same doubling wait as the rest. A refusal outside these words (a queue, a maintenance line, a held realm, a
// dead credential) is no blip: waiting it out under "waiting for its rules" would hide its reason for up to the ceiling, so
// the player goes to the door with its words.
const ASK_AGAIN = Object.freeze([...REALM_ACT_TRANSIENT, 'busy']);

const sleepFor = (/** @type {number} */ ms) => new Promise((done) => { setTimeout(done, ms); });
// One read is bounded like the waits between reads: a line that connects and never answers would hold the loading
// screen past the ceiling. The abort is readAccount's `offline`, asked again.
const readBound = () => (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(RULES_WAIT_MAX_MS) : undefined);
/** @param {{ fetch?: (url: string, init: any) => Promise<any>, storage?: any }} [over] */
export const rulesReadIo = ({ fetch = (u, i) => globalThis.fetch(u, i), storage = appStorage() } = {}) =>
  realmIo({ fetch: (u, i) => fetch(u, { ...i, signal: readBound() }), storage });

/**
 * False once the player has been sent to the Online door: the boot stops there, nothing joined.
 * @param {URLSearchParams} params
 * @param {{ say: (line: string) => void, exit: () => void, known?: () => boolean, seat?: () => void, io?: () => any,
 *   ask?: (io: any) => Promise<any>, sleep?: (ms: number) => Promise<void>, now?: () => number, rand?: () => number,
 *   storage?: any }} hooks
 * @returns {Promise<boolean>}
 */
export async function realmRulesHeard(params, { say, exit, known = serverTunablesKnown, seat = seatServerTunables, io = rulesReadIo,
  ask = readAccount, sleep = sleepFor, now = Date.now, rand = Math.random, storage = globalThis.sessionStorage }) {
  if (!realmBootAhead(params)) return true;
  const leave = (/** @type {string} */ text) => { setRealmNotice(storage, text); exit(); return false; };
  const until = now() + RULES_WAIT_CEILING_MS;
  let rate = null;
  for (let wait = RULES_WAIT_FIRST_MS; !known(); wait = Math.min(RULES_WAIT_MAX_MS, wait * 2)) {
    const door = io();
    if (!door) return leave(realmRefusalText('signed-out'));
    const answer = await ask(door);
    if (known()) break;
    if (answer && !answer.ok && !ASK_AGAIN.includes(answer.error)) return leave(answer.message || realmRefusalText(answer.error));
    rate = answer?.error === 'rate' ? realmRefusalText('rate') : null;
    const hold = jittered(wait, rand);
    if (now() + hold > until) return leave(rate ?? rulesNotHeardText());
    say(rulesWaitingText());
    await sleep(hold);
  }
  seat();
  return true;
}
