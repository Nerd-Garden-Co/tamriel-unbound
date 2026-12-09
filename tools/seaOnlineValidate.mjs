// SEA ONLINE (dev tool, driven by backend-go cmd/tuo-server sea_online_e2e_test.go): two real GoSession clients in
// one process on the in-process Go gateway prove the Eltheric Ocean's and the harbour board's launch points, each
// check naming the law file it reads. Prints one JSON line {ok, checks, facts}; the Go test judges it against its own
// laws (the box, the node rolls, the budget's cap) and against the known-red list. Exit 0 = the run completed.
// Env: GO_ACCOUNT_URL GO_GATEWAY_URL GO_PASSWORD GO_{A,B}_USER GO_{A,B}_CHAR GO_BUDGET_CAP.
import { GoSession, accountTicketSource } from '../src/net/goGateway.js';
import { drawnAs } from './drawnBodies.mjs';
import { PIXEL_UNITS, POSE_BOUND, validPose, cellRoomOfWire, isCellRoom } from '../src/net/wire.js';
import { ETHER_BOX, VEIL_X, VEILHAVEN_CELL, VEILHAVEN_AT, inEther, inVeil, isleOfCell, ISLE_CELL_PX } from '../src/world/ethericSea.js';
import { pixelOk, nodeKey, nodeRoll, nodeCount, NODE_KINDS } from '../src/net/nodeLaw.js';
import { LEGENDS } from '../src/systems/naval/etherShips.js';
import { SHIP_CLASSES } from '../src/systems/naval/navalShips.js';
import { validNavalRecord } from '../src/systems/naval/navalWire.js';
import { claimBeats } from '../src/scenes/naval/navalHost.js';
import { boardFor, takeContract, advance, payOf, HARBOUR_CONTRACT_KINDS } from '../src/systems/naval/harbourBoard.js';
import { GOODS, GOODS_GROUP, mintGood } from '../src/systems/naval/tradeGoods.js';
import { SHOP_BUYS_GROUPS, shopBuysItem } from '../src/systems/shopStock.js';

const env = (k) => { const v = process.env[k]; if (!v) { console.error(`missing ${k}`); process.exit(2); } return v; };
const ACCOUNT = env('GO_ACCOUNT_URL'), GATEWAY = env('GO_GATEWAY_URL'), PASS = env('GO_PASSWORD'), CAP = Number(env('GO_BUDGET_CAP'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const checks = [];
const facts = {};
/** @param {string} id @param {boolean} ok @param {string} law the file:line the check reads @param {any} [detail] */
const check = (id, ok, law, detail = null) => { checks.push({ id, ok: !!ok, law, detail }); };

const json = async (path, token, body, method = 'POST', headers = {}) => {
  const r = await fetch(`${ACCOUNT}${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  let answer = null;
  try { answer = await r.json(); } catch { answer = null; }
  return { status: r.status, answer };
};
const login = async (user) => {
  const r = await json('/v1/login', null, { username: user, password: PASS });
  if (r.status !== 200) throw new Error(`login ${user}: ${r.status}`);
  return r.answer.session_token;
};
const session = (tag, token) => {
  const s = new GoSession({
    url: GATEWAY, name: `sea-${tag}`, id: `sea-${tag}`, secret: `sea-secret-${tag}-0000`, look: {},
    ticketSource: accountTicketSource({ accountUrl: ACCOUNT, bearer: () => token, characterId: env(`GO_${tag}_CHAR`), mode: 'subprotocol' }),
    // the room's hello carries the account's identity token (the page mints it through accountTokenMinter)
    mintToken: async () => { const r = await json('/v1/auth/token', token, { character: env(`GO_${tag}_CHAR`) }); return r.status === 200 && typeof r.answer?.token === 'string' ? r.answer.token : null; },
  });
  s.foesIn = [];
  s.onFoes = (id, data) => s.foesIn.push({ id, data });
  return s;
};
const pump = async (sessions, until, ms = 5000) => {
  for (let i = 0; i < ms / 50 && !until(); i++) { for (const s of sessions) s.tick(); await sleep(50); }
  return until();
};

// ---------- (a) the Eltheric Ocean ----------
const landfall = { px: VEILHAVEN_CELL[0] * ISLE_CELL_PX + ETHER_BOX.x0 + VEILHAVEN_AT[0], py: VEILHAVEN_CELL[1] * ISLE_CELL_PX + ETHER_BOX.y0 + VEILHAVEN_AT[1] };
facts.landfall = landfall;
const poseAt = (px, py, dx = 0) => ({ x: px * PIXEL_UNITS + dx, y: 0, z: (499 - py) * PIXEL_UNITS, yaw: 0, pitch: 0, mv: 0 });

// a0: the box and its Veilhaven stand inside the wire's pose bound at every corner (src/net/wire.js:"export function validPose" validPose, src/net/wire.js:"export const POSE_BOUND" POSE_BOUND)
const corners = [[ETHER_BOX.x0, ETHER_BOX.y0], [ETHER_BOX.x1 - 1, ETHER_BOX.y0], [ETHER_BOX.x0, ETHER_BOX.y1 - 1], [ETHER_BOX.x1 - 1, ETHER_BOX.y1 - 1], [landfall.px, landfall.py]];
facts.cornerPoses = corners.map(([px, py]) => poseAt(px, py));
check('a0-box-in-pose-bound', facts.cornerPoses.every((p) => validPose(p) && Math.abs(p.x) <= POSE_BOUND && Math.abs(p.z) <= POSE_BOUND), 'src/net/wire.js:"export function validPose(p)" validPose + src/world/ethericSea.js:"export const ETHER_BOX" ETHER_BOX');
check('a0-just-past-north-refused', validPose(poseAt(ETHER_BOX.x0, -7694)) === null && validPose(poseAt(ETHER_BOX.x0, -7692)) !== null, 'src/world/ethericSea.js:"so y over -7693" + src/net/wire.js:"Math.abs(z) > POSE_BOUND"');
check('a0-veilhaven-in-the-box-and-the-veil-east-of-it', inEther(landfall.px, landfall.py) && !inVeil(landfall.px, landfall.py) && inVeil(VEIL_X, landfall.py), 'src/world/ethericSea.js:"export const inEther =" inEther / src/world/ethericSea.js:"export const inVeil =" inVeil');

// a1: two clients on the Go gateway at the landfall past the Veil see each other
const tokenA = await login(env('GO_A_USER')), tokenB = await login(env('GO_B_USER'));
const A = session('A', tokenA), B = session('B', tokenB);
const startA = poseAt(landfall.px, landfall.py), startB = poseAt(landfall.px, landfall.py, 40);
A.join(undefined, { ...startA }); B.join(undefined, { ...startB });
const ready = await pump([A, B], () => A.goReady && B.goReady, 6000);
check('a1-both-ready-on-the-gateway', ready, 'tools/goGatewayE2E.mjs:"const s = new GoSession" (the GoSession handshake) over cmd/tuo-server wsHandler', { a: [A.status, A.error], b: [B.status, B.error] });
if (ready) {
  A.sendPose({ ...startA }); B.sendPose({ ...startB });
  // The room is mounted and the hello mints a token, so each player ends up drawn once, as the room's seat (the row stands down);
  // waiting for that keeps the check off the race between the row arriving first and the seat's welcome.
  const bothSeats = () => drawnAs(A, B) === 'seat' && drawnAs(B, A) === 'seat';
  let seen = await pump([A, B], () => { A.sendPose({ ...startA }); B.sendPose({ ...startB }); return bothSeats(); }, 6000);
  for (let i = 0; seen && i < 6; i++) { await pump([A, B], () => false, 50); seen = bothSeats(); }
  check('a1-each-draws-the-other-past-the-veil', seen, 'src/net/goGateway.js:"const prev = this._goEntities.get(e.id)" _goEntity (peers placed against the anchor) over the partition', { aPeers: A.drawable().length, bPeers: B.drawable().length, aDrawsB: drawnAs(A, B), bDrawsA: drawnAs(B, A) });
}

// a2: the isle nodes are the same for both - each client reads one law, the Go test reads the other (internal/professions/nodes keys.go:9 / hash.go:24)
const isle = isleOfCell(VEILHAVEN_CELL[0] - 3, VEILHAVEN_CELL[1]);
const probes = [[landfall.px, landfall.py], isle ? [isle.px, isle.py] : [landfall.px - 30, landfall.py], [ETHER_BOX.x0, ETHER_BOX.y0], [ETHER_BOX.x0 - 1, ETHER_BOX.y0], [ETHER_BOX.x1, ETHER_BOX.y1 - 1], [ETHER_BOX.x1 - 1, ETHER_BOX.y1 - 1], [0, 0], [999, 499], [1000, 500]];
const day = 20800;
facts.nodes = probes.map(([x, y]) => ({ x, y, day, pixelOk: pixelOk(x, y), key: nodeKey({ kind: 'herb', x, y, day, slot: 0 }), roll: nodeRoll('herb', x, y, day, 0, 0), count: nodeCount(0, 'tree') }));
const rollsAgain = probes.map(([x, y]) => nodeRoll('herb', x, y, day, 0, 0));
check('a2-isle-nodes-the-same-for-both', JSON.stringify(rollsAgain) === JSON.stringify(facts.nodes.map((n) => n.roll)) && facts.nodes[0].pixelOk && facts.nodes[1].pixelOk, 'src/net/nodeLaw.js:"export const pixelOk" pixelOk, src/net/nodeLaw.js:"export const nodeRoll" nodeRoll (seeded by the world day)', { kinds: Object.keys(NODE_KINDS).length });

// a3: the legend's claim - the law at both ends, then the carriage over the gateway
const legend = LEGENDS[0];
const clsIdx = SHIP_CLASSES.findIndex((c) => c.id === legend.classId);
const seed = 0x1e6e;
const row = (n, gen) => [n, clsIdx, 0, startA.x, 0, startA.z, 0, 5, 1, 100, 100, 100, 0, 0, seed, 0, 0, gen, 17];
const wordOf = (n, gen) => ({ s: [row(n, gen)] });
facts.legend = { id: legend.id, classIdx: clsIdx };
check('a3-legend-word-through-the-door', clsIdx >= 0 && validNavalRecord(wordOf(1, 0))?.ships?.[0]?.classId === legend.classId, 'src/systems/naval/navalWire.js:"export function validNavalRecord" validNavalRecord, src/systems/naval/etherShips.js:"export const LEGENDS" LEGENDS');
check('a3-claim-law-first-stands-second-yields', claimBeats(0, 'peerA', 0, 'peerB') === true && claimBeats(0, 'peerB', 0, 'peerA') === false && claimBeats(1, 'peerZ', 0, 'peerA') === true && claimBeats(0, 'peerA', 0, 'peerA') === false, 'src/scenes/naval/navalHost.js:"export const claimBeats" claimBeats (the lower id stands on a tie; a handover beats the first claim)');
if (ready) {
  const cell = cellRoomOfWire(startA.x, startA.z);
  facts.cell = cell;
  A.join(cell); B.join(cell);
  check('a3-the-ocean-is-a-cell-room', isCellRoom(cell), 'src/net/wire.js:"export const isCellRoom" isCellRoom, src/net/wire.js:"export const cellRoomOfWire" cellRoomOfWire', cell);
  // the room fans a frame to the seats it holds when the frame arrives: both must be welcomed into the cell first
  const seated = await pump([A, B], () => A.welcomes >= 2 && B.welcomes >= 2, 4000);
  check('a3-both-seated-in-the-cell', seated, 'src/net/goGateway.js _roomHello -> backend-go internal/room/hello.go (the welcome)', { welcomesA: A.welcomes, welcomesB: B.welcomes });
  const sentA = A.sendFoes({ nv: wordOf(1, 0), f: [] });
  facts.sentA = sentA;
  const heard = sentA ? await pump([A, B], () => B.foesIn.some((x) => x.data?.nv?.s?.[0]?.[14] === seed), 4000) : false;
  check('a3-legend-claim-visible-to-both', heard, 'src/net/online.js:"sendFoes(data)" sendFoes -> src/net/goGateway.js _roomHello / _send (rk) -> backend-go internal/room/gateway.go:34 RelayJSON -> cell.go:15 cellFrame', { sentA, relayOutA: A.stats.relayOut, relayInB: B.stats.relayIn, aError: A.error, bError: B.error });
}

// ---------- (b) the harbour board pays under the wealth budget ----------
const ports = [{ key: 'port:wayrest', name: 'Wayrest', px: 100, py: 100 }, { key: 'port:daggerfall', name: 'Daggerfall', px: 120, py: 100 }, { key: 'port:sentinel', name: 'Sentinel', px: 130, py: 140 }];
const board = [];
for (let d = 0; d < 12 && !board.some((o) => o.kind === 'delivery'); d++) board.push(...boardFor({ port: ports[0], crown: 'Wayrest', day: day + d, level: 1, ports, seaAt: () => true }));
const offer = board.find((o) => o.kind === 'delivery');
check('b0-board-posts-the-five-kinds-and-a-delivery', HARBOUR_CONTRACT_KINDS.length === 5 && !!offer, 'src/systems/naval/harbourBoard.js:"export const HARBOUR_CONTRACT_KINDS" HARBOUR_CONTRACT_KINDS, src/systems/naval/harbourBoard.js:"export function boardFor" boardFor');
let pay = 0;
if (offer) {
  const held = takeContract(offer, { now: 0, boat: 1 });
  const done = advance(held, { type: 'berth', port: offer.to.key, boat: 1 });
  pay = held.pay;
  facts.contract = { id: offer.id, to: offer.to.key, pay, standing: offer.standing };
  check('b1-delivery-done-at-the-berth-and-pays-its-purse', done === 'done' && pay === payOf('delivery', { level: 1, px: Math.max(Math.abs(offer.to.px - offer.port.px), Math.abs(offer.to.py - offer.port.py)) }) && pay > 0, 'src/systems/naval/harbourBoard.js:"export function payOf" payOf, src/systems/naval/harbourBoard.js:"export function advance" advance, src/systems/naval/harbourBoard.js:"export function takeContract" takeContract', facts.contract);
}
const goods = GOODS.map((g) => mintGood(g.id, 1));
const sold = Object.keys(SHOP_BUYS_GROUPS).filter((t) => goods.some((it) => shopBuysItem(t, it)));
check('b2-no-shop-buys-the-exchange-goods', GOODS_GROUP && sold.length === 0 && goods.length === 11, 'src/systems/shopStock.js:"export const SHOP_BUYS_GROUPS" SHOP_BUYS_GROUPS / src/systems/shopStock.js:"export const shopBuysItem" shopBuysItem, src/systems/naval/tradeGoods.js:"export const GOODS_GROUP" GOODS_GROUP', { sold });

const save = (gold) => JSON.stringify({ level: 1, goldPieces: gold, stats: { strength: 50 }, skills: [10], items: [], bankAccounts: [] });
const realm = async (token, name) => {
  const made = await json('/v1/realm/create', token, { name, summary: { level: 1 } });
  if (made.status !== 200) throw new Error(`create ${name}: ${made.status} ${JSON.stringify(made.answer)}`);
  const joined = await json('/v1/realm/join', token, { id: made.answer.id });
  if (joined.status !== 200) throw new Error(`join ${name}: ${joined.status}`);
  return { id: made.answer.id, lease: joined.answer.lease };
};
const put = async (token, r, seq, gold) => {
  const res = await fetch(`${ACCOUNT}/v1/realm/${r.id}/data`, { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'X-Realm-Lease': r.lease, 'X-Realm-Seq': String(seq), 'X-Realm-Summary': JSON.stringify({ level: 1 }) }, body: save(gold) });
  let answer = null;
  try { answer = await res.json(); } catch { answer = null; }
  return { status: res.status, answer };
};
const rA = await realm(tokenA, 'Captain Aldous'), rB = await realm(tokenB, 'Captain Bryn');
facts.realms = { a: rA.id, b: rB.id };
const first = [await put(tokenA, rA, 1, 100), await put(tokenB, rB, 1, 100)];
check('b3-first-saves-stand', first.every((r) => r.status === 200 && r.answer?.ok === true && !r.answer?.tradeHeld), 'backend-go internal/realm/service.go:266 Checkpoint', first.map((r) => r.answer));
const lawful = await put(tokenA, rA, 2, 100 + pay);
check('b4-client-a-paid-within-the-budget', lawful.status === 200 && lawful.answer?.ok === true && !lawful.answer?.tradeHeld, 'backend-go internal/realm/budget.go:78 StepBudget + verdict.go:266 (a gain inside the bucket holds nothing)', lawful.answer);
const inflated = await put(tokenB, rB, 2, 100 + CAP + 1);
check('b5-client-b-pay-over-the-cap-held', inflated.status === 200 && inflated.answer?.tradeHeld === 'budget', 'backend-go internal/realm/budget.go:15 Band.Cap + verdict.go:324 (kind budget while Enforce) + :165 HoldOf', inflated.answer);
facts.pay = pay;
facts.sessions = { aId: A.id, bId: B.id };

A.leave(); B.leave();
console.log(JSON.stringify({ ok: checks.every((c) => c.ok), checks, facts }));
process.exit(0);
