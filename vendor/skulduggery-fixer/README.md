# Skulduggery Fixer 1.0 - RedRoryOTheGlen (MODS2-PLAN row M2-9; DIRECTIVE 42)

**Skulduggery Fixer 1.0** for Daggerfall Unity 1.1.1, by **RedRoryOTheGlen** (shipped archive
`Skulduggery Fixer-1196-1-0-1771125285.zip`, Nexus mod 1196; GUID `c21c9980-37f6-4569-b2ae-4d338be1570a`; the
manifest's ContactInfo is the author's e-mail, kept out of this note). The mod's own description: "Gets rid of Skulduggery's exception
log spam when inside your ship or city walls."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42). RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

The shipped bundle (sha256 `80b7099d405a47354281cce7b5194d90533203771f6c0a028dec15acc2b52c11`, 3,855 bytes) read
with the tree's own UnityFS reader (`tools/m29PacksExtract.mjs`), byte for byte. No picture, no sound, no C# source
(the manifest lists `ThiefOverhaulFixer.cs`; the bundle holds the compiled script).

- `skulduggery-fixer.dfmod.json` - the shipped manifest, verbatim.
- `Skulduggery Fixer.dll` - the compiled script (sha256
  `65a4c49ad3b9dcd7c82659b92c6293b2b7472d998a1ee7c3d3a7ae41cc55e84a`); read, never run.
- `il/Skulduggery_Fixer.il.txt` - its IL (`tools/ilDump.py`).
- `tables.json` - the two 32-byte static arrays the DLL carries as data (`openHours`, `closeHours`), read out of the
  assembly's field RVAs with dnfile (never run) - the whole of what the mod does: `Start` writes them over
  `PlayerActivate.openHours` / `closeHours`, so a building type past DFU's 25 rows (a ship's interior, the town
  walls' Special types) indexes a row instead of throwing, and rows 18..31 read "never open".

## What the port takes (M2-9)

`src/systems/lockpick/skulduggery/skulduggeryBurglary.js` reads the two tables (FIXER_OPEN_HOURS /
FIXER_CLOSE_HOURS) for Skulduggery's own opening-hours test: a building type past the port's table (buildingLocks.js
OPEN_HOURS, 25 rows) reads the Fixer's row (never open) instead of the port's "always open" fallback. The port's
own `isBuildingOpen` cannot throw, so the exception the mod fixes never happens here; the table stands as the
Skulduggery law's data. No pack.json: nothing of its own switches on.
