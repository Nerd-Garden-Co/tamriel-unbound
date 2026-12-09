// MB-L2b: the eight per-family fire laws of src/systems/dungeon/traps/ (boulder ceilings containers drops mimic
// moving shooters shots, with the plates/hurt/notice/interact they lean on) run over the same box worlds the
// placement pins use. test/systems/dungeon/mbl2_traps_fires.test.js asserts on these; crates/tuo-stages/tests/pins/
// dungeon_traps_fires.mjs writes them out for the Rust twin to replay. Every value here is plain JSON.
import { KIND, BOULDER_STATE } from '../src/systems/dungeon/traps/rules.js';
import { readTrapSettings, readerOf } from '../src/systems/dungeon/traps/settings.js';
import { boxProbe, roomSolids } from '../src/systems/dungeon/traps/probe.js';
import { randomOf } from '../src/systems/dungeon/traps/random.js';
import { newTrap, interact, words, MODE } from '../src/systems/dungeon/traps/interact.js';
import { findLiving, hurt, burn, poison, hold, isHeld, releaseHolds, gasCloudStep, newGasCloud, setsOff, harms, flashAlpha, painVoice, enemyReacts } from '../src/systems/dungeon/traps/hurt.js';
import { pollPlate, runStart, runEnd, reveal, spikeTimeline, hitSpikes, bearTimeline, hitBear, alarmTimeline, alert, alarmText, gasVentTimeline, gasOf, glyphSpell, glyphTimeline, hitGlyph, triggerBox, PLATE_KINDS } from '../src/systems/dungeon/traps/plates.js';
import { detectPass, recordWalked, reachableFloors, teleportAway, shakeStrength, shakeAmplitude, flashAt, blindAlpha } from '../src/systems/dungeon/traps/notice.js';
import { bladeSetup, bladeCenter, bladeStep, crusherSetup, crusherLift, crusherPillar, crusherStart, crusherStep, squeezeOut, logSetup, logCenter, logStart, logStep, knockBack } from '../src/systems/dungeon/traps/moving.js';
import { arrowGeometry, arrowTimeline, dartTimeline, venomOf, shootArrow, arrowStep, dartHit, flameGeometry, flameTimeline, hitFlame, spearGeometry, spearTimeline, hitSpears, spearHome } from '../src/systems/dungeon/traps/shooters.js';
import { shotTarget, newShotTracker, trackShots } from '../src/systems/dungeon/traps/shots.js';
import { rockfallTimeline, rockfallRocks, hitRockfall, netSetup, netShotTarget, netShot, netVertices, netFallStep, netRestStep, netShape, dome } from '../src/systems/dungeon/traps/drops.js';
import { boulderSetup, ballPosition, shotTarget as boulderTarget, pollWire, boulderTrigger, boulderDisarm, boulderShot, boulderStep, boulderBreak, chunkBurst, chunkStep } from '../src/systems/dungeon/traps/boulder.js';
import { ceilingSetup, tipHeight, slabSize, spikeGrid, placeSwitch, ceilingPoll, spring, ceilingStep, wallsSetup, wallsGap, wallSlabs, beat, riseStep, shotTarget as ceilingTarget, ceilingShot, pullSwitch, doorsLocked, CEILING_STATE } from '../src/systems/dungeon/traps/ceilings.js';
import { chestSetup, chestTriggerName, chestDescription, chestOpen, chestAwaken, chestInteract, chestFire, shrinkTreasure, doorSetup, doorPoll, doorVictim, doorFire, doorArrowHit } from '../src/systems/dungeon/traps/containers.js';
import { mimicEnemy, MIMIC_CAREER, mimicStand, mimicVoiceStart, mimicVoiceStep, mimicTreasure } from '../src/systems/dungeon/traps/mimic.js';
import { findRuns } from '../src/systems/dungeon/traps/runs.js';
import { findRooms, wallAxis } from '../src/systems/dungeon/traps/rooms.js';
import { bladeSwing, logSwing } from '../src/systems/dungeon/traps/fits.js';
import { lookFrame, IDENTITY } from '../src/systems/dungeon/traps/vec.js';
import { createTrapsHost } from '../src/systems/dungeon/traps/host.js';
import { placeTraps } from '../src/systems/dungeon/traps/place.js';
import { layPlaced, kindOfKit, placedSeed } from '../src/systems/dungeon/traps/placed.js';

const round = (v) => (Array.isArray(v) ? v.map(round) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, round(x)])) : typeof v === 'number' ? (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : v) : v);
/** A trap's state as plain JSON: Sets become sorted lists, Maps sorted entries, the kit and rng are left out. */
export function snap(trap) {
  const out = {};
  for (const [k, v] of Object.entries(trap)) {
    if (k === 'kit' || k === 'rng' || k === 'rngGlint' || k === 'run' || k === 'room' || k === 'verts' || k === 'onArrowHit') continue;
    if (v instanceof Set) out[k] = [...v].sort();
    else if (v instanceof Map) out[k] = [...v].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    else if (typeof v === 'function') continue;
    else out[k] = v;
  }
  return round(out);
}
const plain = (o) => round(JSON.parse(JSON.stringify(o, (k, v) => (v instanceof Set ? [...v].sort() : v instanceof Map ? [...v] : v))));

/** The pins' hall (a long corridor with two side rooms) and its settings. */
export function hallProbe() {
  return boxProbe([
    ...roomSolids([-4, 0, -40], [4, 4, 40], { doors: [{ id: 'd0', axis: 0, side: 1, at: 0, width: 2 }, { id: 'd1', axis: 0, side: -1, at: 12, width: 2 }] }),
    ...roomSolids([4.5, 0, -3], [11, 3, 3], { doors: [{ id: 'd0', axis: 0, side: -1, at: 0, width: 2 }] }),
    ...roomSolids([-11, 0, 9], [-4.5, 3, 15], { doors: [{ id: 'd1', axis: 0, side: 1, at: 12, width: 2 }] }),
  ]);
}
const HALL_DOORS = [{ id: 'd0', center: [4.5, 1.1, 0], bounds: { min: [4.2, 0, -1], max: [4.8, 2.2, 1] }, closed: true, plain: true },
  { id: 'd1', center: [-4.5, 1.1, 12], bounds: { min: [-4.8, 0, 11], max: [-4.2, 2.2, 13] }, closed: true, plain: true }];
export function corridorProbe() {
  return boxProbe([
    ...roomSolids([-1.2, 0, -5], [1.2, 3, 25], { doors: [{ id: 'c0', axis: 0, side: 1, at: 16, width: 2 }] }),
    ...roomSolids([1.7, 0, 13], [7, 3, 19], { doors: [{ id: 'c0', axis: 0, side: -1, at: 16, width: 2 }] }),
  ]);
}
export const settingsOf = (modsettings, over = {}) => ({ ...readTrapSettings(readerOf(modsettings)), ...over });

const person = (id, pos, over = {}) => ({ id, name: id, player: false, follower: false, health: 30, maxHealth: 30, pos: [...pos], radius: 0.4, height: 1.8, hostile: true, targetInSight: false, classEnemy: false, poisonImmune: false, racialPoisonImmune: false, paralyzed: false, paralyzeEffect: false, ...over });
const thePlayer = (pos, over = {}) => person('player', pos, { player: true, health: 40, maxHealth: 40, hostile: false, ...over });
const laid = (kind, seed, at, settings, extra = {}, opts = {}) => { const t = newTrap({ kind, seed, at, ...extra }, settings, opts); t.rng = randomOf(seed); return t; };
const worldOf = (settings, probe, over = {}) => ({ time: 0, living: [], playerPos: null, settings, probe, holds: new Map(), playerLevel: 5, testNoSave: true, ...over });
const livingSnap = (living) => round(living.map((e) => ({ id: e.id, health: e.health, pos: e.pos, paralyzed: !!e.paralyzed, poisoned: e.poisoned ?? 0 })));

export function fireScenarios(modsettings) {
  const settings = settingsOf(modsettings);
  const probe = hallProbe();
  const out = {};

  // ---- hurt.js
  {
    const player = thePlayer([0, 0.9, 10]);
    const mob = person('m1', [1, 0.9, 10]);
    const ally = person('f1', [-1, 0.9, 10], { follower: true, hostile: false });
    const sixer = person('m2', [0.5, 0.9, 11], { classEnemy: true, maxHealth: 20, health: 20 });
    const w = worldOf(settings, probe, { living: [player, mob, ally, sixer], playerPos: player.pos });
    const t = laid(KIND.Spikes, 11, [0, 0, 10], settings);
    const hits = [hurt(t, player, [0, 1, 10], w), hurt(t, mob, mob.pos, w), hurt(t, ally, ally.pos, w, 50), hurt(t, sixer, sixer.pos, w)];
    const spared = { enemy: hurt(t, mob, mob.pos, { ...w, settings: { ...settings, enemiesHurt: false } }), ally: hurt(t, ally, ally.pos, { ...w, settings: { ...settings, followersHurt: false } }) };
    const resisted = burn(t, mob, mob.pos, { ...w, savingThrow: () => 0 });
    const half = burn(t, mob, mob.pos, { ...w, savingThrow: () => 50 });
    const full = burn(t, mob, mob.pos, w);
    const poisons = [
      { who: 'immune', took: poison(person('x', [0, 0, 0], { poisonImmune: true }), 'Arsenic', w) },
      { who: 'racial', took: poison(person('x', [0, 0, 0], { racialPoisonImmune: true }), 'Arsenic', w) },
      { who: 'saved', took: poison(person('x', [0, 0, 0]), 'Arsenic', { ...w, testNoSave: false, savingThrow: () => 0 }) },
      { who: 'skipped', took: poison(person('x', [0, 0, 0]), 'Arsenic', { ...w, testNoSave: false, savingThrow: () => 0 }, true) },
      { who: 'taken', took: poison(mob, 'Moonseed', w) },
    ];
    const holds = new Map();
    const held = [hold(holds, mob, 3, 10, settings), hold(holds, mob, 2, 10, settings), hold(holds, mob, 5, 10, settings), hold(holds, ally, 1, 10, { ...settings, followersHurt: false }), isHeld(holds, mob), isHeld(holds, ally)];
    const releases = [releaseHolds(holds, [mob], 12), releaseHolds(holds, [mob], 14.9), releaseHolds(holds, [mob], 15), mob.paralyzed, [...holds]];
    const cloud = newGasCloud([0, 0, 10], 1);
    const breather = person('b1', [1.5, 0.9, 10.5]);
    const late = person('b2', [30, 0.9, 10]);
    const cw = { ...w, living: [player, breather, late] };
    const cloudEvents = [];
    for (let i = 0; i < 65; i++) { cw.time = i * 0.1; const ev = gasCloudStep(cloud, t, cw, 0.1); if (i === 20) late.pos = [1, 0.9, 9.5]; if (ev.length) cloudEvents.push({ i, ev }); if (cloud.done) break; }
    const frame = lookFrame([1, 0, 1]);
    const inBox = findLiving([player, mob, ally, sixer, late], [0.5, 1, 10.5], [0.7, 1, 0.2], frame).map((e) => e.id);
    out.hurt = plain({ hits, spared, resisted, half, full, poisons, held, releases, cloud: { ...cloud, breathed: [...cloud.breathed].sort() }, cloudEvents, inBox, trap: snap(t), living: livingSnap(w.living),
      flash: [0, 0.1, 0.25, 0.5, 1].map(flashAlpha), pain: [[5, 40], [10, 40], [9, 40]].map(([a, m]) => painVoice(a, m)), reacts: [enemyReacts(mob, 7), enemyReacts(sixer, 5), enemyReacts(sixer, 4)],
      setsOff: [setsOff([mob], [0, 0, 10], [0, 0, 10], settings), setsOff([mob], [0, 0, 10], [50, 0, 10], settings), setsOff([ally], [0, 0, 10], [0, 0, 10], { ...settings, followersTrigger: true })], harms: [harms(player, settings), harms(ally, settings), harms(mob, { ...settings, enemiesHurt: false })] });
  }

  // ---- plates.js
  {
    const player = thePlayer([0, 0.9, 10]);
    const mob = person('m1', [0.3, 0.9, 10.2]);
    const far = person('m3', [20, 0.9, 10], { targetInSight: true });
    const dead = person('m4', [1, 0.9, 10], { health: 0 });
    const w = worldOf(settings, probe, { living: [player, mob, far, dead], playerPos: player.pos });
    const spikes = laid(KIND.Spikes, 21, [0, 0, 10], settings);
    const poll = []; for (const [time, living] of [[0, [player]], [0.05, [player]], [0.1, [player]], [0.2, []], [0.3, [player]], [0.4, [player]]]) poll.push({ time, fire: pollPlate(spikes, { ...w, time, living }) });
    const run = [runStart(spikes), runStart(spikes), spikes.fired, spikes.detected]; runEnd(spikes);
    const spikeHits = hitSpikes(spikes, w);
    const bear = laid(KIND.BearTrap, 22, [0, 0, 10], settings);
    const bearHits = hitBear(bear, { ...w, time: 3 });
    const glyphs = [0, 1, 2, 3, 6, 7].map((spell) => {
      const g = laid(KIND.Glyph, 30 + spell, [0, 0, 10], settings); g.spell = spell;
      const gw = { ...w, living: [thePlayer([0, 0.9, 10]), person('g1', [0.4, 0.9, 10]), person('g2', [-0.4, 0.9, 10], { follower: true })], holds: new Map(), time: 5, classicSpell: (names) => (names.length && spell === 0 ? { index: 7, name: names[0] } : null), teleportAway: (e) => (e.player ? [9, 1, 9] : null) };
      return { spell, timeline: glyphTimeline(g), hits: hitGlyph(g, gw), blind: gw.blind ?? null, holds: [...gw.holds], trap: snap(g) };
    });
    const glyphNoHurt = hitGlyph(Object.assign(laid(KIND.Glyph, 40, [0, 0, 10], settings), { spell: 1 }), { ...w, settings: { ...settings, enemiesHurt: false, followersHurt: false }, living: [person('g1', [0.4, 0.9, 10]), person('g2', [-0.4, 0.9, 10], { follower: true })] });
    out.plates = plain({ poll, run, spikeHits, trap: snap(spikes), spikeTimeline: spikeTimeline(), bearTimeline: bearTimeline(), bearHits, bear: snap(bear), alarmTimeline: alarmTimeline(), alert: alert([0, 0, 10], 40, w.living), alarmText: [alarmText(spikes, [10, 0, 10]), alarmText(spikes, [50, 0, 10]), alarmText(spikes, null)],
      gasVent: [0, 1].map((gas) => gasVentTimeline({ at: [1, 2, 3], gas })), gasOf: [1, 2, 3, 4, 5].map((s) => gasOf(randomOf(s))), glyphSpell: [[1, [true, true, true, true]], [2, [false, false, false, false]], [3, [true, false, true, false]], [99, [false, true, false, true]]].map(([s, g]) => glyphSpell(randomOf(s), g)),
      glyphs, glyphNoHurt, triggerBox: triggerBox(spikes), plateKinds: PLATE_KINDS });
  }

  // ---- notice.js + interact.js
  {
    const t = laid(KIND.Spikes, 51, [0, 0, 10], settings);
    const far = laid(KIND.Spikes, 52, [0, 0, 30], settings);
    const shown = laid(KIND.Blade, 53, [0, 0, 20], settings);
    let draw = 0.5;
    const w = worldOf(settings, probe, { playerPos: [1, 0, 10], cameraPos: [1, 1.5, 10], stealth: 40, luck: 60, sneaking: false, testDetectRoll: 0, nextDetect: 0 });
    const passes = [];
    for (const [time, roll] of [[0, 0.99], [0.3, 0.01], [0.5, 0.01], [1, 0.01]]) { draw = roll; passes.push({ time, out: detectPass([t, far, shown], { ...w, time }, () => draw).map((r) => ({ id: r.trap.seed, chance: r.chance, roll: r.roll, noticed: r.noticed, tally: r.tally ?? null, text: r.text ?? null })) }); }
    const away = detectPass([t], { ...w, time: 2, playerPos: [40, 0, 10] }, () => 0.01);
    const back = detectPass([t], { ...w, time: 3 }, () => 0.01).map((r) => ({ chance: r.chance, roll: r.roll, noticed: r.noticed, tally: r.tally ?? null, text: r.text ?? null }));
    const walked = []; const recorded = [[0, 0, 0], [1, 0, 0], [5, 0, 0], [9, 0, 0], [5, 0, 4], [20, 0, 0], [30, 0, 5]].map((p) => recordWalked(walked, p, true, false));
    const reach = reachableFloors(walked, [[0, 0, 8], [0, 0, 30], [0, 0, 11]], { linecast: (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]) > 10 });
    const turn = () => { let i = 0; return () => ((i++ * 0.37) % 1); };
    const tele = [teleportAway(reach, [0, 0, 0], [t], turn()), teleportAway(reach, [0, 0, 0], [t], () => 0.99), teleportAway([[0, 0, 100]], [0, 0, 0], [], () => 0), teleportAway([], [0, 0, 0], [], () => 0), teleportAway([[0, 0, 20]], [0, 0, 0], [{ at: [0, 0, 21] }], () => 0)];
    const open = laid(KIND.Spikes, 54, [0, 0, 10], { ...settings, hiddenTraps: false });
    const inter = [interact(t, MODE.Grab), interact(open, MODE.Info), interact(open, MODE.Talk), interact(open, MODE.Grab), interact(open, MODE.Steal, { roll: 96, skill: 100 }), interact(open, MODE.Steal, { roll: 60, skill: 50 }), interact(open, MODE.Steal, { roll: 50, skill: 50 }), interact(open, MODE.Grab)];
    const bear = laid(KIND.BearTrap, 55, [0, 0, 10], { ...settings, hiddenTraps: false }); interact(bear, MODE.Steal, { roll: 1, skill: 90 });
    const net = laid(KIND.Net, 56, [0, 0, 10], settings); net.dropped = true;
    const chest = laid(KIND.Chest, 57, [0, 0, 10], settings, {}, { outcome: 2 });
    out.notice = plain({ passes, away: away.length, back, traps: [snap(t), snap(far), snap(shown)], walked, recorded, reach, tele, shake: [[0, 0, 10], [10, 0, 10], [26, 0, 10]].map((p) => shakeStrength([0, 0, 10], p)), amp: [0, 0.3, 0.6, 1].map((s) => shakeAmplitude(0.5, s)), flash: [0, 0.2, 0.4].map((s) => flashAt(0.5, s)), blind: [blindAlpha(8, 0), blindAlpha(8, 7.5), blindAlpha(8, 8)] });
    out.interact = plain({ inter, open: snap(open), bear: words(bear), net: words(net), chest: [words(chest), (reveal(chest), words(chest))], hidden: snap(laid(KIND.Spikes, 51, [0, 0, 10], settings)), byHand: snap(laid(KIND.Spikes, 51, [0, 0, 10], settings, {}, { placedBy: 'rw' })) });
  }

  // ---- moving.js
  {
    const swing = bladeSwing([0, 0, 10], IDENTITY, probe);
    const blade = laid(KIND.Blade, 61, [0, 0, 10], settings);
    bladeSetup(blade, 61, swing.pivot, swing.direction, swing.amplitude);
    const standing = person('s1', [0, 0.9, 10.6]);
    const walker = person('w1', [0.1, 0.9, 5]);
    const w = worldOf(settings, probe, { living: [standing, walker], playerPos: [0, 0, 30] });
    const frames = [];
    for (let i = 0; i <= 40; i++) { w.time = i * 0.1; if (i === 15) walker.pos = [0, 0.9, 10.3]; if (i === 25) standing.pos = [0, 0.9, 15]; const r = bladeStep(blade, w); frames.push({ time: w.time, angle: r.angle, sound: r.sound ?? null, spared: r.spared ?? null, hits: r.hits, center: bladeCenter(blade, r.angle) }); }
    const crusher = laid(KIND.Crusher, 62, [0, 0, 10], settings, { frame: IDENTITY });
    crusherSetup(crusher, 3.5);
    const rider = person('r1', [0.3, 0.95, 10.2]);
    const under = person('u1', [5, 0.9, 10]);
    const cw = worldOf(settings, probe, { living: [rider, under], playerPos: [0, 0, 30] });
    const start = crusherStart(crusher, cw);
    const cframes = [];
    cw.time = 0.35;
    for (let i = 0; i < 400; i++) { const r = crusherStep(crusher, cw, 0.05); cframes.push({ time: cw.time, phase: crusher.phase, top: r.top, hits: r.hits, moved: r.moved, sound: r.sound ?? null, waiting: r.waiting ?? null, end: r.end ?? null }); if (i === 60) under.pos = [0, 0.9, 10]; if (i === 110) under.pos = [5, 0.9, 10]; cw.time += 0.05; if (r.end) break; }
    const squeeze = squeezeOut(crusher, person('q', [0, 2.4, 10]), probe);
    const logFit = logSwing([0, 0, 10], IDENTITY, probe);
    const log = laid(KIND.Log, 63, [0, 0, 10], settings);
    logSetup(log, logFit.pivot, logFit.direction, logFit.arm, logFit.length);
    const victim = person('v1', [0, 0.9, 10]);
    const lw = worldOf(settings, probe, { living: [victim], playerPos: [0, 0, 30] });
    const lstart = logStart(log);
    const lframes = [];
    lw.time = 0.2;
    for (let i = 0; i < 400; i++) { const r = logStep(log, lw, 0.05); if (r.hits.length || i % 10 === 0 || r.end || r.sound) lframes.push({ i, time: lframes.time, phase: log.phase, angle: r.angle, hits: r.hits, sound: r.sound ?? null, end: r.end ?? null, center: logCenter(log, r.angle) }); lw.time += 0.05; if (r.end) break; }
    const knock = [knockBack(person('k', [0, 0.9, 10]), [0, 0, 1.6], probe), knockBack(person('k', [3.5, 0.9, 10]), [1, 0, 0], probe), knockBack(person('k', [0, 0.9, 10], { health: 0 }), [0, 0, 1.6], probe)];
    out.moving = plain({ swing, blade: snap(blade), frames, living: livingSnap(w.living), crusher: { start, frames: cframes, lift: crusherLift(crusher), pillar: crusherPillar(crusher), squeeze, trap: snap(crusher), living: livingSnap(cw.living) }, log: { fit: logFit, start: lstart, frames: lframes, trap: snap(log), living: livingSnap(lw.living) }, knock });
  }

  // ---- shooters.js
  {
    const geo = arrowGeometry([-4, 1.1, 10], [1, 0, 0]);
    const arrows = laid(KIND.Arrows, 71, [0, 0, 10], settings, { wallPoint: [-4, 1.1, 10], direction: [1, 0, 0] });
    const w = worldOf(settings, probe, { living: [person('a1', [2, 0.9, 10])], playerPos: [0, 0, 30] });
    const fly = (owner, from, dir, living) => { const a = shootArrow(owner, from, dir, 1); const steps = []; for (let i = 0; i < 200; i++) { const r = arrowStep(a, { ...w, living }, 0.05); steps.push({ i, pos: [...a.pos], r }); if (a.stopped || a.gone) break; } return steps; };
    const toWall = fly(arrows, geo.launch, geo.direction, []);
    const toMob = fly(arrows, geo.launch, geo.direction, w.living);
    const dart = laid(KIND.Dart, 72, [0, 0, 10], settings); dart.venom = venomOf(randomOf(72)); dart.onArrowHit = (e, world) => dartHit(dart, e, world);
    const dartFlight = fly(dart, geo.launch, geo.direction, [person('a2', [2, 0.9, 10])]);
    const lost = fly(arrows, [0, 1.1, 10], [0, 1, 0], []);
    const flame = laid(KIND.FlameJet, 73, [0, 0, 10], settings, flameGeometry([0, 0, 10], [-4, 1.0, 10], [1, 0, 0]));
    const nextHit = new Map();
    const fw = worldOf(settings, probe, { living: [person('f1', [-2, 0.9, 10]), person('f2', [-2, 0.9, 12])], playerPos: [0, 0, 30], savingThrow: (_, __, e) => (e.id === 'f2' ? 0 : 100) });
    const flames = [0, 0.2, 0.5].map((time) => hitFlame(flame, { ...fw, time }, nextHit));
    const spear = laid(KIND.SpearWall, 74, [0, 0, 10], settings, spearGeometry([0, 0, 10], [-2.5, 1.1, 10], [1, 0, 0]));
    const sw = worldOf(settings, probe, { living: [person('s1', [-1.5, 0.9, 10]), person('s2', [1.5, 0.9, 10])], playerPos: [0, 0, 30] });
    out.shooters = plain({ geo, arrowTimeline: arrowTimeline(), dartTimeline: dartTimeline(), venoms: [1, 2, 3, 72].map((s) => venomOf(randomOf(s))), toWall, toMob, dartFlight, dart: snap(dart), lost, flame: snap(flame), flameTimeline: flameTimeline(), flames, nextHit: [...nextHit], spear: snap(spear), spearTimeline: spearTimeline(), spears: hitSpears(spear, sw), spearHome: spearHome(spear), arrows: snap(arrows) });
  }

  // ---- boulder.js
  {
    const cp = corridorProbe();
    const runs = findRuns({ frame: IDENTITY, entrances: [[-30, 0, -30]], flats: [[0, 1, 0], [0, 1, 20]], loots: [], doorCenters: [[1.45, 1.1, 16]] }, cp);
    const run = runs[0];
    const b = laid(KIND.Boulder, 81, run.top, settings);
    boulderSetup(b, run, cp);
    const setup = snap(b);
    const player = thePlayer([0, 0.9, 0]);
    const w = worldOf(settings, cp, { living: [player], playerPos: player.pos });
    const wireAt = b.at;
    const polls = [];
    for (const [time, pos] of [[0, [0, 0.9, 0]], [0.1, [0, 0.9, 0]], [0.2, [wireAt[0], 0.9, wireAt[2]]], [0.3, [wireAt[0], 0.9, wireAt[2]]], [0.4, [0, 0.9, 0]], [0.5, [wireAt[0], 0.9, wireAt[2]]]]) { player.pos = pos; w.playerPos = pos; polls.push({ time, fire: pollWire(b, { ...w, time }) }); }
    const trig = boulderTrigger(b, 0.5);
    const victim = person('v1', [wireAt[0], 0.9, wireAt[2] + 1]);
    w.living = [victim];
    const frames = [];
    for (let i = 0; i < 400; i++) { w.time = 0.5 + i * 0.1; const r = boulderStep(b, w, 0.1); if (r && (r.hits.length || r.shoved.length || r.sound || r.broke || i % 10 === 0)) frames.push({ time: w.time, travelled: b.travelled, speed: b.speed, ball: b.ball, spin: r.spin ?? null, sound: r.sound ?? null, hits: r.hits, shoved: r.shoved, broke: r.broke ?? null }); if (r?.broke) break; }
    const chunk = { ...chunkBurst([0, 1, 20], [0, 0, 1], 6, 81)[0] };
    const chunkFrames = []; for (let i = 0; i < 40; i++) { chunkStep(chunk, cp, 0.1); chunkFrames.push({ pos: [...chunk.pos], velocity: [...chunk.velocity], resting: !!chunk.resting, scale: chunk.scale ?? null, gone: !!chunk.gone, spin: chunk.spin ?? null }); if (chunk.gone) break; }
    const fresh = laid(KIND.Boulder, 82, run.top, settings); boulderSetup(fresh, run, cp);
    const shot = boulderShot(fresh, true, 3);
    const other = laid(KIND.Boulder, 83, run.top, settings); boulderSetup(other, run, cp);
    out.boulder = plain({ run: { top: run.top, direction: run.direction, corridorLength: run.corridorLength, pathLength: run.pathLength, escape: run.escape, drop: run.drop, floor: run.floor }, setup, polls, trig, frames, after: snap(b), living: livingSnap(w.living), chunks: chunkBurst([0, 1, 20], [0, 0, 1], 6, 81), chunkFrames, shot, shotTrap: snap(fresh), disarm: [boulderDisarm(other), boulderDisarm(other), boulderTarget(other), ballPosition(other), boulderTarget(fresh), ballPosition(b), boulderShot(other, true, 1)] });
  }

  // ---- ceilings.js
  {
    const rooms = findRooms({ frame: IDENTITY, doors: HALL_DOORS, excluded: [] }, probe);
    const room = rooms[0];
    const c = laid(KIND.SquareCeiling, 91, room.center, settings);
    ceilingSetup(c, room, 91, probe);
    const player = thePlayer([room.center[0], 0.9, room.center[2]]);
    const mob = person('m1', [room.center[0] + 0.5, 0.9, room.center[2]]);
    const w = worldOf({ ...settings, ceilingSeconds: 5 }, probe, { living: [player, mob], playerPos: player.pos });
    const polls = [{ time: 0, pos: [0, 0, 0] }, { time: 0.1, pos: [...player.pos] }, { time: 0.2, pos: [...player.pos] }].map(({ time, pos }) => ceilingPoll(c, { ...w, time, playerPos: pos }));
    const sprung = spring(c, w, w.settings);
    const frames = [];
    for (let i = 0; i < 200; i++) { w.time = i * 0.25; const r = ceilingStep(c, w, 0.25); if (!r) break; if (r.hits.length || r.sound || r.beaten || i % 4 === 0) frames.push({ time: w.time, slabY: r.slabY, tips: r.tips ?? null, sound: r.sound ?? null, hits: r.hits, beaten: r.beaten ?? null }); if (i === 30) { player.pos = [room.center[0] + room.halfX + 1, 0.9, room.center[2]]; w.playerPos = player.pos; } if (r.beaten) break; }
    const rises = []; for (let i = 0; i < 20; i++) { const r = riseStep(c, 0.5); rises.push({ slabY: c.slabY, r }); if (!r || r.done) break; }
    const walls = laid(KIND.ClosingWalls, 92, room.center, settings);
    const axis = wallAxis(room);
    wallsSetup(walls, room, 92, axis.axis, axis.half, axis.side, probe);
    const wp = thePlayer([room.center[0], 0.9, room.center[2]]);
    const ww = worldOf({ ...settings, ceilingSeconds: 5 }, probe, { living: [wp, person('m2', [room.center[0] + 1, 0.9, room.center[2] + 1])], playerPos: wp.pos });
    const wsprung = spring(walls, ww, ww.settings);
    const wframes = [];
    for (let i = 0; i < 200; i++) { ww.time = i * 0.25; const r = ceilingStep(walls, ww, 0.25); if (!r) break; if (r.hits.length || r.squeezed?.length || r.sound || i % 4 === 0) wframes.push({ time: ww.time, d: r.d, gap: r.gap, sound: r.sound ?? null, hits: r.hits, squeezed: r.squeezed }); if (r.beaten) break; if (i === 40) break; }
    const pulled = pullSwitch(walls, 'grab');
    const wrises = []; for (let i = 0; i < 20; i++) { const r = riseStep(walls, 0.5); wrises.push({ d: walls.d, r }); if (!r || r.done) break; }
    const c2 = laid(KIND.RectCeiling, 93, room.center, settings); ceilingSetup(c2, room, 93, probe);
    const c3 = laid(KIND.RectCeiling, 94, room.center, settings); ceilingSetup(c3, room, 94, probe); spring(c3, w, w.settings);
    out.ceilings = plain({ room: { center: room.center, halfX: room.halfX, halfZ: room.halfZ, ceilingY: room.ceilingY, doors: room.doors.map((d) => d.id) }, setup: snap(c), tip: tipHeight(c), slab: slabSize(room), grid: spikeGrid(room.halfX, room.halfZ), polls, sprung, frames, after: snap(c), rises, living: livingSnap(w.living),
      walls: { setup: snap(walls), axis, gap: wallsGap(walls), slabs: wallSlabs(walls), sprung: wsprung, frames: wframes, pulled, rises: wrises, after: snap(walls), living: livingSnap(ww.living) },
      shots: [ceilingTarget(c2), ceilingShot(c2, true), ceilingTarget(c2), ceilingShot(c2, true), ceilingShot(c3, true), ceilingShot(c3, false)], pulls: [pullSwitch(c2, 'info'), pullSwitch(c2, 'talk'), pullSwitch(c2, 'grab')], locked: [doorsLocked(c2, () => 10), doorsLocked(c2, (id) => (id === 'd0' ? 0 : 10))], states: CEILING_STATE });
  }

  // ---- containers.js
  {
    const chests = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((seed) => { const t = laid(KIND.Chest, seed, [2, 0, 6], settings); chestSetup(t, seed, `loot-${seed}`, 35); return { seed, outcome: t.outcome, gas: t.gas, hideable: t.hideable, trigger: chestTriggerName(t), hidden: chestDescription(t), shown: chestDescription({ ...t, detected: true }) }; });
    const none = [1, 2, 3].map((seed) => { const t = laid(KIND.Chest, seed, [2, 0, 6], settings); chestSetup(t, seed, 'l', 0); return t.outcome; });
    const all = [1, 2, 3].map((seed) => { const t = laid(KIND.Chest, seed, [2, 0, 6], settings); chestSetup(t, seed, 'l', 100); return t.outcome; });
    const matrix = [];
    for (const outcome of [0, 1, 2, 3]) for (const mode of ['grab', 'steal', 'info']) for (const roll of [50, 96]) { const t = laid(KIND.Chest, 100 + outcome, [2, 0, 6], settings); chestSetup(t, 100 + outcome, 'pile', 35); t.outcome = outcome; t.detected = true; const r = chestInteract(t, mode, roll, 60); matrix.push({ outcome, mode, roll, r, again: chestInteract(t, mode, roll, 60), trap: snap(t) }); }
    const fires = [0, 1, 2, 3].map((outcome) => { const t = laid(KIND.Chest, 110 + outcome, [2, 0, 6], settings); chestSetup(t, 110 + outcome, 'pile', 35); t.outcome = outcome; const w = worldOf(settings, probe, { living: [thePlayer([2.5, 0.9, 6]), person('c1', [1.5, 0.9, 6.5])], playerPos: [2.5, 0.9, 6] }); return { outcome, r: chestFire(t, w), trap: snap(t), living: livingSnap(w.living) }; });
    const shrink = [11, 12, 13].map((seed) => shrinkTreasure([{ gold: true, stackCount: 100 }, { item: 'a' }, { item: 'b' }, { item: 'c' }, { gold: true, stackCount: 1 }], randomOf(seed)));
    const door = laid(KIND.TrappedDoor, 120, HALL_DOORS[0].center, settings, { door: 'd0' });
    doorSetup(door, 120, HALL_DOORS[0], probe);
    const setup = snap(door);
    const player = thePlayer([3.5, 0.9, 0]);
    const w = worldOf(settings, probe, { living: [player, person('n1', [6, 0.9, 0.5])], playerPos: player.pos });
    const polls = [];
    let closed = true;
    for (let i = 0; i < 150; i++) { w.time = i * 0.1; if (i === 120) closed = false; const r = doorPoll(door, w, closed); if (r && Object.keys(r).length) polls.push({ time: w.time, r }); }
    const fires2 = [0, 1, 2].map((outcome) => { const t = laid(KIND.TrappedDoor, 130 + outcome, HALL_DOORS[0].center, settings, { door: 'd0' }); doorSetup(t, 130 + outcome, HALL_DOORS[0], probe); t.outcome = outcome; const dw = worldOf(settings, probe, { living: [thePlayer([3.5, 0.9, 0]), person('n1', [5.2, 0.9, 0.3])], playerPos: [3.5, 0.9, 0], time: 9 }); const r = doorFire(t, dw); return { outcome, r: { ...r, arrow: r.arrow ? { pos: r.arrow.pos, direction: r.arrow.direction, scale: r.arrow.scale } : null }, victim: doorVictim(t, dw.living)?.id ?? null, living: livingSnap(dw.living), trap: snap(t) }; });
    const alone = laid(KIND.TrappedDoor, 140, HALL_DOORS[0].center, settings, { door: 'd0' }); doorSetup(alone, 140, HALL_DOORS[0], probe); alone.outcome = 0;
    const nobody = doorFire(alone, worldOf(settings, probe, {}));
    const dartTarget = person('d1', [0, 0, 0]);
    out.containers = plain({ chests, none, all, matrix, fires, shrink, door: setup, polls, fires2, nobody: { ...nobody, arrow: nobody.arrow ? { pos: nobody.arrow.pos, direction: nobody.arrow.direction, scale: nobody.arrow.scale } : null }, dartHit: [doorArrowHit(door, dartTarget, worldOf(settings, probe)), dartTarget.poisoned, doorArrowHit(door, person('d2', [0, 0, 0], { poisonImmune: true }), worldOf(settings, probe)), door.poisoned] });
    // chestOpen / chestAwaken on a fresh chest and again
    const fresh = laid(KIND.Chest, 150, [2, 0, 6], settings); chestSetup(fresh, 150, 'pile', 35);
    out.containers.openTwice = plain([chestOpen(fresh), chestOpen(fresh), snap(fresh)]);
    const woke = laid(KIND.Chest, 151, [2, 0, 6], settings); chestSetup(woke, 151, 'pile', 35);
    out.containers.awaken = plain([chestAwaken(woke), chestAwaken(woke), snap(woke)]);
  }

  // ---- mimic.js
  {
    const m = { health: 60, lastHealth: 60 };
    const start = mimicVoiceStart(m, false);
    const steps = []; for (const [now, health] of [[0, 60], [0.1, 50], [0.2, 45], [0.7, 45], [0.8, 40], [1, 0], [2, 0]]) { m.health = health; steps.push({ now, r: mimicVoiceStep(m, now) }); }
    const v = { health: 10 }; const vstart = mimicVoiceStart(v, true); v.health = 0;
    out.mimic = plain({ enemy: [0, 1, 2].map(mimicEnemy), career: MIMIC_CAREER, stand: [mimicStand([1, 2, 3]), mimicStand([1, 2, 3], 1.1)], start, steps, vanilla: [vstart, mimicVoiceStep(v, 1)], treasure: [21, 22].map((s) => mimicTreasure([{ gold: true, stackCount: 50 }, { item: 'x' }, { item: 'y' }], s)) });
  }

  // ---- drops.js
  {
    const rock = laid(KIND.Rockfall, 161, [0, 0, 10], settings, { ceilingY: 4 });
    const w = worldOf(settings, probe, { living: [thePlayer([0.5, 0.9, 10]), person('r1', [3, 0.9, 10])], playerPos: [0.5, 0.9, 10] });
    const rockfall = { timeline: rockfallTimeline(rock), low: rockfallTimeline({ at: [0, 0, 0], ceilingY: 1 }), rocks: rockfallRocks(rock), rocksAgain: (rock.fired = 1, rockfallRocks(rock)), hits: hitRockfall(rock, w), trap: snap(rock), living: livingSnap(w.living) };
    const net = laid(KIND.Net, 162, [0, 0, 10], settings, { frame: IDENTITY });
    netSetup(net, 162, 4);
    const setup = snap(net);
    const shotBefore = [netShot(net, true), netShot(net, false)];
    const verts = netVertices();
    const caught = person('n1', [0.3, 0.9, 10.2]);
    const edge = person('n2', [1.6, 0.9, 10]);
    const nw = worldOf(settings, probe, { living: [caught, edge], playerPos: [0, 0, 30], time: 1 });
    const falls = []; for (let i = 0; i < 200; i++) { const r = netFallStep(net, nw, 0.05); falls.push({ i, r }); if (!r || r.end) break; }
    const rests = []; for (let i = 0; i < 6; i++) { if (i === 3) caught.pos = [5, 0.9, 10]; rests.push({ caught: [...net.caught], r: netRestStep(net, nw, 0.5), peak: net.peak }); }
    const alongZ = laid(KIND.Net, 163, [0, 0, 10], settings, { frame: IDENTITY }); netSetup(alongZ, 163, 4);
    out.drops = plain({ rockfall, net: { setup, vertCount: verts.length, verts: [verts[0], verts[12], verts[624]], target: setup.wireBounds, shot: shotBefore, falls, rests, after: snap(net), living: livingSnap(nw.living), dome: (() => { const on = person('n3', [0.2, 0.9, 10.1]); return [dome(net, [0, 0, 0], on), dome(net, [0.3, 0, 0], on), dome(net, [0.8, 0, 0], on), dome(net, [1.3, 0, 0], on)]; })(), alongZ: { alongX: alongZ.alongX, wireBounds: alongZ.wireBounds }, shotAfter: [netShotTarget(net), netShot(net, true)] } });
  }

  // ---- shots.js
  {
    const cp = corridorProbe();
    const run = findRuns({ frame: IDENTITY, entrances: [[-30, 0, -30]], flats: [[0, 1, 0], [0, 1, 20]], loots: [], doorCenters: [[1.45, 1.1, 16]] }, cp)[0];
    const b = laid(KIND.Boulder, 171, run.top, settings); boulderSetup(b, run, cp);
    const net = laid(KIND.Net, 172, [0, 0, 10], settings, { frame: IDENTITY }); netSetup(net, 172, 4);
    const rooms = findRooms({ frame: IDENTITY, doors: HALL_DOORS, excluded: [] }, probe);
    const c = laid(KIND.SquareCeiling, 173, rooms[0].center, settings); ceilingSetup(c, rooms[0], 173, probe);
    const spikes = laid(KIND.Spikes, 174, [0, 0, 10], settings);
    const targets = [b, net, c, spikes].map((t) => ({ kind: t.kind, target: shotTarget(t) }));
    const tracker = newShotTracker();
    const wire = b.wireMiddle;
    const missiles = [
      [[b, net, c, spikes], [{ id: 'a', pos: [wire[0], wire[1], wire[2] - 3], byPlayer: true, radius: 0.05 }]],
      [[b, net, c, spikes], [{ id: 'a', pos: [wire[0], wire[1], wire[2] + 3], byPlayer: true, radius: 0.05 }, { id: 's', pos: [0, 1, 9], byPlayer: false, radius: 0.2 }]],
      [[b, net, c, spikes], [{ id: 's', pos: [0, 0.15, 10], byPlayer: false, radius: 0.2 }]],
      [[b, net, c, spikes], [{ id: 's', pos: [0, 0.15, 10], byPlayer: false, radius: 0.2 }]],
      [[spikes], [{ id: 's', pos: [0, 0.15, 11], byPlayer: false, radius: 0.2 }]],
    ];
    const frames = missiles.map(([traps, ms]) => { const struck = trackShots(tracker, traps, ms); return { struck: struck.map((s) => ({ kind: s.trap.kind, byPlayer: s.byPlayer })), hits: tracker.hits, last: [...tracker.last] }; });
    out.shots = plain({ targets, frames });
  }
  // ---- placed.js (DIRECTIVE 41, one law two placers)
  {
    const survey = hallSurvey(0x1234);
    const rec = (uid, kit, at, extra = {}) => ({ placed_by: 'rw', uid, pack: 'dungeon-traps', id: uid, kind: 'trap', kit, at, yaw: 0, attach: 'floor', block: '', settings: {}, ...extra });
    const records = [
      rec('rw-00000001', 'dungeon-traps.spikes', [0, 0, 24]), rec('rw-00000002', 'dungeon-traps.arrows', [1, 0, 30], { seed: 77 }), rec('rw-00000003', 'dungeon-traps.blade', [0, 0, 36]),
      rec('rw-00000004', 'dungeon-traps.crusher', [-1, 0, -30]), rec('rw-00000005', 'dungeon-traps.chest', [2, 0, 18]), rec('rw-00000006', 'dungeon-traps.trappeddoor', [-4.5, 1.1, 12]),
      rec('rw-00000007', 'dungeon-traps.squareceiling', [-7.7, 0, 12]), rec('rw-00000008', 'dungeon-traps.boulder', [0, 0, 0]), rec('rw-00000009', 'dungeon-traps.nothing', [0, 0, 0]),
      rec('rw-0000000a', 'dungeon-traps.spikes', [100, 0, 100]), { placed_by: 'seed', uid: 'rw-0000000b', kit: 'dungeon-traps.spikes', at: [0, 0, 0] }, rec('rw-0000000c', 'dungeon-traps.rockfall', [0, 0, -24]),
    ];
    const seeded = placeTraps(survey, probe, settings);
    const both = placeTraps(survey, probe, settings, { placed: records });
    const byHand = both.traps.filter((t) => t.placedBy === 'rw');
    const off = placeTraps(survey, probe, { ...settings, enabled: settings.enabled.map((v, k) => (k === KIND.Spikes ? false : v)) }, { placed: records });
    out.placed = plain({
      kinds: ['dungeon-traps.spikes', 'dungeon-traps.ClosingWalls', 'dungeon-traps.chest', 'other.spikes', 'spikes', null].map((id) => kindOfKit(id)),
      seeds: [placedSeed({ seed: 5 }, 1, 0), placedSeed({}, 0x1234, 0), placedSeed({}, 0x1234, 1), placedSeed({ seed: 1.5 }, 0x1234, 2)],
      seededCount: seeded.traps.length, bothCount: both.traps.length, sameSeeded: both.traps.slice(0, seeded.traps.length).every((t, i) => t.kind === seeded.traps[i].kind && t.seed === seeded.traps[i].seed),
      byHand: byHand.map((t) => ({ uid: t.uid, kind: t.kind, seed: t.seed, at: t.at, placedBy: t.placedBy, geometry: Object.fromEntries(Object.entries(t).filter(([k]) => ['wallPoint', 'direction', 'pivot', 'amplitude', 'ceilingY', 'arm', 'length', 'loot', 'door', 'axis'].includes(k))) })),
      refused: both.refused, counts: both.counts, offRefused: off.refused.map((r) => r.why), report: both.report,
    });
  }

  // ---- host.js (the frame law)
  {
    const survey = hallSurvey(0x4321);
    const dense = { ...settings, densityPercent: 100 };
    const host = createTrapsHost(dense);
    const lay = host.lay(survey, probe, { placed: [{ placed_by: 'rw', uid: 'rw-000000aa', pack: 'dungeon-traps', id: 'rw-000000aa', kind: 'trap', kit: 'dungeon-traps.spikes', at: [0, 0, 24], yaw: 0, attach: 'floor', block: '', settings: {} }] });
    const armed = host.traps.map((t) => ({ kind: t.kind, seed: t.seed, placedBy: t.placedBy, detected: t.detected, extra: Object.fromEntries(Object.entries(t).filter(([k]) => ['spell', 'gas', 'venom', 'outcome', 'period', 'alongX', 'state', 'hasSwitch', 'launch', 'nozzle', 'reach', 'top'].includes(k)).map(([k, v]) => [k, round(v)])) }));
    const target = host.traps.find((t) => t.kind === KIND.Spikes && t.placedBy === 'rw');
    const player = thePlayer([0, 0.9, 10]);
    const mob = person('h1', [40, 0.9, 10]);
    const world = { time: 0, living: [player, mob], playerPos: player.pos, cameraPos: [0, 2.4, 10], probe, settings: dense, playerLevel: 5, testNoSave: true, stealth: 0, luck: 0, sneaking: false, draw: () => 0.99, grounded: true, swimming: false, floorPos: [0, 0, 10], doorClosed: () => true };
    const frames = [];
    for (let i = 0; i < 80; i++) {
      world.time = i * 0.1;
      if (i === 5) { player.pos = [target.at[0], target.at[1] + 0.9, target.at[2]]; world.playerPos = player.pos; world.floorPos = target.at; }
      if (i === 8) { player.pos = [0, 0.9, 10]; world.playerPos = player.pos; world.floorPos = [0, 0, 10]; }
      if (i === 9) { player.pos = [target.at[0], target.at[1] + 0.9, target.at[2]]; world.playerPos = player.pos; world.floorPos = target.at; }
      const ev = host.frame(world, 0.1);
      const quiet = Object.values(ev).every((v) => Array.isArray(v) && v.length === 0);
      if (!quiet) frames.push({ i, ev: Object.fromEntries(Object.entries(ev).filter(([, v]) => v.length).map(([k, v]) => [k, k === 'parts' ? v.filter((p) => p.trap === target.seed || p.show || p.hide || p.move) : v])) });
    }
    const act = [host.activate(target, MODE.Info, world), host.activate(target, MODE.Steal, world, { roll: 97, skill: 50 })];
    const chest = host.traps.find((t) => t.kind === KIND.Chest);
    chest.detected = true;
    const chestAct = host.activate(chest, 'info', world);
    const saved = host.save();
    const again = createTrapsHost(dense); again.lay(survey, probe);
    const restored = again.restore(saved);
    out.host = plain({ lay, armed, target: { seed: target.seed, at: target.at }, frames, act, chestAct, savedCount: saved.length, saved: saved.filter((r) => r.fired > 0 || r.disarmed || r.detected), restored, fires: host.fires.length, walked: host.walked, living: livingSnap(world.living) });
  }
  return out;
}

/** The pins' hall as a survey (the placement pin's hall(mapId)). */
export function hallSurvey(mapId) {
  const flats = [{ pos: [0, 0, -38], archive: 199, record: 8, editor: 'enter' }];
  for (let z = -24; z <= 36; z += 6) flats.push({ pos: [0, 1, z], archive: 199, record: z % 12 === 0 ? 19 : 15, editor: null });
  return {
    mapId, locationName: 'Test Hold', cityCastle: false, waterLevel: 10000, frame: { right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, 1] },
    flats, treasure: [[2, 0, 6], [-2, 0, 18], [2, 0, 30]], loots: [[2, 0, 6], [-2, 0, 18], [2, 0, 30]],
    doors: HALL_DOORS.map((d) => ({ ...d })), markers: [], actionBounds: [], playerAt: [0, 0, -38],
  };
}
