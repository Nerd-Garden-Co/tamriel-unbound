**Monster University 1.0.0** for Daggerfall Unity, by **DunnyOfPenwick** (shipped archive `41-Monster-University-728-1-0-0-1716829478`, Nexus mod 728; bundle GUID `2e537e97-342f-41ca-9e39-96df405fe894`). Contact: dfworkshop.net or @proton.me. The mod's own description: "Adds advanced vision logic.  Fleshes out enemies with characteristic senses, stat/skill refinements, and magic combat logic."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).** The archive carries no licence file and no readme; the bundle carries no text asset but the manifest and the DLL.

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

What is here (out of `Mods/monster-university.dfmod`, bundle sha256 `29fc50acba2d29b75950926c4c4deada7eadd3f6d40210aed6f0197069ce86e3`, by `tools/monsterUniversityExtract.mjs`):
- `Monster-University.dfmod.json` - the mod manifest, verbatim.
- `Monster-University.dll` (sha256 `b24f7ac211cb2a6e77a930d73f6a6fca6a796491191c3d5b0b9acf2ec7d8c7a6`) - the mod's compiled behaviour. **Carried read-never-run**; its CIL is dumped to `il/Monster-University.il.txt` (`tools/ilDump.py`), which is the law's source of truth.
- `tables.json` - the three constant tables the law needs, read out of the image's FieldRVA data by `tools/monsterUniversityTables.py`: the eighteen class stat rows, the seventy-seven per-enemy sense rows and the seven armour slots. `src/characters/ai/mu/tables.js` is this file as frozen law and a test holds the two against each other.
- `pack.json` - the port's own switch and per-feature switches (the mod ships no `modsettings.json`; the feature names are the DLL's own classes).

What is NOT here:
- **No art, no sound, no settings, no item templates.** This mod is behaviour only: nothing of its own is drawn or played, so there is nothing for the ASSET RULE to carry and no `rw-palette.json` (DIRECTIVE 41) - it vendors no placeable thing.
- The nine C# source paths the manifest lists (`MonsterUniversityMod.cs`, `Equipment.cs`, `Skills.cs`, `Spells.cs`, `Stats.cs`, `EntityConcealmentBehaviourMU.cs`, `Utility.cs`, `EnemyMotorEnhancement.cs`, `EnemySensesEnhancement.cs`) are **not in the bundle** - only the compiled DLL is shipped. The law is read off the IL dump, not from `.cs` sources. (MODS-PLAN row 41's "dfmod: 9 C#" was an inventory heuristic from the manifest's `Files` list; corrected here, as MB-L3 corrected the same heuristic for row 65.)

Dependency: the manifest declares `first-person-lighting` a **required peer** (`IsOptional: false, IsPeer: true`). Monster University asks that mod for `"entityLighting"` and `"locationLighting"` through the DFU mod-message receiver and falls back to `Color.gray` when it is absent or not ready; in the port that measure is MB-M's `src/combat/fplTint.js` / `crates/tuo-render/src/fpl_tint.rs`, consumed unchanged. `pack.json`'s `switch.requires` carries the same requirement, so the pack stays off when first-person-lighting is not on.

Rows (DIRECTIVE 47, MB-L4b): the pack's switch and its nine feature classes change the game for everyone in the room, so they are G - `monster_university.enabled` (0) and `monster_university.Features.{Senses,Vision,Hearing,Stats,Skills,Equipment,Spells,Motor,Concealment}` (1) as `tuo_tunables` rows (`src/characters/ai/mu/muTunables.js`, `crates/tuo-characters/src/ai/mu/tunables.rs`), the server's online and the shipped ruleset's offline, never a player row. The `Enabled` line the Mods pane generates from `pack.json`'s switch is the same G key and leaves with MODSET-1's sweep; the hooks read the row and the first-person-lighting peer, nothing else.

Phase 2 is complete (MB-L4b): `Spells.cs`, `EnemyMotorEnhancement.cs`, `EntityConcealmentBehaviourMU.cs` and the two effects are restated in `src/characters/ai/mu/{spells,motorSpells,motorGates,concealment,muEffects,spawn}.js` and their Rust twins; the hooks into the port's foe AI are `spawnHook.js`, `sensesHook.js` and `motorHook.js` (the one-line call sites are WIRE-7's).

