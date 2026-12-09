// @ts-check
// MB-L3e: THE LOCKPICK PLATE - the page over lockpickHost.js's `open` and `tumblers` acts [LockpickWindow]: the
// dim over the world, the mod's own panel, the plate with its four lanes, a falling tumbler in each live lane,
// the dim overlay on a lane that has nothing to catch, the keyhole filling as the picks land, and the shade the
// player's own light draws over the plate. Every box is DFU's 320x200 units, panel-relative as the mod lays them.
// Pure: a model in, a node out. The presses are `penwick:lockpick:<lane>` and `penwick:lockpick:close`.
import { el, actButton, picture, rect, alpha, penwickAction, u } from './penwickDom.js';

/** A tumbler's width [AdjustTumbler: `new Vector2(5f, h)`]; its height is the lane's, which the model carries. */
export const TUMBLER_WIDTH = 5;

/**
 * @typedef {{ x: number, y: number, h: number, live: boolean }} LaneRow
 * @typedef {{ layout: any, tumblerX: number[], lockValue: number, max: number, count: number,
 *   lanes: (LaneRow|null)[], overlays: boolean[], progress: number, keyholeFill: number,
 *   lightingAlpha: number|null }} LockpickModel
 */

/** @param {LockpickModel} m */
export function lockpickPlateNode(m) {
  const L = m.layout;
  const shell = el('div', 'dlg-shell pk-shell');
  shell.setAttribute('data-action', penwickAction('lockpick', 'close'));
  const dim = el('div', 'pk-dim');
  dim.setAttribute('data-alpha', String(L.backdropAlpha));
  rect(dim, [0, 0, L.window[0], L.window[1]]);
  shell.append(dim);

  const win = el('section', 'dlg-win px-win pk-win');
  win.setAttribute('role', 'group');
  win.setAttribute('data-lock', String(m.lockValue));
  win.setAttribute('data-picks', `${m.count}/${m.max}`);
  rect(win, [0, 0, L.panel.size[0], L.panel.size[1]]);
  win.append(picture('pk-panel', L.panel.texture, [0, 0, L.panel.size[0], L.panel.size[1]]));

  const plate = el('div', 'pk-plate');
  rect(plate, [L.plate.pos[0], L.plate.pos[1], L.plate.size[0], L.plate.size[1]]);
  plate.append(picture('pk-plate-face', L.plate.texture, [0, 0, L.plate.size[0], L.plate.size[1]]));
  m.lanes.forEach((t, i) => {
    if (!t) return;
    const tum = picture(`pk-tumbler${t.live ? ' live' : ''}`, L.tumbler.texture, [t.x, t.y, TUMBLER_WIDTH, t.h]);
    tum.setAttribute('data-lane', String(i));
    plate.append(tum);
  });
  win.append(plate);

  const keyhole = el('div', 'pk-keyhole');
  rect(keyhole, [L.keyhole.pos[0], L.keyhole.pos[1], L.keyhole.size[0], L.keyhole.size[1]]);
  const fill = el('div', 'pk-keyhole-fill');
  fill.setAttribute('data-tint', L.keyhole.progressColor.map((v) => Math.round(v * 255)).join(','));
  fill.setAttribute('data-progress', String(u(m.progress)));
  rect(fill, [0, L.keyhole.size[1] - m.keyholeFill, L.keyhole.size[0], m.keyholeFill]);
  keyhole.append(fill);
  win.append(keyhole, picture('pk-keyhole-plate', L.keyholePlate.texture, [L.keyholePlate.pos[0], L.keyholePlate.pos[1], L.keyholePlate.size[0], L.keyholePlate.size[1]]));

  // A lane with nothing live to catch wears the overlay; its press is still the lane's, so the early key still fails.
  m.overlays.forEach((on, i) => {
    const b = actButton('pk-lane', '', { action: penwickAction('lockpick', String(i)) });
    b.setAttribute('data-lane', String(i));
    b.setAttribute('aria-label', `lane ${i + 1}`);
    if (on) {
      b.className = 'act pk-lane dim';
      b.setAttribute('data-alpha', String(L.dimAlpha));
    }
    rect(b, [L.overlay.x0 + i * L.overlay.dx, L.overlay.y, L.overlay.size[0], L.overlay.size[1]]);
    win.append(b);
  });

  if (m.lightingAlpha != null) {
    const shade = el('div', 'pk-shade');
    shade.setAttribute('data-alpha', alpha(m.lightingAlpha));
    rect(shade, [L.plate.pos[0], L.plate.pos[1], L.plate.size[0], L.plate.size[1]]);
    win.append(shade);
  }
  shell.append(win);
  return shell;
}

/**
 * The peep's eye-piece over the camera the host placed [DirtyTricks::PeepDoor]: the mod's own slit or hole mask.
 * @param {{ texture: string, window: number[] }} m
 */
export function peepMaskNode(m) {
  const shell = el('div', 'dlg-shell pk-peep');
  shell.setAttribute('data-action', penwickAction('peep', 'end'));
  shell.append(picture('pk-peep-mask', m.texture, [0, 0, m.window[0], m.window[1]]));
  return shell;
}
