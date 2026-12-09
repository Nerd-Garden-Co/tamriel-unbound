// base64url, not base64: a link must survive a paste into chat, a ticket and a shell, so no '+', '/' or '=' rides in it.

const toBin = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return s; };

export function encodeBench(payload) {
  return globalThis.btoa(toBin(new TextEncoder().encode(JSON.stringify(payload)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeBench(text) {
  if (typeof text !== 'string' || !/^[A-Za-z0-9_-]*$/.test(text)) throw new Error('benchsteps is not base64url');
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4);
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(globalThis.atob(b64), (c) => c.charCodeAt(0))));
}
