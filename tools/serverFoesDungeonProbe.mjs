// Checks on the real page, against a mock gateway, that an enemy in a dungeon the server runs is drawn, is announced as
// seen, and takes damage from a swing.
// ARENA2_PATH=<dir> node tools/serverFoesDungeonProbe.mjs [checkout]
// `checkout` is another tree to test instead of this one. SHOTS sets the screenshot folder.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const ROOT = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..'));
const SHOTS = process.env.SHOTS ?? join(tmpdir(), 'server-foes-dungeon');
const PORT = Number(process.env.PORT ?? 5237);
const GATEWAY = 'ws://localhost:5998/ws';
const ME = 'probe:me', BAT = 'foe:probe:1', GIANT_BAT = 3, BAT_HP = 14;
mkdirSync(SHOTS, { recursive: true });

const varint = (n) => { const o = []; let v = BigInt(n); while (v > 0x7fn) { o.push(Number(v & 0x7fn) | 0x80); v >>= 7n; } o.push(Number(v)); return o; };
const uint = (field, n) => [...varint(field << 3), ...varint(n)];
const bytes = (field, b) => [...varint((field << 3) | 2), ...varint(b.length), ...b];
const text = (field, s) => bytes(field, [...new TextEncoder().encode(s)]);
const float = (field, v) => { const b = Buffer.alloc(4); b.writeFloatLE(v); return [...varint((field << 3) | 5), ...b]; };
function* fieldsOf(u8) {
  let i = 0;
  const read = () => { let r = 0n, s = 0n; for (;;) { const c = u8[i++]; r |= BigInt(c & 0x7f) << s; if (!(c & 0x80)) return Number(r); s += 7n; } };
  while (i < u8.length) {
    const key = read(), field = key >>> 3, wire = key & 7;
    if (wire === 0) yield { field, v: read() };
    else if (wire === 5) { yield { field, v: Buffer.from(u8.subarray(i, i + 4)).readFloatLE(0) }; i += 4; }
    else { const n = read(); yield { field, v: u8.subarray(i, i + n) }; i += n; }
  }
}
const pick = (u8, field) => { for (const f of fieldsOf(u8)) if (f.field === field) return f.v; return null; };

let tick = 100, snapshot = 0, scene = null, gateway = null, batHp = BAT_HP, batState = 0;
const sent = { hellos: 0, sceneMoves: 0, attacks: 0 };
const frame = (field, inner) => Buffer.from([...uint(4, ++tick), ...bytes(field, inner)]);
const at = (p) => [...float(3, p.x), ...float(4, p.y), ...float(5, p.z)];
const meRow = (p) => [...text(1, ME), ...uint(2, 1), ...at(p), ...uint(11, 100)];
const batRow = (p) => [...text(1, BAT), ...uint(2, 2), ...at(p), ...float(6, p.yaw), ...uint(20, GIANT_BAT), ...uint(21, batHp), ...uint(22, batState), ...uint(24, 3), ...text(50, ME), ...uint(52, BAT_HP)];
const world = (...rows) => frame(21, [...uint(1, ++snapshot), ...rows.flatMap((r) => bytes(4, r))]);
const receipt = (id, ...rest) => frame(26, [...bytes(1, id), ...uint(2, 1), ...rest.flat()]);

function answer(ws, data) {
  if (typeof data === 'string') return;
  for (const { field, v } of fieldsOf(new Uint8Array(data))) {
    if (field === 10) {
      sent.hellos++;
      ws.send(frame(20, [...text(1, ME), ...uint(3, tick), ...uint(4, 30), ...uint(5, 15), ...text(7, 'exterior'), ...bytes(8, text(1, 'Probe')), ...uint(9, 1), ...uint(10, 2)]));
    } else if (field === 16) {
      const id = pick(v, 1), move = pick(v, 11), attack = pick(v, 4);
      if (move && pick(move, 1) === 1) {
        sent.sceneMoves++;
        const key = Buffer.from(pick(move, 2)).toString(), yaw = pick(move, 7) ?? 0;
        const me = { x: pick(move, 4) ?? 0, y: pick(move, 5) ?? 0, z: pick(move, 6) ?? 0 };
        scene = { key, me, yaw, bat: { x: me.x + Math.sin(yaw) * 1.8, y: me.y + 0.6, z: me.z + Math.cos(yaw) * 1.8, yaw: yaw + Math.PI } };
        ws.send(receipt(id, text(11, key), uint(12, 1)));
        ws.send(world(meRow(me), batRow(scene.bat)));
      } else if (attack) {
        sent.attacks++;
        batHp = Math.max(1, batHp - 5);
        ws.send(receipt(id, uint(3, 5), uint(6, 1), uint(7, batHp)));
      } else ws.send(receipt(id));
    }
  }
}

// An online boot refuses test URL flags and characters with no realm. Both refusals are switched off in the served copy
// of world.js only, because this page connects to nothing but the mock gateway.
let opened = 0;
const doors = { name: 'probe-doors', enforce: 'pre', transform(code, id) {
  if (!id.split('?')[0].endsWith('/src/scenes/world.js')) return null;
  return code.replace("params.has('online') && !realmBoot && !realmNew", () => { opened++; return 'false'; })
    .replace('refuseOnlinePowerFlags(params).length', () => { opened++; return '0'; });
} };
process.chdir(ROOT);
const server = await createServer({ root: ROOT, plugins: [doors], logLevel: 'error', server: { port: PORT, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
// A short view distance, because software rendering is slow.
await page.addInitScript(() => localStorage.setItem('dagger.ui.v1', JSON.stringify({ landViewDistance: 1, tutorialPopups: false })));
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack ?? e.message)));
if (process.env.VERBOSE) page.on('request', (r) => { if (/ticket|v1\//.test(r.url())) console.log(`[request] ${r.method()} ${r.url()}`); });
if (process.env.VERBOSE) page.on('console', (m) => console.log(`[${m.type()}] ${m.text()}`));
// Nothing leaves this machine.
await page.route((u) => u.hostname !== 'localhost' && u.protocol.startsWith('http'), (r) => r.abort());
await page.route('**/v1/ws-ticket*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ticket":"probe"}' }));
await page.routeWebSocket(/.*/, (ws) => { gateway = ws; ws.onMessage((d) => answer(ws, d)); });

let fails = 0;
const check = (ok, label) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) fails++; return !!ok; };
const must = (ok, label) => { if (!check(ok, label)) throw new Error('the rest needs this'); };
const until = (fn, arg, ms = 90000) => page.waitForFunction(fn, arg, { timeout: ms, polling: 250 }).then(() => true, () => false);
const frames = async (n) => { const f = await page.evaluate(() => window.__frame); await until(([f0, k]) => window.__frame > f0 + k, [f, n], 60000); };
const bat = async () => { const s = JSON.parse(await page.evaluate(() => window.__serverFoes())); return s.foes.find((f) => f.id === 'foe:probe:1') ?? null; };

try {
  const q = new URLSearchParams({ region: process.env.REGION ?? 'Daggerfall', loc: process.env.LOC ?? 'The Mastersmith Vaults', class: '1', tod: '12:00', gogateway: GATEWAY, goaccount: `http://localhost:${PORT}` });
  await page.goto(`http://localhost:${PORT}/play/?world&shot&play&online&novideo&${q}`);
  must(await until(() => window.__mode?.() === 'exterior' && window.__doors?.().some((d) => d.type === 2)), 'the world is loaded and has a dungeon door');
  if (opened < 2) throw new Error('the probe doors did not open');
  for (let i = 0; i < 60 && JSON.parse(await page.evaluate(() => window.__talk())).overlay; i++) { await page.keyboard.press('Space'); await frames(2); }
  const door = (await page.evaluate(() => window.__doors())).find((d) => d.type === 2);
  await page.evaluate(([p, yaw]) => window.__pose(...p, yaw, 0), [[door.pos[0] + door.normal[0], door.pos[1] - 0.5, door.pos[2] + door.normal[2]], Math.atan2(-door.normal[0], -door.normal[2])]);
  must(await until(() => JSON.parse(window.__serverFoes()).active, null, 40000) && sent.hellos > 0, 'the session joined the gateway');
  await frames(3);   // the open world's pose first: the session names the door it stood at
  await page.evaluate(() => window.__enter());
  const entered = await until(() => window.__mode() === 'dungeon', null, 45000);
  must(entered, `the dungeon is entered${entered ? '' : ` (${await page.evaluate(() => window.__hudLines())})`}`);
  must(await until(() => JSON.parse(window.__serverFoes()).foes.length > 0, null, 20000), `the gateway followed the player in (${scene?.key ?? 'no scene move'})`);
  await until(() => JSON.parse(window.__serverFoes()).foes.some((f) => f.hasPicture), null, 10000);
  await frames(10);
  const seen = await bat();
  console.log(JSON.stringify(seen));
  check(seen?.hasPicture && seen.onMe, 'the bat is loaded and hunting the player');
  await page.screenshot({ path: join(SHOTS, 'bat.png') });
  check(seen?.drawn === true, 'the bat is drawn');

  batState = 2; gateway.send(world(meRow(scene.me), batRow(scene.bat)));   // and now it strikes
  await frames(3);
  const heard = await page.evaluate(() => window.__hudLines());
  check(/strikes at you/.test(heard) && !/unseen/.test(heard), `its strike is announced as seen (${heard})`);

  await page.keyboard.press('KeyZ');
  await frames(20);
  for (let i = 0; i < 12 && !sent.attacks; i++) {
    await page.mouse.move(300, 300); await page.mouse.down({ button: 'right' }); await page.mouse.move(660, 300, { steps: 8 }); await page.mouse.up({ button: 'right' });
    await frames(25);
  }
  check(sent.attacks > 0, `a swing at the bat reached the gateway (${sent.attacks})`);
  await page.evaluate((yaw) => window.__look(yaw, 0), scene.yaw);   // the drag turned the view: back to the bat
  await frames(5);
  check((await bat())?.health === batHp && batHp < BAT_HP, `the receipt landed on the bat (${batHp}/${BAT_HP})`);
  await page.screenshot({ path: join(SHOTS, 'swing.png') });
} catch (e) { check(false, `the probe ran through (${e.message})`); }
check(errors.length === 0, `no page errors${errors.length ? `: ${errors[0]}` : ''}`);
await browser.close();
await server.close();
console.log(fails ? `FAIL ${fails}` : 'PASS');
process.exit(fails ? 1 : 0);
