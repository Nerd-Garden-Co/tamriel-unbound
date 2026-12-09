// @ts-check
// REGION BOSSES B2: THE REGION BOSSES' HERALD - what the hub posts to the world events' Discord channel: a kill (who
// felled which boss where) and a boss standing again after its 7 h; no role pinged on either (owner Q7). The hub keeps
// what it owes (`rbherald` - a bounded list, each entry once by its moment) and posts off its alarm, the gate's law:
// a post Discord did not take is tried again HERALD_RETRY_MS on, and one no longer news (HERALD_FELL_KEEP_MS past its
// moment) is let go. Pure; the relay's (it imports rbLaw.js and gateHerald.js, both in the bundle).
import { heraldName, heraldList, heraldStamp, HERALD_FELL_KEEP_MS } from '../gate/gateHerald.js';
import { rbRegionName, RB_TOP_MAX } from './rbLaw.js';

/** The most posts the hub holds owed at once (two a region could fall in one sweep; the oldest go first). */
export const RB_HERALD_OWE_MAX = 16;
/** @typedef {{ kind: 'fell'|'stands', g: number, s: 'a'|'b', at: number, title: string, top?: string[], n?: number, nextAt?: number }} RbHeraldEntry */

/** THE KILL'S POST: the boss fallen, where, by whom, and when it returns. Pings nobody. */
export function rbFellPost({ region, title, top = [], n = 0, nextAt = 0 }) {
  const names = (Array.isArray(top) ? top : []).slice(0, RB_TOP_MAX).map(heraldName).filter(Boolean);
  const others = Number.isSafeInteger(n) ? Math.max(0, n - names.length) : 0;
  const by = names.length ? `, struck down by ${heraldList([...names, ...(others ? [`${others} other${others === 1 ? '' : 's'}`] : [])])}` : '';
  const back = nextAt > 0 ? ` It stands again ${heraldStamp(nextAt, 'R')} (${heraldStamp(nextAt, 't')}).` : '';
  return { content: `**${heraldName(title)} has fallen** in ${heraldName(rbRegionName(region))}${by}.${back}`, allowed_mentions: { parse: [] } };
}
/** THE STAND'S POST: a boss stands again. Pings nobody. */
export function rbStandsPost({ region, title }) {
  return { content: `**${heraldName(title)} stands again** in ${heraldName(rbRegionName(region))}.`, allowed_mentions: { parse: [] } };
}
/** The post an owed entry makes. @param {RbHeraldEntry} e */
export const rbHeraldPost = (e) => (e.kind === 'fell' ? rbFellPost({ region: e.g, title: e.title, top: e.top, n: e.n, nextAt: e.nextAt }) : rbStandsPost({ region: e.g, title: e.title }));
/** Is an entry still news at `now`? */
export const rbHeraldLive = (e, now) => Number.isSafeInteger(e?.at) && now < e.at + HERALD_FELL_KEEP_MS;
/** The hub's owed list read back from storage - entries alone, bounded. @returns {RbHeraldEntry[]} */
export function readRbHeraldOwed(v) {
  const list = Array.isArray(v) ? v : [];
  return list.filter((e) => e && typeof e === 'object' && (e.kind === 'fell' || e.kind === 'stands') && Number.isSafeInteger(e.g) && (e.s === 'a' || e.s === 'b') && Number.isSafeInteger(e.at) && typeof e.title === 'string').slice(-RB_HERALD_OWE_MAX);
}
/** One more owed, unless the same moment is held already; the oldest go first past the bound. */
export function rbHeraldOwe(owed, e) {
  if (owed.some((o) => o.kind === e.kind && o.g === e.g && o.s === e.s && o.at === e.at)) return owed;
  return [...owed, e].slice(-RB_HERALD_OWE_MAX);
}
