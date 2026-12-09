// the emitter HOST over MB-0's sprite-emitter table (spriteSounds.js) - MasterRoshiHEHE's
// Sprite Sound Framework hangs a positional source on every placed billboard whose texture record has a clip, so a
// forge hammers, a corpse pile buzzes and a bell rings where its flat stands; DIAAMM2.0 Part 3 (vendor/sprite-sounds)
// is the playlist. The hosts hand the placed flats (archive, record, pos) as they hand animalAmbience.js its animals;
// this pass, at the classic cadence, keeps one looping source alive for every matching flat in earshot and lets it go
// (a fade, not a cut) once the player has walked past. A record's `-<tune>` clips (the table refuses them: only one
// clip a key stands there) are its pool, drawn at random when the envelope says `randomize`.
import { CLASSIC_UPDATE_INTERVAL } from '../characters/weaponStates.js';
import { spriteKeyOf, spriteSoundKey, spriteSoundTable, spriteEnvelope, ANIMAL_CALLS } from './spriteSounds.js';
import { packSoundFiles } from './packDoors.js';
import { PACK_VENDORS, modSetting, isModHeld } from './modSettings.js';

export const EMITTER_SCAN_INTERVAL = CLASSIC_UPDATE_INTERVAL;
/** A source let go only past this many times its maxDistance - a player at the edge must not switch it on and off. */
export const EMITTER_RELEASE = 1.5;
/** A fading source's tail (seconds). */
export const EMITTER_FADE_S = 0.6;
/** A non-looping clip with `randomize` waits 0..this (seconds) before it sounds again. */
export const EMITTER_RANDOM_WAIT_S = 8;
export const spriteClipKey = (rel) => `sprite:${rel}`;

/** The record a refused `SpriteSounds/<archive>_<record>-<tune>.wav|ogg` belongs to, or null. */
export function poolKeyOf(rel) {
  const m = /^SpriteSounds\/(\d+)_(\d+)-[^/]+\.(wav|ogg)$/i.exec(rel);
  return m ? spriteKeyOf(Number(m[1]), Number(m[2])) : null;
}

/** The table's sounds with their pools: `Map key -> { ...sound, pool: [rel] }`, the pool the plain clip and every
 *  `-<tune>` clip of the key in name order; a pool clip of a key without an envelope is left refused. */
export function spritePools(table) {
  const out = new Map();
  for (const [key, s] of table.sounds) out.set(key, { ...s, pool: [s.clip] });
  for (const rel of [...table.refused].sort()) {
    const key = poolKeyOf(rel);
    const s = key ? out.get(key) : null;
    if (s) s.pool.push(rel);
  }
  return out;
}

/** THE HAND PLACER. A Raven Wright record (`vendor/sprite-sounds/rw-palette.json`'s `record`:
 *  `{ placed_by: 'rw', emitter: 'sprite-sounds.<archive>_<record>' | '<archive>_<record>', at: [x, y, z], settings? }`)
 *  read to the same source shape the billboard placer hands (`{ id, archive, record, pos, placed_by, envelope }`) -
 *  the record's `settings` override the envelope's keys through the same validation; null for an emitter no pack
 *  carries. One law, two placers. */
export function rwEmitterSource(rec, pools) {
  const name = String(rec?.emitter ?? '').replace(/^[a-z0-9-]+\./, '');
  const key = spriteSoundKey(name);
  const s = key ? pools.get(spriteKeyOf(key.archive, key.record)) : null;
  if (!s || !Array.isArray(rec.at) || rec.at.length !== 3 || !rec.at.every(Number.isFinite)) return null;
  const settings = rec.settings && typeof rec.settings === 'object' ? rec.settings : {};
  return Object.freeze({
    id: rec.id ?? `rw:${name}@${rec.at.join(',')}`, archive: key.archive, record: key.record, pos: Object.freeze([...rec.at]),
    placed_by: 'rw', envelope: spriteEnvelope({ ...s.envelope, ...settings }),
  });
}

/** The engine's profile for an envelope: the framework's logarithmic rolloff is WebAudio's inverse, as play3d's is. */
export function emitterOpts(envelope) {
  return { refDistance: envelope.minDistance, maxDistance: envelope.maxDistance, distanceModel: envelope.rolloff === 'linear' ? 'linear' : 'inverse' };
}

/**
 * @param engine systems/audio.js AudioEngine (loop3d / play3d / registerSound)
 * @param pools  spritePools(table)
 * @param sourcesFn the CURRENT placed sources `[{ id?, archive, record, pos, placed_by?, envelope? }]` - the hosts' flats
 *   (placed_by billboard, the pool's envelope) and the rw- runtime's hand-placed records (rwEmitterSource: placed_by rw,
 *   their own envelope), rebuilt against the floating origin
 * @param load  (rel) => Promise<Uint8Array|null>: the pack clip's bytes, fetched once per rel
 */
export function createSpriteEmitters(engine, pools, sourcesFn, { load = async () => null, random = Math.random } = {}) {
  const live = new Map();   // source id -> { handle, busy, pos }
  const loads = new Map();  // rel -> Promise (one fetch a clip)
  let timer = 0;
  const idOf = (f) => f.id ?? `${f.archive}_${f.record}@${f.pos[0]},${f.pos[1]},${f.pos[2]}`;
  const ensureClip = (rel) => {
    if (!loads.has(rel)) loads.set(rel, load(rel).then((bytes) => (bytes ? engine.registerSound(spriteClipKey(rel), bytes) : false)).catch(() => false));
  };
  const pick = (s) => (s.envelope.randomize && s.pool.length > 1 ? s.pool[Math.floor(random() * s.pool.length)] : s.pool[0]);
  const scan = (eye) => {
    const seen = new Set();
    for (const f of sourcesFn()) {
      const s = pools.get(spriteKeyOf(f.archive, f.record));
      if (!s) continue;
      const id = idOf(f);
      seen.add(id);
      const e = f.envelope ?? s.envelope;
      const dx = eye[0] - f.pos[0], dy = eye[1] - f.pos[1], dz = eye[2] - f.pos[2];
      const d2 = dx * dx + dy * dy + dz * dz;
      const max = e.maxDistance;
      const cur = live.get(id);
      if (cur) {
        if (d2 > max * max * EMITTER_RELEASE * EMITTER_RELEASE) { if (cur.handle?.fadeStop) cur.handle.fadeStop(EMITTER_FADE_S); else cur.handle?.stop?.(); live.delete(id); continue; }
        if (cur.handle) cur.handle.move?.(f.pos);
        else if (cur.busy > 0) cur.busy -= EMITTER_SCAN_INTERVAL;
        else if (!e.loop) cur.busy = (engine.play3d(spriteClipKey(pick(s)), f.pos, e.volume, emitterOpts(e)) ?? 0) + (e.randomize ? random() * EMITTER_RANDOM_WAIT_S : 0);
        continue;
      }
      if (d2 > max * max) continue;
      const rel = pick(s);
      ensureClip(rel);
      if (e.loop) {
        const handle = engine.loop3d(spriteClipKey(rel), f.pos, e.volume, emitterOpts(e));
        if (handle) live.set(id, { handle, busy: 0 });
      } else {
        const dur = engine.play3d(spriteClipKey(rel), f.pos, e.volume, emitterOpts(e));
        if (dur !== undefined) live.set(id, { handle: null, busy: dur + (e.randomize ? random() * EMITTER_RANDOM_WAIT_S : 0) });
      }
    }
    for (const [id, cur] of live) if (!seen.has(id)) { cur.handle?.stop?.(); live.delete(id); }
  };
  return {
    update(dt, eye) {
      timer += dt;
      while (timer >= EMITTER_SCAN_INTERVAL) { timer -= EMITTER_SCAN_INTERVAL; scan(eye); }
    },
    get sounding() { return live.size; },
    dispose() { for (const cur of live.values()) cur.handle?.stop?.(); live.clear(); },
  };
}

// ---- the packs' table --------------------------------------------------------------------------------------------
const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;   // a test's fake window has no Vite - the globs are the bundler's alone
const CLIP_FILES = IN_BROWSER ? import.meta.glob('../../vendor/*/Sound/SpriteSounds/*.ogg', { query: '?url', import: 'default' }) : {};
const JSON_FILES = IN_BROWSER ? import.meta.glob('../../vendor/*/Sound/SpriteSounds/*.json', { eager: true, import: 'default' }) : {};
const PACK_JSON = IN_BROWSER ? import.meta.glob('../../vendor/*/pack.json', { eager: true, import: 'default' }) : {};
const packOn = (vendor) => !isModHeld(vendor) && modSetting(vendor, 'Enabled') === true;

/** MB-0's rule: the five silent `Animal*.wav` are never files - a pack names the calls it silences in its pack.json
 *  (`"silences": ["AnimalCat", ...]`, an extra key every reader ignores) and the table reads them as the listing's. */
export function packSilences(json) {
  return Array.isArray(json?.silences) ? json.silences.filter((n) => ANIMAL_CALLS.includes(n)).map((n) => `${n}.wav`) : [];
}

/**
 * The tables of the vendors named, one listing a vendor: the clips, the json beside each (eager), the manifest's
 * silences - `[{ vendor, table }]` in vendor order. Pure over the glob tables so node hands it folders read from disk.
 */
export function packSpriteTables(vendors, { clips = CLIP_FILES, jsons = JSON_FILES, packs = PACK_JSON } = {}) {
  const out = [];
  for (const vendor of [...vendors].sort()) {
    const files = { ...clips, ...jsons };
    const rels = packSoundFiles([vendor], files).map((f) => f.rel).filter((rel) => rel.startsWith('SpriteSounds/'));
    const packJson = Object.entries(packs).find(([p]) => p.endsWith(`/vendor/${vendor}/pack.json`))?.[1] ?? null;
    const listing = [...rels, ...packSilences(packJson)];
    if (!rels.length) continue;
    const readJson = (rel) => Object.entries(jsons).find(([p]) => p.endsWith(`/vendor/${vendor}/Sound/${rel}`))?.[1] ?? null;
    out.push({ vendor, table: spriteSoundTable(listing, readJson) });
  }
  return out;
}

/** One table over every pack on: the first vendor's clip of a key stands (vendor order), the silences joined. */
export function mergeSpriteTables(tables) {
  const sounds = new Map();
  const silenced = new Set();
  const refused = [];
  for (const { vendor, table } of tables) {
    for (const [key, s] of table.sounds) if (!sounds.has(key)) sounds.set(key, Object.freeze({ ...s, vendor }));
    for (const n of table.silenced) silenced.add(n);
    for (const rel of table.refused) refused.push(`${vendor}:${rel}`);
  }
  return { sounds, silenced: Object.freeze([...silenced]), refused: Object.freeze(refused) };
}

/** The merged table's pools keyed as spritePools keys them, the `vendor:` prefix of a refused rel resolved. */
export function mergedPools(merged) {
  const pools = spritePools({ sounds: merged.sounds, refused: [] });
  for (const tagged of [...merged.refused].sort()) {
    const at = tagged.indexOf(':');
    const vendor = tagged.slice(0, at), rel = tagged.slice(at + 1);
    const key = poolKeyOf(rel);
    const s = key ? pools.get(key) : null;
    if (s && s.vendor === vendor) s.pool.push(rel);
  }
  return pools;
}

let _boot = null;
/** The packs on, read once: `{ pools, silencesAnimals, load }` - `load(rel)` fetches a clip of the vendor that stands for it. */
export function spriteSoundPacks({ vendors = PACK_VENDORS.filter(packOn), clips = CLIP_FILES, jsons = JSON_FILES, packs = PACK_JSON, fetchUrl = null } = {}) {
  if (_boot) return _boot;
  const merged = mergeSpriteTables(packSpriteTables(vendors, { clips, jsons, packs }));
  const pools = mergedPools(merged);
  const vendorOf = new Map();
  for (const s of pools.values()) for (const rel of s.pool) vendorOf.set(rel, s.vendor);
  const load = async (rel) => {
    const path = Object.keys(clips).find((p) => p.endsWith(`/vendor/${vendorOf.get(rel)}/Sound/${rel}`));
    if (!path) return null;
    const url = await clips[path]();
    if (fetchUrl) return fetchUrl(url);
    const r = await fetch(url);
    return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
  };
  _boot = { pools, silencesAnimals: merged.silenced.length > 0, silenced: merged.silenced, load };
  return _boot;
}
/** Test seam. */
export function _resetSpriteSoundPacks() { _boot = null; }
