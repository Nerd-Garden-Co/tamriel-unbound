// @ts-check
// SELFHOST (2026-11-15, the owner: "no relay for cloudflare, only Go backend"): THE HOSTS A BUILD WAS MADE FOR. Only a
// backup edge build (selfhost/compose/Containerfile.edge with TUO_BACKUP=1) bakes `VITE_TUO_RELAY`, `VITE_TUO_ACCOUNT`
// and `VITE_TUO_VOICE` on its own origin; such a build dials those before the realm's hosted defaults
// (net/online.js DEFAULT_SERVER, net/accountClient.js DEFAULT_ACCOUNT_SERVICE, which BR5 pins by name - every
// client of every version dials them, so they move with a hostname, not a commit). A node test and a dev page have
// no build and read null here.
// AND THE CHANNEL A BUILD IS - `VITE_TUO_CHANNEL` (dev | qa | ptr |
// prod), `VITE_TUO_BUILD_ID` (CI's `YYYYMMDD.N`, `dev.0` when unset), with the Go pair
// `VITE_TUO_GATEWAY_URL` / `VITE_TUO_ACCOUNT_URL` the channel matrix bakes in (the older names above still read). The
// hello carries the channel and the build id; only `dev` and `qa` honour a `?server=` link (trustedServer.js).
// The build plays on the Go box alone, so the relay-era three above are the Cloudflare backup's: they are read only
// while `cloudflare-backup` is lifted (systems/heldFeatures.js), when a build is the backup.
import { channelOf, buildIdOf, DEV_BUILD_ID } from './wire.js';
import { isFeatureHeld, CLOUDFLARE_BACKUP } from '../systems/heldFeatures.js';
// Cloudflare is the last-resort failover: while the backup is held no Cloudflare platform host is dialed, whoever named
// it (a base the device stored, a pref, a link or the build's gateway).
const CLOUDFLARE_HOST_RE = /(^|\.)(workers\.dev|pages\.dev|r2\.dev|r2\.cloudflarestorage\.com)$/;
export const cloudflareHost = (/** @type {unknown} */ url) => { try { return CLOUDFLARE_HOST_RE.test(new URL(String(url)).hostname.replace(/\.$/, '')); } catch { return false; } };
/** @param {string | null | undefined} url @returns {string | null} */
export const dialable = (url) => (url && (!isFeatureHeld(CLOUDFLARE_BACKUP) || !cloudflareHost(url)) ? url : null);
/** The env Vite wrote into this module, or undefined outside Vite (node: a test or a tool, which no build made). */
const viteEnv = () => { try { return /** @type {any} */ (import.meta).env; } catch { return undefined; } };
const raw = (name) => { const v = viteEnv()?.[name]; return typeof v === 'string' ? v : null; };
const built = (name, re) => { const v = raw(name); return v && re.test(v) ? v.replace(/\/+$/, '') : null; };
export const BUILT_RELAY = built('VITE_TUO_RELAY', /^wss?:\/\//);
export const BUILT_GATEWAY_URL = built('VITE_TUO_GATEWAY_URL', /^wss?:\/\//);
export const BUILT_ACCOUNT_URL = built('VITE_TUO_ACCOUNT_URL', /^https?:\/\//) ?? built('VITE_TUO_GO_ACCOUNT', /^https?:\/\//);   // the self-host edge's older name for the same service
export const BUILT_ACCOUNT = built('VITE_TUO_ACCOUNT', /^https?:\/\//) ?? BUILT_ACCOUNT_URL;
export const BUILT_VOICE = built('VITE_TUO_VOICE', /^https?:\/\//);
/**
 * The channel an env names, or null: a bundle's channel is never assumed, because `dev` opens the link doors
 * (trustedServer.js) and a build that forgot to name one must not (vite.config.js refuses to make it; this is the runtime
 * half, and systems/online/onlineChannel.js refuses its online boot). Two are `dev` unnamed, and neither is a bundle: the
 * dev server (Vite fixes `import.meta.env.DEV` at build time, false in a production build), and node, where no build ran
 * and Vite wrote no env at all (the tests and tools that drive these modules). Every bundle Vite makes carries an env.
 * @param {Record<string, unknown> | undefined} env @returns {string | null}
 */
export const channelOfEnv = (env) => (env == null ? 'dev' : channelOf(env.VITE_TUO_CHANNEL) ?? (env.DEV === true ? 'dev' : null));
/** The channel this build is (channelOfEnv). */
export const BUILT_CHANNEL = channelOfEnv(viteEnv());
/** The build id CI stamped, `dev.0` for a build that names none. */
export const BUILT_BUILD_ID = buildIdOf(raw('VITE_TUO_BUILD_ID')) ?? DEV_BUILD_ID;
/** A product version as the guide spells one (scripts/buildVersion.mjs reads the VERSION file to the same law). */
export const VERSION_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(?:dev|beta|rc)\.(0|[1-9]\d*))?$/;
export const VERSION_BUILD_RE = /^\d{8}\.[0-9a-f]{7,40}$/;
export const versionOf = (/** @type {unknown} */ v) => (typeof v === 'string' && VERSION_RE.test(v) ? v : null);
/** This build's version - null only where no build ran (node). */
export const BUILT_VERSION = versionOf(raw('VITE_TUO_VERSION'));
/** This build's metadata, `<YYYYMMDD>.<sha>`, or null (a dev serve, node). */
export const BUILT_VERSION_BUILD = VERSION_BUILD_RE.test(raw('VITE_TUO_VERSION_BUILD') ?? '') ? raw('VITE_TUO_VERSION_BUILD') : null;
/** What a player sees on the title screen and in Credits: `v0.8.0`, never the build metadata. */
export const shownVersion = (version = BUILT_VERSION) => (versionOf(version) ? `v${version}` : null);
/** The whole string About, diagnostics and a bug report carry: `0.8.0+build.<YYYYMMDD>.<sha>`. Metadata never orders two
 *  versions (semver), so it rides only where a build has to be told apart from another of the same number. */
export const fullVersion = (version = BUILT_VERSION, build = BUILT_VERSION_BUILD) => (versionOf(version) ? (build ? `${version}+build.${build}` : version) : null);
/** Whether a `?server=` / `?gogateway=` link may move a build off its baked hosts: `dev` and `qa` alone. */
export const serverOverrideAllowed = (/** @type {unknown} */ channel) => channel === 'dev' || channel === 'qa';
export const backupOpen = () => !isFeatureHeld(CLOUDFLARE_BACKUP);
/** The account service the build bakes: the Go box's, or the backup's own names while it is the lane. It passes through
 *  dialable like the gateway: a repo variable can name any host. */
export const builtAccountBase = (built = backupOpen() ? BUILT_ACCOUNT : BUILT_ACCOUNT_URL) => dialable(built);
