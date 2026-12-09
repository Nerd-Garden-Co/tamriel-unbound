// GO-WORLD UI: the live consumer of the Go gateway's world entities - the prompt for the nearest thing the server says
// I can act on, in the enhanced skin's face, and the Interact press that acts on it; and, while the server-foe host
// stands (scenes/serverFoes.js), the frame of the foe I am fighting in the prompt's place - its name, its level and its
// health, every word the stream's. The server's seed world lives in its own metres with the server's reach
// (world.UseRange / AttackRange / LootRange), so the pick runs on `session.serverPose` and never on the DFU activation
// ladder's ray: the scene asks `press()` BEFORE the ladder and the ladder keeps E when nothing of the server's is in
// reach. Every send resolves a receipt and none changes local truth - the world map is the server's; the receipt is
// read back to the player as one HUD line.
//
// Interact acts on the CLOSEST server entity in reach, by kind:
//   door (type 3)      -> sendUse(id, open ? 2 : 1)          (locked: the server refuses)
//   loot pile (type 4) -> sendLoot(id)                       (the durable claim, receipts retried by the session)
//   foe  (type 2)      -> sendAttack(id, weaponType, 0)      only with no server-foe host: with one, my weapon's swing is
//                                                            the attack and the foe is the frame
import { FONT_STACK } from './serifFonts.js';
import { t } from '../systems/textManager.js';
import { foeName } from '../scenes/serverFoesState.js';
import { ActionReason } from '../net/goGatewaySchema.js';

export const GO_WORLD_TYPES = { 2: 'foe', 3: 'door', 4: 'loot' };   // the stream's kinds an Interact press acts on (1 is a player, 5 a projectile)
export const GO_WORLD_REACH_M = 4.0;                                 // the server's widest reach (LootRange / UseRange); a foe needs AttackRange 3

/** What the receipt of one act says on the HUD, by status (net/goGateway.js ACTION_STATUS). */
export const GO_WORLD_RECEIPT_TEXT = Object.freeze({
  APPLIED: { door: 'The door moves.', foe: 'You strike.', loot: 'Taken.' },
  REJECTED: { door: 'The door will not move.', foe: 'Your blow finds nothing.', loot: 'It is not there to take.' },
  NOT_ENABLED: 'The server is not taking actions yet.',
  RETRY: 'The server is busy; trying again.',
  UNKNOWN: 'No answer from the server.',
});

/** The actor's position in SERVER metres - the gateway keeps the anchor, the scene only passes its pose. `foes` false
 *  leaves the foes out (the swing is their attack). */
export function goWorldTargets(session, poseUnits, reachM = GO_WORLD_REACH_M, { foes = true } = {}) {
  if (!session?.worldEntities || !poseUnits) return [];
  return session.worldEntities
    .map((e) => {
      const d = Math.hypot(e.x - poseUnits.x, e.y - poseUnits.y, e.z - poseUnits.z);
      return { e, d, kind: GO_WORLD_TYPES[e.type] };
    })
    .filter((x) => x.kind && (foes || x.kind !== 'foe') && x.d <= reachM)
    .sort((a, b) => a.d - b.d);
}

/** The action one Interact press takes on the nearest target, or null when nothing is in reach. */
export function goWorldAction(session, poseUnits, weaponType = 0, { foes = true } = {}) {
  const [near] = goWorldTargets(session, poseUnits, GO_WORLD_REACH_M, { foes });
  if (!near) return null;
  const { e, kind } = near;
  if (kind === 'door') return { kind, id: e.id, label: `${e.open ? 'Close' : 'Open'} door${e.locked ? ' (locked)' : ''}`, go: () => session.sendUse(e.id, e.open ? 2 : 1) };
  if (kind === 'foe') return { kind, id: e.id, label: e.foeState === 4 ? 'A corpse' : `Strike (${e.foeHealth} hp)`, go: () => session.sendAttack(e.id, weaponType, 0) };
  if (kind === 'loot') return { kind, id: e.id, label: 'Pick up', go: () => session.sendLoot(e.id) };
  return null;
}

/** The HUD line a settled receipt earns. A pick-up the realm is holding says so, not that the pile is gone. */
export function goWorldReceiptText(kind, status, reason) {
  if (kind === 'loot' && status === 'REJECTED' && reason === ActionReason.WITHHELD) return t('net.go.loot.withheld', 'Picking up is held on this realm for now.');
  const text = GO_WORLD_RECEIPT_TEXT[status];
  return (text && typeof text === 'object' ? text[kind] : text) ?? GO_WORLD_RECEIPT_TEXT.UNKNOWN;
}

/** The target frame's rows for a server foe (the host's record), or null for none or a dead one: its name as every
 *  surface calls it, its level said, and its health and share of it as the stream last said them. */
export function goWorldFoeFrame(foe) {
  const e = foe?.entity;
  if (!e || foe.dead || !e.name) return null;
  const maxHealth = Math.max(1, e.maxHealth || e.health || 1);
  const health = Math.max(0, Math.min(maxHealth, e.health | 0));
  return {
    id: foe.id ?? e.serverFoe ?? null,
    name: foeName(e),
    level: e.level > 0 ? t('net.go.foe.level', 'Level {level}', { level: e.level }) : null,
    health, maxHealth, pct: Math.round((100 * health) / maxHealth),
  };
}

// The skin's mid-screen face (ui/enhanced/enhancedHudText.js `.hudmid`): the same stack, a little under the crosshair, so
// the prompt reads as the HUD's own line and never as a debug readout; the frame is the same line over a thin bar.
const CSS = `
#goWorldHud { position: absolute; left: 50%; transform: translateX(-50%); top: 58%; pointer-events: none; z-index: 30;
  font-family: ${FONT_STACK}; font-size: 20px; letter-spacing: 0.06em; color: #efe8d6; text-shadow: 0 1px 2px #000, 0 0 6px rgba(0,0,0,0.8);
  text-align: center; white-space: nowrap; -webkit-font-smoothing: none; }
#goWorldHud .key { display: inline-block; min-width: 1.2em; padding: 0 0.3em; margin-right: 0.4em; border: 1px solid #b7ab8a; border-radius: 3px;
  font-size: 14px; letter-spacing: 0.1em; color: #d8cfae; vertical-align: 0.1em; }
#goWorldHud .dim { font-size: 14px; color: #b7ab8a; letter-spacing: 0.08em; }
#goWorldHud .bar { width: 12em; height: 5px; margin: 0.25em auto 0; border: 1px solid #6b5f45; background: rgba(0,0,0,0.55); }
#goWorldHud .fill { height: 100%; background: #9c2a1c; }`;

/** Mounts the prompt on a parent element; call `update(poseUnits, weaponType)` each frame (cheap: one sort of ~n) and
 *  `press()` on an Interact edge: true when a server entity took the press (the ladder must not run E), false otherwise.
 *  `say(text)` is the scene's HUD line (systems/notify.js hudText); `keyLabel` is the bound Interact key's name;
 *  `foes` (or `attach(host)` later) the server-foe host whose foe the frame shows. */
export function mountGoWorldHud(session, { parent = document.body, say = () => {}, keyLabel = 'E', foes = null } = {}) {
  const el = document.createElement('div');
  el.id = 'goWorldHud';
  const style = document.createElement('style');
  style.textContent = CSS;
  el.append(style);
  const line = document.createElement('div');
  el.append(line);
  parent.append(el);
  let last = '', act = null, host = foes, frameRow = null;
  const span = (cls, text) => { const s = document.createElement('span'); if (cls) s.className = cls; s.textContent = text; return s; };
  const update = (poseUnits, weaponType = 0) => {
    const sf = host?.active?.() ? host : null;
    const here = session.serverPose ?? poseUnits;   // the server's metres: the session's own pose through its anchor, never the scene's units
    act = goWorldAction(session, here, weaponType, { foes: !sf });
    frameRow = sf ? goWorldFoeFrame(sf.target()) : null;
    const text = `${act ? `${act.kind}:${act.id}:${act.label}` : ''}|${frameRow ? `${frameRow.id}:${frameRow.name}:${frameRow.level}:${frameRow.health}/${frameRow.maxHealth}` : ''}`;
    if (text === last) return;
    last = text;
    line.replaceChildren();
    if (!act && !frameRow) { el.style.display = 'none'; return; }
    el.style.display = '';
    if (frameRow) {
      const who = document.createElement('div');
      who.append(span('', frameRow.name));
      if (frameRow.level) who.append(span('dim', `  ${frameRow.level}`));
      const bar = document.createElement('div'); bar.className = 'bar';
      const fill = document.createElement('div'); fill.className = 'fill'; fill.style.width = `${frameRow.pct}%`;
      bar.append(fill);
      line.append(who, bar);
    }
    if (act) {
      const row = document.createElement('div');
      row.append(span('key', keyLabel), span('', act.label));
      if (session.actionsEnabled === false) row.append(span('dim', '  (not taken yet)'));
      line.append(row);
    }
  };
  const press = () => {
    if (!act) return false;
    const { kind } = act;
    Promise.resolve(act.go()).then((r) => { say(goWorldReceiptText(kind, r?.status, r?.reason)); }).catch(() => { say(GO_WORLD_RECEIPT_TEXT.UNKNOWN); });
    return true;
  };
  return { el, update, press, attach: (h) => { host = h; last = ''; }, action: () => act, frame: () => frameRow, unmount: () => el.remove() };
}
