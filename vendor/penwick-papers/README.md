**The Penwick Papers 1.0.0** for Daggerfall Unity, by **DunnyOfPenwick** (shipped archive `65-The-Penwick-Papers-300-1-0-0-1708186754`, Nexus mod 300; bundle GUID `c7a201b3-3b41-4c44-a5c6-f86c77cca630`). Contact: dfworkshop.net. The mod's own description: "A hodgepodge of useful features, spells, and items".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).** The archive carries the author's own `README.upstream.md` (feature documentation, kept verbatim), but no licence file.

What is here (out of `Mods/the-penwick-papers.dfmod`, bundle sha256 `b9ea86f49246f509...`, by `tools/penwickPapersExtract.mjs`):
- `The-Penwick-Papers.dfmod.json` - the mod manifest, verbatim.
- `modsettings.json`, `modpresets.json` - the settings schema and the one shipped preset, verbatim.
- `ItemTemplates.json` - the three items (Landmark Journal 1770, Hook & Rope 1771, Mortar & Pestle 1772), verbatim.
- `Text/textdatabase.txt` - the mod's localized text (feature descriptions, spell/herbalism strings), verbatim.
- `README.upstream.md` - the author's own README (per-feature documentation), verbatim.
- `The-Penwick-Papers.dll` (sha256 `beb8860a296c4db6...`) - the mod's compiled behaviour. **Carried read-never-run**; its CIL is dumped to `il/The-Penwick-Papers.il.txt` (`tools/ilDump.py`), which is the law's source of truth.
- `Textures/` - the sixteen pictures, re-encoded from the bundle texels (fifteen RGBA, the Tumbler indexed), each read back and compared before writing: three world item sprites (209_1770-0, 214_1771-0, 218_1772-0), the grappling hook/rope set, PeepHole/PeepSlit, LockPickPanel/LockPickPlate/KeyholePlate/Tumbler.
- `Sound/` - all sixteen Vorbis clips (the six lockpick mini-game clips, the two creaks, the four breaths/laugh/oi, LockpickFail, WarpIn, ReanimateWarp, WindNoise), remuxed into Ogg with their packets untouched, plus `sounds.json` (MB-L3b: seven setup headers added to `vendor/vorbis-fsb-setups/` from vgmstream's table closed the gap MB-L3 recorded).

What is NOT here:
- The 31 C# source paths the manifest lists are NOT in the bundle - only the compiled DLL is shipped. The law is read off the IL dump, not from `.cs` sources. (MODS-PLAN row 65's "shipped .cs (31)" was an inventory heuristic from the manifest's Files list; corrected here.)
