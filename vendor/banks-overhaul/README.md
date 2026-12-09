# Banks Overhaul 1.7.0 - Voicea Andrei (the bank law ported off the IL; the manifest and settings vendored)

**Banks Overhaul 1.7.0** for Daggerfall Unity 1.1.0, by **Voicea Andrei** (shipped archive
`Bank Overhaul (Android)-760-1-7-0-1757066661.zip`, Nexus mod 760; GUID
`cb3ca502-1934-4f4e-96d0-f4d9057c05cc`; the manifest's ContactInfo is
`https://next.nexusmods.com/profile/AndreiVoicea`). The mod's own description: "This mod changes
the functionality of the bank."

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 40): "E:\Mods ... permissions
have been give on all mods." RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).**

> RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

## What the mod is

One assembly, `Banks Overhaul.dll` (25,088 bytes; the manifest lists three C# files -
`BankMessageHandler.cs`, `BanksRemastered.cs`, `BankExpanded.cs` - but the bundle carries only
the compiled script), with an optional dependency on Roleplay & Realism. `BanksRemastered`
overrides `CalculateMaxBankLoan` (the level times a chosen amount, 10,000 to 50,000, and 0
everywhere while a loan stands under the one-loan rule), stamps a deposit's date on
`OnDepositGold` / `OnDepositLOC` and pays a bonus once the chosen days have passed (by the bank's
quality and, if asked, the character's stats; automatic mode compounds and redeposits), takes a
share of banked gold from a region in plague, famine, crime wave or a lost war every 55,500
classic minutes and pays a share for a war won, clears the stamp on a prison sentence and on a
banishment, and has the banker turn a banished character away with a line by race. `BankExpanded`
is one bank a region with a quality rolled once (-2..2); `BankMessageHandler` the texts.

## What is here

- `banks-overhaul.dfmod.json` - the shipped manifest, verbatim (the bundle names itself
  `BanksRemastered.dfmod` inside; the archive's file is `banks overhaul.dfmod`).
- `modsettings.json` - the shipped settings, verbatim (`DepositSettings`, `LoanSettings`,
  `RegionEventsSettings`, `PrisonConsequencesSettings`); `src/systems/modSettings.js` restates them.
- `Banks Overhaul.dll` - the compiled script, byte for byte (sha256
  `cef5723feefa2efa685dc179334fbaf884d31103a58c606e0bffdd8f4eed8f48`); read, never run.
- `il/BanksOverhaul.il.txt` - its IL (`tools/ilDump.py`), the port's law.

What is NOT here: the archive's zip. Bundle sha256
`d283a09b120cf76848c8a93d8d565ec08eea149fbd82f046e4dedab743886646` (16,418 bytes).

## What the port takes

Every rule, as ruleset rows: `src/systems/banksOverhaul.js` (the law, pinned by
`test/systems/banksOverhaul.test.js`), `src/systems/banksOverhaulHost.js` (the events, the
override and the save record), Rust `crates/tuo-ui-game/src/bank/overhaul.rs` (pins
`crates/tuo-ui-game/tests/banks_overhaul_pins.rs`). On by default offline; online the server's ruleset row decides, shipped off until the server mints bank gold
(`mods.banks-overhaul.Enabled`; the design notes).
