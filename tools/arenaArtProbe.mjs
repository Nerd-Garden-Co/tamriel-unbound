// ARENA ART PROBE (free camera: no `play`, so no player to fall and die): put the real game's camera at Kamer's gate placements (864103) and over the colosseum and photograph what is drawn there.
//   ARENA2_PATH=<ARENA2> SHOTS=<dir> GL=hw node tools/arenaArtProbe.mjs
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const SHOTS = process.env.SHOTS ?? 'tools/shots/arena-art';
mkdirSync(SHOTS, { recursive: true });
const PORT = Number(process.env.PORT ?? 5240);
const server = await createServer({ root: process.cwd(), server: { port: PORT, strictPort: true, hmr: false, watch: null }, logLevel: 'silent' });
await server.listen();
const GL = process.env.GL === 'hw' ? ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ headless: true, args: GL });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => { try { const k = 'dagger.ui.v1'; const p = JSON.parse(localStorage.getItem(k) || '{}'); p.tutorialPopups = false; localStorage.setItem(k, JSON.stringify(p)); } catch { /* no storage */ } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack ?? e.message)));
const ev = (fn, ...a) => page.evaluate(fn, ...a);
const shot = async (name) => { await page.screenshot({ path: `${SHOTS}/${name}`, timeout: 90000 }); console.log(`  shot ${name}`); };

await page.goto(`http://localhost:${PORT}/play/?world&shot&fly&region=Daggerfall&loc=Daggerfall&class=1&novideo&tod=12:02&skin=enhanced&touch=off`);
for (const until = Date.now() + 300000; Date.now() < until;) {
  if (await ev(() => !!window.__mode?.() && !!window.__streamIdle?.() && !!window.__arena)) break;
  await page.waitForTimeout(1000);
}
for (let i = 0; i < 20 && await ev(() => window.__overlayKind?.()); i++) { await ev(() => window.__arenaCloseOverlays?.()); await page.waitForTimeout(700); }
const a = await ev(() => window.__arena?.());
if (!a?.centre) throw new Error('no colosseum: window.__arena() returned nothing');
const c = a.centre;
console.log(`  colosseum centre ${c.map((v) => v.toFixed(1))}`);
// Kamer's three 864103 placements, metres from the colosseum's centre (x east, z north)
const GATES = [[20.1, -0.3, -1.68], [-19.2, 0.3, -1.68], [7.1, 29.9, -1.30]];
const look = async (name, x, y, z, yaw, pitch, wait = 5000) => {
  await ev(([p]) => window.__pose(...p), [[c[0] + x, c[1] + y, c[2] + z, yaw, pitch]]);
  await page.waitForTimeout(wait);
  for (let i = 0; i < 10 && await ev(() => window.__overlayKind?.()); i++) { await ev(() => window.__arenaCloseOverlays?.()); await page.waitForTimeout(500); }
  await shot(name);
};
await look('gate0-over.png', GATES[0][0], 40, GATES[0][1], 0, -1.5, 9000);
await look('gate2-over.png', GATES[2][0], 40, GATES[2][1], 0, -1.5);
await look('gate1-over.png', GATES[1][0], 40, GATES[1][1], 0, -1.5);
for (const [i, yaw] of [[0, 1.5708], [0, -1.5708]]) await look(`gate0-eye-${yaw > 0 ? 'a' : 'b'}.png`, GATES[0][0] + (yaw > 0 ? -5 : 5), 2.4 + GATES[0][2] + 1.7, GATES[0][1], yaw, 0);
await look('gate2-eye-a.png', GATES[2][0], 3.2, GATES[2][1] - 6, 0, 0);
console.log(`errors: ${errors.length}`);
for (const e of errors.slice(0, 4)) console.log(`  ${e.slice(0, 200)}`);
await browser.close(); await server.close();
if (errors.length) process.exit(1);   // the shots are for a human; page errors fail the run
