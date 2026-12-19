// @ts-check
// THE TWO RELEASE PANELS over the online session. "Update
// required" when the relay or the Go gateway refused this build's hello (close 4001 `protocol_mismatch:<field>`): both
// stamps, one OK, and the session never retries - the same build would be refused again. The login queue when the realm
// is draining (close 4002 `maintenance`) or a ticket mint was held back (503 `{queue_position, eta_s, message}`): the
// place and the wait, redrawn in place as the session asks again on the queue's own jittered hold (net/loginQueue.js).
// world.js wires it once per presence session: `releaseGateHooks(online, townTalk)`.
import { DecisionBoxWindow } from '../../ui/decisionBox.js';
import { t } from '../../systems/textManager.js';
import { doorScreenHooks } from '../../ui/doorScreens.js';   // a world door's own refusal: the screen that answers it

/** A handshake stamp as a line: the four fields, or the Go gateway's own sentence, or "not said". @param {unknown} s */
const stampText = (s) => {
  if (s && typeof s === 'object') { const o = /** @type {any} */ (s); return t('net.release.stamp', 'protocol {major}.{minor}, build {build}, channel {channel}', { major: o.protocol_major ?? 0, minor: o.protocol_minor ?? 0, build: o.build_id ?? o.server_build ?? '?', channel: o.channel ?? '?' }); }
  return typeof s === 'string' && s ? s : t('net.release.unknown', 'not said');
};

/** The "Update required" panel's rows. @param {any} u the session's `updateRequired` */
export const updateRequiredRows = (u) => [
  t('net.release.updateRequired', 'Update required'),
  t('net.release.mismatch', 'The server refused this build: {field}', { field: u?.field ?? 'hello' }),
  t('net.release.yours', 'Yours: {stamp}', { stamp: stampText(u?.client) }),
  t('net.release.server', 'Server: {stamp}', { stamp: stampText(u?.server) }),
  t('net.release.getUpdate', 'Update the game to play online.'),
];

/** The login queue panel's rows. @param {any} q the session's `queue` */
export const loginQueueRows = (q) => [
  q?.message === 'maintenance' ? t('net.release.maintenance', 'The realm is being looked after') : t('net.release.queued', 'Waiting in the login queue'),
  q?.position != null ? t('net.release.position', 'Your place in line: {n}', { n: q.position }) : t('net.release.positionUnknown', 'Your place in line is not known yet'),
  q?.etaS != null ? t('net.release.eta', 'About {s} seconds', { s: Math.round(q.etaS) }) : t('net.release.etaUnknown', 'Asking again shortly'),
];

/** A queue that is the maintenance window (a drain's close, or the mint's 503 with maintenance on), not the sign-in line's or the draining queue's. @param {any} q */
export const isMaintenanceQueue = (q) => !!q && q.message !== 'queue' && !/draining/.test(String(q.message));

const rowsOf = (/** @type {string[]} */ texts) => texts.map((text) => ({ text: String(text), center: true }));

/** The hooks on a session (OnlineSession or GoSession): the panels over `townTalk.showOverlay`. @param {any} online @param {any} townTalk @param {any} [restartUi] the maintenance card (ui/restartBanner.js): a queue is said there, over every mode, instead of in a box */
export function releaseGateHooks(online, townTalk, restartUi = null) {
  if (!online) return;
  doorScreenHooks(online);
  online.onUpdateRequired = (/** @type {any} */ u) => { townTalk?.showOverlay?.(new DecisionBoxWindow({ rows: updateRequiredRows(u), ok: true })); };
  /** @type {DecisionBoxWindow|null} */
  let win = null;
  online.onQueue = (/** @type {any} */ q) => {
    if (restartUi && isMaintenanceQueue(q)) { restartUi.showDown(q); return; }   // MAINT-WARN: the realm is down - progress saved, reconnecting on its own
    if (win && !win.done) { win.rows = rowsOf(loginQueueRows(q)); return; }
    win = new DecisionBoxWindow({ rows: loginQueueRows(q), ok: true });
    townTalk?.showOverlay?.(win);
  };
}
