// @ts-check
// MB-U: Map Hours 1.2.3 (Arshvir Goraya), from its IL (vendor/map-hours/il): the town map's building
// tooltips carry the hours a building keeps, whether it is open, and how good a shop it is - per building type, as the
// mod's own settings switch them. The text is the mod's, character for character; the hours and the open/unlocked
// answers are the port's own laws (buildingLocks.js), as the mod reads DFU's.

import { modSetting } from './modSettings.js';
import { OPEN_HOURS, CLOSE_HOURS, isBuildingOpen } from './buildingLocks.js';
import { BUILDING_TYPES } from '../world/buildingNames.js';

export const VENDOR = 'map-hours';
export const mapHoursOn = () => modSetting(VENDOR, 'Enabled') === true;

export const OPEN_TEXT = '(OPEN)';
export const CLOSED_TEXT = '(CLOSED)';
export const QUALITY_WORDS = Object.freeze(['(Rusty)', '(Sturdy)', '(Practical)', '(Appointed)', '(Soothing)']);

/** The mod's per-type sections are named as DFLocation.BuildingTypes names them (`BuildingType.ToString()`). */
export const TYPE_NAMES = Object.freeze(Object.fromEntries(Object.entries(BUILDING_TYPES).filter(([, v]) => v >= 0 && v <= 23).map(([k, v]) => [v, k])));

/** GetShopQualityNumber (IL_0809): the five bands over a building's quality. */
export function qualityBand(quality) {
  const q = Number(quality) || 0;
  if (q <= 3) return 1;
  if (q <= 7) return 2;
  if (q <= 13) return 3;
  if (q <= 17) return 4;
  return 5;
}

/** GetShopQualityText (IL_083a): a band past the four named ones reads Soothing. */
export const qualityWord = (band) => QUALITY_WORDS[Math.min(Math.max(band, 1), 5) - 1];

/** ConvertTime (IL_0dcc): an hour past 23 is midnight; "hh:mm tt" or "HH:mm". */
export function convertTime(hour, twelveHour = false) {
  let h = Number.isInteger(hour) ? hour : 0;
  if (h >= 24) h = 0;
  if (!twelveHour) return `${String(h).padStart(2, '0')}:00`;
  const tt = h < 12 ? 'AM' : 'PM';
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${String(hh).padStart(2, '0')}:00 ${tt}`;
}

const SETTING_KEYS = Object.freeze([
  'Use12HourTimeFormatting', 'OpenIfUnlocked', 'ShowHoursAndOpenClosedInSameLine', 'HoursBeforeOpenClosed',
  'ShowQualityNextToBuildingName', 'QualityNumberBeforeQualityText', 'DontShowHoursForAlwaysAccessible',
  'DontShowOpenClosedForAlwaysAccessible', 'RevealUndiscoveredBuildings',
]);
const TYPE_KEYS = Object.freeze(['ShowHours', 'ShowOpenClosed', 'ShowQualityNumber', 'ShowQualityText']);

/** @typedef {{ ShowHours: boolean, ShowOpenClosed: boolean, ShowQualityNumber: boolean, ShowQualityText: boolean }} MapHoursTypeFlags */
/** @typedef {{ Use12HourTimeFormatting: boolean, OpenIfUnlocked: boolean, ShowHoursAndOpenClosedInSameLine: boolean,
 *   HoursBeforeOpenClosed: boolean, ShowQualityNextToBuildingName: boolean, QualityNumberBeforeQualityText: boolean,
 *   DontShowHoursForAlwaysAccessible: boolean, DontShowOpenClosedForAlwaysAccessible: boolean,
 *   RevealUndiscoveredBuildings: boolean, types: Record<string, MapHoursTypeFlags> }} MapHoursSettings */

/** The mod's settings as the law reads them: the ToolTips section, and a per-type section by the type's name.
 *  @returns {MapHoursSettings} */
export function readMapHoursSettings(read = modSetting) {
  const tips = Object.fromEntries(SETTING_KEYS.map((k) => [k, read(VENDOR, `ToolTips.${k}`) === true]));
  const types = {};
  for (const name of Object.values(TYPE_NAMES)) types[name] = Object.fromEntries(TYPE_KEYS.map((k) => [k, read(VENDOR, `${name}.${k}`) === true]));
  return /** @type {MapHoursSettings} */ (Object.freeze({ ...tips, types: Object.freeze(types) }));
}

const typeFlags = (s, type) => s.types?.[TYPE_NAMES[type]] ?? { ShowHours: false, ShowOpenClosed: false, ShowQualityNumber: false, ShowQualityText: false };
const open = (type) => (type >= 0 && type < OPEN_HOURS.length ? OPEN_HOURS[type] : 0);
const close = (type) => (type >= 0 && type < CLOSE_HOURS.length ? CLOSE_HOURS[type] : 0);
const hoursInt = (h) => (h >= 24 ? 0 : h);

/**
 * The building's facts, as the hosts hand them: `buildingType`, `quality`, `factionId`'s hall access, whether the
 * player holds it unlocked (BuildingIsUnlocked), whether its plate is the town's dungeon, and the clock's hour.
 * @typedef {{ buildingType: number, quality?: number, hallAnytime?: boolean, unlocked?: boolean, isDungeonPlate?: boolean, hour?: number, holidayId?: number }} BuildingFacts
 */

/** IsBuildingAlwaysAccessible (IL_08bc). */
export function alwaysAccessible(b) {
  if (b.hallAnytime) return true;
  if (b.isDungeonPlate) return true;
  return hoursInt(open(b.buildingType)) === hoursInt(close(b.buildingType));
}

/** GetBuildingHours (IL_0cb0): House2 (18) shows a full day as the mod writes it, "(00:00 - 00:00)". */
export function buildingHoursText(b, s) {
  const type = b.buildingType;
  if (!typeFlags(s, type).ShowHours) return '';
  const house2 = type === BUILDING_TYPES.House2;
  if (s.DontShowHoursForAlwaysAccessible && !house2 && alwaysAccessible(b)) return '';
  const [o, c] = house2 ? [0, 25] : [hoursInt(open(type)), hoursInt(close(type))];
  return `(${convertTime(o, s.Use12HourTimeFormatting)} - ${convertTime(c, s.Use12HourTimeFormatting)})`;
}

/** GetBuildingOpenClosedText (IL_0c10): unlocked-to-you counts as open where OpenIfUnlocked says so. */
export function openClosedText(b, s) {
  if (!typeFlags(s, b.buildingType).ShowOpenClosed) return '';
  if (s.DontShowOpenClosedForAlwaysAccessible && alwaysAccessible(b)) return '';
  if (s.OpenIfUnlocked) {
    const locked = b.isDungeonPlate ? false : b.unlocked !== true;
    return locked ? CLOSED_TEXT : OPEN_TEXT;
  }
  return isBuildingOpen(b.buildingType, b.hour ?? 12, { holidayId: b.holidayId ?? -1 }) ? OPEN_TEXT : CLOSED_TEXT;
}

/** GetBuildingQualityText (IL_0774): the band's number and word, each behind its own switch.
 *  @returns {[string, string]} */
export function qualityParts(b, s) {
  const f = typeFlags(s, b.buildingType);
  if (!f.ShowQualityNumber && !f.ShowQualityText) return ['', ''];
  const band = qualityBand(b.quality ?? 0);
  return [f.ShowQualityNumber ? `(${band})` : '', f.ShowQualityText ? qualityWord(band) : ''];
}

/** GetQualityText (IL_0694). */
export function qualityText([num, word], s) {
  if (!num && !word) return '';
  const [first, second] = s.QualityNumberBeforeQualityText ? [num, word] : [word, num];
  let t = first;
  if (second) t += (first ? ' ' : '') + second;
  return t;
}

/** IsBuildingSupported (IL_0e28). */
export function buildingSupported(type, s) {
  const f = typeFlags(s, type);
  return f.ShowHours || f.ShowOpenClosed || f.ShowQualityNumber || f.ShowQualityText;
}

/**
 * GetStoredToolTipText (IL_04ac): what the mod appends to a plate's name - the quality beside the name or under it, the
 * hours and the open/closed word in the order and on the lines the switches say. A plate the mod cannot speak of gets ''.
 * @param {BuildingFacts} b @param {MapHoursSettings} s
 */
export function mapHoursText(b, s) {
  if (!buildingSupported(b.buildingType, s)) return '';
  const hours = buildingHoursText(b, s);
  const oc = openClosedText(b, s);
  const quality = qualityText(qualityParts(b, s), s);
  if (!hours && !oc && !quality) return '';
  let text = '';
  if (quality && s.ShowQualityNextToBuildingName) text += ` ${quality}`;
  const [a, z] = s.HoursBeforeOpenClosed ? [hours, oc] : [oc, hours];
  if (a) {
    text += `\n${a}`;
    if (z) text += s.ShowHoursAndOpenClosedInSameLine ? ` ${z}` : `\n${z}`;
  } else if (z) text += `\n${z}`;
  if (quality && !s.ShowQualityNextToBuildingName) text += `\n${quality}`;
  return text;
}
