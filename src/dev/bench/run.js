// Steps run through the director's own `call`: one validation and one error shape, as a director step has.
// The first failing step stops the run and names itself, because the steps after it would stage another scene.

import { decodeBench } from './codec.js';
import { saveScenario } from './save.js';

const LEAVERS = Object.freeze(['session.load', 'session.reload']);

export async function runBench({ call, payload, onStep = () => {}, readyTimeoutMs }) {
  const steps = payload?.steps ?? [];
  if (payload?.bench !== 1 || !Array.isArray(steps)) return { ok: false, results: [], failed: { index: -1, call: null, code: 'E_BENCH', message: 'benchsteps is not a v1 bench payload', fix: 'compile the scenario again (tools/bench/bench.mjs link)' } };
  const results = [];
  try { await call('session.ready', readyTimeoutMs != null ? { timeoutMs: readyTimeoutMs } : {}); }
  catch (e) { return { ok: false, results, failed: { index: -1, call: 'session.ready', code: e?.code ?? 'E_STATE', message: e?.message ?? String(e), fix: e?.fix ?? 'the host never drew its warm-up frames' } }; }
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    if (!st || typeof st.call !== 'string' || LEAVERS.includes(st.call)) return { ok: false, results, failed: { index: i, call: st?.call ?? null, code: 'E_BENCH', message: `step ${i} is not a bench step`, fix: 'a step is { call, params } and never leaves the page' } };
    try {
      const result = await call(st.call, st.params ?? {});
      results.push({ index: i, call: st.call, result });
      onStep(i, st, result);
    } catch (e) {
      return { ok: false, results, failed: { index: i, call: st.call, code: e?.code ?? 'E_INTERNAL', message: e?.message ?? String(e), fix: e?.fix ?? null } };
    }
  }
  return { ok: true, results, failed: null };
}

// window.__bench stands before the steps run, so save() answers while a long run is still staging
export function mountBench({ director, params, win = globalThis.window }) {
  const raw = params?.get?.('benchsteps') ?? '';
  const bench = { id: null, steps: [], status: 'waiting', results: [], failed: null, save: (o) => saveScenario(director.call, { win, ...o }) };
  win.__bench = bench;
  if (raw === '') { bench.status = 'idle'; bench.done = Promise.resolve(bench); return bench; }
  let payload;
  try { payload = decodeBench(raw); }
  catch (e) { bench.status = 'failed'; bench.failed = { index: -1, call: null, code: 'E_BENCH', message: e?.message ?? String(e), fix: 'compile the scenario again (tools/bench/bench.mjs link)' }; console.error('[bench] the steps could not be read:', bench.failed.message); bench.done = Promise.resolve(bench); return bench; }
  bench.id = payload?.id ?? null;
  bench.steps = payload?.steps ?? [];
  bench.status = 'running';
  bench.done = runBench({ call: director.call, payload, onStep: (i, st) => console.info(`[bench] ${bench.id} step ${i + 1}/${bench.steps.length}: ${st.call}`) }).then((r) => {
    bench.results = r.results;
    bench.failed = r.failed;
    bench.status = r.ok ? 'done' : 'failed';
    if (r.ok) console.info(`[bench] ${bench.id}: ${r.results.length} steps run`);
    else console.error(`[bench] ${bench.id}: step ${r.failed.index + 1} (${r.failed.call}) failed - ${r.failed.code}: ${r.failed.message}${r.failed.fix ? ` (fix: ${r.failed.fix})` : ''}`);
    return bench;
  });
  return bench;
}
