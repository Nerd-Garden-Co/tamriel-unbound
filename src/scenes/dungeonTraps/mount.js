// Traps are part of every Daggerfall dungeon, by the owner's word: no switch and fixed rules, so every client lays the same traps;
// only the mimic's voice and sprite set stay the player's. The lay waits for the first frame inside so a loaded save's
// feet are kept clear, as the Rust stage's.
import { createTrapsHost } from '../../systems/dungeon/traps/host.js';
import { readTrapSettings, storeReader } from '../../systems/dungeon/traps/settings.js';
import { skillValue, SKILLS } from '../../systems/skills.js';
import { liveStat } from '../../systems/statMods.js';
import { CAPSULE_HEIGHT, CAPSULE_RADIUS } from '../../player/motor.js';
import { trapSurvey } from './survey.js';
import { colliderTrapProbe } from './colliderProbe.js';
import { trapWorld, livingRow } from './scene.js';
import { applyTrapFrame } from './apply.js';
import { createTrapFixtures, pictureProbe } from './fixtureDraw.js';
import { trapInFront, disarmSkillOf, landPress, trapMissiles, landShots } from './hands.js';
import { d100 } from '../../systems/dungeon/traps/random.js';
import { MODE } from '../../systems/dungeon/traps/interact.js';
import { isGateArena } from '../../world/gate/gateArena.js';
import { isArenaFloor } from '../../world/arena/arenaFloor.js';
import { isSdRealm } from '../../world/superDungeon/sdRealm.js';

export const TRAPS_VENDOR = 'dungeon-traps';
export const TRAP_PREFERENCES = Object.freeze(['TrappedChests.MimicSounds', 'TrappedChests.MimicTextures']);
export const trapRules = (store = storeReader()) => (section, key) => (TRAP_PREFERENCES.includes(`${section}.${key}`) ? store(section, key) : undefined);

const boxOf = (positions, m) => {
  if (!positions?.length || !m) return null;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i + 2 < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    const p = [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
    for (let a = 0; a < 3; a++) { if (p[a] < min[a]) min[a] = p[a]; if (p[a] > max[a]) max[a] = p[a]; }
  }
  return { min, max };
};

export function trapDoors(objects) {
  const out = [];
  for (const o of objects?.values?.() ?? []) {
    if (o?.kind !== 'door' || o.special) continue;
    const bounds = boxOf(o.cpu?.positions, o.base);
    if (!bounds) continue;
    out.push({ id: o.key, center: [0, 1, 2].map((a) => (bounds.min[a] + bounds.max[a]) / 2), bounds, closed: o.state === 'start', plain: !o.sealed });
  }
  return out;
}

// Ceiling.Spring shuts each door of the room (SetOpen(false)) and locks it at 10; Beat gives the old locks back.
export function setTrapDoor(actions, d) {
  const o = actions?.objects?.get(d.id);
  if (!o || o.kind !== 'door') return false;
  if (d.shut && o.state === 'end') actions.toggleDoor(o);
  if (d.toggle) actions.toggleDoor(o, true);
  if (Number.isFinite(d.lock)) o.currentLockValue = d.lock;
  if (d.failedSkill != null) o.failedSkillLevel = d.failedSkill;
  return true;
}

export function livingRows({ player, feet, height = CAPSULE_HEIGHT, foes = [] }) {
  const rows = [livingRow('player', [...feet], { kind: 'player', health: player.health, maxHealth: player.maxHealth, radius: CAPSULE_RADIUS, height, hostile: false })];
  foes.forEach((f, i) => {
    if (!f || f.dead || !f.entity || !f.ai?.feet) return;
    rows.push(livingRow(`foe:${i}`, [...f.ai.feet], {
      kind: f.companion != null ? 'follower' : 'foe', health: f.entity.health, maxHealth: f.entity.maxHealth,
      height: Math.max(0.5, f.ai.height ?? CAPSULE_HEIGHT), hostile: !!f.ai.isHostile, classEnemy: f.mobileType >= 128,
    }));
  });
  return rows;
}

// The levels the port builds itself (the gate's court, the arena's sand, the Shattered Hour) are no Daggerfall dungeon: by
// the owner's ruling they lay no traps.
export const madeLevel = (location) => isGateArena(location) || isArenaFloor(location) || isSdRealm(location);

// Without a draw (the node pins) the law runs undrawn.
export function mountDungeonTraps({ read = trapRules(), collider, doors = () => [], blocks = [], mapId = 0, locationName = '', location = null, draw = null } = {}) {
  if (madeLevel(location)) return null;
  const settings = readTrapSettings(read);
  const host = createTrapsHost(settings);
  const probe = colliderTrapProbe(collider);
  let clock = 0;
  // A save's rows wait for the lay, so a loaded game's noticed and disarmed traps stand before the first frame reads them.
  let pending = null;
  let last = null;
  const mount = {
    host, settings, laid: null, fixtures: null,
    lay(feet) {
      mount.laid = host.lay(trapSurvey(blocks, { mapId, locationName, doors: doors(), player: feet ? [...feet] : null }), probe);
      if (pending) { host.restore(pending); pending = null; }
      if (draw) {
        const spots = host.traps.flatMap((t) => (t.run ? [t.at, t.run.top] : [t.at]));
        mount.fixtures = createTrapFixtures({ renderer: draw.renderer, dynamicDraws: draw.dynamicDraws, ray: pictureProbe(draw.drawList, draw.automapEntries, spots).ray, traps: host.traps });
      }
      return mount.laid;
    },
    // The mod's Hold sets the entity's paralysis, so a bear trap or a net stops the player as a spell's hold does.
    holdsPlayer: () => host.holds.has('player'),
    frame(dt, scene, hooks = {}) {
      if (!host.laid) mount.lay(scene.feet);
      clock += dt;
      const { player } = scene;
      const world = trapWorld({
        living: livingRows(scene), playerPos: [...scene.feet], cameraPos: scene.eye ? [...scene.eye] : null, settings, probe, host,
        stealth: skillValue(player, SKILLS.Stealth), luck: liveStat(player, 'luck'), sneaking: !!scene.sneaking,
        grounded: scene.grounded !== false, swimming: !!scene.swimming, doorClosed: scene.doorClosed ?? (() => true),
      });
      world.time = clock;
      world.playerLevel = player.level ?? 1;
      const ev = host.frame(world, dt);
      applyTrapFrame(ev, hooks, scene.feet);
      if (scene.missiles) landShots(host.shots(trapMissiles(scene.missiles), world), hooks, scene.feet);
      mount.fixtures?.frame(ev, dt);
      last = { world, player, feet: [...scene.feet], hooks };
      return ev;
    },
    // A trap behind the ladder's own winner leaves it the press; the roll is TrapHandle.Activate's Random.Range(1, 101).
    // The game names Talk mode 'dialogue' (interactionMode.js), the law 'talk'.
    press(look, mode, nearerThan = Infinity, { draw = Math.random, rows } = {}) {
      if (!host.laid || !last) return null;
      const hit = trapInFront(host.traps, last.feet, look, rows);
      if (!hit || !(hit.distance < nearerThan)) return null;
      const ev = host.activate(hit.trap, mode === 'dialogue' ? MODE.Talk : mode, last.world, { roll: d100(draw()), skill: disarmSkillOf(last.player, hit.trap) });
      landPress(ev, last.player, last.hooks, last.feet);
      return { kind: hit.trap.kind, seed: hit.trap.seed, ...ev };
    },
    save: () => (host.laid ? host.save() : (pending ?? []).map((r) => ({ ...r }))),
    restore(rows) {
      if (!Array.isArray(rows)) return 0;
      if (host.laid) return host.restore(rows);
      pending = rows.map((r) => ({ ...r }));
      return 0;
    },
    clear() { mount.fixtures?.clear(); mount.fixtures = null; host.clear(); mount.laid = null; last = null; pending = null; },
  };
  return mount;
}
