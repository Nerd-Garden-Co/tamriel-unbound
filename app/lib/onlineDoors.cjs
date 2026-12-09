// The game window's origin is dagger://game. No account host lists it (the service's CORS answers it 403), no gateway
// admits it, and the browser's SameSite=Strict ticket cookie never rides a cross-site handshake. A native client sends
// no Origin at all, so the shell makes the game window's online wire one: its account calls come same-origin as
// dagger://game/v1/* and leave from here, and its gateway handshake leaves without the Origin header. Each reaches
// only the one host the page's own code named first since its document loaded, so a script that runs later cannot
// point the shell anywhere else.
//
// Pure, no Electron: app/main.cjs hands in net.fetch, and test/tooling/onlinedoors.test.js drives every door.
'use strict';

const PROXY_BASE = 'dagger://game';
// the same set as accountClient.js LOOPBACK_HOST_RE (a CJS twin: the shell cannot import the page's module); change both or neither
const LOOPBACK = /^(localhost|127\.0\.0\.1|\[::1\])$/;
// the service hears a native client: never the page's Origin, cookies or Referer, and nothing it sets comes back
const SENT = /^(accept|authorization|content-type|x-[a-z0-9-]+)$/;
const NOT_RETURNED = new Set(['set-cookie', 'set-cookie2', 'content-encoding', 'content-length', 'transfer-encoding', 'connection', 'keep-alive']);
const METHODS = new Set(['GET', 'HEAD', 'POST', 'PUT', 'DELETE']);
const NO_BODY = new Set([101, 204, 205, 304]);

// plain http and ws only on this machine (a dev or test stack), as the page's own stored base may be (accountClient.js)
function urlOf(raw, secure, plain) {
  let u;
  try { u = new URL(String(raw)); } catch { return null; }
  if (u.username || u.password) return null;
  return u.protocol === secure || (u.protocol === plain && LOOPBACK.test(u.hostname)) ? u : null;
}

/** @param {unknown} base @returns {string | null} */
function accountOf(base) {
  const u = urlOf(base, 'https:', 'http:');
  return u && !u.search && !u.hash ? `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, '')}` : null;
}

/** @param {unknown} url @returns {string | null} */
function gatewayOf(url) {
  const u = urlOf(url, 'wss:', 'ws:');
  return u ? `${u.protocol}//${u.host}` : null;
}

/** @param {{ fetch: (url: string, init: object) => Promise<Response> }} io */
function createOnlineDoors({ fetch }) {
  let account = null;
  let gateway = null;
  return {
    adoptAccount(base) {
      const a = accountOf(base);
      if (!a) return null;
      account ??= a;
      return account === a ? PROXY_BASE : null;
    },
    adoptGateway(url) {
      const g = gatewayOf(url);
      if (!g) return null;
      gateway ??= g;
      return gateway === g ? 'subprotocol' : null;
    },
    // a new document in the game window names its hosts again
    reset() { account = null; gateway = null; },
    /** @param {Request} req */
    async forward(req) {
      const url = new URL(req.url);
      if (!account || !url.pathname.startsWith('/v1/') || !METHODS.has(req.method)) return Response.error();
      // the shell's other origin (the launcher) can reach this door only as a no-cors request: nothing is forwarded for it
      const origin = req.headers.get('origin');
      if (origin !== null && origin !== PROXY_BASE) return new Response('forbidden', { status: 403 });
      const headers = {};
      for (const [k, v] of req.headers) if (SENT.test(k)) headers[k] = v;
      const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await req.arrayBuffer();
      let res;
      try {
        res = await fetch(`${account}${url.pathname}${url.search}`, { method: req.method, headers, body, credentials: 'omit', redirect: 'error' });
      } catch { return Response.error(); }
      const kept = new Headers();
      for (const [k, v] of res.headers) if (!NOT_RETURNED.has(k)) kept.append(k, v);
      const empty = NO_BODY.has(res.status) || req.method === 'HEAD';
      return new Response(empty ? null : res.body, { status: res.status, statusText: res.statusText, headers: kept });
    },
    handshakeHeaders({ url, webContentsId, requestHeaders }, isGame) {
      if (!gateway || gatewayOf(url) !== gateway || !isGame(webContentsId)) return requestHeaders;
      const out = {};
      for (const [k, v] of Object.entries(requestHeaders)) if (k.toLowerCase() !== 'origin') out[k] = v;
      return out;
    },
  };
}

module.exports = { PROXY_BASE, accountOf, gatewayOf, createOnlineDoors };
