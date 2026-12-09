# AffiliationsPlus 2.1.0fork - ClonedPuffin, after Rith Essa (ported 1:1 from its IL; the manifest, settings and the IL vendored)

**AffiliationsPlus 2.1.0fork** for Daggerfall Unity 1.1.1, by **ClonedPuffin
(original by Rith Essa)** (shipped archive
`AffiliationsPlus 1289 1 2026-08-15T10-44Z q7WW2QyW6.zip`, Nexus mod 1289; GUID
`c9ad965d-5997-4e18-b4ec-b3a1138dd178`; ContactInfo "DFU Lysandus Tomb
discord"). The mod's own description: "Expands the Affiliations screen to
display local Reputations".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What it does in the port

A Harmony prefix on the character sheet's Affiliations button opens the
mod's own window instead: five tabs - your guilds with the region's people,
court and legal standing and the class factions; the gods, the temple orders
and the groups of the Eight; the knightly orders; the vampire clans and witch
covens; the notable people of High Rock, Hammerfell and the guilds - every
row a FACTION.TXT faction the game tracks, its reputation read through one
of five rank ladders (`ReputationText`), or raw with `useRawNumbers`. The
port restates the id lists, the ladders and the row law in
`src/systems/affiliationsPlus.js` (Rust twin `tuo-ui-game
sheet::affiliations_plus`) and the classic sheet's Affiliations box draws
the tabs' rows (`ui/charsheet.js`).

NOT carried: the `TextDisplay` section (`overrideDefaultSettings`, the
three tab stops, `textScale`) - the mod's own fix for font overlap in its
window, and the port's sheet lays its rows out itself; and the 64x16
`AP_BUTTON_BG` tab-button picture, which the port's own skins do not need
(it can be written out of the bundle with the tree's UnityFS reader if a
skin ever wants the mod's own button face).

## What is here

| File | sha256 (first 16) |
|---|---|
| the zip, `AffiliationsPlus 1289 1 2026-08-15T10-44Z q7WW2QyW6.zip` | `447af88d0ed90d70` |
| `AffiliationsPlus/Mods/affiliationsplus.dfmod` | `21265b754524c672` |
| `AffiliationsPlus.dll` (31,744 bytes, inside the bundle) | `fab5a513111ac621` |

- `affiliations-plus.dfmod.json` - the manifest, verbatim.
- `modsettings.json` - its two sections, verbatim.
- `il/AffiliationsPlus.il.txt` - the DLL's IL, dumped with `tools/ilDump.py` (4,113 lines); read, never run.

What is NOT here: the bundle, the DLL (the IL stands for them) and the button picture.
