/** Jejak GPS dan telemetri asli dari OpenF1, untuk replay dan untuk mengukur ketepatan taksiran. */
import type { LokasiOF1, TelemetriOF1 } from './sumber/openf1.ts';

/** OpenF1 memberi posisi dalam sepersepuluh meter. */
const KE_METER = 0.1;
/** Lubang lebih panjang dari ini tidak dijembatani: posisi dinyatakan tidak ada. */
const LUBANG_MAKS = 3000;

export interface Titik { x: number; y: number; z: number }
export interface Telemetri { kecepatan: number; gigi: number; gas: number; rem: number; rpm: number }

/** Deret waktu ringkas: satu larik waktu dan beberapa saluran, urut dan tanpa waktu kembar. */
class Deret {
  readonly t: Float64Array;
  readonly v: Float32Array[];
  constructor(baris: [number, ...number[]][], saluran: number) {
    baris.sort((a, b) => a[0] - b[0]);
    const unik = baris.filter((b, i) => i === 0 || b[0] !== baris[i - 1]![0]);
    this.t = Float64Array.from(unik, (b) => b[0]);
    this.v = Array.from({ length: saluran }, (_, k) => Float32Array.from(unik, (b) => b[k + 1]!));
  }
  static dari(t: Float64Array, v: Float32Array[]): Deret { const d = Object.create(Deret.prototype) as { t: Float64Array; v: Float32Array[] }; d.t = t; d.v = v; return d as Deret; }
  /** Indeks terakhir dengan waktu <= t, atau -1. */
  cari(t: number): number {
    let a = 0, b = this.t.length;
    while (a < b) { const m = (a + b) >> 1; if (this.t[m]! <= t) a = m + 1; else b = m; }
    return a - 1;
  }
}

/**
 * Bentuk ringkas untuk dikirim ke layar: panjang kepala, kepala JSON, lalu selisih waktu (Uint32, milidetik) dan nilai (Int16, dikali skala).
 * Sekitar seperlima belas ukuran JSON aslinya. Ketelitian GPS tetap 0,1 m.
 */
interface Kepala { mobil: { m: string; n: number; t0: number; skala: number[] }[] }
function kemas(d: Map<string, Deret>, terkecil: number): Uint8Array {
  const isi = [...d].filter(([, x]) => x.t.length), kepala: Kepala = { mobil: isi.map(([m, x]) => ({ m, n: x.t.length, t0: x.t[0]!, skala: x.v.map((v) => { let maks = 0; for (const y of v) maks = Math.max(maks, Math.abs(y)); return Math.max(terkecil, maks / 32_000); }) })) };
  let teks = JSON.stringify(kepala); while (teks.length % 4) teks += ' '; // isinya hanya ASCII
  const k = Uint8Array.from(teks, (c) => c.charCodeAt(0)), n = isi.reduce((a, [, x]) => a + x.t.length, 0), saluran = isi[0]?.[1].v.length ?? 0, h = new Uint8Array(4 + k.length + n * 4 + n * saluran * 2), p = new DataView(h.buffer);
  p.setUint32(0, k.length, true); h.set(k, 4); let di = 4 + k.length;
  for (const [, x] of isi) for (const t of x.t) { p.setUint32(di, t - x.t[0]!, true); di += 4; }
  isi.forEach(([, x], i) => x.v.forEach((v, j) => { const s = kepala.mobil[i]!.skala[j]!; for (const y of v) { p.setInt16(di, Math.round(y / s), true); di += 2; } }));
  return h;
}
function bongkar(b: ArrayBuffer): Map<string, Deret> {
  const p = new DataView(b), l = p.getUint32(0, true), { mobil } = JSON.parse(Array.from(new Uint8Array(b, 4, l), (c) => String.fromCharCode(c)).join('')) as Kepala, hasil = new Map<string, Deret>(); let di = 4 + l;
  const waktu = mobil.map(({ n, t0 }) => { const t = new Float64Array(n); for (let i = 0; i < n; i++, di += 4) t[i] = t0 + p.getUint32(di, true); return t; });
  mobil.forEach(({ m, n, skala }, k) => hasil.set(m, Deret.dari(waktu[k]!, skala.map((s) => { const v = new Float32Array(n); for (let i = 0; i < n; i++, di += 2) v[i] = p.getInt16(di, true) * s; return v; }))));
  return hasil;
}

function kelompok<T extends { driver_number: number }>(potongan: Iterable<readonly T[]>, baca: (r: T) => [number, ...number[]] | null) {
  const per = new Map<string, [number, ...number[]][]>();
  for (const p of potongan) for (const r of p) {
    const b = baca(r);
    if (!b) continue;
    const k = String(r.driver_number);
    let l = per.get(k);
    if (!l) per.set(k, (l = []));
    l.push(b);
  }
  return per;
}

export class JejakGps {
  #d = new Map<string, Deret>();
  static buka(b: ArrayBuffer): JejakGps { const j = new JejakGps([]); j.#d = bongkar(b); return j; }
  kemas(): Uint8Array { return kemas(this.#d, KE_METER); }
  constructor(potongan: Iterable<readonly LokasiOF1[]>) {
    const per = kelompok(potongan, (r) => {
      const { x, y, z } = r;
      if (x == null || y == null || (x === 0 && y === 0)) return null; // (0,0) berarti belum ada sinyal
      return [Date.parse(r.date), x * KE_METER, y * KE_METER, (z ?? 0) * KE_METER];
    });
    for (const [m, b] of per) this.#d.set(m, new Deret(b, 3));
  }
  get mobil(): string[] { return [...this.#d.keys()]; }
  jumlah(m: string): number { return this.#d.get(m)?.t.length ?? 0; }
  titik(m: string, t: number): Titik | null {
    const d = this.#d.get(m);
    if (!d) return null;
    const i = d.cari(t);
    if (i < 0) return null;
    const [x, y, z] = d.v as [Float32Array, Float32Array, Float32Array];
    const t0 = d.t[i]!;
    if (t0 === t) return { x: x[i]!, y: y[i]!, z: z[i]! };
    const t1 = d.t[i + 1];
    if (t1 === undefined || t1 - t0 > LUBANG_MAKS) return null;
    const f = (t - t0) / (t1 - t0);
    const c = (a: Float32Array) => a[i]! + (a[i + 1]! - a[i]!) * f;
    return { x: c(x), y: c(y), z: c(z) };
  }
  /** Semua titik asli pada rentang waktu, untuk membangun bentuk lintasan. */
  potongan(m: string, dari: number, sampai: number): (Titik & { t: number })[] {
    const d = this.#d.get(m);
    if (!d) return [];
    const hasil = [];
    for (let i = d.cari(dari - 0.5) + 1; i < d.t.length && d.t[i]! <= sampai; i++) {
      hasil.push({ t: d.t[i]!, x: d.v[0]![i]!, y: d.v[1]![i]!, z: d.v[2]![i]! });
    }
    return hasil;
  }
}

export class JejakTelemetri {
  #d = new Map<string, Deret>();
  static buka(b: ArrayBuffer): JejakTelemetri { const j = new JejakTelemetri([]); j.#d = bongkar(b); return j; }
  kemas(): Uint8Array { return kemas(this.#d, 1); }
  constructor(potongan: Iterable<readonly TelemetriOF1[]>) {
    const per = kelompok(potongan, (r) => [Date.parse(r.date), r.speed ?? 0, r.n_gear ?? 0, r.throttle ?? 0, r.brake ?? 0, r.rpm ?? 0]);
    for (const [m, b] of per) this.#d.set(m, new Deret(b, 5));
  }
  get mobil(): string[] { return [...this.#d.keys()]; }
  pada(m: string, t: number): Telemetri | null {
    const d = this.#d.get(m);
    const i = d ? d.cari(t) : -1;
    if (!d || i < 0 || t - d.t[i]! > LUBANG_MAKS) return null;
    const [a, b, c, e, f] = d.v.map((v) => v[i]!) as [number, number, number, number, number];
    return { kecepatan: a, gigi: b, gas: c, rem: e, rpm: f };
  }
}
