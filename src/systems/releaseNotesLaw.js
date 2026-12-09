// One law for which notes a build shows and when the title screen offers them, so the pane and the card cannot disagree.
import { BUILT_VERSION, versionOf } from '../net/builtServices.js';

// node has no Vite: the shipped files are the bundler's alone, and a test hands its own
const IN_BUILD = typeof window !== 'undefined' && !!import.meta.env;
// a lazy chunk per release, so the boot reads the file names alone (the notes lint holds a name to its version)
const SHIPPED = Object.freeze({ files: IN_BUILD ? import.meta.glob('../../content/releases/*.json') : {}, built: BUILT_VERSION });
let shipped = SHIPPED;
export function shippedNotesForTest(over) { shipped = over ? { files: {}, built: null, ...over } : SHIPPED; }

// a test build keys on the release it leads to
export const coreOf = (v) => versionOf(typeof v === 'string' ? v.trim().replace(/^v/, '') : null)?.split('-')[0] ?? null;

// numbers, never text: 0.10.0 comes after 0.9.9
export function compareCore(a, b) {
  const x = coreOf(a)?.split('.').map(Number), y = coreOf(b)?.split('.').map(Number);
  if (!x || !y) return null;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i] ? 1 : -1;
  return 0;
}

export const isTestBuild = (built) => /-/.test(versionOf(built) ?? '');

export const fileVersions = (files) => Object.keys(files ?? {}).map((p) => /([^/]+)\.json$/.exec(p)?.[1]).filter((v) => coreOf(v) === v);

// a build never shows the notes of a version newer than itself; a page no build made (dev) shows them all
export function shippedVersions(versions, built) {
  const ceiling = coreOf(built);
  return (versions ?? []).map(coreOf).filter((v) => v && (!ceiling || compareCore(v, ceiling) <= 0)).sort((a, b) => compareCore(b, a));
}

// what the pane and the card read: the files, the test-build mark, and the releases the build carries, newest first
export const notesSource = (src = shipped) => ({ files: src.files, testBuild: isTestBuild(src.built), versions: shippedVersions(fileVersions(src.files), src.built) });

export const newerThanSeen = (seen, newest) => !!coreOf(newest) && (coreOf(seen) === null || compareCore(seen, newest) < 0);

// a first run has nothing to compare against, and a launcher that showed the version as new already told the player
export function notesCard({ newest, seen, shown }) {
  const older = newerThanSeen(seen, newest);
  const quiet = coreOf(seen) === null || (coreOf(shown) !== null && coreOf(shown) === coreOf(newest));
  return { show: older && !quiet, mark: older && quiet };
}
