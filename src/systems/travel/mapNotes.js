// the travel map's player markers and its dungeon status - a pure store the classic window, the held map
// and the save all read, so a note written on one skin is on the other and survives a reload.
//
// A marker is anchored to a LOCATION (mapId) or to a bare map pixel (x, y); its text is bounded and stripped of
// control characters, its icon and colour come from fixed sets, and the store caps how many it keeps. A dungeon's
// status is none / started / cleared, settable from the map's popup and by code (markDungeonStarted/Cleared) for the
// host to call when a dungeon is entered or its quest target cleared.
//
// The save rides DFU's per-mod slot (systems/modSaveData.js, vendor 'travel-map-notes'), registered at module load,
// so TravelMapSaveData's own envelope keeps the shape every older save and pin already has.

import { registerModSaveData } from '../modSaveData.js';

/** The vendor this store's record rides under. */
export const MAP_NOTES_VENDOR = 'travel-map-notes';
/** How many markers the store keeps; the oldest is dropped past it. */
export const MAP_NOTES_MAX = 200;
/** A marker's text, in characters, after trimming. */
export const MAP_NOTE_TEXT_MAX = 60;
/** The fixed icon set; anything else restores as 'pin'. */
export const NOTE_ICONS = Object.freeze(['pin', 'star', 'skull', 'coin', 'quest', 'danger']);
/** The fixed colour set, as CSS hex; anything else restores as the first. */
export const NOTE_COLORS = Object.freeze(['#e8c66a', '#c8552e', '#7fa8d8', '#8fbf6a', '#b98fd8', '#d8d2c0']);
/** A dungeon's three states, in the order the popup cycles them. */
export const DUNGEON_STATES = Object.freeze(['none', 'started', 'cleared']);

let _notes = [];
let _seq = 0;
let _dungeons = new Map();   // mapId -> 'started' | 'cleared'

/** Strip control characters, collapse whitespace and bound the length - the one sanitiser every write goes through. */
export function sanitizeNoteText(text) {
  return String(text ?? '')
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAP_NOTE_TEXT_MAX);
}

const finiteOr = (v, fallback) => (Number.isFinite(v) ? v : fallback);

/** Every marker, oldest first, as copies. */
export function listNotes() { return _notes.map((n) => ({ ...n })); }

/** The markers anchored to one location. */
export function notesFor(mapId) {
  return _notes.filter((n) => n.mapId != null && n.mapId === mapId).map((n) => ({ ...n }));
}

/** One marker by id, or null. */
export function getNote(id) {
  const n = _notes.find((x) => x.id === id);
  return n ? { ...n } : null;
}

/**
 * Add a marker. `anchor` is { mapId } or { x, y } (map pixels). Answers the stored marker, or null when the text is
 * empty after sanitising or the anchor names nothing.
 */
export function addNote({ mapId = null, x = null, y = null, text = '', icon = 'pin', color = NOTE_COLORS[0], now = 0 } = {}) {
  const body = sanitizeNoteText(text);
  const anchored = mapId != null ? Number.isFinite(mapId) : (Number.isFinite(x) && Number.isFinite(y));
  if (!body || !anchored) return null;
  const note = {
    id: `n${++_seq}`,
    mapId: mapId != null ? mapId : null,
    x: mapId != null ? null : Math.trunc(x),
    y: mapId != null ? null : Math.trunc(y),
    text: body,
    icon: NOTE_ICONS.includes(icon) ? icon : 'pin',
    color: NOTE_COLORS.includes(color) ? color : NOTE_COLORS[0],
    created: finiteOr(now, 0),
    updated: finiteOr(now, 0),
  };
  _notes.push(note);
  if (_notes.length > MAP_NOTES_MAX) _notes = _notes.slice(_notes.length - MAP_NOTES_MAX);
  return { ...note };
}

/** Edit a marker's text, icon or colour; answers whether it changed. */
export function editNote(id, { text, icon, color, now = 0 } = {}) {
  const note = _notes.find((x) => x.id === id);
  if (!note) return false;
  let changed = false;
  if (text !== undefined) {
    const body = sanitizeNoteText(text);
    if (!body) return false;
    if (body !== note.text) { note.text = body; changed = true; }
  }
  if (icon !== undefined && NOTE_ICONS.includes(icon) && icon !== note.icon) { note.icon = icon; changed = true; }
  if (color !== undefined && NOTE_COLORS.includes(color) && color !== note.color) { note.color = color; changed = true; }
  if (changed) note.updated = finiteOr(now, note.updated);
  return changed;
}

/** Remove a marker; answers whether it was there. */
export function removeNote(id) {
  const at = _notes.findIndex((x) => x.id === id);
  if (at < 0) return false;
  _notes.splice(at, 1);
  return true;
}

/** A dungeon's status; 'none' for one never marked. */
export function dungeonStatusOf(mapId) {
  if (mapId == null || !Number.isFinite(mapId)) return 'none';
  return _dungeons.get(mapId) ?? 'none';
}

/** Every dungeon status as a plain object, for the save and the map's badges. */
export function dungeonStatuses() { return Object.fromEntries(_dungeons); }

/** Set a dungeon's status; answers the status now held. 'none' clears the row. */
export function setDungeonStatus(mapId, status) {
  if (mapId == null || !Number.isFinite(mapId) || !DUNGEON_STATES.includes(status)) return dungeonStatusOf(mapId);
  if (status === 'none') _dungeons.delete(mapId);
  else _dungeons.set(mapId, status);
  return dungeonStatusOf(mapId);
}

/** The host seam: a dungeon was entered. Never downgrades a cleared one. */
export function markDungeonStarted(mapId) {
  if (dungeonStatusOf(mapId) === 'cleared') return 'cleared';
  return setDungeonStatus(mapId, 'started');
}

/** The host seam: a dungeon's quest target is done. */
export function markDungeonCleared(mapId) { return setDungeonStatus(mapId, 'cleared'); }

/** The status after one press of the popup's cycle: none -> started -> cleared -> none. */
export function cycleDungeonStatus(mapId) {
  const at = DUNGEON_STATES.indexOf(dungeonStatusOf(mapId));
  return setDungeonStatus(mapId, DUNGEON_STATES[(at + 1) % DUNGEON_STATES.length]);
}

/** The store as the save writes it. */
export function mapNotesSaveData() {
  return {
    notes: _notes.map((n) => ({ ...n })),
    dungeons: dungeonStatuses(),
  };
}

/** A load REPLACES both halves; a save without the record (or a null one) clears them. */
export function restoreMapNotesSaveData(data) {
  _notes = [];
  _dungeons = new Map();
  _seq = 0;
  for (const raw of data?.notes ?? []) {
    if (!raw || typeof raw !== 'object') continue;
    const text = sanitizeNoteText(raw.text);
    if (!text) continue;
    const mapId = Number.isFinite(raw.mapId) ? raw.mapId : null;
    const x = Number.isFinite(raw.x) ? Math.trunc(raw.x) : null;
    const y = Number.isFinite(raw.y) ? Math.trunc(raw.y) : null;
    if (mapId == null && (x == null || y == null)) continue;
    _seq += 1;
    _notes.push({
      id: typeof raw.id === 'string' && raw.id ? raw.id : `n${_seq}`,
      mapId, x: mapId != null ? null : x, y: mapId != null ? null : y,
      text,
      icon: NOTE_ICONS.includes(raw.icon) ? raw.icon : 'pin',
      color: NOTE_COLORS.includes(raw.color) ? raw.color : NOTE_COLORS[0],
      created: finiteOr(raw.created, 0),
      updated: finiteOr(raw.updated, 0),
    });
    if (_notes.length >= MAP_NOTES_MAX) break;
  }
  for (const [k, v] of Object.entries(data?.dungeons ?? {})) {
    const id = Number(k);
    if (Number.isFinite(id) && (v === 'started' || v === 'cleared')) _dungeons.set(id, v);
  }
  return mapNotesSaveData();
}

/** A new game (and every test) starts empty. */
export function resetMapNotes() {
  _notes = [];
  _dungeons = new Map();
  _seq = 0;
}

/** The per-mod save slot: registered once, at module load, so no host seam is needed to carry the record. */
registerModSaveData(MAP_NOTES_VENDOR, {
  newSaveData: () => ({ notes: [], dungeons: {} }),
  getSaveData: () => mapNotesSaveData(),
  restoreSaveData: (rec) => { restoreMapNotesSaveData(rec); },
  newGame: () => resetMapNotes(),
});
