// THE RAVEN WRIGHT COURSE DOOR into the browser - content/courses/*.json read raw at build time
// (the shipped-tables shape of systems/sea/tradeContent.js) and installed into the ONE course book beside the built-in
// rows. Operator-shipped content, never a player's upload: the editor writes these files, the operator ships them.
// node reads the folder itself (test/systems/endurance/course_registry.test.js).
import { installBuiltinCourses, installRwCourses } from './courseRegistry.js';

const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;   // a test's fake window has no Vite - the glob is the bundler's alone (vendorPacks.js's guard; moduleload_smoke loads every module under node)
const files = IN_BROWSER ? import.meta.glob('../../../content/courses/*.json', { query: '?raw', import: 'default', eager: true }) : {};

/** The file name a path ends in, without its extension. @param {string} path */
const stem = (path) => path.slice(path.lastIndexOf('/') + 1).replace(/\.json$/, '');

/**
 * Installs the shipped folder beside the built-in rows; answers the problems (empty when every row stood).
 * @param {{ held?: readonly string[] }} [o] the held ids the caller holds (ER-5: `nirn-isles` keeps the atlas rows out)
 */
export function installShippedCourses(o = {}) {
  const problems = installBuiltinCourses({ held: o.held ?? [] });
  const named = {};
  for (const [path, text] of Object.entries(files)) {
    try { named[stem(path)] = JSON.parse(String(text)); } catch (e) { problems.push(`${stem(path)}: not JSON (${e instanceof Error ? e.message : String(e)})`); }
  }
  problems.push(...installRwCourses(named, { held: o.held ?? [] }));
  for (const p of problems) console.warn(`[endurance-course] ${p}`);
  return problems;
}
