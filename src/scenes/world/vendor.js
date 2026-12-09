// WORLD-HOIST: pure helpers hoisted verbatim out of src/scenes/world.js's bootWorld - vendor (tools/world-hoist.mjs, WORLD.JS TIDY 2).
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { accountRefusalText } from '../../net/accountClient.js';
import { isEnchanted } from '../../systems/inventory.js';
import { itemStatRows } from '../../systems/item/itemInfo.js';
import { magicPowersLines } from '../../systems/item/itemPowers.js';
import { lootRarityOn, rarityLines } from '../../systems/loot/lootRarity.js';
import { itemIsIdentified } from '../../systems/tradeModes.js';
import { t } from '../../systems/textManager.js';

  /** A trader's piece LOOKED AT - `{ rows, magic }`: the look panel's own stat rows (systems/item/itemInfo.js itemStatRows -
   *  damage, armour, hands, material, condition, weight), and its magic as the trade window says it (its tier with its
   *  affixes and set, and an enchanted piece's powers - or "powers unknown" unidentified). Null for no piece. */
  const vendorItemStats = (it) => {
    if (!it || typeof it !== 'object') return null;
    let rows = [], magic = [];
    try { rows = itemStatRows(it).map((r) => (r.label ? `${r.label}: ${r.text}` : r.text)); } catch { rows = []; }
    try { magic = rarityLines(it, { sigil: true, set: true, lore: false }); } catch { magic = []; }
    try {
      if (!(it.rarity && lootRarityOn()) && isEnchanted(it)) {
        for (const t of magicPowersLines(it, { identified: itemIsIdentified(it) })) if (t && !magic.includes(t)) magic.push(t);
      }
    } catch { /* a piece whose powers cannot be read says none */ }
    return { rows, magic };
  };

  const vendorSaid = (r, ok) => (r?.ok ? { ok: true, text: ok } : { ok: false, text: accountRefusalText(r?.error) });

  /** A stall's piece that comes by a delivery (a buy, a take-back) is said in the pack only once its collect landed: the
   *  answer said "Bought" over a collect refused, or over an answer naming no delivery, and the paid piece waited for a
   *  Market tab the player never opened. One that did not land is said to come, and `ask.soon` has the market's arrivals
   *  sweep for it; a buy kept unanswered is swept for too. `ok` true there: the sale stands, and a Buy pressed again
   *  would buy a second piece. */
  const vendorLanded = async (r, ok, coming, ask) => {
    if (!r?.ok) { if (r?.kept) ask.soon(); return vendorSaid(r, ok); }
    const id = r.data?.delivery?.id;
    if (!id && r.data?.piece) return vendorSaid(r, ok);
    let c = null;
    if (id) { try { c = await ask.collect(id); } catch (e) { console.warn('[market] collect', e); } }
    if (c?.ok) return vendorSaid(r, ok);
    ask.soon();
    return { ok: true, text: coming };
  };
  const vendorBoughtComing = (name, price) => t('market.vendor.boughtComing', 'Bought {name} for {price}. It will reach your pack when the counting-house next answers.', { name, price });
  const vendorBackComing = (name) => t('market.vendor.backComing', '{name} is off your trader. It will reach your pack when the counting-house next answers.', { name });

export { vendorItemStats, vendorSaid, vendorLanded, vendorBoughtComing, vendorBackComing };
