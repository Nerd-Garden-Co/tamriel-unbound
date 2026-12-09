// The studio's iframe and in-page tools share one call table, so one validation and one error shape serve both.
// Only the parent and the opener are answered: a page the studio embeds has exactly those two voices.
// The reply goes to origin '*' because the studio runs on its own tauri:// origin.

import { validate } from './validate.js';
import { DirectorError, asDirectorError } from './errors.js';

export const READY_METHOD = 'director.ready';
export const HELLO_METHOD = 'director.hello';
export const EVENT_METHOD = 'director.event';

/** A caller of the command table, validating against the schema first - the one path every surface takes. */
export function createCaller({ commands, schema }) {
  return async function call(method, params = {}) {
    const spec = schema.commands?.[method];
    const handler = commands[method];
    if (!spec || typeof handler !== 'function') throw new DirectorError('E_UNKNOWN_METHOD', `no command ${String(method)}`, { fix: 'session.caps lists the commands this build answers' });
    if (params === null || typeof params !== 'object' || Array.isArray(params)) throw new DirectorError('E_PARAMS', 'params must be an object', { fix: `pass an object matching schema.commands["${method}"].params` });
    const faults = validate(spec.params, params, schema);
    if (faults.length) throw new DirectorError('E_PARAMS', `${method}: ${faults.join('; ')}`, { fix: `match schema.commands["${method}"].params`, data: faults });
    try { return await handler(params); } catch (e) { throw asDirectorError(e); }
  };
}

/** One request answered as JSON-RPC: a result or an error, never a throw. Notifications (no id) get null. */
export async function answer(call, req) {
  if (!req || typeof req !== 'object' || req.jsonrpc !== '2.0' || typeof req.method !== 'string') {
    return { jsonrpc: '2.0', id: req?.id ?? null, error: { code: -32600, message: 'invalid request', data: { code: 'E_PARAMS', fix: 'send { jsonrpc: "2.0", id, method, params }' } } };
  }
  const id = req.id ?? null;
  try {
    const result = await call(req.method, req.params ?? {});
    return id === null ? null : { jsonrpc: '2.0', id, result: result === undefined ? null : result };
  } catch (e) {
    const err = asDirectorError(e);
    return id === null ? null : { jsonrpc: '2.0', id, error: err.toRpc() };
  }
}

/**
 * The postMessage side. `ready()` is the handshake payload (session.info's shape); `win` is the page's window;
 * `sources` overrides the allowed senders (the tests' seam; default parent + opener, the page itself when it is neither
 * embedded nor opened, so a same-window poster still works).
 */
export function createBridge({ call, ready, win = globalThis.window, sources = null }) {
  const allowed = () => {
    if (sources) return sources;
    const out = [];
    if (win.parent && win.parent !== win) out.push(win.parent);
    if (win.opener) out.push(win.opener);
    if (!out.length) out.push(win);
    return out;
  };
  const post = (target, msg) => { try { target.postMessage(msg, '*'); } catch (e) { console.warn('[director] post failed:', e?.message ?? e); } };
  async function onMessage(ev) {
    const d = ev.data;
    if (!d || typeof d !== 'object' || (!Array.isArray(d) && d.jsonrpc !== '2.0')) return;
    if (!allowed().includes(ev.source)) return;
    if (Array.isArray(d)) { const out = (await Promise.all(d.map((r) => answer(call, r)))).filter((r) => r); if (out.length) post(ev.source, out); return; }
    if (d.method === HELLO_METHOD) { if (d.id != null) post(ev.source, { jsonrpc: '2.0', id: d.id, result: ready() }); return; }
    const resp = await answer(call, d);
    if (resp) post(ev.source, resp);
  }
  win.addEventListener('message', onMessage);
  return {
    /** A notification to every allowed voice (the studio hears events this way). */
    notify(method, params) { for (const t of allowed()) if (t !== win) post(t, { jsonrpc: '2.0', method, params }); },
    /** The handshake: the door is open. */
    announce() { this.notify(READY_METHOD, ready()); },
    dispose() { win.removeEventListener('message', onMessage); },
    _onMessage: onMessage,
  };
}
