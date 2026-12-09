#!/usr/bin/env node
// The two Ed25519 pairs the backup profile's JavaScript services share, as .env lines: the node account service signs
// identity tokens (IDENTITY_PRIVATE_KEY, pkcs8 base64) the relay and voice verify (IDENTITY_PUBLIC_KEY, raw
// base64url); the relay signs receipts (GATE_SIGNING_KEY) the account service verifies (GATE_PUBLIC_KEY). The Go
// backend never reads them - tuo-account mints its own key on the box. Run once; back the lines up.
const { subtle } = globalThis.crypto;
const pair = async () => {
  const kp = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  return {
    pkcs8: Buffer.from(await subtle.exportKey('pkcs8', kp.privateKey)).toString('base64'),
    raw: Buffer.from(await subtle.exportKey('raw', kp.publicKey)).toString('base64url'),
  };
};
const identity = await pair(), gate = await pair();
process.stdout.write([
  `IDENTITY_PRIVATE_KEY=${identity.pkcs8}`,
  `IDENTITY_PUBLIC_KEY=${identity.raw}`,
  `GATE_SIGNING_KEY=${gate.pkcs8}`,
  `GATE_PUBLIC_KEY=${gate.raw}`,
  '',
].join('\n'));
