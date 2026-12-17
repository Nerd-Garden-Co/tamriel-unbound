// Off-mesh links (the twin of tuo-characters nav/links.rs): a jump a route may take between two polys the mesh
// does not join (a teleporter's pad to its landing, a lift's rest to its stop), priced by a cost so a walk is
// preferred where one exists.

export const LINK_KIND = Object.freeze({ teleporter: 1, lift: 2 });
export const LINK_COST_TELEPORTER_M = 6;
export const LINK_COST_LIFT_M = 8;
/** An end that lands on no poly under it is snapped to the nearest poly centroid this far off, in the plane and up. */
export const LINK_SNAP_M = 1.5;
export const LINK_SNAP_Y_M = 1;

export function linkCostM(kind) {
  if (kind === LINK_KIND.teleporter) return LINK_COST_TELEPORTER_M;
  if (kind === LINK_KIND.lift) return LINK_COST_LIFT_M;
  return 0;
}

// The poly an end stands on: the located poly, else the nearest centroid within the snap.
function endPoly(chf, locate, p) {
  const pi = locate(chf, p[0], p[2], p[1]);
  if (pi >= 0) return pi;
  const { cs, xmin, zmin, mesh } = chf;
  let best = -1, bestD = Infinity;
  mesh.polys.forEach((poly, i) => {
    const n = poly.verts.length;
    let x = 0, z = 0, y = 0;
    for (const v of poly.verts) { x += mesh.verts[v].x; z += mesh.verts[v].z; y += mesh.verts[v].y; }
    x = xmin + x / n * cs; z = zmin + z / n * cs; y /= n;
    if (Math.abs(y - p[1]) > LINK_SNAP_Y_M) return;
    const d = Math.hypot(x - p[0], z - p[2]);
    if (d <= LINK_SNAP_M && d < bestD) { bestD = d; best = i; }
  });
  return best;
}

/** The cell an end was asked at: the shipped form holds the two cells, so the two bakes agree to the bit, and
 *  each end stands at its cell's centre on its own poly's level at the query. */
function cellOf(chf, p) {
  return [Math.floor((p[0] - chf.xmin) / chf.cs), Math.floor((p[2] - chf.zmin) / chf.cs)];
}

/** Lay the asked links ({ a, b, kind }) on the mesh in the asked direction; an end off the mesh drops its link. */
export function attachLinks(chf, locate, asks) {
  const out = [];
  for (const ask of asks ?? []) {
    const from = endPoly(chf, locate, ask.a), to = endPoly(chf, locate, ask.b);
    if (from < 0 || to < 0 || from === to) continue;
    out.push({ from, to, a: cellOf(chf, ask.a), b: cellOf(chf, ask.b), kind: ask.kind, costM: linkCostM(ask.kind) });
  }
  if (chf.mesh) { chf.mesh.links = out; chf.mesh.linkFrom = null; }
}

/** Per poly, the links leaving it (built on first query, as the centroids are). */
export function linksFrom(mesh) {
  if (!mesh.linkFrom) {
    const by = mesh.polys.map(() => []);
    (mesh.links ?? []).forEach((l, li) => { if (l.from < by.length) by[l.from].push(li); });
    mesh.linkFrom = by;
  }
  return mesh.linkFrom;
}
