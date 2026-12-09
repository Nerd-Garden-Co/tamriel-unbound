# Translations

Each folder is one language, named by its BCP 47 tag (`fr`, `pt-BR`, `zh-Hant`). Its files are string tables in
Daggerfall Unity's own format, so a DFU translation pack's files work beside them.

- **`Port_Strings.csv`** holds the game's own words: menus, the online game, the enhanced interface, and everything
  Daggerfall Unity does not have.
- **`Internal_Strings.csv`, `Internal_RSC.csv`** and DFU's other tables hold Daggerfall's own text, keyed as DFU keys
  it. They arrive with the L10N3 slice.

`en/Port_Strings.csv` is the English catalog. It is generated from the source by `node tools/l10nExtract.mjs`; do not
edit it by hand, because the English the game shows is written in the code.

## The format

Each file is UTF-8 with two columns, `Key,Value`, and every value quoted with any quote doubled (`""`). Keep the key
exactly as it is.

`Port_Strings` values use a small ICU MessageFormat subset:
- `{name}` puts an argument in place.
- `{n, number}` is a number in your language's separators.
- `{n, plural, one {# item} other {# items}}` picks by your language's plural rules (`zero`, `one`, `two`, `few`,
  `many`, `other` - use the ones your language has, and always `other`).
- `{n, selectordinal, ...}` does the same for ordinals.
- `{x, select, male {...} female {...} other {...}}` picks by a word.

Keep every argument name; translate only the words around them. A lone apostrophe is plain text; write `'{'` for a
literal brace.

## Drafts under human validation

Where no human translation exists, the text is a draft, and the game says so: the Language row reads "Translation
being worked on by humans", and the About pane's credits say the same - never that a machine made it. Every bundled language is offered (since
2026-11-14); where no draft has reached a row yet the English stands in, recorded in `Port_Strings.meta.json` as
`english-stand-in` and listed by `node tools/l10nStandIn.mjs --count` - `node tools/l10nInSession.mjs --owed <lang>`
is the template a drafting session fills. A person's translation always outranks a draft. Once a row is yours, no
session and no pipeline run writes over it.

Right to left (L10N7, 2026-11-14): Arabic, Hebrew and Persian are bundled and read right to left. The enhanced skin is
the browser's own (`html.dir` from the catalog; flex and grid rows mirror, text orders and joins itself); the classic
windows draw each line through `src/systems/textShape.js` - Arabic joined to its presentation forms, the runs reordered
by a reduced UAX #9 - with a face over the system's Arabic or Hebrew fonts (`src/ui/localeFaces.js`). Thai, Lao, Khmer, Myanmar, Tibetan and
the Indic scripts are drawn by grapheme cluster (`textUnits` in `ui/text.js`, through `Intl.Segmenter`), each cluster
shaped by the canvas as one picture. The HUD's corners swap under `[dir=rtl]`; its centred pieces stay put.

A language may also bundle its own pictures for the classic screens whose English is painted into the art: put a PNG
at `locales/<tag>/img/<NAME>.png` for any classic IMG (`locales/painted-art.tsv`, written by
`node tools/l10nPaintedArt.mjs`, lists the 158 the code draws and which file draws each; CIF and RCI sheets cannot be
replaced this way yet). It is drawn over the classic
picture's size and layout; a picture a language does not carry leaves the classic art standing.

## Fixing a translation

There are two ways in. Name the language in the title either way.

**A pull request.** Edit the value in `locales/<tag>/Port_Strings.csv` and send it. `Port_Strings.meta.json` records
what was drafted, so your edit is recognised as a person's row and kept.

**The review sheet**, if you would rather work in a spreadsheet:

    node tools/l10nReview.mjs --export fr > fr-review.csv            every row (or --machine for the drafts alone)
    node tools/l10nReview.mjs --import fr fr-review.csv              apply the filled fix cells

The sheet has five columns: `key`, `english`, `translation` (as it stands), `owner` (`machine`, `person` or `missing`)
and an empty `fix`. Fill in `fix` wherever you would say it better, and leave everything else as it is. The import
holds every fix to the same rules as the drafts. Each `{argument}` the English names must stay, and plurals use your
language's own categories. A row whose English changed since you exported is refused as stale, and you'll need to
export again. Every applied fix is recorded as a person's row (`"by": "human"`). If you can't run the tool, attach the
filled sheet to a translation issue and a maintainer will import it.

**Credit.** Add your name to `locales/<tag>/translators.json` (a JSON list of names) in your pull request, and the
About pane will credit the language as "checked and corrected by" you.

## Coverage

    node tools/l10nCoverage.mjs           a Markdown table: each language's share of the catalog
    node tools/l10nCoverage.mjs --json    the same numbers as JSON

For every language it lists:
- how many of the English catalog's keys have a row;
- how many of those are drafts and how many a person's;
- what is still owed;
- a person's rows whose English has moved since (stale: theirs to review);
- a bundled pack's tables against Daggerfall Unity's English masters.

## Bundled packs

A player installs any Daggerfall Unity translation pack from their own files: the Language row's pack button. The game
also ships a pack itself, but only when its authors' terms allow it. Such a pack lives in `locales/<tag>/pack/`, in
DFU's own layout:

    locales/<tag>/pack/PACK.json     { "name", "authors": [..], "source", "license", "terms", "version"?, "licenseFile"? }
    locales/<tag>/pack/LICENSE       the pack's own licence text, verbatim
    locales/<tag>/pack/Text/...      its string tables, Quests/ and Books/, exactly as a player would install them
    locales/<tag>/pack/Fonts/...     its fonts

`terms` records what the authors allowed, and when. The game layers the text in this order:
1. the drafts;
2. the bundled pack, on top of the drafts;
3. a pack the player installs, on top of both.

The credits carry the bundled pack's name, authors, licence and source. A pack's textures and videos are edits of
Bethesda's assets and are never bundled, whatever the pack's terms say. `node tools/l10nPack.mjs` checks every bundled
pack, and test/tooling/l10n6_tools.test.js holds the tree to it. No pack is bundled yet: one is added only once its authors'
permission is in hand.

## The pipeline

`tools/translate.mjs` drafts a language's table on the translation API:

    TRANSLATION_API_KEY=... node tools/translate.mjs --lang fr --table Port_Strings
    node tools/translate.mjs --lang ja --table Internal_RSC --dry-run

It drafts only the rows a language lacks, and the rows whose English changed. A row a person wrote or edited is theirs:
`<table>.meta.json` records what the pipeline wrote, so the pipeline sees the edit and never overwrites it. A draft that
loses a placeholder is asked for again, then left out. `locales/<tag>/glossary.json` (`{ "English": "yours" }`) keeps
a language's names the same across a run. Options: `--model`, `--batch`, `--jobs`, `--limit`, `--retranslate`,
`--dry-run`.
