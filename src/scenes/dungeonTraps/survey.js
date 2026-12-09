// Gathered from the RDB blocks as the Rust twin's survey does, so two players in one dungeon lay the same traps: only
// block editor markers (archive 199) and fixed-treasure flats (archive 216) feed it, never sprite flats.

const EDITOR_FLATS_ARCHIVE = 199;
const FIXED_TREASURE_ARCHIVE = 216;
const RANDOM_TREASURE_RECORD = 11;
const ENTER_RECORD = 8;
const START_RECORD = 10;
// QUEST_MARKER_RECORDS and the random-treasure record are the Rust survey's (survey.rs): a start/quest marker clears
// a spot, a random-treasure marker both seeds a pile and clears it.
const QUEST_MARKER_RECORDS = Object.freeze([10, 18]);

const editorLabel = (record) => (record === ENTER_RECORD ? 'enter' : record === START_RECORD ? 'start' : null);

/**
 * Build the trap survey from the dungeon's blocks.
 *   blocks: [{ originX, originZ, layout: { markers: [{ x, y, z, archive?, record }], waterLevel, castleBlock } }]
 *   doors:  [{ id, center, bounds, closed, plain }] - already in world metres (the ActionSystem's live doors)
 *   player: [x, y, z] | null
 *   frame:  { right, forward } - identity in the Rust (the build lays every block in world axes)
 * Mirrors crates/tuo-stages/src/dungeon_traps_host/survey.rs branch-for-branch.
 */
export function trapSurvey(blocks, { mapId = 0, locationName = '', doors = [], player = null, frame = { right: [1, 0, 0], forward: [0, 0, 1] } } = {}) {
  const flats = [];
  const treasure = [];
  const loots = [];
  const markers = [];
  for (const b of blocks ?? []) {
    const water = b.layout.waterLevel !== 10000 && Number.isFinite(b.layout.waterLevel) ? b.layout.waterLevel : null;
    for (const m of b.layout.markers ?? []) {
      const pos = [m.x + b.originX, m.y, m.z + b.originZ];
      if (m.archive === FIXED_TREASURE_ARCHIVE) {
        loots.push(pos);
        continue;
      }
      if (m.archive != null && m.archive !== EDITOR_FLATS_ARCHIVE) continue; // a non-editor archived flat is not a trap input
      if (m.record === RANDOM_TREASURE_RECORD) {
        treasure.push(pos);
        loots.push(pos);
      }
      if (QUEST_MARKER_RECORDS.includes(m.record)) markers.push(pos);
      flats.push({ pos, archive: EDITOR_FLATS_ARCHIVE, record: m.record, editor: editorLabel(m.record), waterLevel: water });
    }
  }
  return {
    mapId,
    locationName,
    cityCastle: (blocks ?? []).some((b) => !!b.layout.castleBlock), // the castle word is the block flag in both trees - no dungeon type is read (survey.rs)
    waterLevel: null,
    frame,
    flats,
    treasure,
    loots,
    doors,
    markers,
    actionBounds: [],
    playerAt: player,
  };
}
