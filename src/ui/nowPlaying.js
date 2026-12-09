// NOWPLAYING : the song sounding, bottom-left, small and neutral. Polled twice a second - the music service
// has many doors that change its song (weather, a door, a quest, a fade) and one read of `current` is the one place they all
// meet, so the label cannot miss a change and the state machine is untouched. Text is written only when it changed.
import { music } from '../systems/music.js';
import { replacementFileName } from '../systems/musicReplacement.js';
import { nowPlayingText } from '../systems/nowPlaying.js';

const PERIOD_MS = 500;

/** Mount the label. `enabled()` is read every tick, so the Settings switch lands at once. Returns { el, tick, dispose }. */
export function mountNowPlaying({ enabled = () => true, source = () => nowPlayingText(music, { replacementFile: replacementFileName }) } = {}) {
  const el = document.createElement('div');
  el.id = 'now-playing';
  el.style.cssText = 'position:fixed;left:calc(8px + env(safe-area-inset-left, 0px));bottom:calc(6px + env(safe-area-inset-bottom, 0px));z-index:9;'
    + 'max-width:min(46vw, 420px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;pointer-events:none;-webkit-user-select:none;user-select:none;'
    + 'font:400 11px/1.3 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.02em;color:#9a9a9a;opacity:.7;text-shadow:0 1px 2px rgba(0,0,0,.8);display:none';
  el.style.display = 'none';
  document.body.appendChild(el);
  let shown = '';
  function tick() {
    const text = enabled() ? source() : '';
    if (text === shown) return;
    shown = text;
    el.textContent = text ? `\u266a ${text}` : '';
    el.style.display = text ? 'block' : 'none';
  }
  tick();
  const id = typeof setInterval === 'function' ? setInterval(tick, PERIOD_MS) : 0;
  return { el, tick, dispose() { if (id) clearInterval(id); el.remove(); } };
}
