// @ts-check
// GATE BOSS — the Oblivion Gate world event, as a WorldBoss. Its omen and fight
// live in bootWorld; this wraps them into the registry's shape.

import { registerWorldBoss } from '../worldBosses.js';

/**
 * @param {{ gateFrame: () => void, gateOmen?: any, gateCompassMark?: () => any, gateSpoilsSaved?: (w: any) => void }} scope
 */
export const createGateBoss = (scope) => ({
  id: 'gate',
  name: 'Dagon\'s Breach',   // the event's shipped name
  frame: (/** @type {number} */ dt) => { try { scope.gateFrame(); } catch { /* the gate's frame is its own */ } },
  omen: () => { try { scope.gateOmen?.frame?.(); } catch { /* no omen this tick */ } },
  compassMark: () => { try { return scope.gateCompassMark?.() ?? null; } catch { return null; } },
  spoilsSaved: (/** @type {any} */ w) => { try { scope.gateSpoilsSaved?.(w); } catch { /* no spoils to keep */ } },
});

export const installGateBoss = (scope) => registerWorldBoss(createGateBoss(scope));