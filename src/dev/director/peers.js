// The multiplayer shot's stand-ins: a local body through the pool, allied, never on a relay.
// The relay is a boot flag of the world host: the local wrangler relay only, never production.

import { fail } from './errors.js';

/** The class foe that stands in for a peer when a call names none: the Knight (classic class enemy 145). */
export const STANDIN_MOBILE_TYPE = 145;

export function createPeers(ctx) {
  const h = ctx.host;
  const standins = [];
  return {
    commands: {
      'peers.info': () => ({ online: h.params?.has?.('online') ?? false, relay: h.params?.get?.('server') ?? null, standins: standins.map((s) => s.id) }),
      'peers.standin': async ({ mobileType, at, dist, yawOffset, label }) => {
        const s = await ctx.actor.spawn({ mobileType: mobileType ?? STANDIN_MOBILE_TYPE, at, dist, yawOffset, allied: true, label: label ?? `peer ${standins.length + 1}` });
        standins.push(s);
        return s;
      },
      'peers.relay': ({ url }) => fail('E_RELOAD', 'the relay is joined at boot', { fix: `session.load with online: true, relay: "${url}" (adds ?online&vsLocalRelay=1&server=${url})` }),
    },
  };
}
