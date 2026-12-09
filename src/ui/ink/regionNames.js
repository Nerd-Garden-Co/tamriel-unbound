// A province's name that has no clear room is dropped rather than drawn over another name; a name tries a line up or
// down and a step aside before it gives way to a mark, and the largest provinces are set first because they have
// the most room to give. A name may hang off the paper's edge only where its province's centre puts it, as before;
// a step never carries one off.
// A sheet that hands the part of its paper a player can see (`seen`, the whole paper if it hands only covers) and what
// stands over it (`covered`) gets no name off the one or under the other: a name there may also slide until it is
// clear, never so far that its province's centre leaves its letters or further than two lines, and otherwise gives way.
// A sheet may also hand `pale`, ground its ink reads poorly on bare: a name slides off it to the nearest clear place, and
// stands on it only where every clear place is on it.

export const REGION_NAME_STEPS = Object.freeze([[0, 0], [0, -1], [0, 1], [-2, 0], [2, 0], [0, -2], [0, 2]]);
export const REGION_NAME_LINE = 1.25;
export const REGION_NAME_GAP = 3;

export function regionNameBox(x, y, w, size, halo = 0) {
  const pad = halo + REGION_NAME_GAP / 2;
  const h = size * 0.8;
  return { x: x - w / 2 - pad, y: y - h / 2 - pad, w: w + 2 * pad, h: h + 2 * pad };
}

const meets = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const within = (a, r) => a.x >= r.x && a.y >= r.y && a.x + a.w <= r.x + r.w && a.y + a.h <= r.y + r.h;

function shifts(box, seen, covered) {
  const out = [];
  if (box.x < seen.x) out.push([seen.x - box.x, 0]);
  if (box.x + box.w > seen.x + seen.w) out.push([seen.x + seen.w - box.x - box.w, 0]);
  if (box.y < seen.y) out.push([0, seen.y - box.y]);
  if (box.y + box.h > seen.y + seen.h) out.push([0, seen.y + seen.h - box.y - box.h]);
  for (const c of covered) {
    if (!meets(box, c)) continue;
    out.push([c.x - box.x - box.w, 0], [c.x + c.w - box.x, 0], [0, c.y - box.y - box.h], [0, c.y + c.h - box.y]);
  }
  return out;
}

function slid(steps, it, w, size, seen, covered) {
  const out = [];
  for (const c of steps) {
    for (const [dx, dy] of shifts(c.box, seen, covered)) {
      const x = c.x + dx, y = c.y + dy;
      if (Math.abs(x - it.x) > w / 2 || Math.abs(y - it.y) > 2 * size * REGION_NAME_LINE) continue;
      out.push({ x, y, box: { ...c.box, x: c.box.x + dx, y: c.box.y + dy } });
    }
  }
  return out.sort((a, b) => Math.hypot(a.x - it.x, a.y - it.y) - Math.hypot(b.x - it.x, b.y - it.y));
}

export function placeRegionNames(items, { paperW, paperH, size, halo = 0, measure, avoid = [], pale = [], seen = null, covered = [] }) {
  const placed = [];
  const room = seen ?? (covered.length ? { x: 0, y: 0, w: paperW, h: paperH } : null);
  const order = [...items].sort((a, b) => (b.n - a.n) || (a.y - b.y) || (a.x - b.x));
  for (const it of order) {
    const measured = measure(it.text);
    const w = Number.isFinite(measured) ? Number(measured) : it.text.length * size * 0.6;
    const steps = REGION_NAME_STEPS.map(([dx, dy]) => {
      const x = it.x + dx * size, y = it.y + dy * size * REGION_NAME_LINE;
      return { x, y, box: regionNameBox(x, y, w, size, halo) };
    });
    let cands = steps.filter((c, i) => (i === 0
      ? c.box.x + c.box.w > 0 && c.box.x < paperW && c.box.y + c.box.h > 0 && c.box.y < paperH
      : c.box.x >= 0 && c.box.x + c.box.w <= paperW && c.box.y >= 0 && c.box.y + c.box.h <= paperH));
    if (room) cands = [...cands, ...slid(steps, it, w, size, room, [...covered, ...pale])].filter((c) => within(c.box, room) && !covered.some((b) => meets(c.box, b)));
    cands = [...cands.filter((c) => !pale.some((b) => meets(c.box, b))), ...cands.filter((c) => pale.some((b) => meets(c.box, b)))];
    const free = cands.filter((c) => !placed.some((p) => meets(c.box, p.box)));
    const pick = free.find((c) => !avoid.some((b) => meets(c.box, b))) ?? free[0];
    if (pick) placed.push({ text: it.text, x: pick.x, y: pick.y, box: pick.box });
  }
  return placed;
}
