#!/usr/bin/env node
// GUILD-SEA-B2 (DIRECTIVE 39, GUILD-SEA-PLAN 9 phase B2): SETTLEMENT DEMAND RUN HEADLESS over a service stub - the stub
// is the account service's `sea_demand` / `sea_supply_ops` / `sea_contracts` / `sea_offers` tables judged by the laws
// (systems/sea/{demand,npcBuyers,seaRumours,seaOffers}.js, net/sea/seaContractLaw.js), the region's rumour mill, and
// the clock; the client is the buyer door the keeper hosts call. Proves: a supply sale moves stock and price (and a
// repeat rid moves nothing twice); the clock consumes; a shortage raises a rumour and posts a standing-supply contract;
// the contract pays once on delivery; an offer is delivered by pickup, by land caravan and by sea convoy; the siege arm
// reads the pvp hold; held, every route answers `withheld`. QV0's and PV0's pattern: no DOM.
//
//   node tools/seaTradeValidate.mjs [--out <dir>] [--quiet]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { TRADE_TABLES, readTradeTables, installTradeTables, needsOf, needRowOf } from '../src/systems/sea/placeNeeds.js';
import { newDemandRow, settleRow, supplySale, saleEffects, demandKey, DAY_S, unmetShareOf } from '../src/systems/sea/demand.js';
import { createBuyerDoor, SUPPLY_PATH, DEMAND_PATH, supplyRequest } from '../src/systems/sea/npcBuyers.js';
import { shortageRumours, setShortageRumours, supplyContractOf, supplyContractStep, supplyDeliveredOk, supplyVerdictPays, RUMOUR_TAG } from '../src/systems/sea/seaRumours.js';
import { seaOfferOk, seaOfferTakeOk, seaOfferTransition, seaOfferPays, seaOfferWitness, SEA_OFFER_PATHS } from '../src/systems/sea/seaOffers.js';
import { SEA_STATE } from '../src/net/sea/seaContractLaw.js';
import { RumorMill } from '../src/systems/rumorMill.js';
import { SEA_DEMAND_TUNABLES as T } from '../src/systems/sea/demandTunables.js';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SEA_HELD_ID = 'sea-trade';
export const HELD_WORD = 'withheld';
const T0 = 1_800_000_000;
const CASTLE = { key: 'castle-wayrest', type: 'castle', name: 'Castle Wayrest', crown: 'Wayrest', crownFaction: 31 };
const step = (name, ok, note = '') => ({ step: name, ok: !!ok, note: String(note ?? '') });

export function shippedTables() {
  const files = Object.fromEntries(TRADE_TABLES.map((n) => [n, readFileSync(join(ROOT, 'content', 'trade', `${n}.csv`), 'utf8')]));
  return readTradeTables(files);
}

/** THE STUB: the service's tables, settled lazily on every read by the law; the rumour mill of the region; the ledgers. */
export function makeStub({ held = [], pvpOpen = false, t = T0 } = {}) {
  const stub = {
    held: [...held], pvpOpen, t, born: t, nowS: () => stub.t, day: () => Math.floor(stub.t / DAY_S), season: 'Fall', events: new Map(),
    open: () => !stub.held.includes(SEA_HELD_ID),
    demand: new Map(), ops: [], gold: { 'acct-a:a': 500, 'acct-b:b': 1000 }, rids: new Map(), refused: [], contracts: new Map(), pays: [], offers: new Map(), n: 0,
    mill: new RumorMill({ nowClassicMinutes: () => Math.floor(stub.t / 60), currentRegionIndex: () => 17 }),
    log: [],
  };
  const move = (who, n) => { if (n > 0) stub.gold[who] = (stub.gold[who] ?? 0) + n; };
  /** The rows of a place settled to now (a place first read begins stocked a week); the shortages' rumours and contracts set. */
  const rowsOf = (place) => {
    const rows = needsOf(place.type).map((need) => {
      const key = demandKey(place.key, need.good);
      const row = settleRow(stub.demand.get(key) ?? newDemandRow(place.key, place.type, need, stub.born), stub.t);
      stub.demand.set(key, row);
      return row;
    });
    const r = shortageRumours({ placeKey: place.key, placeName: place.name, placeType: place.type, rows, regionId: 17, nowMinutes: Math.floor(stub.t / 60) });
    setShortageRumours(stub.mill, place.key, r);
    for (const row of rows) {
      const id = `sc-${place.key}-${row.good}`;
      if (stub.contracts.has(id) && stub.contracts.get(id).state !== SEA_STATE.expired) continue;
      const c = supplyContractOf({ placeKey: place.key, placeType: place.type, good: row.good, row, nowS: stub.t, season: stub.season, events: stub.events.get(place.key) ?? [] });
      if (c) stub.contracts.set(id, { id, ...c });
    }
    return rows;
  };
  /** The rows map a client holds after its GET: every place settled to now by the law (the farming plots' rule), read as the service's truth. */
  const server = () => { for (const p of Object.values(stub.places)) rowsOf(p); return Object.fromEntries([...stub.demand].map(([k, v]) => [k, v])); };
  /** Every route: the hold first, then the rid (asked twice is one), then the law in one batch. */
  const post = async (path, body) => {
    if (!stub.open()) { stub.refused.push({ path, from: body?.character }); return { ok: false, error: HELD_WORD, status: 403 }; }
    if (path === DEMAND_PATH) return { ok: true, status: 200, data: { needs: rowsOf(stub.places[body.place]) } };
    const key = `${body.character}:${body.rid}`;
    if (stub.rids.has(key)) return stub.rids.get(key);
    const answer = (r) => { stub.rids.set(key, r); return r; };
    if (path === SUPPLY_PATH) {
      const req = supplyRequest(body);
      if ('error' in req) return answer({ ok: false, error: req.error, status: 400 });
      const place = stub.places[req.place];
      const row = rowsOf(place).find((r) => r.good === req.good);
      if (!row) return answer({ ok: false, error: 'sea-not-wanted', status: 400 });
      const sale = supplySale({ placeType: place.type, good: req.good, units: req.units, row, season: stub.season, events: stub.events.get(place.key) ?? [] });
      if ('error' in sale) return answer({ ok: false, error: sale.error, status: 400 });
      stub.demand.set(demandKey(place.key, req.good), { ...row, stock: sale.stock, updated_s: stub.t });
      stub.ops.push({ id: ++stub.n, place: place.key, good: req.good, units: sale.units, price_each: sale.each, seller: body.character, at: stub.t, rid: body.rid });
      move(body.character, sale.gold);
      const effects = saleEffects({ units: sale.units, crown: place.crown, localFaction: place.crownFaction, defenderNamed: stub.defenderNamed?.(place.key) ?? false });
      for (const c of stub.contracts.values()) {
        if (c.holder_id === body.character && supplyDeliveredOk(c, { good: req.good, units: sale.units }, place.key)) {
          const rows = supplyVerdictPays(c, 'done');
          for (const r of rows) { if (r.to_kind === 'character') move(r.to_id, r.amount); stub.pays.push({ contract: c.id, ...r, at: stub.t }); }
          c.state = supplyContractStep(c, 'done'); c.closed_at = stub.t;
        }
      }
      return answer({ ok: true, status: 200, data: { paid: sale.gold, barter: sale.barter, stock: sale.stock, each: sale.each, effects } });
    }
    if (path === SEA_OFFER_PATHS.post) {
      const o = seaOfferOk({ ...body.offer, seller: body.character, nowS: stub.t, open: [...stub.offers.values()].filter((x) => x.seller === body.character && x.state === 'posted').length, held: !stub.open() });
      if ('error' in o) return answer({ ok: false, error: o.error, status: 400 });
      const id = `so-${++stub.n}`; stub.offers.set(id, { id, ...o });
      return answer({ ok: true, status: 200, data: { id } });
    }
    if (path === SEA_OFFER_PATHS.take) {
      const o = stub.offers.get(body.offer);
      const tk = seaOfferTakeOk({ offer: o, buyer: body.character, nowS: stub.t, gold: stub.gold[body.character] ?? 0 });
      if ('error' in tk) return answer({ ok: false, error: tk.error, status: 400 });
      stub.gold[body.character] -= tk.escrow; Object.assign(o, { state: tk.state, buyer: tk.buyer, taken_at: tk.taken_at, escrow: tk.escrow });
      return answer({ ok: true, status: 200, data: { escrow: tk.escrow } });
    }
    if (path === SEA_OFFER_PATHS.deliver) {
      const o = stub.offers.get(body.offer);
      const w = seaOfferWitness({ offer: o, room: body.room ?? [], landArr: body.landArr ?? null, seaArr: body.seaArr ?? null });
      if (!w.ok) return answer({ ok: false, error: w.why, status: 400 });
      const next = seaOfferTransition(o?.state, 'deliver');
      if (!next) return answer({ ok: false, error: 'sea-state', status: 400 });
      const rows = seaOfferPays(o, 'deliver');
      for (const r of rows) { if (r.to_kind === 'character') move(r.to_id, r.amount); stub.pays.push({ offer: o.id, ...r, at: stub.t }); }
      o.state = next;
      return answer({ ok: true, status: 200, data: { by: w.by, pays: rows } });
    }
    return answer({ ok: false, error: 'no-route', status: 404 });
  };
  stub.places = { [CASTLE.key]: CASTLE };
  stub.post = post; stub.server = server; stub.rowsOf = rowsOf;
  return stub;
}

/** A client: the buyer door over the stub's routes, with its own rids. */
function client(stub, who, { events = () => ({}) } = {}) {
  let n = 0;
  const rid = () => `rid-${who[5]}-${String(++n).padStart(4, '0')}`;
  const door = createBuyerDoor({ on: () => stub.open(), nowS: () => stub.t, day: stub.day, season: () => stub.season, events, pvpOpen: () => stub.pvpOpen, server: stub.server, post: stub.post, character: () => who, rid });
  return { who, door, rid, post: (path, body) => stub.post(path, { character: who, rid: rid(), ...body }) };
}

export async function runWalk(stub) {
  const steps = [];
  const a = client(stub, 'acct-a:a'), b = client(stub, 'acct-b:b');
  // DEMAND: the first read stands the rows a week stocked; the price at need is the base
  const at0 = a.door.at(CASTLE, { iron: 10 });
  const iron0 = at0.list.find((l) => l.good === 'iron');
  steps.push(step('demand: the castle stands its rows, the steward at the door, iron at its base', at0.buyer.title === 'steward' && iron0.each === 24 && iron0.share === 0 && at0.rows.length === needsOf('castle').length));
  // THE CLOCK: a week on, the week's need is eaten; the price doubles at empty
  stub.t += 7 * DAY_S;
  const at1 = a.door.at(CASTLE, { iron: 10 });
  const iron1 = at1.list.find((l) => l.good === 'iron');
  steps.push(step('clock: a week on the stores are empty and iron pays k_unmet (x2)', iron1.stock === 0 && iron1.each === 48 && iron1.share === 1, `each ${iron1.each}`));
  // A SALE moves stock and price; the gold lands; the ops row stands
  const g0 = stub.gold['acct-a:a'];
  const s1 = await a.door.sell(CASTLE, 'iron', 10);
  const iron2 = a.door.at(CASTLE).list.find((l) => l.good === 'iron');
  steps.push(step('sale: 10 iron at 48 moves the stock to 10 and the price down to 36 (share 0.5)', s1.online && s1.paid === 480 && iron2.stock === 10 && iron2.each === 36 && stub.gold['acct-a:a'] === g0 + 480 && stub.ops.length === 1, `paid ${s1.paid} each ${iron2.each}`));
  steps.push(step('sale: the effects name The Merchants, the crown; no defender while the hold stands', s1.effects.some((e) => e.kind === 'crown' && e.crown === 'Wayrest') && !s1.effects.some((e) => e.kind === 'standing')));
  // THE RID: asked twice is one sale
  const twice = await stub.post(SUPPLY_PATH, { character: 'acct-a:a', rid: 'rid-a-0001', place: CASTLE.key, good: 'iron', units: 10 });
  steps.push(step('rid: the same request id answers the first body and moves nothing', twice.data.paid === 480 && stub.ops.length === 1 && stub.gold['acct-a:a'] === g0 + 480));
  // THE CAP
  const over = await a.door.sell(CASTLE, 'iron', 1000);
  steps.push(step('cap: the units past three weeks of need are refused, the rest taken', over.units === 50 && a.door.at(CASTLE).list.find((l) => l.good === 'iron').acceptMax === 0));
  steps.push(step('stocked: a full store buys none', (await a.door.sell(CASTLE, 'iron', 1)).error === 'sea-stocked'));
  // RUMOURS + CONTRACTS: the week emptied grain past the line
  const rum = stub.mill.listRumorMill.filter((e) => e[RUMOUR_TAG]);
  const grainRumour = rum.find((e) => e[RUMOUR_TAG].startsWith(`${CASTLE.key}:grain`));
  steps.push(step('rumour: the region\'s talk carries the castle\'s shortage of grain', !!grainRumour && stub.mill.getValidRumors().includes(grainRumour) && grainRumour.listRumorVariants[0][0].text.includes('Castle Wayrest is short of Grain')));
  steps.push(step('rumour: iron, filled, raises none', !rum.some((e) => e[RUMOUR_TAG].startsWith(`${CASTLE.key}:iron`))));
  const sc = stub.contracts.get(`sc-${CASTLE.key}-grain`);
  steps.push(step('contract: a standing-supply `kind supply` row posted by the place, flat pay escrowed, no collateral', sc?.kind === 'supply' && sc.poster_kind === 'place' && sc.terms.pay === 'flat' && sc.terms.good === 'grain' && sc.escrow === sc.terms.pay_flat && sc.collateral === 0 && sc.state === SEA_STATE.posted));
  sc.state = supplyContractStep(sc, 'accept'); sc.holder_id = 'acct-b:b'; sc.holder_kind = 'character';
  const gb = stub.gold['acct-b:b'];
  const short = await b.door.sell(CASTLE, 'grain', sc.terms.units - 1);
  steps.push(step('contract: a delivery short of the units asked pays the sale only', short.online && sc.state === SEA_STATE.accepted && stub.pays.length === 0));
  const done = await b.door.sell(CASTLE, 'grain', sc.terms.units);
  const paid = stub.pays.filter((p) => p.contract === sc.id);
  steps.push(step('contract: the units asked discharge it - done, the holder paid the escrow less the tax, once', done.online && sc.state === SEA_STATE.done && paid.some((p) => p.to_id === 'acct-b:b' && p.kind === 'pay') && paid.reduce((n, p) => n + p.amount, 0) === sc.escrow && stub.gold['acct-b:b'] === gb + short.paid + done.paid + paid.find((p) => p.kind === 'pay').amount));
  // THE SIEGE ARM
  stub.events.set(CASTLE.key, ['raid']);
  const raid = client(stub, 'acct-a:a', { events: () => ({ siege: true }) });
  const r1 = raid.door.at(CASTLE);
  steps.push(step('siege arm: a seat battle under the pvp hold is the raid\'s day (x2), no side named', r1.events.join() === 'raid' && r1.defenderNamed === false));
  stub.pvpOpen = true;
  const r2 = raid.door.at(CASTLE);
  steps.push(step('siege arm: open (PTR) the defender\'s steward pays the siege\'s x3 and is named', r2.events.join() === 'siege' && r2.defenderNamed === true));
  stub.pvpOpen = false; stub.events.delete(CASTLE.key);
  // OFFERS: pickup, land, sea
  const o1 = await a.post(SEA_OFFER_PATHS.post, { offer: { good: 'wine', units: 4, priceEach: 50, where: 'wayrest', delivery: 'pickup' } });
  const o2 = await a.post(SEA_OFFER_PATHS.post, { offer: { good: 'wine', units: 4, priceEach: 50, where: 'wayrest', delivery: 'land_caravan' } });
  const o3 = await a.post(SEA_OFFER_PATHS.post, { offer: { good: 'wine', units: 4, priceEach: 50, where: 'wayrest', delivery: 'sea_convoy' } });
  steps.push(step('offers: three posted - pickup, land caravan, sea convoy', o1.ok && o2.ok && o3.ok && stub.offers.size === 3));
  const gb2 = stub.gold['acct-b:b'];
  const t1 = await b.post(SEA_OFFER_PATHS.take, { offer: o1.data.id });
  const t2 = await b.post(SEA_OFFER_PATHS.take, { offer: o2.data.id });
  const t3 = await b.post(SEA_OFFER_PATHS.take, { offer: o3.data.id });
  steps.push(step('offers: a pickup escrows nothing (the trade window\'s own settle); a delivery escrows the worth', t1.data.escrow === 0 && t2.data.escrow === 200 && t3.data.escrow === 200 && stub.gold['acct-b:b'] === gb2 - 400));
  steps.push(step('offers: the seller cannot take his own', (await a.post(SEA_OFFER_PATHS.take, { offer: o1.data.id })).error === 'sea-state'));
  const d1 = await stub.post(SEA_OFFER_PATHS.deliver, { character: 'acct-a:a', rid: a.rid(), offer: o1.data.id, room: ['acct-a:a', 'acct-b:b'] });
  steps.push(step('offers: the pickup hands over in one room, nothing paid here', d1.ok && d1.data.by === 'room' && d1.data.pays.length === 0));
  const dl0 = await stub.post(SEA_OFFER_PATHS.deliver, { character: 'acct-a:a', rid: a.rid(), offer: o2.data.id, landArr: { id: 'acct-a:a', town: 'daggerfall' } });
  const ga = stub.gold['acct-a:a'];
  const d2 = await stub.post(SEA_OFFER_PATHS.deliver, { character: 'acct-a:a', rid: a.rid(), offer: o2.data.id, landArr: { id: 'acct-a:a', town: 'wayrest' } });
  steps.push(step('offers: the land delivery waits for the seller\'s wagon group\'s arr at the town (read, never written), then pays the seller less the tax', dl0.error === 'sea-no-arr' && d2.ok && d2.data.by === 'land-arr' && stub.gold['acct-a:a'] === ga + 190));
  const sea = { arr: [{ id: 'acct-a:a', at: stub.t }, { id: 'x', at: stub.t }, { id: 'y', at: stub.t }], master: 'acct-a:a', holder: 'acct-b:b', portPx: { x: 1, y: 1 }, positions: { 'acct-a:a': { x: 1, y: 1 }, 'acct-b:b': { x: 1, y: 1 } }, at: stub.t };
  const d3 = await stub.post(SEA_OFFER_PATHS.deliver, { character: 'acct-a:a', rid: a.rid(), offer: o3.data.id, seaArr: sea });
  steps.push(step('offers: the sea delivery is witnessed by the hub\'s arr (A\'s law) and pays', d3.ok && d3.data.by === 'sea-arr' && stub.offers.get(o3.data.id).state === 'delivered'));
  steps.push(step('ledger: every escrowed coin of every delivered offer is paid or burnt', [...stub.offers.values()].filter((o) => o.delivery !== 'pickup').every((o) => stub.pays.filter((p) => p.offer === o.id).reduce((n, p) => n + p.amount, 0) === o.escrow)));
  return { steps, demand: Object.fromEntries(stub.demand), ops: stub.ops, contracts: [...stub.contracts.values()], pays: stub.pays, offers: [...stub.offers.values()], gold: stub.gold, rumours: stub.mill.listRumorMill.filter((e) => e[RUMOUR_TAG]).map((e) => e.listRumorVariants[0][0].text) };
}

/** The held arm: the ruleset holds `sea-trade` - no buyer stands, every route answers `withheld`, no row moves. */
export async function runHeld(stub) {
  const steps = [];
  const a = client(stub, 'acct-a:a');
  steps.push(step('held: no buyer stands at the door', a.door.at(CASTLE) === null));
  steps.push(step('held: the door refuses the sale with the one word', (await a.door.sell(CASTLE, 'iron', 1)).error === 'sea-off'));
  const r = await stub.post(SUPPLY_PATH, { character: 'acct-a:a', rid: 'rid-a-0001', place: CASTLE.key, good: 'iron', units: 1 });
  steps.push(step('held: the service refuses with the one word; nothing stands', r.error === HELD_WORD && stub.refused.length === 1 && stub.demand.size === 0 && stub.ops.length === 0));
  return { steps, refused: stub.refused.length };
}

export async function runAll() {
  const r = shippedTables();
  installTradeTables(r.tables);
  const open = makeStub();
  const o = await runWalk(open);
  const held = makeStub({ held: [SEA_HELD_ID] });
  const h = await runHeld(held);
  return { tables: { problems: r.problems, rows: Object.fromEntries(Object.entries(r.tables).map(([k, v]) => [k, v.length])) }, open: { pass: o.steps.every((s) => s.ok) && r.problems.length === 0, ...o }, held: { pass: h.steps.every((s) => s.ok), ...h } };
}

export function reportMd(res) {
  const lines = ['# Sea trade validation (GUILD-SEA-B2, DIRECTIVE 39 phase B2: settlement demand, NPC buyers, shortages, offers)', '', '| arm | result | steps |', '|---|---|---|'];
  for (const k of ['open', 'held']) lines.push(`| ${k} | ${res[k].pass ? 'pass' : 'FAIL'} | ${res[k].steps.filter((s) => s.ok).length}/${res[k].steps.length} |`);
  lines.push('', `Tables: ${Object.entries(res.tables.rows).map(([k, n]) => `${k} ${n}`).join(', ')}${res.tables.problems.length ? ` - PROBLEMS: ${res.tables.problems.join('; ')}` : ''}`, '', '## Steps');
  for (const k of ['open', 'held']) { lines.push('', `### ${k}`); for (const s of res[k].steps) lines.push(`- [${s.ok ? 'x' : ' '}] ${s.step}${s.note ? ` - ${s.note}` : ''}`); }
  lines.push('', '## Rumours raised', ...res.open.rumours.map((t) => `- ${t}`));
  return `${lines.join('\n')}\n`;
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(ROOT, 'review');
  const res = await runAll();
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'sea-trade-validation.json'), JSON.stringify(res, null, 1));
  writeFileSync(join(out, 'sea-trade-validation.md'), reportMd(res));
  if (!args.includes('--quiet')) process.stdout.write(reportMd(res));
  process.exitCode = res.open.pass && res.held.pass ? 0 : 1;
}
