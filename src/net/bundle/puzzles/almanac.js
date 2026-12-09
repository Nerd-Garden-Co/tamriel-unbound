// @ts-check
// BUNDLE-P1 (bundle 05 primitives, supported inference: The Firmament): A Breton Almanac of the Heavens - the twelve
// months, the constellation of each, and the Guardian each charge answers to; the Serpent has no season and
// threatens the charges. net/firmament/firmamentTree.js carries the same names as a power tree, not a calendar.
export const MONTHS = Object.freeze(['Morning Star', "Sun's Dawn", 'First Seed', "Rain's Hand", 'Second Seed', 'Midyear', "Sun's Height", 'Last Seed', 'Hearthfire', 'Frostfall', "Sun's Dusk", 'Evening Star']);
export const GUARDIANS = Object.freeze(['warrior', 'mage', 'thief']);
/** @type {readonly { id: string, name: string, month: number, guardian: string }[]} month = 0-based */
export const CONSTELLATIONS = Object.freeze([
  { id: 'ritual', name: 'The Ritual', month: 0, guardian: 'mage' },
  { id: 'lover', name: 'The Lover', month: 1, guardian: 'thief' },
  { id: 'lord', name: 'The Lord', month: 2, guardian: 'warrior' },
  { id: 'mage', name: 'The Mage', month: 3, guardian: 'mage' },
  { id: 'shadow', name: 'The Shadow', month: 4, guardian: 'thief' },
  { id: 'steed', name: 'The Steed', month: 5, guardian: 'warrior' },
  { id: 'apprentice', name: 'The Apprentice', month: 6, guardian: 'mage' },
  { id: 'warrior', name: 'The Warrior', month: 7, guardian: 'warrior' },
  { id: 'lady', name: 'The Lady', month: 8, guardian: 'warrior' },
  { id: 'tower', name: 'The Tower', month: 9, guardian: 'thief' },
  { id: 'atronach', name: 'The Atronach', month: 10, guardian: 'mage' },
  { id: 'thief', name: 'The Thief', month: 11, guardian: 'thief' },
].map((c) => Object.freeze(c)));
export const SERPENT = Object.freeze({ id: 'serpent', name: 'The Serpent', month: -1, guardian: null });
/** The nine charges: every constellation that is not a Guardian. */
export const CHARGES = Object.freeze(CONSTELLATIONS.filter((c) => !GUARDIANS.includes(c.id)));
/** @param {number} month 0-based */
export const constellationOfMonth = (month) => CONSTELLATIONS.find((c) => c.month === month) ?? null;
/** @param {string} id */
export const constellationById = (id) => CONSTELLATIONS.find((c) => c.id === id) ?? (id === SERPENT.id ? SERPENT : null);
/** The Guardian a month's stone answers to (a Guardian's own month is its own). @param {number} month */
export const guardianOfMonth = (month) => constellationOfMonth(month)?.guardian ?? null;
/** The months under one Guardian, in calendar order. @param {string} guardian */
export const monthsOf = (guardian) => CONSTELLATIONS.filter((c) => c.guardian === guardian).map((c) => c.month);
