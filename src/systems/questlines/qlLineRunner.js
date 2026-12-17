// @ts-check
// THE LINE RUNNER - a line is TAKEN where it is offered (a board's row, a giver's door, the Quests
// tab; QL-OFFERED: never sent) or BROUGHT by a courier (an offer of kind `courier`: the letter comes of itself once the
// line opens, after its delay), its first step started on this machine by name, and each step that ends well followed
// by the next as soon as the next step's needs hold (a seasonal step waits, fail-free, for its event - STAR8's
// keepSeason). The claims the service refused (qlWire.js claims: a door that threw, was offline, or answered `ok:
// false`) and the grants the account still owes (qlRewardLayer.js owed) are asked again on a cadence, bounded.
//
// STATE, THE SAVE'S: `{ taken: { lineId: { step, ended, outcomes, done } }, courier: { lineId: dueSeconds } }` - the bridge
// keeps it beside the machine's (scenes/quest/questBridge.js snapshot/restore). Which step runs NOW is the machine's
// own (a live quest of the line's name); the record says which steps ended, with what.
import { allLines, lineById, lineStepOf, lineOpens, lineHeld, unmetNeeds, eventHolds } from './qlLines.js';
import { isStamped, isEnding } from './qlLaw.js';
import { installedStorylines } from './qlRegistry.js';
import { offersOfPost } from './qlStoryline.js';

/** How many ticks of the machine between retries of a refused claim or an owed grant (30 s at TICKS_PER_SECOND 10). */
export const RETRY_TICKS = 300;
/** How many times a claim or a grant is asked again before it waits for a relog. */
export const RETRY_MAX = 8;
/** How many ticks between the lines' advance (1 s). */
export const ADVANCE_TICKS = 10;
const HOUR = 3600;

const freshRecord = () => ({ step: 0, ended: [], outcomes: [], done: false });

/** A line's offers: a storyline's manifest rows, a shipped line's `post` read as one (qlStoryline.js offersOfPost). */
export function offersOfLine(line) {
  const story = installedStorylines().find((s) => s.id === line?.id)?.story;
  return story ? [...(story.offers ?? [])] : offersOfPost(line?.post);
}

/**
 * @param {any} machine the QuestMachine
 * @param {{ probe: any, claims?: any[], claim?: ((body: any) => Promise<any>) | null, rewards?: any, nowSeconds?: () => number, rolls?: () => number }} doors
 *   `probe` qlLines.js LineProbe (level, lineDone, online, registered, need) - `lineDone` is answered here from the record
 *   when the probe gives none; `claims` the wire's claim records and `claim` its door (the retry queue); `rewards` the
 *   reward layer (its owed grants); `nowSeconds` the world clock (a courier's delay); `rolls` 0..1 (the delay drawn)
 */
export function createLineRunner(machine, { probe, claims = [], claim = null, rewards = null, nowSeconds = () => 0, rolls = Math.random }) {
  const state = { taken: {}, courier: {} };
  let ticks = 0;
  const p = { ...probe, lineDone: (id) => (probe.lineDone ? probe.lineDone(id) : false) || !!state.taken[id]?.done };

  const liveStep = (line) => { for (const q of machine.quests.values()) { if (q.questComplete || q.questTombstoned || isEnding(q)) continue; const at = lineStepOf(q.questName); if (at?.line.id === line.id) return { quest: q, index: at.index }; } for (const s of line.steps) if (machine.holdsDeferredQuest?.(s.quest)) return { quest: null, index: line.steps.indexOf(s) }; return null; };
  const start = (line, index) => {
    const quest = machine.startQuestByName(line.steps[index].quest);
    if (!quest) return null;
    const rec = state.taken[line.id] ??= freshRecord();
    rec.step = index;
    return quest;
  };

  const runner = {
    state,
    /** A line's standing for the window and the offers: 'done' | 'running' | 'waiting' (its next step's needs unmet) | 'open' | 'locked'. */
    status(line) {
      const rec = state.taken[line.id];
      if (rec?.done) return 'done';
      if (liveStep(line)) return 'running';
      if (rec && rec.step < line.steps.length) return 'waiting';
      return lineOpens(line, p) ? 'open' : 'locked';
    },
    /** The lines on offer at a post now - `board` a notice board's rows, `magery` / `temple` / `tavern` a giver's door,
     *  null the Quests tab (every open line with any offer, or none) - each `{ line, offer }`, in the lines' order. */
    offersAt(post = null) {
      const out = [];
      for (const line of allLines()) {
        if (runner.status(line) !== 'open') continue;
        const offers = offersOfLine(line);
        if (post == null) { out.push({ line, offer: offers[0] ?? null }); continue; }
        const o = offers.find((x) => (post === 'board' ? x.kind === 'board' : x.kind === 'giver' && x.at === post));
        if (o) out.push({ line, offer: o });
      }
      return out;
    },
    /** The player takes a line: its first step starts. Null where it does not open, is taken already, or will not start. */
    take(lineId) {
      const line = lineById(lineId);
      if (!line || runner.status(line) !== 'open') return null;
      return start(line, 0);
    },
    /** The wire's word as a stamped quest ends: a step of a line TAKEN HERE ended with `outcome` (null: a failure) -
     *  recorded, and the next step started where its needs hold now (else `advance` starts it later). */
    onEnded(quest, outcome) {
      if (!isStamped(quest)) return;
      const at = lineStepOf(quest.questName);
      const rec = at ? state.taken[at.line.id] : null;
      if (!rec) return;   // a step not started through the runner (a harness's, a debug start, a party member's received copy) is no line of this runner's: the quest's own state carries its outcome
      if (!outcome || outcome.failure) return;   // a failed step is the line's to offer again from that step (`waiting`)
      if (!rec.ended.includes(quest.questName)) { rec.ended.push(quest.questName); rec.outcomes.push(outcome.id); }
      rec.step = at.index + 1;
      if (rec.step >= at.line.steps.length) rec.done = true;
      else runner.advance();
    },
    /** Every taken line standing at a step not started: started where the step's needs hold (keepSeason: a festival's
     *  step waits for its event). Couriers: a line with a courier offer, open and untaken, has its letter come due.
     *  Answers how many quests started. */
    advance() {
      let n = 0;
      for (const line of allLines()) {
        const rec = state.taken[line.id];
        if (rec && !rec.done && !liveStep(line) && rec.step < line.steps.length && !lineHeld(line) && unmetNeeds(line, rec.step, p).length === 0 && eventHolds(line, p)) { if (start(line, rec.step)) n++; continue; }
        if (rec) continue;
        const courier = offersOfLine(line).find((o) => o.kind === 'courier');
        if (!courier || !lineOpens(line, p)) { if (!courier) delete state.courier[line.id]; continue; }
        const now = nowSeconds();
        if (state.courier[line.id] == null) { const [lo, hi] = courier.delay; state.courier[line.id] = now + HOUR * (lo + Math.floor(rolls() * (hi - lo + 1))); continue; }
        if (now >= state.courier[line.id]) { delete state.courier[line.id]; if (start(line, 0)) n++; }
      }
      return n;
    },
    /** Each machine tick: the lines advanced once a second (ADVANCE_TICKS - a courier's letter due, a waiting step whose
     *  needs now hold), and THE RETRY QUEUE once per RETRY_TICKS: every claim the service refused asked again through the
     *  door (at most RETRY_MAX times), and the reward layer's owed grants. Answers how many were asked this tick. */
    tick() {
      ticks++;
      if (ticks % ADVANCE_TICKS === 0) runner.advance();
      if (ticks % RETRY_TICKS !== 0) return 0;
      let n = 0;
      for (const rec of claims) {
        if (!claim || rec.answer?.ok !== false || (rec.tries ?? 1) >= RETRY_MAX) continue;
        rec.tries = (rec.tries ?? 1) + 1; n++;
        let pr;
        try { pr = Promise.resolve(claim({ line: rec.line, step: rec.step, phase: rec.phase, choice: rec.choice })); } catch (e) { pr = Promise.reject(e); }
        pr.then((a) => { rec.answer = a ?? null; }, (e) => { rec.answer = { ok: false, error: String(e?.message ?? e) }; });
      }
      n += rewards?.retryOwed?.(RETRY_MAX) ?? 0;
      return n;
    },
    getSaveData: () => structuredClone(state),
    restoreSaveData(data) {
      state.taken = {}; state.courier = {};
      if (!data || typeof data !== 'object') return;
      for (const [id, r] of Object.entries(data.taken ?? {})) {
        if (!lineById(id) || !r || typeof r !== 'object') continue;
        state.taken[id] = { step: Number.isSafeInteger(r.step) && r.step >= 0 ? r.step : 0, ended: Array.isArray(r.ended) ? r.ended.filter((x) => typeof x === 'string') : [], outcomes: Array.isArray(r.outcomes) ? r.outcomes.filter((x) => typeof x === 'string') : [], done: r.done === true };
      }
      for (const [id, due] of Object.entries(data.courier ?? {})) if (lineById(id) && Number.isFinite(due)) state.courier[id] = due;
    },
  };
  return runner;
}
