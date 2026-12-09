#!/usr/bin/env python3
"""MB-L4 (MODS-PLAN row 41): Monster University's constant tables out of its DLL.

    python3 tools/monsterUniversityTables.py \
        vendor/monster-university/Monster-University.dll \
        vendor/monster-university/il/Monster-University.il.txt \
        > vendor/monster-university/tables.json

C# compiles a constant array to `ldtoken <PrivateImplementationDetails>::<SHA1>`
plus `RuntimeHelpers::InitializeArray`, so `tools/ilDump.py` can print only the
blob's NAME. This pairs each name with the key it is added under (the `ldc.i4`
before the `newarr`) and reads the numbers themselves out of the image's
FieldRVA data (`tools/ilFieldData.py`). The three tables it recovers are the
mod's whole data half: the eighteen class stat rows, the per-enemy sense rows
and the armour slots the noise law walks.
"""
import json
import re
import sys

sys.path.insert(0, __file__.rsplit('/', 1)[0])
from ilFieldData import KINDS, blobs  # noqa: E402

METHOD = re.compile(r'^---- (\S+?)::(\S+?) rva=')
LDC = re.compile(r'^\s+IL_[0-9a-f]+: ldc\.i4(?:\.s|\.(\d))?\s*(-?\d+)?\s*$')
NEWARR = re.compile(r'^\s+IL_[0-9a-f]+: newarr\s+typeref:(?:System\.)?([\w.]+)')
LDTOKEN = re.compile(r'^\s+IL_[0-9a-f]+: ldtoken\s+<PrivateImplementationDetails>::(\w+)')
# an enum array (EquipSlots) is Int32-wide in the image, as every other unnamed element is.
ELEMENT = {'Int32': 'i4', 'Single': 'r4', 'Byte': 'u1', 'Int16': 'i2'}


def ldc_value(line):
    m = LDC.match(line)
    if not m:
        return None
    return int(m.group(1)) if m.group(1) is not None else (int(m.group(2)) if m.group(2) is not None else None)


def arrays_in(il_lines, type_name, method_name):
    """(key, blob name, length, element kind) for every InitializeArray in one method."""
    out, inside, consts, pending = [], False, [], None
    for line in il_lines:
        m = METHOD.match(line)
        if m:
            inside = m.group(1) == type_name and m.group(2) == method_name
            consts, pending = [], None
            continue
        if not inside:
            continue
        v = ldc_value(line)
        if v is not None:
            consts.append(v)
            continue
        m = NEWARR.match(line)
        if m:
            # ... ldc(key) ldc(length) newarr -> the length is the last constant.
            length = consts[-1] if consts else None
            key = consts[-2] if len(consts) > 1 else None
            pending = (key, length, ELEMENT.get(m.group(1), 'i4'))
            consts = []
            continue
        m = LDTOKEN.match(line)
        if m and pending:
            out.append((pending[0], m.group(1), pending[1], pending[2]))
            pending = None
    return out


def read(found, name, length, kind):
    import struct
    fmt, width = KINDS[kind]
    rva, data = found[name]
    vals = [struct.unpack_from(fmt, data, i * width)[0] for i in range(length)]
    return [round(v, 6) if isinstance(v, float) else v for v in vals]


def main(dll, il_path):
    found = blobs(dll)
    il = open(il_path, encoding='utf-8', errors='replace').read().splitlines()
    out = {}
    rows = arrays_in(il, 'Stats', '.cctor')
    out['classStats'] = {str(k): read(found, n, ln, kd) for k, n, ln, kd in rows}
    rows = arrays_in(il, 'EnemySensesEnhancement', '.ctor')
    out['enemySenseValues'] = {str(k): read(found, n, ln, kd) for k, n, ln, kd in rows}
    rows = arrays_in(il, 'EnemySensesEnhancement', '.cctor')
    # armorSlots is a bare array, not keyed: its "key" is whatever preceded it.
    out['armorSlots'] = read(found, rows[0][1], rows[0][2], 'i4') if rows else []
    json.dump(out, sys.stdout, indent=2, sort_keys=False)
    sys.stdout.write('\n')


if __name__ == '__main__':
    if len(sys.argv) < 3:
        print(__doc__, file=sys.stderr)
        raise SystemExit(2)
    main(sys.argv[1], sys.argv[2])
