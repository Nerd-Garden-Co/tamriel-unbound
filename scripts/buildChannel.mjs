// A BUILD NAMES ITS CHANNEL. The client trusts a link's host on the dev and qa channels alone (src/net/trustedServer.js),
// and a build that names none used to read as `dev`; one that reads as nothing now refuses to play online
// (src/systems/online/onlineChannel.js). Neither should ever reach a player, so `vite build` stops here, with a plain
// message, when VITE_TUO_CHANNEL is unset or not one of the four - whatever the mode. The dev server is untouched: it
// is `dev` by construction (src/net/builtServices.js).
export const BUILD_CHANNELS = Object.freeze(['dev', 'qa', 'ptr', 'prod']);

/**
 * Why a Vite command must refuse, or null.
 * @param {{ command: string, env?: Record<string, unknown> }} r
 * @returns {string | null}
 */
export function buildChannelRefusal({ command, env }) {
  if (command !== 'build') return null;
  const channel = env?.VITE_TUO_CHANNEL;
  if (typeof channel === 'string' && BUILD_CHANNELS.includes(channel)) return null;
  return channel == null || channel === ''
    ? 'vite build refused: VITE_TUO_CHANNEL is not set. Set it to dev, qa, ptr or prod (CI sets it per channel; a local build: VITE_TUO_CHANNEL=dev).'
    : `vite build refused: VITE_TUO_CHANNEL=${JSON.stringify(channel)} is not a channel. Set it to dev, qa, ptr or prod.`;
}

/** The gate as a Vite plugin, judged once the config and its env files are resolved: the channel it reads is the one
 *  the bundle bakes into import.meta.env. */
export function buildChannelGate() {
  return {
    name: 'build-channel-gate',
    configResolved(/** @type {{ command: string, env: Record<string, unknown> }} */ config) {
      const why = buildChannelRefusal({ command: config.command, env: config.env });
      if (why) throw new Error(why);
    },
  };
}
