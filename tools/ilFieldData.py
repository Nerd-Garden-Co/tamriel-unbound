#!/usr/bin/env python3
"""MU-IL: dump a .NET assembly's static field data (the FieldRVA table).

    pip install dnfile
    python3 tools/ilFieldData.py "vendor/monster-university/Monster-University.dll" \
        758233CB7B9A5924EA7E6D6EF1CFE7BA2CF4A774:8:i4

`ldtoken <PrivateImplementationDetails>::<NAME>` + `RuntimeHelpers::InitializeArray`
is how C# initialises a constant array, and `tools/ilDump.py` can only print the
token's NAME - the numbers themselves live in the image at the field's RVA. Each
trailing argument is `NAME[:COUNT[:KIND]]` (KIND one of i4 i2 i1 u1 r4, default
i4; COUNT default: the whole blob). With no field named, every FieldRVA row is
listed with its size so the names can be read off an IL dump.

Prints `NAME = [v, v, ...]` so a port can paste the row and cite the field.
"""
import struct
import sys

import dnfile

KINDS = {'i4': ('<i', 4), 'u4': ('<I', 4), 'i2': ('<h', 2), 'u2': ('<H', 2),
         'i1': ('<b', 1), 'u1': ('<B', 1), 'r4': ('<f', 4), 'r8': ('<d', 8)}


def blobs(path):
    """name -> (rva, bytes) for every static field with data in the image."""
    pe = dnfile.dnPE(path)
    rows = pe.net.mdtables.FieldRva.rows
    fields = pe.net.mdtables.Field.rows
    # A field's blob runs to the next RVA; the last to the end of its section.
    ordered = sorted(rows, key=lambda r: r.Rva)
    out = {}
    for i, r in enumerate(ordered):
        name = fields[r.Field.row_index - 1].Name
        end = ordered[i + 1].Rva if i + 1 < len(ordered) else None
        size = (end - r.Rva) if end else 64
        try:
            data = pe.get_data(r.Rva, size)
        except Exception:
            continue
        out[str(name)] = (r.Rva, bytes(data))
    return out


def main(path, wants):
    found = blobs(path)
    if not wants:
        for name, (rva, data) in sorted(found.items(), key=lambda kv: kv[1][0]):
            print(f'{name} rva=0x{rva:x} bytes<={len(data)}')
        return
    for want in wants:
        parts = want.split(':')
        name = parts[0]
        count = int(parts[1]) if len(parts) > 1 and parts[1] else None
        kind = parts[2] if len(parts) > 2 else 'i4'
        fmt, width = KINDS[kind]
        if name not in found:
            print(f'{name} = NOT FOUND', file=sys.stderr)
            continue
        rva, data = found[name]
        n = count if count is not None else len(data) // width
        vals = [struct.unpack_from(fmt, data, i * width)[0] for i in range(n)]
        print(f'{name} = {vals}')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        print(__doc__, file=sys.stderr)
        raise SystemExit(2)
    main(sys.argv[1], sys.argv[2:])
