// The worker for a circle's made level: building the halls' mesh and collider tens of milliseconds must never land in
// one frame. It imports only pure modules, because a worker has no DOM.

import { egCircleBuild, egCirclePartsTransfers } from './egCircleParts.js';

globalThis.onmessage = (ev) => {
  const m = ev.data ?? {};
  if (m.t !== 'build') return;
  try {
    const parts = egCircleBuild(m);
    globalThis.postMessage({ t: 'built', id: m.id, parts }, egCirclePartsTransfers(parts));
  } catch (e) {
    globalThis.postMessage({ t: 'error', id: m.id, message: String(e?.message ?? e) });
  }
};