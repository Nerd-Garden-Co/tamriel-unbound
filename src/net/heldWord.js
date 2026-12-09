// @ts-check
import { t } from '../systems/textManager.js';

/** The line for a hold the relay names; a hold this build has no words for is a newer relay's, and says nothing. */
export function heldText(id) {
  return id === 'chat-world' ? t('net.chat.heldWorld', 'World chat is paused for now.') : null;
}

/** A hold is told once however many lines run into it, and told again when it next lands after the channel spoke. */
export function heldNotices() {
  const said = new Set();
  return {
    say(id) { if (said.has(id)) return false; said.add(id); return true; },
    lifted(id) { said.delete(id); },
    reset() { said.clear(); },
  };
}

export const heldOnce = heldNotices();
