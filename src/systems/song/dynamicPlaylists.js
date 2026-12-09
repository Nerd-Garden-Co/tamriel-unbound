// MB-0: the playlist-by-condition law of numidium3rd's Dynamic Music / Dynamic Ambience, which the
// DIAAMM packs are playlists for. Two grammars name the same thing - a folder of tracks under the conditions it plays
// in: `UserDefined.txt` lines (`Name = Not StartMenu, Interior, BuildingType 11 14, FactionId 41`) and the
// `Playlists/*.json` rows (`{ "Name", "StartMenu": false, "Interior": true, "BuildingType": [11, 14] }`). Both read
// to one rule shape and the first rule whose every condition holds names the folder - the files' order is the
// priority, as the DIAAMM readme says ("DM will play the first folder it comes to where all the defined conditions
// are met"). The music director's consumer (which folder's tracks to shuffle) is lane MB-A2's.

/** The yes/no conditions; a list condition is any other key, its params the values that match. */
export const BOOL_CONDITIONS = Object.freeze(['StartMenu', 'Interior', 'BuildingIsOpen', 'Night', 'Dungeon', 'DungeonCastle', 'Submerged']);
/** The json spells some keys longer than the txt grammar; both read as the json's. */
const ALIASES = Object.freeze({ Climate: 'ClimateIndex', Weather: 'WeatherType', Region: 'RegionIndex', Location: 'LocationType', Building: 'BuildingType', Faction: 'FactionId' });
export const LIST_CONDITIONS = Object.freeze(['BuildingType', 'FactionId', 'DungeonType', 'ClimateIndex', 'LocationType', 'WeatherType', 'RegionIndex']);
const canon = (k) => ALIASES[k] ?? k;
const known = (k) => BOOL_CONDITIONS.includes(k) || LIST_CONDITIONS.includes(k);

/** The json rows to rules; a row with no Name, or a condition the grammar lacks, is refused with its reason. */
export function rulesFromJson(rows) {
  const rules = [];
  const refused = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    const name = typeof row?.Name === 'string' && row.Name.trim() ? row.Name.trim() : null;
    if (!name) { refused.push({ name: null, reason: 'a row without a Name' }); continue; }
    const conds = [];
    let bad = null;
    for (const [k0, v] of Object.entries(row)) {
      if (k0 === 'Name') continue;
      const k = canon(k0);
      if (BOOL_CONDITIONS.includes(k) && typeof v === 'boolean') conds.push({ key: k, not: !v, values: null });
      else if (LIST_CONDITIONS.includes(k) && Array.isArray(v) && v.every(Number.isInteger)) conds.push({ key: k, not: false, values: Object.freeze([...v]) });
      else { bad = `${k0} is not a condition the grammar knows`; break; }
    }
    if (bad) refused.push({ name, reason: bad });
    else rules.push(Object.freeze({ name, conds: Object.freeze(conds.map(Object.freeze)) }));
  }
  return { rules: Object.freeze(rules), refused };
}

/** `UserDefined.txt` to rules: `#` comments and blank lines skipped; `Name = cond, cond`; a cond `[Not] Key [n n n]`. */
export function rulesFromUserDefined(text) {
  const rules = [];
  const refused = [];
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    const name = eq > 0 ? line.slice(0, eq).trim() : '';
    if (!name) { refused.push({ name: null, reason: `no "Name =" on: ${line}` }); continue; }
    const conds = [];
    let bad = null;
    for (const part of line.slice(eq + 1).split(',')) {
      const words = part.trim().split(/\s+/).filter(Boolean);
      if (!words.length) continue;
      const not = words[0].toLowerCase() === 'not';
      if (not) words.shift();
      const k = canon(words.shift() ?? '');
      if (!known(k)) { bad = `${k || '(empty)'} is not a condition the grammar knows`; break; }
      if (BOOL_CONDITIONS.includes(k)) {
        if (words.length) { bad = `${k} takes no parameters`; break; }
        conds.push({ key: k, not, values: null });
      } else {
        if (!words.length || !words.every((w) => /^\d+$/.test(w))) { bad = `${k} needs whole-number parameters`; break; }
        conds.push({ key: k, not, values: Object.freeze(words.map(Number)) });
      }
    }
    if (bad) refused.push({ name, reason: bad });
    else rules.push(Object.freeze({ name, conds: Object.freeze(conds.map(Object.freeze)) }));
  }
  return { rules: Object.freeze(rules), refused };
}

/** One condition against the state: a yes/no key reads false when absent; a list key matches when the state's value is in the list. */
export function conditionHolds(cond, state) {
  const v = state?.[cond.key];
  const holds = cond.values ? Number.isInteger(v) && cond.values.includes(v) : v === true;
  return cond.not ? !holds : holds;
}

/** The first rule whose every condition holds, or null - the playlist folder to draw from. */
export function playlistFor(rules, state) {
  for (const r of rules) if (r.conds.every((c) => conditionHolds(c, state))) return r.name;
  return null;
}
