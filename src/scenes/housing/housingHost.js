// @ts-check
// THE HOUSING HOST - the one object world.js stands beside the online homes: it keeps the service's
// answers (my structures, deeds, plots and leases; a town's stead; a house's log), asks every act through the door
// (systems/housing/housingClient.js) under the character and a fresh request id, says the refusal's word or the act's,
// measures the placing ghost with the client's own reads (the road, the sites, the rise - the yard's lot's precedent) and
// judges it by the placing law before the service does, touches a deed on entering (the refresh clock), and builds the
// windows' models (systems/housing/housingWindows.js, houseWindow.js) so one press anywhere is `press('housing:...')`.
// Every seam is a dep so the test and the Rust twin (tuo-stages housing) drive it headless.
import { housingOn } from '../../systems/housing/housingSwitch.js';
import { HOUSING_TEXT } from '../../systems/housing/housingText.js';
import { placeGhost } from '../../systems/housing/placeLaw.js';
import { houseSignOf } from '../../systems/housing/houseSign.js';
import { plotWindowModel, placeWindowModel, decodeArg, HOUSING_WINDOW_TEXT as W } from '../../systems/housing/housingWindows.js';
import { houseWindowModel, signHouseOf, houseKeyOf } from '../../systems/housing/houseWindow.js';
import { DAY_S } from '../../systems/housing/housingTunables.js';

/** @typedef {{ post?: never }} _ */

/**
 * @param {{ client: any, character: () => string|null, holder: () => string, realm?: () => any, rid: () => string, now: () => number,
 *   on?: () => boolean, say?: (line: string) => void, refusal?: (why: string) => string, measure?: (a: any) => any, town?: () => ({ mapId: number, name: string }|null),
 *   who?: () => any, ask?: (what: string, arg?: any) => Promise<any> }} deps
 */
export function createHousingHost(deps) {
  const on = deps.on ?? (() => housingOn());
  const say = deps.say ?? (() => {});
  const refusal = deps.refusal ?? ((w) => HOUSING_TEXT.refusal(w));
  const nowS = () => Math.floor(deps.now() / 1000);
  /** @type {any} */ let list = null;
  /** @type {Map<number, any>} */ const steads = new Map();
  /** @type {Map<string, any>} */ const logs = new Map();
  /** @type {Map<string, string>} */ const pages = new Map();
  /** @type {Set<string>} */ const touched = new Set();
  /** @type {{ kind: string, cls: string|null, pixel: any, pos: number[], rot: number, near: any, rise: number }|null} */ let placing = null;
  /** @type {any} */ let placed = null;
  /** @type {{ key: string, rooms: any[]|null, buildingType: number|null }|null} */ let building = null;   // the house whose build panel is open, with the shell's rooms for its first build
  const base = () => ({ character: deps.character(), realm: deps.realm?.() ?? null });
  /** One act through the door: off = withheld; an error said in its word; `then` runs on ok (the list read again). */
  async function act(path, body, { word = null, then = null, reread = true } = {}) {
    if (!on()) { say(refusal('withheld')); return { ok: false, error: 'withheld' }; }
    const r = await deps.client[path]({ ...base(), ...body, rid: deps.rid() });
    if (!r?.ok) { say(refusal(r?.error ?? 'house-act')); return { ok: false, error: r?.error ?? 'house-act' }; }
    if (then) then(r);
    if (word) say(word);
    if (reread) await refresh();
    return r;
  }
  async function refresh() {
    if (!on()) return null;
    const r = await deps.client.list(base());
    if (r?.ok) list = r;
    return list;
  }
  async function stead(mapId) {
    if (!on()) return null;
    const r = await deps.client.steads({ ...base(), mapId });
    if (r?.ok) steads.set(mapId >>> 0, r);
    return steads.get(mapId >>> 0) ?? null;
  }
  async function log(key) {
    if (!on()) return null;
    const r = await deps.client.log({ ...base(), house: key });
    if (r?.ok) logs.set(key, r);
    return logs.get(key) ?? null;
  }
  /** A deed touched once a visit: the refresh clock reset (8.1). */
  async function touch(mapId, buildingKey) {
    const k = `${mapId >>> 0}:${buildingKey | 0}`;
    if (!on() || touched.has(k)) return null;
    touched.add(k);
    return deps.client.refresh({ ...base(), mapId: mapId >>> 0, buildingKey: buildingKey | 0 });
  }
  /** The ghost: the client's measures over the spot, every rule judged at once. */
  function ghost({ kind, cls = null, pixel, pos, rot = 0 }) {
    const m = deps.measure?.({ kind, cls, pixel, pos }) ?? { pixel, near: {}, rise: 0 };
    placing = { kind, cls, pixel: { ...pixel, ...m.pixel }, pos: [...pos], rot, near: m.near ?? {}, rise: m.rise ?? 0 };
    placed = null;
    return placeGhost(ask());
  }
  const ask = () => placing && { kind: placing.kind, cls: placing.cls ?? undefined, ownerId: deps.holder(), pixel: placing.pixel, near: placing.near, rise: placing.rise, counts: myCounts(), holds: {}, nowS: nowS(), pos: placing.pos, rot: placing.rot };
  const myCounts = () => ({ towers: list?.holdings?.towers ?? 0, guildTowers: list?.holdings?.guildTowers ?? 0, guildKeeps: list?.holdings?.guildKeeps ?? 0, pixelStructures: 0, placedToday: 0 });
  const houseOf = (key) => [...(list?.structures ?? []).map((s) => ({ ...s, key: s.id })), ...(list?.deeds ?? []).map((d) => ({ ...d, tenure: 'deed', key: houseKeyOf({ ...d, tenure: 'deed' }) }))].find((h) => h.key === key) ?? null;
  const api = {
    refresh, stead, log, touch, ghost,
    list: () => list, placing: () => placing, placed: () => placed,
    claim: (plot) => act('plotClaim', { plot }, { word: W.act('claim') }),
    pay: (plot, days) => act('plotPay', { plot, days }, { word: W.act('pay') }),
    release: (plot) => act('plotRelease', { plot }, { word: W.act('release') }),
    place: async () => {
      if (!on()) { say(refusal('withheld')); return { ok: false, error: 'withheld' }; }
      if (!placing) return { ok: false, error: 'place-pos' };
      const bad = placeGhost(ask()).find(([, ok]) => !ok);
      if (bad) { say(refusal(`place-${bad[0]}`)); return { ok: false, error: `place-${bad[0]}` }; }
      const { kind, cls, pixel, pos, rot, near, rise } = placing;
      return act('place', { kind, cls, pixel, pos, rot, near, rise }, { then: (r) => { placed = r.structure; }, word: W.act('place') });
    },
    nudge: (structure, pos) => act('nudge', { structure, pos }, { word: W.act('nudge') }),
    demolish: (structure) => act('demolish', { structure }, { word: W.act('demolish') }),
    salvage: (structure) => act('salvage', { structure }, { word: W.act('salvage') }),
    coffer: (structure, days) => act('coffer', { structure, days }, { word: W.act('coffer') }),
    expand: (house) => act('expand', { house }, { word: W.act('expand') }),
    access: (house, change) => act('access', { house, ...change }, { reread: false, then: () => log(house) }),
    leaseOffer: (house, offer) => act('leaseOffer', { house, ...offer }, { word: W.act('offer') }),
    leaseTake: (house, room) => act('leaseTake', { house, room }, { word: W.act('take') }),
    leaseRenew: (lease) => act('leaseRenew', { lease }, { word: W.act('renew') }),
    leaseNotice: (lease) => act('leaseNotice', { lease }, { word: W.act('notice') }),
    collect: () => act('collect', {}, { word: W.act('collect') }),
    // (S77 / S78): the build loop and the servant are the service's - the panel's presses go through the door; the record comes back on every answer and on the list (`records`)
    building: (key, shell = {}) => { building = key ? { key, rooms: shell.rooms ?? null, buildingType: shell.buildingType ?? null } : null; return building; },
    records: () => list?.records ?? {},
    build: (house, { hotspot = null, piece = null, pay = 'materials', rooms = null, buildingType = null, guests = 0, yaw = 0 } = {}) => act('build', { house, hotspot, piece, pay, guests, yaw, ...(rooms ? { rooms, buildingType } : {}) }, { word: W.act('build') }),   // GATE-9J: hotspot / piece default to null so tsc types the keys (TS2339 off the inferred {})
    unbuild: (house, piece, guests = 0) => act('remove', { house, piece, guests }, { word: W.act('unbuild') }),
    servant: (house, verb, asks = []) => act('servant', { house, act: verb, asks }, { word: W.act(`servant-${verb}`) }),
    /** The sign's rows for a house I hold, or for a row another reader handed in. */
    sign: (house, place = '') => houseSignOf(signHouseOf(house, nowS()), nowS(), { place }),
    /** The windows' models over what the host holds now. */
    models: {
      stead: (mapId, name = '') => plotWindowModel({ enabled: on(), town: name, stead: steads.get(mapId >>> 0) ?? null, holdings: list?.holdings ?? null, nowDay: Math.floor(nowS() / DAY_S) }),
      place: () => placeWindowModel({ enabled: on(), kind: placing?.kind ?? 'cottage', cls: placing?.cls ?? null, ask: ask(), placed, nowS: nowS() }),
      house: (key, place = '') => houseWindowModel({ enabled: on(), house: houseOf(key), log: logs.get(key) ?? null, me: deps.holder(), who: deps.who?.() ?? null, nowS: nowS(), page: pages.get(key) ?? 'sign', place, leases: (list?.leases ?? []).filter((l) => l.house === key), offers: (list?.offers ?? []).filter((o) => o.house === key) }),
    },
    /** A window's press: `housing:<act>:<args>`; true when it was this host's. */
    async press(action) {
      const [tag, verb, ...raw] = String(action ?? '').split(':');
      if (tag !== 'housing') return false;
      const rest = raw.map(decodeArg);
      const n = (s) => Number(s);
      switch (verb) {
        case 'claim': await api.claim(rest[0]); break;
        case 'pay': await api.pay(rest[0], n(rest[1] ?? 30)); break;
        case 'release': await api.release(rest[0]); break;
        case 'collect': await api.collect(); break;
        case 'kind': if (placing) api.ghost({ ...placing, kind: rest[0], cls: null }); break;
        case 'class': if (placing) api.ghost({ ...placing, cls: rest[0] }); break;
        case 'place': await api.place(); break;
        case 'nudge': await api.nudge(rest[0], placing?.pos ?? [0, 0]); break;
        case 'demolish': await api.demolish(rest[0]); break;
        case 'salvage': await api.salvage(rest[0]); break;
        case 'coffer': await api.coffer(rest[0], n(rest[1])); break;
        case 'expand': await api.expand(rest[0]); break;
        case 'page': pages.set(rest[0], rest[1]); if (rest[1] === 'access' || rest[1] === 'lease') await log(rest[0]); break;
        case 'touch': { const m = /^deed:(\d+):(\d+)$/.exec(rest[0] ?? ''); if (m) await touch(n(m[1]), n(m[2])); break; }
        case 'level': await api.access(rest[0], { level: rest[1] }); break;
        case 'list': { const who = await deps.ask?.('handle', rest[0]); if (who) await api.access(rest[1], { add: { kind: rest[0].replace(/s$/, ''), who } }); break; }
        case 'unlist': await api.access(rest[1], { remove: { kind: rest[0].replace(/s$/, ''), who: rest[2] } }); break;
        case 'lease-offer': { const o = await deps.ask?.('offer', rest[0]); if (o) await api.leaseOffer(rest[0], o); break; }
        case 'lease-take': await api.leaseTake(rest[0], n(rest[1] ?? 0)); break;
        case 'lease-renew': await api.leaseRenew(rest[0]); break;
        case 'lease-notice': await api.leaseNotice(rest[0]); break;
        case 'build': if (building) await api.build(building.key, { hotspot: rest[0], piece: rest[1], pay: rest[2] ?? 'materials', rooms: list?.records?.[building.key]?.record ? null : building.rooms, buildingType: building.buildingType }); break;
        case 'unbuild': if (building) await api.unbuild(building.key, rest[0]); break;
        case 'servant': { if (!building) break; const asks = rest[0] === 'fetch' ? await deps.ask?.('fetch', building.key) : []; if (asks) await api.servant(building.key, rest[0], asks); break; }
        default: return false;
      }
      return true;
    },
  };
  return api;
}
