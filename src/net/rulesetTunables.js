// @ts-check
// A SERVICE'S TUNABLES FOR ITS ENVIRONMENT - the `RULESET_TUNABLES` var beside
// `RULESET_HELD` (net/wire.js rulesetHeldOf): a JSON object of `<tuo_tunables key>: number`, the same rows the
// client's catalogue declares (crates/tuo-tunables Tables/tuo/tunables.default.json), read by the Workers and the
// Go service alike (backend-go internal/tunables, TUO_RULESET_TUNABLES). A malformed document, key or value is
// dropped alone: an env typo must never move a rule by accident beyond that row.
export const TUNABLE_KEY_RE = /^[a-z][A-Za-z0-9_.-]{1,160}$/;

/** The env's rows as `{ key: number }` - finite numbers under well-formed keys alone; frozen. @param {any} env */
export function rulesetTunablesOf(env) {
  const raw = env?.RULESET_TUNABLES;
  let doc = raw;
  if (typeof raw === 'string') { try { doc = JSON.parse(raw); } catch { doc = null; } }
  /** @type {Record<string, number>} */
  const out = {};
  if (doc && typeof doc === 'object' && !Array.isArray(doc)) {
    for (const [k, v] of Object.entries(doc)) {
      if (TUNABLE_KEY_RE.test(k) && typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    }
  }
  return Object.freeze(out);
}

/** One row in force: the env's where it carries the key, else `fallback`. @param {Readonly<Record<string, number>>|null|undefined} tunables */
export const tunableOf = (tunables, key, fallback) => (tunables && Object.hasOwn(tunables, key) && Number.isFinite(tunables[key]) ? tunables[key] : fallback);

// 0 is off, any other finite number on; naval-ships carries navalDirector.js DENSITY's number. Byte-equal to the Go catalogue
// and the Rust default table, which a cmp pin holds.
export const FEATURE_ROW_PREFIX = 'features.';
export const FEATURE_ROW_DEFAULTS = Object.freeze({
  'features.climateBlend': 1,
  'features.enemyInfighting': 1,
  'features.enhancedAI': 1,
  'features.enhancedClimbing': 1,
  'features.kingsGambit': 1,
  'features.landforms': 1,
  'features.livingWorld': 1,
  'features.lootRarity': 1,
  'features.mediumDungeons': 0,
  'features.naval': 1,
  'features.naval-boarders': 1,
  'features.naval-raid-prize': 1,
  'features.naval-ships': 2,
  'features.nearbyQuests': 1,
  'features.questlines': 1,
  'features.realForests': 1,
  'features.revenantSession': 1,
  'features.roadEncounters': 1,
  'features.roadVerges': 1,
  'features.seaTrade': 0,
  'features.smallerDungeons': 0,
  'features.townWatch': 1,
  'features.variedDungeonMonsters': 0,
  'features.weatherEvents': 1,
  'features.wildernessCamps': 1,
  'features.windmills': 1,
  'features.worldDungeonSizes': 0,
});

export const FEATURE_ROW_OF_SETTING = Object.freeze({
  'Experimental/SmallerDungeons': 'features.smallerDungeons',
  'Enhancements/EnemyInfighting': 'features.enemyInfighting',
  'Enhancements/AlternateRandomEnemySelection': 'features.variedDungeonMonsters',
});

/** @param {string} prefKey */
export const featureRowKey = (prefKey) => FEATURE_ROW_PREFIX + prefKey;
