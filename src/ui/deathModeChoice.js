// The death question, put by the chargen door after the leveling question: Classic or IronMan, answered once and never changed.
// Classic is first, so the cursor starts on it and a question torn down unanswered answers it: the default.
import { LevelingChoiceScreen } from './levelingChoice.js';
import { isOnlinePage } from '../systems/online/onlineLane.js';
import {
  deathModeOptions, normalizeDeathMode, DEATH_MODE_TEXT, DEATH_MODE_FACE, DEATH_MODE_TAGS,
} from '../systems/deathModes.js';

/** The question, answering `onAnswer(mode)` once. Whatever id arrives is normalized, so the caller only ever hears a mode.
 *  @param {(mode: string) => void} onAnswer @param {{ online?: boolean }} [opts] */
export const deathModeScreen = (onAnswer, { online = isOnlinePage() } = {}) => new LevelingChoiceScreen(
  (id) => onAnswer(normalizeDeathMode(id)),
  { options: deathModeOptions({ online }), text: DEATH_MODE_TEXT, faceText: DEATH_MODE_FACE, faceTags: DEATH_MODE_TAGS },
);
