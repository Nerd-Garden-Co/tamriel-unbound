// The update notice's pure half: is that release newer than this copy?
//
// The desktop app has no auto-updater on purpose (unsigned builds
// cannot auto-update on macOS at all, and nothing here should apply
// code silently). What it has is a NOTICE: one read-only GET to the
// GitHub releases API, a version compare, and a dialog that opens the
// download page in the player's browser. This module is the compare -
// pure, no Electron, no network - so `node --test` pins the ordering
// laws (test/tooling/updatecheck.test.js) and app/main.cjs keeps only the
// fetch and the dialog.
//
// THE FAILURE DIRECTION IS SILENCE. A tag that does not parse, a
// version that does not parse, a missing field - all answer "not
// newer". A wrong notice nags every launch; a missed one costs
// nothing (the next release notices too, and the manual menu check
// reports failure out loud).

'use strict';

/** 'v1.2.3' (the product's tag, VERSIONING-GUIDE) or 'app-v1.2.3' (the tags cut before it) -> [1,2,3]; anything else
 *  -> null. A site tag, a pre-release or a garbage tag must never read as an update to a released copy. */
function parseReleaseTag(tag) {
  const m = /^(?:app-)?v(\d+)\.(\d+)\.(\d+)$/.exec(String(tag ?? '').trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** '1.2.3' (app.getVersion(), package.json's spelling) -> [1,2,3]. */
function parseVersion(v) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(v ?? '').trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

const NUM = '(0|[1-9]\\d*)';
const IDENT = '(?:0|[1-9]\\d*|\\d*[A-Za-z-][0-9A-Za-z-]*)';
const SEMVER_RE = new RegExp(`^${NUM}\\.${NUM}\\.${NUM}(?:-(${IDENT}(?:\\.${IDENT})*))?(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?$`);

/** A semver 2.0.0 string -> { core, pre }, build metadata dropped (it never orders two versions); else null. */
function parseSemver(v) {
  const m = SEMVER_RE.exec(String(v ?? '').trim());
  return m ? { core: [Number(m[1]), Number(m[2]), Number(m[3])], pre: m[4] ? m[4].split('.') : [] } : null;
}

/** Semver precedence (semver.org 11): -1, 0 or 1, or null when either side is not a version. The core numerically, then
 *  a pre-release below its release (1.1.0-rc.2 < 1.1.0), then the pre-release identifiers left to right - numbers
 *  numerically and below words, a shorter list first. electron-updater orders installs by the same law (semver.gt). */
function compareVersions(a, b) {
  const x = parseSemver(a), y = parseSemver(b);
  if (!x || !y) return null;
  for (let i = 0; i < 3; i++) if (x.core[i] !== y.core[i]) return x.core[i] > y.core[i] ? 1 : -1;
  if (!x.pre.length || !y.pre.length) return x.pre.length === y.pre.length ? 0 : (x.pre.length ? -1 : 1);
  for (let i = 0; i < Math.min(x.pre.length, y.pre.length); i++) {
    const p = x.pre[i], q = y.pre[i], pn = /^\d+$/.test(p), qn = /^\d+$/.test(q);
    if (p === q) continue;
    if (pn && qn) return Number(p) > Number(q) ? 1 : -1;
    if (pn !== qn) return pn ? -1 : 1;
    return p > q ? 1 : -1;
  }
  return x.pre.length === y.pre.length ? 0 : (x.pre.length > y.pre.length ? 1 : -1);
}

/** Is the release tag strictly newer than the running version, by semver precedence - '0.10.0' beats '0.9.9', which a
 *  string compare gets wrong, and 0.8.0 beats every 0.1.N build before it. Equal is not newer. Unparseable (either
 *  side) is not newer. */
function isNewerRelease(currentVersion, tag) {
  const rel = parseReleaseTag(tag);
  return rel ? compareVersions(rel.join('.'), currentVersion) === 1 : false;
}

/** The version a release tag names ('v0.8.0' / 'app-v0.1.9' -> '0.8.0' / '0.1.9'), or null. */
const versionOfTag = (tag) => (parseReleaseTag(tag) ? parseReleaseTag(tag).join('.') : null);

/** The version a release tag names, a pre-release included ('v0.8.0-rc.2' -> '0.8.0-rc.2'), or null. Build metadata never
 *  rides a tag. */
function releaseVersion(tag) {
  const m = /^(?:app-)?v(.+)$/.exec(String(tag ?? '').trim());
  return m && !m[1].includes('+') && parseSemver(m[1]) ? m[1] : null;
}

/** A copy whose own version carries a pre-release (0.8.0-rc.2) was installed from the PTR channel: it follows
 *  pre-releases. Every other copy is live. */
const followsPrereleases = (version) => (parseSemver(version)?.pre.length ?? 0) > 0;

/** Is this published release one `currentVersion` is offered: newer by precedence, and - when GitHub flags it a
 *  pre-release, or its version carries one - only to a copy that follows pre-releases. The flag decides, not a tag
 *  prefix: a live copy never meets an rc whatever its tag is called. */
function isOfferedRelease(currentVersion, release) {
  const v = releaseVersion(release?.tag);
  if (!v) return false;
  const pre = release.prerelease === true || parseSemver(v).pre.length > 0;
  if (pre && !followsPrereleases(currentVersion)) return false;
  return compareVersions(v, currentVersion) === 1;
}

/** The newest published release of the releases API's list by precedence, pre-releases included, as { tag, prerelease,
 *  json } - or null. Only a copy that follows pre-releases asks for the list. */
function newestRelease(releases) {
  let best = null;
  for (const r of Array.isArray(releases) ? releases : []) {
    if (!r || r.draft) continue;
    const v = releaseVersion(r.tag_name);
    if (v && (!best || compareVersions(v, best.version) === 1)) best = { version: v, tag: r.tag_name, prerelease: r.prerelease === true, json: r };
  }
  return best;
}

/** Does electron-updater read pre-releases on this check? Only on the PTR channel, and only while the newest release is
 *  one: when a live release has overtaken every rc, the copy is asked for it as a live copy is. */
function updaterAllowsPrerelease(currentVersion, newest) {
  if (!followsPrereleases(currentVersion)) return false;
  return newest ? newest.prerelease || parseSemver(newest.version).pre.length > 0 : true;
}

module.exports = {
  parseReleaseTag, parseVersion, parseSemver, compareVersions, isNewerRelease, versionOfTag,
  releaseVersion, followsPrereleases, isOfferedRelease, newestRelease, updaterAllowsPrerelease,
};
