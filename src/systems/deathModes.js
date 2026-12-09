// @ts-check
// HOW A CHARACTER DIES, chosen once at creation and never changed.
//   classic - the game's own death. THE DEFAULT, and the answer to anything unknown, missing or skipped.
//   ironman - permadeath: the first death ends the character for good (its saves are locked, readable, never loaded).
// Enduring and Bloodline (Project Legacy's two models) are held for a later, voted patch (HELD_MODS 'project-legacy').
// PURE: no storage, no UI, so the choice, its default and its guard are all pinned in one place.

export const DEATH_MODES = Object.freeze({ classic: 'classic', ironman: 'ironman' });
/** The mode a character has when nothing was chosen, or the choice cannot be read. */
export const DEFAULT_DEATH_MODE = DEATH_MODES.classic;
/** The modes, in the order the question offers them: the default first. */
export const DEATH_MODE_IDS = Object.freeze([DEATH_MODES.classic, DEATH_MODES.ironman]);

/** Is `m` one of the modes. @param {unknown} m */
export const isDeathMode = (m) => m === DEATH_MODES.classic || m === DEATH_MODES.ironman;

/** THE ONE READER of a choice: a known mode stands, anything else - undefined, null, a held model, a typo - is classic. @param {unknown} m */
export const normalizeDeathMode = (m) => (isDeathMode(m) ? /** @type {string} */ (m) : DEFAULT_DEATH_MODE);

/** A character's mode, read off the entity (a save older than this slice has none, and is classic). @param {{ deathMode?: unknown }|null|undefined} entity */
export const deathModeOf = (entity) => normalizeDeathMode(entity?.deathMode);

/** Does this character's death end it for good. @param {{ deathMode?: unknown }|null|undefined} entity */
export const isIronman = (entity) => deathModeOf(entity) === DEATH_MODES.ironman;

/** The question's words (one source for both faces). */
export const DEATH_MODE_TEXT = Object.freeze({
  title: 'HOW WILL YOU FACE DEATH?',
  lines: Object.freeze(['Choose how this character dies.', 'It cannot be changed later.']),
});
export const DEATH_MODE_FACE = Object.freeze({
  eyebrow: 'A new character',
  title: 'How will you face death?',
  lead: 'Choose how this character dies. It cannot be changed later.',
  pick: 'Choose',
  hint: 'Click one · up/down and Enter · 1 or 2',
});
/** Each answer's short tag on the Plus face. */
export const DEATH_MODE_TAGS = Object.freeze({ [DEATH_MODES.classic]: 'Default', [DEATH_MODES.ironman]: 'Permadeath' });

/** The two answers, Classic first. @param {{ online?: boolean }} [opts] */
export function deathModeOptions({ online = false } = {}) {
  return Object.freeze([
    Object.freeze({ id: DEATH_MODES.classic, title: 'Classic', locked: false, lockNote: null, lines: Object.freeze([
      'Death works as it always has.',
      online ? 'You rise again when you choose, where it is safe.' : 'You go on from your last save.',
    ]) }),
    Object.freeze({ id: DEATH_MODES.ironman, title: 'IronMan', locked: false, lockNote: null, lines: Object.freeze([
      'One life. If you die, this character is',
      'gone for good: its saves are locked and',
      'can be read but never loaded again.',
      ...(online ? ['The server keeps the record.'] : []),
    ]) }),
  ]);
}

/** What the death screen says to an IronMan character that has just fallen. */
export const IRONMAN_FALL_LINES = Object.freeze(['Your journey is over.', 'This character cannot be played again.']);
