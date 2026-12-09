// @ts-check
// DEATH-MODES - IRONMAN'S DEATH : the first death of an IronMan character is its last. This is the listener the
// player-entity death door calls the moment a death is decided (characters/playerEntity.js setDeathListener) - before any screen, mode
// exit, F11 or tab close can intervene - so the gravestone is written first and cannot be undone by what comes after.
//
// WHAT IT DOES: entombs the character (systems/save/gravestone.js), and tells the host who fell so it can show the end and refuse a load.
// WHAT IT DOES NOT DO: it never touches a Classic character, never deletes a save (the slots stay readable), and never runs twice
// for one death (the door and the DEATH-KEPT re-ask both reach it: one death, one stone).
import { isIronman } from './deathModes.js';
import { entomb } from './save/gravestone.js';

/** @param {{ now?: () => number, minutes?: () => number, killer?: () => (string|undefined), say?: (line: string) => void, storage?: any }} [deps]
 *  @returns {(entity: any) => { fell: boolean }} */
export function createIronmanDeathListener({ now = () => Date.now(), minutes = () => 0, killer = () => undefined, say = () => {}, storage = undefined } = {}) {
  /** the character ids already answered for - a death heard twice is one death */
  const heard = new Set();
  return (entity) => {
    if (!entity || !isIronman(entity)) return { fell: false };
    const id = typeof entity.characterId === 'string' ? entity.characterId : '';
    if (!id) return { fell: false };   // a character with no id cannot be gravestoned; the host mints one at its first save, so this is a headless probe
    if (heard.has(id)) return { fell: true };
    heard.add(id);
    const stood = entomb(entity, { now: now(), minutes: minutes(), by: killer(), ...(storage ? { storage } : {}) });
    if (stood) say('Your journey is over. This character cannot be played again.');
    return { fell: stood };
  };
}
