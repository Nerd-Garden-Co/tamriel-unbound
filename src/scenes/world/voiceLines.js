// THE WORLD'S VOICE LINES - every vendored pack's Voice/voice.json globbed at build time (an
// operator-shipped pack, never a player's), its Opus files fetched by URL on first play and decoded by the audio
// engine (WebAudio's decodeAudioData takes Ogg Opus in every shipping browser; no decoder of the port's own).
// (Vite's glob) as scenes/quest/questData.js is; the law it drives is systems/voice/.
import { audio } from '../../systems/audio.js';
import { installVoicePacks } from '../../systems/voice/voicePack.js';
import { createVoiceLines } from '../../systems/voice/voiceLines.js';

// node sees no packs: the glob is Vite's compile-time macro, absent under bare node - and a test's fake window is
// no Vite either, so the build's own env is asked beside it (scenes/localeData.js's guard asks the window alone)
const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;
const manifests = IN_BROWSER ? import.meta.glob('../../../vendor/*/Voice/voice.json', { query: '?raw', import: 'default', eager: true }) : {};
const clips = IN_BROWSER ? import.meta.glob('../../../vendor/*/Voice/*/*.ogg', { query: '?url', import: 'default' }) : {};

export const clipUrlOf = async (row) => {
  const get = clips[`../../../vendor/${row.pack}/Voice/${row.file}`];
  return get ? get() : null;
};

/** The host's voice: `popup(quest, tokens)` beside showPopup, `line(quest, message, text)` for a questline's words,
 *  `text(answer)` for a talk answer, `tick(now)` each frame, `stop()` when the box or the talk closes. */
export function createWorldVoice({ engine = audio } = {}) {
  const index = installVoicePacks(manifests);
  const load = async (row) => {
    const url = await clipUrlOf(row);
    if (!url) return null;
    const r = await fetch(url);
    return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
  };
  return createVoiceLines({ index, engine, load });
}
