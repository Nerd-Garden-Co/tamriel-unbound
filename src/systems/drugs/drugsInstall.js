// THE DRUGS' INSTALL - InitMod's registrations (IL_2594): the eight use handlers, the groups' shelves, the
// court's two events, the three loot hooks, the witness, the three scans, the trade window's check and the save
// record. The host (world.js, through setDrugsHost) answers the player, the race, the region, the clock and the
// windows; the law is pure beside it. ScreenFx (the mod's post-process shader) has no text in the bundle: the
// envelopes ride the use result for a renderer to take up.
import { DRUG_TEMPLATE_INDICES, DRUG_TEXTURE_ARCHIVES, drugsOn, drugsCustomItemsForGroup, createDrugItem, drugTextureUrl, isDrugItem } from './drugRows.js';
import { newDrugState, useDrug, drugUpdate, drugSaveData, restoreDrugSaveData, KHAJIIT_RACE } from './drugLaw.js';
import { drugWitness, drugTradeCheck, drugCourtBegin, drugCourtEnd, drugCarryScan, drugTownReset, SKILL_STREETWISE, SKILL_STEALTH, WITNESS_LEGAL_REP } from './drugCrime.js';
import { drugContainerDraw, drugDungeonDraw, drugCorpseDraw, drugLootItem } from './drugLoot.js';
import { registerItemUseHandler, registerCustomItemsForGroup } from '../item/itemTemplates.js';
import { addVendorTextures } from '../textureReplacement.js';
import { liveStat } from '../statMods.js';
import { skillValue } from '../skills.js';
import { addItem } from '../inventory.js';
import { changeLegalRep } from '../court.js';
import { hudText } from '../notify.js';
import { registerContainerLootHandler } from '../containerLoot.js';
import { registerTabledLootHandler } from '../loot/loot.js';
import { registerEnemyDeathHandler } from '../../scenes/corpseMarker.js';

export const DRUGS_VENDOR = 'thieves-guild-pimps-and-pushers-items';

/**
 * @typedef {object} DrugsHost
 * @property {() => object} entity        the player entity (items, wagonItems, stats)
 * @property {() => number} [race]        PlayerEntity.Race (7 Khajiit)
 * @property {() => number} [regionIndex] PlayerGPS.CurrentRegionIndex
 * @property {() => number} [locationType] PlayerGPS.CurrentLocationType
 * @property {(bundle: object) => void} [cast]   AssignBundle(BypassSavingThrows) on the player
 * @property {(fx: readonly object[]) => void} [screenFx]   the renderer's take-up of the envelopes
 * @property {(immediate: boolean) => void} [spawnCityGuards]
 * @property {(crime: number) => void} [setCrime]   PlayerEntity.CrimeCommitted
 */
let _host = /** @type {DrugsHost|null} */ (null);
export function setDrugsHost(h) { const prev = _host; _host = h ?? null; return prev; }

let _state = newDrugState();
export const drugState = () => _state;
export function resetDrugState() { _state = newDrugState(); return _state; }
export const drugsSaveData = () => drugSaveData(_state);
export const restoreDrugsSaveData = (data) => restoreDrugSaveData(_state, data);

let _random = Math.random;
export function _setDrugsRandomForTests(fn) { _random = fn ?? Math.random; }

const player = () => _host?.entity?.() ?? null;

/** One drug's UseItem through the host: the lines to the HUD, the effects to the renderer; always handled. */
export function useDrugItem(item, collection, { entity } = {}) {
  if (!drugsOn() || !isDrugItem(item)) return null;
  const me = entity ?? player();
  if (!me) return null;
  const r = useDrug(item.templateIndex, _state, {
    liveEndurance: liveStat(me, 'endurance'), liveWillpower: liveStat(me, 'willpower'), race: _host?.race?.() ?? me.race ?? 0,
    pack: me.items ?? [], wagon: me.wagonItems ?? [], rng: _random,
  });
  for (const line of r.lines) hudText(line);
  _host?.screenFx?.(r.fx);
  return { kind: 'drug', text: null, lines: r.lines, fx: r.fx, addicted: r.addicted, consumed: true };   // handled: the ladder's own drug arm never runs
}

/** Update's frame: the bundles cast on the player, through the host. */
export function drugsFrame() {
  if (!drugsOn()) return [];
  const me = player();
  if (!me) return [];
  if (_host?.locationType) drugTownReset(_state, _host.locationType());
  const casts = drugUpdate(_state, { liveWillpower: liveStat(me, 'willpower') });
  for (const b of casts) _host?.cast?.(b);
  return casts;
}

const skills = (me) => ({ luck: liveStat(me, 'luck'), streetwise: skillValue(me, SKILL_STREETWISE), stealth: skillValue(me, SKILL_STEALTH) });

/** OnMobileNPCCreate: the witness. */
export function onDrugsTownsfolkSpawned() {
  if (!drugsOn()) return null;
  const me = player();
  if (!me) return null;
  const r = drugWitness(_state, { ...skills(me), rng: _random });
  if (r) {
    changeLegalRep(me, _host?.regionIndex?.() ?? 0, WITNESS_LEGAL_REP, 'drugs');
    hudText(r.text);
  }
  return r;
}
/** DaggerfallTradeWindow.OnTrade: the counter's snitch. */
export function onDrugsTrade() {
  if (!drugsOn()) return null;
  const me = player();
  if (!me) return null;
  const r = drugTradeCheck(_state, { ...skills(me), rng: _random });
  if (r) {
    _host?.setCrime?.(r.crime);
    _host?.spawnCityGuards?.(true);
    hudText(r.text);
  }
  return r;
}
/** OnCourtScreen: the drugs' own charge, set on the player before the trial reads it. */
export function onDrugsCourtScreen() {
  if (!drugsOn()) return null;
  const crime = drugCourtBegin(_state);
  if (crime != null) _host?.setCrime?.(crime);
  return crime;
}
/** OnEndPrisonTime: the confiscation and the reset. */
export function onDrugsPrisonEnd() {
  if (!drugsOn()) return [];
  const me = player();
  return drugCourtEnd(_state, me?.items ?? [], me?.wagonItems ?? []);
}
/** OnTeleportAction / OnTransitionInterior (the illegal count clears) and OnTransitionExterior (it stands). */
export function onDrugsScan({ clearsIllegal = true } = {}) {
  if (!drugsOn()) return _state;
  const me = player();
  return drugCarryScan(_state, { pack: me?.items ?? [], wagon: me?.wagonItems ?? [], clearsIllegal });
}

function addLootItems(items, draw, luck, quality, rolls) {
  let added = 0;
  for (let i = 0; i < draw.count; i++) {
    const t = drugLootItem(draw.table, luck, quality, rolls);
    if (!t) continue;
    addItem(items, createDrugItem(t.templateIndex), 'back');
    added++;
  }
  return added;
}
/** DrugsLoot_OnLootSpawned: PlayerActivate's event over a shelf or a house container (`Interior != null`). */
export function onDrugsContainerLoot(args) {
  if (!drugsOn() || !Array.isArray(args?.items) || args.buildingType == null) return 0;
  return addLootItems(args.items, drugContainerDraw(args, _random), args.luck ?? 50, args.quality ?? 0, _random);
}
/** DrugsLoot_OnDungeonLootSpawned: LootTables' event over a pile. */
export function onDrugsPileLoot(args) {
  if (!drugsOn() || !Array.isArray(args?.items)) return 0;
  const rolls = args.rolls ?? _random;
  return addLootItems(args.items, drugDungeonDraw(args.locationIndex, rolls), args.luck ?? 50, -1, rolls);
}
/** DrugsLoot_OnEnemyDeath: into the corpse (the entity's items). */
export function onDrugsEnemyDeath(entity, opts = {}) {
  if (!drugsOn() || !entity || entity.isPlayer || !Array.isArray(entity.items)) return 0;
  const rolls = opts.rolls ?? _random;
  const draw = drugCorpseDraw({ isClass: !!entity.isClass, careerIndex: entity.careerIndex ?? -1 }, rolls);
  if (!draw) return 0;
  return addLootItems(entity.items, draw, opts.luck ?? 50, -1, rolls);
}

registerCustomItemsForGroup(drugsCustomItemsForGroup);

let _installed = false;
/** Once, at the scene boot. */
export function installDrugs({ fetchBytes = null } = {}) {
  if (_installed) return 0;
  _installed = true;
  const use = (item, collection, ctx) => useDrugItem(item, collection, ctx);
  use.usable = () => drugsOn();
  for (const t of DRUG_TEMPLATE_INDICES) registerItemUseHandler(t, use);
  registerContainerLootHandler(DRUGS_VENDOR, onDrugsContainerLoot);
  registerTabledLootHandler(DRUGS_VENDOR, onDrugsPileLoot);
  registerEnemyDeathHandler(DRUGS_VENDOR, onDrugsEnemyDeath);
  const load = fetchBytes ?? (async (archive) => {
    const r = await fetch(drugTextureUrl(archive));
    if (!r.ok) throw new Error(`${DRUGS_VENDOR} ${archive}: ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  });
  return addVendorTextures(DRUG_TEXTURE_ARCHIVES.map((archive) => ({ archive, record: 0, frame: 0, standIn: true, lazy: true, fileName: `${archive}_0-0`, load: () => load(archive) })));
}
export function _resetDrugsInstall() {
  _installed = false;
  registerContainerLootHandler(DRUGS_VENDOR, null);
  registerTabledLootHandler(DRUGS_VENDOR, null);
  registerEnemyDeathHandler(DRUGS_VENDOR, null);
}
export { KHAJIIT_RACE };
