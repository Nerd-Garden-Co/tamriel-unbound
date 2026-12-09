// @ts-check
// The way back for a save set aside on the online door: one sentence and its buttons, apart from the tile's own buttons.
// Each button asks first, and the question says what happens, so it is never mistaken for a second way to copy the character.

import { t } from '../../systems/textManager.js';

/** The tile's sentence, in the player's language. */
export const strandedNoteText = () => t('menu.realm.strandedNote', 'This device has progress for this character that never reached the realm.');
/** The notice's button, and the question's yes. */
export const strandedRecoverLabel = () => t('menu.realm.strandedRecover', 'Recover it');
/** The question's title. */
export const strandedAskTitle = (/** @type {string} */ name) => t('menu.realm.strandedAsk', 'Recover {name}\u2019s unsaved progress?', { name });
/** The question's body: what is copied, what it becomes, and what does not change. */
export const strandedAskBody = (/** @type {string} */ name) => t('menu.realm.strandedBody', 'This device kept progress for {name} that never reached the realm. It will be copied as a new offline character. Your online character does not change, and nothing you play on the copy comes back online.', { name });
/** The second button, and its question's yes. */
export const strandedDiscardLabel = () => t('menu.realm.strandedDiscard', 'Discard it');
export const strandedDiscardTitle = (/** @type {string} */ name) => t('menu.realm.strandedDiscardAsk', 'Discard {name}\u2019s unsaved progress?', { name });
export const strandedDiscardBody = (/** @type {string} */ name) => t('menu.realm.strandedDiscardBody', 'The progress this device kept for {name} is deleted for good. Your online character does not change.', { name });
/** Said once, when the Online door first finds the kept progress: what was kept, and the two ways on. */
export const strandedKeptText = (/** @type {string} */ name) => t('menu.realm.strandedKept', 'This device kept progress for {name} that never reached the realm, and the realm has moved on without it. Recover it as a new offline character, or discard it, on {name}\u2019s tile.', { name });
/** What the recovered copy's slot is called. */
export const strandedSaveName = () => t('menu.realm.strandedSaveName', 'Kept on this device');
export const strandedRecoveredText = (/** @type {string} */ name) => t('menu.realm.strandedRecovered', '{name}\u2019s unsaved progress is a new offline character now, below. Bring online asks the realm\u2019s customs, which decides.', { name });
export const strandedDiscardedText = (/** @type {string} */ name) => t('menu.realm.strandedDiscarded', 'The progress this device kept for {name} is discarded.', { name });

/**
 * The tile's notice for a realm character with a save set aside: the tile's one line (saveTile.js `cloud`).
 * @param {{ name: string, busy: boolean, ask: (title: string, body: string, yes: string, onYes: () => void) => void, recover: () => void, discard?: () => void }} o
 *   `ask` the door's question, `recover` the copy itself (systems/online/strandedCopy.js), run on its yes; `discard`
 *   the second way on, asked the same way
 * @returns {{ say: string, actions: Array<{ label: string, disabled: boolean, onClick: () => void }> }}
 */
export function strandedNotice({ name, busy, ask, recover, discard }) {
  const label = strandedRecoverLabel();
  const actions = [{ label, disabled: busy, onClick: () => ask(strandedAskTitle(name), strandedAskBody(name), label, recover) }];
  if (discard) {
    const no = strandedDiscardLabel();
    actions.push({ label: no, disabled: busy, onClick: () => ask(strandedDiscardTitle(name), strandedDiscardBody(name), no, discard) });
  }
  return { say: strandedNoteText(), actions };
}