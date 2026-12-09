// THE PLAY LAW - one voice line at a time; a new popup (or line, or answer) stops the one
// playing before its own starts; a message cut into several boxes keeps its line across them; the subtitle (the
// box, the strip) outlives the audio by a pad read off the manifest's durationMs; the `voice` switch silences
// everything and a line without audio, a stale line or a clip that will not decode leaves the text standing alone.
import { chunkMessageTokens } from '../quest/quest.js';
import { getPref } from '../uiPrefs.js';
import { pickLine, pickText, rowsOfTokens, sha1Hex, voiceTextOf, VOICE_PREF } from './voicePack.js';

export const VOICE_SUBTITLE_PAD_MS = 250;   // the subtitle holds this long past the audio's end
export const VOICE_LINE_MAX_MS = 60000;     // a manifest's durationMs is believed up to this
export const VOICE_GAIN = 1;                // the line's own gain; the SoundVolume bus scales it as every sound

const defaultNow = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** The quest's messages the rows name, every variant resolved as the game resolves it now (the chunks a box shows,
 *  the whole, the whole with macros left marked) - what pickLine reads. */
export function popupCandidates(quest, rows) {
  const out = [];
  const seen = new Set();
  for (const row of rows) {
    if (seen.has(row.message)) continue;
    seen.add(row.message);
    const message = Number.isInteger(row.message) ? quest.getMessage?.(row.message) : null;
    if (!message) continue;
    for (let variant = 0; variant < message.variantCount; variant++) {
      const tokens = message.getTextTokensByVariant(variant, true);
      out.push({
        message: row.message, variant,
        chunks: chunkMessageTokens(tokens).map((c) => voiceTextOf(rowsOfTokens(c))),
        full: voiceTextOf(rowsOfTokens(tokens)),
        raw: voiceTextOf(rowsOfTokens(message.getTextTokensByVariant(variant, false))),
      });
    }
  }
  return out;
}

/** `engine`: `registerSound(key, bytes) -> Promise<bool>` and `source() -> { playOneShot(key), stop() }` (systems/audio.js
 *  AudioEngine's); `load(row) -> Promise<bytes|null>` the host's fetch of the pack's file; `voiceOn` the switch. */
export function createVoiceLines({ index, engine, load, now = defaultNow, voiceOn = () => !!getPref(VOICE_PREF), gain = VOICE_GAIN } = {}) {
  const ready = new Set();
  const broken = new Set();
  let source = null;
  let current = null;
  let gen = 0;
  const clipKey = (row) => `voice:${row.pack}/${row.file}`;
  const stop = () => {
    gen++;
    if (source?.isPlaying) source.stop();
    current = null;
  };
  const begin = (row, chunk, outcome) => {
    stop();
    const mine = gen;
    const line = { row, chunk, startedAt: null, until: null, speaker: row.speaker, pending: true };
    current = line;
    const play = () => {
      if (gen !== mine || current !== line) return false;
      source ??= engine.source();
      source.volume = gain;
      const seconds = source.playOneShot(clipKey(row));
      if (seconds === undefined) { broken.add(row.key); current = null; return false; }
      line.pending = false;
      line.startedAt = now();
      line.until = line.startedAt + Math.min(VOICE_LINE_MAX_MS, Math.max(1, row.durationMs | 0)) + VOICE_SUBTITLE_PAD_MS;
      return true;
    };
    if (ready.has(row.key)) { outcome.started = Promise.resolve(play()); return; }
    if (broken.has(row.key) || typeof load !== 'function') { current = null; outcome.started = Promise.resolve(false); return; }
    outcome.started = Promise.resolve()
      .then(() => load(row))
      .then((bytes) => (bytes ? engine.registerSound(clipKey(row), bytes) : false))
      .then((ok) => { if (!ok) { broken.add(row.key); if (current === line) current = null; return false; } ready.add(row.key); return play(); })
      .catch(() => { broken.add(row.key); if (current === line) current = null; return false; });
  };
  const settle = (picked) => {
    const outcome = { ...picked, played: false, started: Promise.resolve(false) };
    if (!voiceOn()) { stop(); return { ...outcome, kind: 'off' }; }
    if (picked.kind !== 'play') { stop(); return outcome; }
    if (current && current.row.key === picked.row.key && picked.chunk > 0) return { ...outcome, kind: 'continues', played: true, started: Promise.resolve(true) };
    begin(picked.row, picked.chunk, outcome);
    outcome.played = true;
    return outcome;
  };
  return {
    /** A quest popup: the box's tokens as the machine hands them (chunked, expanded). */
    popup(quest, tokens) {
      const rows = index.rowsFor(quest?.questName);
      if (!rows.length) return settle({ kind: 'none', row: null, chunk: -1, message: null, variant: null });
      return settle(pickLine(rows, popupCandidates(quest, rows), voiceTextOf(rowsOfTokens(tokens))));
    },
    /** One text shown whole under a (quest, message) key - a questline's lead/giver/title/step, an ask. */
    line(quest, message, text) { return settle(pickText(index.rowsFor(quest, message), text)); },
    /** A text with no key of its own (a talk answer): the row whose hash is the text's. */
    text(text) { return settle(pickText(index.rowsForHash(sha1Hex(voiceTextOf(String(text ?? '').split('\n')))), text)); },
    stop,
    /** The frame's clock: the subtitle ends at `until`. */
    tick(t = now()) { if (current && current.until !== null && t >= current.until) current = null; return current; },
    current: () => current,
    isPlaying: () => !!current && !current.pending,
  };
}
