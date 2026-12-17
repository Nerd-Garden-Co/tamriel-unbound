// @ts-check
// A SERVER PILE'S CONTENTS INTO MY PACK. On the Go lane a foe's pile is the server's: the claim's receipt hands its rows
// over (ActionReceipt.loot_items, item records in the save's shape with fresh uids), the silver its find struck and how
// many rows the server's own law refused. The rows go into the pack through the same door a body's pile uses (the
// carry gate, the quest click, the pick-up cards) so a server piece is never a second kind of item, and the checkpoint
// is asked at once so the save the server keeps carries what it just handed over. A dungeon's or a container's pile is
// still rolled here, off this road.
import { t } from '../textManager.js';
import { validLootItem } from './loot.js';
import { takeOneItem, QUICK_LOOT_REFUSED } from '../quickLoot.js';

/** What the pack read off one claim's receipt. @typedef {{ taken: any[], left: any[], refused: number, silver: number, line: string | null }} ServerLootTake */

/**
 * The receipt's rows into `playerEntity`'s pack. Answers what moved, what the pack would not take (said by its own
 * refusal), what the server refused, the silver, and the one line the HUD says for the press.
 * @param {any} playerEntity @param {any} rc the settled receipt (lootItems, silver, lootDropped)
 * @param {{ say?: (line: string) => void, checkpoint?: () => void, took?: any, getQuest?: any }} [hooks]
 * @returns {ServerLootTake}
 */
export function takeServerLoot(playerEntity, rc, { say = () => {}, checkpoint = () => {}, took = null, getQuest = null } = {}) {
  const taken = [], left = [];
  const rows = Array.isArray(rc?.lootItems) ? rc.lootItems : [];
  let refused = Math.max(0, rc?.lootDropped | 0);
  for (const row of rows) {
    const item = validLootItem(row);
    if (!item) { refused++; continue; }   // a record this build cannot read is not an item: counted with the server's own refusals
    const pile = [item];
    const got = takeOneItem(playerEntity, pile, item, say, { getQuest, took });
    if (got && got !== QUICK_LOOT_REFUSED) taken.push(got);
    else left.push(item);
  }
  const silver = Math.max(0, rc?.silver | 0);
  if (taken.length || silver > 0) checkpoint();
  const line = serverLootLine({ taken, left, refused, silver });
  if (line) say(line);
  return { taken, left, refused, silver, line };
}

/** The line a claim earns past the pack's own pick-up words: the silver, the pieces refused, or an empty pile. */
export function serverLootLine({ taken = [], left = [], refused = 0, silver = 0 }) {
  const parts = [];
  if (silver > 0) parts.push(t('net.go.loot.silver', '{n} silver found', { n: silver }));
  if (refused > 0) parts.push(t('net.go.loot.refusedRows', '{n, plural, one {one piece} other {# pieces}} the realm would not hand over', { n: refused }));
  if (parts.length) return t('net.go.loot.found', 'You search the remains: {parts}.', { parts: parts.join(', ') });
  if (!taken.length && !left.length) return t('net.go.loot.empty', 'Nothing worth taking.');
  return null;
}
