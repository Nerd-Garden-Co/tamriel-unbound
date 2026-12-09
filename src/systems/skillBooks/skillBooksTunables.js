// @ts-check
// every number of the skill-book system, by the key the Rust registry declares
// (tuo-entity skill_books::tunables, `skillbooks.*`). All G: the ruleset's, never a player's. The mod's own numbers
// (vendor/skill-books/il/) are the defaults where the mod had one; the owner's ruling gives the authored grade's. The
// whole-mod switch is the pack's `Enabled`, classed G in vendor/mod-settings-authority.json (mods.skill-books.Enabled).
export const SKILL_BOOKS_TUNABLES = Object.freeze({
  // ── grades (ReadingBook IL_03f5-IL_044c: the ceilings by skill class, +20 and the floor 40 for an advanced book) ──
  'skillbooks.grade.I.CAP_PRIMARY': 70,
  'skillbooks.grade.I.CAP_MAJOR': 60,
  'skillbooks.grade.I.CAP_MINOR': 50,
  'skillbooks.grade.I.CAP_MISC': 40,
  'skillbooks.grade.I.FLOOR': 0,
  'skillbooks.grade.I.INT_MIN': 20,                        // BasicSkillBook.UseItem: Intelligence over 19
  'skillbooks.grade.I.TIME_RATIO': 1.0,                    // no owner value (the authored grade's 0.75 is the only one given)
  'skillbooks.grade.II.CAP_BONUS': 20,
  'skillbooks.grade.II.FLOOR': 40,
  'skillbooks.grade.II.INT_MIN': 50,                       // AdvancedSkillBook.UseItem: over 49
  'skillbooks.grade.II.TIME_RATIO': 0.9,                   // no owner value
  'skillbooks.grade.M.INT_MIN_I': 50,                      // BasicMagicBook: over 49
  'skillbooks.grade.M.INT_MIN_II': 70,                     // AdvancedMagicBook: over 69
  'skillbooks.grade.M.MAGICKA_SHARE': 0.25,                // the bar and the cost: a quarter of max magicka
  'skillbooks.grade.M.SCHOOLS': 3,                         // GetThreeRandomMagicSkills' Take(3)
  // ── the authored grade (the owner's ruling c) ──
  'skillbooks.authored.CAP_LEVEL': 70,
  'skillbooks.authored.FLOOR': 0,
  'skillbooks.authored.INT_MIN': 30,                       // no owner value
  'skillbooks.authored.TIME_RATIO': 0.75,
  'skillbooks.authored.AUTHOR_MIN_SKILL': 100,             // the skill's max (SKILL_SOFT_CAP)
  'skillbooks.authored.AUTHOR_MIN_INT': 50,                // no owner value
  'skillbooks.authored.GOLD': 500,                         // no owner value: paper, ink and binding
  'skillbooks.authored.WRITE_HOURS': 8,                    // no owner value: classic hours the writing takes
  // ── beginning a book (UseItem's bars and ReadingBook's costs) ──
  'skillbooks.read.FATIGUE_MIN': 990,                      // CurrentFatigue over 990
  'skillbooks.read.FATIGUE_COST': 990,                     // DecreaseFatigue(990)
  'skillbooks.read.LESSON_MINUTES': 60,                    // RaiseTime(3600)
  // ── the clock (the grind baseline off src/systems/advancement.js) ──
  'skillbooks.clock.RAISE_INTERVAL_MINUTES': 360,          // SKILL_RAISE_CHECK_INTERVAL: one point a pass at best
  'skillbooks.clock.GRIND_USES_PER_CLASSIC_HOUR': 60,      // no design value: a dedicated grinder's tally rate
  'skillbooks.clock.CLASSIC_MINUTES_PER_REAL_MINUTE': 12,  // Daggerfall's default TimeScale
  'skillbooks.clock.INT_SPEED_PIVOT': 50,
  'skillbooks.clock.INT_SPEED_PER_POINT': 0.005,
  'skillbooks.clock.INT_SPEED_MIN': 0.5,
  'skillbooks.clock.INT_SPEED_MAX': 1.5,
  // ── the queue (EVE) ──
  'skillbooks.queue.MAX_JOBS': 10,
  'skillbooks.queue.MAX_TOTAL_HOURS': 72,                  // real hours of training queued ahead
  // ── loot (SkillBookLoot_OnEnemyDeath, AddSkillBooks_OnLootSpawned) ──
  'skillbooks.loot.DEATH_ROLL_MAX': 90,                    // Range(1, 90)
  'skillbooks.loot.LUCK_STEP': 10,                         // + Luck / 10
  'skillbooks.loot.MAGE_BONUS': 10,                        // ids 128..131
  'skillbooks.loot.ADVANCED_OVER': 95,
  'skillbooks.loot.BASIC_OVER': 90,
  'skillbooks.loot.MAGIC_ROLL_MAX': 20,                    // Range(1, 20)
  'skillbooks.loot.MAGIC_MAGE_BONUS': 2,
  'skillbooks.loot.MAGIC_AT': 19,                          // the magic book when the roll reaches 19
  'skillbooks.loot.CONDITION_DIVISOR_MAX': 5,              // condition / Range(1, 5)
  'skillbooks.loot.SHELF_COUNT_LOW': 2,
  'skillbooks.loot.SHELF_COUNT_Q5': 3,
  'skillbooks.loot.SHELF_COUNT_Q9': 4,
  'skillbooks.loot.SHELF_COUNT_Q13': 5,
  'skillbooks.loot.SHELF_COUNT_Q17': 6,
  'skillbooks.loot.SHELF_TABLET_OVER': 95,
  'skillbooks.loot.SHELF_TOMES_OVER': 85,
  'skillbooks.loot.SHELF_ADVANCED_OVER': 60,
  // ── the mint (the constructors: a red cover on Range(1, 3) > 1) ──
  'skillbooks.mint.RED_ROLL_MAX': 3,
  'skillbooks.mint.RED_OVER': 1,
});

/** A scoped overlay (the tests and the pins open a layer the way a server ruleset's override does on the Rust registry). */
let overlay = /** @type {Readonly<Record<string, number>>|null} */ (null);
/** The number in force for `key`: the overlay's where one is open, else the default here (the JS keeps the defaults). */
export function tune(key) {
  const v = overlay && key in overlay ? overlay[key] : SKILL_BOOKS_TUNABLES[key];
  if (v === undefined) throw new Error(`skillbooks tunable ${key} is not declared`);
  return v;
}
/** Run `fn` with `overrides` in force (every key must be declared); the overlay closes after, even on a throw. @template T @param {Record<string, number>} overrides @param {() => T} fn */
export function withTune(overrides, fn) {
  for (const k of Object.keys(overrides)) if (!(k in SKILL_BOOKS_TUNABLES)) throw new Error(`skillbooks tunable ${k} is not declared`);
  const prev = overlay;
  overlay = Object.freeze({ ...(prev ?? {}), ...overrides });
  try { return fn(); } finally { overlay = prev; }
}
