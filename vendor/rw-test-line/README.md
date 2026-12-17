# rw-test-line - the storyline harness's drop-in fixture (QV4, DIRECTIVE 27)

One synthetic storyline, `Questlines/testLine/`, in the drop-in format (the design notes): a
manifest `line.json` and two step scripts. The loader globs it like any pack's (`src/scenes/quest/questData.js`), the
storyline harness runs it (`node tools/questOnlineValidate.mjs --storyline testLine`), and the pins read it
(`test/systems/questlines/ql_storyline_loader.test.js`). No vendor switch is declared for it (modSettings.js), so it
loads whenever the Features row `questlines` is on. Not a mod: the port's own test content, never a player's.
