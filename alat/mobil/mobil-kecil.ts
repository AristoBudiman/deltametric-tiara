/**
 * Buat aset/mobil/mobil-kecil.glb (~2 ribu segitiga) dari mobil-jauh.glb, untuk 22 mobil sekaligus lewat instancing.
 * Satu mesh saja. Atribut _BAGIAN: 0 warna tetap, 1 cat tim, 2 pita kompon ban. Pakai: node alat/mobil/mobil-kecil.ts
 */
import { Document, NodeIO } from '@gltf-transform/core';
import { MeshoptSimplifier } from 'meshoptimizer';

/** Bagian segitiga yang disisakan tiap bahan, dan warnanya (linear). */
const JATAH: Record<string, [number, [number, number, number]]> = {
  Cat: [980, [1, 1, 1]], CatGelap: [130, [0.013, 0.016, 0.02]], Karbon: [430, [0.012, 0.013, 0.015]], Aksen: [60, [0.85, 0.87, 0.88]], Kokpit: [30, [0.01, 0.01, 0.01]],
};
await MeshoptSimplifier.ready;
const io = new NodeIO(), asal = await io.read('aset/mobil/mobil-jauh.glb');
const P: number[] = [], N: number[] = [], C: number[] = [], B: number[] = [], I: number[] = [];

/** Muka datar pada lipatan tajam, halus pada lengkungan: normal dirata-rata hanya dengan muka yang searah. */
function tambah(pos: number[][], muka: number[][], warna: number[], bagian: number): void {
  const n = muka.map(([a, b, c]) => {
    const [p, q, r] = [pos[a!]!, pos[b!]!, pos[c!]!], u = q.map((v, i) => v - p[i]!), w = r.map((v, i) => v - p[i]!);
    return [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!];
  });
  const satu = (v: number[]) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
  const di = new Map<number, number[]>();
  muka.forEach((m, i) => m.forEach((v) => di.set(v, [...(di.get(v) ?? []), i])));
  const kenal = new Map<string, number>();
  muka.forEach((m, i) => {
    const h = satu(n[i]!);
    for (const v of m) {
      const j = satu(di.get(v)!.filter((k) => { const g = satu(n[k]!); return g[0]! * h[0]! + g[1]! * h[1]! + g[2]! * h[2]! > 0.75; }).reduce((s, k) => s.map((x, a) => x + n[k]![a]!), [0, 0, 0]));
      const kunci = `${v}|${j.map((x) => x.toFixed(2))}`;
      let k = kenal.get(kunci);
      if (k === undefined) { kenal.set(kunci, (k = P.length / 3)); P.push(...pos[v]!); N.push(...j); C.push(...warna); B.push(bagian); }
      I.push(k);
    }
  });
}

const bodi = asal.getRoot().listNodes().find((n) => n.getName().startsWith('Bodi'))!, M = bodi.getWorldMatrix();
for (const p of bodi.getMesh()!.listPrimitives()) {
  const nama = p.getMaterial()!.getName(), [jatah, warna] = JATAH[nama]!;
  const a = p.getAttribute('POSITION')!, ix = p.getIndices()!, pos: number[][] = [], ke = new Map<string, number>(), peta: number[] = [];
  for (let i = 0; i < a.getCount(); i++) { // satukan titik kembar supaya penyederhana melihat permukaan yang menyambung
    const v = a.getElement(i, [0, 0, 0]), w = [0, 1, 2].map((r) => M[r]! * v[0]! + M[4 + r]! * v[1]! + M[8 + r]! * v[2]! + M[12 + r]!);
    const k = w.map((x) => Math.round(x * 400)).join();
    if (!ke.has(k)) { ke.set(k, pos.length); pos.push(w); }
    peta.push(ke.get(k)!);
  }
  const idx: number[] = [];
  for (let i = 0; i < ix.getCount(); i += 3) { const t = [0, 1, 2].map((k) => peta[ix.getScalar(i + k)]!); if (new Set(t).size === 3) idx.push(...t); }
  const datar = Float32Array.from(pos.flat());
  let [hasil] = MeshoptSimplifier.simplify(Uint32Array.from(idx), datar, 3, jatah * 3, 0.2, ['Prune']);
  if (hasil.length > jatah * 3 * 1.3) [hasil] = MeshoptSimplifier.simplifySloppy(hasil, datar, 3, null, jatah * 3, 0.2);
  const muka: number[][] = [];
  for (let i = 0; i < hasil.length; i += 3) muka.push([hasil[i]!, hasil[i + 1]!, hasil[i + 2]!]);
  console.log(nama, idx.length / 3, '->', muka.length);
  tambah(pos, muka, warna, nama === 'Cat' ? 1 : 0);
}

const RUAS = 14;
for (const r of asal.getRoot().listNodes().filter((n) => n.getName().startsWith('Roda_'))) {
  const [x, y, z] = r.getWorldTranslation(), depan = x > 0, R = 0.355, lebar = depan ? 0.15 : 0.19, luar = Math.sign(z);
  const cincin = (jari: number, dz: number) => Array.from({ length: RUAS }, (_, i) => { const a = (2 * Math.PI * i) / RUAS; return [x + jari * Math.cos(a), y + jari * Math.sin(a), z + dz * luar]; });
  const sabuk = (a: number[][], b: number[][], warna: number[], bagian: number) => {
    const muka = Array.from({ length: RUAS }, (_, i) => { const j = (i + 1) % RUAS, k = [[i, j, RUAS + j], [i, RUAS + j, RUAS + i]]; return luar > 0 ? k : k.map((m) => [...m].reverse()); }).flat();
    tambah([...a, ...b], muka, warna, bagian);
  };
  const karet = [0.012, 0.012, 0.013];
  sabuk(cincin(R, lebar), cincin(R, -lebar), karet, 0);
  sabuk(cincin(0.29, lebar), cincin(R, lebar), karet, 0);
  sabuk(cincin(0.235, lebar), cincin(0.29, lebar), [1, 1, 1], 2);
  const tutup = [...cincin(0.235, lebar), [x, y, z + (lebar - 0.05) * luar]];
  tambah(tutup, Array.from({ length: RUAS }, (_, i) => { const m = [i, (i + 1) % RUAS, RUAS]; return luar > 0 ? m : m.reverse(); }), [0.03, 0.035, 0.04], 0);
}

const d = new Document(), buf = d.createBuffer();
const at = (jenis: 'VEC3' | 'SCALAR', a: Float32Array | Uint16Array) => d.createAccessor().setType(jenis).setArray(a as Float32Array<ArrayBuffer>).setBuffer(buf);
const prim = d.createPrimitive().setIndices(at('SCALAR', Uint16Array.from(I))).setAttribute('POSITION', at('VEC3', Float32Array.from(P))).setAttribute('NORMAL', at('VEC3', Float32Array.from(N)))
  .setAttribute('COLOR_0', at('VEC3', Float32Array.from(C))).setAttribute('_BAGIAN', at('SCALAR', Float32Array.from(B))).setMaterial(d.createMaterial('Mobil').setRoughnessFactor(0.45).setMetallicFactor(0));
d.createScene().addChild(d.createNode('MobilKecil').setMesh(d.createMesh('MobilKecil').addPrimitive(prim)));
d.getRoot().getAsset().copyright = 'Berdasarkan "F1 2026 concept (polygon model)" oleh Qvist_designs, CC BY 4.0, disederhanakan';
await io.write('aset/mobil/mobil-kecil.glb', d);
console.log('segitiga', I.length / 3, 'titik', P.length / 3);
