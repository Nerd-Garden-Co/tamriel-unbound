// @ts-check
// A conduct report rides the hub link, not the account service's form: only the game server holds the chat a report is
// about, so it takes the snapshot itself when the frame arrives. This file is the frame's one home on the client; the Go
// hub (backend-go internal/room/hub/report_law.go) keeps the same numbers and words, and both pins hold one golden text.

/** What a player may report another for. offensive_music is a bard's tune. */
export const HUB_REPORT_KINDS = Object.freeze(['harassment', 'hate', 'cheating', 'offensive_name', 'spam', 'offensive_music']);
/** The reported player as the reporter names them: a peer id or a shown name, in UTF-16 units after trimming. */
export const HUB_REPORT_TARGET_MAX = 40;
/** The note the hub reads; it keeps HUB_REPORT_NOTE_MAX characters of it once cleaned. */
export const HUB_REPORT_TEXT_MAX = 2000;
export const HUB_REPORT_NOTE_MAX = 500;
/** The hub's answers. */
export const HUB_REPORT_RECEIPTS = Object.freeze(['filed', 'refused']);
export const HUB_REPORT_REFUSALS = Object.freeze(['report-kind', 'report-target', 'report-self', 'report-rate', 'report-busy', 'report-unavailable']);

/** The frame up, `{t:'report', target, kind, text?}`, or null when the hub would refuse its shape (and close the link). */
export function hubReportFrame(target, kind, text = null) {
  const who = typeof target === 'string' ? target.trim() : '';
  if (!who || who.length > HUB_REPORT_TARGET_MAX || !HUB_REPORT_KINDS.includes(kind)) return null;
  /** @type {{t: 'report', target: string, kind: string, text?: string}} */
  const frame = { t: 'report', target: who, kind };
  if (text != null) {
    if (typeof text !== 'string' || text.length > HUB_REPORT_TEXT_MAX) return null;
    const note = text.trim();
    if (note) frame.text = note;
  }
  return frame;
}

/** The hub's answer down: `{k:'filed', id}` or `{k:'refused', why}`, or null for anything else. */
export function hubReportReceipt(m) {
  if (!m || typeof m !== 'object' || m.t !== 'report') return null;
  if (m.k === 'filed' && typeof m.id === 'string' && m.id) return { k: 'filed', id: m.id };
  if (m.k === 'refused' && HUB_REPORT_REFUSALS.includes(m.why)) return { k: 'refused', why: m.why };
  return null;
}

/** The law as one text, field by field in this order: the Go hub's pin holds the same text. */
export function hubReportLawText() {
  return JSON.stringify({ kinds: HUB_REPORT_KINDS, targetMax: HUB_REPORT_TARGET_MAX, textMax: HUB_REPORT_TEXT_MAX, noteMax: HUB_REPORT_NOTE_MAX,
    receipts: HUB_REPORT_RECEIPTS, refusals: HUB_REPORT_REFUSALS });
}
