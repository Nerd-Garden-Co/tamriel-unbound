// @ts-check
// GLEVEL3 — THE GUILD BONUS LAYER. A member's guild perks, read off the guild's level, laid on the entity while it
// plays in the guild — the `guildPerkBonus` modifiers (economy everywhere, gather in the guild's own territory, war
// in an enemy's during war/siege). Never a save field, as Renown's layer is never one: the level rides the guild's
// row, and the perks derive from it, so a member going offline sheds the whole layer.

import { guildPerkBonus } from './mods/guild-level/index.js';

/** The layer on an entity: the summed modifiers by kind, or null when it holds no guild level. */
export const guildBonusOf = (e) => e?.guildPerks ?? null;

/** Put the layer for `level` on the entity — null (or under 2) takes it off. Answers the modifiers put on. */
export function setGuildBonusLayer(entity, level) {
  const b = Number.isSafeInteger(level) && level >= 2 ? guildPerkBonus(level) : null;
  if (entity) entity.guildPerks = b;
  return b;
}

/** One modifier's value — the group and key ('economy','gold'; 'war','damage'), 0 when the layer is off. */
export function guildBonusMod(entity, group, key) {
  const b = entity?.guildPerks;
  return b ? Number(b[group]?.[key] ?? 0) : 0;
}
