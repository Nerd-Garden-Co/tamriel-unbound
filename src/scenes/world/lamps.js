// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - lamps (tools/world-carve.mjs, WORLD.JS TIDY 3).
// makeLamps(deps) takes the host names the moved text captured, by name, and gives back the definitions world.js binds where they stood.
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
// and the LAMP HUNT's host - the keeper's lamp placed on the built towns' streets by the day's draw
// (systems/lampHunt.js), drawn as two billboard batches a pixel (lit, and dim for the ones this character found), the
// walk-over counted through the same LAMPS1 store and carrier. `renderer` and `getTexture` are optional: without them
// the hunt still places and counts (tests, a host with no scene), only nothing is drawn.
import { createLampWalk } from '../../systems/lampPoles.js';
import { createLampHunt, noteLampVisit, LAMP_HUNT_RECORDS, LAMP_DIM } from '../../systems/lampHunt.js';
import { LAMP_ARCHIVE, LAMP_CLASSIC } from '../../systems/lampKeeper.js';
import { announceHonour } from '../../ui/lootBanner.js';
import { billboardSize } from '../../world/rmbFlats.js';
import { flatBatchAabb } from '../../render/frustum.js';
import { skyMinutes } from '../../systems/worldTick.js';

/** LH1: the game day the draw is seeded by - the sky's clock (TIME1), the one a shared room shares. */
const lampHuntDay = () => Math.floor(skyMinutes() / 1440);

export function makeLamps({ _accountLamp, built, chatNotice, state, renderer = null, getTexture = null, day = lampHuntDay }) {
  /** (systems/lampPoles.js): THE LAMP WALK - the street's lamp-posts stood beside, counted once per character on the
   *  save, each new one reported to the account service as the count so far; the title at 500 said and raised as a loot
   *  banner. Offline the walk still counts (the save's), and only the title waits for a service. */
  const lampWalk = createLampWalk({
    claim: _accountLamp ? (poles) => _accountLamp.claim(poles) : null,
    account: () => _accountLamp?.account() ?? null,
    say: (text) => chatNotice(text),
    announce: (kind, key) => announceHonour(kind, key),
  });

  /** the built pixels' posts under the live translation, one scratch record handed over (the law reads a key and a distance). */
  const _lampPole = { key: '', x: 0, z: 0 };

  function* lampPolesNear() {
    for (const p of built.values()) {
      if (!p.lampPoles?.length) continue;
      const tr = state.pixelTranslation(p.px, p.py);
      for (const l of p.lampPoles) { _lampPole.key = l.key; _lampPole.x = l.x + tr[0]; _lampPole.z = l.z + tr[2]; yield _lampPole; }
    }
  }

  /** the keeper's lamp (the classic 197_6's own pixels) uploaded once under LAMP_ARCHIVE - lit at record 0, dim at 1. */
  let _lampArt = null;
  const lampArt = () => {
    if (_lampArt || !renderer || !getTexture) return _lampArt;
    _lampArt = (async () => {
      const t = await getTexture(LAMP_CLASSIC.archive);
      if (!t || LAMP_CLASSIC.record >= t.recordCount) return null;
      const lit = t.getColor32(t.getDFBitmap(LAMP_CLASSIC.record, 0), 0);
      const dim = { width: lit.width, height: lit.height, colors: new Uint8ClampedArray(lit.colors) };
      for (let i = 0; i < dim.colors.length; i += 4) { dim.colors[i] *= LAMP_DIM; dim.colors[i + 1] *= LAMP_DIM; dim.colors[i + 2] *= LAMP_DIM; }
      renderer.uploadTexture(LAMP_ARCHIVE, LAMP_HUNT_RECORDS.lit, lit);
      renderer.uploadTexture(LAMP_ARCHIVE, LAMP_HUNT_RECORDS.found, dim);
      return { size: billboardSize(t, LAMP_CLASSIC.record) };
    })().catch((e) => { console.error('[lamps] lamp art failed:', e); return null; });
    return _lampArt;
  };

  const lampHunt = createLampHunt({ report: () => lampWalk.resend(), say: (text) => chatNotice(text) });

  const _lampSpot = { key: '', x: 0, z: 0 };
  function* lampsNear() {
    for (const p of built.values()) {
      const h = p._lampHunt;
      if (!h?.lamps.length) continue;
      const tr = state.pixelTranslation(p.px, p.py);
      for (const l of h.lamps) { _lampSpot.key = l.key; _lampSpot.x = l.x + tr[0]; _lampSpot.z = l.z + tr[2]; yield _lampSpot; }
    }
  }

  const dropLampBatches = (p) => {
    for (const b of p._lampHunt?.batches ?? []) { const i = p.batches.indexOf(b); if (i >= 0) p.batches.splice(i, 1); renderer?.destroyBatch(b); }
  };

  /** a pixel's lamps for the day - placed by the draw, drawn as the lit and the found batches, the batches the pixel's own (its teardown frees them). */
  function placeLamps(p, today) {
    if (p._lampHunt && p._lampHunt.day === today && !p._lampHunt.dirty) return;
    dropLampBatches(p);
    const lamps = lampHunt.placements(p.lampHunt.mapId, today, p.lampHunt.slots);
    noteLampVisit(p.lampHunt.mapId, today, lamps.map((l) => l.slot));
    const h = { day: today, lamps, batches: [], dirty: false };
    p._lampHunt = h;
    const art = lampArt();
    if (!art) return;
    void art.then((a) => {
      if (!a || p._lampHunt !== h || h.dirty) return;
      for (const [record, found] of [[LAMP_HUNT_RECORDS.lit, false], [LAMP_HUNT_RECORDS.found, true]]) {
        const centers = lamps.filter((l) => l.found === found).map((l) => [l.x, l.y, l.z]);
        if (!centers.length) continue;
        const batch = renderer.createBillboardBatch(LAMP_ARCHIVE, record, a.size, centers);
        batch._box = flatBatchAabb(centers, a.size);
        h.batches.push(batch);
        p.batches.push(batch);
      }
    });
  }

  /** each exterior frame - every built town placed for the day, then the walk-over; a find re-draws its pixel (the lamp dims for this character). */
  function lampHuntTick(feet) {
    const today = day();
    for (const p of built.values()) if (p.lampHunt?.slots.length) placeLamps(p, today);
    const hit = lampHunt.tick(feet, lampsNear());
    if (hit) for (const p of built.values()) { const l = p._lampHunt?.lamps.find((x) => x.key === hit.key); if (l) { l.found = true; p._lampHunt.dirty = true; placeLamps(p, today); } }
    return hit;
  }
  return { lampWalk, _lampPole, lampPolesNear, lampHunt, lampHuntTick, lampsNear };
}
