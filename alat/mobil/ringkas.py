"""Mengecilkan GLB mobil: warna titik 16 bit menjadi 8 bit (sah di glTF inti, tanpa ekstensi). Jalankan setelah mobil.py.

Pakai: python alat/mobil/ringkas.py aset/mobil/mobil-diam.glb aset/mobil/mobil-jauh.glb
"""
import json
import struct
import sys
from pathlib import Path


def ringkas(p: Path) -> tuple[int, int]:
    b = p.read_bytes()
    n = struct.unpack("<I", b[12:16])[0]
    j, isi = json.loads(b[20:20 + n]), b[28 + n:]
    warna = {a for m in j["meshes"] for q in m["primitives"] for k, a in q["attributes"].items() if k.startswith("COLOR_")}
    baru = bytearray()
    pemakai: dict[int, list[int]] = {}
    for i, a in enumerate(j["accessors"]):
        pemakai.setdefault(a["bufferView"], []).append(i)
    for v, bv in enumerate(j["bufferViews"]):
        d = isi[bv.get("byteOffset", 0):bv.get("byteOffset", 0) + bv["byteLength"]]
        A = [j["accessors"][i] for i in pemakai.get(v, [])]
        if A and all(i in warna for i in pemakai[v]) and all(a["componentType"] == 5123 for a in A) and "byteStride" not in bv:
            assert len(A) == 1 and not A[0].get("byteOffset")
            d = bytes((x * 255 + 32767) // 65535 for x in struct.unpack(f"<{len(d) // 2}H", d))
            A[0]["componentType"] = 5121
            A[0].pop("min", None), A[0].pop("max", None)
        while len(baru) % 4:
            baru.append(0)
        bv["byteOffset"], bv["byteLength"] = len(baru), len(d)
        baru += d
    while len(baru) % 4:
        baru.append(0)
    j["buffers"][0]["byteLength"] = len(baru)
    t = json.dumps(j, separators=(",", ":")).encode()
    t += b" " * (-len(t) % 4)
    p.write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(t) + len(baru)) + struct.pack("<I4s", len(t), b"JSON") + t + struct.pack("<I4s", len(baru), b"BIN\0") + baru)
    return len(b), p.stat().st_size


for f in sys.argv[1:]:
    print(f, *ringkas(Path(f)))
