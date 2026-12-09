// @ts-check
// ═══════════════════════════════════════════════════════════════════
// The profile mark is a portrait of the last character played, not a button: a round rimmed frame with the account's name and that character's line beside it.
// The gem stays as a jewel on the rim: filled with a session, hollow without, so signed-in state reads at a glance through the redraw.
// The face is a promise and the portrait is on screen before it: a hooded silhouette stands in until the face lands, or for good when there is no face to draw.

/**
 * The character the portrait shows: the most recent save whose
 * character is FINISHED and carries its identity. A save written in
 * the middle of chargen has no face chosen yet, and one from before
 * S3c/U9 stored no race - loadFace would draw a Breton default for it,
 * which is a stranger's face, not yours. `saves` are most recent first.
 * @param {Array<{race?: string|null, chargenDone?: boolean}>} saves
 */
export function portraitSave(saves) {
  return (saves ?? []).find((s) => s && s.chargenDone !== false && typeof s.race === 'string' && s.race) ?? null;
}

/**
 * PROFILE2: the character the portrait shows ON THE PAUSE SCREEN - the one being played, not the newest save. Paused,
 * the newest save may be another character's (a second character saved from the door, a load of an older one), and
 * the player in the game is the one whose skin the card changes. The live entity carries the same identity fields a
 * save does (race, gender, faceIndex, name, level - net/remotePlayers.js composeLook reads the first three off it);
 * with no race it is no character yet, and the silhouette stands.
 * @param {{race?: string|null, gender?: string, faceIndex?: number, name?: string, level?: number}|null|undefined} entity
 */
export function liveCharacter(entity) {
  if (!entity || typeof entity.race !== 'string' || !entity.race) return null;
  return { name: entity.name, level: entity.level, race: entity.race, gender: entity.gender, faceIndex: entity.faceIndex };
}

/** The caption's second line: whose face this is. */
export function characterLine(save) {
  if (!save) return 'No character yet';
  return [save.name || 'Unnamed', Number.isFinite(save.level) ? `level ${save.level}` : null].filter(Boolean).join(' \u00b7 ');
}

/**
 * The mark. `doc` the document (the pins hand a fake).
 * @param {Document} doc
 * @param {{session?: {name?: string}|null, save?: object|null,
 *          face?: HTMLCanvasElement|Promise<HTMLCanvasElement|null>|null, onOpen?: () => void}} [opts]
 */
export function profileBadge(doc, { session = null, save = null, face = null, onOpen = () => {} } = {}) {
  const el = (t, cls, txt) => {
    const n = doc.createElement(t);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  };
  const b = el('button', 'px-profile');
  b.type = 'button';
  b.setAttribute('aria-label', session
    ? `Profile: ${session.name ?? 'signed in'}${save ? `, playing ${characterLine(save)}` : ''}`
    : 'Sign in or create an account');

  // ── THE PORTRAIT ────────────────────────────────────────────────
  const frame = el('span', 'px-portrait');
  frame.setAttribute('aria-hidden', 'true');
  const stand = el('span', 'px-silhouette');
  frame.append(stand);
  const show = (art) => {
    if (!art) return;
    stand.remove();
    frame.append(art);
    frame.className = 'px-portrait has-face';
  };
  if (face && typeof (/** @type {any} */ (face).then) === 'function') {
    /** @type {Promise<HTMLCanvasElement|null>} */ (face).then(show).catch(() => {});
  } else show(face);
  frame.append(el('span', `px-profilegem${session ? ' on' : ''}`, session ? '\u25c6' : '\u25c7'));
  b.append(frame);

  // ── THE CAPTION ─────────────────────────────────────────────────
  const words = el('span', 'px-profiletext');
  words.append(el('span', 'px-profilename', session?.name ?? 'Sign in'));
  words.append(el('span', 'px-profilesub', characterLine(save)));
  b.append(words);

  b.onclick = () => onOpen();
  return b;
}
