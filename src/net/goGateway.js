// @ts-check
// GO-GATEWAY: THE OPT-IN BROWSER/DESKTOP CLIENT OF THE GO GATEWAY (backend-go, `tuo.gameplay.v1`).
//
// THE DEFAULT ON A GO BOX: a build made with a gateway (BUILT_GO_GATEWAY below) plays on it. A build without
// one, a node test and the dev page keep the relay (DEFAULT_SERVER) unless a host hands the scene a GoSession
// in place of an OnlineSession (see `goGatewayEnabled`).
//
// One class, `GoSession extends OnlineSession`, so every reader of the session's surface - `peers`,
// `drawable()`, `visible()`, `onChat`, `status`, `statusLine()`, the smoothing in `_arrive` - keeps
// working unchanged. What changes is the wire underneath:
//   - binary protobuf frames (the subset of tuo_gameplay_v1.proto the client speaks, hand-coded below so
//     the client takes no new dependency);
//   - the ticket rides a `__Host-tuo_ws_ticket` cookie the account service sets (browser) or a
//     `tuo.ticket.<t>` subprotocol (desktop/tests) - never a URL;
//   - v1.2: every JSON-relay send (`sendHit`, `sendWild`, the `_send` of the
//     52 types) rides the envelope's `relay_json` member (field 17) as UTF-8 bytes, and the room's JSON answers come
//     back as `server_relay_json` (27) into `_receive` unchanged - so every reader of the session's surface in
//     world.js keeps working with no edit. The Go gateway closes on a text frame, so the socket the session holds is
//     a tunnel that turns a string into that envelope; a 1.1 gateway (no room) drops the lane and keeps the socket.
//
// THE FRAME. The server stands its rows in the level frame (backend levelframe, partd geo::frame), which the wire's
// native units map onto by a fixed law: a row is drawn at `anchor + its server position * UNITS_PER_M` for x and z,
// `anchor` being that frame's origin (goTravel.js LEVEL_ORIGIN); the pose's y is already scene metres (world.js sends
// native x/z and a metre y), so y crosses unscaled. The player's pose stays authoritative locally (the client is not
// reconciled to the server), so my own row drifts from my feet and a relocation re-stands it by a travel word
// (goTravel.js); neither moves the frame, so neither moves a peer, a foe or a struck point drawn in it.
// Known limits (said, not hidden): title and guild do not travel on this wire yet (display names and looks do since
// v1.1: Entity.display_name, Entity.look; a peer from an older server is a nameless default body until it chats).
import { OnlineSession, POSE_HZ, BACKOFF_MIN_MS, BACKOFF_MAX_MS, REHELLO_GAP_MS } from './online.js';
import { GoSeat, GoSeats, relayKeyOf } from './goSeat.js';
import { staffBadges } from './staffGlyph.js';   // MOD PAGE M4: the shield a peer's row wears
import { trustedServerParam } from './trustedServer.js';
import { PIXEL_UNITS, validPose, charIdOf, MAINTENANCE, protocolMismatchField, buildIdOf, channelOf, DEV_BUILD_ID, whoIdOf, CLOSE_BUSY, BUSY_TOKEN_UNREAD } from './wire.js';
import { BUILT_CHANNEL, BUILT_BUILD_ID, BUILT_GATEWAY_URL, dialable } from './builtServices.js';   // the channel, build id and gateway a build was made for
import { loginQueueOf, queueHoldMs, realmHeldOf, doorRefusalOf } from './loginQueue.js';   // a mint held back by the login queue
import { PIXEL_M } from './gate/gateLaw.js';
import { goLookToLook } from './goLook.js';
import { serverSaidHeld } from './pvpHold.js';
import { t } from '../systems/textManager.js';   // the hello's held_features (field 14)
import { goPaces, goPace, gaitOfPose } from './goPace.js';   // the server's speed law: the pace an input's forward is a share of
import { PEER_WORDS, decodePeerWords, requestIdHex, decodeEnvelope } from './goGatewayDecode.js';   // the reading half of this wire
import { createGoTravel, LEVEL_ORIGIN } from './goTravel.js';   // the travel word: a relocation re-stands my row, never a re-dial
import { createGoRoomWords } from './goRoomWords.js';   // the pose words ride the place room's pose frame: no partition row carries them
export { PEER_WORDS, decodePeerWords, requestIdHex, decodeEnvelope };
import { GoKeepalive, keepEvery, GO_IDLE_INPUT_MS } from './goKeepalive.js';   // the still input; its clock is a worker's, which a hidden page does not hold back
export { GO_IDLE_INPUT_MS, GO_IDLE_CHECK_MS, goEvery } from './goKeepalive.js';

export const GO_SUBPROTOCOL = 'tuo.gameplay.v1';
export const GO_TICKET_PREFIX = 'tuo.ticket.';
/** the ServerError code the gateway sends just before a `protocol_mismatch` close (hello.go ErrProtocolMismatch). */
export const GO_PROTOCOL_MISMATCH = 1005;
/** The ServerError code of a chat or partition request the server refused with the socket left open (gateway limits.go
 *  ErrChatRejected, partdrouter Router.reject). Its message is the daemon's own error text. */
export const GO_REQUEST_REFUSED = 1003;
/** The status line says a refusal for this long after the last one: a run of them (every input of a player the
 *  partition will not take) keeps it standing, a single refused line lets it go. */
export const GO_REFUSAL_SAY_MS = 10_000;
export const UNITS_PER_M = PIXEL_UNITS / PIXEL_M;   // 40 world units a metre
export const ACTION_RETRY_BASE_MS = 250;                // RETRY backoff: 250, 500, 1000, 2000 ms, capped
export const ACTION_RETRY_MAX_MS = 4000;
export const ACTION_MAX_ATTEMPTS = 6;                   // sends of one request_id before the client reports UNKNOWN
export const ACTION_ACK_MS = 3000;                      // no receipt in this long: resend the same request_id
/** BIO1: a player entity's id on the Go lane is the gateway's session id, `<account>:<character>` (cmd/tuo-server
 *  main.go part.Join(conn.SessionID())) - the character's UUID is its tail, vouched by the gateway's own claims. */
export const goEntityCharId = (id) => { const s = String(id ?? ''); const i = s.indexOf(':'); return i < 0 ? null : charIdOf(s.slice(i + 1)); };
export const GO_ROOM = 'go:main';                    // not a `world:` room, so `inRange` admits every peer the server sent
export const SEAT_IDS_KEPT = 4;   // my last seat ids a word may still name: a rider who spoke before my reconnect names the old one
/** The seat that stands now for the character a seat id named: `{ seat }`, that id while it stands, else the one seat
 *  the Go room has since named with the same character (a reconnect mints a new id), or null while none or two do.
 *  Null outright when the character was never said, and on the relay, whose seats name the character their hello claims. */
export function seatOfCharacter(s, id) {
  if (s?.lane !== 'go' || !id) return null;
  if (s.peers.has(id)) return { seat: id };
  const cid = s._known?.get(id)?.cid;
  if (!cid) return null;
  let seat = null;
  for (const [pid, p] of s.peers) {
    if (p.cid !== cid || s._goEntities?.has(pid)) continue;
    if (seat) return { seat: null };
    seat = pid;
  }
  return { seat };
}
// The interest list holds a character's row past the cell edge where its seat's room stops.
export function rowOfCharacter(s, id) {
  const cid = s.peers.get(id)?.cid ?? s._known?.get(id)?.cid;
  if (cid) for (const [rid, p] of s.peers) if (s._goEntities?.has(rid) && goEntityCharId(rid) === cid) return p;
  return null;
}

// ── protobuf wire: varints, fixed32 floats, length-delimited ─────────────────────────────────────────
const enc = new TextEncoder();

class Writer {
  constructor() { this.b = []; }
  varint(n) { let v = BigInt(n); while (v > 0x7fn) { this.b.push(Number(v & 0x7fn) | 0x80); v >>= 7n; } this.b.push(Number(v)); return this; }
  tag(field, wire) { return this.varint((field << 3) | wire); }
  uint(field, n) { if (!n) return this; return this.tag(field, 0).varint(n); }
  bool(field, v) { return v ? this.tag(field, 0).varint(1) : this; }
  float(field, v) { if (!v) return this; this.tag(field, 5); const d = new DataView(new ArrayBuffer(4)); d.setFloat32(0, v, true); for (let i = 0; i < 4; i++) this.b.push(d.getUint8(i)); return this; }
  bytes(field, u8) { this.tag(field, 2).varint(u8.length); for (const x of u8) this.b.push(x); return this; }
  string(field, s) { return s ? this.bytes(field, enc.encode(s)) : this; }
  msg(field, w) { return this.bytes(field, w.done()); }
  done() { return Uint8Array.from(this.b); }
}

export function encodeEnvelope(payloadField, inner, { major = 1 } = {}) {
  const w = new Writer().uint(1, major);
  return (inner instanceof Uint8Array ? w.bytes(payloadField, inner) : w.msg(payloadField, inner)).done();   // v1.2: a bytes payload (relay_json) beside the messages
}
/** v1.2: one relay frame's JSON text (wire.js parseClient's shape) as the envelope's relay_json member (field 17). */
export const encodeRelayJson = (text) => encodeEnvelope(17, enc.encode(String(text)));
/** v1.2: THE PEER WORDS - PeerWords' fields against the JSON pose keys wire.js validPose names, one row each:
 *  [field, key, kind]. The codec below is this table read forwards and back, so a renumbered field is one row here.
 *  @param {(v: number, i?: number) => number} [toM] the pose's units to the server's metres, told which axis it is on */
export function encodePeerWords(p, toM = (v) => v) {
  const w = new Writer();
  if (!p || typeof p !== 'object') return w.done();
  const hp = Array.isArray(p.hp) && p.hp.length === 3 ? p.hp.map(toM) : null;
  for (const [n, key, kind] of PEER_WORDS) {
    const v = key === 'hpx' ? hp?.[0] : key === 'hpy' ? hp?.[1] : key === 'hpz' ? hp?.[2] : p[key];
    if (v == null || !v) continue;
    if (kind === 'bool') w.bool(n, true);
    else if (kind === 'float') { if (Number.isFinite(v)) w.float(n, v); }
    else if (kind === 'sint') { if (Number.isInteger(v)) w.tag(n, 0).varint(v >= 0 ? 2 * v : -2 * v - 1); }
    else if (Number.isInteger(v) && v > 0) w.uint(n, v);
  }
  return w.done();
}
/** the Go gateway's protocol as this client speaks it (backend-go
 *  internal/gateway/limits.go ProtocolMajor / ProtocolMinor; the hello's minor must reach the server's minimum off the
 *  dev channel), and the four handshake fields the ClientHello carries (proto fields 3-6). */
export const GO_PROTOCOL_MAJOR = 1;
export const GO_PROTOCOL_MINOR = 2;   // v1.2: relay_json / server_relay_json, client_tick, PeerWords, the foe/cast/projectile rows, receipt damage
export const GO_DEFAULT_SIM_HZ = 20;   // the gateway's tick until the hello says sim_hz
export const GO_RELAY_FRAME_MAX = 16384;   // limits.go MaxInboundBytes: one relay_json envelope, UTF-8 bytes - a larger one would close the socket 1009
export const GO_ROOM_QUEUE_MAX = 32;   // JSON frames the tunnel holds while a seat's hello is on its way (the token mint's round trip); older ones drop first
export const GO_SEAT_ASKS_MAX = 5;   // a refusal that outlasts this many asks is not passing: the seat waits for a crossing or a new socket, and says why
export const GO_HELLO_RETRIES_MAX = 3;   // the gateway's hello deadline closes with a malformed hello's reason (hello.go AwaitClientHello): a busy thread's miss, re-dialled this many times in a row
export const GO_OPEN_RETRIES_MAX = 3;   // a refused ticket or an unmakeable socket: the next ask would only repeat it, so a few in a row and then the session says why
export const GO_RETRY_SPREAD = 0.5;   // a gateway restart drops every client at once: each retry lands in the last half of its rung, so the crowd's ticket mints spread out and no retry comes later than the rung did
export const GO_HEALTHY_MS = GO_IDLE_INPUT_MS;   // a hello alone proves nothing (a gateway can answer and drop at once): the session must outlive one keepalive period too, or its drop keeps climbing the ladder
export const goRetryMs = (/** @type {number} */ rung, rand = Math.random) => Math.round(rung * (1 - GO_RETRY_SPREAD * rand()));
export const goHelloStamp = (channel = BUILT_CHANNEL, buildId = BUILT_BUILD_ID) => ({ protocol_major: GO_PROTOCOL_MAJOR, protocol_minor: GO_PROTOCOL_MINOR, build_id: buildIdOf(buildId) ?? DEV_BUILD_ID, channel: channelOf(channel) ?? 'dev' });
/** The platform word the gateway counts a session under (session_labels.go: web, desktop, deck; anything else is other): the app is the page with the preload bridge, a tab has none, and the bridge says so when the app runs on a Deck. */
export const goHelloPlatform = (shell = /** @type {any} */ (globalThis).daggerShell) => (shell ? (shell.deck === true ? 'deck' : 'desktop') : 'web');
/** The ClientHello; `stamp` (goHelloStamp) adds the handshake fields - absent, the bytes are the pre-stamp vector's. */
export const encodeClientHello = (build = 'tuo-js', platform = 'web', stamp = null) => {
  const w = new Writer().string(1, build).string(2, platform);
  if (stamp) w.uint(3, stamp.protocol_major).uint(4, stamp.protocol_minor).string(5, stamp.build_id).string(6, stamp.channel);
  return encodeEnvelope(10, w);
};
export const encodeClientInput = ({ seq, forward = 0, right = 0, yaw = 0, sprint = false, weaponDrawn = false, clientTick = 0, gait = 0, words = null }) => {
  const w = new Writer().uint(1, seq).float(2, forward).float(3, right).float(4, yaw).bool(7, sprint).bool(10, weaponDrawn).uint(14, clientTick).uint(15, gait);   // v1.2: the view time the server rewinds to; the gait it paces the input by (on foot says nothing)
  if (words && words.length) w.bytes(16, words);   // v1.2: the pose's words, replicated as-is
  return encodeEnvelope(11, w);
};
export const CHAT_SCOPES = { SAY: 1, YELL: 2, WHISPER: 3, PARTY: 4, GUILD: 5 };
export const encodeChatSend = (text, scope = 'SAY', whisperTarget = '') =>
  encodeEnvelope(12, new Writer().uint(1, CHAT_SCOPES[scope] ?? 1).string(2, text).string(3, whisperTarget));

// ClientAction (field 16): request_id is EXACTLY 16 bytes (D21) and is the server's idempotency key; a RETRY resends the SAME bytes.
export const ACTION_STATUS = { APPLIED: 1, REJECTED: 2, RETRY: 3 };
export const ACTION_NOT_ENABLED = 1001;
// The proto's caps on the quest words: a longer word is refused here, so a wave the router could never stand costs no round trip.
export const QUEST_WORD_MAX = Object.freeze({ name: 64, symbol: 32, scene: 96 });
export const QUEST_REASON = Object.freeze({ QUEST_UNKNOWN: 12, QUEST_CAPPED: 13, NOT_HERE: 14, PARTNER_STANDS: 15 });
export const QUEST_DONE_WHY = Object.freeze({ ENDED: 1, HIDDEN: 2, DEATH_TRIGGER: 3 });
export const CAST_REASON = Object.freeze({ NO_SPELL: 18, NO_MAGICKA: 19, PARALYZED: 20 });
export const CAST_TARGET_MAX = 36;   // the partition's bound on a named target (partipc CastTargetMax): a longer one never leaves
export const CAST_ITEM_MAX = 36;   // the router's bound on an item's uid (persist ItemCastUIDMax): it refuses a longer one before any frame
const ZERO_ID = new Uint8Array(16);
const wordU32 = (n, what, min = 0) => { const v = n ?? 0; if (!Number.isInteger(v) || v < min || v > 0xffffffff) throw new Error(`${what} out of range`); return v; };
const wordM = (v, what) => { if (!Number.isFinite(v)) throw new Error(`${what} is no number`); return v; };
const wordText = (s, max, what, empty = false) => { const v = String(s ?? ''), n = enc.encode(v).length; if (n > max || (!n && !empty)) throw new Error(`${what}: 1..${max} bytes`); return v; };
/** One quest wave asked: the server stands the table's type and count, so mobileType and count are the client's word to cross-check.
 *  @param {{questUid: number, questName: string, symbol: string, scene: string, wave?: number, mobileType?: number, count?: number}} q */
export const encodeQuestFoesIntent = (q) => new Writer().uint(1, wordU32(q.questUid, 'quest_uid', 1)).string(2, wordText(q.questName, QUEST_WORD_MAX.name, 'quest_name'))
  .string(3, wordText(q.symbol, QUEST_WORD_MAX.symbol, 'symbol')).string(4, wordText(q.scene, QUEST_WORD_MAX.scene, 'scene')).uint(5, wordU32(q.wave, 'wave')).uint(6, wordU32(q.mobileType, 'mobile_type')).uint(7, wordU32(q.count, 'count'));
/** A wave ends; an empty symbol ends every symbol of the quest.  @param {{questUid: number, questName: string, symbol?: string, why?: number}} d */
export const encodeQuestDoneIntent = (d) => new Writer().uint(1, wordU32(d.questUid, 'quest_uid', 1)).string(2, wordText(d.questName, QUEST_WORD_MAX.name, 'quest_name'))
  .string(3, wordText(d.symbol, QUEST_WORD_MAX.symbol, 'symbol', true)).uint(4, wordU32(d.why, 'why'));
/** @param {{bookSlot: number, stdIndex?: number, aimYaw?: number, aimPitch?: number, targetEntityId?: string, itemId?: string}} c */
export const encodeCastIntent = (c) => new Writer().uint(1, wordU32(c.bookSlot, 'book_slot')).uint(2, wordU32(c.stdIndex, 'std_index'))
  .float(3, Number.isFinite(c.aimYaw) ? c.aimYaw : 0).float(4, Number.isFinite(c.aimPitch) ? c.aimPitch : 0).string(5, wordText(c.targetEntityId, CAST_TARGET_MAX, 'target_entity_id', true))   // the partition refuses an aim that is no number: none is said instead
  .string(6, wordText(c.itemId, CAST_ITEM_MAX, 'item_id', true));   // an item's spell names the item, and the router checks my stored save for it
export const CURE_KIND = Object.freeze({ DISEASE: 1, POISON: 2, PARALYZE: 4, DRAIN: 8, CONTINUOUS: 16 });
export const CURE_SOURCE = Object.freeze({ POTION: 1, TEMPLE: 2, ITEM: 3, INDOOR: 4, OTHER: 5 });
const CURE_KINDS_MASK = 31;
/** @param {{kinds: number, source: number}} c */
export const encodeCureIntent = (c) => {
  const kinds = wordU32(c.kinds, 'kinds', 1), source = wordU32(c.source, 'source', CURE_SOURCE.POTION);
  if (kinds & ~CURE_KINDS_MASK) throw new Error('kinds out of range');   // the partition refuses a bit it does not know, so none leaves
  if (source > CURE_SOURCE.OTHER) throw new Error('source out of range');
  return new Writer().uint(1, kinds).uint(2, source);
};
/** @param {{kind: number, pixelX: number, pixelY: number, x: number, y: number, z: number, yaw?: number}} tr */
export const encodeTravelIntent = (tr) => new Writer().uint(1, wordU32(tr.kind, 'kind', 1)).uint(2, wordU32(tr.pixelX, 'pixel_x')).uint(3, wordU32(tr.pixelY, 'pixel_y'))
  .float(4, wordM(tr.x, 'x')).float(5, wordM(tr.y, 'y')).float(6, wordM(tr.z, 'z')).float(7, Number.isFinite(tr.yaw) ? tr.yaw : 0);   // a place that is no number never leaves
/** @param {Uint8Array} requestId  @param {{loot?: string, use?: {targetEntityId: string, useType?: number}, attack?: {targetEntityId: string, weaponType?: number, swingDir?: number, aimYaw?: number, aimPitch?: number, kick?: boolean}, questFoes?: Parameters<typeof encodeQuestFoesIntent>[0], questDone?: Parameters<typeof encodeQuestDoneIntent>[0], cast?: Parameters<typeof encodeCastIntent>[0], cure?: Parameters<typeof encodeCureIntent>[0], travel?: Parameters<typeof encodeTravelIntent>[0], clientTick?: number}} [intent] */
export const encodeClientAction = (requestId, { loot, use, attack, questFoes, questDone, cast, cure, travel, clientTick = 0 } = {}) => {
  if (!(requestId instanceof Uint8Array) || requestId.length !== 16) throw new Error('request_id must be 16 bytes');
  const w = new Writer().bytes(1, requestId);
  if (typeof loot === 'string' && loot) w.msg(2, new Writer().string(1, loot));
  else if (use?.targetEntityId) w.msg(3, new Writer().string(1, String(use.targetEntityId)).uint(2, Math.min(Math.max(1, use.useType | 0), 2)));
  else if (attack?.targetEntityId) w.msg(4, new Writer().string(1, String(attack.targetEntityId)).uint(2, Math.max(0, attack.weaponType | 0)).uint(3, Math.min(Math.max(0, attack.swingDir | 0), 6)).float(4, Number.isFinite(attack.aimYaw) ? attack.aimYaw : 0).float(5, Number.isFinite(attack.aimPitch) ? attack.aimPitch : 0).bool(6, !!attack.kick));   // v1.2: the striker's view at the swing
  else if (questFoes) w.msg(7, encodeQuestFoesIntent(questFoes));
  else if (questDone) w.msg(8, encodeQuestDoneIntent(questDone));
  else if (cast) w.msg(12, encodeCastIntent(cast));
  else if (cure) w.msg(13, encodeCureIntent(cure));
  else if (travel) w.msg(14, encodeTravelIntent(travel));
  else throw new Error('no supported intent');
  w.uint(5, clientTick);   // v1.2: the client's view time, for the server's rewind
  return encodeEnvelope(16, w);
};

export const BUILT_GO_GATEWAY = (() => { try { const v = /** @type {any} */ (import.meta).env?.VITE_TUO_GO_GATEWAY; return typeof v === 'string' && /^wss?:\/\//.test(v) ? v : BUILT_GATEWAY_URL; } catch { return BUILT_GATEWAY_URL; } })();   // or the channel matrix's VITE_TUO_GATEWAY_URL

/** The Go gateway this host plays on, or null for the relay: `?gogateway=<wss url>` (a trusted host) or the pref over
 *  the build's own gateway; `?gogateway=off` (or the pref 'off') is the relay. */
/** @param {URLSearchParams} [params]  @param {(k: string) => any} [getPref]  @param {string | null} [built] */
export function goGatewayEnabled(params, getPref = (_k) => null, built = BUILT_GO_GATEWAY) {
  const asked = params?.get?.('gogateway');
  const saved = getPref('goGatewayUrl') || '';
  if (asked === 'off' || saved === 'off') return null;
  const url = dialable(trustedServerParam(asked, saved, null)) || dialable(saved) || dialable(built);   // SEC-SERVER: a link names only a trusted gateway
  return typeof url === 'string' && /^wss?:\/\//.test(url) ? url : null;
}

/** The ticket step. cookie: the account service sets `__Host-tuo_ws_ticket` (browser; the page never sees it).
 *  subprotocol: the ticket is fetched in the body and sent as `tuo.ticket.<t>` (desktop/tests). */
export function accountTicketSource({ accountUrl, bearer, characterId = '', mode = 'cookie', fetchImpl = globalThis.fetch }) {
  const base = String(accountUrl).replace(/\/+$/, '');
  return async () => {
    const route = mode === 'cookie' ? '/v1/ws-ticket-cookie' : '/v1/ws-ticket';
    const res = await fetchImpl(`${base}${route}`, {
      method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bearer_token: bearer(), character_id: characterId, audience: mode === 'cookie' ? 'browser' : 'desktop' }),
    });
    if (!res.ok) {
      // a mint held back by the login queue is not a failure - its body rides the error for `_open`
      let queue = null, held = null, door = null;
      if (res.status === 503 || res.status === 403) { let body = null; try { body = await res.json(); } catch { body = null; } queue = loginQueueOf(body); held = realmHeldOf(res.status, body); door = doorRefusalOf(res.status, body); }
      throw Object.assign(new Error(`ticket ${res.status}`), queue ? { queue } : {}, held ? { held } : {}, door ? { door } : {});
    }
    if (mode === 'cookie') return { mode };
    const j = await res.json();
    if (typeof j?.ticket !== 'string' || !j.ticket) throw new Error('no ticket');
    return { mode, ticket: j.ticket };
  };
}

/** v1.2: THE TUNNEL the session holds in place of the socket. The base class and every world.js reader say their JSON
 *  through `this._ws.send(text)`; on this wire a text frame closes the socket, so a string becomes the relay_json
 *  envelope and bytes pass through. `raw` is the socket itself (the handlers compare on it). A frame past the
 *  gateway's inbound limit is thrown back here (every caller catches and answers false, the relay's refusal) - the
 *  relay counts the text's UTF-16 length, the gateway the envelope's UTF-8 bytes, so a frame the relay takes near its
 *  cap or with multibyte text would otherwise close this socket 1009. */
export function relayTunnel(ws, seat = null) {
  const held = [];
  // The room's key as the frame's last member: one socket carries every seat, so the room reads which one a frame is for.
  const tagged = (d, rk) => (rk && d.endsWith('}') ? `${d.slice(0, -1)}${d === '{}' ? '' : ','}"rk":${JSON.stringify(rk)}}` : d);
  const put = (d) => { const u8 = typeof d === 'string' ? encodeRelayJson(d) : d; if (u8.length > GO_RELAY_FRAME_MAX) throw new RangeError('relay frame over the gateway limit'); ws.send(u8); };
  return {
    raw: ws,
    send(d) {
      if (typeof d !== 'string') { put(d); return; }
      const s = seat?.();
      if (s && !s.open) { if (held.length >= GO_ROOM_QUEUE_MAX) held.shift(); held.push(d); return; }   // nothing before the seat's hello: held, in order
      put(tagged(d, s?.rk ?? null));
    },
    /** The seat's own frames (its hello, its bye): tagged and sent whatever the seat's state. */
    say(d) { put(tagged(d, seat?.()?.rk ?? null)); },
    /** The frames held for the seat, now that its hello went; one over the limit is dropped, the rest still go. */
    flush() { const rk = seat?.()?.rk ?? null; for (const d of held.splice(0)) { try { put(tagged(d, rk)); } catch { /* over the limit: dropped, as a refused send is */ } } },
    clear() { held.length = 0; },
    close(code, reason) { ws.close(code, reason); },
    get readyState() { return ws.readyState; },
    get bufferedAmount() { return ws.bufferedAmount ?? 0; },
  };
}

export class GoSession extends OnlineSession {
  /** @param {{ticketSource?: () => Promise<{mode: string, ticket?: string}>, randomBytes?: (n: number) => Uint8Array, every?: (fn: () => void, ms: number) => () => void, [k: string]: any}} [o]  OnlineSession's options plus `ticketSource`. */
  constructor({ ticketSource, randomBytes = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n)), every = keepEvery, ...rest } = {}) {
    super({ ...rest, presence: true, wire2: false, lane: 'go' });
    this._ticketSource = ticketSource;
    this._randomBytes = randomBytes;
    this._acts = new Map();      // request_id hex -> {id, loot, attempts, dueAt, resolve}
    this.actionsEnabled = null;  // null until the server answers; false after error 1001 (the D21 default)
    this._goWorld = new Map(); this.onWorldEntity = null; this.kicked = false; this.fallen = false;
    this.onFoeDied = null;    // ({foeId, killer, assists, pileId, scene, questUid, questSymbol, questName, questOwner, serverTick}) => void - the host plays the kill and the pile from it
    this.onRestored = null;   // ({partition, epoch, tick}) => void - the partition stood again; the host drops the playout it kept for the epoch that died
    this.door = null; this.onDoor = null;   // ({word, room, ...}) => void - a world door's refusal the account must answer (ui/doorScreens.js)
    this.onQuestFoes = null;   // ({questUid, questName, symbol, owner, foeIds, done, scene, clientUid, requestId, serverTick}) => void - a quest wave stood, was replayed or ended
    this.questsEnabled = null;   // false once the quest service said 1001: the quest service alone may be off while the world's actions are on
    this.onLanded = null;     // ({from, fromKind, via, spell, damage, health, maxHealth, out, flags, kept, serverTick}) => void - a landing on me, the server's word
    this.onHeld = null;       // ({seq, rows, serverTick}) => void - the riders the server holds on me, every row, the server's word
    this.onPileLost = null;   // ({pileId, foeId, scene, serverTick}) => void - a pile I could have searched was lost when the partition restarted
    this.onOwnHealth = null;  // (pct, prev) => void - my own row's health_pct changed: on the Go lane my health is the server's
    this.ownHealthPct = null; // the server's percent of my sheet from my own row, null before the first own row
    this.onStaff = null;         // MOD PAGE M4: ({staffGlyph, frozen, tradeFrozen}) => void - the hello's word on my own rights and freezes
    this._goIndex = new Map();   // v1.1: wire index -> entity id, assigned by the full row that introduced the entity, retired with it
    this._goSeq = 0; this._goHello = null; this._anchor = null; this._ownEntity = null; this._goEntities = new Map();
    this._seatOf = new Map(); this._lent = new Set();
    this._seatId = null; this._formerSeats = [];
    this._goPrev = null;   // my last sent pose, for the input I derive from motion
    this._goLastInputAt = -Infinity;
    this._goKeep = new GoKeepalive(this, every); this._goHelloAt = -Infinity;   // the still input, and when this socket's hello came
    this.goPaces = goPaces();   // the server's paces for my sheet: the fresh character's until the host hands one in (setGoSheet)
    this._goConnecting = false;
    this._roomSaid = null;   // the room key this socket's relay hello went to (the tunnel holds the lane's frames until it has)
    this._goTick = 0; this._goTickAt = -Infinity; this._goSimHz = GO_DEFAULT_SIM_HZ;   // v1.2: the last server tick heard and when, for client_tick
    this.stats.relayOut = 0; this.stats.relayIn = 0;   // v1.2: the JSON lane's frames each way
    this.stats.relayBad = 0;   // a room welcome that did not parse: the base drops it unparsed and counts nothing
    this.stats.heldDropped = 0;   // a rider word past its bounds or not the contract's shape: never laid on me
    this._seats = new GoSeats(this, relayTunnel);
    this.onTravel = null;   // ({status, kind, reason, line}) => void - the server's word on a travel; a refusal's `line` is the player's to read
    this.travelEnabled = null;   // false once the gateway showed it has no travel word: a jump re-dials then, as before it
    this._goTravel = createGoTravel(this, { ackMs: ACTION_ACK_MS, fallback: () => this._goRejoin() }); this._roomWords = createGoRoomWords(this);
    this._seatRetryAt = null; this._seatBackoff = BACKOFF_MIN_MS;   // my presence seat closed by its room: asked again alone
    this._seatAsks = 0; this._seatGaveUp = false; this._seatTok = null; this._helloMisses = 0; this._openMisses = 0; this._helloAt = null;
  }

  get goReady() { return this.status === 'open' && !!this._goHello; }
  seat(opts = {}) { return new GoSeat(this, opts); }

  // ── lifecycle ──
  join(room = GO_ROOM, pose = null) {
    if (this.superseded) return;
    this._pose = pose ?? this._pose;
    if (this._ws || this._goConnecting) { this._goRelabel(room); return; }   // one socket for the session: a room key is a seat on it, never a reconnect
    this.leave();
    this.room = room; this._closedByUs = false; this.terminal = false; this.door = null; this._backoff = 1000; this._helloMisses = 0; this._openMisses = 0;
    this._open();
  }
  async _open() {
    if (this._goConnecting || !this.room || !this._WS) { if (!this._WS) { this.status = 'error'; this.error = 'no WebSocket'; } return; }
    this._goConnecting = true; this.status = 'connecting';
    let ticket;
    try { ticket = await this._ticketSource(); } catch (e) { this._goConnecting = false; if (e?.queue) { this._goQueued(e.queue); return; } if (e?.held) { this._goHeld(e.held); return; } if (e?.door) { this._goDoor(e.door); return; } this._goOpenMiss(`ticket: ${e?.message ?? e}`); return; }   // queued, not failed; a held realm, said and left
    this._goConnecting = false;
    if (this._closedByUs || !this.room) return;
    const protocols = ticket.mode === 'cookie' ? [GO_SUBPROTOCOL] : [GO_SUBPROTOCOL, GO_TICKET_PREFIX + ticket.ticket];
    let ws;
    try { ws = new this._WS(this.url, protocols); } catch (e) { this._goOpenMiss(String(e?.message ?? e)); return; }
    ws.binaryType = 'arraybuffer';
    const tunnel = relayTunnel(ws, () => ({ rk: this.room, open: this._roomSaid === this.room }));   // v1.2: the JSON lane rides the same socket, seated per room
    this._ws = tunnel; this._goHello = null; this._anchor = null; this._ownEntity = null; this._goEntities.clear(); this._goWorld.clear(); this._goPrev = null; this.ownHealthPct = null;
    this._roomSaid = null; this._helloAt = null;
    ws.onopen = () => { this.status = 'open'; this.error = null; try { ws.send(encodeClientHello('tuo-js', goHelloPlatform(), goHelloStamp(this.channel, this.buildId))); } catch { /* the close says */ } };   // the stamped hello
    ws.onmessage = (ev) => { if (tunnel === this._ws) this._goReceive(ev.data); };
    ws.onerror = () => { if (tunnel === this._ws && this.status !== 'open') this.error = 'the Go gateway refused the connection'; };
    ws.onclose = (ev) => { if (tunnel !== this._ws) return; this._ws = null; this._goHello = null; this._goClosed(ev?.code, ev?.reason); this._seats.drop(ev?.code); };
  }
  _goClosed(code, reason) {
    this._goKeep.stop();
    const dropped = this.status === 'open';
    const helloAt = this._helloAt; this._helloAt = null;
    this.status = 'closed'; this.peers.clear(); this._rooms.clear(); this._roomSaid = null;
    if (this._closedByUs) return;
    // the handshake's two closes share the gateway's codes - the reason tells them apart (hello.go)
    const mismatch = code === 4001 ? protocolMismatchField(reason) : null;
    const deadline = mismatch === 'hello' && ++this._helloMisses <= GO_HELLO_RETRIES_MAX;
    if (mismatch && !deadline) { this.terminal = true; this.terminalAt = this._now(); this.updateRequired = { field: mismatch, client: goHelloStamp(this.channel, this.buildId), server: this._serverStamp }; this.error = 'update required'; this._deliver('update', () => this.onUpdateRequired?.(this.updateRequired)); return; }   // never retried: the same build would be refused again
    if (code === 4002 && reason === MAINTENANCE) { this._goQueued({ position: null, etaS: null, message: MAINTENANCE }); return; }
    if (code === 4002) { this.terminal = true; this.terminalAt = this._now(); this.error = 'signed in somewhere else'; return; }   // replaced
    if (code === 4003) { this.terminal = true; this.terminalAt = this._now(); this.kicked = true; this.error = 'removed from the world by staff'; return; }   // an admin kick or ban: reconnecting would only be refused again, never loop on it
    if (code === 4004) { this.terminal = true; this.terminalAt = this._now(); this.fallen = true; this.error = 'this IronMan character has fallen'; return; }   // IRONMAN: the server will never admit this character again - show the stone, never retry
    this.error = `gateway closed (${code ?? '?'}${reason ? ` ${String(reason).slice(0, 60)}` : ''})`;
    if (helloAt != null && this._now() - helloAt >= GO_HEALTHY_MS) this._backoff = 1000;   // a healthy session's drop starts the ladder over; one that dropped inside the window keeps climbing
    this._goRetry(dropped);   // 4001 resync, a crash, a drop: ask again
  }
  /** The room names this session by an opaque peer id and never reads the hello's, so the id it says in a welcome
   *  is the one my own chat lines, pages and blows come back under. */
  /** A seat is not a body on the Go lane: a player's body is the partition's row (_goEntity), so a seat whose hello
   *  named a pose was drawn twice - the row walking, the seat standing at the join point for as long as the socket
   *  lived. The pose stays on the hello (a cell room fans by it, room/cell.go foesFan); the seat never stands on it. */
  _member(room, id, p, now, told = true) {
    super._member(room, id, this._goEntities.has(id) ? p : { ...p, pose: null }, now, told);
  }
  _arrive(p, pose, now, room = this.room, intro = false) {
    if (!this._goEntities.has(p.id)) { p.seenAt = now; return; }
    super._arrive(p, pose, now, room, intro);
  }
  /** ONE PLAYER, ONE PEER. A player's cell frames, and every word that names them (a team, a ride, a journey, a party),
   *  carry their seat's id, while their poses ride their row: drawn as the row, a player was a stranger to their own
   *  words, and the cell's liveness sweep (the drawn peers) dropped those words the frame they landed. So the seat the
   *  room names with the row's character is drawn with the row's pose, and the row stands down. The room stamps that
   *  character from the seat's gateway ticket, never from its hello, so a seat's name (the account's, on a token that
   *  says the account) is no test of it; two seats under one character stand for nobody, and the row is drawn as itself. */
  visible(p, now = this._now()) {
    if (this.peers.get(this._seatOf.get(p.id))?.shown) return false;
    if (this._roomWords.fallen(p.id)) return false;
    return super.visible(p, now);
  }
  /** Once a frame, each row's seat found again and lent the row's pose. A player standing still sends the server
   *  nothing, so no delta brings their row: while the gateway is open, the server's interest list is what says they
   *  are here, and it says when they are gone (a removal, a snapshot without them, the socket's close). The server's
   *  words win on the seat: the look its row carries, and the shield of the designated mod character. */
  _goOnePeer(now) {
    const byCid = new Map();
    for (const [id, p] of this.peers) if (p.cid && !this._goEntities.has(id)) byCid.set(p.cid, byCid.has(p.cid) ? null : id);
    this._seatOf.clear();
    for (const id of this._goEntities.keys()) {
      const seat = byCid.get(goEntityCharId(id));
      if (seat) this._seatOf.set(id, seat);
    }
    const seats = new Set(this._seatOf.values());
    for (const seat of [...this._lent]) if (!seats.has(seat)) this._unlend(seat);
    for (const id of this._goEntities.keys()) {
      const row = this.peers.get(id);
      if (!row) continue;
      row.seenAt = now;
      const seat = this.peers.get(this._seatOf.get(id));
      if (!seat) continue;
      if (!this._lent.has(seat.id)) { super._arrive(seat, { ...row.pose }, now, GO_ROOM, true); this._lent.add(seat.id); }
      if (row.look) seat.look = row.look;
      seat.glyphs = row.glyphs; seat.staffGlyph = row.staffGlyph;
      seat.seenAt = now;
    }
  }
  /** A seat that is no row's player any more stands nowhere again: its own hello's pose was never its body. */
  _unlend(id) {
    if (!this._lent.delete(id)) return;
    const s = this.peers.get(id);
    if (s) { s.pose = null; s.shown = null; s.from = null; s.drawn = null; s.path = null; s.src = null; s.timed = false; }
  }
  _takeRoomId(text) {
    if (!text.startsWith('{"t":"welcome",')) return;
    let w;
    try { w = JSON.parse(text); } catch { this.stats.relayBad++; return; }
    const id = whoIdOf(w);
    if (!id) return;
    if (this._seatId && this._seatId !== id && !this._formerSeats.includes(this._seatId)) { this._formerSeats.push(this._seatId); if (this._formerSeats.length > SEAT_IDS_KEPT) this._formerSeats.shift(); }
    this._seatId = id; this.id = id;
  }
  /** Whether a word naming `id` names me: my seat now, or one of my last SEAT_IDS_KEPT. */
  wasMe(id) { return !!id && (id === this.id || this._formerSeats.includes(id)); }
  sameSeat(id) { return seatOfCharacter(this, id); }
  rowOf(id) { return rowOfCharacter(this, id); }

  /** the login queue on the Go lane - the place said, the next ask after the told wait with its jitter. */
  _goQueued(q) {
    this.queue = q; this.status = 'closed'; this.error = t('net.go.loginQueue', 'waiting in the login queue');
    if (!this._closedByUs && this.room) this._retryAt = this._now() + queueHoldMs(q, this._rand);
    this._deliver('queue', () => this.onQueue?.(q));
  }
  /** a held realm (PTR before it opens) - its word shown, the session terminal: the player comes back when it opens. */
  _goHeld(h) { this.terminal = true; this.terminalAt = this._now(); this.status = 'error'; this.realmHeld = h; this.error = h?.message || t('net.go.realmHeld', 'this realm is not open yet'); }
  // said once to the screen with the room to come back to; nothing asked again on its own, the same ticket would be refused
  _goDoor(d) { this.terminal = true; this.terminalAt = this._now(); this.status = 'error'; this.door = { ...d, room: this.room }; this.error = t('net.go.door', 'the account has something to answer before it plays online'); const door = this.door; this._deliver('door', () => this.onDoor?.(door)); }
  _goOpenMiss(msg) {
    if (++this._openMisses <= GO_OPEN_RETRIES_MAX) { this._goFail(msg, true); return; }
    this.terminal = true; this.terminalAt = this._now(); this.status = 'error'; this.error = t('net.go.openGaveUp', 'gave up connecting to the game server ({why})', { why: msg });
  }
  _goFail(msg, retry) { this.status = 'error'; this.error = msg; if (retry && !this._closedByUs) this._goRetry(false); }
  _goRetry(/** @type {boolean} */ dropped) {
    this._dropAt = dropped ? this._wave.dropped(this._now()) : null;   // an open socket's drop: the page's wave (reconnectWave.js) holds it with the seats that fell with it, as the relay's sockets are
    this._retryAt = this._now() + goRetryMs(this._backoff, this._rand); this._backoff = Math.min(8000, this._backoff * 2);
  }
  leave() {
    this._goKeep.stop();
    this._actsSettle('UNKNOWN');   // leaving mid-flight: whether it applied is not known to this client
    this._closedByUs = true;
    const ws = this._ws; this._ws = null; this._goHello = null;
    if (ws) { try { ws.close(1000, 'leaving'); } catch { /* already closed */ } }
    this._seats.drop(); this._seatRetryAt = null;
    this._retryAt = null; this.room = null; this.peers.clear(); this._rooms.clear(); this._goEntities.clear(); this._goWorld.clear();
    this._anchor = null; this._ownEntity = null; this._goPrev = null; this.status = 'closed'; this._roomSaid = null;
  }
  /** The socket stays; the seat moves: the room left hears `bye` and the new one its hello, through the same tunnel. */
  _goRelabel(room) {
    if (room === this.room) return;
    this._seats.yieldTo(room); this._seatRetryAt = null;
    this._seatAsks = 0; this._seatGaveUp = false;
    if (this._ws && this.status === 'open') {
      this._ws.clear();   // frames held for the seat being left
      if (this.room && this._roomSaid === this.room) { try { this._ws.say(JSON.stringify({ t: 'bye' })); this.stats.relayOut++; } catch { /* the close says */ } }
    }
    this.room = room; this._roomSaid = null;
    if (this.goReady) this._roomHello(this._ws, room);
  }
  /** The room's own hello on the JSON lane, tagged with its key and carrying the identity token the account minted: the
   *  gateway proved the account, but the room reads the name, the badge and the mute off the token alone, and refuses
   *  every frame before the hello. Said once per socket and room, ahead of anything else the lane sends. */
  async _roomHello(ws, room) {
    if (!ws || !room) return;
    const token = this.mintToken ? await this._mint(room) : null;
    if (ws !== this._ws || room !== this.room || this.status !== 'open') return;   // the socket or the seat moved while the mint flew
    this.token = token;
    const frame = this._helloFrame();
    if (!frame.look || typeof frame.look !== 'object') frame.look = {};   // the room wants a look object; none held = its defaults
    try { ws.say(JSON.stringify(frame)); this.stats.sent++; this.stats.relayOut++; } catch { return; }
    this._roomSaid = room;
    if (frame.tok) this.mintToken?.opened?.(room, frame.tok);   // the room spends each hello's signature for the token's life (room/hello.go): a re-hello inside the reuse minute needs a fresh one
    this._seatTok = frame.tok ?? null;
    ws.flush();
  }
  tick() { this._goOnePeer(this._now()); super.tick(); this._actsTick(); this._goSeatTick(); }   // the base walks every peer's smoothing path and fires the retry through our own _open
  /** My presence seat closed by its room (`closed` under its own key): the socket stands, the seat is asked again alone. */
  _goSeatClosed(text) {
    this._roomSaid = null;
    let m = null;
    try { m = JSON.parse(text); } catch { m = null; }
    if (m?.code === CLOSE_BUSY && m.reason === BUSY_TOKEN_UNREAD && this._seatTok) this.mintToken?.unopened?.(this.room, this._seatTok);   // the hello gate refused before reading the token: unspent there
    if (++this._seatAsks > GO_SEAT_ASKS_MAX) { this._seatGaveUp = true; return; }
    this._seatRetryAt = this._now() + goRetryMs(this._seatBackoff, this._rand); this._seatBackoff = Math.min(BACKOFF_MAX_MS, this._seatBackoff * 2);
  }
  // room.go refuse() closes the seat alone and the gateway socket stands: poses, actions and the other seats go on
  _goSeatRefused(text) { const was = this.status; this._receive(text, this.room); this.status = was; }
  _goSeatTick() {
    if (this._seatRetryAt == null || this._now() < this._seatRetryAt || !this.goReady || !this.room || this._roomSaid === this.room) return;
    this._seatRetryAt = null;
    this._roomHello(this._ws, this.room);
  }
  /** A badge said again is a `bye` and a fresh hello on my seat's key: the relay's second socket would replace this one. */
  _flushRehello() {
    const now = this._now();
    if (!this._rehelloWant || this.terminal || this._closedByUs || now - this._rehelloAt < REHELLO_GAP_MS) return;
    this._rehelloWant = false;
    if (!this.goReady || !this.room || this._roomSaid !== this.room) return;
    this._rehelloAt = now;
    try { this._ws.say(JSON.stringify({ t: 'bye' })); this.stats.relayOut++; } catch { return; }
    this._roomSaid = null;
    this._roomHello(this._ws, this.room);
  }
  setHalo() { /* one room on this wire */ }
  _endHalo() { /* none */ }
  /** v1.2: the base's JSON sends go down the tunnel as relay_json frames (the welcome gate and the open check are the
   *  base's); the relay's keepalive ping alone stays home - the gateway's ProbePing keeps this socket alive. */
  _send(o) {
    if (o?.t === 'ping' || !this._goHello) return false;   // the gateway's hello is the welcome on this wire; the tunnel tags and holds the rest
    const went = super._send(o);
    if (went) this.stats.relayOut++;
    return went;
  }
  /** v1.2: the server tick I believe it is now - the last tick heard, advanced by the sim rate. */
  _goClientTick() { return this._goTickAt === -Infinity ? 0 : this._goTick + Math.max(0, Math.floor((this._now() - this._goTickAt) * this._goSimHz / 1000)); }

  // ── in ──
  _goReceive(data) {
    if (typeof data === 'string') return;   // the gateway speaks binary only
    let m;
    try { m = decodeEnvelope(new Uint8Array(data)); } catch { this.stats.threw++; return; }
    if (!m) return;
    const now = this._now();
    if (m.serverTick) { this._goTick = m.serverTick; this._goTickAt = now; }   // v1.2: every envelope carries the server's clock
    this._goKeep.tick();
    if (m.kind === 'relay') {   // v1.2: the room's JSON, read by the base's one door (it counts the frame)
      this.stats.relayIn++;
      const rk = relayKeyOf(m.text);
      if (rk && rk !== this.room) { this._seats.hear(rk, m.text); return; }   // a seat's, or a room already left
      if (m.text.startsWith('{"t":"closed",')) { this._goSeatClosed(m.text); return; }
      if (m.text.startsWith('{"t":"error",')) { this._goSeatRefused(m.text); return; }
      if (m.text.startsWith('{"t":"welcome",')) { this._seatBackoff = BACKOFF_MIN_MS; this._seatAsks = 0; }
      this._takeRoomId(m.text); if (!this._roomWords.hear(m.text, now)) this._receive(m.text, this.room); return;
    }
    this.stats.received++;
    if (m.kind === 'hello') {
      this._goHello = m; this._ownEntity = m.sessionId; this._welcomed.add(this._ws);
      this._goHelloAt = now; this._goKeep.arm();
      if (m.simHz > 0) this._goSimHz = m.simHz;
      if (m.displayName) this.name = m.displayName;
      this.id = m.sessionId;
      this.staffGlyph = m.staffGlyph; this.frozen = m.frozen; this.tradeFrozen = m.tradeFrozen;   // MOD PAGE M4: my own rights and freezes, the hello's word alone
      this._deliver('staff', () => this.onStaff?.({ staffGlyph: m.staffGlyph, frozen: m.frozen, tradeFrozen: m.tradeFrozen }));
      serverSaidHeld(m.heldFeatures, 'go');   // the ruleset's held list, the hello's word (none said = none held on this gateway)
      this._actsResendAll();   // a reconnect: the SAME request_ids, so the server's idempotency log makes the replay safe
      this._seatRetryAt = null; this._seatAsks = 0; this._seatGaveUp = false;
      this._helloAt ??= this._now();
      this._openMisses = 0;
      this._helloMisses = 0;
      this._roomHello(this._ws, this.room);
      this._seats.openAll();
      this._goTravel.rejoined();
    } else if (m.kind === 'snapshot') {
      const seen = new Set();
      this._goIndex.clear();
      m.entities.forEach((e, i) => { if (i < m.index.length) this._goIndex.set(m.index[i], e.id); });
      for (const e of m.entities) { this._goEntity(e, now); seen.add(e.id); }
      for (const id of [...this._goEntities.keys()]) if (!seen.has(id) && id !== this._ownEntity) this._goGone(id);
      for (const id of [...this._goWorld.keys()]) if (!seen.has(id)) this._goGone(id);   // a resync: what vanished while away
    } else if (m.kind === 'delta') {
      m.changed.forEach((e, i) => { if (i < m.index.length) this._goIndex.set(m.index[i], e.id); });
      for (const e of m.changed) this._goEntity(e, now);
      for (const p of m.poses) this._goPose(p, now);
      for (const id of m.removed) this._goGone(id);
    } else if (m.kind === 'chat') {
      const mine = !!this.name && m.sender === this.name;
      const text = m.text;
      if (text) this._deliver('chat', () => this.onChat?.({ id: `go:${m.sender}`, name: m.sender, text, at: now, mine, sub: null, ch: m.scope === 4 ? 'party' : m.scope === 5 ? 'guild' : null }));
      for (const p of this.peers.values()) if (p.name === 'Traveller' && p._goSeenFrom === m.sender) p.name = m.sender;
    } else if (m.kind === 'receipt') {
      this._actReceipt(m, now);
    } else if (m.kind === 'foeDied') {
      this._deliver('foeDied', () => this.onFoeDied?.(m));
    } else if (m.kind === 'restored') {
      this._goPrev = null;   // the index stays: the router says this word after the rejoin's snapshot, which rebuilt it, and a clear here dropped every later pose of every row
      this._deliver('restored', () => this.onRestored?.(m));
    } else if (m.kind === 'landed') {
      this._deliver('landed', () => this.onLanded?.(m));
    } else if (m.kind === 'held') {
      if (!m.rows) { this.stats.heldDropped++; return; }
      this._deliver('held', () => this.onHeld?.(m));
    } else if (m.kind === 'pileLost') {
      this._deliver('pileLost', () => this.onPileLost?.(m));
    } else if (m.kind === 'questFoes') {
      this._deliver('questFoes', () => this.onQuestFoes?.(m));
    } else if (m.kind === 'error') {
      if (m.code === GO_PROTOCOL_MISMATCH) this._serverStamp = m.message;   // the server's stamp, said before the 4001 close
      if (m.code === ACTION_NOT_ENABLED) {   // the connection stays open; nothing to retry
        // the word names no request: a quest word in flight takes it (a world action refused too is resent and says so on its own)
        const quests = [...this._acts.values()].filter((a) => a.intent.questFoes || a.intent.questDone);
        if (quests.length) { this.questsEnabled = false; for (const a of quests) this._actDone(a, 'NOT_ENABLED'); return; }
        this.actionsEnabled = false; this._actsSettle('NOT_ENABLED'); return;
      }
      if (m.code === GO_REQUEST_REFUSED && m.reconnect) {   // the daemon's text can name internals ("world: stale epoch: have N want M"): the console keeps it, the player reads a plain line
        if (!(now - (this._refusedAt ?? -Infinity) < GO_REFUSAL_SAY_MS)) console.warn('[go] the realm refused a request:', m.message);
        this._refusedAt = now; return;
      }
      this.error = m.message || 'the gateway refused a request';
      if (!m.reconnect) { this.terminal = true; this.terminalAt = now; }
    }
  }
  _goEntity(e, now) {
    if (e.type === 2 || e.type === 3 || e.type === 4 || e.type === 5) { this._goWorldEntity(e); return; }   // FOE / DOOR / LOOT_PILE / PROJECTILE (v1.2): the world's, not a peer
    if (e.type !== 1) return;
    const prev = this._goEntities.get(e.id);
    this._goEntities.set(e.id, e);
    if (e.id === this._ownEntity) { this._goOwnHealth(e); this._goAnchor(); return; }
    if (!this._anchor) return;   // peers wait for the anchor: drawn once the server has stood me
    const moved = prev ? Math.hypot(e.x - prev.x, e.z - prev.z) > 0.01 : false;
    const words = e.words ?? {};   // v1.2: the peer's words ride the row; the struck point comes into my frame as the pose does
    const pose = validPose({
      ...words, ...(words.hp ? { hp: [this._anchor.x + words.hp[0] * UNITS_PER_M, this._anchor.y + words.hp[1], this._anchor.z + words.hp[2] * UNITS_PER_M] } : {}),
      x: this._anchor.x + e.x * UNITS_PER_M, y: this._anchor.y + e.y, z: this._anchor.z + e.z * UNITS_PER_M,
      yaw: e.yaw, pitch: e.pitch, mv: moved ? (e.mv === 2 ? 2 : 1) : 0, wd: e.wd, ...(e.words ? null : this._roomWords.of(e.id)),
    });
    if (!pose) return;
    const now2 = this._now();
    const look = e.look ? goLookToLook(e.look) : null;
    const glyphs = staffBadges(e.staffGlyph);   // MOD PAGE M4: the shield is the row's staff_glyph, a full row's whole word (a plain row wears none)
    if (!this.peers.has(e.id)) { this._member(GO_ROOM, e.id, { id: e.id, name: e.name || 'Traveller', look, pose, glyphs, staffGlyph: e.staffGlyph, cid: goEntityCharId(e.id) }, now2, true); const p = this.peers.get(e.id); if (p) { p.unconfirmed = null; p.staffGlyph = e.staffGlyph; } }
    else { const p = this.peers.get(e.id); if (e.name && p.name !== e.name) p.name = e.name; if (look) p.look = look; if (p.staffGlyph !== e.staffGlyph) { p.staffGlyph = e.staffGlyph; p.glyphs = glyphs; } this._arrive(p, pose, now2, GO_ROOM, false); }
    const seat = this.peers.get(this._seatOf.get(e.id));
    if (seat && this._lent.has(seat.id)) super._arrive(seat, { ...pose }, now2, GO_ROOM, false);
  }
  /** v1.1: a pose-only change of an entity this client already holds a full row for; unknown indices are ignored (a row lost to a resync). */
  _goPose(p, now) {
    const id = this._goIndex.get(p.index);
    if (!id) return;
    const prev = this._goEntities.get(id) ?? this._goWorld.get(id);
    if (!prev) return;
    this._goEntity({ ...prev, x: p.x, y: p.y, z: p.z, yaw: p.yaw, mv: p.mv, wd: p.wd }, now);
  }
  /** My own row's health_pct, said once per change: the daemon writes it from my server sheet (100 until a landing
   *  lowers it), so the first word after a join is the sheet's, not a blow. */
  _goOwnHealth(own) {
    const pct = Number.isFinite(own.hp) ? own.hp : null;
    if (pct === null || pct === this.ownHealthPct) return;
    const prev = this.ownHealthPct;
    this.ownHealthPct = pct;
    this._deliver('ownHealth', () => this.onOwnHealth?.(pct, prev));
  }
  _goAnchor() {
    if (this._anchor || !this._pose) return;
    this._anchor = LEVEL_ORIGIN;   // never my pose less my row: that carried my row's drift, or the row a travel left, onto every peer
    for (const e of this._goEntities.values()) if (e.id !== this._ownEntity) this._goEntity(e, this._now());   // peers heard before the anchor
  }
  _goGone(id) {
    for (const [idx, eid] of this._goIndex) if (eid === id) this._goIndex.delete(idx);
    if (this._goWorld.delete(id)) { this._goWorldEmit({ gone: id }); return; }
    this._goEntities.delete(id); this._unmember(GO_ROOM, id); this.peers.delete(id);
  }
  /** My last pose in the SERVER's metres (the frame worldEntities are in), or null before the first own snapshot anchors it. */
  get serverPose() {
    if (!this._anchor || !this._pose) return null;
    return { x: (this._pose.x - this._anchor.x) / UNITS_PER_M, y: this._pose.y - this._anchor.y, z: (this._pose.z - this._anchor.z) / UNITS_PER_M };
  }
  /** The server's foes, doors, loot piles and projectiles (v1.2), in the SERVER's metres (not converted: the host owns how they are drawn).
   *  `onWorldEntity({entity})` fires for each new or changed one, `onWorldEntity({gone: id})` when one leaves. */
  get worldEntities() { return [...this._goWorld.values()]; }
  _goWorldEntity(e) {
    const prev = this._goWorld.get(e.id);
    if (prev && JSON.stringify(prev) === JSON.stringify(e)) return;
    this._goWorld.set(e.id, e);
    this._goWorldEmit({ entity: e, kind: e.type === 2 ? 'foe' : e.type === 3 ? 'door' : e.type === 5 ? 'projectile' : 'loot' });
  }
  _goWorldEmit(ev) { try { this.onWorldEntity?.(ev); } catch (err) { console.warn('[go] onWorldEntity threw', err); } }

  // ── out ──
  /** The sheet the server moves me by - the realm projection's permanent Speed, raw Running / Swimming / Climbing and the
   *  pack's mount bits (goPace.js) - handed in by the host at join and again when it changes. */
  setGoSheet(sheet) { this.goPaces = goPaces(sheet); }
  /** My pose, turned into the intent the server integrates: heading of travel, forward magnitude, sprint. */
  sendPose(pose) {
    if (!this.presence) return false;
    this._pose = pose;
    if (!this.goReady) return false;
    if (!this._anchor && this._goEntities.has(this._ownEntity)) this._goAnchor();
    const now = this._now();
    if (now - this._goLastInputAt < 1000 / this._goSimHz) return false;   // the server integrates one tick an input: an input every other tick moved half the way
    const standing = this._goTravel.held(pose, now); if (standing) { pose = this._goTravel.spectatorRow(); if (!pose) return false; }   // a held pose goes nowhere, but a spectator's free camera still owes the daemon its own row, standing: no stride from the gap to the camera's pose, none after it, no room frame
    const prev = standing ? null : this._goPrev, gait = gaitOfPose(pose);
    let forward = 0, yaw = Number.isFinite(pose.yaw) ? pose.yaw : 0, sprint = false;
    if (prev) {
      const dt = Math.max(0.001, (now - prev.at) / 1000);
      const dx = (pose.x - prev.x) / UNITS_PER_M, dz = (pose.z - prev.z) / UNITS_PER_M, d = Math.hypot(dx, dz);
      if (d / dt > 0 && d > this._goTravel.resyncM()) { this._goPrev = null; if (this.travelEnabled === false) this._goRejoin(); return false; }   // a jump is no stride: the travel word re-places me, a gateway without one is re-dialled
      const v = d / dt;
      if (v > 0.05) { yaw = Math.atan2(dx, dz); sprint = pose.mv === 2 || v > goPace(this.goPaces, gait, false); forward = Math.min(1, v / goPace(this.goPaces, gait, sprint)); }
    }
    this._goPrev = standing ? null : { x: pose.x, z: pose.z, at: now };
    const a = this._anchor;   // v1.2: my words ride the input; the struck point goes out in the server's metres
    const words = encodePeerWords(pose, a ? (v, i) => (i === 1 ? v - a.y : (v - (i === 0 ? a.x : a.z)) / UNITS_PER_M) : (v, i) => (i === 1 ? v : v / UNITS_PER_M));
    const frame = encodeClientInput({ seq: ++this._goSeq, forward, yaw, sprint, weaponDrawn: !!pose.wd, clientTick: this._goClientTick(), gait, words }); if (!standing) this._roomWords.send(pose, now);
    try { this._ws.send(frame); } catch { return false; }
    this._goLastInputAt = now; this._lastSent = { ...pose }; this._lastSentAt = now; this.stats.sent++; this.stats.poses++;
    return true;
  }
  // ── durable actions (server side is opt-in: `tuo-server -durable-actions`) ──
  /** Pick up a loot pile. Resolves {status, requestId, attempts}: APPLIED | REJECTED (final) | NOT_ENABLED |
   *  UNKNOWN (gave up retrying, or left mid-flight: it may or may not have applied, so never assume either). */
  sendLoot(lootEntityId) {
    const loot = String(lootEntityId ?? '');
    if (loot.length > 36) return Promise.resolve({ status: 'REJECTED', requestId: '', attempts: 0 });
    return this._sendAction({ loot });
  }
  /** Open (useType 1) or close (2) a door. Same receipt contract as sendLoot. */
  sendUse(targetEntityId, useType = 1) { return this._sendAction({ use: { targetEntityId: String(targetEntityId ?? ''), useType } }); }
  /** Swing at a foe: weaponType is the DFU weapon template index (113 Dagger .. 130 Long Bow; 0 or unknown = hands), swingDir 0-6 (the WeaponState index). Same receipt
   *  contract as sendLoot; the verdict adds `damage`, `slain` and a refusal's `reason` (v1.2). The aim is my pose's view at the swing. */
  sendAttack(targetEntityId, weaponType = 0, swingDir = 0, kick = false) { return this._sendAction({ attack: { targetEntityId: String(targetEntityId ?? ''), weaponType, swingDir, aimYaw: this._pose?.yaw ?? 0, aimPitch: this._pose?.pitch ?? 0, ...(kick ? { kick: true } : {}) } }); }
  /** Ask the server for one quest wave (once per wave, never per handle). Same receipt contract as sendLoot; a refusal's
   *  reason is QUEST_REASON's word. The wave's ServerQuestFoes (onQuestFoes) comes BEFORE the receipt and names the
   *  promise's `requestId` (none when the ask was refused before it was sent), so the asker binds its handles to the stood ids by it. */
  sendQuestFoes(ask) { return this._sendAction({ questFoes: { ...ask } }); }
  /** End one symbol's wave (no symbol: every symbol of the quest); `why` is QUEST_DONE_WHY's. Only the owner's end is heard. */
  sendQuestDone(end) { return this._sendAction({ questDone: { ...end } }); }
  /** Re-stand my row at a place (ClientAction 14): the detector's word, same receipt contract as sendLoot; a refusal's reason is TRAVEL_REASON's or a reused one. */
  sendTravel(travel) { return this._sendAction({ travel: { ...travel } }); }
  /** Release my readied book spell (ClientAction 12): same receipt contract as sendAttack; the verdict adds the server's magicka
   *  after the spend. Its own name: OnlineSession's sendCast is the party mate's directed cast frame, which a Go session keeps.
   *  An item's spell names the item's save uid in itemId: the server judges it by that item, not by a book slot or a price. */
  sendCastIntent(bookSlot, stdIndex = 0, aimYaw = 0, aimPitch = 0, targetEntityId = '', itemId = '') { return this._sendAction({ cast: { bookSlot, stdIndex, aimYaw, aimPitch, targetEntityId: String(targetEntityId ?? ''), ...(itemId ? { itemId: String(itemId) } : {}) } }); }
  sendCure(kinds, source = CURE_SOURCE.OTHER) { return this._sendAction({ cure: { kinds, source } }); }
  // a drawn row's character, or the row the Go room matched a seat to (_goOnePeer); a seat no row was matched to names none
  peerCharId(id) {
    if (this._goEntities.has(id)) return goEntityCharId(id);
    for (const [row, seat] of this._seatOf) if (seat === id) return goEntityCharId(row);
    return null;
  }
  _sendAction(intent) {
    if (this.actionsEnabled === false || (this.questsEnabled === false && (intent.questFoes || intent.questDone))) return Promise.resolve({ status: 'NOT_ENABLED', requestId: '', attempts: 0 });
    try { encodeClientAction(ZERO_ID, intent); } catch { return Promise.resolve({ status: 'REJECTED', requestId: '', attempts: 0 }); }
    const id = this._randomBytes(16), key = requestIdHex(id);
    return Object.assign(new Promise((resolve) => {
      const a = { id, intent: { ...intent, clientTick: this._goClientTick() }, attempts: 0, dueAt: 0, resolve };   // v1.2: the view time of the act, fixed at the ask (a resend keeps it)
      this._acts.set(key, a);
      this._actSend(a);
    }), { requestId: key });   // known before the receipt: a frame the server says ahead of it can name the act
  }
  get pendingActions() { return this._acts.size; }
  _actSend(a) {
    if (!this.goReady) { a.dueAt = this._now() + ACTION_ACK_MS; return; }   // held; the next hello resends it
    try { this._ws.send(encodeClientAction(a.id, a.intent)); } catch { a.dueAt = this._now() + ACTION_RETRY_BASE_MS; return; }
    a.attempts++; this.stats.sent++;
    a.dueAt = this._now() + ACTION_ACK_MS;
  }
  _actBackoff(a) { return Math.min(ACTION_RETRY_MAX_MS, ACTION_RETRY_BASE_MS * 2 ** Math.max(0, a.attempts - 1)); }
  _actReceipt(m, now) {
    const a = this._acts.get(m.requestId);
    if (!a) return;   // a late receipt for something already settled
    if (m.status === ACTION_STATUS.RETRY) {   // not durable yet: the SAME request_id again after a backoff
      if (a.attempts >= ACTION_MAX_ATTEMPTS) { this._actDone(a, 'UNKNOWN'); return; }
      a.dueAt = now + this._actBackoff(a); return;
    }
    if (m.status !== ACTION_STATUS.APPLIED && m.status !== ACTION_STATUS.REJECTED) return;   // an unknown status is not a verdict
    this.actionsEnabled = true;
    this._actDone(a, m.status === ACTION_STATUS.APPLIED ? 'APPLIED' : 'REJECTED', m);
  }
  _actsTick() {
    const now = this._now();
    for (const a of [...this._acts.values()]) {
      if (a.dueAt > now) continue;
      if (a.attempts >= ACTION_MAX_ATTEMPTS) { this._actDone(a, 'UNKNOWN'); continue; }
      this._actSend(a);
    }
  }
  _actsResendAll() { for (const a of this._acts.values()) this._actSend(a); }
  _actDone(a, status, m = null) { this._acts.delete(requestIdHex(a.id)); a.resolve({ status, requestId: requestIdHex(a.id), attempts: a.attempts, ...(m ? { damage: m.damage, slain: m.slain, reason: m.reason, hit: m.hit, foeHp: m.foeHp, ...(Number.isFinite(m.magicka) ? { magicka: m.magicka } : {}) } : {}) }); }   // v1.2: the server's verdict words ride a real receipt; hit / foeHp when the relay says them
  _actsSettle(status) { for (const a of [...this._acts.values()]) this._actDone(a, status); }
  _goRejoin() { const room = this.room, pose = this._pose; this.leave(); this.join(room, pose); }
  sendChat(text, { ch = null } = {}) {
    // the relay's law for a channel: a party's line is the room's (room/chat.go -> hub.PartyLine), a guild's the social
    // room's guild fan; the proto PARTY/GUILD scopes read a membership nothing on this lane sets (world.go SetMembership)
    if (ch === 'party' || ch === 'guild') return super.sendChat(text, { ch });
    const line = String(text ?? '').trim();
    if (!line || !this.goReady) return false;
    const gate = /** @type {any} */ (this)._goChatGate?.(this._now()) ?? true;   // a host may hang a rate gate here; absent = open
    if (!gate) return false;
    const scope = ch === 'party' ? 'PARTY' : ch === 'guild' ? 'GUILD' : 'SAY';
    try { this._ws.send(encodeChatSend(line.slice(0, 256), scope)); } catch { return false; }
    this.stats.chats++; this.stats.sent++;
    return true;
  }
  get welcomed() { return this.goReady; }
  statusLine(label = 'online') {
    if (this.status === 'open' && !this._seatGaveUp && this._now() - (this._refusedAt ?? -Infinity) < GO_REFUSAL_SAY_MS) return t('net.go.refused', '{label}: the realm turned that away - hold on a moment', { label });
    return this.status === 'open' && !this._seatGaveUp ? null : `${label}: ${this.error ?? this.status}`;
  }
}

export { POSE_HZ };
