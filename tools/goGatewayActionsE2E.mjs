// GO-GATEWAY ACTIONS E2E (dev tool, driven by backend-go cmd/tuo-server gosession_actions_e2e_test.go).
// Real GoSession clients vs the real gateway + PostgreSQL. GO_MODE=enabled: loot APPLIED, same-request replay
// APPLIED without a second claim, a second character's claim of the same pile REJECTED, an injected RETRY is
// retried with the SAME request_id and then APPLIED. GO_MODE=disabled: the D21 default answers NOT_ENABLED.
// Exit 0 = pass. Never points at Cloudflare; every URL comes from the environment:
// GO_MODE GO_ACCOUNT_URL GO_GATEWAY_URL GO_PASSWORD GO_{A,B}_USER GO_{A,B}_CHAR GO_{A,B}_NAME GO_LOOT_1 GO_LOOT_2.
import { GoSession, accountTicketSource } from '../src/net/goGateway.js';

const env = (k) => { const v = process.env[k]; if (!v) { console.error(`missing ${k}`); process.exit(2); } return v; };
const ACCOUNT = env('GO_ACCOUNT_URL'), GATEWAY = env('GO_GATEWAY_URL'), PASS = env('GO_PASSWORD'), MODE = env('GO_MODE');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (msg, extra = {}) => { console.log(JSON.stringify({ ok: false, msg, ...extra })); process.exit(1); };

async function client(tag, randomBytes) {
  const r = await fetch(`${ACCOUNT}/v1/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: env(`GO_${tag}_USER`), password: PASS }) });
  if (!r.ok) throw new Error(`login ${tag}: ${r.status}`);
  const token = (await r.json()).session_token;
  const s = new GoSession({
    url: GATEWAY, name: 'unused', id: `e2e-${tag}`, secret: `e2e-secret-${tag}-0000`, randomBytes,
    ticketSource: accountTicketSource({ accountUrl: ACCOUNT, bearer: () => token, characterId: env(`GO_${tag}_CHAR`), mode: 'subprotocol' }),
  });
  s.join(undefined, { x: 1000, y: 0, z: 1000, yaw: 0, pitch: 0, mv: 0 });
  for (let i = 0; i < 100 && !s.goReady; i++) { s.tick(); await sleep(50); }
  if (!s.goReady) fail(`${tag} not ready`, { status: s.status, error: s.error });
  return s;
}
// Settle a pending action while pumping tick() the way the host's frame loop does.
async function settle(s, p, ms = 20000) {
  let out = null; p.then((v) => { out = v; });
  for (let t = 0; t < ms && !out; t += 50) { s.tick(); await sleep(50); }
  if (!out) fail('action never settled', { pending: s.pendingActions });
  return out;
}
// A scripted request_id source: each call takes the next seed, so a replay can reuse one on purpose.
const seeds = (...list) => { let n = 0; return () => { const b = list[Math.min(n++, list.length - 1)]; return Uint8Array.from({ length: 16 }, (_, i) => (b + i) & 0xff); }; };

if (MODE === 'disabled') {
  const a = await client('A', seeds(1));
  const r = await settle(a, a.sendLoot(env('GO_LOOT_1')));
  if (r.status !== 'NOT_ENABLED' || a.actionsEnabled !== false) fail('D21 default did not answer NOT_ENABLED', { r });
  if (a.status !== 'open') fail('connection did not stay open after 1001', { status: a.status });
  a.leave();
  console.log(JSON.stringify({ ok: true, mode: MODE, result: r }));
  process.exit(0);
}

const a = await client('A', seeds(1, 1, 50)), b = await client('B', seeds(100));
const r1 = await settle(a, a.sendLoot(env('GO_LOOT_1')));
if (r1.status !== 'APPLIED') fail('first claim not APPLIED', { r1 });
const replay = await settle(a, a.sendLoot(env('GO_LOOT_1')));   // scripted: the SAME request_id again
if (replay.status !== 'APPLIED' || replay.requestId !== r1.requestId) fail('replay of the same request_id was not APPLIED', { replay });
const rb = await settle(b, b.sendLoot(env('GO_LOOT_1')));   // another character, another request: the pile is taken
if (rb.status !== 'REJECTED') fail('second character was not REJECTED', { rb });
// GO_LOOT_2 is the pile whose first attempt the test harness answers with RETRY before applying it.
const r2 = await settle(a, a.sendLoot(env('GO_LOOT_2')));
if (r2.status !== 'APPLIED' || r2.attempts < 2) fail('RETRY was not retried to APPLIED', { r2 });
a.leave(); b.leave();
console.log(JSON.stringify({ ok: true, mode: MODE, first: r1, replay, secondCharacter: rb.status, afterRetry: r2 }));
process.exit(0);
