// The oracle doors' words are kept exactly, so the parity harness reads the same thing the Rust client names.

import { clockHeld, fixedDt } from '../../systems/directorClock.js';
import { fail } from './errors.js';

const r2 = (v) => Math.round(v * 100) / 100;

export function createState(ctx) {
  const h = ctx.host;
  const origin = () => {
    if (!h.state?.pixelTranslation) return { pixel: null, local: [...h.cam.pos], scene: [...h.cam.pos], yaw: h.cam.yaw, pitch: h.cam.pitch, still: !!h.still };
    const cur = h.state.current, t = h.state.pixelTranslation(cur.x, cur.y), e = h.walkMode ? h.player.eyeAt() : h.cam.pos;
    return { pixel: [cur.x, cur.y], mapOrigin: [h.state.mapOrigin.x, h.state.mapOrigin.y], compensation: [...h.state.compensation],
      translation: [...t], local: [e[0] - t[0], e[1] - t[1], e[2] - t[2]], scene: [...e], yaw: h.cam.yaw, pitch: h.cam.pitch, still: !!h.still };
  };
  const entity = () => { const e = h.playerEntity; return { hp: e.health, maxHp: e.maxHealth, mp: e.magicka, maxMp: e.maxMagicka, fatigue: e.fatigue,
    level: e.level, gold: e.goldPieces ?? 0, fx: (e.activeEffects ?? []).filter((a) => !a.ended).length, items: (e.items ?? []).length,
    minutes: h.playerTicker?.ownMinutes ?? null, levelOwed: !!e.readyToLevelUp, dead: !((e.health ?? 0) > 0) }; };
  const pool = () => (h.exteriorFoePool?.() ?? h.ctx?.foes ?? []).map((f) => ({ id: f.uid ?? null, type: f.mobileType, hp: f.entity?.health ?? null, maxHp: f.entity?.maxHealth ?? null, dead: !!f.dead, corpse: !!(f.corpse || f.corpseBatch), items: (f.entity?.items ?? []).length }));
  const scene = () => ({ host: h.kind, mode: h.mode?.() ?? h.kind, pixel: h.state?.current ? [h.state.current.x, h.state.current.y] : null, streamIdle: !!h.streamIdle?.(), shotReady: !!ctx.win?.__shotReady, walk: !!h.walkMode, still: !!h.still, hud: !h.hudHeld });
  const player = () => ({ ...ctx.actor.stateOfPlayer(), feet: ctx.actor.playerFeet().map(r2), spawned: !!h.playerSpawned, sheathed: !!(h.weaponRig ?? h.ctx?.weaponRig)?.playerWeapon?.sheathed, book: (h.playerEntity?.spells ?? []).map((s) => s.name) });
  const clock = () => ({ frame: ctx.clock.frame(), mode: clockHeld() ? 'fixed' : 'free', fps: clockHeld() ? 1 / fixedDt() : null });
  const describe = () => ({ host: h.kind, frame: ctx.clock.frame(), clock: clock(), scene: scene(), player: player(), camera: ctx.camera.state(), actors: ctx.actor.foes().map(ctx.actor.stateOfFoe), env: ctx.env.get(), origin: origin() });
  // A dungeon host has no heightAt: answer E_HOST there, never a guessed height.
  const ground = ({ points }) => {
    if (typeof h.heightAt !== 'function') fail('E_HOST', 'no heightAt on this host', { fix: 'session.load world; in a dungeon read a standing actor\'s pos from actor.list' });
    const pts = points?.length ? points : [[h.cam.pos[0], h.cam.pos[2]]];
    const num = (v) => (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null);
    return { points: pts, heights: pts.map(([x, z]) => num(h.heightAt(x, z))), surface: pts.map(([x, z]) => (typeof h.surfaceAt === 'function' ? num(h.surfaceAt(x, z)) : null)) };
  };
  // The NIRN isle silhouettes come from the render build's seam (hostApi `nirnDoors()`); the shipped tree has no seam and answers no rows, never a guess.
  const horizon = ({ dusk } = {}) => {
    const doors = typeof h.nirnDoors === 'function' ? (h.nirnDoors() ?? []) : null;
    const fogEndPx = typeof h.fogEndPx === 'function' ? h.fogEndPx() : null;
    const cur = h.state?.current ? { px: h.state.current.x, py: h.state.current.y } : null;
    const m = ctx.env.get().hour;
    const atDusk = dusk ?? (m != null && (m >= 17 && m < 19));
    const rows = (doors ?? []).flatMap((d) => (d.landmarkRows?.() ?? []).map((row) => ({ id: d.id, on: !!d.on, revealed: fogEndPx != null ? !!d.revealed?.({ fogEndPx, dusk: atDusk }) : null, horizon: cur ? d.horizon?.(cur) ?? null : null, isle: row.id ?? row.name ?? null })));
    return { seam: doors !== null, fogEndPx, dusk: atDusk, pixel: cur ? [cur.px, cur.py] : null, rows };
  };
  return {
    origin, entity, pool, scene,
    commands: {
      'state.horizon': (p) => horizon(p ?? {}),
      'state.describe': () => describe(),
      'state.origin': () => origin(),
      'state.player': () => player(),
      'state.actors': () => ({ actors: [ctx.actor.stateOfPlayer(), ...ctx.actor.foes().map(ctx.actor.stateOfFoe)] }),
      'state.camera': () => ctx.camera.state(),
      'state.env': () => ctx.env.get(),
      'state.scene': () => scene(),
      'state.frame': () => ({ frame: ctx.clock.frame() }),
      'state.entity': () => entity(),
      'state.pool': () => ({ pool: pool() }),
      'state.ground': (p) => ground(p),
    },
  };
}
