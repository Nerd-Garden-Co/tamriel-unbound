// doors (setWorldMinutes, setWeather). The season is pinned at boot and the online clock is shared, so both refuse with
// the param to pass instead.

import { fail } from './errors.js';

export function createEnv(ctx) {
  const h = ctx.host;
  const needSky = () => { if (h.kind !== 'world') fail('E_HOST', 'no sky in this host', { fix: 'session.load world' }); };
  const minute = () => (h.minuteNow ? h.minuteNow() : h.skyMinutes ? h.skyMinutes() % 1440 : null);
  const get = () => {
    if (h.kind !== 'world') return { host: h.kind, hour: null, minutes: null, weather: null, season: null, lights: null };
    const m = minute();
    return { host: h.kind, hour: m == null ? null : Math.round((m / 60) * 100) / 100, minutes: m, worldMinutes: h.worldMinutes?.() ?? null, weather: h.weatherOverride ?? h.currentWeather?.() ?? null, pinnedWeather: h.weatherOverride ?? null, season: h.seasonPin ?? null, lights: m == null ? null : !!h.isCityLightsOn?.(m), shared: !!h.sharedClockOn?.() };
  };
  return {
    get,
    commands: {
      'env.get': () => get(),
      'env.time': ({ hour, minutes }) => {
        needSky();
        if (h.sharedClockOn?.()) fail('E_UNSUPPORTED', 'the online clock is shared', { fix: 'shoot offline (no ?online)' });
        const m = minutes ?? (hour != null ? hour * 60 : null);
        if (m == null) fail('E_PARAMS', 'hour or minutes', { fix: '{ hour: 7.5 } or { minutes: 450 }' });
        h.setWorldMinutes(Math.floor(h.worldMinutes() / 1440) * 1440 + m);
        return get();
      },
      'env.weather': ({ name }) => {
        needSky();
        if (!h.WEATHER_TYPES?.includes(name)) fail('E_RANGE', `no weather ${name}`, { fix: `one of ${(h.WEATHER_TYPES ?? []).join(', ')}` });
        h.setWeather(name);
        return get();
      },
      'env.season': ({ name }) => fail('E_RELOAD', `the season is pinned at boot (${h.seasonPin ?? 'the calendar’s'})`, { fix: `session.load with season: "${name}"` }),
      'env.lights': () => ({ on: get().lights }),
    },
  };
}
