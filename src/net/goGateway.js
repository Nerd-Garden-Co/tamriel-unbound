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
// native x/z and a metre y), so y crosses unscaled. The player's pose stays authoritative locally: every input carries
// my feet in the server's metres (ClientInput pos_x/pos_y/pos_z, has_pos), and the partition stands my row on them
// under its speed law (partd cell/players.rs follow), so reach, the cone and sight are judged where I stand; a jump
// past the law's step is walked toward, then re-stood after foes.partd.follow_resync_s, and a relocation re-stands it
// by a travel word (goTravel.js). Neither moves the frame, so neither moves a peer, a foe or a struck point drawn in it.
// Display names and looks ride the rows (v1.1: Entity.display_name, Entity.look; a peer from an older server is a
// nameless default body until it chats). My own badge (title, guild tag, renown) is the hello's CharacterFacts; a peer's
// is its seat's (the room's roster word off the token), copied onto its row once the two are paired (_goOnePeer).
import { OnlineSession, POSE_HZ, BACKOFF_MIN_MS, BACKOFF_MAX_MS, REHELLO_GAP_MS } from './online.js';
import { GoSeat, GoSeats, relayKeyOf } from './goSeat.js';
import { staffBadges } from './staffGlyph.js';   // MOD PAGE M4: the shield a peer's row wears
import { trustedServerParam } from './trustedServer.js';
import { ActionReason } from './goGatewaySchema.js';   // the generated reason numbers: every hand table below is a view of them
import { REST_KIND, CURE_KIND, CURE_SOURCE, HEAL_SOURCE } from './goWireWords.js';
import { PIXEL_UNITS, validPose, charIdOf, MAINTENANCE, protocolMismatchField, buildIdOf, channelOf, DEV_BUILD_ID, whoIdOf, CLOSE_BUSY, BUSY_TOKEN_UNREAD, readBadge, readGuildTag, readRenown, sanitizeChat, sanitizeName, chatGate } from './wire.js';
import { BUILT_CHANNEL, BUILT_BUILD_ID, BUILT_GATEWAY_URL, dialable } from './builtServices.js';   // the channel, build id and gateway a build was made for
import { loginQueueOf, queueHoldMs, realmHeldOf, doorRefusalOf } from './loginQueue.js';   // a mint held back by the login queue
import { PIXEL_M } from './gate/gateLaw.js';
import { goLookToLook } from './goLook.js';
import { serverSaidHeld } from './pvpHold.js';
import { t } from '../systems/textManager.js';   // the hello's held_features (field 14)
import { goPaces, goPace, gaitOfPose } from './goPace.js';   // the server's speed law: the pace an input's forward is a share of
import { PEER_WORDS, decodePeerWords, requestIdHex, decodeEnvelope } from './goGatewayDecode.js';   // the reading half of this wire
import { createGoTravel, LEVEL_ORIGIN, GO_HELD_RESYNC_M } from './goTravel.js';   // the travel word: a relocation re-stands my row, never a re-dial
import { riseInFlight, riseSawLife, journeyRunning } from './travelHint.js';   // a rise in flight: the server's old 0 is no new death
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
/** The open world's scene key on the wire (partdrouter SceneExterior): the frame every row stands in unless a scene move said another. */
export const OPEN_SCENE = 'exterior';
/** A scene's own origin: inside a dungeon the server's metres are the scene's, so a row's x/y/z is drawn as it comes. */
const SCENE_ORIGIN = Object.freeze({ x: 0, y: 0, z: 0 });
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
export const GO_OPEN_RETRIES_MAX = 3;   // a refused ticket (4xx) or an unmakeable socket: the next ask would only repeat it, so a few in a row and then the session says why
export const GO_OPEN_BACKOFF_MAX_MS = 30_000;   // a ticket the network or the service could not answer (a TypeError, a 5xx, a 429): asked again for as long as the page lives, this far apart at most; never the end
export const GO_RETRY_SPREAD = 0.5;   // a gateway restart drops every client at once: each retry lands in the last half of its rung, so the crowd's ticket mints spread out and no retry comes later than the rung did
/** The server's accepted stand (InputResult) corrects my pose only past this gap, metres: inside it the partition's
 *  follow law already walks my row to my feet (partd cell/players.rs), so a correction would only fight the stride. */
export const GO_RECONCILE_M = 3;
/** The share of a gap one correction closes: soft, so lag eases my pose toward the row instead of snapping it; a held
 *  resync (`resyncHold`, the position law's ack flag) closes the whole gap once. */
export const GO_RECONCILE_SHARE = 0.25;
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
export const encodeClientInput = ({ seq, forward = 0, right = 0, yaw = 0, pitch = 0, jump = false, sprint = false, swingCount = 0, swingState = 0, weaponDrawn = false, spellReadied = false, castCount = 0, castRange = 0, clientTick = 0, gait = 0, words = null, pose = null }) => {
  const w = new Writer().uint(1, seq).float(2, forward).float(3, right).float(4, yaw).float(5, Number.isFinite(pitch) ? pitch : 0).bool(6, jump).bool(7, sprint)
    .uint(8, swingCount | 0).uint(9, swingState | 0).bool(10, weaponDrawn).bool(11, spellReadied).uint(12, castCount | 0).uint(13, castRange | 0)   // the cosmetic counters the server lays on my row for my peers (never trusted for authority)
    .uint(14, clientTick).uint(15, gait);   // v1.2: the view time the server rewinds to; the gait it paces the input by (on foot says nothing)
  if (words && words.length) w.bytes(16, words);   // v1.2: the pose's words, replicated as-is
  if (pose && [pose.x, pose.y, pose.z].every(Number.isFinite)) w.float(17, pose.x).float(18, pose.y).float(19, pose.z).bool(20, true);   // my feet in the server's metres: the row follows them (has_pos says a foot at 0 is a foot)
  return encodeEnvelope(11, w);
};
/** StateAck (13): the snapshot this client has applied whole, and the last server tick it applied. */
export const encodeStateAck = (snapshotId, lastAppliedServerTick = 0) => encodeEnvelope(13, new Writer().uint(1, snapshotId).uint(2, lastAppliedServerTick));
/** ProbePong (15): the gateway's probe answered with its own id. */
export const encodeProbePong = (probeId) => encodeEnvelope(15, new Writer().uint(1, probeId));
export const CHAT_SCOPES = { SAY: 1, YELL: 2, WHISPER: 3, PARTY: 4, GUILD: 5 };
export const encodeChatSend = (text, scope = 'SAY', whisperTarget = '', me = false) =>
  encodeEnvelope(12, new Writer().uint(1, CHAT_SCOPES[scope] ?? 1).string(2, text).string(3, whisperTarget).bool(4, me));

// ClientAction (field 16): request_id is EXACTLY 16 bytes (D21) and is the server's idempotency key; a RETRY resends the SAME bytes.
export const ACTION_STATUS = { APPLIED: 1, REJECTED: 2, RETRY: 3 };
export const ACTION_NOT_ENABLED = 1001;
// The proto's caps on the quest words: a longer word is refused here, so a wave the router could never stand costs no round trip.
export const QUEST_WORD_MAX = Object.freeze({ name: 64, symbol: 32, scene: 96 });
export const QUEST_REASON = Object.freeze({ QUEST_UNKNOWN: ActionReason.QUEST_UNKNOWN, QUEST_CAPPED: ActionReason.QUEST_CAPPED, NOT_HERE: ActionReason.NOT_HERE, PARTNER_STANDS: ActionReason.PARTNER_STANDS });
export const QUEST_DONE_WHY = Object.freeze({ ENDED: 1, HIDDEN: 2, DEATH_TRIGGER: 3 });
export const CAST_REASON = Object.freeze({ NO_SPELL: ActionReason.NO_SPELL, NO_MAGICKA: ActionReason.NO_MAGICKA, PARALYZED: ActionReason.PARALYZED, SILENCED: ActionReason.SILENCED ?? 36 });   // SILENCED: a foe's Silence held on me; 36 is lane U1's agreed value until the schema names it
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
export { REST_KIND, CURE_KIND, CURE_SOURCE, HEAL_SOURCE } from './goWireWords.js';   // the intents' words, on a leaf the systems may import without this module's graph
/** ServerNudge.kind: what waits on the account service. */
export const NUDGE = Object.freeze({ STAFF_MESSAGE: 1 });
/** RevenantActIntent.kind: a beaten revenant's fate, or the answer to its question. */
export const REVENANT_ACT = Object.freeze({ FATE: 1, ANSWER: 2 });
export const HEAL_ITEM_MAX = 36;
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
/** @param {{itemId?: string, recipeKey: number}} p */
export const encodePotionIntent = (p) => new Writer().string(1, wordText(p.itemId, CAST_ITEM_MAX, 'item_id', true)).uint(2, wordU32(p.recipeKey, 'recipe_key', 1));   // the bottle's save uid (none for a bottle with none) and its recipe: the server finds the stack
/** A heal names what was used: the consumable's save uid (item_id), the law's key (a template, a menu row, a drink row, a guild service) and a
 *  stack count; health / magicka ride only for the worn and power sources, whose amount is still the client's until the partition tick owns them.
 *  @param {{source: number, health?: number, magicka?: number, itemId?: string, key?: number, count?: number}} h */
export const encodeHealIntent = (h) => new Writer().uint(1, wordU32(h.source, 'source', 1)).uint(2, Math.max(0, Math.round(h.health ?? 0))).uint(3, Math.max(0, Math.round(h.magicka ?? 0)))
  .string(4, wordText(h.itemId, HEAL_ITEM_MAX, 'item_id', true)).uint(5, Math.max(0, h.key | 0)).uint(6, Math.max(0, h.count | 0));
/** The session scene move (ClientAction 11): a door into a dungeon the server lays (ENTER: the feet landed on inside, in the scene's metres, and the
 *  wire x/z stood at outside the door) or back out of it (LEAVE: the place outside as a travel names it, with its pixel).
 *  @param {{kind: number, sceneKey: string, copy?: number, x: number, y: number, z: number, yaw?: number, pixelX?: number, pixelY?: number, doorX?: number, doorZ?: number}} sm */
export const encodeSceneMoveIntent = (sm) => new Writer().uint(1, wordU32(sm.kind, 'kind', 1)).string(2, wordText(sm.sceneKey, 64, 'scene_key')).uint(3, Math.max(0, sm.copy | 0))
  .float(4, wordM(sm.x, 'x')).float(5, wordM(sm.y, 'y')).float(6, wordM(sm.z, 'z')).float(7, Number.isFinite(sm.yaw) ? sm.yaw : 0)
  .uint(8, Math.max(0, sm.pixelX | 0)).uint(9, Math.max(0, sm.pixelY | 0)).float(10, Number.isFinite(sm.doorX) ? sm.doorX : 0).float(11, Number.isFinite(sm.doorZ) ? sm.doorZ : 0);
export const SCENE_MOVE = Object.freeze({ ENTER: 1, LEAVE: 2 });
/** The scenes the server stands as worlds of their own (partdrouter StandableScene): a whole dungeon by its room key. A re-laid size (`.m`, `.s`), a
 *  building or an instance keeps the hidden park, and its foes the client's. */
export const STANDABLE_SCENE = /^dungeon:m[1-9]\d{0,9}$/;
export const standableScene = (key) => STANDABLE_SCENE.test(String(key ?? ''));
/** @param {Uint8Array} requestId  @param {{loot?: string, use?: {targetEntityId: string, useType?: number}, attack?: {targetEntityId: string, weaponType?: number, swingDir?: number, aimYaw?: number, aimPitch?: number, kick?: boolean}, questFoes?: Parameters<typeof encodeQuestFoesIntent>[0], questDone?: Parameters<typeof encodeQuestDoneIntent>[0], cast?: Parameters<typeof encodeCastIntent>[0], cure?: Parameters<typeof encodeCureIntent>[0], travel?: Parameters<typeof encodeTravelIntent>[0], rest?: {kind?: number, hours?: number}, potion?: Parameters<typeof encodePotionIntent>[0], heal?: Parameters<typeof encodeHealIntent>[0], sceneMove?: Parameters<typeof encodeSceneMoveIntent>[0], revenantAct?: {foeId: string, kind?: number, word: string}, foeHit?: {foeId: string, swingSeq?: number, damage: number}, looseStand?: {mobileType: number, allied?: boolean, lineOfSight?: boolean}, crime?: {crime: number}, clientTick?: number}} [intent] */
export const encodeClientAction = (requestId, { loot, use, attack, questFoes, questDone, cast, cure, travel, rest, potion, heal, sceneMove, revenantAct, foeHit, looseStand, crime, clientTick = 0 } = {}) => {
  if (!(requestId instanceof Uint8Array) || requestId.length !== 16) throw new Error('request_id must be 16 bytes');
  const w = new Writer().bytes(1, requestId);
  if (typeof loot === 'string' && loot) w.msg(2, new Writer().string(1, loot));
  else if (use?.targetEntityId) w.msg(3, new Writer().string(1, String(use.targetEntityId)).uint(2, Math.min(Math.max(1, use.useType | 0), 3)));   // 1 open, 2 close, 3 pick the lock
  else if (attack?.targetEntityId) w.msg(4, new Writer().string(1, String(attack.targetEntityId)).uint(2, Math.max(0, attack.weaponType | 0)).uint(3, Math.min(Math.max(0, attack.swingDir | 0), 6)).float(4, Number.isFinite(attack.aimYaw) ? attack.aimYaw : 0).float(5, Number.isFinite(attack.aimPitch) ? attack.aimPitch : 0).bool(6, !!attack.kick));   // v1.2: the striker's view at the swing
  else if (questFoes) w.msg(7, encodeQuestFoesIntent(questFoes));
  else if (questDone) w.msg(8, encodeQuestDoneIntent(questDone));
  else if (cast) w.msg(12, encodeCastIntent(cast));
  else if (cure) w.msg(13, encodeCureIntent(cure));
  else if (rest) w.msg(9, new Writer().uint(1, rest.kind === REST_KIND.WHOLE || rest.kind === REST_KIND.HOURS ? rest.kind : REST_KIND.SHORT).uint(2, rest.kind === REST_KIND.HOURS ? Math.max(1, Math.min(24, rest.hours | 0)) : 0));
  else if (travel) w.msg(14, encodeTravelIntent(travel));
  else if (sceneMove) w.msg(11, encodeSceneMoveIntent(sceneMove));
  else if (potion) w.msg(15, encodePotionIntent(potion));
  else if (heal) w.msg(16, encodeHealIntent(heal));
  else if (foeHit?.foeId && (foeHit.damage | 0) > 0) w.msg(10, new Writer().string(1, String(foeHit.foeId)).uint(2, Math.max(0, foeHit.swingSeq | 0)).uint(3, foeHit.damage | 0));
  else if (revenantAct?.foeId && revenantAct.word) w.msg(17, new Writer().string(1, String(revenantAct.foeId)).uint(2, revenantAct.kind === REVENANT_ACT.ANSWER ? REVENANT_ACT.ANSWER : REVENANT_ACT.FATE).string(3, String(revenantAct.word)));
  else if (looseStand) w.msg(18, new Writer().uint(1, Math.max(0, looseStand.mobileType | 0)).bool(2, !!looseStand.allied).bool(3, !!looseStand.lineOfSight));   // an artifact's release: the partition stands a Daedra's kind beside me
  else if (crime) w.msg(19, new Writer().uint(1, Math.max(0, crime.crime | 0)));   // my crime law's word: the partition stands the town's watch beside me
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
/** Whether a ticket miss is the network's or the service's to mend (asked again for ever) rather than a refusal of this
 *  ask (counted toward GO_OPEN_RETRIES_MAX): a thrown fetch, a 5xx, a 429, a body with no ticket in it. */
export const ticketTransient = (e) => { const m = /^ticket (\d{3})$/.exec(String(e?.message ?? '')); return !m || Number(m[1]) >= 500 || m[1] === '429'; };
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

/** A relay frame's type for the console: its JSON `t`, or 'binary' for bytes. */
export const relayFrameType = (d) => (typeof d === 'string' ? (/^\{"t":"([^"]{1,32})"/.exec(d)?.[1] ?? 'json') : 'binary');
/** F6: an over-cap relay frame refused by put() says so once per frame type per tunnel, never silently. */
function warnOverCap(warned, d, bytes) {
  const type = relayFrameType(d);
  if (warned.has(type)) return;
  warned.add(type);
  console.warn(`[go] relay frame '${type}' dropped: ${bytes} bytes over the gateway's ${GO_RELAY_FRAME_MAX}`);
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
  const warned = new Set();   // the over-cap frame types already warned of on this tunnel: one console line per type
  const put = (d) => { const u8 = typeof d === 'string' ? encodeRelayJson(d) : d; if (u8.length > GO_RELAY_FRAME_MAX) { warnOverCap(warned, d, u8.length); throw new RangeError('relay frame over the gateway limit'); } ws.send(u8); };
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

/** F7: the server's world rows by id, with the array `worldEntities` hands out built once per change, not per read. */
export class WorldRows extends Map {
  /** @type {readonly any[]|null} */ _list = null;
  set(k, v) { this._list = null; return super.set(k, v); }
  delete(k) { const had = super.delete(k); if (had) this._list = null; return had; }
  clear() { this._list = null; super.clear(); }
  /** The rows as a frozen array, the same object until a row is set, deleted or cleared. */
  list() { return (this._list ??= Object.freeze([...this.values()])); }
}

export class GoSession extends OnlineSession {
  /** @param {{ticketSource?: () => Promise<{mode: string, ticket?: string}>, randomBytes?: (n: number) => Uint8Array, every?: (fn: () => void, ms: number) => () => void, [k: string]: any}} [o]  OnlineSession's options plus `ticketSource`. */
  constructor({ ticketSource, randomBytes = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n)), every = keepEvery, ...rest } = {}) {
    super({ ...rest, presence: true, wire2: false, lane: 'go' });
    this._ticketSource = ticketSource;
    this._randomBytes = randomBytes;
    this._acts = new Map();      // request_id hex -> {id, loot, attempts, dueAt, resolve}
    this.actionsEnabled = null;  // null until the server answers; false after error 1001 (the D21 default)
    this._goWorld = new WorldRows(); this.onWorldEntity = null; this.kicked = false; this.fallen = false;
    this.onFoeDied = null;    // ({foeId, killer, assists, pileId, scene, questUid, questSymbol, questName, questOwner, serverTick}) => void - the host plays the kill and the pile from it
    this.onRestored = null;   // ({partition, epoch, tick}) => void - the partition stood again; the host drops the playout it kept for the epoch that died
    /** @type {((m: any) => void) | null} */ this.onInputHeld = null;   // (word) => void - the server held my input (an input word it refused to apply)
    // The partition carries an action line natively, so a /me needs no relay version word here: reads true, a write is ignored.
    Object.defineProperty(this, 'emoteOk', { get: () => true, set: (_v) => { /* the wire's own */ }, configurable: true });
    this.door = null; this.onDoor = null;   // ({word, room, ...}) => void - a world door's refusal the account must answer (ui/doorScreens.js)
    this.onQuestFoes = null;   // ({questUid, questName, symbol, owner, foeIds, done, scene, clientUid, requestId, serverTick}) => void - a quest wave stood, was replayed or ended
    this.questsEnabled = null;   // false once the quest service said 1001: the quest service alone may be off while the world's actions are on
    this.onLanded = null;     // ({from, fromKind, via, spell, damage, health, maxHealth, out, flags, kept, serverTick}) => void - a landing on me, the server's word
    this.onHeld = null;       // ({seq, rows, serverTick}) => void - the riders the server holds on me, every row, the server's word
    this.onPileLost = null;   // ({pileId, foeId, scene, serverTick}) => void - a pile I could have searched was lost when the partition restarted
    this.onNudge = null;      // ({nudge, serverTick}) => void - something waits on the account service (NUDGE.STAFF_MESSAGE): fetch it now instead of at the next poll
    this.onEvent = null;      // ({eventId, eventKind, name, phase, stage, text, secondsLeft, tier, regions, players, serverTick}) => void - a live event's start (1), stage (2) or end (3), the server's words and its timer
    this.onOwnHealth = null;  // (pct, prev) => void - my own row's health_pct changed: on the Go lane my health is the server's
    this.ownHealthPct = null; // the server's percent of my sheet from my own row, null before the first own row
    this.onOwnMagicka = null; // (points, max, prev) => void - my own row's magicka changed: the daemon's pool, its regeneration and spend
    this.ownMagicka = null;   // the server's spell points from my own row, null before a row carries them (an older daemon never does)
    this.onStaff = null;         // MOD PAGE M4: ({staffGlyph, frozen, tradeFrozen}) => void - the hello's word on my own rights and freezes
    this.onSheet = null;         // ({maxHealth, curHealth, maxMagicka, curMagicka, level, renownLevel, guildTag, title, look}) => void - the hello's sheet: the pools the server holds of me
    this.sheet = null;           // the hello's sheet, kept; null before the hello or from a server that carries none
    this.replicationHz = 0; this.worldSpace = ''; this.instanceId = '';   // the hello's rate and place words
    this._goIndex = new Map();   // v1.1: wire index -> entity id, assigned by the full row that introduced the entity, retired with it
    this._goSeq = 0; this._goHello = null; this._anchor = null; this._ownEntity = null; this._goEntities = new Map();
    this._seatOf = new Map(); this._lent = new Set();
    this._seatId = null; this._formerSeats = [];
    this._goPrev = null;   // my last sent pose, for the input I derive from motion
    this._goLastInputAt = -Infinity; this._goNextInputAt = -Infinity;
    this._goKeep = new GoKeepalive(this, every); this._goHelloAt = -Infinity;   // the still input, and when this socket's hello came
    this.goPaces = goPaces();   // the server's paces for my sheet: the fresh character's until the host hands one in (setGoSheet)
    this._goConnecting = false;
    this._roomSaid = null;   // the room key this socket's relay hello went to (the tunnel holds the lane's frames until it has)
    this._goTick = 0; this._goTickAt = -Infinity; this._goSimHz = GO_DEFAULT_SIM_HZ; this._goTickRate = 1;   // v1.2: the last server tick heard and when, for client_tick; the clock rate the partition runs at (InputResult.tick_rate), real time until said
    this.stats.relayOut = 0; this.stats.relayIn = 0;   // v1.2: the JSON lane's frames each way
    this.stats.relayBad = 0;   // a room welcome that did not parse: the base drops it unparsed and counts nothing
    this.stats.heldDropped = 0;   // a rider word past its bounds or not the contract's shape: never laid on me
    this.stats.acks = 0; this.stats.pongs = 0; this.stats.chunksHeld = 0; this.stats.corrections = 0;   // StateAck per whole snapshot, ProbePong per probe, snapshot chunks held for their siblings, InputResult corrections
    this._goChunks = null;   // the chunks of one snapshot held until its last lands: {id, count, got}
    this._goAccepted = 0;    // the last input sequence the server said it took (InputResult)
    this.correction = null;  // the latest soft correction toward the server's stand: {x, y, z} in my pose's units (x/z wire units, y metres), gapM, seq, at, held
    this.onCorrection = null;   // (correction) => void - the host eases my pose by it (takeCorrection() hands it over once)
    this._goRowHeld = false;   // the last InputResult held my row where it was
    this.resyncHold = false;    // set by the position law's resync hold: the next InputResult closes the whole gap and clears it
    this._seats = new GoSeats(this, relayTunnel);
    this.onTravel = null;   // ({status, kind, reason, line}) => void - the server's word on a travel; a refusal's `line` is the player's to read
    this.sceneKey = OPEN_SCENE;   // the scene the server stands my row in: the open world, or the dungeon a scene move stood it in (its receipt's word; a reconnect's hello says it too)
    this.onSceneMove = null;   // ({status, kind, sceneKey, reason, line}) => void - the server's word on a scene move; a refusal leaves the scene the client's own
    this.travelEnabled = null;   // false once the gateway showed it has no travel word: a jump re-dials then, as before it
    this.sceneEnabled = null;    // false once the gateway showed it has no scene move: a dungeon is then the client's own, as before it
    this._goTravel = createGoTravel(this, { ackMs: ACTION_ACK_MS, fallback: () => this._goRejoin() }); this._roomWords = createGoRoomWords(this);
    this._seatRetryAt = null; this._seatBackoff = BACKOFF_MIN_MS;   // my presence seat closed by its room: asked again alone
    this._seatAsks = 0; this._seatGaveUp = false; this._seatTok = null; this._helloMisses = 0; this._openMisses = 0; this._helloAt = null;
  }

  get goReady() { return this.status === 'open' && !!this._goHello; }
  seat(opts = {}) { return new GoSeat(this, opts); }

  // ── lifecycle ──
  join(room = GO_ROOM, pose = null) {
    if (this.superseded || this.permanent) return;   // a close the server would only repeat (a kick, a fallen IronMan, a replaced seat, an old build) is not redialled by a cell crossing
    this._pose = pose ?? this._pose;
    if (this._ws || this._goConnecting) { this._goRelabel(room); return; }   // one socket for the session: a room key is a seat on it, never a reconnect
    this.leave();
    this.room = room; this._closedByUs = false; this.terminal = false; this.door = null; this._backoff = 1000; this._helloMisses = 0; this._openMisses = 0;
    this._open();
  }
  async _open() {
    if (this._goConnecting || !this.room || !this._WS) { if (!this._WS) { this.status = 'error'; this.error = t('net.go.noWebSocket', 'no WebSocket'); } return; }
    this._goConnecting = true; this.status = 'connecting';
    let ticket;
    try { ticket = await this._ticketSource(); } catch (e) { this._goConnecting = false; if (e?.queue) { this._goQueued(e.queue); return; } if (e?.held) { this._goHeld(e.held); return; } if (e?.door) { this._goDoor(e.door); return; } this._goOpenMiss(`ticket: ${e?.message ?? e}`, ticketTransient(e)); return; }   // queued, not failed; a held realm, said and left
    this._goConnecting = false;
    if (this._closedByUs || !this.room) return;
    const protocols = ticket.mode === 'cookie' ? [GO_SUBPROTOCOL] : [GO_SUBPROTOCOL, GO_TICKET_PREFIX + ticket.ticket];
    let ws;
    try { ws = new this._WS(this.url, protocols); } catch (e) { this._goOpenMiss(String(e?.message ?? e)); return; }
    ws.binaryType = 'arraybuffer';
    const tunnel = relayTunnel(ws, () => ({ rk: this.room, open: this._roomSaid === this.room }));   // v1.2: the JSON lane rides the same socket, seated per room
    this._ws = tunnel; this._goHello = null; this._anchor = null; this._ownEntity = null; this._goEntities.clear(); this._goWorld.clear(); this._goPrev = null; this.ownHealthPct = null; this.ownMagicka = null;
    this._roomSaid = null; this._helloAt = null;
    ws.onopen = () => { this.status = 'open'; this.error = null; try { ws.send(encodeClientHello('tuo-js', goHelloPlatform(), goHelloStamp(this.channel, this.buildId))); } catch { /* the close says */ } };   // the stamped hello
    ws.onmessage = (ev) => { if (tunnel === this._ws) this._goReceive(ev.data); };
    ws.onerror = () => { if (tunnel === this._ws && this.status !== 'open') this.error = t('net.go.refusedConnection', 'the Go gateway refused the connection'); };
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
    if (mismatch && !deadline) { this.terminal = true; this.permanent = true; this.terminalAt = this._now(); this.updateRequired = { field: mismatch, client: goHelloStamp(this.channel, this.buildId), server: this._serverStamp }; this.error = t('net.go.updateRequired', 'update required'); this._deliver('update', () => this.onUpdateRequired?.(this.updateRequired)); return; }   // never retried: the same build would be refused again
    if (code === 4002 && reason === MAINTENANCE) { this._goQueued({ position: null, etaS: null, message: MAINTENANCE }); return; }
    if (code === 4002) { this.terminal = true; this.permanent = true; this.terminalAt = this._now(); this.error = t('net.go.replaced', 'signed in somewhere else'); return; }   // replaced
    if (code === 4003) { this.terminal = true; this.permanent = true; this.terminalAt = this._now(); this.kicked = true; this.error = t('net.go.kicked', 'removed from the world by staff'); return; }   // an admin kick or ban: reconnecting would only be refused again, never loop on it
    if (code === 4004) { this.terminal = true; this.permanent = true; this.terminalAt = this._now(); this.fallen = true; this.error = t('net.go.fallen', 'this IronMan character has fallen'); return; }   // IRONMAN: the server will never admit this character again - show the stone, never retry
    this.error = t('net.go.closed', 'gateway closed ({code}{reason})', { code: code ?? '?', reason: reason ? ` ${String(reason).slice(0, 60)}` : '' });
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
      // the seat's badge (the token's title, guild tag, renown level, house - the room's roster word) is the player's: the
      // row, drawn when no seat stands or named by a word, wears it too, so a card or a chat line reads it off either id
      row.title = seat.title ?? null; row.ts = seat.ts ?? null; row.gt = seat.gt ?? null; row.lv = seat.lv ?? null; row.rb = seat.rb ?? null; row.house = seat.house ?? null;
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
  /** A ticket not had. A refusal (4xx) is counted: the same ask would only be refused again, so after the cap the
   *  session says why and stops. A miss the network or the service made (`transient`) counts for nothing and never
   *  ends the session: it is asked again on its own ladder, capped at GO_OPEN_BACKOFF_MAX_MS, and wake() starts the
   *  ladder over - a Deck back from sleep with its Wi-Fi ten seconds behind once ended the session here. */
  _goOpenMiss(msg, transient = false) {
    if (transient) {
      this.status = 'error'; this.error = t('net.go.openWaiting', 'the game server could not be reached ({why}) - trying again', { why: msg });
      if (this._closedByUs) return;
      this._retryAt = this._now() + goRetryMs(this._openBackoff ?? 1000, this._rand); this._openBackoff = Math.min(GO_OPEN_BACKOFF_MAX_MS, (this._openBackoff ?? 1000) * 2);
      return;
    }
    if (++this._openMisses <= GO_OPEN_RETRIES_MAX) { this._goFail(msg, true); return; }
    this.terminal = true; this.terminalAt = this._now(); this.status = 'error'; this.error = t('net.go.openGaveUp', 'gave up connecting to the game server ({why})', { why: msg });
  }
  /** The player's "Play online here" (online.js resume) lifts a permanent close too: the next join is theirs to ask. */
  resume(o) {
    if (this.permanent) { this.permanent = false; this.terminal = false; this.terminalAt = null; this.status = 'closed'; this.error = null; }
    super.resume(o);
  }
  /** Back from sleep: a wait on the network's ladder is over now, the ask is made on the next tick. */
  wake() {
    if (!this._closedByUs && !this.permanent && !this._ws && this._retryAt != null) { this._retryAt = this._now(); this._openBackoff = 1000; this._backoff = 1000; }
    return super.wake();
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
      this.sceneKey = m.scene && m.scene !== OPEN_SCENE ? m.scene : OPEN_SCENE;   // the saved scene the server stood my row in: a reconnect inside a dungeon lands in it, with no door word owed
      if (m.simHz > 0) this._goSimHz = m.simHz;
      if (m.displayName) this.name = m.displayName;
      this.id = m.sessionId;
      this.staffGlyph = m.staffGlyph; this.frozen = m.frozen; this.tradeFrozen = m.tradeFrozen;   // MOD PAGE M4: my own rights and freezes, the hello's word alone
      this._deliver('staff', () => this.onStaff?.({ staffGlyph: m.staffGlyph, frozen: m.frozen, tradeFrozen: m.tradeFrozen }));
      this._goSheet(m);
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
      const whole = this._goChunk(m);
      if (!whole) return;   // one chunk of a larger world: held until its siblings land, so no chunk clears the rows the others carry
      const seen = new Set();
      this._goIndex.clear();
      whole.entities.forEach((e, i) => { if (i < whole.index.length) this._goIndex.set(whole.index[i], e.id); });
      for (const e of whole.entities) { this._goEntity(e, now); seen.add(e.id); }
      for (const id of [...this._goEntities.keys()]) if (!seen.has(id) && id !== this._ownEntity) this._goGone(id);
      for (const id of [...this._goWorld.keys()]) if (!seen.has(id)) this._goGone(id);   // a resync: what vanished while away
      this._goAck(whole.snapshotId);
    } else if (m.kind === 'inputResult') {
      this._goInputResult(m, now);
    } else if (m.kind === 'probePing') {
      try { this._ws.send(encodeProbePong(m.probeId)); this.stats.pongs++; this.stats.sent++; } catch { /* the close says */ }   // the still input stays the keepalive: a pong is no input to the partition
    } else if (m.kind === 'delta') {
      m.changed.forEach((e, i) => { if (i < m.index.length) this._goIndex.set(m.index[i], e.id); });
      for (const e of m.changed) this._goEntity(e, now);
      for (const p of m.poses) this._goPose(p, now);
      for (const id of m.removed) this._goGone(id);
    } else if (m.kind === 'chat') {
      this._goChat(m, now);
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
    } else if (m.kind === 'nudge') {
      this._deliver('nudge', () => this.onNudge?.(m));
    } else if (m.kind === 'event') {
      this._deliver('event', () => this.onEvent?.(m));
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
  /** A snapshot whole, or null while its chunks are still landing. An unchunked snapshot (chunk_count 0 or 1) stands at
   *  once; a chunked one is held by its id until every index has come, then merged in index order. A new id drops a
   *  half-held older one: the server moved on, and the next whole world is the truth. */
  _goChunk(m) {
    if (!(m.chunkCount > 1)) { this._goChunks = null; return m; }
    let h = this._goChunks;
    if (!h || h.id !== m.snapshotId || h.count !== m.chunkCount) { h = this._goChunks = { id: m.snapshotId, count: m.chunkCount, got: new Map() }; }
    h.got.set(m.chunkIndex, m);
    if (h.got.size < h.count) { this.stats.chunksHeld++; return null; }
    this._goChunks = null;
    const parts = [...h.got.keys()].sort((a, b) => a - b).map((k) => h.got.get(k));
    return { kind: 'snapshot', snapshotId: h.id, chunkIndex: 0, chunkCount: h.count, entities: parts.flatMap((p) => p.entities), index: parts.flatMap((p) => p.index), serverTick: Math.max(...parts.map((p) => p.serverTick || 0)) };
  }
  /** The snapshot I applied whole, acknowledged with the last server tick I applied (StateAck, 13). */
  _goAck(snapshotId) {
    if (!(snapshotId > 0)) return;   // an older gateway numbers no snapshot: nothing to acknowledge
    try { this._ws.send(encodeStateAck(snapshotId, this._goTick)); this.stats.acks++; this.stats.sent++; } catch { /* the close says */ }
  }
  /** The server's accepted stand after an input: past GO_RECONCILE_M from my own feet, a soft correction toward it for
   *  the host to ease my pose by (lag's backstop: the partition already follows my feet inside the law); under a
   *  resync hold the whole gap, once. Nothing moves the frame, the peers or the foes. */
  _goInputResult(m, now) {
    // the partition's word on my row after an input: its clock rate (the inputs keep the sim's own clock), and a hold -
    // my feet lay past the resync bound, the row stands where it was, and the next stride starts from there
    if (Number.isFinite(m.tickRate) && m.tickRate > 0) this._goTickRate = m.tickRate;
    this._goRowHeld = !!m.held;   // the travel word's cue: a row that holds is never walked to my feet, only re-stood
    if (m.held) { this._goPrev = null; this.stats.held = (this.stats.held ?? 0) + 1; this._deliver('inputHeld', () => this.onInputHeld?.(m)); }
    this._goAccepted = m.seq;
    const mine = this.serverPose;
    if (!mine) return;
    const dx = m.x - mine.x, dy = m.y - mine.y, dz = m.z - mine.z, gapM = Math.hypot(dx, dz);
    // a held row never walks to my feet: inside the travel bound (or with no travel word, or in a scene) the body is stood back on it
    const restandIt = !!m.held && gapM > GO_RECONCILE_M && !journeyRunning() && (gapM <= GO_HELD_RESYNC_M || this.travelEnabled === false || this.sceneFrame);
    const held = !!this.resyncHold || restandIt;
    if (!held && !(gapM > GO_RECONCILE_M)) { this.correction = null; return; }
    const k = held ? 1 : GO_RECONCILE_SHARE, a = this._frameAnchor(), um = this._units();
    this.resyncHold = false;
    const restand = restandIt && a ? { x: a.x + m.x * um, y: a.y + m.y, z: a.z + m.z * um, yaw: this._pose?.yaw ?? 0, pitch: 0, mv: 0 } : null;   // the row's place in my pose's units
    if (restand) { this._goPrev = null; this._pose = { ...this._pose, x: restand.x, y: restand.y, z: restand.z }; }   // the next input starts from the row, never a stride back across the gap
    this.correction = { x: dx * k * UNITS_PER_M, y: dy * k, z: dz * k * UNITS_PER_M, gapM, seq: m.seq, at: now, held, restand };
    this.stats.corrections++;
    this._deliver('correction', () => this.onCorrection?.(this.correction));
  }
  /** The pending correction, handed over once (null when none stands). */
  takeCorrection() { const c = this.correction; this.correction = null; return c; }
  _goEntity(e, now) {
    if (e.type === 2 || e.type === 3 || e.type === 4 || e.type === 5) { this._goWorldEntity(e); return; }   // FOE / DOOR / LOOT_PILE / PROJECTILE (v1.2): the world's, not a peer
    if (e.type !== 1) return;
    const prev = this._goEntities.get(e.id);
    this._goEntities.set(e.id, e);
    if (e.id === this._ownEntity) { this._goOwnHealth(e); this._goOwnMagicka(e); this._goAnchor(); return; }
    if (!this._anchor) return;   // peers wait for the anchor: drawn once the server has stood me
    const moved = prev ? Math.hypot(e.x - prev.x, e.z - prev.z) > 0.01 : false;
    const words = e.words ?? {};   // v1.2: the peer's words ride the row; the struck point comes into my frame as the pose does
    const fa = this._frameAnchor(), um = this._units();   // a mate inside the dungeon with me is the scene's metres, as I am
    const pose = validPose({
      ...words, ...(words.hp ? { hp: [fa.x + words.hp[0] * um, fa.y + words.hp[1], fa.z + words.hp[2] * um] } : {}),
      x: fa.x + e.x * um, y: fa.y + e.y, z: fa.z + e.z * um,
      yaw: e.yaw, pitch: e.pitch, mv: moved ? (e.mv === 2 ? 2 : 1) : 0, wd: e.wd, ...(e.words ? null : this._roomWords.of(e.id)),
      ...(e.swingCount ? { an: e.swingCount } : null), ...(e.swingState ? { as: e.swingState } : null), ...(e.spellReadied ? { sr: 1 } : null),   // the row's own counters (the daemon lays them from the peer's input) over the room's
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
  /** A say, a yell or a whisper the partition fanned to me: the same law as a relay line's (sanitizeChat, sanitizeName,
   *  the room's inbound gate), and the line stands under the SPEAKER'S ROW ID, the id the local tab's earshot test
   *  (net/chat.js localLineHeard) looks for among the peers I draw - a made-up id matched nobody and every other
   *  player's line was dropped. An older daemon that names no row is read by the display name over the rows I hold;
   *  a speaker I cannot place is still not heard, as the relay's law has it. Party and guild lines never come this way. */
  _goChat(m, now) {
    const text = sanitizeChat(m.text);
    if (!text) return;
    if (!this._lineIn(this.room ?? GO_ROOM, null, now)) return;
    const id = m.senderId || this._goRowNamed(m.sender) || `go:${m.sender}`;
    const mine = m.senderId ? m.senderId === this._ownEntity : (!!this.name && m.sender === this.name);
    this._deliver('chat', () => this.onChat?.({ id, name: sanitizeName(m.sender), text, at: now, mine, sub: null, ch: null, ...(m.me ? { me: true } : {}) }));
  }
  _goRowNamed(name) {
    if (!name) return null;
    for (const e of this._goEntities.values()) if (e.type === 1 && e.name === name) return e.id;
    return null;
  }
  /** v1.1: a pose-only change of an entity this client already holds a full row for; unknown indices are ignored (a row lost to a resync). */
  _goPose(p, now) {
    const id = this._goIndex.get(p.index);
    if (!id) return;
    const prev = this._goEntities.get(id) ?? this._goWorld.get(id);
    if (!prev) return;
    this._goEntity({ ...prev, x: p.x, y: p.y, z: p.z, yaw: p.yaw, mv: p.mv, wd: p.wd }, now);
  }
  /** The hello's sheet: the pools the server holds of me (my bars stand from them at the join, before any row), the
   *  rates and the place, and the badge my own card wears - the title the account has on, the guild's tag, the renown
   *  level - said off the wire's own facts, as the relay said them off the token. A hello from an older server carries
   *  no sheet (maxHealth 0) and says nothing. */
  _goSheet(m) {
    this.replicationHz = m.replicationHz > 0 ? m.replicationHz : this.replicationHz ?? 0;
    this.worldSpace = m.worldSpace || ''; this.instanceId = m.instanceId || '';
    const f = m.sheet;
    if (!f) return;
    this.title = readBadge({ title: f.title || null }).title;
    this.gt = readGuildTag({ gt: f.guildTag || null });
    this.lv = f.renownLevel > 0 ? readRenown({ lv: f.renownLevel }) : null;
    if (!(f.maxHealth > 0)) { this.sheet = null; return; }
    this.sheet = { ...f };
    // a rise in flight: the server still holds the row dead until its RESPAWN word is served, so the hello's 0 is the old
    // death; laid on the risen body it killed it again and the frame left the socket before the word's receipt
    if (riseInFlight() && !(f.curHealth > 0)) { this.sheet = { ...f, curHealth: undefined, rising: true }; if (this.stats) this.stats.riseHeld = (this.stats.riseHeld ?? 0) + 1; }
    this._deliver('sheet', () => this.onSheet?.(this.sheet));
  }
  /** My own row's health_pct, said once per change: the daemon writes it from my server sheet (100 until a landing
   *  lowers it), so the first word after a join is the sheet's, not a blow. */
  _goOwnHealth(own) {
    const pct = Number.isFinite(own.hp) ? own.hp : null;
    if (pct === null || pct === this.ownHealthPct) return;
    if (pct > 0) riseSawLife();
    else if (riseInFlight()) { if (this.stats) this.stats.riseHeld = (this.stats.riseHeld ?? 0) + 1; return; }   // the dead row the RESPAWN word is about to revive: no new death
    const prev = this.ownHealthPct;
    this.ownHealthPct = pct;
    this._deliver('ownHealth', () => this.onOwnHealth?.(pct, prev));
  }
  /** My own row's spell points (fields 17/18, added under minor 2), said once per change: a row with no maximum carries no pool (an
   *  older daemon, no sheet yet) and says nothing. */
  _goOwnMagicka(own) {
    if (!(own.mpMax > 0) || !Number.isFinite(own.mp) || own.mp === this.ownMagicka) return;
    const prev = this.ownMagicka;
    this.ownMagicka = own.mp;
    this._deliver('ownMagicka', () => this.onOwnMagicka?.(own.mp, own.mpMax, prev));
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
    const a = this._frameAnchor(), um = this._units();
    return { x: (this._pose.x - a.x) / um, y: this._pose.y - a.y, z: (this._pose.z - a.z) / um };
  }
  /** The server's foes, doors, loot piles and projectiles (v1.2), in the SERVER's metres (not converted: the host owns how they are drawn).
   *  `onWorldEntity({entity})` fires for each new or changed one, `onWorldEntity({gone: id})` when one leaves. */
  get worldEntities() { return this._goWorld.list?.() ?? [...this._goWorld.values()]; }   // a plain Map put in its place (a test harness) is still read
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
    const period = 1000 / (this._goSimHz * this._goTickRate);   // the sim's own clock: under dilation it takes a tick less often, and so do the inputs
    if (now < this._goNextInputAt) return false;   // the server integrates one tick an input: the inputs keep the tick's own clock, so a frame that lands late is paid back and the rate stays the sim's
    const standing = this._goTravel.held(pose, now); if (standing) { pose = this._goTravel.spectatorRow(); if (!pose) return false; }   // a held pose goes nowhere, but a spectator's free camera still owes the daemon its own row, standing: no stride from the gap to the camera's pose, none after it, no room frame
    const parked = !standing && this._goTravel.parked();   // indoors my row is the server's hidden park: it owes no feet (the interior's frame is not the open world's) and no stride
    const prev = standing || parked ? null : this._goPrev, gait = gaitOfPose(pose);
    let forward = 0, yaw = Number.isFinite(pose.yaw) ? pose.yaw : 0, sprint = false;
    if (prev) {
      const dt = Math.max(0.001, (now - prev.at) / 1000);
      const u = this._units();
      const dx = (pose.x - prev.x) / u, dz = (pose.z - prev.z) / u, d = Math.hypot(dx, dz);
      if (d / dt > 0 && d > this._goTravel.resyncM()) { this._goPrev = null; if (this.travelEnabled === false) this._goRejoin(); return false; }   // a jump is no stride: the travel word re-places me, a gateway without one is re-dialled
      const v = d / dt;
      if (v > 0.05) { yaw = Math.atan2(dx, dz); sprint = pose.mv === 2 || v > goPace(this.goPaces, gait, false); forward = Math.min(1, v / goPace(this.goPaces, gait, sprint)); }
    }
    this._goPrev = standing || parked ? null : { x: pose.x, z: pose.z, at: now };
    const a = this._frameAnchor(), um = this._units();   // v1.2: my words ride the input; the struck point goes out in the server's metres (a scene's own inside)
    const words = encodePeerWords(pose, a ? (v, i) => (i === 1 ? v - a.y : (v - (i === 0 ? a.x : a.z)) / um) : (v, i) => (i === 1 ? v : v / um));
    const feet = a && !standing && !parked ? { x: (pose.x - a.x) / um, y: pose.y - a.y, z: (pose.z - a.z) / um } : null;   // a held or parked row owes no feet: it stands
    const frame = encodeClientInput({ seq: ++this._goSeq, forward, yaw, pitch: pose.pitch, jump: !!pose.jump, sprint, swingCount: pose.an, swingState: pose.as, weaponDrawn: !!pose.wd, spellReadied: !!pose.sr, castCount: pose.cn, castRange: pose.cr, clientTick: this._goClientTick(), gait, words, pose: feet }); if (!standing) this._roomWords.send(pose, now);
    try { this._ws.send(frame); } catch { return false; }
    const base = Number.isFinite(this._goNextInputAt) ? this._goNextInputAt : now;
    this._goNextInputAt = now - (base + period) > period ? now + period : base + period;   // a stall past one tick is not paid back in a burst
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
  /** The session scene move (ClientAction 11): the detector's word at a dungeon's door; the receipt answers `sceneKey`, `copy` and `stood`. */
  sendSceneMove(sceneMove) { return this._sendAction({ sceneMove: { ...sceneMove } }); }
  /** Whether my row stands in a scene of its own: every pose, row and point is then the scene's metres, no anchor and no unit scale. */
  get sceneFrame() { return this.sceneKey !== OPEN_SCENE; }
  /** The wire's units per server metre in the frame my row stands in. */
  _units() { return this.sceneFrame ? 1 : UNITS_PER_M; }
  /** The server's origin in my frame: the level's in the open world, the scene's own inside. */
  _frameAnchor() { return this.sceneFrame ? SCENE_ORIGIN : this._anchor; }
  /** Release my readied book spell (ClientAction 12): same receipt contract as sendAttack; the verdict adds the server's magicka
   *  after the spend. Its own name: OnlineSession's sendCast is the party mate's directed cast frame, which a Go session keeps.
   *  An item's spell names the item's save uid in itemId: the server judges it by that item, not by a book slot or a price. */
  sendCastIntent(bookSlot, stdIndex = 0, aimYaw = 0, aimPitch = 0, targetEntityId = '', itemId = '') { return this._sendAction({ cast: { bookSlot, stdIndex, aimYaw, aimPitch, targetEntityId: String(targetEntityId ?? ''), ...(itemId ? { itemId: String(itemId) } : {}) } }); }
  /** A restorative potion drunk: the server finds the bottle on my stored sheet, spends one, and raises my pools; the receipt answers `health`, `healed`, `magicka` and `fatigue`. */
  sendPotion({ itemId = '', recipeKey }) { return this._sendAction({ potion: { itemId: String(itemId ?? ''), recipeKey } }); }
  /** A rest ended (or `hours` rested, kind HOURS): the server raises my health and magicka itself and answers the numbers on the receipt. */
  sendRest(kind = REST_KIND.SHORT, hours = 0) { return this._sendAction({ rest: { kind, hours } }); }
  /** Any other heal (ClientAction 16): names what was used; the server decides the amount, spends it and answers `health`, `healed`, `healedMagicka`, `magicka`, `fatigue`, `gold`. */
  sendHeal(source, { itemId = '', key = 0, count = 0, health = 0, magicka = 0 } = {}) { return this._sendAction({ heal: { source, itemId: String(itemId ?? ''), key, count, health, magicka } }); }
  sendCure(kinds, source = CURE_SOURCE.OTHER) { return this._sendAction({ cure: { kinds, source } }); }
  /** The server's own word on a party member's vitals: the health percent and the spell points the row of the account's
   *  character carries (Entity health_pct, magicka, max_magicka), or null while no row of that account stands in my
   *  interest list. A row's id is `<account>:<character>` (goEntityCharId), so the account names it. */
  rowVitals(acct) {
    const head = `${acct ?? ''}:`;
    if (head.length < 2) return null;
    for (const [id, e] of this._goEntities) {
      if (id === this._ownEntity || !id.startsWith(head)) continue;
      return { hpPct: Number.isFinite(e.hp) ? e.hp : null, mp: e.mpMax > 0 && Number.isFinite(e.mp) ? e.mp : null, mpMax: e.mpMax > 0 ? e.mpMax : null };
    }
    return null;
  }
  /** The referee's report: what a foe's connected blow took off me (the server's own landing, as my hurt door let it through). The partition matches it to the blow it rolled and answers the verdict on the receipt; a session whose reports name blows it never dealt is kicked. */
  sendFoeHit(foeId, damage, swingSeq = 0) { return this._sendAction({ foeHit: { foeId: String(foeId ?? ''), damage: damage | 0, swingSeq } }); }
  /** My judgement on one of my beaten revenants the server holds kneeling: its fate ('kill' or 'spare'), or the answer to its question (the option's id). The partition applies it and answers the receipt. */
  sendRevenantAct(foeId, word, kind = REVENANT_ACT.FATE) { return this._sendAction({ revenantAct: { foeId: String(foeId ?? ''), word: String(word ?? ''), kind } }); }
  /** An artifact's release beside me (ClientAction 18): SoulBound's break (no line-of-sight check) or the Sanguine Rose's allied Daedroth; the partition stands it and judges the kind (NOT_SUMMONABLE refuses). */
  sendLooseStand(mobileType, { allied = false, lineOfSight = true } = {}) { return this._sendAction({ looseStand: { mobileType, allied, lineOfSight } }); }
  /** My crime law's word (ClientAction 19): the partition stands the town's watch beside me where a town's rect holds my row (NOT_A_TOWN, WATCH_STANDS refuse). */
  sendCrime(crime) { return this._sendAction({ crime: { crime } }); }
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
  _actDone(a, status, m = null) { this._acts.delete(requestIdHex(a.id)); a.resolve({ status, requestId: requestIdHex(a.id), attempts: a.attempts, ...(m ? { damage: m.damage, slain: m.slain, reason: m.reason, hit: m.hit, foeHp: m.foeHp, ...(Number.isFinite(m.magicka) ? { magicka: m.magicka } : {}), ...(Number.isFinite(m.healthPct) && m.healthPct > 0 ? { healthPct: m.healthPct } : {}), ...(Number.isFinite(m.fatigue) ? { fatigue: m.fatigue } : {}), ...(Number.isFinite(m.serverDistCm) ? { serverDist: m.serverDistCm / 100, serverLimit: (m.serverLimitCm ?? 0) / 100 } : {}), ...(Number.isFinite(m.health) ? { health: m.health } : {}), ...(Number.isFinite(m.healed) ? { healed: m.healed } : {}), ...(Number.isFinite(m.healedMagicka) ? { healedMagicka: m.healedMagicka } : {}), ...(Number.isFinite(m.healSource) ? { healSource: m.healSource } : {}), ...(Number.isFinite(m.gold) ? { gold: m.gold } : {}), ...(Array.isArray(m.lootItems) ? { lootItems: m.lootItems } : {}), ...(Number.isFinite(m.silver) ? { silver: m.silver } : {}), ...(Number.isFinite(m.lootDropped) ? { lootDropped: m.lootDropped } : {}), ...(Number.isFinite(m.accepted) ? { accepted: m.accepted } : {}), ...(m.sceneKey != null ? { sceneKey: m.sceneKey, copy: m.copy ?? 1, stood: m.stood } : {}) } : {}) }); }   // v1.2: the server's verdict words ride a real receipt; hit / foeHp when the relay says them; serverDist / serverLimit (metres) what it measured when reach or sight refused
  _actsSettle(status) { for (const a of [...this._acts.values()]) this._actDone(a, status); }
  _goRejoin() { const room = this.room, pose = this._pose; this.leave(); this.join(room, pose); }
  /** A local line out, under the relay path's own law (online.js sendChat): sanitized here as the partition sanitizes
   *  it, spent against the same chat bucket, the action flag carried. A party's or a guild's line is the room's. */
  sendChat(text, { ch = null, me = false } = {}) {
    if (ch === 'party' || ch === 'guild') return super.sendChat(text, { ch, me });
    const line = sanitizeChat(text);
    if (!line || !this.goReady) return false;
    const gate = chatGate(this._cbucket, this._now());
    if (!gate.pass) return false;
    try { this._ws.send(encodeChatSend(line, 'SAY', '', me)); } catch { return false; }
    this._cbucket = gate.bucket;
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
