// THE GRAPHICS
// PRESET. One choice over the settings that cost the most - how far the land is drawn, the grass, the clouds, the
// ground's sharpness into the distance, the water and the real windows - each a Features row whose own note says it is the one
// to turn down when the game runs slow (systems/features.js). HIGH IS HOW THE GAME SHIPS: every value in it is its row's
// default, so a player who never touched them reads High, not Custom (test/systems/org2_options.test.js holds it to the rows'
// own defaults). Render scale is not in it - it is the picture's resolution, a choice of its own on the same page.
//
// A preset is the rows' VALUES, never their labels or positions: each is written through the row's own door (the
// menu's tileStates, so a lane's second store - land view's TerrainDistance - moves with it), and read back the same
// way to say which preset the rows stand at, or Custom when they stand at none.

/** The rows a preset sets, in the order the page draws them. */
export const PRESET_ROWS = Object.freeze(['land-view-distance', 'grass', 'cloud-quality', 'ground-sharpness', 'water-quality', 'real-windows']);   // and the real windows - off on Low, the rooms alone on Medium, the view out too from High

export const GRAPHICS_PRESETS = Object.freeze([
  Object.freeze({ id: 'low', label: 'Low', values: Object.freeze({ 'land-view-distance': 3, grass: 0.25, 'cloud-quality': 'lo', 'ground-sharpness': 'off', 'water-quality': 'simple', 'real-windows': 'off' }) }),
  Object.freeze({ id: 'medium', label: 'Medium', values: Object.freeze({ 'land-view-distance': 4, grass: 0.5, 'cloud-quality': 'lo', 'ground-sharpness': 'default', 'water-quality': 'simple', 'real-windows': 'rooms' }) }),
  // the Steam Deck's tier - Medium's CPU rows (the land radius and the grass are what the
  // Deck's four cores pay for) with High's clouds and real windows (its GPU holds medium with room to spare); the
  // native client picks it on its own under SteamDeck=1 (tuo-perf Deck.PresetAuto), with the render scale at 75%
  // and the FSR 1 upscale beside it - those two are rows of their own, as the note above says. It sits between
  // Medium and High so the tiers still climb in land radius (the test's order).
  Object.freeze({ id: 'deck', label: 'Steam Deck', values: Object.freeze({ 'land-view-distance': 4, grass: 0.5, 'cloud-quality': 'default', 'ground-sharpness': 'default', 'water-quality': 'simple', 'real-windows': 'full' }) }),
  Object.freeze({ id: 'high', label: 'High', values: Object.freeze({ 'land-view-distance': 5, grass: 1, 'cloud-quality': 'default', 'ground-sharpness': 'default', 'water-quality': 'full', 'real-windows': 'full' }) }),
  Object.freeze({ id: 'ultra', label: 'Ultra', values: Object.freeze({ 'land-view-distance': 6, grass: 1, 'cloud-quality': 'hi', 'ground-sharpness': 'max', 'water-quality': 'full', 'real-windows': 'full' }) }),
]);

/** The preset the rows stand at, or null (Custom). `valueOf(id)` reads a row's current value. */
export function presetNow(valueOf) {
  return GRAPHICS_PRESETS.find((p) => PRESET_ROWS.every((id) => String(valueOf(id)) === String(p.values[id]))) ?? null;
}
