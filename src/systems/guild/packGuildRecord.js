// @ts-check
// MB-G: a pack's guild row (`vendor/<pack>/Factions/<Guild>.json`) read into the record `guilds.js` consumes - the
// same shape GUILDS' four carry, so the rank law, the membership store and the title reader take it without knowing
// it came off a mod. The row is the mod's own law, read off its DLL's IL; nothing here invents a number.

import { PACK_GUILD_FORMAT } from '../packFactions.js';

/** The ten rank titles, the ten Personality bars and the skills every row must carry. */
const TEN = (a) => Array.isArray(a) && a.length === 10;

/** `{ guild, problems }` - a row the reader cannot stand behind is REFUSED whole, never half-registered. */
export function readPackGuild(doc) {
  const problems = [];
  if (doc?.format !== PACK_GUILD_FORMAT) return { guild: null, problems: [`format must be ${PACK_GUILD_FORMAT}`] };
  const g = doc.guild;
  if (!g) return { guild: null, problems: ['no guild row'] };
  if (typeof g.name !== 'string' || !g.name) problems.push('the guild has no name');
  if (!Number.isInteger(g.factionId) || g.factionId <= 0) problems.push('the guild has no factionId');
  if (!Number.isInteger(g.guildGroup)) problems.push('the guild has no guildGroup');
  if (!TEN(g.rankTitles)) problems.push('rankTitles must be ten titles');
  if (!TEN(g.minPersonality) || g.minPersonality.some((n) => !Number.isInteger(n))) problems.push('minPersonality must be ten numbers');
  if (!Array.isArray(g.skills) || !g.skills.length) problems.push('the guild has no skills');
  if (problems.length) return { guild: null, problems };
  return {
    guild: Object.freeze({
      name: g.name,
      pack: doc.pack,
      guildGroup: g.guildGroup,
      factionId: g.factionId,
      skills: Object.freeze([...g.skills]),
      trainingSkills: Object.freeze([...(g.trainingSkills ?? g.skills)]),
      rankTitles: Object.freeze([...g.rankTitles]),
      minPersonality: Object.freeze([...g.minPersonality]),
      serviceRanks: Object.freeze({ ...(g.serviceRanks ?? {}) }),
      memberServices: Object.freeze([...(g.memberServices ?? [])]),
      benefits: Object.freeze({ ...(g.benefits ?? {}) }),
      text: Object.freeze({ ...(g.text ?? {}) }),
      // The mods' halls are the buildings their own WorldData records stamp, so there is no walk-in quest and no
      // invitation: the join flow is the plain application every other guild of GUILDS answers.
      questReqByLevel: false,
    }),
    problems,
  };
}

/** The service NPCs the pack registers (`Services.RegisterGuildService`), `factionId -> service`. */
export const packNpcServices = (doc) => Object.freeze(
  Object.fromEntries(Object.entries(doc?.services ?? {}).map(([id, s]) => [Number(id), s])),
);

/** A token array as the mod builds it (a line a string, a newline token between): the text one message shows. */
export const packMessage = (guild, key) => ((guild?.text?.[key] ?? []).join('').replace(/\n +\n/g, '\n\n'));
