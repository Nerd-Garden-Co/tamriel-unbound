// The cue log shadows the engine's play methods while it is on, so systems/audio.js needs no change for it.
// Each cue carries its frame number so the offline lane can rebuild the mix from the log.

import { fail } from './errors.js';

const CUE_METHODS = Object.freeze(['playOneShot', 'playOneShotId', 'loop', 'setLoop', 'setBed']);
const toBase64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return globalThis.btoa(s); };

export function createAudio(ctx) {
  const engine = ctx.host.audio;
  const cues = [];
  let logging = false, tap = null;
  const cueOn = () => {
    if (logging || !engine) return;
    for (const m of CUE_METHODS) {
      const proto = Object.getPrototypeOf(engine)[m];
      if (typeof proto !== 'function') continue;
      engine[m] = function (...a) {
        const cue = { frame: ctx.clock.frame(), cue: m, args: a.map((x) => (typeof x === 'object' && x !== null ? (Array.isArray(x) ? x : { ...x }) : x)) };
        cues.push(cue); ctx.emit('cue', { cue: m, args: cue.args });
        return proto.apply(this, a);
      };
    }
    logging = true;
  };
  const cueOff = () => { if (!logging) return; for (const m of CUE_METHODS) delete engine[m]; logging = false; };
  const tapOn = () => {
    if (tap) return;
    const master = engine?._out?.();
    if (!master || !engine.ctx) fail('E_STATE', 'no audio context yet', { fix: 'the context is minted on the first sound; step a few frames or play one' });
    const dest = engine.ctx.createMediaStreamDestination();
    master.connect(dest);
    const chunks = [];
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find((t) => globalThis.MediaRecorder?.isTypeSupported?.(t)) ?? '';
    const rec = new globalThis.MediaRecorder(dest.stream, mime ? { mimeType: mime } : undefined);
    rec.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
    rec.start(250);
    tap = { dest, rec, chunks, mime: rec.mimeType || mime, startedFrame: ctx.clock.frame() };
  };
  const tapOff = async () => {
    if (!tap) return { tapping: false };
    const t = tap; tap = null;
    const done = new Promise((res) => { t.rec.onstop = res; });
    t.rec.stop();
    await done;
    try { engine._out()?.disconnect(t.dest); } catch { /* the bus may have been re-minted */ }
    const blob = new Blob(t.chunks, { type: t.mime });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return { tapping: false, mime: t.mime, bytes: bytes.length, data: toBase64(bytes), startedFrame: t.startedFrame, stoppedFrame: ctx.clock.frame() };
  };
  return {
    cues,
    commands: {
      'audio.tap': ({ on }) => { if (on) { tapOn(); return { tapping: true }; } return tapOff(); },
      'audio.cues': ({ mode }) => {
        if (mode === 'on') cueOn(); else if (mode === 'off') cueOff(); else if (mode === 'clear') cues.length = 0;
        return { cues: mode === 'read' || mode === 'off' ? [...cues] : [], logging, count: cues.length };
      },
      'audio.mute': ({ on }) => { engine?.holdMix?.(on); return { muted: !!engine?.mixHeld }; },
      'audio.status': () => ({ tapping: !!tap, cues: cues.length, logging, context: engine?.ctx?.state ?? null, muted: !!engine?.mixHeld }),
    },
  };
}
