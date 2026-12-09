// A pixel's nature crossed the worker boundary as thousands of small objects, and the main thread paid for their
// structured-clone deserialisation in one unsliced task. Typed arrays cross by transfer and cost nothing to receive.
// Float64 keeps every coordinate bit-exact, so a packed layout lays out exactly as the object list did.

const NO_ARCHIVE = 0;

export function packNatureFlats(list) {
  const n = list.length;
  const record = new Uint8Array(n), x = new Float64Array(n), y = new Float64Array(n), z = new Float64Array(n);
  let archive = null, wood = null;
  for (let i = 0; i < n; i++) {
    const f = list[i];
    record[i] = f.record; x[i] = f.x; y[i] = f.y; z[i] = f.z;
    if (f.archive != null) (archive ??= new Uint16Array(n))[i] = f.archive;
    if (f.wood !== undefined) (wood ??= new Float64Array(n).fill(NaN))[i] = f.wood;
  }
  return { packed: 1, count: n, record, x, y, z, archive, wood };
}

export const isPackedNature = (p) => !!p && p.packed === 1 && p.record instanceof Uint8Array;

export function natureFlatBuffers(p) {
  const out = [p.record.buffer, p.x.buffer, p.y.buffer, p.z.buffer];
  if (p.archive) out.push(p.archive.buffer);
  if (p.wood) out.push(p.wood.buffer);
  return out;
}

export function unpackNatureFlats(p) {
  const out = [];
  for (let i = 0; i < p.record.length; i++) {
    const f = { record: p.record[i], x: p.x[i], y: p.y[i], z: p.z[i] };
    if (p.wood && !Number.isNaN(p.wood[i])) f.wood = p.wood[i];
    if (p.archive && p.archive[i] !== NO_ARCHIVE) f.archive = p.archive[i];
    out.push(f);
  }
  return out;
}

// One reused cursor: the build reads each flat's fields and keeps copies of them, never the flat itself, so a
// layout of thousands of flats allocates nothing on the main thread. `count` is the layout's size even when a
// cache hit sends the flats no longer (they are replayed from the record's memo instead).
export function natureView(p) {
  if (!isPackedNature(p)) return p;
  const n = p.record.length;
  return {
    length: p.count,
    map(fn) {
      const out = new Array(n), it = this[Symbol.iterator]();
      for (let i = 0; i < n; i++) out[i] = fn(it.next().value, i);
      return out;
    },
    [Symbol.iterator]() {
      const f = { record: 0, x: 0, y: 0, z: 0, archive: undefined, wood: undefined };
      const step = { value: f, done: false };
      let i = 0;
      return {
        next() {
          if (i >= n) return { value: undefined, done: true };
          f.record = p.record[i]; f.x = p.x[i]; f.y = p.y[i]; f.z = p.z[i];
          f.archive = p.archive && p.archive[i] !== NO_ARCHIVE ? p.archive[i] : undefined;
          f.wood = p.wood && !Number.isNaN(p.wood[i]) ? p.wood[i] : undefined;
          i++;
          return step;
        },
        [Symbol.iterator]() { return this; },
      };
    },
  };
}
