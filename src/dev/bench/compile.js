// Pure (no DOM, no window), so the page, the CLI and the tests compile one way.
// A field it cannot land is refused with its fix: a dropped door is a repro that silently is not one.

import schema from './schema.json' with { type: 'json' };
import directorSchema from '../director/schema.json' with { type: 'json' };
import { validate } from '../director/validate.js';
import { sessionUrl } from '../director/sessionUrl.js';
import { ONLINE_REFUSED_FLAGS } from '../../systems/online/onlineLane.js';
import { WEATHER_TYPES } from '../../world/weather.js';
import { encodeBench } from './codec.js';

export const BENCH_VERSION = 1;
const DIRECTOR_HOSTS = Object.freeze(['world', 'dungeon']);
const SKY_HOSTS = Object.freeze(['world', 'exterior']);

// A list, not a pattern, so a scenario can never write a door this file does not know.
export const FEATURE_DOORS = Object.freeze([
  'TUO_ENDURANCE', 'TUO_EVENT_GROUNDS', 'TUO_LAND_PLOTS', 'TUO_NAVAL_V2', 'TUO_ORDER_SERVICE', 'TUO_SEA_TRADE',
  'air', 'blood', 'clouds', 'clusters', 'coastedges', 'combatvisuals', 'contact', 'cull', 'dress', 'dungeonmap',
  'ecotone', 'endurance', 'ether', 'eventGrounds', 'exposure', 'forests', 'fplight', 'gpuskin', 'graht', 'grass',
  'ground', 'haze', 'housing', 'iil', 'landPlots', 'landforms', 'lands', 'lighting', 'motion', 'naval', 'nightfog',
  'nofonts', 'noloading', 'nomotion', 'ocean', 'orderService', 'parkour', 'provoke', 'rain', 'roadedges', 'seaTrade',
  'shadowcache', 'skin', 'sky', 'snowfall', 'sway', 'tamriel', 'tamrielland', 'tamrieltrace', 'uipack', 'verges',
  'volumetrics', 'water', 'weaponglow', 'windaudio', 'windfall', 'windows', 'wisps',
]);

// refused by name so a v1 file never half-applies a later phase's field
const LATER = Object.freeze({ held: 'TB-1', tunables: 'TB-1', prefs: 'TB-1', settings: 'TB-1', mods: 'TB-1', clients: 'TB-2', expect: 'TB-4', net: 'D2' });

const PAGE_LEAVERS = Object.freeze(['session.load', 'session.reload']);

export class BenchError extends Error {
  constructor(faults) {
    super(`scenario refused: ${faults.join('; ')}`);
    this.name = 'BenchError';
    this.code = 'E_BENCH';
    this.faults = faults;
  }
}

const directorFaults = (method, params, at) => {
  const spec = Object.hasOwn(directorSchema.commands, method) ? directorSchema.commands[method] : undefined;
  if (!spec) return [`${at}: no director command ${method} (session.caps lists them)`];
  return validate(spec.params, structuredClone(params ?? {}), directorSchema, at);
};

const giveOrEquip = (it) => (it && typeof it === 'object' && 'index' in it ? 'actor.equip' : 'actor.give');

function stepsOf(s) {
  const out = [];
  if (s.seed != null) out.push({ call: 'session.seed', params: { seed: s.seed } });
  if (s.clock?.fixed != null) out.push({ call: 'clock.fixed', params: { fps: s.clock.fixed } });
  if (s.camera?.poseAbs) out.push({ call: 'camera.poseAbs', params: { ...s.camera.poseAbs } });
  for (const it of s.items ?? []) out.push({ call: giveOrEquip(it), params: { ...it } });
  for (const f of s.foes?.spawn ?? []) out.push({ call: 'actor.spawn', params: { ...f } });
  for (const st of s.steps ?? []) out.push({ call: st.call, params: { ...(st.params ?? {}) } });
  return out;
}

function extraDoors(s) {
  const e = {};
  const host = s.place.host;
  if (host === 'dungeon' && s.place.dungeon) e.dungeon = s.place.dungeon;
  if (s.place.spawn) e.spawn = s.place.spawn;
  if (s.character?.test) e.test = s.character.test;
  if (s.kit?.spell != null) e.spell = s.kit.spell;
  if (s.kit?.weapon) e.weapon = s.kit.weapon;
  if (s.foes?.none) e.nofoes = '';
  if (s.time?.timescale != null) e.timescale = s.time.timescale;
  if (s.wseed != null) e.wseed = s.wseed;
  for (const [k, v] of Object.entries(s.features ?? {})) e[k] = v === true ? '' : v;
  if (s.overlays?.fps) e.fps = '';
  if (s.overlays?.fpsdebug) e.fpsdebug = '';
  return e;
}

const doorNames = (s) => {
  const names = [s.place.host];
  for (const k of ['region', 'loc']) if (s.place[k]) names.push(k);
  if (s.character?.class != null) names.push('class');
  if (s.time?.tod) names.push('tod');
  if (s.weather) names.push('weather');
  if (s.season) names.push('season');
  if (s.camera?.mode === 'fly' && !needsDirector(s)) names.push('fly');
  return [...names, ...Object.keys(extraDoors(s))];
};

const needsDirector = (s) => s.seed != null || s.clock?.fixed != null || !!s.camera?.poseAbs || !!s.items?.length || !!s.foes?.spawn?.length || !!s.steps?.length;

export function checkScenario(scn) {
  if (!scn || typeof scn !== 'object' || Array.isArray(scn)) return ['$: a scenario is a JSON object'];
  const faults = [];
  const body = structuredClone(scn);
  for (const [k, lane] of Object.entries(LATER)) if (k in body) { faults.push(`$.${k}: a later bench field (${lane}), not in v1`); delete body[k]; }
  faults.push(...validate(schema, body, schema));
  if (faults.length) return faults;
  if (scn.vary) {
    const seen = new Set(scn.vary.values.map(String));
    if (seen.size !== scn.vary.values.length) faults.push('$.vary.values: a value twice');
    for (const v of scn.vary.values) for (const f of checkScenario(withVariant(scn, v))) faults.push(`$.vary[${JSON.stringify(v)}] ${f}`);
    return faults;
  }
  return semanticFaults(scn);
}

function semanticFaults(s) {
  const faults = [];
  const host = s.place.host;
  const director = needsDirector(s);
  if (s.online === true) {
    faults.push('$.online: online scenarios are TB-2 (a local Go stack on 127.0.0.1); v1 boots offline (drop online or set it false)');
    const dropped = doorNames(s).filter((d) => ONLINE_REFUSED_FLAGS.includes(d));
    if (director) dropped.push('shot');
    if (dropped.length) faults.push(`$.online: an online boot drops ${[...new Set(dropped)].join(', ')} (onlineLane.js ONLINE_REFUSED_FLAGS) - the scenario would run without them`);
  }
  if (s.character?.test != null && s.character?.class != null) faults.push('$.character: test and class are exclusive (a Test Room entry carries its own class)');
  if (s.character?.test != null && host !== 'world') faults.push(`$.character.test: the Test Room boots in the world host (world.js testEntryById), not ${host}`);
  if (director && !DIRECTOR_HOSTS.includes(host)) faults.push(`$.steps: the director mounts on the world and dungeon hosts only (world.js, dungeon.js); place.host is ${host} (drop seed/clock/camera.poseAbs/items/foes.spawn/steps or boot world)`);
  if (s.time?.still && !director) faults.push('$.time.still: still holds only in shot mode, which the director link opens (add a seed, a clock or a step, or drop still)');
  if (s.camera?.poseAbs && host !== 'world') faults.push(`$.camera.poseAbs: map pixels are the world host's (camera.poseAbs answers E_HOST in ${host})`);
  for (const k of ['tod', 'timescale']) if (s.time?.[k] != null && !SKY_HOSTS.includes(host)) faults.push(`$.time.${k}: the clock doors are read by the world and exterior hosts, not ${host}`);
  for (const k of ['weather', 'wseed', 'season']) if (s[k] != null && !SKY_HOSTS.includes(host)) faults.push(`$.${k}: the sky doors are read by the world and exterior hosts, not ${host}`);
  if (s.weather != null && !WEATHER_TYPES.includes(s.weather)) faults.push(`$.weather: no weather ${s.weather} (one of ${WEATHER_TYPES.join(', ')})`);
  if (host === 'dungeon' && s.place.loc) faults.push('$.place.loc: the dungeon host reads ?dungeon=<name> and ?region=, never ?loc (use place.dungeon)');
  if (host !== 'dungeon' && s.place.dungeon) faults.push(`$.place.dungeon: only the dungeon host reads ?dungeon=<name> (place.host is ${host})`);
  if (s.place.spawn && host !== 'world') faults.push(`$.place.spawn: spawn=random is the world host's door (place.host is ${host})`);
  if (s.place.spawn && (s.place.loc || s.place.region)) faults.push('$.place.spawn: spawn=random is read only when no place is named (world.js) - drop region/loc or spawn');
  if (host === 'interior' && (s.character || s.kit || s.foes)) faults.push('$.place.host: the interior host reads no character, kit or foe doors');
  if (s.camera?.mode && !['world', 'dungeon', 'exterior'].includes(host)) faults.push(`$.camera.mode: walk/fly is read by the world, dungeon and exterior hosts, not ${host}`);
  for (const [k, v] of Object.entries(s.features ?? {})) {
    if (!FEATURE_DOORS.includes(k)) faults.push(`$.features.${k}: not a feature door the compiler writes (compile.js FEATURE_DOORS)`);
    else if (v === false || v === null || !['string', 'number', 'boolean'].includes(typeof v) || v === '') faults.push(`$.features.${k}: a door's value is a word, a number or true (write its off word, e.g. "off", never false)`);
  }
  (s.items ?? []).forEach((it, i) => faults.push(...directorFaults(giveOrEquip(it), it, `$.items[${i}]`)));
  (s.foes?.spawn ?? []).forEach((f, i) => faults.push(...directorFaults('actor.spawn', f, `$.foes.spawn[${i}]`)));
  (s.steps ?? []).forEach((st, i) => {
    if (PAGE_LEAVERS.includes(st.call)) faults.push(`$.steps[${i}].call: ${st.call} leaves the page and ends the run (put its doors in the scenario's fields)`);
    else faults.push(...directorFaults(st.call, st.params, `$.steps[${i}].params`));
  });
  if (s.camera?.poseAbs) faults.push(...directorFaults('camera.poseAbs', s.camera.poseAbs, '$.camera.poseAbs'));
  return faults;
}

const setPath = (obj, path, v) => { const keys = path.split('.'); let o = obj; for (const k of keys.slice(0, -1)) o = (o[k] ??= {}); o[keys.at(-1)] = v; };
const slug = (v) => String(v).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function withVariant(scn, value) {
  const out = structuredClone(scn);
  delete out.vary;
  setPath(out, scn.vary.field, value);
  out.id = `${scn.id}-${slug(value)}`;
  if (out.title) out.title = `${out.title} (${value})`;
  return out;
}

export function compileScenario(scn, { path = '/play/' } = {}) {
  if (scn?.vary) throw new BenchError(['$.vary: a parameterised scenario compiles per variant (compileAll, or the CLI\'s --variant)']);
  const faults = checkScenario(scn);
  if (faults.length) throw new BenchError(faults);
  const s = scn;
  const steps = stepsOf(s);
  const director = steps.length > 0;
  const extra = extraDoors(s);
  let link;
  if (director) {
    extra.benchsteps = encodeBench({ bench: BENCH_VERSION, id: s.id, steps });
    link = sessionUrl({ scene: s.place.host, play: s.camera?.mode === 'walk', still: !!s.time?.still, region: s.place.region, loc: s.place.loc, class: s.character?.class, tod: s.time?.tod, weather: s.weather, season: s.season, extra }, path);
  } else {
    const q = new URLSearchParams();
    q.set(s.place.host, '');
    if (s.camera?.mode === 'fly') q.set('fly', '');
    if (s.place.region) q.set('region', s.place.region);
    if (s.place.loc) q.set('loc', s.place.loc);
    if (s.character?.class != null) q.set('class', String(s.character.class));
    if (s.time?.tod) q.set('tod', s.time.tod);
    if (s.weather) q.set('weather', s.weather);
    if (s.season) q.set('season', s.season);
    for (const [k, v] of Object.entries(extra)) q.set(k, String(v));
    link = `${path}?${q.toString().replace(/=(?=&|$)/g, '')}`;
  }
  return { id: s.id, title: s.title ?? null, director, link, steps };
}

export function compileAll(scn, opts) {
  if (!scn?.vary) return [compileScenario(scn, opts)];
  const faults = checkScenario(scn);
  if (faults.length) throw new BenchError(faults);
  return scn.vary.values.map((v) => ({ variant: v, ...compileScenario(withVariant(scn, v), opts) }));
}
