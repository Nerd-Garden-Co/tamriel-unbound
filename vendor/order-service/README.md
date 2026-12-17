# OrderService 1.1.1 - Ralzar (the order law restated into the port's ORDER SERVICE; the manifest, the DLL and the two menu panels vendored)

**OrderService 1.1.1** for Daggerfall Unity 1.0.0, by **Ralzar** (shipped archive
`18-Order-Service-529-1-1-1-1712924283`, Nexus mod 529; GUID `3e49da4c-bbca-4d8c-8483-be26f8556ecd`;
the manifest's ContactInfo is "Report bugs on Nexus modpage"). The mod's own description: "Lets you
order items from shops."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42, after DIRECTIVE 40's
"E:\Mods ... permissions have been give on all mods" - E:\Mods2 is the second folder, every mod
in it granted). RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What the mod is

One assembly, `OrderService.dll` (30,720 bytes; the manifest lists `OrderService.cs`,
`RepairOrderWindow.cs`, `TailorOrderWindow.cs` and `ItemOrderData.cs`, but the bundle carries only
the compiled script) and two panel pictures. `OrderService` watches the UI stack: when the merchant
repair popup opens in an Armorer (building type 2) or a Weapon Smith (13), or the merchant service
popup in a Clothing Store (6), inside an OPEN shop whose keeper is a merchant (faction social group 1)
with no quest listener, it closes DFU's popup and pushes its own - `RepairOrderWindow` (Repair / Talk /
ORDER / Sell / Exit over BLANKMENU_4, 130x60) or `TailorOrderWindow` (Talk / ORDER / Sell / Exit over
BLANKMENU_3, 130x51). The button reads ORDER WEAPON / ORDER ARMOR / ORDER ITEM, or PICK UP ORDER when
this shop (by its interior scene name) holds the player's order; one `ItemOrderData` a shop, kept in
the mod's save data (`SavedOrderedItems`).

The order is a chain of list pickers: the weapon smith asks a skill group (Short Blades, Long Blades,
Axes, Blunt Weapons, Missile Weapons), then a weapon of that group (`GetSkillFromWeapon` over DFU's
Weapons enum; RoleplayRealism-Items' Archers Axe / Light Flail and the Crossbows mod's Crossbow join
when those mods are loaded), then a metal; the armorer asks a piece (DFU's Armor enum), Leather / Chain /
Plate (a shield Plate alone; RoleplayRealism-Items' leather and chain variants when loaded), then a metal;
the tailor asks Chest / Legs / Feet / Cloaks, then a garment of the player's gender (MensClothing /
WomensClothing). How many metals a shop lists is its building quality's: q <= 3 two, q <= 7 four,
q <= 13 six, q <= 17 seven, else eight, down the metal list Iron, Steel, Silver, Elven, Dwarven, Mithril,
Adamantium, Ebony, Orcish, Daedric; armour lists three more.

The days: a weapon's base by piece (Shortsword, Wakazashi, Mace, Short Bow, Arrow 1; Broadsword, Saber,
Longsword, Katana, Flail, Warhammer, Long Bow 2; Claymore, Dai-Katana, War Axe 3; Dagger, Tanto, Staff and
Battle Axe 0) plus the metal's step (Iron, Steel 0; Silver, Elven 1; Dwarven, Mithril 2; Adamantium 3;
Ebony 4; Orcish, Daedric 5), one day at least; armour the same metal step over a base by piece (Cuirass,
Tower Shield 2; Greaves, Pauldrons, Kite Shield 1; the rest 0), leather and chain stepping nothing; a
garment one day. The cost is `CalculateTradePrice(value x 1.6, quality, buying)` over the piece's own
value (armour's plus 50), paid in advance ("Come back when you can afford my services."); the order is
`timeStarted + days x 86,400` game seconds and reports "later today" under 13 hours, "tomorrow" under 36,
else the days left plus one. At pickup the piece is made (the weapon in its metal; the armour by the
player's gender and race, a variant chosen where the piece has several; the garment in one of ten dyes
chosen then) and handed through a loot container or a choose-one list; "Hm, I can not seem to find your
order." when nothing matches. "Sorry, I don't have the capacity to take new orders." when a list is empty.

## What the port takes (DIRECTIVE 42 ruling (b): the ORDER SERVICE)

The law above is restated on the port's own recipes, materials and shops as `src/net/orders/` and its
Rust twin `crates/tuo-net-law/src/orders/` (the design notes): orders are
server-authoritative and escrowed, human crafters claim and craft them, a shop's own smith makes an
order unclaimed a week for a set fee by material tier (less when the buyer supplied the materials), and
the smith buys the inputs it was not given through the trade routes (Wanderfall's road caravans, the
settlement demand of GUILD-SEA-B2). The mod's peer-mod rows (RoleplayRealism-Items, Crossbows) are
dropped: the port's recipe universe stands in (ruling h). The whole feature stands behind the held id
`order-service`.

## What is here

- `orderservice.dfmod.json` - the shipped manifest, verbatim (762 bytes).
- `OrderService.dll` - the compiled script, byte for byte (sha256
  `c6a4adf2f12f5bb07876becd6cea198d6206d863c2850c3a181c3b8ffbbb758f`); read, never run.
- `il/OrderService.il.txt` - its IL (`tools/ilDump.py`), the port's law.
- `Textures/BLANKMENU_3.png` (130x51) and `Textures/BLANKMENU_4.png` (130x60) - the mod's two menu panels,
  the texels as the bundle holds them (indexed PNG, read back and compared by `tools/orderServiceExtract.mjs`);
  existing art, kept as data for the Img door - the port's popups draw their ORDER row under their own
  classic panels (PORTAL1's law) and never resize them.
- `pack.json` - the pack record (kind `data`); the feature's switch is the held id, not this pack's.

Nothing here is placeable, so there is no `rw-palette.json` (DIRECTIVE 41 does not apply).

Bundle sha256 `7c5700ed0c4542faa3df29498bb970dc12d2fc4d9805aeaafe8890697ae8fb9d` (`orderservice.dfmod`, 34,224 bytes as shipped).
