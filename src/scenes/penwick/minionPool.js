// the Penwick minions over the port's foe pool - the adapter between scenes/penwick/minionHost.js (the
// PenwickMinion component's life, MB-L3c) and the pool's records (scenes/exteriorFoes.js, read and written here, never
// edited): a record read as the host's entity row, a dropped pile as its loot box, the collider as its probes, and each
// ACT the host drains landed on the record's senses, motor, items, team and the HUD. The proxy a follower chases is a
// bare record of this file's own, the shape the senses accept as a target. `view` is the scene (a scripted one in
// the pins): record(id), records(), piles(), player() {feet, forward, yaw, willpower}, settings(), now(), frame(),
// collider {raycast, sphereOverlaps, capsuleCast}, say(text, args), removePile(pile), roll().
import { createPenwickMinions } from './minionHost.js';
import { MOBILE_TEAMS } from '../../characters/enemy/enemyTargets.js';
import { GIVE_UP_TICKS } from '../../characters/enemy/enemyMotor.js';
import { getItemHands } from '../../characters/equipTable.js';
import { isShieldTemplate } from '../../systems/armorMaterials.js';
import { ITEM_GROUPS } from '../../characters/equipRules.js';

/** DFU's EntityTypes: the player 1, a monster 4, a class foe 5 (MobileTypes 128 and up). */
export const ENTITY_TYPE = Object.freeze({ player: 1, enemyMonster: 4, enemyClass: 5 });
/** DFU's MobileTeams as the law counts them (PlayerEnemy 0, PlayerAlly 1 ...); an unknown word is PlayerEnemy. */
export const teamNumberOf = (team) => { const i = MOBILE_TEAMS.indexOf(team); return i < 0 ? 0 : i; };
export const teamWordOf = (n) => MOBILE_TEAMS[n] ?? MOBILE_TEAMS[0];
/** DaggerfallUnityItem.GetWeaponType: the Weapons template to WeaponTypes, an enchanted staff Staff_Magic (3). */
const WEAPON_TYPE_OF = Object.freeze({ 113: 0, 114: 1, 115: 2, 116: 4, 117: 5, 118: 6, 119: 7, 120: 8, 121: 9, 122: 10, 123: 11, 124: 12, 125: 13, 126: 14, 127: 15, 128: 16, 129: 17, 130: 18 });
const STAFF = 115, STAFF_MAGIC = 3;
const groupOf = (it) => (typeof it.group === 'string' ? (ITEM_GROUPS[it.group] ?? ITEM_GROUPS.None) : it.group);
const templateOf = (it) => it.templateIndex ?? it.template ?? -1;
export function weaponTypeOf(it) {
  if (groupOf(it) !== ITEM_GROUPS.Weapons) return -1;
  const t = templateOf(it);
  if (t === STAFF && (it.magic || (it.enchantments?.length ?? 0) > 0)) return STAFF_MAGIC;
  return WEAPON_TYPE_OF[t] ?? -1;
}

/** A pack item as minionEquip.js reads it: worn where its slot is set, the shield by its template, the hands DFU's. */
export function itemView(it) {
  return {
    name: it.name ?? null,
    isEquipped: it.equipSlot != null && it.equipSlot >= 0,
    condition: it.currentCondition ?? 0,
    value: it.value ?? 0,
    slot: it.equipSlot ?? -1,
    isShield: groupOf(it) === ITEM_GROUPS.Armor && isShieldTemplate(templateOf(it)),
    hands: getItemHands(it),
    weaponType: weaponTypeOf(it),
  };
}

/** The worn table off the pack: slot -> the worn item's value (the port keeps no ItemEquipTable; a slot on an item is the wearing). */
export function wornOf(items) {
  const out = {};
  for (const it of items) if (it.equipSlot != null && it.equipSlot >= 0) out[it.equipSlot] = it.value ?? 0;
  return out;
}

/** A pool record as the host's entity row. Dead or gone is inactive; a quest foe is a quest target. */
export function entityRowOf(f, uid = f.uid) {
  const items = f.entity.items ?? [];
  return {
    id: uid,
    active: !f.dead,
    pos: f.ai.feet,
    team: teamNumberOf(f.entity.team),
    name: f.entity.name ?? f.basics?.name ?? '',
    mobileId: f.mobileType,
    maxHealth: f.entity.maxHealth,
    maxFatigue: f.entity.maxFatigue ?? f.entity.fatigue,
    maxMagicka: f.entity.maxMagicka ?? f.entity.magicka,
    entityType: f.mobileType >= 128 ? ENTITY_TYPE.enemyClass : ENTITY_TYPE.enemyMonster,
    motorHostile: f.ai.isHostile,
    isQuestTarget: !!f.questBehaviour,
    attackableByAI: !!f.questBehaviour?.isAttackableByAI,
    inSight: !!f.ai.inSight,
    hasTarget: f.ai.target != null,
    items: items.map(itemView),
    equipped: wornOf(items),
  };
}

/** A dropped pile as the host's loot box. */
export const lootBoxOf = (p) => ({ id: p.id, playerOwned: !!p.playerOwned, pos: p.pos, items: (p.items ?? []).map(itemView) });

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** The pool numbers a record on its first idOf (corpseKeyOf); the view hands the number, else the record's own. */
const uidOf = (view, f) => (view.uidOf ? view.uidOf(f) : f.uid);

/** The proxy target a follower chases: a bare record the senses can read - feet, no hostility, the ally's side. */
export const makeProxy = (id, pos, layer) => ({ isProxy: true, penwickProxyOf: id, layer, ai: { feet: [...pos], isHostile: false, inSight: false, target: null }, entity: { team: 'PlayerAlly', health: 1, maxHealth: 1 } });

export function minionDeps(view, proxies) {
  const records = () => view.records().filter((f) => !f.dead);
  const entityOnRay = (from, dir, reach) => {
    for (const f of records()) {
      const d = [f.ai.feet[0] - from[0], f.ai.feet[1] - from[1], f.ai.feet[2] - from[2]];
      const along = d[0] * dir[0] + d[1] * dir[1] + d[2] * dir[2];
      if (along <= 0 || along > reach) continue;
      const off = Math.hypot(d[0] - dir[0] * along, d[1] - dir[1] * along, d[2] - dir[2] * along);
      if (off <= ENTITY_RAY_RADIUS) return along;
    }
    return null;
  };
  return {
    now: () => view.now(),
    frame: () => view.frame(),
    player: () => { const p = view.player(); return { pos: p.feet, forward: p.forward, willpower: p.willpower }; },
    settings: () => view.settings(),
    entity: (id) => { const f = view.record(id); return f ? entityRowOf(f, uidOf(view, f)) : null; },
    entities: (pos, reach) => records().filter((f) => dist(f.ai.feet, pos) <= reach).map((f) => entityRowOf(f, uidOf(view, f))),
    loot: (pos, reach) => view.piles().filter((p) => dist(p.pos, pos) <= reach).map(lootBoxOf),
    ray: (from, dir, reach) => {
      const level = view.collider.raycast(from, dir, reach);
      const ent = entityOnRay(from, dir, reach);
      const hitLevel = Number.isFinite(level) && level < reach;
      if (!hitLevel && ent === null) return null;
      const isEntity = ent !== null && (!hitLevel || ent < level);
      const t = isEntity ? ent : level;
      return { isEntity, point: [from[0] + dir[0] * t, from[1] + dir[1] * t, from[2] + dir[2] * t], solid: !isEntity };
    },
    overlap: (pos, radius) => view.collider.sphereOverlaps(pos, radius),
    // Physics.CheckCapsule has no port twin: three spheres along the axis stand in for the capsule's volume
    capsule: (a, b, radius) => [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b].some((p) => view.collider.sphereOverlaps(p, radius)),
    roll: () => view.roll(),
    proxies,
  };
}
/** EnemySenses' CanSeeTarget reads a body's capsule; the ray's entity test is a half-metre about the feet column. */
export const ENTITY_RAY_RADIUS = 0.5;

export function landAct(a, ctx) {
  const f = a.id != null ? ctx.record(a.id) : null;
  const target = (t) => (t === null || t === undefined ? null : t === 'player' ? ctx.playerTarget : t === 'proxy' ? (ctx.proxies.get(a.id) ?? null) : ctx.record(t));
  switch (a.act) {
    // SetMinionObjectName names the GameObject, never the entity: the record carries it beside its own name
    case 'name': if (f) f.penwickName = a.name; return null;
    case 'proxy': ctx.proxies.set(a.id, makeProxy(a.id, a.pos, a.layer)); return null;
    case 'senses': if (f) { f.ai.sightRadius = a.sight; f.ai.hearingRadius = a.hearing; } return null;
    case 'target': if (f) f.ai.target = target(a.target); return null;
    case 'secondary': if (f) f.ai.secondaryTarget = target(a.target); return null;
    // the save and the wire carry the two team fields apart: a control change writes both
    case 'team': if (f) { f.entity.team = teamWordOf(a.team); f.entity.mobileTeam = f.entity.team; } return null;
    case 'volume': if (f?.sounds) { f.sounds.muted = a.mute; if (a.volume !== null && a.volume !== undefined) f.sounds.volumeScale = a.volume; } return null;
    case 'hud': ctx.say(a.text, a.args); return { side: 'hud', text: a.text, args: a.args };
    case 'sensesEnabled': if (f) f.ai.sensesEnabled = a.enabled; return null;
    case 'destroyProxy': ctx.proxies.delete(a.id); return null;
    case 'destroyComponent': ctx.forget(a.id); return null;
    case 'proxyMove': { const p = ctx.proxies.get(a.id); if (p) p.ai.feet = [...a.pos]; return null; }
    case 'known': if (f) f.ai.lastKnownTargetPos = a.pos ? [...a.pos] : null; return null;
    case 'giveUp': if (f) f.ai.giveUpTimer = a.timer; return null;
    case 'teleport': if (f) { f.ai.feet = [...a.pos]; f.ai.yaw = ctx.player().yaw; } return null;
    case 'classic': if (f) f.ai.wouldBeSpawned = a.on; return null;
    case 'hearing': if (f) f.ai.hearingRadius = a.hearing; return null;
    case 'detected': if (f) f.ai.detected = true; return null;
    case 'take': {
      const p = ctx.pile(a.loot);
      if (!f || !p || !(a.item < (p.items?.length ?? 0))) return null;
      const [it] = p.items.splice(a.item, 1);
      (f.entity.items ??= []).push(it);
      return { side: 'take', id: a.id, loot: a.loot, item: a.item, template: templateOf(it) };
    }
    case 'removeLoot': { const p = ctx.pile(a.loot); if (p) ctx.removePile(p); return { side: 'removeLoot', loot: a.loot }; }
    case 'unequip': if (f) { for (const it of f.entity.items ?? []) if (it.equipSlot === a.slot) it.equipSlot = null; f._penwickSlot = a.slot; } return null;
    case 'equip': if (f) { const it = (f.entity.items ?? [])[a.item]; if (it) it.equipSlot = f._penwickSlot ?? null; f._penwickSlot = null; } return null;
    case 'attackable': { const t = ctx.record(a.target); if (t?.questBehaviour) t.questBehaviour.isAttackableByAI = true; return null; }
    case 'hostileTo': {
      if (!f) return null;
      const feet = ctx.player().feet;
      if (a.target === 'player') { f.ai.isHostile = true; f.ai.giveUpTimer = GIVE_UP_TICKS; f.ai.lastKnownTargetPos = [...feet]; f.ai.makeHostileToPlayer?.(GIVE_UP_TICKS, feet); return null; }
      const t = target(a.target);
      if (!t) return null;
      // MakeEnemyHostileToAttacker's gate: reassigned with no target, the current one unseen, or it past 2
      const cur = f.ai.target;
      const curFeet = cur === null || cur === undefined ? null : cur === ctx.playerTarget ? feet : cur.ai?.feet ?? null;
      if (cur == null || !f.ai.inSight || curFeet === null || dist(f.ai.feet, curFeet) > 2) {
        f.ai.target = t; f.ai.secondaryTarget = t; f.ai.lastKnownTargetPos = t.ai?.feet ? [...t.ai.feet] : null; f.ai.giveUpTimer = GIVE_UP_TICKS;
      }
      return null;
    }
    case 'heal': if (f) { const e = f.entity; e.health = Math.min(e.maxHealth, e.health + a.health); e.fatigue = Math.min(e.maxFatigue ?? e.fatigue, e.fatigue + a.fatigue); e.magicka = Math.min(e.maxMagicka ?? e.magicka, e.magicka + a.magicka); } return null;
    case 'fill': if (f) { const e = f.entity; e.health = a.health; e.fatigue = a.fatigue; e.magicka = a.magicka; } return null;
    case 'move': if (f) f.ai.feet = [...a.pos]; return null;
    default: return null;
  }
}

export function createPenwickMinionPool(view) {
  const proxies = new Map();
  const forgotten = new Set();
  const deps = minionDeps(view, proxies);
  const host = createPenwickMinions(deps);
  const ctx = {
    record: (id) => view.record(id),
    proxies,
    player: () => view.player(),
    playerTarget: view.playerTarget ?? null,
    say: (text, args) => view.say?.(text, args),
    pile: (id) => view.piles().find((p) => p.id === id) ?? null,
    removePile: (p) => view.removePile?.(p),
    forget: (id) => forgotten.add(id),
  };
  const land = () => { const out = []; for (const a of host.drain()) { const s = landAct(a, ctx); if (s) out.push(s); } return out; };
  return {
    host,
    proxies,
    deps,
    isMinion: (f) => host.minions.some((m) => m.id === uidOf(view, f)),
    /** The records' object names, for a save (InitializeOnLoad reads them back). */
    names: () => view.records().filter((f) => f.penwickName).map((f) => ({ id: uidOf(view, f), name: f.penwickName })),
    /** [GuideMinions] after the pool's own update; the acts landed. */
    frame() { host.guideMinions(); return land(); },
    activate(f, mode, distance) { const ok = host.activate(uidOf(view, f), mode, distance); land(); return ok; },
    rest() { host.rest(); return land(); },
    load(rows) { host.initializeOnLoad(rows); land(); host.repositionFollowers(); return land(); },
    addMinion(f) { const m = host.addNewMinion(uidOf(view, f)); land(); return m; },
    forgotten,
  };
}
