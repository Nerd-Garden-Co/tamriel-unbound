// QAE-2: GuildRankAtLeast.cs - `player guild rank in <GuildGroup> at least N`, always-on: the group must be a
// FactionFile.GuildGroups NAME (exact case), the player a member of a guild in it, and the membership's rank >= N.
// A host that owns the guild book answers `hooks.guildRank(groupName)` (the rank, null when not joined); without it
// the player entity's own book is read (guild/guilds.js, the memberships GuildManager.HasJoined/GetGuild walk).
import { ActionTemplate } from './actions.js';
import { parseInt as questParseInt } from './parseUtils.js';
import { GUILD_GROUPS } from '../../formats/factionFile.js';
import { activeMemberships, hasJoinedGroup, joinedGuildOfGroup } from '../guild/guilds.js';
import { playerOf } from './qaeCommon.js';

export function guildRankOf(hooks, groupName) {
  if (!Object.hasOwn(GUILD_GROUPS, groupName)) return null;
  const hosted = hooks?.guildRank?.(groupName);
  if (hosted !== undefined) return hosted;
  const e = playerOf(hooks);
  if (!e) return null;
  const group = GUILD_GROUPS[groupName];
  const ms = activeMemberships(e);
  return hasJoinedGroup(ms, group) ? (joinedGuildOfGroup(ms, group)?.rank ?? 0) : null;
}

export class GuildRankAtLeast extends ActionTemplate {
  static typeName = 'GuildRankAtLeast';
  get saveShape() { return [['minRank'], ['guildGroupName']]; }
  constructor(parentQuest) {
    super(parentQuest);
    this.isTriggerCondition = true;
    this.isAlwaysOnTriggerCondition = true;
    this.minRank = 0;
    this.guildGroupName = '';
  }
  get pattern() { return /player guild rank in (?<guildGroupName>[a-zA-Z0-9'_.-]+) at least (?<minRank>\d+)/; }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new GuildRankAtLeast(parentQuest);
    a.minRank = m.groups.minRank != null ? questParseInt(m.groups.minRank) : 0;
    a.guildGroupName = m.groups.guildGroupName ?? '';
    return a;
  }
  checkTrigger(_caller) {
    const rank = guildRankOf(this.parentQuest?.hooks, this.guildGroupName);
    return rank != null && rank >= this.minRank;
  }
}

export const qaeGuildTemplates = () => [new GuildRankAtLeast(null)];
