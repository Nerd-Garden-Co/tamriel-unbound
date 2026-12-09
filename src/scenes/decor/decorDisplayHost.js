// @ts-check
// THE DISPLAY HOST - the room's fixtures and their slots, a piece hung in one, taken down
// to use (one press: the real thing is back in the pack) and put back in the same slot, the emptied slot kept as an
// outline. Offline the mounts are the save's (the room's record, the item in the room's own pool as DECOR2a keeps a
// stood thing); online the account service's (the item in its bin - a member who takes it down gets the thing, the
// wall empties for everyone at once). Every seam is a dep, so the pins drive it headless (test/decorFakes.mjs's
// manner); worldModes.js hands the live ones (the one-liners are DECOR-B-report.md's queue).
import {
  displayMay, displayRoomHang, displayRoomTake, displayMountOf, displayRoomOf, displayOutlineOf, displaySlotFrame, displaySlotList,
  displayMountIn, displayTakeIsTheft, displayTheftOffline, displayCustodyOf, displayReturnOf, mintDisplayId, DISPLAY_OWNER_GUILD,
} from '../../net/decorDisplayLaw.js';
import { displayHangOf, displayFixtureOfPiece, displaySlotRows, displayFirstSlotFor } from '../../systems/decor/decorDisplay.js';
import { displayFixtureByModel } from '../../systems/decor/decorDisplayIndex.js';
import { decorItemName } from '../../systems/decor/decorItems.js';
import { t } from '../../systems/textManager.js';
import { getPref } from '../../systems/uiPrefs.js';
import { outlineAlpha, OUTLINE_ALPHA_PREF } from '../../systems/decor/outlineAlpha.js';   // the outline dimmed to the player's pref, never past the rule

/** The words the host says. */
export const DISPLAY_LINES = Object.freeze({
  hung: (name) => t('decor.display.hung', '{name} hung.', { name }),
  taken: (name) => t('decor.display.taken', '{name} is back in your pack - the slot stays for it.', { name }),
  put: (name) => t('decor.display.put', '{name} put back.', { name }),
  noSlot: () => t('decor.display.noSlot', 'No free slot takes it.'),
  shut: () => t('decor.display.shut', 'That is not yours to take.'),
  rank: () => t('decor.display.rank', 'Your rank in the guild does not reach it.'),
  theft: () => t('decor.display.theft', 'You take what is not yours.'),
  refused: () => t('decor.display.refused', 'It could not be done.'),
});

/** The refusal words by the law's and the service's one-word answers. */
export function displayRefusal(error) {
  if (error === 'display-shut') return DISPLAY_LINES.shut();
  if (error === 'display-rank') return DISPLAY_LINES.rank();
  if (error === 'display-theft') return DISPLAY_LINES.theft();
  if (error === 'display-slot' || error === 'display-fit' || error === 'display-taken' || error === 'display-cap') return DISPLAY_LINES.noSlot();
  return DISPLAY_LINES.refused();
}

/**
 * @param {{
 *   room: () => ({ kind: string, mapId?: number, buildingKey?: number, role: string, rank?: number|null, rules?: any }|null),
 *   pieces: () => any[], mounts: () => any[], setMounts: (list: any[]) => void,
 *   pool: { keepOwn: (id: string, item: any) => void, takeOwn: (id: string) => any },
 *   packHas: (item: any) => boolean, packTake: (item: any) => any, packGive: (item: any) => void,
 *   door?: any, online?: () => boolean, character?: () => string, holder?: () => string, realm?: () => any, rid?: () => string,
 *   now?: () => number, say?: (line: string) => void, crime?: (id: number) => void, markStolen?: (item: any) => void,
 *   visit?: () => any, identity?: () => any, rand?: () => number,
 * }} deps
 */
export function createDecorDisplayHost(deps) {
  const online = () => !!deps.online?.() && !!deps.door;
  const holder = () => deps.holder?.() ?? '';
  /** @type {Map<string, { fixture: string, n: number, item: any }>} the slots this character emptied - put back goes there */
  const emptied = new Map();

  const fixtureOf = (pieceId) => {
    const piece = deps.pieces().find((p) => p.id === pieceId) ?? null;
    const fixture = piece ? displayFixtureOfPiece(piece) : null;
    return piece && fixture ? { piece, fixture } : null;
  };
  const radiusOf = (piece) => displayFixtureByModel(piece.model)?.size?.radius ?? 1;
  const mayOf = (act, mount = null) => {
    const r = deps.room();
    if (!r) return { error: 'display-shut' };
    return displayMay({ act, role: r.role, rank: r.rank ?? null, rules: r.rules ?? null, mount, by: holder() });
  };
  const refuse = (error) => { deps.say?.(displayRefusal(error)); return false; };

  async function hang(pieceId, item, n = null, act = 'hang') {
    const f = fixtureOf(pieceId);
    if (!f || !deps.packHas(item)) return refuse('display-fixture');
    const may = mayOf(act);
    if (!may.ok) return refuse(may.error);
    const as = displayHangOf(item, deps.identity?.());
    if (!as) return refuse('display-fit');
    const mounts = deps.mounts();
    const slot = n ?? displayFirstSlotFor(f.fixture, pieceId, mounts, as.row);
    if (slot == null) return refuse('display-slot');
    const r = deps.room();
    const owner = r?.kind === 'hall' && r.role === 'guild' && act === 'hang' && r.rules?.asGuild ? DISPLAY_OWNER_GUILD : holder();
    const mount = displayMountOf({ id: mintDisplayId(deps.rand), fixture: pieceId, n: slot, item: as.item, owner, by: holder(), at: Math.floor(deps.now?.() ?? 0) });
    if (!mount) return refuse('display-item');
    const judged = displayRoomHang(mounts, mount, f.fixture, as.row);
    if ('error' in judged) return refuse(judged.error);
    const visit = deps.visit?.();
    if (online() && displayCustodyOf({ online: true }) === 'bin') {
      const res = await deps.door[act]({ mapId: r.mapId, buildingKey: r.buildingKey, character: deps.character?.(), realm: deps.realm?.() ?? null, mount: { ...mount, uid: item.uid ?? null }, rid: deps.rid?.() });
      if (!res?.ok) return refuse(res?.error);
      if (deps.visit?.() !== visit) return false;
      const stood = displayMountOf(res.data?.mount) ?? mount;
      deps.packTake(item);
      deps.setMounts(displayRoomOf([...mounts, stood]) ?? judged.mounts);
    } else {
      const moved = deps.packTake(item);
      if (!moved) return refuse('display-item');
      deps.pool.keepOwn(mount.id, moved);
      deps.setMounts(judged.mounts);
    }
    emptied.delete(`${pieceId}:${slot}`);
    deps.say?.((act === 'put' ? DISPLAY_LINES.put : DISPLAY_LINES.hung)(decorItemName(mount.item) ?? ''));
    return true;
  }

  async function take(mountId) {
    const mounts = deps.mounts();
    const mount = mounts.find((m) => m.id === mountId) ?? null;
    if (!mount) return refuse('no-display');
    const r = deps.room();
    const may = mayOf('take', mount);
    if (!may.ok) {
      const crime = displayTakeIsTheft({ may, role: r?.role });
      if (crime != null && !online() && displayTheftOffline()) {
        // offline the thief gets the thing and the crime; online the service never hands it over
        deps.crime?.(crime);
        const taken = displayRoomTake(mounts, mountId);
        if ('error' in taken) return refuse(taken.error);
        const item = deps.pool.takeOwn(mountId);
        if (item) { deps.markStolen?.(item); deps.packGive(item); }
        deps.setMounts(taken.mounts);
        deps.say?.(DISPLAY_LINES.theft());
        return true;
      }
      return refuse(may.error);
    }
    const visit = deps.visit?.();
    let item = null;
    if (online() && displayCustodyOf({ online: true }) === 'bin') {
      const res = await deps.door.take({ mapId: r.mapId, buildingKey: r.buildingKey, character: deps.character?.(), realm: deps.realm?.() ?? null, id: mountId, rid: deps.rid?.() });
      if (!res?.ok) return refuse(res?.error);
      if (deps.visit?.() !== visit) return false;
      item = res.data?.item ?? null;
    } else {
      item = deps.pool.takeOwn(mountId);
    }
    const taken = displayRoomTake(mounts, mountId);
    if ('error' in taken) return refuse(taken.error);
    if (item) deps.packGive(item);
    deps.setMounts(taken.mounts);
    emptied.set(`${mount.fixture}:${mount.n}`, { fixture: mount.fixture, n: mount.n, item: mount.item });
    deps.say?.(DISPLAY_LINES.taken(decorItemName(mount.item) ?? ''));
    return true;
  }

  /** PUT BACK - the same slot it came from when this character emptied one that takes it, else any free slot. */
  async function put(pieceId, item, n = null) {
    const back = n ?? [...emptied.values()].find((e) => e.fixture === pieceId && e.item.t === item?.templateIndex)?.n ?? null;
    return hang(pieceId, item, back, 'put');
  }

  /** Every free slot of every fixture standing, as the outlines the room draws (the slot stays). */
  function outlines() {
    const mounts = deps.mounts();
    const out = [];
    for (const p of deps.pieces()) {
      const fixture = displayFixtureOfPiece(p);
      if (!fixture) continue;
      for (const s of displaySlotList(fixture)) {
        if (displayMountIn(mounts, p.id, s.n)) continue;
        const o = displayOutlineOf(fixture, p.id, s.n);
        const frame = displaySlotFrame(fixture, s.n, radiusOf(p));
        if (o && frame) out.push({ ...o, alpha: outlineAlpha(getPref(OUTLINE_ALPHA_PREF), o.alpha), ...frame, recent: emptied.has(`${p.id}:${s.n}`) });
      }
    }
    return out;
  }

  /** Every mount standing with where it hangs on its fixture - what the room draws (a mount's picture at the slot's frame). */
  function frames() {
    const out = [];
    for (const m of deps.mounts()) {
      const f = fixtureOf(m.fixture);
      if (!f || !f.fixture.visible) continue;
      const frame = displaySlotFrame(f.fixture, m.n, radiusOf(f.piece));
      if (frame) out.push({ mount: m, piece: f.piece, ...frame });
    }
    return out;
  }

  /** The panel's model for one fixture: its slots, what hangs where, what the actor may do. */
  function model(pieceId) {
    const f = fixtureOf(pieceId);
    if (!f) return null;
    const mounts = deps.mounts();
    return {
      id: pieceId, fixture: f.fixture.id, display: f.fixture.display, visible: f.fixture.visible,
      slots: displaySlotRows(f.fixture, pieceId, mounts).map((s) => ({ n: s.n, kind: s.kind, fit: s.fit, mount: s.mount, name: s.mount ? decorItemName(s.mount.item) : null, outline: !s.mount })),
      mayHang: !!mayOf('hang').ok, mayTake: (m) => !!mayOf('take', m).ok,
    };
  }

  /** Online: the service's list read into the room. */
  async function refresh() {
    const r = deps.room();
    if (!online() || !r) return false;
    const res = await deps.door.list({ mapId: r.mapId, buildingKey: r.buildingKey, character: deps.character?.() });
    if (!res?.ok) return false;
    deps.setMounts(displayRoomOf(res.data?.mounts ?? []) ?? []);
    return true;
  }

  /** A sale, an eviction, a plot lost: every mount back to its owner (offline: the pool's things to the pack). */
  function strays() {
    const groups = displayReturnOf(deps.mounts());
    if (!online()) {
      for (const [, list] of groups) for (const m of list) { const item = deps.pool.takeOwn(m.id); if (item) deps.packGive(item); }
      deps.setMounts([]);
    }
    return groups;
  }

  return { hang, take, put, outlines, frames, model, refresh, strays, fixtureOf, emptied: () => [...emptied.values()] };
}
