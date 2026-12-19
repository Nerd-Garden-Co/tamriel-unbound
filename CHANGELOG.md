# Changelog

What changed in Tamriel Unbound, newest first, in plain words. A line marked *(server)* reaches players when the game's
servers are updated; the rest arrive with the next game update.

The format is [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the numbers are
[semantic versions](https://semver.org/spec/v2.0.0.html) (the design notes). Every release has an
entry here before it is tagged, and a feature is named only once it ships.

## [Unreleased]

## [0.8.10] - 2026-12-19

Tamriel Unbound 0.8.10 is the open beta build.

### Added
- Guards now react to crimes inside shops, taverns and houses. A theft, a break-in or an assault brings the town watch
  to the building's door. *(server)*
- Potions are now served by the realm, and their held effects come with them: Free Action, Levitation, resists, Shield,
  spell resistance, spell absorption and Fortify Strength. *(server)*
- A character made IronMan, or brought in as IronMan, is now registered with the realm as IronMan, not
  Classic. *(server)*

### Changed
- On the realm, a cast that a foe's Silence refuses now says "You are silenced.", and a refusal the client does not know
  says "The realm refused that cast." instead of nothing. *(server)*
- An inn refusal now says why: the counter names the reason, a tavern too small or the board shut. *(server)*
- A quest fee now says what you paid, "You pay N gold", instead of vanishing silently. *(server)*
- Wagon, caravan and ship prices are reworked. *(server)*
- Pixel fonts are removed from the client and the site.
- Peer drawing uses less CPU.

## [0.8.0] - not yet tagged

Tamriel Unbound 0.8.0 is the first build for testers outside the team. It brings Daggerfall's Iliac Bay to your browser
and your desktop, alone in Thine Own Tale or together on the realm. Numbers can still change. Tell us what feels wrong.

### Added
- Oswin sits by the fire in Privateer's Hold. His first gift to a new character is a lit torch. Talk to him again for
  his lessons, one at a time. Your journal keeps them.
- On the realm, everyone in a fight sees the same foes. You see the wind-up before a blow lands, and a foe staggers when
  you hurt it. *(server)*
- On the realm, arrows and bolts now hit the foes of the open world. *(server)*
- On the realm, spells you cast at the foes of the open world now land. Spells that you cast from a wand or another item
  count too. *(server)*
- On the realm, spells you cast on yourself, such as a heal or a boost to a skill, now count in those fights. *(server)*
- Heal or help a party member with an aimed spell, a blast or a bolt, and the realm counts it. Your own share of a blast
  counts too. *(server)*
- On the realm, you now see the blows, torches, mounts, climbs and deaths of other players, and what they gather.
  *(server)*
- Foes on the realm can now give you disease, paralysis and drains on your attributes. Free Action protects you from
  paralysis. *(server)*
- A disease or a poison does not run while you are signed out. Its clock starts again when you return. *(server)*
- Your race and your class now count in realm fights. *(server)*
- On the realm, rent a bed at an inn by the week. A week costs about 5,000 gold, and a good haggler pays less.
  *(server)*
- A rented bed comes with a chest that only you can open. *(server)*
- Your first two weeks of inn rent are free, once per account. The credit pays rent only. It never turns into gold.
  *(server)*
- Gold that an inn owes you, such as a refund for a room, comes back into your purse the next time you enter a tavern. A
  line tells you how much. *(server)*
- Seven Tamriel Unbound guilds, each with a hall in its towns. Join one, rise through its ranks, use its services and
  see its banners on the hall. *(server)*
- The guild roll keeps your place in these guilds beside Daggerfall's own guilds. *(server)*
- Bards can play a tune in a tavern, and everyone in the room hears the same tune. *(server)*
- The travel map can list the services of a town. It marks the dungeons you entered and the dungeons you cleared.
- Alchemy has its own act at the retort. Keep the heat in the band for a clean brew and more practice. Quick brew and
  Gentle give a plain brew.
- If the retort goes cold, you can try again. You keep your ingredients.
- The anvil shows the parts of a piece (blade, guard, pommel, wrap) as you choose its materials.
- A crafted piece that you place in a home now keeps its maker's mark and its history. Before, every placed piece came
  out plain. *(server)*
- More trees in wooded lands give wood when you cut them: woodlands, rainforest, mountain woods, haunted woods,
  subtropical lands and swamps. *(server)*
- Dungeon Traps: the dungeons of Daggerfall now hide traps. Find them, disarm them in Steal mode, or set them off from
  afar with an arrow or a spell.
- Banks Overhaul, in Thine Own Tale: the bank counter shows the bonus on your deposit and the days until it pays. It is
  off on the realm.
- Blood N' Dirt: foes show blood and dirt as a fight wears them down.
- Free Rein: you ride a horse with the reins, as in later Elder Scrolls games. It gallops on its stamina, and it leans
  and slows on a slope.
- Remember Transport Mode: leave a building or a dungeon, and you are back on the horse or the wagon you rode in on.
- Close to a hundred Daggerfall Unity mods are now part of the game. Credits names each mod and the people who made it.
- Lamps stand in the streets of some towns each day. Find 500 of them to earn a title.
- Eleven scenes from across the Iliac Bay now show while the world loads. Eight of them are new.
- Mail from the developers reaches your mailbox in the game again. It brings notices, and now and then a gift that you
  claim on the character you play online. *(server)*
- Patch notes are now in the game. Open them from the main menu or the pause menu at any time, also offline. After a
  later update, the title screen offers the new notes once.
- The desktop launcher shows the notes of the installed version before you sign in, also with no network and with the
  update check off.
- The desktop app plays on the realm, as the browser game does.
- Report a player with `/report`, or choose Report beside their name in the player list of the chat. Put a name with
  spaces in "quotes". *(server)*
- Before a planned restart of the realm, every player sees a notice 15, 10, 5 and 1 minutes ahead. *(server)*
- Staff can now restore a character that was deleted by mistake, for 30 days after the delete. *(server)*
- If you lose your recovery codes, staff can send new ones after a short wait, with a letter to your account. *(server)*

### Changed
- On the realm, a room for the night ends when its nights run out, two real hours a night. Then you can rent again in
  that town. *(server)*
- On the realm, the maker's name on a crafted piece shows only for the crafter that the realm saw make it. A piece made
  offline, or with an edited maker name, shows no maker. *(server)*
- The welcome tour now greets you to Tamriel Unbound.
- Quests, guild invites and other offers no longer pop up. You find them in the world: from people, at the hall of a
  guild, in letters and in your journal.
- The Tutorials tab lists only what you can play in this test.
- Mods that are part of the game are always on. They no longer have a switch.
- Game rules, such as loot rarity, dungeon sizes and weather events, are no longer your own switches. The realm sets
  them, and Thine Own Tale uses its defaults. *(server)*
- Character creation no longer asks about reflexes. Every character fights at the same reflex speed. The realm sets it,
  and in Thine Own Tale it is Average. *(server)*
- In character creation, the Skills and Review screens now show the values your character is born with, from your race
  and your history answers. Point at a number to see how it adds up.
- Your carried torch now burns with the color of a flame, in towns and in dungeons. It gives more light than the torches
  and lanterns on the walls.
- The Light spell gives a white light that stays level and follows you, as in Daggerfall.
- On the realm, the classic look's dungeons are as dark as the enhanced look's. No look sees more than another.
- New default keys work on a laptop. No action needs a number pad. Every number-pad key still works as a second key.
- Kick is B. The torch lights or goes out on G, and O drops it. I opens your inventory beside F6, and F1 opens your
  status.
- F3 and F4 switch the shoulder and the auto view. The rod and the bait are [ and ]. The horse whistle is `;`.
- Keys you set yourself stay as they are. If an older save already uses a key that the new layout wants, that action
  keeps its old key, and the game tells you once.
- The travel map (V) has a new look: stronger names and borders, larger place marks and text that is easier to read. No
  kind of place is told apart by color alone.
- The map zooms with = and -. Hold Shift on the dungeon map to change the field of view.
- A land trip that you choose on the map is always the journey on the road, in Thine Own Tale and on the realm.
- Only teleport magic, Recall, ship passage and hired carriages take you through a black screen.
- When the realm refuses a move, the reason now shows in your chat.
- On the realm, houses cost about seven times more, and a guild hall costs the price of its house and half again. A home
  is now a goal for later. An inn bed is the first roof. *(server)*
- On the realm, a helpful spell cast as a blast or a bolt helps your party and passes over foes. Thine Own Tale keeps
  the rule of Daggerfall. Tell us what you think. *(server)*
- On the realm, shops ask about 12% more, services cost a little more, and foes and quests pay less gold. Essentials,
  repairs and upkeep keep their price. *(server)*
- Thine Own Tale keeps the old prices.
- The Firmament has new words. A keystone is now a Lodestar, a notable is a Bright star, a road is a Path, and Craft
  points are Craft stars.
- The Firmament takes about one and a half times longer to fill. Its window tells you what each star adds and when a cap
  stops it.
- Some words now fit the Elder Scrolls better. **Practice** replaces XP, **Rise** replaces Ascend, **New reading**
  replaces Respec, and the travel view is **The Bay from above**.
- Speed now counts as Daggerfall Unity intends. A fast character swings and reloads sooner, tires more slowly and steps
  out of the way of a blow more often.
- Movement, combat and the camera feel smoother. Speed builds up with ease, the jump forgives you, you land with weight,
  and each weapon class has its own hit stop.
- On the realm, a kick lands on the foes of the open world like any other blow. *(server)*
- A new profile now starts with **Gradual Start And Stop** on, **Look Smoothing** at none, and weapon sway and recoil
  on. The torch in your hand sways with your weapon.
- Drugs now stack in one slot of your pack. On the realm, a stack of drugs no longer holds a character for review.
- On a Steam Deck, **Look Smoothing** starts at 0.5 on a first start, because the trackpads act as the mouse there.
- Comfort settings for view bob, camera shake, camera kick and the wider view at a sprint are now in Settings.
- Reduced Motion follows the setting of your system until you change it, and it tells you so.
- Xbox, PlayStation, Switch and Steam Deck pads are recognized, and each shows its own buttons on the screen.
- Player text uses US English. Messages on the realm are plain sentences.
- The fonts now come with the game. The browser game asks no outside font service for them.
- Releases have numbers now. The title screen and Credits show v0.8.0. About shows the full build number for bug
  reports.
- Credits name the mods and the people behind the game in one place. They no longer show contact e-mail addresses.
- On the realm, the name over another player is now the name of their character. A player can choose to show the name of
  their account instead. *(server)*
- On the title screen, the mark of your profile opens your account card when you are signed in. Sign out and Change
  password are there.
- The desktop app now looks for updates and news on the release page of the game on GitHub.
- The download, issues and source links of the website, and its credits row, now point at the Nerd-Garden-Co page of the
  game on GitHub.
- On the realm, a potion, temple or item no longer cures a paralysis from a foe. The potion or charge is still used up.
  Your own Cure Paralyzation or Free Action spell still frees you. *(server)*
- On the realm, the realm keeps your health and magicka. A saved game no longer restores them. After a death on the
  realm, you get up at half health when you next enter the world. *(server)*
- A name that another player already has is refused at once when you register. *(server)*
- You stay signed in for up to 90 days, unless 30 days pass with no visit. *(server)*
- The realm now refuses a name for a character when a filtered word stands in it as a word of its own. *(server)*
- Characters on the realm and characters in Thine Own Tale are separate. Your offline saves do not change.
- A new Privacy Policy and new Terms. You must be 16 or older to play on the realm. *(server)*
- On your next visit to the realm, one screen asks you to accept them. "Not now" keeps Thine Own Tale open to you.
  *(server)*
- The realm keeps no chat. A report sends your words and the recent lines between you two, and moderators read it. Those
  lines are deleted 30 days after the case closes. *(server)*
- Type `/bug` to open the report form for a bug or an exploit. Only the developers read it.
- Only those who fought a foe can take from its pile. Party members who were out in the open world at its death can take
  too. *(server)*
- A character can hold at most three deeded houses, one in each region. *(server)*
- On the realm, a house that a knightly order gives you sells to the bank for at most 85,000 gold. A house that you
  bought sells as before. *(server)*
- Gold for a guild treasury comes from the purse of your character on the realm. *(server)*
- Fewer hitches the first time you see the sea, rain or snow, or a new sky. The game prepares their graphics ahead of
  time, side by side.
- The game prepares its main graphics together at the start, so the start stalls less.
- On the desktop app, a setting saves with no wait for the disk. Game saves still wait, so a finished save survives a
  power cut.
- The license now lists the parts of the project it does not cover, and it names Morrowind beside Daggerfall. Every
  build carries the license and the licenses of the libraries it bundles.

### Fixed
- Your weapon sways again when you stand still.
- Fast travel no longer sets you down inside a building, inside a rock or on a roof.
- A journey that cannot finish now puts you back where you set out. The screen does not stay black, and the game tells
  you why.
- When you cannot travel yet, the map and Recall now say so.
- A foe stuck inside rock no longer counts as an enemy nearby, so it no longer stops your travel.
- In Thine Own Tale, a foe in a dungeon no longer lands a blow while a window such as the Recall prompt is open.
- A Recall to a building whose door cannot open now sets you at the edge of the town, not inside a wall.
- If a respawn, a load or a jump cannot place you, the game now sets you down on the nearest open ground and tells you.
  You are no longer left nowhere.
- On the realm, `/unstuck` tells you when you are busy. It spends its wait only when it works.
- Shop counters, yards, shelves and taverns open again.
- The **Trade** and **Looking for Group** chat channels work again.
- The online sync card no longer offers to switch off a setting that the realm holds.
- Old product names in update messages and option text now read Tamriel Unbound.
- When you sell a house with its furniture, you get back half of what you paid for each piece. *(server)*
- On the realm, the hall of a guild chapter can now be confirmed, and guild receipts count toward chapter reputation and
  Merit. Motherlode strikes work too. *(server)*
- On the realm, the price of a house now comes from the building itself. Many town houses that cost the lowest price now
  cost what their size says. *(server)*
- Bank payments now check that the money is really in the account.
- On the realm, your health bar no longer shows full for a moment when you sign in hurt.
- On the realm, a wand that heals now heals you on the server too when you use it directly.
- On the realm, a wand or other item that the realm refuses to cast now tells you that the realm does not know it yet. A
  wand you just looted works on the realm within about a second.
- Online, a spell the realm refuses no longer costs you its magicka.
- On the realm, a spell that you buy, make or move in your spellbook works on the foes of the open world at once.
  Before, the realm could refuse it for up to three minutes. *(server)*
- On the realm, a stock spell that you renamed or gave a new icon casts at the foes of the open world again. Before, the
  realm said that it did not know the spell. *(server)*
- On the realm, after two quick shields or resists of different kinds, the icon of the second no longer drops while it
  is still active.
- On the realm, a poisoned arrow uses its poison only if it lands and draws blood, as in Thine Own Tale. *(server)*
- Kills are no longer lost when the realm stores them slowly. The loot pile, your kill credit and your Renown share are
  saved a few seconds later, and the pile appears then. *(server)*
- After a server restart, your character, other players and creatures no longer stop on your screen. A game tab that
  stays hidden for a long time now stays connected.
- On the realm, if your connection drops a second time in one session, the game reconnects as fast as it did the first
  time.
- On the market, a purchase in gold, of goods or of materials, no longer fails with a server error. *(server)*
- Rent, homes, the market, guild dues, refunds and the guild vault no longer mark the rest of your gold as unexplained.
  Such a mark could hold a character from trades and the market. *(server)*
- If the realm lost the last save of a character, it now refuses the next save of that character. It asks you to contact
  support. *(server)*
- On the desktop app, an update that failed to install once no longer holds back later updates.
- On the desktop app, a download that stalls is tried again within the hour. A finished update now installs before you
  play, not when you quit.
- Your game no longer freezes for a moment when you leave a dungeon.
- Arrivals by teleport, Recall, ship passage or a load stall less. The world builds round you over more frames.
- The desktop app frees memory when you go back to the title screen.

### Security
- The desktop app runs on a supported release of Electron, with current security fixes.
- Sign-in and account recovery are better protected. After too many wrong passwords for one name, the realm turns more
  tries away. A correct password never counts against you. *(server)*
- A password change or new recovery codes count only the wrong tries. *(server)*
- A password needs at least 12 characters. The realm refuses a password that is known from public breaches. *(server)*
- A link that names a different game server is ignored, unless it names one you already use. Your sign-in never goes to
  a server you did not choose.
- Release builds no longer open developer test links.
- A crafted piece that is listed, on its way to a buyer or offered in a trade cannot be tempered, mended, salvaged or
  disenchanted. *(server)*
- A piece you salvaged can no longer be sold, listed, put up for auction, bought, disenchanted or tempered. The market
  says that the piece is gone. *(server)*
- A salvaged piece in a home or on a display shows no maker's mark and no history. *(server)*
- While a save is under review, its character cannot sell a house, put items into a chest or claim deeded houses.
  *(server)*

### Removed
- The Motion Blur options are gone, because the game never drew motion blur.
- The game no longer loads mod packs or translations that you add yourself. Every mod comes with the game.
- An optional level-up rule from a later Elder Scrolls game is gone. A character that used it switches to the classic
  level-up and keeps a level-up it already earned.
- Cosmetic aura rings and a title set that never reached players are removed. *(server)*
- Handheld gun art, sounds and tools are removed.

## 2026-11-05

- Monsters drop a little less gold.
- The Dwarven Thunderlock, the Pistolet and the Sky-Ketch airship raid have been removed.

## 2026-11-04

- The new Tamriel Unbound look: one interface style, the text wordmark on the title screen, launcher and site.
