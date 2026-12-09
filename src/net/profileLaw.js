// @ts-check
// the character page's visibility law - the server filters, this twin only previews the own page.
// Pinned by test/fixtures/profile_filter.json, shared with tuo-net-law::social::profile_law and Go internal/profile/filter.go.

export const VISIBILITY_GROUPS = Object.freeze(['header', 'titles', 'guilds', 'professions', 'quests', 'stats', 'record', 'bio']);
export const VISIBILITY_LEVELS = Object.freeze(['hidden', 'party', 'guild', 'everyone']);
export const VISIBILITY_DEFAULTS = Object.freeze({
  header: 'everyone', titles: 'everyone', guilds: 'everyone', professions: 'guild', quests: 'hidden', stats: 'guild', record: 'everyone', bio: 'everyone',
});
export const RELATIONS = Object.freeze(['self', 'party', 'guild', 'party+guild', 'stranger']);
/** The pref each group's level mirrors on the uiPrefs shelf (Settings > Gameplay > Your character page). */
export const VISIBILITY_PREF_KEYS = Object.freeze(Object.fromEntries(VISIBILITY_GROUPS.map((g) => [g, `profileVis${g[0].toUpperCase()}${g.slice(1)}`])));

export const BIO_MAX = 1000;
export const BIO_LINES_MAX = 12;
export const SHARED_QUESTS_MAX = 32;
/** net/wire.js QUEST_NAME_MAX, restated so this module imports nothing (pinned equal in test/net/profileLaw.test.js). */
export const SHARED_QUEST_ID_MAX = 80;

export const levelOk = (l) => VISIBILITY_LEVELS.includes(l);
export const groupOk = (g) => VISIBILITY_GROUPS.includes(g);

/** The header can never be hidden: a page with no name is a bug, not a setting. */
export const effectiveLevel = (group, level) => (group === 'header' && level === 'hidden' ? 'party' : level);

/** Every group a level, the defaults under whatever `v` names; unknown groups and levels fall to the default. */
export function normaliseVisibility(v) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const g of VISIBILITY_GROUPS) {
    const l = v && typeof v === 'object' ? v[g] : undefined;
    out[g] = effectiveLevel(g, levelOk(l) ? l : VISIBILITY_DEFAULTS[g]);
  }
  return out;
}

/** Whether `v` is a whole, valid visibility map - the PUT's refusal `visibility-bad` otherwise. */
export const visibilityOk = (v) => !!v && typeof v === 'object' && Object.keys(v).every(groupOk) && VISIBILITY_GROUPS.every((g) => levelOk(v[g]));

/** A relation's parts: `party` and `guild` are independent - a party mate in one's guild is both. */
export function relationParts(relation) {
  const r = String(relation ?? 'stranger');
  if (r === 'self') return { self: true, party: false, guild: false };
  const parts = r.split('+');
  return { self: false, party: parts.includes('party'), guild: parts.includes('guild') };
}

/** Does a group at `level` show to `relation`? Self sees everything. */
export function levelShows(level, relation) {
  const r = relationParts(relation);
  if (r.self) return true;
  if (level === 'everyone') return true;
  if (level === 'party') return r.party;
  if (level === 'guild') return r.guild;
  return false;
}

const sharedIds = (row) => (Array.isArray(row?.sharedQuests) ? row.sharedQuests.filter((id) => typeof id === 'string') : []);

/**
 * THE FILTER, pure: the server's row -> the answer `relation` may read. Groups the row does not carry are not answered;
 * the header's name always is; race/class/level ride the header's level with a floor at `party`; quests are ANDed with
 * the per-line shared mark; a locked bio is nobody's to read. Self gets its visibility and shared marks back.
 */
export function filterProfile(row, relation) {
  const vis = normaliseVisibility(row?.visibility);
  const parts = relationParts(relation);
  const ch = row?.character ?? {};
  /** @type {Record<string, any>} */
  const character = { id: ch.id ?? null, name: ch.name ?? null };
  if (levelShows(vis.header, relation)) Object.assign(character, { race: ch.race ?? null, class: ch.class ?? null, level: ch.level ?? null });
  const shared = sharedIds(row);
  const have = row?.groups && typeof row.groups === 'object' ? row.groups : {};
  /** @type {Record<string, any>} */
  const groups = {};
  for (const g of VISIBILITY_GROUPS) {
    if (g === 'header' || !(g in have) || have[g] == null) continue;
    if (!levelShows(vis[g], relation)) continue;
    if (g === 'bio' && row?.bioLocked) continue;
    if (g === 'quests') {
      const lines = Array.isArray(have.quests) ? have.quests : [];
      groups.quests = parts.self ? lines.map((q) => ({ ...q, shared: shared.includes(q?.id) })) : lines.filter((q) => shared.includes(q?.id));
      continue;
    }
    groups[g] = have[g];
  }
  /** @type {Record<string, any>} */
  const out = { character, groups, updatedAt: row?.updatedAt ?? null };
  if (parts.self) {
    out.visibility = vis;
    out.sharedQuests = shared;
    if (row?.bioLocked) out.bioLocked = true;
  }
  return out;
}

/** A line's whitespace one space, trimmed; control characters dropped; the two Unicode line separators spaces. */
const cleanLine = (line) => String(line ?? '').replace(/[\p{Cc}]/gu, (c) => (c === '\t' ? ' ' : '')).replace(/\s+/gu, ' ').trim();

/** A run of blank lines one blank line, none at either end. */
export function foldBlanks(lines) {
  const out = [];
  for (const line of lines) {
    if (!line && (!out.length || out[out.length - 1] === '')) continue;
    out.push(line);
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  return out;
}

/**
 * A bio's shape: LF lines, each cleaned, blank runs folded, trimmed - then the caps, `bio-long` past either. Idempotent.
 * @returns {{ ok: true, text: string } | { ok: false, error: string }}
 */
export function shapeBio(text) {
  const lines = foldBlanks(String(text ?? '').replace(/\r\n?/g, '\n').split('\n').map(cleanLine));
  const out = lines.join('\n');
  if (lines.length > BIO_LINES_MAX || Array.from(out).length > BIO_MAX) return { ok: false, error: 'bio-long' };
  return { ok: true, text: out };
}

/** The shared-quest list a PUT may carry: strings, each inside QUEST_NAME_MAX, at most SHARED_QUESTS_MAX, no repeats. */
export function sharedQuestsOk(list) {
  return Array.isArray(list) && list.length <= SHARED_QUESTS_MAX && new Set(list).size === list.length
    && list.every((id) => typeof id === 'string' && id.length > 0 && id.length <= SHARED_QUEST_ID_MAX);
}
