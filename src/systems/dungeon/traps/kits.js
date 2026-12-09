// Dungeon Traps 1.2.1 (GoatBoy-11) - what each kind IS, gathered off the twelve sources' Trap overrides in one
// table: the trigger's name and look, whether it can hide, the skill a steal-mode disarm rolls against, the square
// that sets it off, and what the placement law must find at a spot before the kind may be drawn there. The law,
// the settings tab, the interact words and `vendor/dungeon-traps/rw-palette.json` all read this one table.
import { KIND, KIND_NAMES, KIND_COUNT } from './rules.js';
import { PLATE_SIZE } from './floor.js';
import { CRUSHER_SIZE } from './fits.js';
import { KIND_SECTIONS } from './settings.js';

export const PLATE_DESCRIPTION = 'A flagstone sits a little loose in the floor.';
/** Skills a disarm rolls against (DFCareer.Skills by name; the host maps them to the player's book). */
export const LOCKPICKING = 'Lockpicking', PICKPOCKET = 'Pickpocket', MYSTICISM = 'Mysticism';

/**
 * `fit` names the geometry the placement law must have found (place.js fills it): `plate` needs only the floor the
 * site already passed, so it always fits; `null` kinds are never drawn at a site (boulders, ceilings, closing
 * walls, chests and doors have their own passes).
 */
const KITS = [
  { kind: KIND.Spikes, trigger: 'spike trap', description: 'Small round holes pock the floor here.', fit: 'plate' },
  { kind: KIND.Arrows, fit: 'shoot' },
  { kind: KIND.Blade, hideable: false, fit: 'swing' },
  { kind: KIND.Crusher, description: 'A wide flagstone, its edges a little too clean.', size: CRUSHER_SIZE, fit: 'crush' },
  { kind: KIND.Boulder, trigger: 'trip wire', disarmSkill: PICKPOCKET, fit: null, pass: 'runs' },
  { kind: KIND.Rockfall, description: 'A flagstone sits loose in the floor. Cracks run across the ceiling above it.', fit: 'rockfall' },
  { kind: KIND.Log, description: 'A flagstone sits loose in the floor. Above, a heavy log hangs on chains, pulled back to the ceiling.', fit: 'log' },
  { kind: KIND.Glyph, trigger: 'glowing glyph', disarmSkill: MYSTICISM, fit: 'plate', spelled: true },
  { kind: KIND.Gas, trigger: 'vent', description: 'An iron vent is set into the floor. Something hisses faintly beneath it.', size: 1.2, fit: 'plate' },
  { kind: KIND.SquareCeiling, hideable: false, fit: null, pass: 'rooms' },
  { kind: KIND.RectCeiling, hideable: false, fit: null, pass: 'rooms' },
  { kind: KIND.BearTrap, trigger: 'bear trap', description: 'Toothed iron jaws lie open on the floor, half hidden in the grime.', disarmedDescription: 'A bear trap, its jaws shut.', size: 0.75, fit: 'plate' },
  { kind: KIND.Dart, description: 'A flagstone sits a little loose in the floor. A tiny hole is bored into a nearby wall.', fit: 'shoot' },
  { kind: KIND.Alarm, trigger: 'alarm plate', description: 'A flagstone sits a little loose in the floor. A thin chain runs from it into a crack in the wall.', fit: 'plate' },
  { kind: KIND.Net, trigger: 'trip wire', description: 'A thin wire is stretched low across the floor. High above, something bundled hangs in the dark.', droppedDescription: 'A heavy net lies tangled on the floor.', disarmSkill: PICKPOCKET, fit: 'net' },
  { kind: KIND.FlameJet, description: 'A flagstone sits a little loose in the floor. The wall beside it is scorched black around an iron nozzle.', fit: 'flame' },
  { kind: KIND.SpearWall, description: 'A flagstone sits a little loose in the floor. Three dark holes are bored into the wall beside it.', fit: 'spear' },
  { kind: KIND.Chest, trigger: 'trapped chest', description: 'A sturdy chest, bound in iron.', fit: null, pass: 'chests' },
  { kind: KIND.ClosingWalls, hideable: false, fit: null, pass: 'rooms' },
  { kind: KIND.TrappedDoor, trigger: 'door trap', description: 'A hair-thin wire runs from the edge of this door into the frame.', fit: null, pass: 'doors' },
];

/** The kit of a kind, every field filled from the base class's defaults. */
export const KIT = Object.freeze(KITS.map((k) => Object.freeze({
  kind: k.kind,
  name: KIND_NAMES[k.kind],
  section: KIND_SECTIONS[k.kind],
  trigger: k.trigger ?? 'pressure plate',
  description: k.description ?? PLATE_DESCRIPTION,
  disarmedDescription: k.disarmedDescription ?? null,
  droppedDescription: k.droppedDescription ?? null,
  hideable: k.hideable !== false,
  disarmSkill: k.disarmSkill ?? LOCKPICKING,
  size: k.size ?? PLATE_SIZE,
  fit: k.fit ?? null,
  pass: k.pass ?? 'sites',
  spelled: k.spelled === true,
})));

export const kitOf = (kind) => KIT[kind] ?? null;
/** The kinds a site-by-site pass may draw (the four other passes own the rest). */
export const SITE_KINDS = Object.freeze(KIT.filter((k) => k.pass === 'sites').map((k) => k.kind));

/** Mimic.cs: a chest that is a mimic, is plain, or is rigged - the three names its words turn on. */
export const CHEST_OUTCOME = Object.freeze({ Gas: 0, Fire: 1, Mimicry: 2, Plain: 3 });
export const CHEST_OUTCOME_NAMES = Object.freeze(['gas', 'fire', 'mimic', 'plain']);
/** ChestTrap.TriggerName / Description turn on the outcome and on whether it has been noticed. */
export function chestWords(outcome, detected) {
  const trigger = outcome === CHEST_OUTCOME.Mimicry ? 'mimic' : 'trapped chest';
  if (!detected || outcome === CHEST_OUTCOME.Plain) return { trigger, description: 'A sturdy chest, bound in iron.' };
  return { trigger, description: outcome === CHEST_OUTCOME.Mimicry
    ? "The chest's lid twitches. Something inside it is breathing."
    : 'A fine wire runs from the lid into the lock: the chest is trapped.' };
}
/** ChestTrap.Hideable: a plain chest has nothing to notice. */
export const chestHideable = (outcome) => outcome !== CHEST_OUTCOME.Plain;

if (KIT.length !== KIND_COUNT) throw new Error(`dungeon traps: ${KIT.length} kits for ${KIND_COUNT} kinds`);
