// The product version (VERSIONING-GUIDE: one VERSION file at the root, semver, stamped by the build) and the build
// metadata that rides after it. Every consumer reads the file through here, so no second number can be typed.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readBuildSha } from './landingHtml.mjs';

/** MAJOR.MINOR.PATCH, or one of the three pre-releases the guide names - nothing else is a version of this product. */
export const VERSION_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(?:dev|beta|rc)\.(0|[1-9]\d*))?$/;
/** The metadata after `+build.`: the UTC date and the commit, both of which a release can be found by. */
export const VERSION_BUILD_RE = /^\d{8}\.[0-9a-f]{7,40}$/;

/** The VERSION file's one line, or a throw naming what is wrong: a build is never made under a version it cannot say. */
export function readVersion(root = process.cwd(), read = (p) => readFileSync(p, 'utf8')) {
  const text = read(join(root, 'VERSION'));
  // a Windows runner's checkout ends the line in CRLF (the repository sets no eol for it); the number is the same
  const m = /^([^\r\n]*)\r?\n$/.exec(text);
  if (!m) throw new Error('VERSION must be one line ending in a newline');
  const v = m[1];
  if (!VERSION_RE.test(v)) throw new Error(`VERSION ${JSON.stringify(v)} is not MAJOR.MINOR.PATCH (optionally -dev.N, -beta.N or -rc.N)`);
  return v;
}

/** `<YYYYMMDD>.<sha>` for a build made now from `sha`, or '' when the commit is unknown (metadata is never invented). */
export function versionBuild(sha, now = new Date()) {
  const date = now.toISOString().slice(0, 10).replaceAll('-', '');
  const id = `${date}.${sha}`;
  return VERSION_BUILD_RE.test(id) ? id : '';
}

/** The Vite plugin: the version and, on a build, its metadata, written into import.meta.env (src/net/builtServices.js). */
export function buildVersion({ root = process.cwd(), sha = readBuildSha, now = () => new Date() } = {}) {
  return {
    name: 'build-version',
    config(_config, /** @type {{ command: string }} */ { command }) {
      const version = readVersion(root);
      const build = command === 'build' ? versionBuild(sha(), now()) : '';
      return {
        define: {
          'import.meta.env.VITE_TUO_VERSION': JSON.stringify(version),
          'import.meta.env.VITE_TUO_VERSION_BUILD': JSON.stringify(build),
        },
      };
    },
  };
}
