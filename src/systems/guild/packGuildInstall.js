// @ts-check
// MB-G: the pack guilds' INSTALL - the mods' own `InitMod` in one pass, in their order: the faction rows first
// (`RegisterFactionIds`, and the whole guild is refused when one id is taken, as both mods throw), then the guild
// class for its guild group (`GuildManager.RegisterCustomGuild`), then the service NPCs
// (`Services.RegisterGuildService`). A guild group a pack cannot have is refused and said, never thrown: a mod's
// exception here is a dead client, and the pack simply does not stand.

import { registerCustomGuild } from './guildServices.js';
import { packFactionRows, layPackFactions } from '../packFactions.js';
import { readPackGuild, packNpcServices } from './packGuildRecord.js';
import { packCanAccessService } from './packGuilds.js';

/** The guild groups a pack's guild may take: a group one of GUILDS' own holds is refused. */
const TAKEN_GROUPS = Object.freeze([3, 4, 10, 11]);   // DarkBrotherHood, GeneralPopulace (Thieves), MagesGuild, FightersGuild

const _guilds = new Map();      // guild group -> the record
const _byFaction = new Map();   // faction id -> the record
const _npcServices = new Map(); // npc faction id -> service

/** The record registered for a guild group, or null. */
export const packGuildOfGroup = (group) => _guilds.get(Number(group)) ?? null;
/** The record whose faction id (or whose service NPC's) is `id`, or null. */
export const packGuildOfFaction = (id) => _byFaction.get(Number(id)) ?? null;
/** `Services.HasGuildService` / `GetService` over the packs' NPCs. */
export const packHasGuildService = (npcFactionId) => _npcServices.has(Number(npcFactionId));
export const packNpcServiceKind = (npcFactionId) => _npcServices.get(Number(npcFactionId)) ?? null;
/** Every pack guild registered, in registration order. */
export const packGuilds = () => [..._guilds.values()];

/**
 * One pack's document installed. Answers `{ guild, laid, taken, problems }`; `guild` is null when nothing stood.
 */
export function installPackGuild(doc) {
  const { guild, problems } = readPackGuild(doc);
  if (!guild) return { guild: null, laid: 0, taken: [], problems };
  if (TAKEN_GROUPS.includes(guild.guildGroup) || _guilds.has(guild.guildGroup)) {
    return { guild: null, laid: 0, taken: [], problems: [`guild group ${guild.guildGroup} is already in use, ${guild.name} does not stand`] };
  }
  const { rows, refused } = packFactionRows(doc);
  const { laid, taken } = layPackFactions(rows);
  if (taken.length) return { guild: null, laid, taken, problems: [...problems, ...refused, `faction ids ${taken.join(', ')} are already in use, ${guild.name} does not stand`] };
  _guilds.set(guild.guildGroup, guild);
  _byFaction.set(guild.factionId, guild);
  for (const [id, service] of Object.entries(packNpcServices(doc))) {
    _npcServices.set(Number(id), service);
    _byFaction.set(Number(id), guild);
  }
  registerCustomGuild(guild.name, (membership, service) => packCanAccessService(guild, membership?.rank ?? -1, service));
  return { guild, laid, taken: [], problems: [...problems, ...refused] };
}

/** Test seam - the registries emptied (the guild-service override is left to its own reset). */
export function _resetPackGuilds() {
  for (const g of _guilds.values()) registerCustomGuild(g.name, null);
  _guilds.clear(); _byFaction.clear(); _npcServices.clear();
}
