// @ts-check
// THE LIVE EVENTS AS THE SERVER TELLS THEM (ServerEvent, envelope 35): a start, a stage or an end, with the words,
// the timer of a timed hold, the tier, the regions and the players. The client keeps the running ones, says each
// word as the server's own line, shows the hold's timer, and lets the systems that a holiday changes (the tavern's
// free rows) ask what runs. The town raid's foes are the server's rows (scenes/serverFoes.js) - nothing stands here.
// createLiveEvents is pure; the shared `liveEvents` store reads the real clock. Not a DFU member. Ledger A.
import { t } from '../systems/textManager.js';

export const EVENT_PHASE = Object.freeze({ START: 1, STAGE: 2, END: 3 });
/** Catalogue kinds whose running word frees what the tavern sells (the feasts) or doubles what the land gives. */
export const FEAST_KINDS = Object.freeze(['feast']);
/** How long a hold's timer is drawn past the last word, if no end word comes (ms): a stale timer is worse than none. */
export const TIMER_STALE_MS = 10 * 60 * 1000;

/** @typedef {{ eventId: string, eventKind: string, name: string, phase: number, stage: string, text: string, secondsLeft: number, tier: number, regions: number[], players: number }} EventWord */

/** The line the chat says for a word: the server's own text for a start and an end, the client's rows for the
 *  stages it knows, a plain naming for any other. '' says nothing. @param {EventWord} m */
export function liveEventLine(m) {
  const name = m.name || m.eventKind;
  if (m.phase === EVENT_PHASE.START) return m.text || t('net.go.event.start', '{name} begins.').replace('{name}', name);
  if (m.phase === EVENT_PHASE.END) {
    if (m.text) return m.text;
    if (m.stage === 'won') return t('net.go.event.end.won', '{name} is won.').replace('{name}', name);
    if (m.stage === 'lost') return t('net.go.event.end.lost', '{name} is lost.').replace('{name}', name);
    if (m.stage === 'stopped') return t('net.go.event.end.stopped', '{name} is called off.').replace('{name}', name);
    return t('net.go.event.end.over', '{name} is over.').replace('{name}', name);
  }
  switch (m.stage) {
    case 'wave': return t('net.go.event.stage.wave', 'Another wave comes at {name}.').replace('{name}', name);
    case 'elite': return t('net.go.event.stage.elite', 'Elite raiders come at {name}! Hold the keep.').replace('{name}', name);
    case 'sighted': return t('net.go.event.stage.sighted', '{name}: the quarry is sighted.').replace('{name}', name);
    case 'stands': return t('net.go.event.stage.stands', '{name}: it stands.').replace('{name}', name);
    default: return m.text || '';
  }
}

/** The HUD's timer line for a running timed hold: "Hold the keep  29:59". @param {number} secondsLeft */
export function holdLine(secondsLeft) {
  const s = Math.max(0, Math.floor(secondsLeft));
  const clock = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  return t('net.go.event.hud.hold', 'Hold the keep  {time}').replace('{time}', clock);
}

/** The store: what runs, by the server's word. @param {{ now?: () => number }} [deps] */
export function createLiveEvents({ now = () => Date.now() } = {}) {
  /** @type {Map<string, { kind: string, name: string, tier: number, stage: string, players: number, regions: number[], untilMs: number|null, saidAt: number }>} */
  const running = new Map();
  /** Takes a word in; answers the chat line to say ('' for none). @param {EventWord} m */
  const note = (m) => {
    if (!m || !m.eventId) return '';
    const at = now();
    if (m.phase === EVENT_PHASE.END) { running.delete(m.eventId); return liveEventLine(m); }
    const r = running.get(m.eventId) ?? { kind: m.eventKind, name: m.name, tier: m.tier, stage: '', players: 0, regions: m.regions ?? [], untilMs: null, saidAt: at };
    r.stage = m.stage; r.players = Math.max(r.players, m.players); r.saidAt = at;
    if (m.phase === EVENT_PHASE.STAGE && m.secondsLeft > 0) r.untilMs = at + m.secondsLeft * 1000;
    running.set(m.eventId, r);
    return liveEventLine(m);
  };
  /** Whether an event of the kind runs now. @param {string} kind */
  const runs = (kind) => [...running.values()].some((r) => r.kind === kind);
  /** The timed hold's HUD line, or null when none runs or its timer went stale. */
  const timer = () => {
    const at = now();
    for (const r of running.values()) {
      if (r.untilMs == null || at - r.saidAt > TIMER_STALE_MS) continue;
      return holdLine((r.untilMs - at) / 1000);
    }
    return null;
  };
  return { note, runs, timer, running: () => [...running.entries()].map(([id, r]) => ({ id, ...r })), clear: () => running.clear() };
}

/** The one store the world and the systems share. */
export const liveEvents = createLiveEvents();
/** The tavern's question: a feast runs, so the holiday's free rows apply. */
export const feastRuns = () => FEAST_KINDS.some((k) => liveEvents.runs(k));
