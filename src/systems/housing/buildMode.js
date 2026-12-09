// @ts-check
// HOUSE-2 (HOUSING-DESIGN.md 5.2-5.4): BUILDING MODE AS A PURE MODEL over M2-13's construction law - the shell's rooms
// as tabs, the open room's hotspots (RuneScape's ghosts) each with the family's pieces the rank allows and what each
// costs in materials (the bag's shortfall named) or in gold, the pieces standing with what a removal gives back. The
// verdict is HOUSE-BAY's / MARCH-1's `{ ok, why }` passed through; `pay` the path chosen. The panel
// (ui/housing/buildPanelDom.js) and the Rust twin draw this and nothing else.
import { t } from '../textManager.js';
import { houseBuildOk, houseRemoveOk, materialsShort } from './construction/build.js';
import { buildModeOk } from './construction/rules.js';
import { buildable } from './construction/catalogue.js';
import { housingRefusal, familyName } from './construction/text.js';
import { topPieceTier } from './construction/tunables.js';

export const BUILD_TEXT = Object.freeze({
  title: (kind) => t('housing.build.title', 'Building: {kind}', { kind }),
  rank: (rank, top) => t('housing.build.rank', 'Building rank {rank}; pieces to tier {top}', { rank, top }),
  room: (id, n, free) => t('housing.build.room', '{id} ({free} of {n} open)', { id, n, free }),
  hotspotFree: (family) => t('housing.build.hotspotFree', '{family}: open', { family }),
  hotspotTaken: (family, title) => t('housing.build.hotspotTaken', '{family}: {title}', { family, title }),
  piece: (title, tier) => t('housing.build.piece', '{title} (tier {tier})', { title, tier }),
  materials: (list) => t('housing.build.materials', 'Materials: {list}', { list }),
  short: (list) => t('housing.build.short', 'Short: {list}', { list }),
  gold: (gold) => t('housing.build.gold', 'Or {gold} gold', { gold }),
  refund: (gold, list) => (gold > 0 ? t('housing.build.refundGold', 'Back: {gold} gold', { gold }) : t('housing.build.refundMats', 'Back: {list}', { list })),
  pay: (p) => ({ materials: t('housing.build.pay.materials', 'Build'), gold: t('housing.build.pay.gold', 'Buy') })[p] ?? p,
  remove: () => t('housing.build.remove', 'Take down'),
  standing: () => t('housing.build.standing', 'Standing'),
  nothing: () => t('housing.build.nothing', 'Nothing built here yet.'),
  shut: (why) => housingRefusal(why),
});
const B = BUILD_TEXT;
const listWord = (xs) => xs.map(([k, n]) => `${n} ${k}`).join(', ');

/**
 * THE MODEL. `house` is the tuo-house record; `catalogue` M2-13's; `rank` the character's `building`; `bag` the materials
 * in hand; `gold` the purse; `verdict` the tenure's word; `guests` inside; `room` the tab open; `pay` 'materials' | 'gold'.
 */
/** @param {any} [o] */
export function buildModeModel({ house = null, catalogue = null, rank = 0, bag = {}, gold = 0, verdict = null, guests = 0, placedBy = 'player', room = null, pay = 'materials' } = {}) {
  const mode = buildModeOk({ verdict, guests, placedBy });
  const title = B.title(house?.kind ?? '');
  if (!house || !catalogue) return { ok: false, why: 'housing-no-piece', refusal: B.shut('housing-no-piece'), title, rooms: [], hotspots: [], pieces: [], rank, line: '', pay };
  if (!mode.ok) return { ok: false, why: mode.why, refusal: B.shut(mode.why), title, rooms: [], hotspots: [], pieces: [], rank, line: '', pay };
  const open = house.rooms.some((r) => r.id === room) ? room : house.rooms[0]?.id ?? null;
  const rooms = house.rooms.map((r) => {
    const hs = house.hotspots.filter((h) => h.room === r.id);
    return { id: r.id, on: r.id === open, n: hs.length, free: hs.filter((h) => !h.piece).length, word: B.room(r.id, hs.length, hs.filter((h) => !h.piece).length) };
  });
  const pieceOf = (id) => house.pieces.find((p) => p.id === id) ?? null;
  const titleOf = (p) => catalogue.byId.get(p?.pieceId)?.title ?? p?.pieceId ?? '';
  const hotspots = house.hotspots.filter((h) => h.room === open).map((h) => {
    const standing = h.piece ? pieceOf(h.piece) : null;
    const pieces = standing ? [] : buildable(catalogue, h.family, rank).map((p) => {
      const ok = houseBuildOk({ house, hotspotId: h.id, piece: p, rank, bag, gold, pay, verdict, guests, placedBy });
      const short = pay === 'gold' ? [] : materialsShort(p.recipe, bag);
      return { id: p.id, title: p.title, tier: p.tier, rank: p.rank, gold: p.gold, materials: p.recipe.inputs, short, may: ok.ok, why: ok.ok ? null : ok.why, word: B.piece(p.title, p.tier), cost: pay === 'gold' ? B.gold(p.gold) : B.materials(listWord(p.recipe.inputs)), shortWord: short.length ? B.short(listWord(short)) : '' };
    });
    return { id: h.id, family: h.family, familyWord: familyName(h.family), anchor: h.anchor, taken: !!standing, pieceId: standing?.id ?? null, word: standing ? B.hotspotTaken(familyName(h.family), titleOf(standing)) : B.hotspotFree(familyName(h.family)), pieces };
  });
  const pieces = house.pieces.filter((p) => p.hotspot && house.hotspots.some((h) => h.id === p.hotspot && h.room === open)).map((p) => {
    const r = houseRemoveOk({ house, pieceId: p.id, verdict, guests, placedBy, catalogue });
    return { id: p.id, pieceId: p.pieceId, title: titleOf(p), hotspot: p.hotspot, may: r.ok, refund: r.ok ? r.refund : null, word: r.ok ? B.refund(r.refund.gold, listWord(r.refund.materials)) : B.shut(r.why) };
  });
  return { ok: true, why: null, refusal: '', title, rooms, hotspots, pieces, rank, line: B.rank(rank, topPieceTier(rank)), pay, room: open };
}
