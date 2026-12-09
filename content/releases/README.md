# Release notes

One file per published version, `<MAJOR.MINOR.PATCH>.json` (for example `0.8.0.json`). Each file is the one source of
that release's notes: `scripts/releaseNotes.mjs` writes the `CHANGELOG.md` section, the GitHub release body, the
Discord drafts, the testers' page and the devlog draft from it, and the build copies the shipped files into
`dist/releases.json` for the game and the desktop launcher. Nothing reads the notes over the network.

A pre-release (`-rc.N`) has no file of its own. It shows the notes of the release it leads to, marked as a test build.

## The rule for every change

A change a player can see adds its line to the next release's file in the same commit. Draft markers are allowed until
the release is cut: `pending` (the line ships only if that work lands) and `confirm` (a fact to check). A release
render, and a `prod` or `ptr` build, refuses a file that still holds either.

## The file

| Field | What it holds |
|---|---|
| `schema` | `1` |
| `version` | `MAJOR.MINOR.PATCH`, the same as the file name |
| `kind` | `hotfix`, `patch`, `content`, `major`, `testing` or `release` |
| `date` | `YYYY-MM-DD`, or `null` until the release is tagged |
| `title` | optional, at most 8 words |
| `summary` | two or three plain sentences, at most 60 words |
| `highlights` | 3 to 6 lines (a hotfix or a patch may have none), each `{ key, text }` |
| `sections` | `{ id, items }` in this order, empty ones left out: `new`, `changed`, `fixed`, `online`, `performance`, `removed` (a hotfix: `fixed` and `online` only) |
| `knownIssues` | `{ key, text, workaround? }` |
| `report` | `{ text }`: how to report, one line each |
| `testers` | `{ intro, areas }`, each area `{ key, title, why?, steps, expect, report, note?, where? }` |

An item is `{ key, text, kac, server?, where?, mode?, test?, only? }`:
- `key`: kebab-case, unique in the file, never shown.
- `text`: at most 40 words, written in Simplified Technical English (`scripts/steNotes.mjs`), US spelling.
- `kac`: its `CHANGELOG.md` heading: `added`, `changed`, `deprecated`, `fixed`, `security` or `removed`.
- `server`: `true` when it arrives with a server update (`*(server)*` in the changelog, a Realm tag in the game).
- `where`: some of `browser`, `desktop`, `windows`, `linux`, `mac`. `mode`: `offline`, `online`. Default: all.
- `test`: the testers' area that checks it. `only`: the channels that carry it (`changelog`, `github`, `discord`,
  `devlog`, `game`).

`node scripts/releaseNotes.mjs lint` holds every file to these rules, and the node suite runs it on this folder.

## The draft form

Notes are easier to review as Markdown. `node scripts/releaseNotes.mjs import <draft.md>` writes the file from a draft,
and `node scripts/releaseNotes.mjs draft <version>` writes the draft back. One item per line:

```
## New
- {harbor-lamps | added | server | online | test:town} Lamps light the harbor at night. [pending: the lamp work]
```

Sections: `## Header` (`- version:`, `- kind:`, `- date:`, `- title:`), `## Summary`, `## Highlights`, `## New`,
`## Changed`, `## Fixed`, `## Online and safety`, `## Performance`, `## Removed`, `## Known issues` (a workaround as
`[workaround: ...]`), `## How to report` and `## What to test` (intro lines, then `### Title {key | where}` areas with
`Why:`, numbered steps, `Expect:`, `Report:` and `Note:` lines).

## The cap

The folder keeps at most 24 files. When a new MINOR ships, the files older than the previous MINOR line are deleted in
the release commit. Their text stays in `CHANGELOG.md` and on each GitHub release.
