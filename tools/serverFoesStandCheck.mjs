// Checks that a walking enemy is placed on the deck or the ground it was reported on, and that a failed picture
// is loaded again. Uses a stub renderer and no game data.
// node tools/serverFoesStandCheck.mjs [checkout]
// `checkout` is another tree to test instead of this one.
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..'));
const load = (p) => import(pathToFileURL(join(ROOT, p)).href);
const { createServerFoes } = await load('src/scenes/serverFoes.js');
const { Collider } = await load('src/player/collider.js');

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const RAT = 0, GIANT_BAT = 3, GROUND = 10, DECK = 14;
const SHEET = { getFrameCount: () => 4, getSize: () => ({ width: 32, height: 32 }), getScale: () => ({ width: 0, height: 0 }), recordCount: 40 };
const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };
let fails = 0;
const check = (ok, label) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) fails++; };
const near = (a, b) => Math.abs(a - b) < 0.02;

/** A pool over terrain at GROUND with a flat deck at DECK, x 0..10. */
function makePool({ getTexture = async () => SHEET } = {}) {
  const clock = { ms: 1000 };
  const collider = new Collider(() => GROUND);
  collider.addMesh('deck', [0, DECK, -5, 10, DECK, -5, 10, DECK, 5, 0, DECK, 5], [0, 2, 1, 0, 3, 2], IDENTITY);
  const session = { lane: 'go', _ownEntity: 'me', id: 'me', _anchor: { x: 0, y: 0, z: 0 }, _units: () => 1, worldEntities: [], onWorldEntity: null, serverPose: { x: 0, y: GROUND, z: 0 } };
  const renderer = { createBillboardBatch: (archive, record, size) => ({ archive, record, size }), destroyBillboardBatch() {}, textures: new Map() };
  const pool = createServerFoes({ session, renderer, getTexture, uploadRecordFrame() {}, toScene: (p) => [p.x, p.y, p.z], collider, groundAt: () => GROUND, now: () => clock.ms, rolls: () => 0.5 });
  const row = (id, foeType, x, y) => {
    const entity = { id, type: 2, foeType, x, y, z: 0, yaw: 0, vx: 0, vy: 0, vz: 0, mv: 0, health: 10, maxHealth: 10, state: 1, flags: 0, level: 1, hp: 100, target: null, windupTick: 0 };
    session.worldEntities.push(entity); session.onWorldEntity({ entity });
  };
  const frame = (ms = 100) => { clock.ms += ms; pool.frame(ms / 1000, [0, GROUND + 1.6, 0], [0, GROUND, 0]); };
  const foe = (id) => pool.describeFoes().find((f) => f.id === id);
  return { pool, row, frame, foe };
}
const feetY = (s) => s.pool.batches()[0]?.origin?.[1];
async function heightOf(foeType, x, y) {
  const s = makePool();
  s.row('e', foeType, x, y);
  s.frame(); await settle();
  for (let i = 0; i < 10; i++) s.frame();
  return feetY(s);
}

{
  check(near(await heightOf(RAT, 5, DECK), DECK), 'a walker reported on the deck is placed on the deck');
  check(near(await heightOf(RAT, 5, DECK + 0.6), DECK), 'a walker reported a little over the deck is placed on the deck');
  check(near(await heightOf(RAT, 5, GROUND), GROUND), 'a walker reported on the ground under the deck is placed on the ground');
  check(near(await heightOf(RAT, 50, GROUND + 3), GROUND), 'a walker whose height drifted, no mesh under it, is placed on the ground');
  check(near(await heightOf(RAT, 50, GROUND - 2), GROUND), 'a walker reported under the ground is placed on the ground');
  check((await heightOf(GIANT_BAT, 50, GROUND + 3)) > GROUND + 1, 'a flyer keeps its own height');
}
for (const [how, miss] of [['rejects', () => Promise.reject(new Error('read failed'))], ['answers nothing', async () => null]]) {
  let asks = 0;
  const s = makePool({ getTexture: (a) => { asks++; return asks <= 2 ? miss() : Promise.resolve({ ...SHEET, a }); } });
  s.row('e', RAT, 50, GROUND);
  s.frame(); await settle(); s.frame(); await settle();
  check(asks === 1 && !s.foe('e').drawn, `a picture read that ${how} is not loaded again at once`);
  for (let i = 0; i < 60; i++) { s.frame(); await settle(); }
  check(s.foe('e').drawn, `a picture read that ${how} twice is drawn once it lands (${asks} reads)`);
  check(asks === 3, `and is read no more after that (${asks} reads)`);
}
{
  let asks = 0;
  const s = makePool({ getTexture: () => { asks++; return Promise.reject(new Error('gone')); } });
  s.row('e', RAT, 50, GROUND);
  for (let i = 0; i < 1200; i++) { s.frame(); await settle(); }
  check(asks >= 4 && asks <= 10, `a picture that never loads is retried sparingly (${asks} reads in two minutes)`);
}
console.log(fails ? `FAIL ${fails}` : 'PASS');
process.exit(fails ? 1 : 0);
