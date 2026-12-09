// WHAT IS TRUE OF THIS DEVICE'S OWN PLAYER, offline as well as on. The relay reads a player's glyphs off the signed
// token for everybody else; for the player's own screen the account service's last word is kept on the stored session
// (net/accountClient.js adoptIdentity - a token's glyphs, a wardrobe's), and read here.
// and when this device last chose the name its player wears online (ownNameAsAt) - the same.
import { storedSession, SESSION_KEY } from '../net/accountClient.js';
import { appStorage } from './appStorage.js';

/** The glyphs the service last stated for this device's session, or none. The raw stored string is memoised, so a
 *  per-frame reader parses nothing twice. */
let _raw;
let _glyphs = [];
let _nameAsAt = null;
function read(storage) {
  let raw = null;
  try { raw = storage?.getItem?.(SESSION_KEY) ?? null; } catch { raw = null; }
  if (raw === _raw) return;
  _raw = raw;
  const s = storedSession(storage);
  _glyphs = Array.isArray(s?.glyphs) ? s.glyphs : [];
  _nameAsAt = Number.isSafeInteger(s?.nameAsAt) && s.nameAsAt > 0 ? s.nameAsAt : null;
}
export function ownGlyphs(storage = appStorage()) { read(storage); return _glyphs; }
/** the moment the service took a choice of name made on this device (ui/accountFlow.js chooseName), or null -
 *  per frame, where the world host asks whether the room must hear the new name (scenes/world.js nameAsFrame). */
export function ownNameAsAt(storage = appStorage()) { read(storage); return _nameAsAt; }
