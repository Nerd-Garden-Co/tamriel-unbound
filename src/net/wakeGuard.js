// @ts-check
// RESUME: A SLEEP READ OFF THE FRAME CLOCK. A Steam Deck put to sleep freezes the whole game; a tab hidden draws no
// frame. Neither fires an event the page can trust on the way back (gamescope hides nothing), but both leave a hole in
// the animation-frame stamps, and that hole is the sleep's length. Past WAKE_GAP_MS the server has already dropped the
// seat (the Go partition after 30 s of silence, net/goKeepalive.js; the relay's silence law not long after), so the
// socket the page still holds is dead or soon refused: the session is told to drop it and reconnect now, instead of
// posing into it until the kernel gives up on the line. A shorter gap is a hitch or a short sleep and costs nothing.
// F9: a long hole is a wake only if the page was hidden in it or the wall clock outran the frame clock (a suspend), never a synchronous hitch.

/** A frame gap at or past this is a sleep. */
export const WAKE_GAP_MS = 30_000;
/** The wall clock ahead of the frame clock by more than this over one gap is a suspend, ms (past timer jitter). */
export const SUSPEND_SLACK_MS = 1_000;

/** The guard: `frame(now)` with every animation-frame stamp answers the gap in ms when it reads as a sleep, else 0.
 *  The first stamp is never a sleep. `wall` is the wall clock; `doc` the page whose visibility is watched. */
export function createWakeGuard({ gapMs = WAKE_GAP_MS, wall = () => Date.now(), doc = globalThis.document } = {}) {
  let last = null, lastWall = 0, sawHidden = false;
  const hiddenNow = () => doc?.visibilityState === 'hidden';
  doc?.addEventListener?.('visibilitychange', () => { if (hiddenNow()) sawHidden = true; });
  return {
    frame(now) {
      const w = wall();
      const gap = last != null && now > last ? now - last : 0;
      const wallGap = last != null ? w - lastWall : 0;
      const hidden = sawHidden || hiddenNow();
      last = now; lastWall = w; sawHidden = false;
      const hole = Math.max(gap, wallGap);   // a suspend may leave the frame clock's hole short and the wall's whole
      if (hole < gapMs) return 0;
      return hidden || wallGap > gap + SUSPEND_SLACK_MS ? hole : 0;
    },
  };
}

/** Wake every session that has a `wake()` - the presence session and the chat links; a null slot is skipped. Answers
 *  how many dropped a socket. */
export function wakeSessions(sessions) {
  let n = 0;
  for (const s of sessions ?? []) { if (s && typeof s.wake === 'function' && s.wake()) n++; }
  return n;
}
