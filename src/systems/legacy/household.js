// @ts-check
// the bloodline in the world - who of the line stands in the town, in which house, as which resident.
// A member stands only while their save is in one of the family's houses; anyone else is on their own journey.
// Houses are the family's by being one of theirs; the family home is the marked one, else the seat's, else the first.
// A family house holds the line and no one else; a kin struck down dies in the record, never in the town's lives.
// a dead member's house passes to whoever carries the line.
import { CLASS_CAREERS } from '../chargen.js';
import { isAlive, personOf, fullNameOf, isCustomCareer } from './family.js';
import { PERSON_TEXTURES, PERSON_FACE_RECORDS } from '../../characters/mobile/mobilePerson.js';
import { GENDERS } from '../../characters/nameHelper.js';
import { raceArt, FACES_PER_RACE } from '../races.js';

/** A family resident's id, `F<familyId>.<personId>`, never a census id. */
export const familyResId = (familyId, personId) => `F${familyId}.${personId}`;

/** The id read back as `{ familyId, personId }`, or null for any other resident. */
export function familyResOf(id) {
  const m = /^F(.+)\.(\d+)$/.exec(String(id ?? ''));
  return m ? { familyId: m[1], personId: Number(m[2]) } : null;
}

/** One of the line among a town's residents: a member, or a spouse who wed in and keeps their census id. */
export const isFamilyRes = (res) => !!res?.legacy && Number.isInteger(res.legacy.personId);

/** The day a family resident keeps: the homemaker's, home-centred and findable. */
export const FAMILY_JOB = 'homemaker';

/** A family resident's census roll letter, and the slot offset that keeps their day's seed apart. */
export const FAMILY_ROLL = 'f';
export const FAMILY_SLOT_BASE = 9000;

/** Stock careers draw as their class's own sprite, the class enemies' 128 + index. */
export const CLASS_MOBILE_BASE = 128;

/** A house row's key, `<mapId>:<buildingKey>`, which a member's `deedsTaken` names. */
export const houseKeyOf = (h) => `${h?.mapId | 0}:${h?.buildingKey | 0}`;
export const sameHouse = (a, b) => !!a && !!b && houseKeyOf(a) === houseKeyOf(b);

/** Whether a house row's holder is one of the line's dead. */
export const heldByDead = (family, h) => !!personOf(family, h?.by)?.died;

/**
 * The family's houses as the one played holds them now: their own rows replaced by what they hold, every other
 * member's kept. Answers whether anything changed. `taken` are the dead's deeds this member took up.
 * @param {any} family @param {number} personId
 * @param {{ regionIndex:number, mapId:number, buildingKey:number, location?:string, layout?:string }[]} held
 * @param {string[]} [taken]
 */
export function syncHouses(family, personId, held, taken = []) {
  const mine = (held ?? [])
    .filter((h) => (h?.buildingKey | 0) > 0 && (h?.mapId | 0) !== 0)
    .map((h) => ({
      regionIndex: h.regionIndex | 0,
      mapId: h.mapId | 0,
      buildingKey: h.buildingKey | 0,
      location: String(h.location ?? ''),
      ...(typeof h.layout === 'string' && h.layout ? { layout: h.layout } : {}),
      by: personId,
    }));
  const holds = (h) => mine.some((m) => sameHouse(m, h));
  const took = (h) => taken.includes(houseKeyOf(h)) && heldByDead(family, h);
  // The rows keep their places: one sold leaves its place, one bought joins at the end.
  const was = family.houses ?? [];
  const next = [];
  for (const h of was) {
    if (h.by === personId) {
      if (holds(h)) next.push(h);
      else if (Number.isInteger(h.from) && !taken.includes(houseKeyOf(h))) {
        const { from, ...row } = h;
        next.push({ ...row, by: from });
      }
    } else if (!took(h)) {
      next.push(h);
    } else if (holds(h)) {
      next.push({ ...h, by: personId, from: h.by });
    }
  }
  for (const m of mine) if (!next.some((h) => sameHouse(h, m))) next.push(m);
  if (JSON.stringify(next) === JSON.stringify(was)) return false;
  family.houses = next;
  return true;
}

/**
 * The dead's deeds due to `p`: every house of the line's whose holder is dead and which `p`'s save has not taken up.
 * Whoever carries the line takes them. Rows, copied.
 * @param {any} family @param {any} p
 */
export function deedsDue(family, p) {
  if (!family || !p || !isAlive(p)) return [];
  const taken = p.deedsTaken ?? [];
  return (family.houses ?? [])
    .filter((h) => heldByDead(family, h) && !taken.includes(houseKeyOf(h)))
    .map((h) => ({ ...h }));
}

/** The family home: the house the player marked, else the one in the family's seat, else the first; null with none. */
export function familyHome(family) {
  const houses = family?.houses ?? [];
  if (!houses.length) return null;
  return houses.find((h) => sameHouse(h, family.home))
    ?? (family.seat?.loc ? houses.find((h) => h.location === family.seat.loc) : null)
    ?? houses[0];
}

/** Mark a house of the family's as the family home. Answers whether it is one of theirs. */
export function setFamilyHome(family, house) {
  const h = (family?.houses ?? []).find((x) => sameHouse(x, house));
  if (!h) return false;
  family.home = { mapId: h.mapId, buildingKey: h.buildingKey };
  return true;
}

/**
 * Where a member lives: a house of the family's (`lent` false), or the seat town's lent building (`lent` true), or
 * null for the blood's absence: not of the blood, dead, the one played, or on their own journey.
 * @param {any} family @param {any} p
 */
export function homeOf(family, p) {
  if (!family || !p || !isAlive(p) || p.kind !== 'member' || p.id === family.currentId) return null;
  const houses = family.houses ?? [];
  if (p.characterId && p.retired == null) {
    const parked = p.parked ? houses.find((h) => sameHouse(h, p.parked)) : null;
    return parked ? { mapId: parked.mapId, buildingKey: parked.buildingKey, lent: false } : null;
  }
  const home = familyHome(family);
  if (home) return { mapId: home.mapId, buildingKey: home.buildingKey, lent: false };
  const seat = family.seat?.mapId ? family.seat.mapId | 0 : 0;
  return seat ? { mapId: seat, buildingKey: 0, lent: true } : null;
}

/** The members who stand in the world, each with where they live: `[{ person, home }]`. */
export function householdOf(family) {
  return (family?.people ?? []).map((p) => ({ person: p, home: homeOf(family, p) })).filter((x) => !!x.home);
}

/** A climate's tables for a race the town's walkers have no outfit for: the three human tables, by build. */
const outfitRaceOf = (race) => (race === 'Nord' || race === 'Redguard' || race === 'Breton' ? race
  : race === 'Khajiit' || race === 'Argonian' ? 'Redguard' : 'Breton');

/** A small stable hash of a string, so the outfit and the face pick the same every day. */
function hashOf(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * The member as a resident of their town, in the census's own shape so the town's day plans, walkers, rooms and talk
 * carry them, with `legacy` saying whose they are. `home.buildingKey` is the house they live in.
 * @param {any} family @param {any} p @param {{ mapId:number, buildingKey:number }} home
 */
export function residentOf(family, p, home) {
  const sex = p.gender === 'female' ? 'female' : 'male';
  const outfitRace = outfitRaceOf(p.race);
  const pick = hashOf(`${family.id}:${p.id}`);
  const set = PERSON_TEXTURES[outfitRace][sex];
  const variant = pick % set.length;
  const faces = PERSON_FACE_RECORDS[outfitRace][sex];
  const stock = Number.isInteger(p.careerIndex) && p.careerIndex >= 0
    && p.careerIndex < CLASS_CAREERS.length && !isCustomCareer(p);
  return {
    id: familyResId(family.id, p.id),
    town: home.mapId >>> 0,
    slot: FAMILY_SLOT_BASE + p.id,
    roll: FAMILY_ROLL,
    name: fullNameOf(p.given, p.surname),
    gender: sex === 'female' ? GENDERS.Female : GENDERS.Male,
    sex,
    race: p.race,
    variant,
    archive: set[variant],
    face: faces[variant] + ((pick >>> 8) % 24),
    guard: false,
    job: FAMILY_JOB,
    home: home.buildingKey | 0,
    work: null,
    temper: 1,
    social: 0.6,
    pious: 0.4,
    drink: 0.2,
    cls: stock ? CLASS_MOBILE_BASE + p.careerIndex : null,
    level: Math.max(1, p.level | 0),
    faction: 0,
    legacy: { familyId: family.id, personId: p.id },
    // Their own household, never the census house they may be lent.
    household: `F${family.id}`,
    // Their own chargen head in the talk window.
    portrait: { archive: raceArt(p.race, sex).heads, record: Math.max(0, Math.min(FACES_PER_RACE - 1, p.face | 0)) },
    // What they wore at their newest save; none, the town's outfit.
    look: p.look ?? null,
  };
}

// ---- kinship ---------------------------------------------------------------------------------------------------------

const ancestorsOf = (family, p, depth) => {
  const out = new Map();
  let ring = [p];
  for (let d = 1; d <= depth; d++) {
    const next = [];
    for (const x of ring) {
      for (const id of x?.parents ?? []) {
        const q = personOf(family, id);
        if (q && !out.has(q.id)) {
          out.set(q.id, d);
          next.push(q);
        }
      }
    }
    ring = next;
  }
  return out;
};

/**
 * What `other` is to `viewer`: father, mother, son, daughter, brother, sister, grandparent, grandchild, uncle, aunt,
 * nephew, niece, husband, wife, cousin, or kin. The founder's generation, parentless, are siblings of one another;
 * one wed in is the house's kin to everyone but their own spouse and children.
 */
export function kinOf(family, viewer, other, depth = 0) {
  if (!viewer || !other || viewer.id === other.id || depth > 1) return 'kin';
  const m = other.gender === 'female';
  if (viewer.spouse === other.id) return m ? 'wife' : 'husband';
  const up = ancestorsOf(family, viewer, 3);
  const down = ancestorsOf(family, other, 3);
  if (up.get(other.id) === 1) return m ? 'mother' : 'father';
  if (up.get(other.id) === 2) return m ? 'grandmother' : 'grandfather';
  if (down.get(viewer.id) === 1) return m ? 'daughter' : 'son';
  if (down.get(viewer.id) === 2) return m ? 'granddaughter' : 'grandson';
  if ((viewer.kind ?? 'member') !== 'member' || (other.kind ?? 'member') !== 'member') return 'kin';
  const shared = viewer.parents.some((id) => other.parents.includes(id))
    || (!viewer.parents.length && !other.parents.length && viewer.gen === other.gen);
  if (shared) return m ? 'sister' : 'brother';
  if ([...up].some(([id, d]) => d === 1 && kinOf(family, personOf(family, id), other, depth + 1).match(/^(brother|sister)$/))) {
    return m ? 'aunt' : 'uncle';
  }
  if ([...down].some(([id, d]) => d === 1 && kinOf(family, personOf(family, id), viewer, depth + 1).match(/^(brother|sister)$/))) {
    return m ? 'niece' : 'nephew';
  }
  if (other.gen === viewer.gen) return 'cousin';
  return 'kin';
}

/** What `other` is to the one played, as a line: "Your sister." or "One of your house." for kin further out. */
export function kinLine(family, viewer, other) {
  const is = kinOf(family, viewer, other);
  return is === 'kin' ? 'One of your house.' : `Your ${is}.`;
}

/** How a member greets the one played: their word for them, what they are to them, and a line by how the house fares. */
export function kinGreeting(family, viewer, other, { elder = false } = {}) {
  const word = kinOf(family, other, viewer);
  const address = {
    father: 'Father', mother: 'Mother', son: 'my son', daughter: 'my daughter', brother: 'brother', sister: 'sister',
    grandfather: 'Grandfather', grandmother: 'Grandmother', grandson: 'child', granddaughter: 'child', uncle: 'Uncle',
    aunt: 'Aunt', nephew: 'nephew', niece: 'niece', husband: 'my love', wife: 'my love', cousin: 'cousin', kin: 'kin',
  }[word] ?? 'kin';
  const fallen = (family.people ?? []).filter((p) => p.died).length;
  const lines = [
    `"${address[0].toUpperCase()}${address.slice(1)}! You're home."`,
    elder ? '"These old bones are glad of the company."'
      : fallen ? '"We remember the ones we lost. The house goes on because of you."'
        : '"The house is well. Tell me of the road."',
  ];
  return { word, is: kinLine(family, viewer, other), lines };
}
