// @ts-check
// CRAFT-C6: THE MAKER WINDOW, DRESSED - the slot board's rows and the candidates' chips by grade, the stations' and
// finishes' rows, the preview's stat list beside the found ceiling, the result card in its rung's colour (the ladder's
// own, net/craft/tables/craft_ladder.json), the heat reused from profStationStyle.js's bar. The same kit tones
// (enhancedFrame.js FRAME_TONES), appended to PROF_CSS (ui/enhanced/enhancedPlusStyle.js) after PROF_STATION_CSS, as the
// stations' sheet is; the professions' pages open on either skin through the enhanced pause (ui/pauseDoor.js), so one
// sheet serves both.
import { FONT_DATA_STACK } from '../serifFonts.js';
import { FRAME_TONES as T } from '../enhanced/enhancedFrame.js';
import { LADDER_ORDER, ladderTier } from '../../net/craft/ladder.js';

const GRADE_INK = ['#9a9387', '#d8cfae', '#a9d8a0', '#e8c46a', '#f0e6ff'];
const rungRules = LADDER_ORDER.map((id) => `.maker-result.rung-${id} { border-color: ${ladderTier(id)?.colour ?? '#7d7460'}; } .maker-result.rung-${id} .maker-resultline { color: ${ladderTier(id)?.colour ?? '#efe0b8'}; }`).join('\n');

export const PROF_MAKER_CSS = `/* ── CRAFT-C6: the maker window ── */
.maker-window { display: flex; flex-direction: column; gap: 6px; padding: 6px; font-family: ${FONT_DATA_STACK}; -webkit-font-smoothing: antialiased; }
.maker-window .maker-head { color: #efe0b8; margin-top: 4px; letter-spacing: 0.5px; }
.maker-toggle { margin: 2px 4px; }
.maker-patterns, .maker-stations, .maker-finishes { display: flex; flex-wrap: wrap; gap: 4px; }
.maker-pattern.locked { opacity: 0.45; color: #9a9387; }
.maker-pattern.shut { color: #b0a890; }
.maker-slot { display: grid; grid-template-columns: minmax(120px, 1fr) minmax(120px, 2fr) auto; gap: 4px 8px; align-items: center; padding: 4px 6px;
  border: 1px solid ${T.stoneLo}; box-shadow: 0 0 0 1px ${T.outline}; background: rgba(5,6,8,0.35); }
.maker-slot.empty { border-style: dashed; }
.maker-slot.optional .maker-slothead::after { content: ' (optional)'; color: #9a9387; }
.maker-slot.filled { border-color: ${T.brass}; }
.maker-slothead { color: #efe0b8; }
.maker-slotnow { color: #d8cfae; }
.maker-cands { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 4px; }
.maker-cand { padding: 1px 6px; border: 1px solid ${T.stoneMid}; background: rgba(10,12,17,0.9); color: #d8cfae; cursor: grab; }
.maker-cand.on { border-color: ${T.brassHi}; box-shadow: 0 0 6px 1px rgba(243,207,134,0.6); }
.maker-cand.short { opacity: 0.5; }
.maker-cand.maker-found { border-style: double; }
${GRADE_INK.map((ink, g) => `.maker-cand.grade-${g} { color: ${ink}; }`).join('\n')}
.maker-stationline, .maker-assembly, .maker-odds, .maker-depth { margin: 2px 0; }
.maker-feerow { display: flex; gap: 4px; align-items: center; }
.maker-fee { width: 6em; font-family: ${FONT_DATA_STACK}; background: rgba(5,6,8,0.6); color: #efe0b8; border: 1px solid ${T.stoneMid}; }
.maker-build.shut { opacity: 0.5; }
.maker-stats { list-style: none; margin: 2px 0; padding: 0 0 0 4px; columns: 2; column-gap: 12px; }
.maker-stat.up { color: #a9d8a0; }
.maker-stat.down { color: #e0875a; }
.maker-refusal { color: #e0875a; }
.maker-heat { display: flex; flex-direction: column; gap: 4px; }
.maker-reading { color: #efe0b8; }
.maker-dice { color: ${T.brassHi}; }
.maker-result { border: 2px solid #7d7460; box-shadow: 0 0 0 1px ${T.outline}, inset 0 0 12px rgba(5,6,8,0.5); padding: 6px; margin: 2px 0; }
.maker-result.maker-burned { border-color: #8a4a3a; }
.maker-result.maker-cold { border-color: #8fc9de; }
.maker-resultline { color: #efe0b8; margin: 0 0 4px; }
${rungRules}
.maker-book { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
.maker-page.mine { border-color: ${T.brassHi}; }
.maker-usepane { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
.maker-substituted { color: #e8c46a; margin: 0; }
.maker-word { margin-top: 4px; }
@media (max-width: 600px) { .maker-slot { grid-template-columns: 1fr; } .maker-stats { columns: 1; } }`;
