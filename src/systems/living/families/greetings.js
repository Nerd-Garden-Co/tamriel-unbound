// @ts-check
// HOW A RESIDENT GREETS (Families of Daggerfall, CustomTalkManager::GetGreeting [IL_a570..IL_a5fe] and the
// three tables Text/*.csv). Each person keeps ONE band of the four for good - the hash of their display name modulo
// the bands, plus one - and every talk opens with a line of that band drawn afresh; the same band answers "family"
// (FamilyMatters) and the player's own openers (PlayerSays). The talk window's text speed follows the band. DEVIATION,
// recorded: the mod's GenerateUniqueHash is its own 17/31 string hash - the port hashes with FNV-1a 32, both trees.
import { fnv1a } from '../../../formats/fnv1a.js';

const UTF8 = new TextEncoder();
const fnv1a32 = (s) => fnv1a(UTF8.encode(String(s))) >>> 0;

export const TABLES = Object.freeze(['GreetingsAndSalutations', 'FamilyMatters', 'PlayerSays']);
export const STRANGER_LINE = 'Hello, stranger.';
/** The window's text speed by band [IL_81c6..IL_81f1]: bands 1 and 2 at 0.7, 3 and 4 at 1.0 - the mod's own reading. */
export const BAND_TEXT_SPEED = Object.freeze({ 1: 0.7, 2: 0.7, 3: 1.0, 4: 1.0 });

/** A table's bands: `Key,Value` rows, each value a list of lines split on `[/record]` - the mod's own grammar. */
export function parseBands(csv) {
  /** @type {Record<string, string[]>} */
  const bands = {};
  for (const line of String(csv ?? '').split(/\r?\n/)) {
    const m = /^(\d+),(.*)$/.exec(line);
    if (!m) continue;
    bands[m[1]] = m[2].split('[/record]').map((s) => s.trim()).filter(Boolean);
  }
  return bands;
}
/** The band a person keeps: |hash(displayName)| mod the bands, plus one; a table with no bands answers 0. */
export function greetingBand(displayName, bandCount) {
  if (!Number.isSafeInteger(bandCount) || bandCount <= 0) return 0;
  return (fnv1a32(String(displayName ?? '')) % bandCount) + 1;
}
/** A line of a band: the roll (0..1) picks among its lines; a missing band or an empty one answers the stranger's line. */
export function greetingLine(bands, band, roll = 0) {
  const lines = bands?.[String(band)];
  if (!Array.isArray(lines) || !lines.length) return STRANGER_LINE;
  const r = Math.min(Math.max(Number(roll) || 0, 0), 1 - Number.EPSILON);
  return lines[Math.floor(r * lines.length)];
}
/** The talk's opening for a resident: their band, the greeting, the family answer and the player's openers. */
export function residentTalk({ displayName, tables, rolls = { greeting: 0, family: 0, says: 0 } }) {
  const greetings = tables?.GreetingsAndSalutations ?? {};
  const band = greetingBand(displayName, Object.keys(greetings).length);
  return {
    band, textSpeed: BAND_TEXT_SPEED[band] ?? 1.0,
    greeting: greetingLine(greetings, band, rolls.greeting),
    family: greetingLine(tables?.FamilyMatters ?? {}, band, rolls.family),
    says: greetingLine(tables?.PlayerSays ?? {}, band, rolls.says),
  };
}
