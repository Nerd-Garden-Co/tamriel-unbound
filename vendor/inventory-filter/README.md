# Inventory Filter 1.5 - Asesino (ported 1:1 from its IL; the manifest, its readme and the IL vendored)

**Inventory Filter 1.5** for Daggerfall Unity 0.10.26, by **Asesino** (shipped
archive `Inventory Filter-59-1-5-1617300971.zip`, Nexus mod 59; GUID
`c8dc6c0e-9feb-4e6c-8f97-8f9ae560d804`). The mod's own description: "Adds
Inventory Filter Functionality to Inventory and trade windows".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What it does in the port

The mod replaces the inventory and trade windows with subclasses that add a
filter box: every space-separated word must be found in the item's long
name, its item group's name or - in the pack - a recipe's potion name; a
word with a leading dash must not be (`ItemPassesFilter`, IL_0e20 and
IL_0794). The port restates that law in `src/systems/inventoryFilter.js`
(Rust twin `tuo-ui-game inventory::filter`) and the two native windows
read it: `/` opens the box, typed characters grow it, Backspace shrinks it,
Enter or Escape leaves it (the mod's readme 1.2: "once you press return,
you will lose focus on the filter textbox"), and the filtered lists are the
window's own tab- and mode-narrowed lists under the extra gate.

NOT carried: the mod's filter button and close button (its own
`SetupTargetIconPanelFilterBox`), drawn from DFU's `ITEMS` art at positions
of the mod's own choosing - the port's native windows have no spare slot
under the ASSET RULE and the key opens the box instead.

## What is here

| File | sha256 (first 16) |
|---|---|
| the zip, `Inventory Filter-59-1-5-1617300971.zip` | `15397df7d5801453` |
| `Inventory Filter 1.5/Windows/inventory filter.dfmod` | `e71e663e2048a9b4` |
| `Inventory Filter.dll` (13,312 bytes, inside the bundle) | `f7d8d998ca64f532` |

- `inventory-filter.dfmod.json` - the manifest, verbatim (it names three
  `.cs` sources; the bundle carries the compiled DLL, not the source).
- `InventoryFilter_Readme.txt` - the mod's own readme, verbatim.
- `il/Inventory_Filter.il.txt` - the DLL's IL, dumped with `tools/ilDump.py` (1,380 lines); read, never run.

What is NOT here: the bundles (one per platform) and the DLL (the IL stands for them).
