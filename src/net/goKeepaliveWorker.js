// @ts-check
// The Go session's still-input clock (goKeepalive.js keepEvery), off the page: a page hidden for five minutes wakes its
// own timers once a minute, and the partition drops a socket that hears no input for 30 s. One message in, the beat in
// ms; 'tick' out on every beat, until the page terminates this worker. The page builds and sends the frame.
/** @type {ReturnType<typeof setInterval> | null} */
let beat = null;
globalThis.onmessage = (ev) => {
  if (beat !== null) clearInterval(beat);
  const ms = Number(ev.data);
  beat = Number.isFinite(ms) && ms > 0 ? setInterval(() => globalThis.postMessage('tick'), ms) : null;
};
