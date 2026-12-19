// @ts-check
// THE MAINTENANCE BANNER AND THE "REALM IS DOWN" SCREEN: the face of net/restartNotice.js's countdown. A persistent DOM
// strip at the top of the screen (over the world, the interiors, the dungeons, the maps and the menus alike: one fixed node
// on the page, never a scene's own draw) while a restart notice is live, and a full-screen card once the realm has closed
// the session. Both are pointer-transparent: they never take a click or a key from the game. The look is the update
// notice's and the now-playing label's: the enhanced kit's ink, bone and brass, system fonts for both skins.
import { t } from '../systems/textManager.js';
import { clockText } from '../net/restartNotice.js';

/** @typedef {{active: boolean, etaMs: number|null, remainingMs: number, tone: 'calm'|'amber'|'red', message: string, calledOff: boolean}} RestartState */

/** The strip's words for a countdown state, or null when nothing shows. @param {RestartState} st */
export function bannerView(st) {
  if (st.calledOff) return { tone: 'ok', head: t('net.restart.calledOff', 'The realm restart is called off.'), sub: '' };
  if (!st.active) return null;
  const done = st.remainingMs <= 0;
  const head = done
    ? t('net.restart.now', 'Server maintenance is starting now')
    : t('net.restart.head', 'Server maintenance in {time}', { time: clockText(st.remainingMs) });
  const message = st.message ? ` - ${st.message}` : '';
  const sub = done || st.tone === 'red' ? t('net.restart.saving', 'Saving your progress - stay somewhere safe.')
    : st.tone === 'amber' ? t('net.restart.amber', 'Find a safe place now. Your progress is being saved.')
      : t('net.restart.calm', 'Find a safe place. Your progress is saved as you play.');
  return { tone: st.tone, head: head + message, sub };
}

/** The down card's rows. @param {{position?: number|null, etaS?: number|null}|null} q */
export function downView(q) {
  const rows = [
    t('net.restart.downTitle', 'The realm is down for maintenance'),
    t('net.restart.downBody', 'Your progress is saved. Reconnecting automatically...'),
  ];
  if (q?.position != null) rows.push(t('net.release.position', 'Your place in line: {n}', { n: q.position }));
  if (q?.etaS != null) rows.push(t('net.release.eta', 'About {s} seconds', { s: Math.round(q.etaS) }));
  return rows;
}

const TONES = {
  calm: 'background:#171b21;border-color:#c08a3e;color:#e9e4d9',
  amber: 'background:#4a3208;border-color:#e0a030;color:#ffe2a0',
  red: 'background:#6b120c;border-color:#e0342a;color:#ffe9e5',
  ok: 'background:#173a2a;border-color:#4e7f72;color:#dff3e8',
};

/** @type {any} */
let mounted = null;

/**
 * Mount the strip and the card once on the page (a second call only swaps the reads). `isOpen()` says whether the online
 * session is up; the strip is redrawn once a second off `countdown`. Returns { tick, showDown, hideDown, dispose, banner, card }.
 * @param {{ countdown: ReturnType<typeof import('../net/restartNotice.js').createRestartCountdown>, isOpen?: () => boolean, doc?: Document }} o
 */
export function mountRestartBanner({ countdown, isOpen = () => false, doc = globalThis.document }) {
  if (mounted && mounted.countdown === countdown) { mounted.isOpen = isOpen; return mounted; }
  mounted?.dispose();
  const banner = doc.createElement('div');
  banner.id = 'restart-banner';
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');
  const base = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(6px + env(safe-area-inset-top, 0px));z-index:45;max-width:min(92vw, 760px);box-sizing:border-box;'
    + 'padding:6px 16px;border:2px solid;border-radius:6px;text-align:center;pointer-events:none;-webkit-user-select:none;user-select:none;'
    + 'font:600 15px/1.35 "Barlow Semi Condensed",ui-monospace,Menlo,Consolas,monospace;letter-spacing:.02em;text-shadow:0 1px 2px rgba(0,0,0,.8);box-shadow:0 2px 10px rgba(0,0,0,.6);display:none;';
  banner.style.cssText = base;
  const head = doc.createElement('div'); const sub = doc.createElement('div');
  sub.style.cssText = 'font-weight:400;font-size:13px;opacity:.9';
  banner.appendChild(head); banner.appendChild(sub);
  const card = doc.createElement('div');
  card.id = 'realm-down';
  card.setAttribute('role', 'alert');
  card.style.cssText = 'position:fixed;inset:0;z-index:46;display:none;align-items:center;justify-content:center;flex-direction:column;gap:10px;pointer-events:none;'
    + 'background:rgba(8,9,12,.82);color:#e9e4d9;text-align:center;padding:24px;box-sizing:border-box;font:400 18px/1.4 "Barlow Semi Condensed",ui-monospace,Menlo,Consolas,monospace;text-shadow:0 1px 2px #000';
  doc.body.appendChild(banner); doc.body.appendChild(card);

  let down = false; let downQ = null; let shownKey = ''; let cardKey = '';
  const self = {
    countdown, banner, card, isOpen,
    showDown(/** @type {any} */ q = null) { down = true; downQ = q ?? downQ; self.tick(false); },
    hideDown() { down = false; downQ = null; self.tick(false); },
    get isDown() { return down; },
    /** @param {boolean} [count] run the countdown's own tick (checkpoints) - the interval does, a redraw alone does not */
    tick(count = true) {
      const st = count ? countdown.tick() : countdown.state;
      if (down && self.isOpen()) { down = false; downQ = null; countdown.clear(); }   // the realm answered: the card and the strip are over
      else if (!down && st.active && st.remainingMs <= 0 && !self.isOpen()) down = true;   // the drop came before any word of it
      const view = down ? null : bannerView(countdown.state);
      const key = view ? `${view.tone}|${view.head}|${view.sub}` : '';
      if (key !== shownKey) {
        shownKey = key;
        if (view) { head.textContent = view.head; sub.textContent = view.sub; sub.style.display = view.sub ? 'block' : 'none'; banner.style.cssText = base + TONES[view.tone] + ';display:block'; } else banner.style.display = 'none';
      }
      const ckey = down ? downView(downQ).join('|') : '';
      if (ckey !== cardKey) {
        cardKey = ckey;
        if (down) {
          card.textContent = '';
          downView(downQ).forEach((text, i) => { const r = doc.createElement('div'); r.textContent = text; if (i === 0) r.style.cssText = 'font-size:26px;font-weight:700;color:#e0a030'; card.appendChild(r); });
          card.style.display = 'flex';
        } else card.style.display = 'none';
      }
    },
    dispose() { if (id) clearInterval(id); banner.remove(); card.remove(); if (mounted === self) mounted = null; },
  };
  const id = typeof setInterval === 'function' ? setInterval(() => self.tick(), 1000) : 0;
  mounted = /** @type {any} */ (self);
  self.tick();
  return self;
}
