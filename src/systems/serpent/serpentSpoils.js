// @ts-check
// SERPENT1 (Nerd-Garden-Co: "a large scale sea serpent in the ocean"): THE OLD COIL'S HOARD - what one player's share in
// Sethrakul's kill pays, rolled from the relay's receipt. The gate's spoils' and the raid's thanks' twin
// (systems/gate/gateSpoils.js, systems/raidSpoils.js). 
//
// PER PLAYER, AND THE SEED'S OWN. The receipt the relay signs at the kill (net/serpent/serpentReceipt.js `l1`) carries a seed
// (`c`, 32 bits of the relay's CSPRNG) and how it was earned (`x`: 'dealt' - a ship whose guns did their share of the
// harm - or 'stood' - one that held its waters through the fight), and everything here is rolled on `seededRng(c)`
// (systems/wind/wind.js): every crew's hoard is its own. The roll reads the player's world as well as the seed (the level,
// the registered custom pieces), so what was rolled is what is kept - scenes/spoilsPool.js records the pieces themselves.
//
// THE ROLL, with the gate's own makers: gold (SERPENT_SPOILS_GOLD_PER_LEVEL a level, the seed varying it a fifth either
// way - STOOD_GOLD of it for a ship that stood), and for a ship that DEALT, ONE piece Rare or better (Legendary
// SERPENT_SPOILS_LEGENDARY of the time - the sea's wrecks are older than the gate's) and ONE Magic or better laddered at
// SERPENT_SPOILS_SOURCE; for one that STOOD, the Magic-or-better piece alone. Every piece KNOWN, the ladder's last pass
// last of all (LOOT2).
//
// SERPENT-SET (Nerd-Garden-Co: "The serpent boss needs to use the currency from oblivion gate and have its own
// equipment rewards"): THE GATE'S CURRENCY AND THE SERPENT'S OWN SET. Every hoard carries SERPENT_EMBERS Deadlands Embers
// (net/serpent/serpentHoardLaw.js - a ship that dealt and one that stood alike, the gate's own law: an ember a receipt), minted as the
// gate mints them (systems/gate/gateSpoils.js sigilStone) and counted on the kill's row by the account service, so the Broker
// and the insignia take them as a breach's. A ship that DEALT finds a piece of Sethrakul's Coilscale SERPENT_SET_CHANCE
// of the time (systems/aetheric.js rollSerpentSetPiece) - rolled after the ladder's last pass, so every hoard rolled
// before it is what it was for its seed; the ember takes no roll at all.
//
// GIVEN WHEN THE SERVICE SAYS SO (net/serpent/serpentClaims.js onSpoils - the raids' AUDIT RAID R4 law: the account service's
// hoard row is written once a serpent and account, so a second browser or a phone is answered no), straight into the
// pack through a spoils pool of its own keys (SERPENT_SPOILS_KEYS); from the grant until a save holds them the pieces
// ride the device's record, and the crash's door hands them back.
//
// Not a DFU member. Ledger A (SERPENT1).
import { seededRng } from '../wind/wind.js';
import { spoilsBase, sigilStone } from '../gate/gateSpoils.js';   // DROPS1: the Magic-or-better piece is gone - every hoard piece is Rare or better by the table
import { applyRarity, lastPass, socketPass, weaponSocketPass, techniquePass } from '../loot/lootRarity.js';   // GEM1: the sockets' passes; TECH1: the technique pass, a door's last draw
import { bossGems } from '../gems.js';   // GEM2: the Old Coil's gem
import { rollSerpentSetPiece } from '../aetheric.js';   // SERPENT-SET: the Old Coil's own
import { SERPENT_EMBERS } from '../../net/serpent/serpentHoardLaw.js';   // SERPENT-SET: the gate's currency
import { bossCardRoll } from '../bossCards.js';   // CARDS9: Sethrakul's own card, the hoard's last draw
import { rollSunkenSovereign } from '../gilded.js';   // GILDED2: the Sunken Sovereign - a dealer's hoard's very last draw
import { contestRates, clearTiers } from '../loot/dropRates.js';   // DROPS1: the hoard's Legendary odds and its pieces' tiers - the drop-rate table's row

/** Gold a level of the player's, before the seed's variation (0.8 to 1.2 of it) - two thirds of a gate boss's. */
export const SERPENT_SPOILS_GOLD_PER_LEVEL = 160;
/** A ship that stood, not dealt: this share of the gold. */
export const STOOD_GOLD = 0.6;
/** DROPS1: THE OLD COIL'S ROW - a dealer's pieces and the share of hoards that carry a Legendary; a standing ship's own
 *  (fewer pieces, a smaller share). */
export const SERPENT_SPOILS_RATES = contestRates('serpent');
/** The share of a dealer's hoards that carry a Legendary - the table's 8% (was 15% on the first piece and 7.5% more on
 *  the Magic-or-better after it). */
export const SERPENT_SPOILS_LEGENDARY = SERPENT_SPOILS_RATES.legendary;
/** A standing ship's hoard: its pieces and its Legendary share (the old Magic-or-better's 7.5% at the 0.32 factor). */
export const SERPENT_STOOD_RATES = Object.freeze({ pieces: SERPENT_SPOILS_RATES.stoodPieces ?? 1, legendary: SERPENT_SPOILS_RATES.stoodLegendary ?? SERPENT_SPOILS_RATES.legendary });
/** The source the Magic-or-better piece is laddered at: a boss, high on the ladder, a player's even luck. */
export const SERPENT_SPOILS_SOURCE = Object.freeze({ boss: true, tier: 18, luck: 50 });
/** The device's record of a hoard no save holds yet, and the receipts spent - the spoils pool's two keys, the serpent's
 *  own (a serpent's receipts never push a boss's or a town's out of the spent list). */
export const SERPENT_SPOILS_KEYS = Object.freeze({ store: 'serpent1.spoils', day: 'serpent1.spoilsDay' });
/** The hoards the device keeps a crash's record of. */
export const SERPENT_SPOILS_RECORDS_MAX = 16;
/** A serpent's receipt as the pool keys it spent: its day, never a gate's bare day. */
export const serpentSpoilsDay = (d) => `serpent:${d}`;
/** The words - the serpent named off the receipt's boss (net/serpent/serpentLaw.js SERPENT_BOSSES). AUDIT SERPENT B10: the
 *  hoard goes into the pack, and the words say no more than that (never a ship's hold it is not in); B11: the name is the
 *  table's, never written here. */
export const SERPENT_SPOILS_TEXT = Object.freeze({
  granted: (boss) => `${boss.name}'s hoard is yours - it is in your pack.`,
  recovered: 'A sea serpent\'s hoard is in your pack.',
  kept: (name, boss) => `${boss.name}'s hoard waits for ${name || 'the one who fought it'}.`,
});

/** A piece laddered to its tier and known (applyRarity's own fall from Legendary is read back off the item). */
function graded(item, tier, rolls) {
  applyRarity(item, tier, rolls);
  item.isIdentified = true;
  return { item, tier: item.rarity ?? tier };
}

/** SERPENT-SET: the hoard's embers - one stack of SERPENT_EMBERS Deadlands Embers, minted as the gate's (no roll taken). */
export function serpentEmbers() {
  return SERPENT_EMBERS > 0 ? Object.assign(sigilStone(), { stackCount: SERPENT_EMBERS }) : null;
}

/**
 * THE HOARD for one player: `{ gold, pieces: [{ item, tier }], embers, card, gems }` - the laddered pieces first (DROPS1: a
 * dealer's two, a standing ship's one, every one Rare or better, the table's one Legendary draw a hoard among them -
 * clearTiers; online the SERVICE'S `draws` instead, net/spoilsDraws.js; offline `draws` null), SERPENT-SET's Coilscale
 * piece (when one drops) after them, GILDED2's Sunken Sovereign (when it drops) last; `embers` the stack of the gate's
 * currency every hoard carries. The same seed, level, earning and world answer the same hoard.
 * @param {number} seed the receipt's `c` @param {number} level the level it fought at @param {string} earned the receipt's `x`
 * @param {import('../../net/spoilsDraws.js').SpoilsDraws|null} [draws] the service's answer, null for the client's own roll
 */
export function rollSerpentSpoils(seed, level, earned = 'dealt', draws = null) {
  const rolls = seededRng(seed >>> 0);
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  const dealt = earned !== 'stood';
  const gold = Math.round(SERPENT_SPOILS_GOLD_PER_LEVEL * lv * (0.8 + 0.4 * rolls()) * (dealt ? 1 : STOOD_GOLD));
  const pieces = [];
  for (const tier of clearTiers(rolls, dealt ? SERPENT_SPOILS_RATES : SERPENT_STOOD_RATES, draws)) pieces.push(graded(spoilsBase(lv, rolls), tier, rolls));
  lastPass(pieces.map((p) => p.item), rolls);
  // SERPENT-SET: the Old Coil's own set, a dealer's alone - rolled LAST, so every hoard before it is what it was
  const coil = dealt ? rollSerpentSetPiece(rolls, draws ? draws.set : undefined) : null;
  if (coil) pieces.push({ item: coil, tier: coil.rarity });
  // CARDS9 (Tavern-Cards section 32): SETHRAKUL'S OWN CARD - a dealer's alone, one draw more after the set piece's, so
  // every hoard before it is what it was; kept beside the pieces
  const card = dealt ? bossCardRoll('serpent', rolls) : null;
  // GEM1/GEM2: the sockets' passes over the pieces, then the Old Coil's gem -
  // a dealer's alone - LAST of all (after the card), so every hoard before them is what it was for its seed
  socketPass(pieces.map((p) => p.item), rolls);
  weaponSocketPass(pieces.map((p) => p.item), rolls);
  const gems = dealt ? bossGems('serpent', rolls) : [];
  techniquePass(pieces.map((p) => p.item), rolls);   // TECH1: a weapon's technique - after even the Old Coil's gem (law 9); a set piece takes none
  // GILDED2: THE SUNKEN SOVEREIGN - a dealer's alone, one draw more, LAST of all
  // (after even the technique pass), so every hoard before it is what it was for its seed; a static roll, no pass reaches it
  const sovereign = dealt ? rollSunkenSovereign(rolls, draws ? draws.gilded : undefined) : null;
  if (sovereign) pieces.push({ item: sovereign, tier: sovereign.rarity });
  return { gold, pieces, embers: serpentEmbers(), card, gems };
}

/** The hoard as the spoils pool hands it over (scenes/spoilsPool.js's pieces): each item, then (SERPENT-SET) the embers,
 *  then the gold - the gate's own order. The embers wear the gate's glow tier (scenes/spoilsPool.js SIGIL_TIER), which
 *  only the crash's record keeps here: the hoard has no floor. Pure. */
export function serpentSpoilsList(seed, level, earned, draws = null) {
  const s = rollSerpentSpoils(seed, level, earned, draws);
  return [
    ...s.pieces.map((p) => ({ kind: 'item', item: p.item, tier: p.tier })),
    ...(s.card ? [{ kind: 'item', item: s.card, tier: 'aetheric' }] : []),   // CARDS9: the Old Coil's card, after the pieces
    ...s.gems.map((g) => ({ kind: 'item', item: g, tier: 'common' })),   // GEM2: the Old Coil's gem, after the card
    ...(s.embers ? [{ kind: 'item', item: s.embers, tier: 'artifact' }] : []),
    { kind: 'gold', gold: s.gold, tier: 'common' },
  ];
}
