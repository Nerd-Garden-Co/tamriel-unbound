// @ts-check
// A player reporting another for their conduct, from the chat: `/report <name> <reason> [what happened]`, or Report on a
// name in the chat's player list. The game server keeps the recent chat and takes its evidence when the report arrives,
// so this side sends only who, why and the reporter's own words, then says the server's answer as a line only the
// reporter reads. Nothing here ever shows another player's report.
import { t } from '../systems/textManager.js';
import { createReportPicker } from './reportPicker.js';

/** How long an answer is waited for before the reporter is told none came, ms. */
export const REPORT_ANSWER_WAIT_MS = 15_000;

/** The server's refusals (net/hubReportLaw.js HUB_REPORT_REFUSALS), each in the reporter's words. */
export const REPORT_REFUSAL_TEXT = Object.freeze({
  'report-kind': () => t('net.report.refusedKind', 'The server does not take that reason. /report lists the ones it does.'),
  'report-target': () => t('net.report.refusedTarget', 'The server found no one by that name. They must be online, or have said something you saw recently: use the name as the chat shows it, or Report on their name in the list.'),
  'report-self': () => t('net.report.refusedSelf', 'You cannot report yourself.'),
  'report-rate': () => t('net.report.refusedRate', 'You have sent many reports lately. Wait a while before you send another.'),
  'report-busy': () => t('net.report.refusedBusy', 'Your report could not be filed just now. Try again in a moment.'),
  'report-unavailable': () => t('net.report.refusedUnavailable', 'Reports are not being taken on this server right now. Try again later.'),
});
export const reportFiledText = () => t('net.report.filed', 'Report sent. Thank you.');
export const reportOfflineText = () => t('net.report.offline', 'Reports need the World channel online.');
export const reportBackupText = () => t('net.report.backup', 'Reports cannot be sent while the game runs on its backup server. Try again later.');
export const reportWaitingText = () => t('net.report.waiting', 'Your last report is still on its way. Wait for its answer first.');
export const reportNoAnswerText = () => t('net.report.noAnswer', 'No answer came for your report, so it may not have been filed. Try again.');

/** The server's answer (hubReportLaw.js hubReportReceipt) as the reporter reads it, or null for no answer of the law's. */
export function reportAnswerText(r) {
  if (r?.k === 'filed') return reportFiledText();
  return r?.k === 'refused' && Object.hasOwn(REPORT_REFUSAL_TEXT, r.why) ? REPORT_REFUSAL_TEXT[/** @type {keyof typeof REPORT_REFUSAL_TEXT} */ (r.why)]() : null;
}

/**
 * The host's side. `hub()` is the hub link as it is now; `say(line, tab)` puts a line on a tab that only this player
 * reads; `active()` is the tab in front. `command` takes chatCommands.js parseChatLine's `report` and `badreport` and
 * answers as the chat's onSend does: 'read' when the report went, false to keep the line in the field. One report waits
 * for its answer at a time, so a player cannot fire them faster than the server answers.
 * @param {{ hub: () => any, say: (line: string, tab?: any) => void, active?: () => any, picker?: () => any, timers?: any }} o
 */
export function createConductReports({ hub, say, active = () => null, picker = () => createReportPicker(), timers = globalThis }) {
  /** @type {{ tab: any, timer: any } | null} */
  let waiting = null;
  let shown = null;
  const blocked = () => { const h = hub(); return !h?.welcomed ? reportOfflineText() : h.lane !== 'go' ? reportBackupText() : null; };
  const send = (target, reason, note, tab) => {
    const why = blocked() ?? (waiting ? reportWaitingText() : null);
    if (why) { say(why, tab); return false; }
    if (!hub().sendReport(target, reason, note || null)) { say(reportOfflineText(), tab); return false; }
    const timer = timers.setTimeout(() => { if (waiting?.timer !== timer) return; waiting = null; say(reportNoAnswerText(), tab); }, REPORT_ANSWER_WAIT_MS);
    waiting = { tab, timer };
    return true;
  };
  return {
    /** @param {any} cmd @param {any} tab */
    command(cmd, tab) {
      if (cmd?.kind === 'badreport') { say(cmd.error, tab); return false; }
      return send(cmd.target, cmd.reason, cmd.note, tab) ? 'read' : false;
    },
    /** The hub's answer, said on the tab the report was sent from. */
    answer(r) {
      const line = reportAnswerText(r);
      if (!line) return;
      const tab = waiting ? waiting.tab : active();
      if (waiting) timers.clearTimeout(waiting.timer);
      waiting = null;
      say(line, tab);
    },
    /** The Report item on a name in the chat's player list: the reasons to pick from, then the report by the row's PEER id,
     *  which the server finds the player by; a name typed could be anyone's. */
    rowAction(peerId) {
      const why = blocked();
      return { label: t('net.report.menu', 'Report'), enabled: !why, why, run: () => { shown ??= picker(); shown.show({ onPick: (reason) => send(peerId, reason, '', active()) }); } };
    },
    pickerUp: () => !!shown?.isUp(),
  };
}
