// WORLD-HOIST: pure helpers hoisted verbatim out of src/scenes/world.js's bootWorld - chatPrefs (tools/world-hoist.mjs, WORLD.JS TIDY 2).
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { OPT_CHANNELS } from '../../net/chat.js';
import { chatLangRoom } from '../../net/wire.js';
import { getPref } from '../../systems/uiPrefs.js';

  /** CHAT-LANG: the language channel the player chose (`chatLang`), or null for none. */
  const chatLangCode = () => (chatLangRoom(getPref('chatLang')) ? getPref('chatLang') : null);

  /** CHAT-TRADE: has the player joined this channel (`chatTrade`, `chatLfg`) - false for a tab that is not one. */
  const optJoined = (tabId) => (Object.hasOwn(OPT_CHANNELS, tabId) ? getPref(OPT_CHANNELS[tabId].pref) === true : false);

export { chatLangCode, optJoined };
