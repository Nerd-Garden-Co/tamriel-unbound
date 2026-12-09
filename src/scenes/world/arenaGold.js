// WORLD-HOIST: pure helpers hoisted verbatim out of src/scenes/world.js's bootWorld - arenaGold (tools/world-hoist.mjs, WORLD.JS TIDY 2).
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { playerEntity } from '../../characters/playerEntity.js';
import { BANK_REGION_COUNT, createBankAccounts, goldRegion } from '../../systems/banking.js';
import { addGold } from '../../systems/court.js';
import { isFurnishing } from '../../systems/decor/decorFurnish.js';
import { addItem } from '../../systems/inventory.js';
import { ARENA_REGION } from '../../world/arena/arenaCity.js';

  /** ARENA2 / ARENA4b: what stood in a moved house, back where it lives - the owner's own things (furniture among the
   *  furnishings, the rest in the pack), and the catalogue's placed pieces paid back whole into the city's bank account. */
  function arenaGiveOwn(items) { for (const it of items) { if (isFurnishing(it)) (playerEntity.furnishings ??= []).push(it); else addItem(playerEntity.items ??= [], it); } }

  function arenaRefund(gold) {
    playerEntity.bankAccounts ??= createBankAccounts(BANK_REGION_COUNT);
    const a = playerEntity.bankAccounts[goldRegion(playerEntity.bankAccounts, ARENA_REGION)] ?? null;
    if (a) a.accountGold = (Number.isFinite(a.accountGold) ? a.accountGold : 0) + gold; else addGold(playerEntity, gold);
  }

export { arenaGiveOwn, arenaRefund };
