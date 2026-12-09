# Context-Sensitive Interaction (fork) 0.3 - General_101 (ported 1:1 from its shipped source; the manifest and the source vendored)

**Context-Sensitive Interaction (fork) 0.3** for Daggerfall Unity 0.13.4, by
**General_101** (shipped archive `CSI 1333 1 2026-08-04T04-50Z cB22byU29.7z`,
Nexus mod 1333; GUID `aa1c4c0a-528b-4b42-869f-bb30b1ee8797`; the manifest
names no ContactInfo). The mod's own description: "Automatically switches
to the most appropriate interaction mode."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What it does in the port

Every frame the mod casts the camera's ray out to the static-NPC reach and,
when the hit or the sneak/crouch state changed, sets `PlayerActivate`'s
mode by a ladder over what the hit carries (`GetInteractionMode`,
`ContextSensitiveInteraction.cs:107-215`): a person near is Talk, or Steal
when crouched; a bulletin board, a ladder, a bookshelf, a quest item's
billboard, a corpse or a loot pile is Grab; an action, an action door or a
building's door is Grab, or Steal crouched; a building's wall is Info;
anything else Grab; the terrain changes nothing. The port restates that
ladder in `src/player/contextInteraction.js` (Rust twin
`tuo-stages activate::interaction_mode::context_mode`) over the names its
own hover and activation ladders already give a hit, with every activation
distance the port's own `player/activate.js` constants. One switch,
`Enabled`, the port's (the mod ships no modsettings).

NOT carried: `SetMovement` / `AddMovement` (.cs:217-291), a copy of DFU's
own levitate/swim movement that the mod runs while swimming and not
levitating - the port's motor already swims as `LevitateMotor` does, and
the copy adds no rule of its own.

## What is here

| File | sha256 (first 16) |
|---|---|
| the 7z, `CSI 1333 1 2026-08-04T04-50Z cB22byU29.7z` | `b86fa9da110af0a8` |
| `CSI/StandaloneWindows/context-sensitive interaction (fork).dfmod` | `f827a16e8f634987` |

- `context-sensitive-interaction.dfmod.json` - the manifest, verbatim
  (title, version 0.3, author, DFUnity 0.13.4, the GUID, the one source
  file it was built from).
- `ContextSensitiveInteraction.cs` - **the author's own source, shipped
  inside the bundle** as a TextAsset (13,214 bytes), verbatim. The port's
  law is this file, cited by line.

What is NOT here: the bundle (the archive ships one per platform, Linux,
OSX and Windows, each holding the same source and manifest); no DLL ships.
