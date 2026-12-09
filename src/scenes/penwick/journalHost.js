// the Landmark Journal's HOST [LandmarkJournalItem::UseItem, LandmarkJournalPopupWindow, ListPickerWindow,
// SaveData] over systems/penwick/landmarkJournal.js: the books of remembered spots (one a town, one a dungeon), the
// popup's three buttons, the picker's rows, the journey after a pick landed as acts (the fade, the teleport, the
// footfalls or the ride, the game time and the fatigue taken, the streets' or the passages' incident), the remember
// and the forget. `deps`: now(), roll(), player() {pos, insideDungeon, inTown, locationKey, locationType, enemiesNear,
// submerged, grounded, carriedWeight, maxEncumbrance, fatigue, paralyzed, teleporterExits, hasHorse, hasCart,
// onExteriorPath, winter, snowFreeClimate, streetwise, pickpocket, luck, level, speed, athleticism,
// improvedAthleticism, acuteHearing, improvedAcuteHearing, night, crimeWave, plagueOngoing, gold}.
import * as L from '../../systems/penwick/landmarkJournal.js';

/** The rolls a journey may read at most (the law reads them in the IL's order and says how many it took). */
export const JOURNEY_ROLLS = 12;

export function createJournalHost(deps) {
  let acts = [];
  const emit = (a) => { acts.push(a); return a; };
  /** The books: locationKey -> [{name, position}] (the town's key is region/name; a dungeon's its own key). */
  const books = new Map();
  const st = { open: null };
  const bookOf = (key) => { if (!books.has(key)) books.set(key, []); return books.get(key); };
  const say = (m) => emit(typeof m === 'string' ? { act: 'hud', text: m, args: [] } : { act: 'hud', text: m.key, args: [m.arg] });

  return {
    books,
    state: st,
    drain() { const a = acts; acts = []; return a; },
    /** [::UseItem]: the refusal said, or the popup opened on the book. */
    use() {
      const p = deps.player();
      const r = L.useRefusal({ enemiesNear: p.enemiesNear, submerged: p.submerged, grounded: p.grounded, carriedWeight: p.carriedWeight, maxEncumbrance: p.maxEncumbrance, fatigue: p.fatigue, paralyzed: p.paralyzed, insideDungeon: p.insideDungeon, teleporterExits: p.teleporterExits, playerPos: p.pos, inTown: p.inTown });
      if (r.refusal) { say(r.refusal); return false; }
      const locations = bookOf(p.locationKey);
      st.open = { book: r.book, key: p.locationKey };
      emit({ act: 'sound', clip: L.JOURNAL_SOUNDS.open });
      emit({ act: 'popup', book: r.book, buttons: L.popupButtons(locations, p.pos) });
      return true;
    },
    /** The popup's Travel: the picker over the sorted names. */
    travel() {
      if (!st.open) return null;
      const rows = L.sortedByName(bookOf(st.open.key)).map((l) => l.name);
      emit({ act: 'sound', clip: L.JOURNAL_SOUNDS.click });
      emit({ act: 'picker', rows });
      return rows;
    },
    /** [ListPickerWindow's pick]: the journey to the picked row. */
    pick(index) {
      if (!st.open) return null;
      const sorted = L.sortedByName(bookOf(st.open.key));
      const spot = sorted[index];
      if (!spot) return null;
      const p = deps.player();
      emit({ act: 'sound', clip: L.JOURNAL_SOUNDS.click });
      const rolls = Array.from({ length: JOURNEY_ROLLS }, () => deps.roll());
      const j = L.journey({ playerPos: p.pos, target: spot.position, insidePlace: p.insideDungeon, insideDungeon: p.insideDungeon, hasHorse: p.hasHorse, hasCart: p.hasCart, onExteriorPath: p.onExteriorPath, winter: p.winter, snowFreeClimate: p.snowFreeClimate, streetwise: p.streetwise, night: p.night, carriedWeight: p.carriedWeight, maxEncumbrance: p.maxEncumbrance, speed: p.speed, athleticism: p.athleticism, improvedAthleticism: p.improvedAthleticism, luck: p.luck, level: p.level, crimeWave: p.crimeWave, plagueOngoing: p.plagueOngoing, pickpocket: p.pickpocket, gold: p.gold, locationType: p.locationType, acuteHearing: p.acuteHearing, improvedAcuteHearing: p.improvedAcuteHearing }, L.rollsOf(rolls));
      st.open = null;
      emit({ act: 'close' });
      if (!j.plan.moved) return j;
      emit({ act: 'fade' });
      emit({ act: 'teleport', target: j.plan.target });
      if (j.plan.ride) emit({ act: 'ride', ride: j.plan.ride, clip: j.plan.sound, ms: L.RIDE_PLAY_MS });
      else emit({ act: 'footsteps', clip: j.plan.sound, count: L.FOOTSTEPS_PLAYED, firstMs: L.FOOTSTEP_FIRST_MS, gapMs: L.FOOTSTEP_GAP_MS });
      emit({ act: 'raiseTime', seconds: j.cost.seconds });
      emit({ act: 'fatigue', amount: j.cost.fatigue });
      const inc = j.incident;
      if (inc.kind === 'dungeon') {
        if (inc.incident) emit({ act: 'disease', pick: inc.diseases });
      } else {
        const first = inc.first;
        if (first.kind === 'thugs' && first.incident && !first.averted) emit({ act: 'spawnThugs', types: first.spawn, count: L.THUG_SPAWN.count, minDistance: L.THUG_SPAWN.minDistance, maxDistance: L.THUG_SPAWN.maxDistance });
        if (first.kind === 'plague' && first.incident) emit({ act: 'disease', pick: [first.disease] });
        if (first.kind === 'cutpurse' && first.incident) {
          for (const [skill, n] of first.tallies) emit({ act: 'tally', skill, n });
          if (first.goldLost > 0) emit({ act: 'gold', amount: -first.goldLost });
          if (first.snatched && first.snatched.item) emit({ act: 'snatched', item: first.snatched.item, gold: first.snatched.gold });
        }
      }
      for (const m of inc.messages) say(m);
      return j;
    },
    /** The popup's Remember: the name asked; [InputMessageBox_OnGotUserInput] with it. */
    remember(name) {
      if (!st.open) return false;
      const p = deps.player();
      const book = bookOf(st.open.key);
      const r = L.rememberSpot(book, name, p.pos);
      if (r.remembered) { books.set(st.open.key, r.locations); emit({ act: 'sound', clip: L.JOURNAL_SOUNDS.remember }); }
      st.open = null;
      emit({ act: 'close' });
      return r.remembered;
    },
    /** The popup's Forget: every spot within reach. */
    forget() {
      if (!st.open) return 0;
      const p = deps.player();
      const book = bookOf(st.open.key);
      const left = L.forgetSpots(book, p.pos);
      const gone = book.length - left.length;
      books.set(st.open.key, left);
      if (gone > 0) emit({ act: 'sound', clip: L.JOURNAL_SOUNDS.forget });
      st.open = null;
      emit({ act: 'close' });
      return gone;
    },
    close() { st.open = null; emit({ act: 'close' }); },
    /** [SaveData]: the books, keyed. */
    save() { return [...books.entries()].filter(([, l]) => l.length).map(([key, locations]) => ({ key, locations: locations.map((l) => ({ name: l.name, position: [...l.position] })) })); },
    load(rows) { books.clear(); for (const r of rows ?? []) books.set(r.key, r.locations.map((l) => ({ name: l.name, position: [...l.position] }))); },
  };
}
