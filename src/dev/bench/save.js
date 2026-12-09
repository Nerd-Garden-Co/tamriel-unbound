// becomes a link. Gear and quests stay out: they are the save file's business.

import { FEATURE_DOORS, checkScenario, BenchError, BENCH_VERSION } from './compile.js';
import { WEATHER_TYPES } from '../../world/weather.js';
import { wrapAngle } from '../../world/mat4.js';

const HOSTS = Object.freeze(['world', 'dungeon', 'exterior', 'interior']);
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const hhmm = (minutes) => { const m = ((Math.round(minutes) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const num = (v) => (v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);

// pure, so the tests drive it with the director's own answers
export function scenarioFromState({ info, describe, id = null, title = null }) {
  const p = info?.params ?? {};
  if ('online' in p) throw new BenchError(['$.online: an online page saves in TB-2 (the local Go stack); v1 saves offline pages']);
  const host = HOSTS.find((h) => h in p) ?? describe?.host;
  if (!HOSTS.includes(host)) throw new BenchError([`$.place.host: no host door in the page's params (${Object.keys(p).join(', ')})`]);
  const s = { bench: BENCH_VERSION, id: id ?? `saved-${host}-${describe?.frame ?? info?.frame ?? 0}`, title: title ?? `saved from the ${host} host at frame ${describe?.frame ?? info?.frame ?? 0}`, place: { host } };
  if (info?.seed > 0) s.seed = info.seed;
  if (p.region) s.place.region = p.region;
  if (host !== 'dungeon' && p.loc) s.place.loc = p.loc;
  if (host === 'dungeon' && p.dungeon) s.place.dungeon = p.dungeon;
  if (p.spawn === 'random' && !p.region && !p.loc) s.place.spawn = 'random';
  s.camera = { mode: 'play' in p ? 'walk' : ('shot' in p || 'fly' in p) ? 'fly' : 'walk' };
  const o = describe?.origin;
  if (host === 'world' && o?.pixel && o.local) s.camera.poseAbs = { pixel: [...o.pixel], pos: o.local.map(r2), yaw: r3(o.yaw), pitch: r3(o.pitch) };
  const env = describe?.env ?? {};
  const time = {};
  if (env.minutes != null) time.tod = hhmm(env.minutes);
  else if (p.tod) time.tod = p.tod;
  if (num(p.timescale) != null) time.timescale = num(p.timescale);
  if ('still' in p || describe?.scene?.still) time.still = true;
  if (Object.keys(time).length) s.time = time;
  const weather = env.weather ?? p.weather;
  if (weather && WEATHER_TYPES.includes(weather)) s.weather = weather;
  if (num(p.wseed) != null && num(p.wseed) > 0) s.wseed = num(p.wseed);
  if (['winter', 'rain', 'summer'].includes(String(p.season ?? '').toLowerCase())) s.season = String(p.season).toLowerCase();
  if (p.test) s.character = { test: p.test };
  else if (num(p.class) != null) s.character = { class: num(p.class) };
  const kit = {};
  if (num(p.spell) != null) kit.spell = num(p.spell);
  if (p.weapon) kit.weapon = p.weapon;
  if (Object.keys(kit).length) s.kit = kit;
  const features = {};
  for (const k of Object.keys(p)) if (FEATURE_DOORS.includes(k)) features[k] = p[k] === '' ? true : p[k];
  if (Object.keys(features).length) s.features = features;
  if (describe?.clock?.mode === 'fixed' && describe.clock.fps > 0) s.clock = { fixed: r3(describe.clock.fps) };
  const feet = describe?.player?.pos, yaw0 = describe?.camera?.yaw ?? 0;
  const live = (describe?.actors ?? []).filter((a) => a.kind === 'foe' && !a.dead && a.type != null && a.pos);
  const foes = {};
  if ('nofoes' in p) foes.none = true;
  if (live.length && feet) foes.spawn = live.map((a) => {
    const dx = a.pos[0] - feet[0], dz = a.pos[2] - feet[2];
    const f = { mobileType: a.type, dist: r2(Math.hypot(dx, dz)), yawOffset: r3(wrapAngle(Math.atan2(dx, dz) - yaw0)) };
    if (a.label) f.label = a.label;
    return f;
  });
  if (Object.keys(foes).length) s.foes = foes;
  const overlays = {};
  if ('fps' in p) overlays.fps = true;
  if ('fpsdebug' in p) overlays.fpsdebug = true;
  if (Object.keys(overlays).length) s.overlays = overlays;
  const faults = checkScenario(s);
  if (faults.length) throw new BenchError(faults);
  return s;
}

export async function saveScenario(call, { win = globalThis.window, id = null, title = null } = {}) {
  const [info, describe] = await Promise.all([call('session.info', {}), call('state.describe', {})]);
  const scn = scenarioFromState({ info, describe, id, title });
  const text = JSON.stringify(scn, null, 2);
  const clip = win?.navigator?.clipboard;
  if (clip?.writeText) await clip.writeText(text).catch((e) => console.warn('[bench] the scenario was not copied (the page needs focus):', e?.message ?? e));
  console.info(`[bench] saved ${scn.id}:\n${text}`);
  return scn;
}
