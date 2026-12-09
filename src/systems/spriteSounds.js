// MB-0: the sprite-emitter law - MasterRoshiHEHE's Sprite Sound Framework reads
// `Sound/SpriteSounds/<archive>_<record>.wav` beside a `.json` envelope and hangs a positional looping clip on every
// billboard of that texture record (DIAAMM2.0 Part 3 ships 223 clips over 200+ records: fires, forges, bells, flies
// on corpse piles, crones, monks). This is the table only - record -> clip + envelope - the host's emitter is the
// MB-A1 lane's. The five silent `Animal*.wav` the pack drops in `Sound/` are carried as a switch on the classic
// animal calls (animalAmbience.js), never as files.

/** The envelope's defaults, the framework's own (a json with a key left out reads as this). */
export const SPRITE_SOUND_DEFAULTS = Object.freeze({ isMusician: false, randomize: false, loop: true, volume: 1, minDistance: 1, maxDistance: 5, rolloff: 'logarithmic' });
export const ROLLOFFS = Object.freeze(['logarithmic', 'linear']);
const CLIP = /\.(wav|ogg)$/i;
/** The classic animal calls the silent wavs mute (soundReplacer.js's names). */
export const ANIMAL_CALLS = Object.freeze(['AnimalCat', 'AnimalCow', 'AnimalDog', 'AnimalHorse', 'AnimalPig']);

/** `<archive>_<record>` (decimal digits, leading zeros read as `Number` does - `01010_137` is archive 1010) or null. */
export function spriteSoundKey(stem) {
  const m = /^(\d+)_(\d+)$/.exec(String(stem ?? ''));
  return m ? { archive: Number(m[1]), record: Number(m[2]) } : null;
}
export const spriteKeyOf = (archive, record) => `${archive}_${record}`;

/** One json read against the defaults: a wrong-typed value is the default, a distance never below 0 nor the max below the min, an unknown rolloff logarithmic. */
export function spriteEnvelope(json) {
  const o = json && typeof json === 'object' && !Array.isArray(json) ? json : {};
  const bool = (k) => (typeof o[k] === 'boolean' ? o[k] : SPRITE_SOUND_DEFAULTS[k]);
  const num = (k) => (typeof o[k] === 'number' && Number.isFinite(o[k]) ? Math.max(0, o[k]) : SPRITE_SOUND_DEFAULTS[k]);
  const minDistance = num('minDistance');
  return Object.freeze({
    isMusician: bool('isMusician'), randomize: bool('randomize'), loop: bool('loop'),
    volume: num('volume'), minDistance, maxDistance: Math.max(minDistance, num('maxDistance')),
    rolloff: ROLLOFFS.includes(o.rolloff) ? o.rolloff : SPRITE_SOUND_DEFAULTS.rolloff,
  });
}

/**
 * The table over a pack's `Sound/` listing (`rel` paths, packDoors.js packSoundFiles): every `SpriteSounds/<key>.wav|ogg`
 * with its sibling `.json` read through `readJson(rel)` (null for none). `{ sounds: Map key -> { archive, record,
 * clip, envelope, hasEnvelope }, silenced: [classic call names], refused: [rel] }`; a second clip of the same key is
 * refused (the first stands, name order), as is a clip whose stem is not `<archive>_<record>`.
 */
export function spriteSoundTable(rels, readJson = () => null) {
  const sorted = [...rels].sort();
  const jsons = new Set(sorted.filter((r) => /^SpriteSounds\/[^/]+\.json$/i.test(r)).map((r) => r.slice('SpriteSounds/'.length, -'.json'.length)));
  const sounds = new Map();
  const refused = [];
  const silenced = [];
  for (const rel of sorted) {
    const animal = /^([^/]+)\.wav$/i.exec(rel);
    if (animal && ANIMAL_CALLS.includes(animal[1])) { silenced.push(animal[1]); continue; }
    const m = /^SpriteSounds\/([^/]+)\.(wav|ogg)$/i.exec(rel);
    if (!m) continue;
    const key = spriteSoundKey(m[1]);
    const id = key ? spriteKeyOf(key.archive, key.record) : null;
    if (!key || sounds.has(id)) { refused.push(rel); continue; }
    const hasEnvelope = jsons.has(m[1]);
    sounds.set(id, Object.freeze({ ...key, clip: rel, hasEnvelope, envelope: spriteEnvelope(hasEnvelope ? readJson(`SpriteSounds/${m[1]}.json`) : null) }));
  }
  return { sounds, silenced: Object.freeze(silenced), refused: Object.freeze(refused) };
}
