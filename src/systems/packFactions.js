// @ts-check
// MB-G: THE FACTIONS DOOR - `vendor/<pack>/Factions/*.json`, the rows a mod's
// own `RegisterCustomFaction` calls lay down (FactionFile.cs :702-719), read for the packs that resolved on.
//
// A LEAF beside packDoors.js's other arms: pure over a glob table, so the node twin hands it a folder read from disk
// and the browser hands it Vite's glob. A row the reader cannot name is REFUSED and listed, never guessed at: an id
// FACTION.TXT already holds is DFU's own `return false`, and a row without an id or a name is no faction at all.

import { registerCustomFaction, customFactions } from '../formats/factionFile.js';

export const PACK_GUILD_FORMAT = 'tuo-pack-guild/1';

/** `vendor/<pack>/Factions/<name>.json` for the vendors named - `[{ vendor, file, load }]`, vendor then file order. */
export function packFactionFiles(vendors, files) {
  const out = [];
  for (const [path, load] of Object.entries(files)) {
    const m = /vendor\/([^/]+)\/Factions\/([^/]+)\.json$/.exec(path);
    if (m && vendors.includes(m[1])) out.push({ vendor: m[1], file: m[2], load });
  }
  return out.sort((a, b) => (a.vendor === b.vendor ? (a.file < b.file ? -1 : 1) : a.vendor < b.vendor ? -1 : 1));
}

/** The rows of one read document, refusing what is not a faction: `{ rows, refused }`. */
export function packFactionRows(doc) {
  const rows = [], refused = [];
  if (doc?.format !== PACK_GUILD_FORMAT) return { rows, refused: [`format must be ${PACK_GUILD_FORMAT}`] };
  for (const f of doc.factions ?? []) {
    if (!Number.isInteger(f?.id) || f.id <= 0) { refused.push(`a faction with no id: ${JSON.stringify(f)?.slice(0, 60)}`); continue; }
    if (typeof f.name !== 'string' || !f.name) { refused.push(`faction ${f.id} has no name`); continue; }
    rows.push(Object.freeze({ ...f }));
  }
  return { rows, refused };
}

/**
 * RegisterCustomFaction over the rows, in the order they are read: a row whose id FACTION.TXT or an earlier pack
 * already holds is refused by the registry itself (DFU's `false`) and counted, as the mods' own
 * "Faction id's are already in use" line says it. Answers `{ laid, taken }`.
 */
export function layPackFactions(rows) {
  let laid = 0; const taken = [];
  for (const f of rows) {
    if (registerCustomFaction(f.id, f)) laid++;
    else taken.push(f.id);
  }
  return { laid, taken };
}

/** The custom-faction rows a pack laid, by id - what the standing reader and the talk host read back. */
export const packFactionOf = (id) => customFactions().get(Number(id)) ?? null;
