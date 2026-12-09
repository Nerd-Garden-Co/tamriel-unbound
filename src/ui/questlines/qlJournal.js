// @ts-check
// THE QUESTS TAB'S QUESTLINE ROWS - one row a line the player can see, pure: the chronicle and the
// pause window's Quests tab draw what this answers (scenes/quest/questBridge.js questlineRows), the harness reads it
// for "offers reachable". UI-Calm's law: a line that cannot be taken now and has not begun is not a row (a locked line
// shows only its "Opens ..." where the window lists what is coming - `locked` rows carry the words, the drawer decides).
import { allLines, opensWords, lineStepOf, lineShutByHold } from '../../systems/questlines/qlLines.js';
import { offersOfLine } from '../../systems/questlines/qlLineRunner.js';
import { isEnding } from '../../systems/questlines/qlLaw.js';

/**
 * @param {{ runner: any, probe: any, machine: any }} deps
 * @returns {Array<{ id: string, group: string, tier: number, title: string, lead: string, giver: string,
 *   status: string, step: { index: number, of: number, title: string, quest: string } | null, opens: string | null,
 *   offers: Array<{ kind: string, at?: string }>, outcomes: string[] }>}
 */
export function questlineRows({ runner, probe, machine }) {
  const rows = [];
  for (const line of allLines()) {
    const status = runner.status(line);
    if (status === 'locked' && lineShutByHold(line)) continue;   // a held feature is shown nowhere until it is lifted
    const rec = runner.state.taken[line.id] ?? null;
    let step = null;
    for (const q of machine.quests.values()) {
      if (q.questComplete || q.questTombstoned || isEnding(q)) continue;
      const at = lineStepOf(q.questName);
      if (at?.line.id === line.id) { step = { index: at.index, of: line.steps.length, title: line.steps[at.index].title(), quest: q.questName }; break; }
    }
    if (!step && rec && !rec.done && rec.step < line.steps.length) step = { index: rec.step, of: line.steps.length, title: line.steps[rec.step].title(), quest: line.steps[rec.step].quest };
    rows.push({
      id: line.id, group: line.group, tier: line.tier, title: line.title(), lead: line.lead(), giver: line.giver(),
      status, step, opens: status === 'done' || status === 'running' ? null : opensWords(line, probe, step?.index ?? 0),
      offers: offersOfLine(line), outcomes: [...(rec?.outcomes ?? [])],
    });
  }
  return rows;
}
