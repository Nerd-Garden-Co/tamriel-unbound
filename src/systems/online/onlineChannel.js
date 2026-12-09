// @ts-check
// AN ONLINE BOOT NEEDS A RELEASE CHANNEL. A build that names none (net/builtServices.js BUILT_CHANNEL null) used to read
// as `dev`, the channel whose link doors trust a stranger's host, so a pipeline that lost its env line would have shipped
// a build that hands a player's token to any `?server=`. vite.config.js refuses to make such a build; this is the
// runtime half, for one made around it: main.js asks here before the world boots, ahead of the realm join and every
// dial, and the page goes back to the Online door, which says why. Offline play is untouched.
import { BUILT_CHANNEL } from '../../net/builtServices.js';
import { setRealmNotice } from '../realmSaves.js';
import { BOOT_DOOR_KEYS, publishBootParams } from './onlineLane.js';

/** The refusal's name. */
export const ONLINE_NO_CHANNEL = 'no-channel';
/** What the Online door says for it (ui/enhanced/enhancedMenu.js reads the realm notice). */
export const ONLINE_NO_CHANNEL_TEXT = 'This copy of the game was built without a release channel, so it plays offline only.';

/**
 * Refuses an online boot from a build with no channel: the Online door's notice is written and the page goes to the
 * front door with every door key the menu decides (and the world host's scene door) gone. Answers the refusal's name,
 * or null when the boot goes on - offline, or a channel named.
 * @param {URLSearchParams} params the boot's params
 * @param {{ channel?: string | null, storage?: any, location?: any }} [io]
 * @returns {string | null}
 */
export function refuseChannellessOnline(params, { channel = BUILT_CHANNEL, storage = globalThis.sessionStorage, location = globalThis.location } = {}) {
  if (!params?.has?.('online') || channel) return null;
  setRealmNotice(storage, ONLINE_NO_CHANNEL_TEXT);
  for (const k of [...BOOT_DOOR_KEYS, 'world']) params.delete(k);
  location?.replace?.(`${location.pathname ?? ''}${publishBootParams(params, { history: null, location: null })}`);
  return ONLINE_NO_CHANNEL;
}
