// Dev-gated: mounted by a host under `?director` and `import.meta.env.DEV` through a dynamic import, so no line of this folder reaches a player's bundle.
// Each family's commands are keyed `family.verb` and validated against schema.json before a handler runs.
// The same table answers the page, the studio's iframe and, through those, the MCP server and the CLI.

import schema from './schema.json' with { type: 'json' };
import { createCaller, createBridge, EVENT_METHOD } from './bridge.js';
import { createClock } from './clock.js';
import { createEvents } from './events.js';
import { createActor } from './actor.js';
import { createCamera } from './camera.js';
import { createState } from './state.js';
import { createCapture } from './capture.js';
import { createAudio } from './audio.js';
import { createEnv } from './env.js';
import { createUi } from './ui.js';
import { createProp } from './prop.js';
import { createFx } from './fx.js';
import { createPeers } from './peers.js';
import { createSession } from './session.js';
import { createOracle } from './oracle.js';
import { createRide } from './ride.js';
import { createNaval } from './naval.js';

export const FAMILIES = Object.freeze(['session', 'clock', 'env', 'camera', 'actor', 'prop', 'fx', 'ui', 'peers', 'state', 'capture', 'audio', 'events', 'oracle', 'naval']);

/** The families' tables over one shared context - exported so the tests mount it on a fake host. */
export function buildDirector(host, { win = globalThis.window } = {}) {
  const ctx = { host, schema, win, families: {} };
  const clock = createClock(ctx); ctx.clock = clock;
  const events = createEvents(ctx); ctx.emit = events.emit; ctx.events = events;
  const actor = createActor(ctx); ctx.actor = actor;
  const naval = createNaval(ctx); ctx.naval = naval;
  const camera = createCamera(ctx); ctx.camera = camera;
  const ride = createRide(ctx); ctx.ride = ride;
  Object.assign(actor.commands, ride.commands);   // The ride and mount verbs are the actor family's (actor.ride, actor.mount...)
  const state = createState(ctx); ctx.state = state;
  const capture = createCapture(ctx); ctx.capture = capture;
  const audio = createAudio(ctx); ctx.audio = audio;
  const env = createEnv(ctx); ctx.env = env;
  const ui = createUi(ctx); ctx.ui = ui;
  const prop = createProp(ctx);
  const fx = createFx(ctx);
  const peers = createPeers(ctx);
  const session = createSession(ctx); ctx.session = session;
  const oracle = createOracle(ctx);
  const tables = { session, clock, env, camera, actor, prop, fx, ui, peers, state, capture, audio, events, oracle, naval };
  const commands = {};
  for (const [family, t] of Object.entries(tables)) {
    ctx.families[family] = Object.keys(t.commands);
    for (const [name, fn] of Object.entries(t.commands)) {
      if (!name.startsWith(`${family}.`)) throw new Error(`[director] ${name} is not a ${family} command`);
      commands[name] = fn;
    }
  }
  const call = createCaller({ commands, schema });
  const ready = () => ({ schemaVersion: schema.version, host: host.kind, frame: clock.frame(), families: ctx.families });
  return { ctx, commands, call, ready, tables, dispose: () => clock.dispose() };
}

/** The host's mount: the table on window.__director and the bridge listening. */
export function mountDirector(host) {
  const win = globalThis.window;
  const { ctx, commands, call, ready } = buildDirector(host, { win });
  const bridge = createBridge({ call, ready, win });
  ctx.events.deliver((name, data) => bridge.notify(EVENT_METHOD, { name, frame: ctx.clock.frame(), data }));
  win.__director = Object.freeze({
    schema, call, host: host.kind, ready: true,
    frame: () => ctx.clock.frame(),
    commands: () => Object.keys(commands),
    on: (name, fn) => ctx.events.listen(name, fn),
    off: (name, fn) => ctx.events.unlisten(name, fn),
    bridge,
  });
  bridge.announce();
  // here, not in a host: the director's DEV gate is the bench's gate, so no shipping file gains a line
  if (host.params?.has?.('benchsteps')) import('../bench/run.js').then((m) => m.mountBench({ director: win.__director, params: host.params, win })).catch((err) => console.warn('[bench] the runner could not open:', err?.message ?? err));
  console.info(`[director] open: ${Object.keys(commands).length} commands over ${FAMILIES.length} families on the ${host.kind} host`);
  return win.__director;
}
