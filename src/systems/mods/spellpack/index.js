// TUO SPELLPACK — THE DOOR. One import brings the whole pack's seams up.
//
// Two of them register themselves at import (the cost rule and the recoil); this file
// adds the two things a host has to ask for on purpose:
//
//   inscribe(entity)      put the pack in a caster's spellbook (entity.spells)
//   vendorStock()         the records a mages-guild vendor may offer
//
// THE INSCRIBE IS IDEMPOTENT BY NAME. A reload that re-runs it must not double the
// book, so a record already present is left alone - the same test the spellbook's own
// delete uses (`name`). `custom: true` and `index: -1` are the shape
// combat/duelCombat.js already mints for a spell the game did not ship with; the
// book's own save path (classicSave.js) stores such a record whole.
import './spellpackCost.js';
import './spellpackStun.js';
import { SPELLPACK_SPELLS, SPELLPACK_BY_NAME, FINISHERS, isFinisher } from './spellpackLaw.js';

export * from './spellpackLaw.js';
export * from './spellpackCost.js';
export * from './spellpackStun.js';

/** Put every pack spell in a caster's book. Answers how many were NEW. */
export function inscribe(entity, { only = null } = {}) {
  if (!entity) return 0;
  entity.spells = entity.spells ?? [];
  const want = only ? SPELLPACK_SPELLS.filter((s) => only.includes(s.name)) : SPELLPACK_SPELLS;
  let added = 0;
  for (const rec of want) {
    if (entity.spells.some((s) => s?.name === rec.name)) continue;
    entity.spells.push({ ...rec, custom: true, index: -1 });
    added++;
  }
  return added;
}

/** Take the pack back out of a caster's book. Answers how many were removed. */
export function uninscribe(entity) {
  if (!entity || !Array.isArray(entity.spells)) return 0;
  const before = entity.spells.length;
  entity.spells = entity.spells.filter((s) => !SPELLPACK_BY_NAME.has(s?.name));
  return before - entity.spells.length;
}

/** What a vendor may offer: the buffs always, the finishers only to a caster who can pay for one. */
export function vendorStock(entity) {
  const max = Number(entity?.maxMagicka);
  const canPay = Number.isFinite(max) && max > 0;
  return SPELLPACK_SPELLS.filter((s) => s.tier === 'buff' || canPay);
}

/** The one test the pack's own pins use: are the three seams up? */
export function spellpackReady() {
  return FINISHERS.length > 0 && SPELLPACK_SPELLS.length === SPELLPACK_BY_NAME.size;
}

export { SPELLPACK_SPELLS, SPELLPACK_BY_NAME, FINISHERS, isFinisher };
