// GO-GATEWAY E2E (dev tool, driven by backend-go cmd/tuo-server gosession_e2e_test.go): two real GoSession
// clients log in, take desktop tickets, join the Go gateway with the stamped hello and must see each other move
// and chat. Exit 0 = pass. Never points at Cloudflare; every URL comes from the environment:
// GO_ACCOUNT_URL GO_GATEWAY_URL GO_PASSWORD GO_{A,B}_USER GO_{A,B}_CHAR GO_{A,B}_NAME.
import { GoSession, accountTicketSource, GO_PROTOCOL_MAJOR } from '../src/net/goGateway.js';
import { bodiesOf, drawnAs } from './drawnBodies.mjs';

const env = (k) => { const v = process.env[k]; if (!v) { console.error(`missing ${k}`); process.exit(2); } return v; };
const ACCOUNT = env('GO_ACCOUNT_URL'), GATEWAY = env('GO_GATEWAY_URL'), PASS = env('GO_PASSWORD');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function login(user) {
  const r = await fetch(`${ACCOUNT}/v1/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: user, password: PASS }) });
  if (!r.ok) throw new Error(`login ${user}: ${r.status}`);
  return (await r.json()).session_token;
}

async function client(tag) {
  const token = await login(env(`GO_${tag}_USER`));
  const s = new GoSession({
    url: GATEWAY, name: 'unused', id: `e2e-${tag}`, secret: `e2e-secret-${tag}-0000`,
    ticketSource: accountTicketSource({ accountUrl: ACCOUNT, bearer: () => token, characterId: env(`GO_${tag}_CHAR`), mode: 'subprotocol' }),
  });
  s.chats = [];
  s.onChat = (line) => s.chats.push(line);
  return s;
}

const fail = (msg, extra = {}) => { console.log(JSON.stringify({ ok: false, msg, ...extra })); process.exit(1); };

const a = await client('A'), b = await client('B');
const start = { x: 1000, y: 0, z: 1000, yaw: 0, pitch: 0, mv: 0 };
a.join(undefined, { ...start }); b.join(undefined, { ...start, x: 1040 });
for (let i = 0; i < 100 && !(a.goReady && b.goReady); i++) { a.tick(); b.tick(); await sleep(50); }
if (!a.goReady || !b.goReady) fail('not ready', { a: [a.status, a.error], b: [b.status, b.error] });
if (a.name !== env('GO_A_NAME') || b.name !== env('GO_B_NAME')) fail('server-derived names not adopted', { a: a.name, b: b.name });
// the server's hello answers the stamped ClientHello with its own stamp (fields 9-13)
const stamp = { major: a._goHello.protocolMajor, minor: a._goHello.protocolMinor, channel: a._goHello.channel, serverBuild: a._goHello.serverBuild, held: a._goHello.heldFeatures };
if (stamp.major !== GO_PROTOCOL_MAJOR || !stamp.channel) fail('server hello carried no matching protocol stamp', { stamp });

// Anchor both (a first pose after the hello), then chat while standing together (SAY range).
a.sendPose({ ...start }); b.sendPose({ ...start, x: 1040 });
await sleep(300);
if (!a.sendChat('hello from the canonical client')) fail('sendChat refused');
for (let i = 0; i < 40 && !b.chats.length; i++) await sleep(50);
const line = b.chats[0];
if (!line || line.text !== 'hello from the canonical client' || line.name !== env('GO_A_NAME')) fail('B did not hear A with the server-derived name', { line });

// GO_RELAY_JSON=1 drives the JSON lane - a relay_json frame after the hello must be taken and the socket
// kept (a later delta still arrives); GO_RELAY_ROOM=1 (a room mounted behind the gateway) must answer it within 3 s.
let relay = null;
if (process.env.GO_RELAY_JSON === '1') {
  const received = a.stats.received;
  if (!a._send({ t: 'who', id: b.id })) fail('relay_json send refused after the hello', { relayOut: a.stats.relayOut });
  for (let i = 0; i < 20 && a.stats.received === received; i++) { a.sendPose({ ...start }); a.tick(); b.tick(); await sleep(50); }
  if (a.status !== 'open' || a.stats.received === received) fail('socket did not survive the relay_json frame', { status: a.status, error: a.error });
  if (process.env.GO_RELAY_ROOM === '1') {
    for (let i = 0; i < 60 && !a.stats.relayIn; i++) { a.tick(); await sleep(50); }
    if (!a.stats.relayIn) fail('the room answered nothing on the JSON lane within 3 s', { relayOut: a.stats.relayOut });
  }
  relay = { out: a.stats.relayOut, in: a.stats.relayIn };
}

// A walks +z; B must draw A moving the same way, through OnlineSession's own peers/drawable surface.
let pose = { ...start };
let firstZ = null, lastZ = null;
for (let i = 0; i < 40; i++) {
  pose = { ...pose, z: pose.z + 40 * 0.5, mv: 1 };   // 0.5 m a step at 10 Hz
  a.sendPose(pose); b.sendPose({ ...start, x: 1040 });
  a.tick(); b.tick();
  await sleep(110);
  // No room is mounted behind this gateway and no identity token is minted, so no seat opens and a player's one body is the
  // partition row. A seat drawn here means the premise is gone: look the player up by seat, as tools/seaOnlineValidate.mjs a1 does.
  const how = drawnAs(b, a);
  if (how === 'seat' || how === 'twice') fail(`B drew A as ${how}: a room seat opened in a driver that mounts no room`, { how, seats: b._seatOf.size });
  const seen = bodiesOf(b, a)[0];
  if (seen) { firstZ ??= seen.shown.z; lastZ = seen.shown.z; }
}
if (firstZ == null) fail('B never drew A', { peers: [...b.peers.keys()], aid: a._ownEntity });
if (!(lastZ - firstZ > 40)) fail('B did not see A advance in +z', { firstZ, lastZ });
const aSeesB = drawnAs(a, b) === 'row';
if (!aSeesB) fail('A never drew B as its row', { how: drawnAs(a, b) });
a.leave(); b.leave();
console.log(JSON.stringify({ ok: true, aId: a.id, bId: b.id, stamp, relay, chat: line.text, sender: line.name, bSawAZ: [Math.round(firstZ), Math.round(lastZ)], aSeesB }));
process.exit(0);
