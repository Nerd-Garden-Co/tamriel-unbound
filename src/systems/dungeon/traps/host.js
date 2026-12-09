// Dungeon Traps (MB-L2b) - the host's frame law, pure: the traps a dungeon is armed with (placeTraps' rows made
// live by each kind's setup), what every frame does to them in the mod's order (DungeonTrapsMod.Update, then each
// Trap.Update), the fires as timelines the host steps, and what the host must do in the scene (sounds, texts,
// hurts, parts shown or moved) as events out. The scene glue hands in `world` (the seams hurt.js names) and
// draws what comes back; the Rust stage runs the same law over DUNGEON-2's build.
import { KIND } from './rules.js';
import { randomOf } from './random.js';
import { kitOf } from './kits.js';
import { placeTraps } from './place.js';
import { newTrap, interact, MODE } from './interact.js';
import { gasCloudStep, releaseHolds, CLOUD_SECONDS } from './hurt.js';
import { pollPlate, runStart, runEnd, disarmTrap, spikeTimeline, hitSpikes, bearTimeline, hitBear, alarmTimeline, alert, alarmText, gasVentTimeline, gasOf, glyphSpell, glyphTimeline, hitGlyph, PLATE_KINDS } from './plates.js';
import { detectPass, recordWalked } from './notice.js';
import { bladeSetup, bladeStep, crusherSetup, crusherStart, crusherStep, logSetup, logStart, logStep } from './moving.js';
import { arrowGeometry, arrowTimeline, dartTimeline, venomOf, shootArrow, arrowStep, dartHit, flameGeometry, flameTimeline, hitFlame, spearGeometry, spearTimeline, hitSpears } from './shooters.js';
import { trackShots, newShotTracker } from './shots.js';
import { rockfallTimeline, rockfallRocks, hitRockfall, netSetup, netShot, netFallStep, netRestStep } from './drops.js';
import { boulderSetup, pollWire, boulderTrigger, boulderDisarm, boulderShot, boulderStep } from './boulder.js';
import { ceilingSetup, ceilingPoll, spring, ceilingStep, wallsSetup, riseStep, ceilingShot, pullSwitch, CEILING_STATE } from './ceilings.js';
import { chestSetup, chestInteract, chestFire, doorSetup, doorPoll, doorFire, doorArrowHit } from './containers.js';

const SHOOTER_KINDS = Object.freeze([KIND.Arrows, KIND.Dart, KIND.FlameJet, KIND.SpearWall]);
const CEILING_KINDS = Object.freeze([KIND.SquareCeiling, KIND.RectCeiling, KIND.ClosingWalls]);

/** The trap row armed: the laid row through newTrap, then its kind's own setup off its seed and geometry. */
export function armTrap(laid, survey, probe, settings) {
  const seedRng = () => randomOf(laid.seed);
  let outcome = null;
  if (laid.kind === KIND.Chest) { const scratch = {}; chestSetup(scratch, laid.seed, laid.loot, settings.mimicPercent); outcome = scratch.outcome; }
  const trap = newTrap(laid, settings, { placedBy: laid.placedBy ?? 'seed', outcome });
  trap.frame = survey.frame;
  // Each trap's own `new Random(seed)` (Trap.Setup): the stream its damage rolls come off.
  trap.rng = randomOf(trap.seed);
  switch (trap.kind) {
    case KIND.Blade: bladeSetup(trap, trap.seed, laid.pivot, laid.direction, laid.amplitude); break;
    case KIND.Crusher: crusherSetup(trap, laid.ceilingY); break;
    case KIND.Log: logSetup(trap, laid.pivot, laid.direction, laid.arm, laid.length); break;
    case KIND.Net: netSetup(trap, trap.seed, laid.ceilingY); break;
    case KIND.Boulder: boulderSetup(trap, laid.run, probe); break;
    case KIND.SquareCeiling: case KIND.RectCeiling: ceilingSetup(trap, laid.room, trap.seed, probe); break;
    case KIND.ClosingWalls: wallsSetup(trap, laid.room, trap.seed, laid.axis.axis, laid.axis.half, laid.axis.side, probe); break;
    case KIND.Chest: chestSetup(trap, trap.seed, laid.loot, settings.mimicPercent); break;
    case KIND.TrappedDoor: doorSetup(trap, trap.seed, survey.doors.find((d) => d.id === laid.door) ?? { id: laid.door, center: laid.at, bounds: null, closed: true }, probe); break;
    case KIND.Arrows: Object.assign(trap, arrowGeometry(laid.wallPoint, laid.direction)); break;
    case KIND.Dart: Object.assign(trap, arrowGeometry(laid.wallPoint, laid.direction), { venom: venomOf(seedRng()) }); trap.onArrowHit = (e, world) => dartHit(trap, e, world); break;
    case KIND.FlameJet: Object.assign(trap, flameGeometry(laid.at, laid.wallPoint, laid.direction)); break;
    case KIND.SpearWall: Object.assign(trap, spearGeometry(laid.at, laid.wallPoint, laid.direction)); break;
    case KIND.Glyph: trap.spell = glyphSpell(seedRng(), settings.glyphSpells); break;
    case KIND.Gas: trap.gas = gasOf(seedRng()); break;
    default: break;
  }
  return trap;
}

/** The timeline a plate, shooter or drop kind runs when it goes off. */
export function timelineOf(trap) {
  switch (trap.kind) {
    case KIND.Spikes: return spikeTimeline();
    case KIND.BearTrap: return bearTimeline();
    case KIND.Alarm: return alarmTimeline();
    case KIND.Gas: return gasVentTimeline(trap);
    case KIND.Glyph: return glyphTimeline(trap);
    case KIND.Arrows: return arrowTimeline();
    case KIND.Dart: return dartTimeline();
    case KIND.FlameJet: return flameTimeline();
    case KIND.SpearWall: return spearTimeline();
    case KIND.Rockfall: return rockfallTimeline(trap);
    default: return null;
  }
}

/** A hit step's blows, by the part named. */
function hitPart(trap, part, world, fire) {
  switch (part) {
    case 'spikes': return hitSpikes(trap, world);
    case 'bear': return hitBear(trap, world);
    case 'glyph': return hitGlyph(trap, world);
    case 'spears': return hitSpears(trap, world);
    case 'rockfall': return hitRockfall(trap, world);
    default: return fire ? [] : [];
  }
}

/**
 * The host: `lay` arms a dungeon's traps, `frame` runs one frame of every trap and returns what the scene must do,
 * `activate` is the player's hand on a noticed trigger, `shots` the missiles crossing wires, `save`/`restore` the
 * per-visit state. `now` is the host's clock (seconds); `world` carries the living and the seams each frame.
 */
export function createTrapsHost(settings) {
  const host = {
    settings, traps: [], fires: [], arrows: [], clouds: [], holds: new Map(), walked: [], tracker: newShotTracker(), report: '', refused: [], nextDetect: 0,
    laid: false,
  };

  host.lay = (survey, probe, { placed = [] } = {}) => {
    const r = placeTraps(survey, probe, settings, { placed });
    host.traps = r.traps.map((t) => armTrap(t, survey, probe, settings));
    host.report = r.report; host.refused = r.refused ?? []; host.fires = []; host.arrows = []; host.clouds = []; host.holds = new Map(); host.walked = []; host.tracker = newShotTracker(); host.laid = true;
    return { count: host.traps.length, counts: r.counts, report: r.report, refused: host.refused };
  };
  host.clear = () => { host.traps = []; host.fires = []; host.arrows = []; host.clouds = []; host.holds = new Map(); host.walked = []; host.laid = false; };

  // Trap.FireNow is one door for the plate's poll and the player's press, so a crusher, a log and a door trap start
  // the same way from either; only the plate and shooter kinds run a timeline.
  const startMover = (trap, world, ev) => {
    if (!runStart(trap)) return false;
    const s = trap.kind === KIND.Crusher ? crusherStart(trap, world) : logStart(trap);
    ev.sounds.push({ name: s.sound, pitch: 1, volume: 1, at: trap.at });
    ev.fired.push({ kind: trap.kind, seed: trap.seed });
    trap.waitStart = world.time + s.wait;
    return true;
  };
  const springDoor = (trap, world, ev) => {
    if (!runStart(trap)) return false;
    const f = doorFire(trap, world);
    ev.fired.push({ kind: trap.kind, seed: trap.seed });
    if (f.sound) ev.sounds.push({ name: f.sound, pitch: 1, volume: 1, at: trap.doorCenter });
    if (f.arrow) { f.arrow.owner.onArrowHit = (e, w) => doorArrowHit(trap, e, w); host.arrows.push(f.arrow); }
    if (f.cloud) host.clouds.push({ cloud: f.cloud, trap });
    if (f.puff) ev.puffs.push({ trap: trap.seed, puff: f.puff, at: trap.doorCenter });
    ev.hits.push(...(f.burns ?? []).map((h) => ({ trap: trap.seed, ...h })));
    runEnd(trap);
    if (f.disarm) disarmTrap(trap);
    return true;
  };
  const startFire = (trap, world, ev) => {
    if (trap.kind === KIND.Crusher || trap.kind === KIND.Log) return startMover(trap, world, ev);
    if (trap.kind === KIND.TrappedDoor) return springDoor(trap, world, ev);
    if (!runStart(trap)) return false;
    const steps = timelineOf(trap);
    if (steps) host.fires.push({ trap, steps, started: world.time, done: new Array(steps.length).fill(false), cloudAt: null });
    ev.fired.push({ kind: trap.kind, seed: trap.seed });
    return true;
  };

  const stepFires = (world, ev) => {
    for (const f of host.fires) {
      const t = world.time - f.started;
      for (let i = 0; i < f.steps.length; i++) {
        if (f.done[i]) continue;
        const s = f.steps[i];
        // The vent's 'cloud+2' is two seconds after its cloud is done (CloudSeconds after the cloud step).
        const due = typeof s.t === 'number' ? s.t : (f.cloudAt != null ? f.cloudAt + CLOUD_SECONDS + Number(String(s.t).slice(6)) : Infinity);
        if (t < due) continue;
        f.done[i] = true;
        if (s.sound) ev.sounds.push({ name: s.sound, pitch: s.pitch ?? 1, volume: s.volume ?? 1, at: s.at ? f.trap[s.at] ?? f.trap.at : f.trap.at });
        if (s.sound2) ev.sounds.push({ name: s.sound2, pitch: 1, volume: 1, at: f.trap.at });
        if (s.show) ev.parts.push({ trap: f.trap.seed, show: s.show });
        if (s.hide) ev.parts.push({ trap: f.trap.seed, hide: s.hide });
        if (s.move) ev.parts.push({ trap: f.trap.seed, move: s.move });
        if (s.texture) ev.parts.push({ trap: f.trap.seed, texture: s.texture });
        if (s.light) ev.parts.push({ trap: f.trap.seed, light: s.light });
        if (s.unlight) ev.parts.push({ trap: f.trap.seed, unlight: s.unlight });
        if (s.puff) ev.puffs.push({ trap: f.trap.seed, puff: s.puff, at: f.trap.at });
        if (s.shake) ev.shakes.push(f.trap.at);
        if (s.rocks) ev.rocks.push(...rockfallRocks(f.trap));
        if (s.alert) { const called = alert(f.trap.at, s.alert, world.living); ev.alerts.push(...called); const text = alarmText(f.trap, world.playerPos); if (text) ev.texts.push(text); }
        if (s.cloud) { host.clouds.push({ cloud: s.cloud, trap: f.trap }); f.cloudAt = t; }
        if (s.shoot) { const a = shootArrow(f.trap, f.trap.launch, f.trap.direction, s.shoot); host.arrows.push(a); ev.arrows.push({ trap: f.trap.seed, scale: s.shoot }); }
        if (s.jet) f.jetUntil = t + s.jet;
        if (s.hit) ev.hits.push(...hitPart(f.trap, s.hit, world, f).map((h) => ({ trap: f.trap.seed, ...h })));
        if (s.end) { f.ended = true; runEnd(f.trap); if (s.disarm) disarmTrap(f.trap); }
      }
      if (f.jetUntil != null && t < f.jetUntil) { f.nextHit ??= new Map(); ev.hits.push(...hitFlame(f.trap, world, f.nextHit).map((h) => ({ trap: f.trap.seed, ...h }))); }
    }
    host.fires = host.fires.filter((f) => !f.ended);
  };

  host.frame = (world, dt) => {
    const ev = { fired: [], sounds: [], texts: [], hits: [], parts: [], puffs: [], shakes: [], rocks: [], alerts: [], arrows: [], moved: [], noticed: [], doors: [], mimics: [], held: [], released: [] };
    world.holds = host.holds; world.nextDetect = host.nextDetect;
    for (const n of detectPass(host.traps, world, world.draw ?? Math.random)) { if (n.noticed) { ev.noticed.push({ kind: n.trap.kind, seed: n.trap.seed, tally: n.tally }); ev.texts.push(n.text); } }
    host.nextDetect = world.nextDetect;
    if (world.floorPos) recordWalked(host.walked, world.floorPos, !!world.grounded, !!world.swimming);
    for (const trap of host.traps) {
      const k = trap.kind;
      if (PLATE_KINDS.includes(k) || SHOOTER_KINDS.includes(k) || k === KIND.Rockfall) { if (!trap.busy && pollPlate(trap, world, world.itemsOn?.(trap) ?? false)) startFire(trap, world, ev); continue; }
      if (k === KIND.Net) {
        if (trap.dropped) { netRestStep(trap, world, dt); continue; }
        if (!trap.busy && pollPlate(trap, world) && runStart(trap)) ev.fired.push({ kind: k, seed: trap.seed });
        if (trap.busy) { const r = netFallStep(trap, world, dt); if (r) { ev.parts.push({ trap: trap.seed, net: r.y }); if (r.sound) ev.sounds.push({ name: r.sound, pitch: 1, volume: 1, at: trap.at }); for (const h of r.held ?? []) { ev.held.push(h.id); if (h.text) ev.texts.push(h.text); } if (r.end) { runEnd(trap); if (r.disarm) disarmTrap(trap); } } }
        continue;
      }
      if (k === KIND.Crusher) {
        if (!trap.busy && pollPlate(trap, world)) startMover(trap, world, ev);
        if (trap.busy && world.time >= trap.waitStart) { const r = crusherStep(trap, world, dt); ev.parts.push({ trap: trap.seed, top: r.top }); if (r.sound) ev.sounds.push({ name: r.sound, pitch: 1, volume: 1, at: trap.at }); ev.hits.push(...r.hits.map((h) => ({ trap: trap.seed, ...h }))); ev.moved.push(...r.moved); if (r.end) runEnd(trap); }
        continue;
      }
      if (k === KIND.Log) {
        if (!trap.busy && pollPlate(trap, world)) startMover(trap, world, ev);
        if (trap.busy && world.time >= trap.waitStart) { const r = logStep(trap, world, dt); ev.parts.push({ trap: trap.seed, angle: r.angle }); if (r.sound) ev.sounds.push({ name: r.sound, pitch: 1, volume: 1, at: trap.at }); ev.hits.push(...r.hits.map((h) => ({ trap: trap.seed, ...h }))); if (r.end) runEnd(trap); }
        continue;
      }
      if (k === KIND.Blade) { const r = bladeStep(trap, world); ev.parts.push({ trap: trap.seed, angle: r.angle }); if (r.sound) ev.sounds.push({ name: r.sound, pitch: 1, volume: 1, at: trap.at }); ev.hits.push(...r.hits.map((h) => ({ trap: trap.seed, ...h }))); continue; }
      if (k === KIND.Boulder) {
        if (pollWire(trap, world, world.itemsOn?.(trap) ?? false) && boulderTrigger(trap, world.time)) ev.fired.push({ kind: k, seed: trap.seed });
        const r = boulderStep(trap, world, dt);
        if (r) { ev.parts.push({ trap: trap.seed, ball: trap.ball, spin: r.spin ?? 0 }); if (r.sound) ev.sounds.push({ name: r.sound, pitch: 1, volume: 1, at: trap.ball }); ev.hits.push(...r.hits.map((h) => ({ trap: trap.seed, ...h }))); ev.moved.push(...r.shoved); if (r.broke) { for (const n of r.broke.sounds) ev.sounds.push({ name: n, pitch: 1, volume: 1, at: r.broke.at }); ev.rocks.push(...r.broke.chunks); ev.shakes.push(r.broke.shake); } }
        continue;
      }
      if (CEILING_KINDS.includes(k)) {
        if (ceilingPoll(trap, world)) { const s = spring(trap, world, settings); if (s) { ev.doors.push(...s.doors); for (const n of s.sounds) ev.sounds.push({ name: n, pitch: 1, volume: 1, at: trap.at }); ev.texts.push(s.text); ev.fired.push({ kind: k, seed: trap.seed }); } }
        const r = ceilingStep(trap, world, dt);
        if (r) { ev.parts.push({ trap: trap.seed, slabY: r.slabY ?? null, d: r.d ?? null }); if (r.sound) ev.sounds.push({ name: r.sound, pitch: 1, volume: 1, at: trap.at }); ev.hits.push(...r.hits.map((h) => ({ trap: trap.seed, ...h }))); ev.moved.push(...(r.squeezed ?? [])); if (r.beaten) ev.doors.push(...r.beaten.doors.map((d) => ({ ...d, shut: false }))); }
        const rise = riseStep(trap, dt);
        if (rise) ev.parts.push({ trap: trap.seed, rising: true, slabY: trap.slabY ?? null, d: trap.d ?? null, done: rise.done });
        continue;
      }
      if (k === KIND.TrappedDoor) {
        const r = doorPoll(trap, world, world.doorClosed ? world.doorClosed(trap.door) : true);
        if (r?.glint != null) ev.parts.push({ trap: trap.seed, glint: r.glint });
        if (r?.fire) springDoor(trap, world, ev);
        continue;
      }
    }
    stepFires(world, ev);
    for (const a of host.arrows) { const r = arrowStep(a, world, dt); if (!r) continue; if (r.sound) ev.sounds.push({ name: r.sound, pitch: 1, volume: r.volume ?? 1, at: r.stuck ?? r.at ?? a.pos }); if (r.hit) ev.hits.push({ trap: a.owner.seed, ...r.hit, poisoned: r.poisoned ?? null }); }
    host.arrows = host.arrows.filter((a) => !a.gone);
    for (const c of host.clouds) { for (const e of gasCloudStep(c.cloud, c.trap, world, dt)) { if (e.puff != null) ev.puffs.push({ trap: c.trap.seed, puff: `gas-${e.puff}`, at: c.cloud.center }); else { ev.hits.push({ trap: c.trap.seed, ...e }); } } }
    host.clouds = host.clouds.filter((c) => !c.cloud.done);
    ev.released = releaseHolds(host.holds, world.living, world.time);
    return ev;
  };

  /** The player's activate on a trap: a chest or a lever by its own law, any other noticed trigger by interact. */
  host.activate = (trap, mode, world, { roll = 0, skill = 0 } = {}) => {
    const ev = { text: null, fire: false, tally: null, mimic: null, open: null, sound: null, doors: [] };
    if (trap.kind === KIND.Chest) {
      const r = chestInteract(trap, mode, roll, skill);
      if (!r) return ev;
      Object.assign(ev, { text: r.text, fire: !!r.fire, tally: r.tally ?? null, mimic: r.mimic ?? null, open: r.open ? { loot: r.loot } : null, sound: r.sound ?? null });
      if (r.fire && runStart(trap)) { const f = chestFire(trap, world); if (f.cloud) host.clouds.push({ cloud: f.cloud, trap }); ev.sound = f.sound ?? ev.sound; ev.mimic = f.mimic ?? ev.mimic; ev.open = f.open ? { loot: f.loot } : ev.open; ev.burns = f.burns ?? []; runEnd(trap); }
      return ev;
    }
    if (CEILING_KINDS.includes(trap.kind) && trap.hasSwitch) { const r = pullSwitch(trap, mode); ev.text = r.text; ev.sound = r.sound ?? null; ev.doors = (r.doors ?? []).map((d) => ({ ...d, shut: false })); return ev; }
    if (trap.kind === KIND.Boulder) {
      if (!trap.detected) return ev;
      if (mode === MODE.Grab) { ev.fire = boulderTrigger(trap, world.time); ev.text = 'You tug the trip wire.'; return ev; }
      if (mode === MODE.Steal) { const r = interact(trap, mode, { roll, skill }); ev.text = r.text; ev.tally = r.tally; if (r.disarmed) boulderDisarm(trap); if (r.fire) boulderTrigger(trap, world.time); return ev; }
    }
    // TrappedDoor.Interact: grab swings the door as the player's own hand would (ToggleDoor(true)), and the opening
    // springs the trap through the door's poll; steal and info are the base trap's.
    if (trap.kind === KIND.TrappedDoor && mode === MODE.Grab && !trap.disarmed) { ev.doors = [{ id: trap.door, toggle: true }]; return ev; }
    const r = interact(trap, mode, { roll, skill });
    ev.text = r.text; ev.tally = r.tally;
    if (r.fire) {
      const fx = { fired: [], sounds: [], puffs: [], hits: [] };
      ev.fire = startFire(trap, world, fx);
      if (fx.sounds.length) ev.sound = fx.sounds[0].name;
      if (fx.hits.length) ev.burns = fx.hits;
    }
    return ev;
  };

  /** Missiles this frame against the wires and levers: what each snapped. */
  host.shots = (missiles, world) => {
    const out = [];
    for (const s of trackShots(host.tracker, host.traps, missiles)) {
      const t = s.trap;
      if (t.kind === KIND.Boulder) { const text = boulderShot(t, s.byPlayer, world.time); if (text != null || t.state === 1) out.push({ kind: t.kind, seed: t.seed, text }); }
      else if (t.kind === KIND.Net) { const r = netShot(t, s.byPlayer); if (r && runStart(t)) out.push({ kind: t.kind, seed: t.seed, text: r.text }); }
      else { const r = ceilingShot(t, s.byPlayer); if (r) out.push({ kind: t.kind, seed: t.seed, text: r.text, sound: r.sound, doors: r.doors }); }
    }
    return out;
  };

  /** The per-visit state worth keeping: what was noticed, disarmed and fired, by the trap's kind and seed. */
  host.save = () => host.traps.map((t) => ({ kind: t.kind, seed: t.seed, detected: t.detected, disarmed: t.disarmed, fired: t.fired, state: t.state ?? null, opened: t.opened ?? null, dropped: t.dropped ?? null }));
  host.restore = (rows) => {
    let n = 0;
    for (const r of rows ?? []) {
      const t = host.traps.find((x) => x.kind === r.kind && x.seed === r.seed);
      if (!t) continue;
      t.detected = !!r.detected; t.disarmed = !!r.disarmed; t.fired = r.fired | 0;
      if (r.state != null && t.state != null) t.state = r.state;
      if (r.opened != null) t.opened = r.opened;
      if (r.dropped != null && t.kind === KIND.Net) t.dropped = r.dropped;
      if (t.disarmed && t.kind === KIND.Boulder) t.state = 3;
      if (t.state === CEILING_STATE.Beaten && t.kind !== KIND.Boulder) t.beatenBy = t.beatenBy || 'saved';
      n++;
    }
    return n;
  };
  return host;
}
