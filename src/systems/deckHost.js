// THE DECK AS A HOST. Steam Input hands the Deck's own controls to the page as an Xbox 360 pad, so no pad id ever says
// "Deck": the shell says it (app/preload.cjs `deck`, off gamescope's SteamDeck=1) and Steam's own browser says it in its
// user agent. Read once a page - the shell and the agent do not change under a running game.

/** Steam's CEF browser and the Deck's own agent strings; a desktop Chromium on SteamOS says neither. */
export const DECK_UA_RE = /Steam Deck|Valve Steam/i;

/** Pure: is this page running on a Steam Deck. */
export function isDeckHost({ shell = null, ua = '' } = {}) {
  return shell?.deck === true || DECK_UA_RE.test(String(ua ?? ''));
}

let _host;
/** The page's answer, memoised. */
export function deckHost() {
  if (_host === undefined) _host = isDeckHost({ shell: globalThis.daggerShell, ua: globalThis.navigator?.userAgent });
  return _host;
}

/** Tests only: forget the answer. */
export function _resetDeckHost() { _host = undefined; }
