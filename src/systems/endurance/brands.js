// @ts-check
// ER-3 (design "Brands and forgery"): a brand is ownership and line mark in one, hot or freeze; thieves alter brands;
// a Vet reads an altered brand with skill; a blood test settles any dispute. Forged pedigree certificates are a
// craftable item for a Forgery skill, a tested foal exposes them, and the registry posts a bounty. The crime loop
// belongs to the existing justice systems; this law says what a brand and a certificate are and who sees through them.
import { tune } from './specTunables.js';
import { stream } from './seedStream.js';

export const BRAND_METHODS = Object.freeze(['hot', 'freeze']);

/** A brand as applied. @param {{ owner: string, line: string|null, method?: string }} b */
export const brand = (b) => Object.freeze({ owner: b.owner, line: b.line ?? null, method: BRAND_METHODS.includes(b.method ?? '') ? b.method : 'hot', altered: false, trueOwner: b.owner, tell: 0 });

/**
 * A thief's alteration: the owner mark changed, the true owner kept underneath; the tell starts at ALTER_TELL and
 * shrinks TELL_PER_PT a point of the thief's skill over ALTER_SKILL.
 * @param {ReturnType<typeof brand>} b
 */
export function alterBrand(b, newOwner, thiefSkill) {
  const over = (thiefSkill ?? 0) - tune('endurance.brand.ALTER_SKILL');
  const tell = over < 0 ? 1 : Math.max(0, tune('endurance.brand.ALTER_TELL') - over * tune('endurance.brand.TELL_PER_PT'));
  return Object.freeze({ ...b, owner: newOwner, altered: true, tell });
}

/** A Vet reads the brand: at READ_SKILL a draw under the tell (off the horse) finds the alteration; a blood test always finds the true owner. @param {ReturnType<typeof brand>} b */
export function readBrand(b, horseId, { veterinary = 0, bloodTest = false } = {}) {
  if (!b.altered) return { altered: false, owner: b.owner, how: null };
  if (bloodTest) return { altered: true, owner: b.trueOwner, how: 'blood-test' };
  if (veterinary >= tune('endurance.brand.READ_SKILL') && stream(horseId, 'brand')() < b.tell) return { altered: true, owner: b.trueOwner, how: 'vet' };
  return { altered: false, owner: b.owner, how: null };
}

/**
 * A forged certificate: the certificate with the lines or the spec the forger wants, its tell 1 - TELL_PER_PT a point
 * of Forgery over SKILL (plain under the skill).
 * @param {{ registry: string|null, horse: string, name: string, at: number, lines: any, archetype: string|null, spec: string|null, flagged: boolean, forged: boolean }} cert
 */
export function forgeCertificate(cert, edits, forgery) {
  const over = (forgery ?? 0) - tune('endurance.forge.SKILL');
  const tell = over < 0 ? 1 : Math.max(0, 1 - over * tune('endurance.forge.TELL_PER_PT'));
  return Object.freeze({ ...cert, ...edits, forged: true, tell });
}

/** A tested foal exposes a forged certificate (the blood says the lines); a registry reads one against its tell. @param {ReturnType<typeof forgeCertificate>|{ forged: boolean, tell?: number, horse: string }} cert */
export function certificateExposed(cert, { foalTested = false, registryRead = false } = {}) {
  if (!cert.forged) return { exposed: false, how: null, bounty: 0 };
  if (foalTested) return { exposed: true, how: 'blood-test', bounty: tune('endurance.forge.BOUNTY_GOLD') };
  if (registryRead && stream(cert.horse, 'certificate')() < (cert.tell ?? 1)) return { exposed: true, how: 'registry', bounty: tune('endurance.forge.BOUNTY_GOLD') };
  return { exposed: false, how: null, bounty: 0 };
}
