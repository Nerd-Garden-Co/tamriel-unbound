// @ts-check
// Neither Go server frames a player's pose words on the partition rows, so on the Go lane they ride the place room's own
// `pose` frame, which the room validates and fans as the relay does. A word never moves a body: the row keeps its place,
// and a seat the room names that is lent to no row stands nothing.
import { POSE_HZ } from './online.js';
import { validPose } from './wire.js';

export const ROOM_WORDS_REFRESH_MS = 10_000;   // the room fans an unmoved pose to every listener in range this often (room/gates.go KeepaliveFanMs)
export const ROOM_PITCH_STEP = 0.1;   // radians: a look around under this is no news worth a frame to the whole room
const PLACE = new Set(['x', 'y', 'z', 'yaw', 'mv', 'wd', 'ts']);
const ROWS_KEPT = 64;

/** @param {any} p a validated pose  @param {boolean} [pitch] */
const wordsOf = (p, pitch = true) => Object.fromEntries(Object.entries(p).filter(([k]) => !PLACE.has(k) && (pitch || k !== 'pitch')));
/** @param {any} words  @param {any} w */
const wearing = (words, w) => (w ? validPose({ ...words, x: w.x, y: w.y, z: w.z, yaw: w.yaw, mv: w.mv, wd: w.wd }) ?? w : w);

/** @param {any} s the GoSession */
export function createGoRoomWords(s) {
  /** @type {Map<string, {row: any, seat: any, words: any}>} */
  const heard = new Map();
  /** @type {Map<string, any>} */
  const fallen = new Map();   // a removed row comes back as a new peer: a new life
  /** @type {{key: string, pitch: number, at: number, ws: any, room: string} | null} */
  let sent = null;

  /** @param {string} seatId */
  const rowOf = (seatId) => {
    for (const [row, seat] of s._seatOf) if (seat === seatId) return row;
    return null;
  };
  const prune = () => {
    for (const [id, h] of heard) if (s.peers.get(id) !== h.row) heard.delete(id);
    for (const [id, row] of fallen) if (s.peers.get(id) !== row) fallen.delete(id);
  };
  // laid on every waypoint, not arrived as a new one: a new waypoint at the row's place held a walking body still for a cadence at each word
  /** @param {any} seat  @param {any} words */
  const lay = (seat, words) => {
    seat.pose = wearing(words, seat.pose); seat.shown = wearing(words, seat.shown); seat.from = wearing(words, seat.from);
    for (const wp of seat.path ?? []) wp.pose = wearing(words, wp.pose);
  };
  /** @param {string} rowId  @param {any} row  @param {any} seat */
  const die = (rowId, row, seat) => {
    heard.delete(rowId);
    if (fallen.get(rowId) === row) return;
    fallen.set(rowId, row);
    const at = validPose({ ...(seat.shown ?? seat.pose ?? row.pose), dd: 1 });   // where this screen draws the body, not where the sender's frame put it
    if (at) s._deliver('peerDeath', () => s.onPeerDeath?.({ id: seat.id, look: seat.look ?? null, name: seat.name ?? null }, at, s.room));
  };

  return {
    /** @param {string} text  @param {number} now */
    hear(text, now) {
      if (!text.startsWith('{"t":"pose",')) return false;
      let m = null;
      try { m = JSON.parse(text); } catch { return false; }
      const pose = validPose(m?.p), id = typeof m?.id === 'string' ? m.id : null;
      const rowId = pose && id ? rowOf(id) : null;
      const row = rowId ? s.peers.get(rowId) : null, seat = id ? s.peers.get(id) : null;
      if (!row || !seat || !rowId) return true;
      if (pose.dd) { die(rowId, row, seat); return true; }
      if (fallen.get(rowId) === row) fallen.delete(rowId);
      if (s._goEntities.get(rowId)?.words) return true;   // a server that frames the words on the row speaks for them
      const words = wordsOf(pose);
      heard.set(rowId, { row, seat, words });
      if (heard.size > ROWS_KEPT) prune();
      lay(seat, words);
      seat.seenAt = now;
      return true;
    },
    /** The words a row wears, while the seat they came from is still that row's player. @param {string} rowId */
    of(rowId) {
      const h = heard.get(rowId);
      if (!h) return null;
      if (s.peers.get(rowId) === h.row && s.peers.get(h.seat.id) === h.seat && rowOf(h.seat.id) === rowId) return h.words;
      heard.delete(rowId);
      return null;
    },
    /** @param {string} id a row's id or its lent seat's */
    fallen(id) {
      if (!fallen.size) return false;
      const rowId = fallen.has(id) ? id : rowOf(id);
      return !!rowId && fallen.get(rowId) === s.peers.get(rowId);
    },
    /** @param {any} pose  @param {number} now */
    send(pose, now) {
      if (!s.room || s._roomSaid !== s.room) return false;
      const p = validPose(pose);
      if (!p) return false;
      const key = JSON.stringify(wordsOf(p, false)), since = now - (sent?.at ?? -Infinity);
      const news = !sent || sent.ws !== s._ws || sent.room !== s.room || key !== sent.key || Math.abs(p.pitch - sent.pitch) > ROOM_PITCH_STEP;
      if (!(since >= ROOM_WORDS_REFRESH_MS || (news && since >= 1000 / POSE_HZ))) return false;
      if (!s._send({ t: 'pose', p: { ...pose, ts: s._stampTs() } })) return false;
      sent = { key, pitch: p.pitch, at: now, ws: s._ws, room: s.room };
      if (fallen.size > ROWS_KEPT) prune();
      return true;
    },
  };
}
