// THE VOICE PACK READER - `vendor/<pack>/Voice/voice.json` rows name an Opus file per quest
// message variant (`<quest>/<message>[.<variant>].ogg`) with the sha1 of the text the line was recorded from; the
// game hashes the text it resolves and plays only on a match - a line whose text has since changed is STALE and
// stays muted (the tool marks it the same way), so a player never hears words the screen does not show.
// Operator-shipped content: a pack loads behind the player's `voice` switch and the vendor's own `Enabled` where one
// is declared; players never load packs.
import { getPref } from '../uiPrefs.js';
import { modSettingIfDeclared, isModHeld } from '../modSettings.js';

export const VOICE_PREF = 'voicedQuests';
export const VOICE_FORMAT = 'tuo-voice';
export const VOICE_FORMAT_VERSION = 1;
export const VOICE_ENGINES = Object.freeze(['kokoro', 'xtts', 'omnivoice', 'recorded']);
export const VOICE_VARIANT_MAX = 15;
export const VOICE_DURATION_MAX_MS = 600000;

const QUEST_RE = /^[A-Za-z0-9_$]{2,32}$/;
const MESSAGE_WORD_RE = /^[a-z][A-Za-z0-9_.]{0,31}$/;
const HASH_RE = /^[0-9a-f]{40}$/;

/** sha1 as hex over the UTF-8 of `str` - synchronous, so a popup resolves its line the frame it opens (SubtleCrypto
 *  is async and absent under bare node without a flag). The tool writes the same digest. */
export function sha1Hex(str) {
  const bytes = new TextEncoder().encode(String(str));
  const ml = bytes.length * 8;
  const padded = new Uint8Array((((bytes.length + 9) + 63) >> 6) << 6);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(ml / 0x100000000), false);
  view.setUint32(padded.length - 4, ml >>> 0, false);
  let h0 = 0x67452301, h1 = 0xEFCDAB89, h2 = 0x98BADCFE, h3 = 0x10325476, h4 = 0xC3D2E1F0;
  const w = new Uint32Array(80);
  const rotl = (x, n) => ((x << n) | (x >>> (32 - n))) >>> 0;
  for (let i = 0; i < padded.length; i += 64) {
    for (let j = 0; j < 16; j++) w[j] = view.getUint32(i + j * 4, false);
    for (let j = 16; j < 80; j++) w[j] = rotl(w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16], 1);
    let a = h0, b = h1, c = h2, d = h3, e = h4;
    for (let j = 0; j < 80; j++) {
      let f, k;
      if (j < 20) { f = (b & c) | (~b & d); k = 0x5A827999; } else if (j < 40) { f = b ^ c ^ d; k = 0x6ED9EBA1; } else if (j < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8F1BBCDC; } else { f = b ^ c ^ d; k = 0xCA62C1D6; }
      const t = (rotl(a, 5) + (f >>> 0) + e + k + w[j]) >>> 0;
      e = d; d = c; c = rotl(b, 30); b = a; a = t;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0; h4 = (h4 + e) >>> 0;
  }
  return [h0, h1, h2, h3, h4].map((x) => x.toString(16).padStart(8, '0')).join('');
}

/** THE TEXT A LINE IS HASHED FROM: the message's rows with their whitespace folded and trimmed, blank rows dropped,
 *  joined by newlines - the parchment's column layout and centring are not the words. */
export function voiceTextOf(rows) {
  return (rows ?? []).map((r) => String(r ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
}

export const voiceTextHash = (rows) => sha1Hex(voiceTextOf(rows));

/** Message tokens -> rows, the pairing questBridge.js tokensToRows reads (a text token appends, a formatting token
 *  breaks) - kept here so the reader needs no scene import. */
export function rowsOfTokens(tokens) {
  const rows = [];
  let line = '', sawText = false;
  for (const token of tokens ?? []) {
    if (token.formatting === 'text') { line += token.text; sawText = true; continue; }
    rows.push(line); line = ''; sawText = false;
  }
  if (sawText) rows.push(line);
  return rows;
}

export const voiceKey = (quest, message, variant) => `${quest}|${message}|${variant}`;

/** The file the contract names for a row: `<quest>/<message>.ogg` for variant 0, `<quest>/<message>.<variant>.ogg` otherwise (variant 0 may write either). */
export const voiceFileOf = (quest, message, variant) => `${quest}/${message}${variant > 0 ? `.${variant}` : ''}.ogg`;
const voiceFilesOf = (quest, message, variant) => (variant === 0 ? [voiceFileOf(quest, message, 0), `${quest}/${message}.0.ogg`] : [voiceFileOf(quest, message, variant)]);

const isWord = (v, max = 240) => typeof v === 'string' && v.length > 0 && v.length <= max;

/** One manifest read: the rows that hold, each with `pack`, and every refusal with its row number. A bad row is
 *  refused alone - the rest of the pack still speaks; a bad header refuses the file. */
export function readVoiceManifest(source, { pack = 'pack' } = {}) {
  const problems = [];
  let doc = source;
  if (typeof source === 'string') {
    try { doc = JSON.parse(source); } catch (e) { return { rows: [], problems: [`${pack}: voice.json is not JSON (${e.message})`] }; }
  }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return { rows: [], problems: [`${pack}: voice.json is not an object`] };
  if (doc.format !== VOICE_FORMAT) problems.push(`${pack}: format must be "${VOICE_FORMAT}"`);
  if (doc.version !== VOICE_FORMAT_VERSION) problems.push(`${pack}: version must be ${VOICE_FORMAT_VERSION}`);
  if (!Array.isArray(doc.rows)) problems.push(`${pack}: rows must be an array`);
  if (problems.length) return { rows: [], problems };
  const rows = [];
  const seen = new Set();
  doc.rows.forEach((r, i) => {
    const at = `${pack} row ${i}`;
    const bad = [];
    if (!r || typeof r !== 'object') { problems.push(`${at}: not an object`); return; }
    if (!isWord(r.quest, 32) || !QUEST_RE.test(r.quest)) bad.push('quest');
    const message = Number.isInteger(r.message) && r.message >= 0 ? r.message : (isWord(r.message, 32) && MESSAGE_WORD_RE.test(r.message) ? r.message : null);
    if (message === null) bad.push('message');
    const variant = r.variant === undefined ? 0 : r.variant;
    if (!Number.isInteger(variant) || variant < 0 || variant > VOICE_VARIANT_MAX) bad.push('variant');
    if (!isWord(r.file, 160) || r.file.includes('..') || !r.file.endsWith('.ogg')) bad.push('file');
    else if (!bad.length && !voiceFilesOf(r.quest, message, variant).includes(r.file)) bad.push('file (not <quest>/<message>[.<variant>].ogg)');
    if (!isWord(r.textHash, 40) || !HASH_RE.test(r.textHash)) bad.push('textHash');
    if (!Number.isInteger(r.durationMs) || r.durationMs < 1 || r.durationMs > VOICE_DURATION_MAX_MS) bad.push('durationMs');
    const engine = r.engine === undefined ? 'recorded' : r.engine;
    if (!VOICE_ENGINES.includes(engine)) bad.push('engine');
    for (const k of ['speaker', 'voiceId', 'licence', 'authoredAt']) if (r[k] !== undefined && !isWord(r[k], 240)) bad.push(k);
    if (bad.length) { problems.push(`${at}: ${bad.join(', ')}`); return; }
    const key = voiceKey(r.quest, message, variant);
    if (seen.has(key)) { problems.push(`${at}: duplicate of ${key}`); return; }
    seen.add(key);
    rows.push(Object.freeze({
      pack, key, quest: r.quest, message, variant, file: r.file, textHash: r.textHash, durationMs: r.durationMs, engine,
      speaker: r.speaker ?? null, voiceId: r.voiceId ?? null, licence: r.licence ?? null, authoredAt: r.authoredAt ?? null,
    }));
  });
  return { rows, problems };
}

/** Every pack's rows, keyed three ways; a key two packs both voice goes to the first (pack name order), warned. */
export class VoiceIndex {
  constructor() { this.rows = new Map(); this.byQuest = new Map(); this.byHash = new Map(); this.problems = []; }
  get size() { return this.rows.size; }
  add(rows) {
    for (const row of rows) {
      if (this.rows.has(row.key)) { this.problems.push(`${row.pack}: ${row.key} already voiced by ${this.rows.get(row.key).pack}`); continue; }
      this.rows.set(row.key, row);
      if (!this.byQuest.has(row.quest)) this.byQuest.set(row.quest, []);
      this.byQuest.get(row.quest).push(row);
      if (!this.byHash.has(row.textHash)) this.byHash.set(row.textHash, []);
      this.byHash.get(row.textHash).push(row);
    }
    return this;
  }
  rowsFor(quest, message = null) {
    const rows = this.byQuest.get(quest) ?? [];
    return message === null ? rows : rows.filter((r) => String(r.message) === String(message));
  }
  rowsForHash(hash) { return this.byHash.get(hash) ?? []; }
  row(quest, message, variant = 0) { return this.rows.get(voiceKey(quest, message, variant)) ?? null; }
}

/** The glob's paths grouped by pack: `.../vendor/<pack>/Voice/voice.json` -> `{ pack, path }`, pack name order. */
export function groupVoiceManifests(paths) {
  const out = [];
  for (const path of Object.keys(paths ?? {})) {
    const m = /\/vendor\/([^/]+)\/Voice\/voice\.json$/.exec(path.replace(/\\/g, '/'));
    if (m) out.push({ pack: m[1], path });
  }
  return out.sort((a, b) => (a.pack < b.pack ? -1 : a.pack > b.pack ? 1 : 0));
}

/** A pack speaks while the player's `voice` is on, the vendor is not held and its `Enabled` (where declared) is not off. */
export const voicePackOn = (pack) => !!getPref(VOICE_PREF) && !isModHeld(pack) && modSettingIfDeclared(pack, 'Enabled') !== false;

/** Every manifest the loader globbed (path -> text) into one index, each pack behind `on(pack)`. */
export function installVoicePacks(files, { on = voicePackOn, warn = (m) => console.warn(m) } = {}) {
  const index = new VoiceIndex();
  for (const { pack, path } of groupVoiceManifests(files)) {
    if (!on(pack)) continue;
    const { rows, problems } = readVoiceManifest(files[path], { pack });
    index.add(rows);
    for (const p of problems) { index.problems.push(p); warn(`voice: ${p}`); }
  }
  for (const p of index.problems.filter((x) => x.includes('already voiced'))) warn(`voice: ${p}`);
  return index;
}

/** THE PICK over a popup's text. `candidates` are the quest's messages the rows name, each variant as the game
 *  resolves it now: `{ message, variant, chunks, full, raw }` (`chunks` the boxes a long message is cut into, `full`
 *  the whole, `raw` with macros left marked). The popup's text finds its message and variant by the chunk it is;
 *  the row for that variant plays when its hash is the full text's (expanded) or the raw's (marked) - else STALE.
 *  No row for the variant the roll chose, or no candidate carrying the text: nothing (the text stands alone). */
export function pickLine(rows, candidates, text) {
  const t = voiceTextOf(String(text ?? '').split('\n'));
  for (const c of candidates ?? []) {
    const chunk = (c.chunks ?? []).findIndex((x) => voiceTextOf(String(x).split('\n')) === t);
    if (chunk < 0) continue;
    const row = rows.find((r) => String(r.message) === String(c.message) && r.variant === c.variant) ?? null;
    if (!row) return { kind: 'none', row: null, chunk, message: c.message, variant: c.variant };
    const fresh = row.textHash === sha1Hex(voiceTextOf(String(c.full ?? '').split('\n'))) || row.textHash === sha1Hex(voiceTextOf(String(c.raw ?? '').split('\n')));
    return { kind: fresh ? 'play' : 'stale', row, chunk, message: c.message, variant: c.variant };
  }
  return { kind: 'none', row: null, chunk: -1, message: null, variant: null };
}

/** THE PICK over one text the game shows whole (a questline's lead, a talk answer): the row whose hash is the text's
 *  plays; rows that exist and none match are STALE; no rows, nothing. */
export function pickText(rows, text) {
  const hash = sha1Hex(voiceTextOf(String(text ?? '').split('\n')));
  const row = (rows ?? []).find((r) => r.textHash === hash) ?? null;
  if (row) return { kind: 'play', row, chunk: 0, message: row.message, variant: row.variant };
  return { kind: rows?.length ? 'stale' : 'none', row: rows?.[0] ?? null, chunk: 0, message: rows?.[0]?.message ?? null, variant: rows?.[0]?.variant ?? null };
}
