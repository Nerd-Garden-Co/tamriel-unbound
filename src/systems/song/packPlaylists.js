// the playlist FOLDER door over MB-0's condition law (dynamicPlaylists.js) - a sound pack's
// `Sound/DynAmbience/Playlists/*.json` rows (Dynamic Ambience) and `Sound/DynMusic/UserDefined.txt` lines (Dynamic
// Music) name folders, and the folders hold the tracks (`Sound/DynAmbience/<Folder>/*.ogg`, `Sound/DynMusic/<Folder>/
// *.ogg`). Dynamic Music's two built-in folders ride beside the user-defined rules: `MainMenu` at the start menu and
// `Combat` while a fight stands, both before any rule, as the mod plays them.
import { rulesFromJson, rulesFromUserDefined, conditionHolds } from './dynamicPlaylists.js';

export const AMBIENCE_ROOT = 'DynAmbience';
export const MUSIC_ROOT = 'DynMusic';
/** Dynamic Music's own folders, outside the UserDefined grammar: the start menu's and the fight's. */
export const BUILTIN_FOLDERS = Object.freeze({ MainMenu: 'StartMenu', Combat: 'Combat' });
const TRACK = /\.(ogg|mp3|wav|flac|m4a)$/i;

/**
 * One root's door over a pack's `Sound/` listing (`rel` paths below `Sound/`, packDoors.js packSoundFiles) with
 * `readText(rel)` for the rule files (a json's parsed rows, a txt's text; null for none).
 * `{ rules, refused, folders: Map name -> [rel] (name order), ruleFiles: [rel] }`.
 */
export function playlistDoor(rels, root, readText = () => null) {
  const sorted = [...rels].sort();
  const rules = [];
  const refused = [];
  const ruleFiles = [];
  const folders = new Map();
  for (const rel of sorted) {
    if (!rel.startsWith(`${root}/`)) continue;
    const below = rel.slice(root.length + 1);
    const json = /^Playlists\/[^/]+\.json$/i.test(below);
    const txt = /^UserDefined\.txt$/i.test(below);
    if (json || txt) {
      ruleFiles.push(rel);
      const text = readText(rel);
      const r = json ? rulesFromJson(text) : rulesFromUserDefined(text);
      rules.push(...r.rules);
      refused.push(...r.refused.map((x) => ({ ...x, file: rel })));
      continue;
    }
    const m = /^([^/]+)\/([^/]+)$/.exec(below);
    if (!m || m[1] === 'Playlists' || !TRACK.test(m[2])) continue;
    if (!folders.has(m[1])) folders.set(m[1], []);
    folders.get(m[1]).push(rel);
  }
  return { rules: Object.freeze(rules), refused, folders, ruleFiles };
}

/** The folder to draw from: a built-in that holds (and has tracks) first, else the FIRST rule that holds whose
 *  folder has tracks - a rule naming an empty folder is passed over, so a curated subset leaves the next rule its
 *  turn. Null when nothing holds. */
export function folderFor(door, state, builtins = BUILTIN_FOLDERS) {
  for (const [folder, flag] of Object.entries(builtins)) if (state?.[flag] === true && door.folders.get(folder)?.length) return folder;
  for (const r of door.rules) {
    if (!door.folders.get(r.name)?.length) continue;
    if (r.conds.every((c) => conditionHolds(c, state))) return r.name;
  }
  return null;
}
