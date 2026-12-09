// @ts-check
// THE DOOR - the switch (the pack's `Enabled`, classed G in vendor/mod-settings-authority.json:
// makes the shelf answer the ruleset's row for it, never the player's), the one P key (the yes/no before a book is
// consumed, the mod's ReadingPrompt, a player pref), the host the laws ask (enemies near, the clock, the hour raised,
// a line said) and the ladders a queue trains over (ER-6 registers its own).
import { getPref } from '../uiPrefs.js';
import { modSettingIfDeclared } from '../modSettings.js';
import { dfLadder } from './skillGrind.js';

export const SKILL_BOOKS_VENDOR = 'skill-books';
/** The P key: the pref the mod's `General.ReadingPrompt` became (default yes; the Features row is proposed, not shipped). */
export const SKILL_BOOK_PROMPT_PREF = 'skillBookPrompt';

let _forced = /** @type {boolean|null} */ (null);
/** The whole-mod switch - the pack's G key, the ruleset's value through the shelf; a test forces it. */
export const skillBooksOn = () => _forced ?? (modSettingIfDeclared(SKILL_BOOKS_VENDOR, 'Enabled') === true);
export function _setSkillBooksForTests(on) { _forced = on == null ? null : !!on; }
/** The prompt before a book is consumed: on unless the player turned the pref off. */
export const skillBookPromptOn = () => getPref(SKILL_BOOK_PROMPT_PREF) !== false;

/**
 * @typedef {object} SkillBooksHost
 * @property {() => boolean} [enemiesNearby]   GameManager.AreEnemiesNearby(true)
 * @property {() => number} [now]              seconds on the training clock (the server's online; the wall clock offline)
 * @property {(minutes: number) => void} [raiseMinutes]   RaiseTime: the hour of the first lesson
 * @property {(text: string) => void} [say]
 */
let _host = /** @type {SkillBooksHost|null} */ (null);
export function setSkillBooksHost(h) { const prev = _host; _host = h ?? null; return prev; }
export const skillBooksHost = () => _host;
export const trainingNow = () => _host?.now?.() ?? Date.now() / 1000;

/** @type {Map<string, (entity: any) => import('./skillGrind.js').Ladder>} */
const _ladders = new Map([['df', dfLadder]]);
/** ER-6's door: a ladder by name (its rider lines over its own levels); `null` unregisters. */
export function registerSkillBookLadder(name, factory) { if (typeof factory === 'function') _ladders.set(name, factory); else _ladders.delete(name); }
/** The ladders of one entity, by name, for a queue's tick. */
export const laddersFor = (entity) => (name) => { const f = _ladders.get(name); return f ? f(entity) : null; };
export const ladderFor = (entity, name = 'df') => laddersFor(entity)(name);
