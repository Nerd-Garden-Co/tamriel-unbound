// Every act goes through the host's own doors, so a shot's blow lands as a played one does.

import { fpArm } from '../../combat/fpArm.js';
import { createWeapon } from '../../combat/enemyEquipment.js';
import { createTempItem } from '../../systems/createItem.js';
import { equipItem } from '../../systems/equip.js';
import { rbRows } from '../../net/regionBoss/rbRoster.js';
import { applyRegionBossFoe, applyRegionBossAdd } from '../../scenes/regionBoss/rbBody.js';
import { fail } from './errors.js';

/** A foe's default stand-off from the player when a spawn names none (metres). */
export const SPAWN_DIST_M = 6;

const r2 = (v) => Math.round(v * 100) / 100;
const forward = (yaw) => [Math.sin(yaw), 0, Math.cos(yaw)];

export function createActor(ctx) {
  const h = ctx.host;
  let seq = 0;
  const foes = () => (h.kind === 'world' ? (h.exteriorFoes?.foes ?? []) : (h.ctx?.foes ?? []));
  const idOf = (f) => (f._directorId ??= `foe:${++seq}`);
  const feetOf = (f) => (f.ai?.feet ? [...f.ai.feet] : [0, 0, 0]);
  const playerFeet = () => (h.playerSpawned ? [...h.player.pos] : [...h.cam.pos]);
  const playerEye = () => (h.playerSpawned ? h.player.eyeAt() : [...h.cam.pos]);
  const stateOfFoe = (f) => ({ id: idOf(f), kind: 'foe', type: f.mobileType ?? null, pos: feetOf(f).map(r2), yaw: f.ai?.yaw ?? null, hp: f.entity?.health ?? null, maxHp: f.entity?.maxHealth ?? null, dead: !!f.dead, corpse: !!(f.corpse || f.corpseBatch), detected: !!f.ai?.detected, label: f._directorLabel ?? null, size: f.entity?.regionBoss?.size ?? f.entity?.regionBossAdd?.size ?? 1, title: f.entity?.regionBoss?.title ?? null });
  const stateOfPlayer = () => { const e = h.playerEntity; return { id: 'player', kind: 'player', type: null, pos: playerFeet().map(r2), eye: playerEye().map(r2), yaw: h.cam.yaw, pitch: h.cam.pitch, hp: e?.health ?? null, maxHp: e?.maxHealth ?? null, mp: e?.magicka ?? null, dead: !((e?.health ?? 1) > 0) }; };
  const nearest = () => {
    const p = playerFeet();
    const live = foes().filter((f) => !f.dead && f.ai?.feet);
    live.sort((a, b) => Math.hypot(a.ai.feet[0] - p[0], a.ai.feet[2] - p[2]) - Math.hypot(b.ai.feet[0] - p[0], b.ai.feet[2] - p[2]));
    return live[0] ?? null;
  };
  const find = (id) => {
    if (id === 'nearest') { const f = nearest(); if (!f) fail('E_UNKNOWN_ACTOR', 'no standing foe', { fix: 'actor.spawn one' }); return f; }
    // a cast id is a label the studio spawned with - the handle a rig names before the id exists
    const f = foes().find((x) => x._directorId === id) ?? foes().find((x) => x._directorLabel === id && !x.dead);
    if (!f) fail('E_UNKNOWN_ACTOR', `no actor ${id}`, { fix: 'actor.list names them (ids foe:N, labels as spawned)' });
    return f;
  };
  const posOf = (id) => (id === 'player' ? playerFeet() : feetOf(find(id)));
  const groundAt = (x, z) => { const g = typeof h.heightAt === 'function' ? h.heightAt(x, z) : null; return Number.isFinite(g) ? g : null; };
  const spawn = async ({ mobileType, at, dist = SPAWN_DIST_M, yawOffset = 0, yaw, level, gender, allied = false, label, boss, size }) => {
    // A boss spawn may leave mobileType to its row: the row names the base; an add's size rides applyRegionBossAdd.
    const row = boss ? rbRows().find((r) => r.region === boss.region && r.slot === boss.slot) : null;
    if (boss && !row) fail('E_RANGE', `no region boss ${boss.region}${boss.slot}`, { fix: 'a region index with ground in rbRoster.json and slot a|b' });
    if (row) { mobileType = mobileType ?? row.base; level = level ?? row.level; }
    if (mobileType == null) fail('E_PARAMS', 'mobileType, or boss: { region, slot }');
    const p = playerFeet();
    let pos = at ? [...at] : (() => { const d = forward(h.cam.yaw + yawOffset); const x = p[0] + d[0] * dist, z = p[2] + d[2] * dist; return [x, groundAt(x, z) ?? p[1], z]; })();
    const faceYaw = yaw ?? Math.atan2(p[0] - pos[0], p[2] - pos[2]);
    const stand = (where, loose) => {
      if (h.kind === 'world') return h.exteriorFoes.spawnFoe(mobileType, where, { gender: gender ?? 'male', yaw: faceYaw, level: level ?? null, allied, transient: true, loose });
      if (h.ctx?.spawnLooseFoe) return h.ctx.spawnLooseFoe(mobileType, where, { gender: gender ?? null, yawRad: faceYaw, level: level ?? null, allied });
      return fail('E_HOST', 'this host spawns no foes', { fix: 'session.load world or dungeon' });
    };
    let f = await stand(pos, false);
    if (!f) {
      // A fly camera hangs metres over the land, and a staged cast is no encounter roll: the stand is retried on the ground, outside the encounter cap.
      const ground = groundAt(pos[0], pos[2]);
      if (ground != null && Math.abs(pos[1] - ground) > 0.5) pos = [pos[0], ground, pos[2]];
      f = await stand(pos, true);
      if (!f) fail('E_RANGE', `the pool refused mobile type ${mobileType} at ${pos.map(r2).join(',')}`, { fix: `state.origin names the camera's pixel and eye; spawn with at: [x, ${ground != null ? r2(ground) : 'ground'}, z] on the ground${ground != null ? ` (heightAt there is ${r2(ground)})` : ' (no heightAt on this host: read a standing actor\'s pos from actor.list)'}, or camera.pose nearer the ground first`, data: { tried: pos.map(r2), ground, flying: !h.playerSpawned } });
    }
    if (row && f.entity) applyRegionBossFoe(f.entity, row);
    if (size != null && f.entity && !f.entity.regionBoss) applyRegionBossAdd(f.entity, { i: 0, k: 0, sz: size });
    if (label) f._directorLabel = label;
    idOf(f);
    return stateOfFoe(f);
  };
  const strike = (f, dmg) => {
    if (h.kind === 'world') h.exteriorFoes.damageFoe(f, dmg, h.player.pos, null, { fromPlayer: true });
    else h.ctx.damageFoe(f, dmg, null, null);
    return stateOfFoe(f);
  };
  const spellByRef = (ref) => {
    const map = h.spellsByIndex?.();
    if (typeof ref === 'number') { const sp = map?.get?.(ref); if (!sp) fail('E_RANGE', `no SPELLS.STD spell ${ref}`); return sp; }
    const own = (h.playerEntity.spells ?? []).find((s) => s.name === ref);
    if (own) return own;
    for (const sp of map?.values?.() ?? []) if (sp.name === ref) return sp;
    fail('E_RANGE', `no spell named ${ref}`, { fix: 'a SPELLS.STD name, or one in the book (state.entity)' });
  };
  const needWorld = (what) => { if (h.kind !== 'world') fail('E_HOST', `${what} is the world host's`, { fix: 'session.load world' }); };
  let god = false;
  ctx.clock.onFoot(() => { if (god && h.playerEntity && h.playerEntity.health < 1) h.playerEntity.health = 1; });
  const commands = {
    'actor.list': () => ({ actors: [stateOfPlayer(), ...foes().map(stateOfFoe)] }),
    'actor.state': ({ id }) => (id === 'player' ? stateOfPlayer() : stateOfFoe(find(id))),
    'actor.spawn': (p) => spawn(p),
    'actor.despawn': ({ id }) => { const f = find(id); return strike(f, Math.max(1, (f.entity?.health ?? 1) * 4)); },
    'actor.pose': ({ id, pos, yaw }) => {
      if (id === 'player') { if (pos) h.spawnPlayer(pos[0], pos[1], pos[2]); if (yaw != null) { h.cam.yaw = yaw; h.lookFilter?.settle?.(); } return stateOfPlayer(); }
      const f = find(id);
      if (pos && f.ai?.feet) { f.ai.feet[0] = pos[0]; f.ai.feet[1] = pos[1]; f.ai.feet[2] = pos[2]; }
      if (yaw != null && f.ai) f.ai.yaw = yaw;
      return stateOfFoe(f);
    },
    'actor.teleport': ({ pos }) => { h.spawnPlayer(pos[0], pos[1], pos[2]); return stateOfPlayer(); },
    'actor.hurt': ({ n }) => { h.hurtPlayer(h.playerEntity, n); return { hp: h.playerEntity.health }; },
    'actor.strike': ({ id, dmg }) => strike(find(id), dmg),
    'actor.die': ({ real, roll }) => {
      if (real) { if (!h.forcePlayerDeath) fail('E_HOST', 'no real death door here', { fix: 'session.load world, or real:false' }); h.forcePlayerDeath(h.playerEntity); }
      else fpArm.die(roll);
      return { ok: true };
    },
    'actor.revive': () => { fpArm.revive(); const e = h.playerEntity; if (e) e.health = e.maxHealth ?? e.health; return { hp: e?.health ?? null }; },
    'actor.attack': () => { if (h.kind === 'world') h.weaponRig.clickAttack(); else h.ctx.playerClickAttack(); return { ok: true }; },
    'actor.sheath': ({ sheathed }) => {
      const rig = h.kind === 'world' ? h.weaponRig : h.ctx.weaponRig;
      const now = !!rig?.playerWeapon?.sheathed;
      if (now !== sheathed) (h.kind === 'world' ? h.weaponRig.toggleSheath() : h.ctx.toggleSheath());
      return { sheathed: !!rig?.playerWeapon?.sheathed };
    },
    'actor.ready': ({ spell }) => { needWorld('actor.ready'); const sp = spellByRef(spell); h.magic.readySpell(sp, { free: true }); return { name: sp.name }; },
    'actor.cast': ({ target }) => {
      needWorld('actor.cast');
      const eye = playerEye();
      let dir;
      if (target) { const t = Array.isArray(target) ? target : (() => { const p = posOf(target); return [p[0], p[1] + 1, p[2]]; })(); const d = [t[0] - eye[0], t[1] - eye[1], t[2] - eye[2]]; const l = Math.hypot(...d) || 1; dir = d.map((v) => v / l); }
      else dir = [Math.sin(h.cam.yaw) * Math.cos(h.cam.pitch), Math.sin(h.cam.pitch), Math.cos(h.cam.yaw) * Math.cos(h.cam.pitch)];
      h.magic.castInput(eye, dir);
      return { ok: true };
    },
    'actor.give': ({ weapon, item, equip }) => {
      const it = weapon ? createWeapon(weapon.template, weapon.material) : item != null ? createTempItem(item) : null;
      if (!it) fail('E_PARAMS', 'name a weapon {template, material} or an item row', { fix: 'see schema.commands["actor.give"]' });
      (h.playerEntity.items ??= []).push(it);
      if (equip) equipItem(h.playerEntity, it);
      return { name: it.shortName ?? it.name ?? String(it.templateIndex), equipped: !!equip, index: h.playerEntity.items.length - 1 };
    },
    'actor.equip': ({ index }) => { const it = h.playerEntity.items?.[index]; if (!it) fail('E_RANGE', `no pack item ${index}`); equipItem(h.playerEntity, it); return { name: it.shortName ?? it.name ?? String(it.templateIndex) }; },
    'actor.spells': ({ names }) => {
      const book = (h.playerEntity.spells ??= []);
      for (const n of names) { const sp = spellByRef(n); if (!book.some((s) => s.name === sp.name)) book.push(sp); }
      return { book: book.map((s) => s.name) };
    },
    'actor.vitals': ({ hp, mp, fatigue, god: g }) => {
      const e = h.playerEntity;
      if (hp != null) e.health = hp; if (mp != null) e.magicka = mp; if (fatigue != null) e.fatigue = fatigue; if (g != null) god = g;
      return { hp: e.health, mp: e.magicka, fatigue: e.fatigue, god };
    },
    'actor.aggro': ({ id }) => { const f = find(id); if (f.ai) f.ai.detected = true; if (h.kind === 'world') h.exteriorFoes.noticedPlayer?.(f, h.player.pos); return stateOfFoe(f); },
    'actor.body': ({ lane, roll }) => { const played = lane === 'hurt' ? !!fpArm.hurt(roll) : lane === 'die' ? !!fpArm.die(roll) : (fpArm.revive(), true); return { played, third: !!fpArm.thirdActive?.() }; },
    // Replayed at a fixed clock in one call, so the Rust client's `--replay` of the same script must end at the same pose.
    'actor.replay': (s) => {
      needWorld('actor.replay');
      const player = h.player, cam = h.cam, collider = h.collider, state = h.state;
      if (s.stats) player.stats = { speed: s.stats.speed ?? 50, running: s.stats.running ?? 30, swimming: s.stats.swimming ?? 30 };
      player.jumpBoost = () => s.jumpBoost ?? 1;
      if (!s.parkour) player.parkour = null;
      if (!s.climb) player.climb = null;
      const dt = 1 / (s.hz ?? 20);
      const keptCover = collider.cover;   // the billboards' cover is the JS side's alone: off unless the script asks
      if (!s.cover) collider.cover = null;
      let ticks = 0;
      const legs = [];
      const cur = state.current, tr = state.pixelTranslation(cur.x, cur.y);
      for (const t of s.ticks) {
        cam.yaw = t.yaw ?? 0; cam.pitch = t.pitch ?? 0;
        for (let i = 0; i < (t.n ?? 1); i++) {
          player.update(dt, { forward: t.f ?? 0, strafe: t.s ?? 0, run: !!t.run, autoRun: false, back: (t.f ?? 0) < 0, sneak: false, jump: !!t.jump, up: !!t.jump, down: false, crouch: !!t.crouch && i === 0 }, cam.yaw, cam.pitch);
          ticks++;
        }
        legs.push([ticks, player.pos[0] - tr[0], player.pos[1] - tr[1], player.pos[2] - tr[2], !!player.grounded]);
      }
      collider.cover = keptCover;
      const e = player.eyeAt(), f = player.pos;
      return { ticks, pixel: [cur.x, cur.y], feet: [f[0] - tr[0], f[1] - tr[1], f[2] - tr[2]], eye: [e[0] - tr[0], e[1] - tr[1], e[2] - tr[2]], grounded: !!player.grounded, legs };
    },
  };
  return { foes, idOf, find, posOf, playerFeet, playerEye, stateOfFoe, stateOfPlayer, spawn, commands };
}
