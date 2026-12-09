// @ts-check
// SEC-SERVER: which relay a `?server=` link may name. The relay a session dials is handed the player's signed token and peer
// secret in its hello, so a link from a stranger may only name a host the player already trusts.
// and only on the `dev` and `qa` channels - a ptr or prod build plays on the hosts baked into it.
import { BUILT_CHANNEL, serverOverrideAllowed } from './builtServices.js';

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/** The lower-case host of a ws: or wss: URL, or null. @param {unknown} url */
export const relayHostOf = (url) => {
  try { const u = new URL(String(url)); return u.protocol === 'ws:' || u.protocol === 'wss:' ? u.host.toLowerCase() : null; } catch { return null; }
};

/** The page's own host, lower case, or null outside a browser. */
const pageHost = () => (typeof globalThis.location?.host === 'string' && globalThis.location.host ? globalThis.location.host.toLowerCase() : null);

/**
 * The asked relay when its host is trusted - the default's, the one saved in the menu, the page's own or this machine - else null.
 * @param {unknown} asked the query's `server` @param {unknown} saved the menu's saved relay @param {unknown} fallback the default relay
 * @param {string | null} [page] the page's host (the site that served this page is trusted)
 * @param {string} [channel] the build's channel (builtServices.js) - `ptr` and `prod` honour no link at all
 * @returns {string | null}
 */
export function trustedServerParam(asked, saved, fallback, page = pageHost(), channel = BUILT_CHANNEL) {
  if (!serverOverrideAllowed(channel)) return null;
  if (typeof asked !== 'string' || !asked) return null;
  const host = relayHostOf(asked);
  if (!host) return null;
  if (LOCAL.test(host) || host === relayHostOf(saved) || host === relayHostOf(fallback) || (page && host === page)) return asked;
  return null;
}
