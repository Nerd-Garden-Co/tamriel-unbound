import { loadEnv } from 'vite';
import { releaseBuild } from '../src/systems/online/onlineLane.js';

// Players load nothing in TUO, so no lab page rides a shipped build. The list names what ships, so a page added
// later is cut until someone puts it here on purpose.
export const RELEASE_PAGE_KEYS = Object.freeze(['landing', 'main', 'terms', 'privacy']);

/** The build's page inputs, or only the shipped site's when `env` reads as a release build (the one switch the game's own doors use). */
export function pagesForBuild(input, env) {
  if (!releaseBuild({ DEV: false, ...env })) return input;
  return Object.fromEntries(Object.entries(input).filter(([key]) => RELEASE_PAGE_KEYS.includes(key)));
}

/** A `vite build` drops the lab pages from a release build; the dev server and a probe build keep every page. */
export function labPagesCut() {
  return {
    name: 'lab-pages-cut',
    config(config, { mode, command }) {
      if (command !== 'build') return;
      const env = loadEnv(mode, config.envDir || config.root || process.cwd(), 'VITE_');
      const rollup = config.build?.rollupOptions;
      if (rollup?.input) rollup.input = pagesForBuild(rollup.input, env);
    },
  };
}
