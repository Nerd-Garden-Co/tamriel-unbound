// THE TAVERN DOOR — which innkeeper panel the player sees, and the ONE
// place that builds either. The same fork ui/tradeDoor.js and
// ui/inventoryDoor.js already close for the shop and the pack: the
// classic screen is tavernWindow.js's canvas window over TVRN00I0, and
// the enhanced skin is enhancedTavern.js's DOM screen. A host builds
// the hooks bag once (see the doc comment above `TavernWindow` in
// tavernWindow.js) and hands it here.

import { mountEnhancedChunk } from './enhanced/enhancedChunk.js';
import { registerOverlay } from './enhanced/enhancedOverlays.js';
import { TavernWindow, preloadTavernArt, tavernArtLoaded } from './tavernWindow.js';
import { noteFirstUse } from '../systems/tutorials.js';   // TUT1: the first touch of a system pops its tutorial page
import { innBoardAsk, innTakeAsk, innSleptAsk, innNightAsk, innNightSleptAsk } from '../systems/housing/housingClient.js';
import { innBedHouseOf, innLayoutStampOf } from '../systems/housing/innBeds.js';
import { walletReserve } from '../net/realm/realmGoldLaw.js';
import { collectHousingPurse } from '../systems/housing/housingCollect.js';
import { HOUSING_TEXT } from '../systems/housing/housingText.js';

export { preloadTavernArt };

/** A take's own request id (the service keeps an act by it, so a lost answer asked again is the same take). */
export function mintInnRid(rand = (b) => globalThis.crypto.getRandomValues(b)) {
  const b = new Uint8Array(16);
  rand(b);
  return `i${[...b].map((x) => (x % 36).toString(36)).join('')}`;
}

// The inn's door online: every answer (the beds, who holds them, the week's price) is the housing service's, so a
// client that lies about a bed changes nothing but its own screen.
export function createInnBedDoor({ housing = () => null, place, character, realm = () => null, wallet = () => null, onLeases = () => {}, onBoard = () => {}, say = () => {}, now = () => Date.now(), rid = () => mintInnRid() }) {
  let cache = null;
  let asking = null;
  let collecting = null;
  let refusedSaid = null;
  const keyOf = (p) => (p ? `${innBedHouseOf(p.mapId, p.buildingKey)}|${innLayoutStampOf(p.layout)}` : null);
  const here = () => { const k = keyOf(place()); return k && cache?.key === k ? cache : null; };
  const askOf = (p) => ({ mapId: p.mapId, buildingKey: p.buildingKey, block: p.block, quality: p.quality, layout: innLayoutStampOf(p.layout) });
  const door = {
    board: () => here()?.inn ?? null,
    leases: () => here()?.leases ?? null,
    nowS: () => Math.floor(now() / 1000),
    say: (line) => say(line),
    letBeds: () => (door.board()?.beds ?? []).filter((b) => b.let).map((b) => b.room),
    mine: () => { const b = (door.board()?.beds ?? []).find((x) => x.mine); return b ? { bed: b.room, lease: b.mine } : null; },
    read() {
      const p = place(), c = character(), key = keyOf(p), H = housing();
      if (!p || !c || !H) return Promise.resolve(null);
      if (asking?.key === key) return asking.promise;
      const promise = Promise.resolve(innBoardAsk(H, { character: c, ...askOf(p) })).then((r) => {
        if (asking?.key === key) asking = null;
        if (!r?.ok || !r.data?.inn) return null;
        cache = { key, inn: r.data.inn, leases: Array.isArray(r.data.leases) ? r.data.leases : null };
        if (cache.leases) onLeases(cache.leases);   // an answer that lists no leases says nothing of them, never that all have ended
        onBoard(cache.inn);
        if (Number.isSafeInteger(r.data.purse) && r.data.purse > 0) door.collect();   // what the service holds for this character: its refunds
        return cache.inn;
      }).catch((e) => {
        // a read that broke is asked again at the next door, never left standing as this tavern's answer
        if (asking?.key === key) asking = null;
        console.error('[inn] the board did not read', e);
        return null;
      });
      asking = { key, promise };
      return promise;
    },
    // The held purse, asked once at a time on the realm record: the service counts what it pays, and a purse already
    // taken answers nothing owed. A refusal is said once, until a collect pays.
    collect() {
      if (collecting) return collecting;
      collecting = collectHousingPurse({ door: housing(), realm: realm(), wallet: wallet(), character: character(), rid })
        .then((r) => {
          if (r.ok && r.gold > 0) { refusedSaid = null; say(HOUSING_TEXT.collected(r.gold)); }
          else if (!r.ok && r.error !== 'no-act' && refusedSaid !== r.error) { refusedSaid = r.error; say(HOUSING_TEXT.collectRefusal(r.error)); }
          return r;
        })
        .catch((e) => { console.error('[inn] the purse was not collected', e); return null; })
        .finally(() => { collecting = null; });
      return collecting;
    },
    async take(bed) {
      const p = place(), c = character(), inn = door.board(), H = housing();
      if (!p || !c || !inn || !H) return { ok: false, error: 'offline' };
      const act = realm(), w = wallet(), id = rid(), house = innBedHouseOf(p.mapId, p.buildingKey);
      const cost = inn.starter_weeks > 0 ? 0 : inn.price;   // an account's first bed is on the house, the board says
      const ask = (at) => innTakeAsk(H, { character: c, realm: at, rid: id, house, bed, ...askOf(p) });
      // nothing is refused here: where the purse or the realm would refuse, the service is asked and its word is shown
      let r = null;
      try {
        r = act && w ? await act({
          reserve: walletReserve(w, cost).reserve,
          // what the service moved stands where it differs from the board's (a haggle read off the realm save); a service
          // that names no `paid` charged the lease's price
          apply: (res) => {
            const l = res?.data?.lease;
            const paid = Number.isSafeInteger(l?.paid) ? l.paid : l?.price;
            if (Number.isSafeInteger(paid) && paid > cost) w.pay(paid - cost);
            else if (Number.isSafeInteger(paid) && paid < cost) w.credit?.(cost - paid);
          },
          call: ask,
        }) : await ask(null);
      } catch (e) {
        console.error('[inn] the take did not run', e);
        return { ok: false, error: 'offline' };
      }
      await door.read();
      return r?.ok ? { ok: true, lease: r.data?.lease ?? null } : { ok: false, error: r?.error ?? 'server' };
    },
    async slept() {
      const p = place(), c = character(), m = door.mine(), H = housing();
      if (!p || !c || !m || !H) return null;
      let r = null;
      try {
        r = await innSleptAsk(H, { character: c, house: innBedHouseOf(p.mapId, p.buildingKey), bed: m.bed, layout: innLayoutStampOf(p.layout) });
      } catch (e) {
        console.error('[inn] the night was not touched', e);
        return null;
      }
      if (r?.ok && r.data?.lease?.state) await door.read();
      return r;
    },
    // the night's room is sold on the realm act as a bed is: the offer's gold held while the house answers, then the
    // gold the house moved stands
    async rentNight({ days, home = false, max = null, cost = 0 }) {
      const p = place(), c = character(), H = housing();
      if (!p || !c || !H) return { ok: false, error: 'no-door' };
      const act = realm(), purse = wallet(), nightRid = rid(), house = innBedHouseOf(p.mapId, p.buildingKey);
      const asked = (record) => innNightAsk(H, { character: c, realm: record, rid: nightRid, house, days, home, max, ...askOf(p) });
      let r = null;
      try {
        const settle = (res) => {
          const moved = res?.data?.paid;
          if (!Number.isSafeInteger(moved) || moved === cost) return;
          if (moved > cost) purse.pay(moved - cost); else purse.credit?.(cost - moved);
        };
        r = act && purse ? await act({ reserve: walletReserve(purse, cost).reserve, apply: settle, call: asked }) : await asked(null);
      } catch (e) {
        console.error('[inn] the night was not rented', e);
        return { ok: false, error: 'offline' };
      }
      if (!r?.ok) return { ok: false, error: r?.error ?? 'server' };
      const d = r.data ?? {};
      return { ok: true, night: d.night ?? null, price: d.price, paid: d.paid, free: d.free === true, heartsDay: d.hearts_day === true };
    },
    async spendNight() {
      const p = place(), c = character(), H = housing();
      if (!p || !c || !H) return null;
      let r = null;
      try {
        r = await innNightSleptAsk(H, { character: c, rid: rid(), house: innBedHouseOf(p.mapId, p.buildingKey) });
      } catch (e) {
        console.error('[inn] the night was not counted', e);
        return null;
      }
      return r?.ok ? r.data?.night ?? null : null;
    },
  };
  return door;
}

/** The gate a host asks before it opens the panel. The classic window
 *  cannot draw without TVRN00I0; the enhanced one reads no ARENA2 at
 *  all - same law as ui/tradeDoor.js's `tradeDoorReady`. */
export function tavernDoorReady() {
  return true;
}

/** Build the panel this skin wears. `hooks` is tavernWindow.js's own
 *  hooks bag, unchanged. */
export function createTavernWindow(hooks = {}) {
  noteFirstUse('tavern');   // TUT1
  if (typeof document !== 'undefined') {
    return enhancedTavernOverlay(hooks);
  }
  return new TavernWindow(hooks);
}

/** THE ENHANCED PANEL, wrapped in the generic overlay-window shape
 *  every host's frame already drives - the same wrapper
 *  ui/tradeDoor.js builds around `mountEnhancedTrade`. */
function enhancedTavernOverlay(hooks) {
  let fired = false;
  let view = null;

  const host = document.createElement('div');
  host.id = 'enhanced-tavern';
  host.style.cssText = 'position:fixed;inset:0;z-index:13;background:transparent;overflow:hidden';
  document.body.append(host);
  let unregister = () => {};

  const close = () => {
    if (fired) return;
    unregister();
    view?.unmount();
    view = null;
    host.remove();
    fired = true;   // last: `done` must not read true while the DOM is up
    // TavernWindow's own `_close` calls `hooks.onClose` (unlike the
    // trade window's inert one) - it is how the host clears
    // `interiorOverlay`, so the enhanced skin owes it the same call.
    hooks.onClose?.();
  };
  unregister = registerOverlay(close);

  hooks.onExit = close;
  const overlay = {
    isChoiceWindow: true,
    hooks,
    get done() { return fired; },
    input() { /* the view's own capture keydown owns the keyboard */ },
    click() { /* the view is a fixed opaque div; pointers never get here */ },
    wheel() { /* the view has nothing to wheel */ },
    hover() { /* the view has its own :hover, and no canvas to hit-test */ },
    tick() { /* nothing on this screen moves on a clock */ },
    draw() { /* DOM, not canvas */ },
    dispose() { close(); },
  };

  mountEnhancedChunk({
    load: () => import('./enhanced/enhancedTavern.js'),
    mount: ({ mountEnhancedTavern }) => {
      view = mountEnhancedTavern(host, hooks);
    },
    alive: () => !fired, host, onDismiss: () => { host.remove(); fired = true; }, label: 'tavern',
  });

  return overlay;
}
