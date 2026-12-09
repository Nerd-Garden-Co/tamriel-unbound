// The Steam Deck's in-game defaults, seeded into the shell's own store on the first
// launch under gamescope. app/steam/deck-prefs/ holds the two pref blobs in the exact shape app/lib/fileStorage.cjs
// keeps under <userData>/Prefs/<key> (dagger.settings.v1 and dagger.ui.v1, one JSON file each), so the seed is a
// copy, never a merge: a Prefs/ folder that already exists is a player's, and nothing in it is touched. Off the Deck
// (SteamDeck unset) nothing happens either, so a desktop install never wakes up with deck glyphs.
//
// Plain Node, no Electron imports - test/tooling/deck_prefs.test.js drives it over a temp folder.

'use strict';

const fs = require('node:fs');
const path = require('node:path');

/** Where the shipped blobs live, beside the Steam Input layout. */
const DECK_PREFS_DIR = path.join(__dirname, '..', 'steam', 'deck-prefs');
/** fileStorage.cjs's PREFS_DIR, restated: the seed writes where the store reads. */
const PREFS_DIR = 'Prefs';

/** The Deck's Game Mode marks its children with SteamDeck=1 (the same door main.cjs reads for the fullscreen launch). */
const onDeck = (env) => env?.SteamDeck === '1';

/**
 * Seed <root>/Prefs/ from `from` when this is a Deck launch and no Prefs/ exists yet. Answers what it did:
 * { seeded, reason, files } - `reason` is 'not-deck' | 'prefs-exist' | 'no-blobs' | 'seeded'.
 */
function seedDeckPrefs(root, { env = process.env, from = DECK_PREFS_DIR } = {}) {
  if (!onDeck(env)) return { seeded: false, reason: 'not-deck', files: [] };
  const prefs = path.join(root, PREFS_DIR);
  if (fs.existsSync(prefs)) return { seeded: false, reason: 'prefs-exist', files: [] };
  let names = [];
  try { names = fs.readdirSync(from).filter((n) => !n.startsWith('.')).sort(); } catch { names = []; }
  if (!names.length) return { seeded: false, reason: 'no-blobs', files: [] };
  fs.mkdirSync(prefs, { recursive: true });
  const files = [];
  for (const name of names) {
    const src = path.join(from, name);
    if (!fs.statSync(src).isFile()) continue;
    // temp-then-rename, as the store's own writes are: a crash mid-copy leaves no half file for the store to parse
    const dest = path.join(prefs, name);
    const tmp = `${dest}.tmp-${process.pid}`;
    fs.copyFileSync(src, tmp);
    fs.renameSync(tmp, dest);
    files.push(name);
  }
  return { seeded: true, reason: 'seeded', files };
}

module.exports = { DECK_PREFS_DIR, PREFS_DIR, onDeck, seedDeckPrefs };
