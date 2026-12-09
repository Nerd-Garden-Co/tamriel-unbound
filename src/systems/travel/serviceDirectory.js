// the travel map's service directory - what each DISCOVERED settlement offers, read off its
// MAPS.BSA building records, plus the natural-language query the Find box answers with it.
//
// A LEAF of the map's own: no discovery store, no window, no world. The caller hands records in (buildDirectory)
// or a reader and the discovered set (directoryFromWorld), so a pin can drive it from a fixture.
//
// THE LAWS:
// - only discovered places are in the directory: a service the player has not found is not searchable (no spoilers).
// - a guild hall is listed by its faction; the Thieves Guild and the Dark Brotherhood only where the caller says the
//   hall is REVEALED (a discovered building of that faction), and never otherwise.
// - a PORT is a harbour AND a bank, because Daggerfall's ship travel needs a bank to book the passage.
// - a temple is listed by its god and once more as the plain 'temple'.

import { BUILDING_TYPES } from '../../world/buildingNames.js';
import { DIVINES, ORDERS, GUILD_FACTION_IDS } from '../guild/guildFactions.js';
import { t } from '../textManager.js';

/** The shop types a settlement can offer, by their BUILDING_TYPES id. */
export const SHOP_SERVICES = Object.freeze({
  [BUILDING_TYPES.Alchemist]: 'alchemist',
  [BUILDING_TYPES.Armorer]: 'armorer',
  [BUILDING_TYPES.Bookseller]: 'bookseller',
  [BUILDING_TYPES.ClothingStore]: 'clothing',
  [BUILDING_TYPES.FurnitureStore]: 'furniture',
  [BUILDING_TYPES.GemStore]: 'gems',
  [BUILDING_TYPES.GeneralStore]: 'general',
  [BUILDING_TYPES.Library]: 'library',
  [BUILDING_TYPES.PawnShop]: 'pawnshop',
  [BUILDING_TYPES.WeaponSmith]: 'weaponsmith',
});

/** The guild halls by faction id, and the two hideouts the reveal gate holds. */
export const GUILD_SERVICES = Object.freeze({
  [GUILD_FACTION_IDS.MagesGuild]: 'guild:mages',
  [GUILD_FACTION_IDS.FightersGuild]: 'guild:fighters',
  [GUILD_FACTION_IDS.ThievesGuild]: 'guild:thieves',
  [GUILD_FACTION_IDS.DarkBrotherhood]: 'guild:darkbrotherhood',
});
/** The two factions a hall is listed for only once the player has been shown it. */
export const HIDDEN_GUILD_FACTIONS = Object.freeze([GUILD_FACTION_IDS.ThievesGuild, GUILD_FACTION_IDS.DarkBrotherhood]);

/** The eight divines' temple services, keyed by faction id. */
export const TEMPLE_SERVICES = Object.freeze(Object.fromEntries(
  Object.entries(DIVINES).map(([god, id]) => [id, `temple:${god.toLowerCase()}`])));

/** The ten knightly orders, keyed by faction id. */
export const ORDER_SERVICES = Object.freeze(Object.fromEntries(
  Object.entries(ORDERS).map(([order, id]) => [id, `order:${order.toLowerCase()}`])));

/** Every service id the filter can cycle through, in the order it cycles. */
export const SERVICE_ORDER = Object.freeze([
  'bank', 'tavern', 'port',
  'guild:mages', 'guild:fighters', 'guild:thieves', 'guild:darkbrotherhood',
  'temple',
  ...Object.keys(DIVINES).map((g) => `temple:${g.toLowerCase()}`),
  ...Object.keys(ORDERS).map((o) => `order:${o.toLowerCase()}`),
  'alchemist', 'armorer', 'bookseller', 'clothing', 'furniture', 'gems', 'general', 'library', 'pawnshop', 'weaponsmith',
]);

const SERVICE_LABELS = Object.freeze({
  bank: () => t('service.bank', 'Bank'),
  tavern: () => t('service.tavern', 'Tavern'),
  port: () => t('service.port', 'Port'),
  temple: () => t('service.temple', 'Temple'),
  'guild:mages': () => t('service.guildMages', 'Mages Guild'),
  'guild:fighters': () => t('service.guildFighters', 'Fighters Guild'),
  'guild:thieves': () => t('service.guildThieves', 'Thieves Guild'),
  'guild:darkbrotherhood': () => t('service.guildDarkbrotherhood', 'Dark Brotherhood'),
  alchemist: () => t('service.alchemist', 'Alchemist'),
  armorer: () => t('service.armorer', 'Armorer'),
  bookseller: () => t('service.bookseller', 'Bookseller'),
  clothing: () => t('service.clothing', 'Clothing Store'),
  furniture: () => t('service.furniture', 'Furniture Store'),
  gems: () => t('service.gems', 'Gem Store'),
  general: () => t('service.general', 'General Store'),
  library: () => t('service.library', 'Library'),
  pawnshop: () => t('service.pawnshop', 'Pawn Shop'),
  weaponsmith: () => t('service.weaponsmith', 'Weapon Smith'),
});

/** The service's name as shown; a temple or an order carries its god's or order's own name. */
export function serviceLabel(id) {
  const cap = (w) => `${w.charAt(0).toUpperCase()}${w.slice(1)}`;
  if (SERVICE_LABELS[id]) return SERVICE_LABELS[id]();
  const temple = /^temple:(.+)$/.exec(id ?? '');
  if (temple) return t('service.templeOf', 'Temple of {god}', { god: cap(temple[1]) });
  const order = /^order:(.+)$/.exec(id ?? '');
  if (order) return t('service.order', '{order} Order', { order: cap(order[1]) });
  return id ?? '';
}

/** The ids a query word may name, longest alias first so 'temple of kynareth' beats 'temple'. */
const ALIASES = Object.freeze([
  ...Object.entries(DIVINES).map(([god]) => ({ id: `temple:${god.toLowerCase()}`, words: [`temple of ${god.toLowerCase()}`, `${god.toLowerCase()} temple`] })),
  ...Object.entries(ORDERS).map(([order]) => ({ id: `order:${order.toLowerCase()}`, words: [`order of the ${order.toLowerCase()}`, `knights of the ${order.toLowerCase()}`, `host of the ${order.toLowerCase()}`, `${order.toLowerCase()} order`] })),
  { id: 'guild:darkbrotherhood', words: ['dark brotherhood', 'darkbrotherhood'] },
  { id: 'guild:mages', words: ['mages guild', 'mage guild', 'mages'] },
  { id: 'guild:fighters', words: ['fighters guild', 'fighter guild', 'fighters'] },
  { id: 'guild:thieves', words: ['thieves guild', 'thief guild', 'thieves'] },
  { id: 'port', words: ['port', 'ports', 'harbour', 'harbor', 'docks', 'dock', 'quay'] },
  { id: 'bank', words: ['bank', 'banks', 'banker', 'bankers'] },
  { id: 'tavern', words: ['tavern', 'taverns', 'inn', 'inns'] },
  { id: 'temple', words: ['temple', 'temples', 'church', 'churches', 'chapel', 'chapels'] },
  { id: 'alchemist', words: ['alchemist', 'alchemists', 'apothecary', 'apothecaries', 'potion shop'] },
  { id: 'armorer', words: ['armorer', 'armorers', 'armourer', 'armourers', 'smith', 'smiths'] },
  { id: 'bookseller', words: ['bookseller', 'booksellers', 'bookstore', 'bookstores', 'bookshop', 'bookshops', 'books'] },
  { id: 'clothing', words: ['clothing store', 'clothing', 'clothes', 'tailor', 'tailors'] },
  { id: 'furniture', words: ['furniture store', 'furniture', 'furnisher', 'furnishers'] },
  { id: 'gems', words: ['gem store', 'gem', 'gems', 'jeweler', 'jewelers', 'jeweller', 'jewellers'] },
  { id: 'general', words: ['general store', 'general', 'trader', 'traders', 'store', 'stores', 'shop', 'shops'] },
  { id: 'library', words: ['library', 'libraries', 'librarian'] },
  { id: 'pawnshop', words: ['pawn shop', 'pawnshop', 'pawnbroker', 'pawnbrokers', 'pawn'] },
  { id: 'weaponsmith', words: ['weapon smith', 'weaponsmith', 'weaponsmiths', 'weapon', 'weapons', 'arms'] },
].sort((a, b) => Math.max(...b.words.map((w) => w.length)) - Math.max(...a.words.map((w) => w.length))));

/** One building's service ids - a shop by its type, a temple or an order by its faction, a hall by its guild. */
export function servicesOfBuilding(building, { revealed = null } = {}) {
  const out = [];
  const type = building?.buildingType;
  const faction = building?.factionId ?? 0;
  if (SHOP_SERVICES[type]) out.push(SHOP_SERVICES[type]);
  if (type === BUILDING_TYPES.Bank) out.push('bank');
  if (type === BUILDING_TYPES.Tavern) out.push('tavern');
  if (type === BUILDING_TYPES.Temple) {
    out.push('temple');
    if (TEMPLE_SERVICES[faction]) out.push(TEMPLE_SERVICES[faction]);
    if (ORDER_SERVICES[faction]) out.push(ORDER_SERVICES[faction]);
  }
  if (type === BUILDING_TYPES.GuildHall && GUILD_SERVICES[faction]) {
    if (!HIDDEN_GUILD_FACTIONS.includes(faction) || revealed?.has?.(faction)) out.push(GUILD_SERVICES[faction]);
  }
  if (ORDER_SERVICES[faction] && !out.includes(ORDER_SERVICES[faction])) out.push(ORDER_SERVICES[faction]);
  return out;
}

/** Every service a record offers, deduped, in catalogue order; the port is last because it needs the bank. */
export function servicesOfRecord(record) {
  const set = new Set();
  for (const b of record?.buildings ?? []) for (const id of servicesOfBuilding(b, { revealed: record?.revealed })) set.add(id);
  if (record?.port && set.has('bank')) set.add('port');
  return [...set].sort((a, b) => (SERVICE_ORDER.indexOf(a) + 1 || 999) - (SERVICE_ORDER.indexOf(b) + 1 || 999));
}

/** Does this directory entry offer the service? 'temple', 'guild' and 'order' match their own families. */
export function locationOffers(entry, serviceId) {
  if (!entry || !serviceId) return false;
  const list = entry.services ?? [];
  if (list.includes(serviceId)) return true;
  if (serviceId === 'temple') return list.some((id) => id === 'temple' || id.startsWith('temple:'));
  if (serviceId === 'guild') return list.some((id) => id.startsWith('guild:'));
  if (serviceId === 'order') return list.some((id) => id.startsWith('order:'));
  return false;
}

/** The directory: Map<mapId, entry> with each entry's services resolved. A record with no id is dropped. */
export function buildDirectory(records) {
  const dir = new Map();
  for (const record of records ?? []) {
    const mapId = record?.mapId;
    if (mapId == null || !Number.isFinite(mapId)) continue;
    dir.set(mapId, {
      mapId, name: record.name ?? '', regionName: record.regionName ?? '',
      regionIndex: record.regionIndex ?? -1, x: record.x ?? null, y: record.y ?? null,
      port: !!record.port, services: servicesOfRecord(record),
    });
  }
  return dir;
}

/**
 * The directory from the world: `summaries` are map summaries, `readLocation(summary)` answers
 * `{ name, regionName, buildings, port, x, y }` or null, and `isDiscovered(summary)` is the map's own visibility law.
 * `cache` (a Map) keeps a record per map id for the session, so a redraw does not re-read MAPS.BSA.
 */
export function directoryFromWorld({ summaries, readLocation, isDiscovered, cache = null }) {
  const records = [];
  for (const summary of summaries ?? []) {
    if (!summary || !isDiscovered?.(summary)) continue;
    const mapId = summary.id ?? (summary.mapID & 0xfffff);
    const hit = cache?.get(mapId);
    if (hit) { records.push(hit); continue; }
    const rec = readLocation?.(summary);
    if (!rec) continue;
    const record = {
      mapId, name: rec.name ?? '', regionName: rec.regionName ?? '',
      regionIndex: summary.regionIndex ?? -1, x: rec.x ?? null, y: rec.y ?? null,
      port: !!rec.port, buildings: rec.buildings ?? [], revealed: rec.revealed ?? null,
    };
    cache?.set(mapId, record);
    records.push(record);
  }
  return buildDirectory(records);
}

/** The words a place part is stripped of before it is matched against a name. */
const CONNECTORS = Object.freeze(['in', 'near', 'at', 'of', 'to', 'around', 'by', 'the']);
const NEAR_ME = Object.freeze(['near me', 'nearby', 'near by', 'around me', 'closest', 'nearest']);

/** A query as the directory reads it: { service, place, nearMe } - or null when no service word is in it. */
export function parseServiceQuery(text) {
  const raw = String(text ?? '').toLowerCase().replace(/[^\p{L}\p{N}\s'-]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!raw) return null;
  let nearMe = false;
  let rest = raw;
  for (const phrase of NEAR_ME) {
    if (rest.includes(phrase)) { nearMe = true; rest = rest.replace(phrase, ' ').replace(/\s+/g, ' ').trim(); }
  }
  for (const alias of ALIASES) {
    for (const word of alias.words) {
      const at = ` ${rest} `.indexOf(` ${word} `);
      if (at < 0) continue;
      let place = ` ${rest} `.slice(0, at) + ' ' + ` ${rest} `.slice(at + word.length + 2);
      place = place.replace(/\s+/g, ' ').trim();
      const words = place.split(' ').filter((w) => w && !CONNECTORS.includes(w));
      place = words.join(' ');
      return { service: alias.id, place, nearMe };
    }
  }
  return null;
}

/** Eight-point compass from a map-pixel delta; north is -y, as the map draws it. */
export function compassDirection(dx, dy) {
  if (!dx && !dy) return 'here';
  const angle = Math.atan2(dx, -dy) * 180 / Math.PI;
  const sector = Math.round(((angle % 360) + 360) % 360 / 45) % 8;
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][sector];
}

/** The map's own unit read as days: one day's travel is PIXELS_PER_DAY map pixels. */
export const PIXELS_PER_DAY = 12;
export const distanceDays = (pixels) => Math.max(1, Math.ceil(pixels / PIXELS_PER_DAY));

/**
 * The places offering a service, nearest first from `from` ({x, y} map pixel). `text` may carry a place part
 * ('armorer in Wayrest'), which narrows by region or location name. Answers { parsed, results }.
 */
export function searchServices(directory, text, { from = null } = {}) {
  const parsed = parseServiceQuery(text);
  if (!parsed) return { parsed: null, results: [] };
  const want = parsed.place.toLowerCase();
  const results = [];
  for (const entry of directory?.values() ?? []) {
    if (!locationOffers(entry, parsed.service)) continue;
    if (want && !(`${entry.name} ${entry.regionName}`.toLowerCase().includes(want))) continue;
    const dx = from && entry.x != null ? entry.x - from.x : 0;
    const dy = from && entry.y != null ? entry.y - from.y : 0;
    const distance = from && entry.x != null ? Math.hypot(dx, dy) : 0;
    results.push({
      mapId: entry.mapId, name: entry.name, regionName: entry.regionName, regionIndex: entry.regionIndex,
      x: entry.x, y: entry.y, service: parsed.service, distance,
      days: distanceDays(distance), direction: compassDirection(dx, dy),
    });
  }
  results.sort((a, b) => a.distance - b.distance || a.name.localeCompare(b.name));
  return { parsed, results };
}

/** The one-line result label the find list shows ('Daggerfall (Daggerfall) - 3 days NE'). */
export function resultLabel(result) {
  const where = result?.regionName ? `${result.name} (${result.regionName})` : (result?.name ?? '');
  return `${where} - ${result.days} ${result.days === 1 ? 'day' : 'days'} ${result.direction}`;
}
