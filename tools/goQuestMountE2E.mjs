// The quest host is driven through the real GoSession -> goQuestWire -> questFoeHost -> itemsQuestBox composition with
// the server's own marshalled bytes, so a drift in any of them fails a scenario here before a real daemon is needed.

import * as gw from '../src/net/goGateway.js';
import { ActionReason } from '../src/net/goGatewaySchema.js';
import { createGoQuestWire, OPEN_WORLD } from '../src/net/goQuestWire.js';
import { mintQuestFoeWave } from '../src/scenes/quest/questFoeHost.js';
import { makeItemsQuestBox } from '../src/scenes/world/itemsQuestBox.js';

// ---- the server's bytes, field by field from the proto (the goQuestCodec pins' builders) ----
class FakeWS {
  constructor(url, protocols) { this.url = url; this.protocols = protocols; this.sent = []; }
  send(d) { this.sent.push(d); }
  close() { this.onclose?.({ code: 1000 }); }
}
const varint = (n) => { const o = []; while (n > 0x7f) { o.push((n & 0x7f) | 0x80); n >>>= 7; } o.push(n); return o; };
const ld = (field, bytes) => [...varint((field << 3) | 2), ...varint(bytes.length), ...bytes];
const vu = (field, n) => [...varint(field << 3), ...varint(n)];
const utf8 = (s) => [...new TextEncoder().encode(s)];
const bytesOf = (hex) => hex.match(/../g).map((x) => Number.parseInt(x, 16));

function questFoesFrame({ uid, name = 'Rescue the Knight', symbol = 'F', owner = 'acct:char', ids = [], done = false, clientUid = 0, rid = '' }) {
  return Uint8Array.from(ld(31, [...vu(1, uid), ...ld(2, utf8(name)), ...ld(3, utf8(symbol)), ...ld(4, utf8(owner)),
    ...ids.flatMap((id) => ld(5, utf8(id))), ...(done ? vu(6, 1) : []), ...ld(7, utf8(OPEN_WORLD)), ...(clientUid ? vu(8, clientUid) : []),
    ...(rid ? ld(9, bytesOf(rid)) : [])])).buffer;
}
const receiptFrame = (rid, status, reason = 0) => Uint8Array.from(ld(26, [...ld(1, bytesOf(rid)), ...vu(2, status), ...(reason ? vu(5, reason) : [])])).buffer;
const diedFrame = ({ foeId, uid, name = 'Rescue the Knight', symbol = 'F', owner = 'acct:char', killer = 'mate:char', assists = [], pile = '' }) =>
  Uint8Array.from(ld(28, [...ld(1, utf8(foeId)), ...ld(2, utf8(killer)), ...assists.flatMap((a) => ld(3, utf8(a))), ...(pile ? ld(4, utf8(pile)) : []),
    ...ld(5, utf8(OPEN_WORLD)), ...vu(6, uid), ...ld(7, utf8(symbol)), ...ld(8, utf8(name)), ...ld(9, utf8(owner))])).buffer;
const restoredFrame = () => Uint8Array.from(ld(29, [...vu(1, 1), ...vu(2, 2), ...vu(3, 3)])).buffer;
const settle = () => new Promise((r) => setTimeout(r, 0));

// ---- the mounted path over a real GoSession (goGateway.js), a fake socket beneath it ----
async function goSession() {
  const ws = []; let n = 0;
  const s = new gw.GoSession({
    url: 'ws://127.0.0.1:1/ws', now: () => 0,
    randomBytes: () => Uint8Array.from({ length: 16 }, (_, i) => (i === 15 ? ++n : 0xa0)),
    WebSocketImpl: class extends FakeWS { constructor(u, p) { super(u, p); ws.push(this); } },
    ticketSource: async () => ({ mode: 'cookie' }),
  });
  s.join(undefined, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, mv: 0 });
  await new Promise((r) => setTimeout(r, 10));
  const w = ws.at(-1); w.onopen(); w.onmessage({ data: Uint8Array.from(ld(20, ld(1, utf8('acct:char')))).buffer });
  const asks = [], dones = [];
  const ask = s.sendQuestFoes.bind(s), done = s.sendQuestDone.bind(s);
  s.sendQuestFoes = (a) => { const p = ask(a); asks.push({ ...a, rid: p.requestId }); return p; };
  s.sendQuestDone = (d) => { const p = done(d); dones.push({ ...d, rid: p.requestId }); return p; };
  return { s, say: (data) => w.onmessage({ data }), asks, dones };
}

function questRig({ name = 'Rescue the Knight', uid = 3, spawnCount = 3 } = {}) {
  const foe = {
    isFoe: true, isHidden: false, isRestrained: false, injuredTrigger: false, deathTrigger: false, killCount: 0,
    spellQueue: null, itemQueue: null, symbol: { name: 'F' }, foeType: 7, spawnCount,
    get itemQueueCount() { return this.itemQueue?.length ?? 0; },
    getClonedItemQueue() { return this.itemQueue ? this.itemQueue.map((it) => ({ ...it })) : null; },
    setInjured() { this.injuredTrigger = true; },
    incrementKills(k = 1) { this.killCount += k; },
  };
  const quest = { uid, questName: name, questComplete: false, questTombstoned: false, resources: new Map([['F', foe]]),
    tasks: new Map([['_S.00_', { actions: [{ typeName: 'CreateFoe', foeSymbol: { name: 'F' }, spawnCounter: 1 }] }]]),
    getResource: (s) => (s?.name === 'F' ? foe : null) };
  foe.parentQuest = quest;
  const given = [];
  const machine = { quests: new Map([[uid, quest]]), getQuest: (u) => machine.quests.get(u) ?? null, deps: { giveItemToPlayer: (it) => given.push(it) },
    hasSharedQuestNamed: (q) => q === name, sharedCandidateNamed: (q) => (q === name ? quest : null) };
  return { foe, quest, machine, given };
}

const serverFoesStub = () => ({ active: () => true, foes: new Map() });

async function rig(opts = {}) {
  const net = await goSession();
  const q = questRig(opts);
  const foes = serverFoesStub();
  let t = 0;
  // machineRef is swappable so a reload (worldQuickLoad) can hand the wire a RESTORED machine through its getter
  let machineRef = q.machine;
  const wire = createGoQuestWire({ session: net.s, foes, machine: () => machineRef, tunables: { 'quest.wave_gap_s': 30 }, now: () => t });
  return { ...net, ...q, foes, wire, advance: (ms) => { t += ms; }, setMachine: (m) => { machineRef = m; } };
}

// ---- a tiny runner ----
let failures = 0;
const eq = (got, want, msg) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${msg}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); };
const truthy = (v, msg) => { if (!v) throw new Error(msg); };
async function scenario(name, fn) {
  try { await fn(); console.log(`  PASS  ${name}`); } catch (e) { failures++; console.log(`  FAIL  ${name}\n        ${e.message}`); }
}

async function main() {
  console.log('quest mounted-path smoke (goGateway -> goQuestWire -> questFoeHost -> itemsQuestBox)');

  await scenario('the frames played are the exact bytes the Go proto marshals (payload 31)', async () => {
    const GO_OWNER = '08012063fa015508b9f3ddf109121152657363756520746865204b6e696768741a01462209616363743a636861722a06666f653a31312a06666f653a31323a086578746572696f7240034a1000112233445566778899aabbccddeeff';
    const hexOf = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
    eq(hexOf(questFoesFrame({ uid: 0x9e3779b9, ids: ['foe:11', 'foe:12'], clientUid: 3, rid: '00112233445566778899aabbccddeeff' })), GO_OWNER.slice(8), 'owner copy bytes');
    // ServerFoeDied (28) pinned to the same Go marshal (goQuestCodec GO.DIED); its envelope tick is two bytes, hence slice(10)
    const GO_DIED = '0801208201e201570a06666f653a313112096d6174653a636861721a09616363743a63686172220670696c653a352a086578746572696f7230b9f3ddf1093a0146421152657363756520746865204b6e696768744a09616363743a63686172';
    eq(hexOf(diedFrame({ foeId: 'foe:11', uid: 0x9e3779b9, killer: 'mate:char', assists: ['acct:char'], pile: 'pile:5' })), GO_DIED.slice(10), 'died frame bytes');
  });

  await scenario('owner copy binds the wave by its request id ahead of the receipt', async () => {
    const r = await rig();
    const wave = mintQuestFoeWave(r.machine, r.foe, 3);
    truthy(r.wire.hosts(OPEN_WORLD) === true, 'the Go lane stands the open world');
    eq(r.wire.place(wave[0]), false, 'the first handle asks and waits');
    const rid = r.asks[0].rid;
    r.say(questFoesFrame({ uid: 0x9e3779b9, ids: ['foe:11', 'foe:12'], clientUid: 3, rid }));
    truthy(r.s.pendingActions === 1, 'the receipt has not come yet');
    eq([...r.wire.bound.keys()], ['foe:11', 'foe:12'], 'bound by the ask request id before the receipt');
    r.say(receiptFrame(rid, gw.ACTION_STATUS.APPLIED));
    await settle();
    eq(r.wire.place(wave[2]), true, 'a bound handle places');
  });

  await scenario('NOT_HERE and QUEST_UNKNOWN fall back to the local ring', async () => {
    const r = await rig();
    const wave = mintQuestFoeWave(r.machine, r.foe, 2);
    r.wire.place(wave[0]);
    r.say(receiptFrame(r.asks[0].rid, gw.ACTION_STATUS.REJECTED, gw.QUEST_REASON.NOT_HERE));
    await settle();
    eq(wave.map((h) => r.wire.place(h)), [null, null], 'NOT_HERE -> the local path');
    truthy(r.wire.hosts(OPEN_WORLD) === false, 'the session stands in another scene after NOT_HERE');
    const unknown = mintQuestFoeWave(r.machine, r.foe, 1);
    r.wire.place(unknown[0]);
    r.say(receiptFrame(r.asks[1].rid, gw.ACTION_STATUS.REJECTED, gw.QUEST_REASON.QUEST_UNKNOWN));
    await settle();
    eq(r.wire.place(unknown[0]), null, 'QUEST_UNKNOWN -> the local path, never asked again this session');
  });

  await scenario('QUEST_CAPPED paces a new ask after quest.wave_gap_s', async () => {
    const r = await rig();
    const wave = mintQuestFoeWave(r.machine, r.foe, 1);
    r.wire.place(wave[0]);
    r.say(receiptFrame(r.asks[0].rid, gw.ACTION_STATUS.REJECTED, gw.QUEST_REASON.QUEST_CAPPED));
    await settle();
    r.wire.place(wave[0]); r.advance(29_999); r.wire.place(wave[0]);
    truthy(r.asks.length === 1, 'no re-ask before the gap');
    r.advance(1); r.wire.place(wave[0]);
    truthy(r.asks.length === 2, 'a new ask after the gap');
    truthy(r.asks[1].rid !== r.asks[0].rid, 'the re-ask is a NEW word');
  });

  await scenario('a replay re-binds my wave by name; a gone quest gives its seat back with done=ENDED', async () => {
    const r = await rig();
    r.say(questFoesFrame({ uid: 12, ids: ['foe:21', 'foe:22'], clientUid: 3 }));
    eq([...r.wire.bound.keys()], ['foe:21', 'foe:22'], 'replay re-binds by the quest name');
    r.say(questFoesFrame({ uid: 12, ids: ['foe:21', 'foe:22', 'foe:23'], clientUid: 3 }));
    truthy(r.wire.stats.bound === 3, 'only the new body is bound on the whole-list replay');
    r.say(questFoesFrame({ uid: 13, name: 'Gone Quest', ids: ['foe:31'], clientUid: 4 }));
    eq(r.dones.map(({ rid, ...d }) => d), [{ questUid: 4, questName: 'Gone Quest', symbol: 'F', why: gw.QUEST_DONE_WHY.ENDED }], 'a quest the machine no longer holds is ended (why 1)');
  });

  await scenario("the quest's end drops the bodies", async () => {
    const r = await rig();
    r.say(questFoesFrame({ uid: 12, ids: ['foe:21', 'foe:22'], clientUid: 3 }));
    truthy(r.wire.bound.size === 2, 'two bound');
    r.say(questFoesFrame({ uid: 12, ids: [], done: true, clientUid: 3 }));
    truthy(r.wire.bound.size === 0, "the end of my wave lets its bodies go");
  });

  await scenario('a stood wave keeps counting while a reclaim asks a second word (the shelve-then-reclaim shape)', async () => {
    // shelving a quest does not end its server wave - the mount calls ended() only on the quest's END - so the first
    // wave's bodies stay bound and counting; a reclaim is a second mint, which is a second ask under a new request id
    const r = await rig();
    const first = mintQuestFoeWave(r.machine, r.foe, 2);
    r.wire.place(first[0]);
    const ridA = r.asks[0].rid;
    r.say(questFoesFrame({ uid: 12, ids: ['foe:21', 'foe:22'], clientUid: 3, rid: ridA }));
    r.say(receiptFrame(ridA, gw.ACTION_STATUS.APPLIED));
    await settle();
    eq([...r.wire.bound.keys()], ['foe:21', 'foe:22'], 'the first wave is bound');
    truthy(r.dones.length === 0, 'nothing ended it');
    const reclaim = mintQuestFoeWave(r.machine, r.foe, 1);
    eq(r.wire.place(reclaim[0]), false, 'the reclaim asks and waits');
    truthy(r.asks.length === 2 && r.asks[1].rid !== ridA, 'the reclaim is a SECOND ask under a new request id');
    eq([...r.wire.bound.keys()], ['foe:21', 'foe:22'], 'the first wave still stands through it');
    r.foes.foes.set('foe:21', { entity: { health: 0, maxHealth: 20 }, dead: true });
    r.wire.frame(); r.wire.frame();
    truthy(r.foe.killCount === 1, 'the first wave still counts its kills');
  });

  await scenario("a member's copy credits deaths by name, once; a stranger's wave counts nothing", async () => {
    const r = await rig();
    r.say(questFoesFrame({ uid: 77, owner: 'mate:char', ids: ['foe:31', 'foe:32'] }));
    truthy(r.wire.bound.size === 0, 'a member binds no behaviour');
    r.say(diedFrame({ foeId: 'foe:31', uid: 77, owner: 'mate:char' }));
    r.say(diedFrame({ foeId: 'foe:31', uid: 77, owner: 'mate:char' }));
    truthy(r.foe.killCount === 1, 'a party death credits by name, once');
    r.say(diedFrame({ foeId: 'foe:41', uid: 99, owner: 'stranger:char' }));
    truthy(r.foe.killCount === 1, 'a wave I was never told of counts nothing');
  });

  await scenario('an end refused NOT_YOURS while a restore lagged is said again after ServerRestored', async () => {
    const r = await rig();
    const wave = mintQuestFoeWave(r.machine, r.foe, 1);
    r.wire.place(wave[0]);
    r.say(questFoesFrame({ uid: 8, ids: ['foe:11'], clientUid: 3, rid: r.asks[0].rid }));
    r.say(receiptFrame(r.asks[0].rid, gw.ACTION_STATUS.APPLIED));
    await settle();
    r.wire.ended(r.quest);
    r.say(receiptFrame(r.dones[0].rid, gw.ACTION_STATUS.REJECTED, ActionReason.NOT_YOURS));
    await settle();
    truthy(r.dones.length === 1, 'the refused end is held');
    r.say(restoredFrame());
    await settle();
    truthy(r.dones.length === 2, 'said again after the restore');
    truthy(r.dones[1].rid !== r.dones[0].rid && r.dones[1].why === gw.QUEST_DONE_WHY.ENDED, 'a NEW word, why ENDED');
  });

  await scenario('the wire reads the RESTORED machine through its getter after a reload', async () => {
    const r = await rig();
    // a reload rebuilds the machine (worldQuickLoad): a fresh machine with the same quest by name, handed through the getter
    const reloaded = questRig();
    r.setMachine(reloaded.machine);
    r.say(questFoesFrame({ uid: 20, ids: ['foe:50'], clientUid: 3 }));
    truthy(r.wire.bound.has('foe:50'), 'the replay re-binds against the restored machine');
    eq(r.wire.bound.get('foe:50').behaviour.targetResource, reloaded.foe, 'bound to the RESTORED machine\'s Foe, not the old one');
  });

  await scenario('the quest box hands a wave to the Go lane while it stands and keeps the ring otherwise', async () => {
    const stood = [];
    const bag = (goQuest) => new Proxy({
      maps: {}, params: new URLSearchParams(''), blocks: {}, startSites: {}, modes: { mode: 'exterior' }, naval: null,
      walkMode: true, playerSpawned: true, player: { pos: [100, 0, 100] }, cam: { yaw: 0 }, _liveSharer: () => null, social: null,
      peersNear: () => [], exteriorFoePool: () => [], _musicInLocationRect: () => true,
      collider: { raycastHit: () => ({ dist: Infinity, normal: null }), heightAt: () => 0, sphereOverlaps: () => false },
      exteriorFoes: { foes: [], spawnFoe: (type) => { stood.push(type); return Promise.resolve(null); } },
      goQuest,
    }, { get: (t, k) => t[k] });
    const handle = { foe: { foeType: 7, parentQuest: { questName: 'Rescue the Knight' }, symbol: { name: 'F' } }, behaviour: {} };
    const placed = [];
    const go = { hosts: (scene) => scene === OPEN_WORLD, place: (h) => { placed.push(h); return false; } };
    eq(makeItemsQuestBox(bag(go)).buildQuestWorld().tryPlaceFoe(handle), false, 'the server stands it: the box waits on the wire');
    eq(placed, [handle], 'the wave was handed to the Go lane');
    eq(stood, [], 'the local ring stood nothing');
    const local = { hosts: () => true, place: () => null };
    eq(makeItemsQuestBox(bag(local)).buildQuestWorld().tryPlaceFoe(handle), true, 'a wave the server does not stand falls to the ring');
    eq(stood, [7], 'the ring stood it');
  });

  console.log(failures === 0 ? '\nALL SCENARIOS PASSED' : `\n${failures} SCENARIO(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(2); });
