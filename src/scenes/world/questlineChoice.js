// @ts-check
// THE ASK'S BOX - the choice in the player's own words a questline script says (`ask <message>
// choices <message> _task_ ...`, systems/questlines/qlActions.js QlAsk), hung from the host's own quest box
// (world.js showQuestBox: a ServiceFlowWindow over the dialog slot, pushed as DFU's PushWindow is) as two boxes of one
// chain - the question's words, then the list picker with each choice's words (ui/guildServiceWindows.js `picker`,
// the training window's own). The picker's Escape is the box closed unanswered: QlAsk asks again ASK_AGAIN_TICKS later,
// so a question is never lost and never answered by a dismissal (PromptMulti.cs:87-88's no-cancel law, kept in reason).
import { tokensToRows } from '../quest/questBridge.js';

/** A message's words on one line for the picker (its rows joined, the centring and blank rows dropped). */
export const choiceLabel = (quest, message) => tokensToRows(message?.getTextTokens?.(-1, quest?.rolls) ?? []).map((r) => String(r.text ?? '').trim()).filter(Boolean).join(' ');

/** The `showChoice` door for a host: `showQuestBox(box)` the host's quest-box mount. The respond is called once - the
 *  index picked, or null when the picker was closed. */
export function questlineChoice(showQuestBox, voice = null) {
  return (quest, message, choices, respond) => {
    let answered = false;
    const once = (i) => { if (answered) return []; answered = true; respond(i); return []; };
    const picker = { picker: choices.map((m) => choiceLabel(quest, m) || '...'), onPick: (i) => once(i), onCancel: () => once(null) };
    if (!message) { showQuestBox(picker); return; }
    const tokens = message.getTextTokens(-1, quest.rolls);   // read once: a second read rolls the variant again
    voice?.popup(quest, tokens);
    showQuestBox({ rows: tokensToRows(tokens), onClick: () => [picker] });
  };
}

/** The ctx members world.js hands createQuestBridge for the questlines (the one-liners QV2-report.md names). */
export function questlineHostDoors({ showQuestBox, questFoeStands = null, claim = null, voice = null }) {
  return { showChoice: questlineChoice(showQuestBox, voice), questFoeStands, questlineClaim: claim };
}
