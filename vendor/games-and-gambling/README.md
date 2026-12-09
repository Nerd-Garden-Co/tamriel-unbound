# games-and-gambling - Games And Gambling 1.2 (Harbinger451; its twelve quests and its list vendored, verbatim)

**Games And Gambling 1.2** for Daggerfall Unity, by **Harbinger451** (shipped archive `Games And Gambling-422-1-2-1701014300.zip`,
Nexus mod 422; a loose quest pack - no bundle, no GUID). The mod's own description: "Quest Pack that allows your PC to play and bet
against NPCs in four Games of Chance, four Physical Challenges and four Mental Challenges."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What is here

Every file is the archive's, byte for byte; the archive's `QuestPacks/Harbinger451/GamesAndGambling Quests/` folder is flattened
to `Quests/` (the quest pack door globs `vendor/<pack>/Quests/*.txt`, as foraging's does).

| File | sha256 (first 16) |
|---|---|
| the zip, `Games And Gambling-422-1-2-1701014300.zip` (46,501 bytes) | `f6389347fafcff37` |

- `Quests/GAMES000-011.txt` - the twelve wager quests (coin toss, high-roll dice, guess-which-hand, three cups, arm-wrestling, knife
  throw, push-ups, fast slap, burning candle, two board games, joke telling).
- `Quests/QuestList-GamesAndGambling.txt` - the list: ten Commoners rows and two Nobility rows, all flag 0.
- `GamesAndGambling ReadMe.txt` - the archive's readme, verbatim.
- `pack.json` - the pack's declaration (RW20's door): switch on by default.

## What the port found (MB-Q2, 2026-11-29)

All twelve quests parse headless under the port's machine with no line left unclaimed (test/systems/quest/mbq2_packs.test.js).
The port's own table games (gambitTableGame.js, iliacTableGame.js) are different games and are untouched.
