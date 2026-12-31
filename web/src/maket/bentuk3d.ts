/** Geometri lintasan dan medan di sekitarnya. Bingkai adegan: x = timur GPS, y = atas, z = -utara GPS, meter, berpusat di sirkuit. */
import * as THREE from 'three';
import { contours } from 'd3-contour';
import { elevasi, pembesaran, selangKontur } from '../../../inti/elevasi.ts';
import type { Lintasan } from '../../../inti/lintasan.ts';

export interface Ruang {
  l: Lintasan; pusat: [number, number]; dasar: number;
  /** Separuh lebar dan tinggi kotak sirkuit, meter. */
  setengah: [number, number]; besar: number;
  /** Satuan adegan per meter ketinggian, sudah termasuk skala ruang. */
  tegak: number;
  /** Pembesaran ketinggian yang ditulis di layar. */
  besarTegak: number;
  ke(x: number, y: number, z: number, v?: THREE.Vector3): THREE.Vector3;
}

/** `asli`: tanpa pembesaran ketinggian. `tetap`: semua sirkuit dibuat sebesar ini, supaya satu bisa berubah menjadi yang lain di tempat. */
export function ruang(l: Lintasan, asli = false, tetap?: number): Ruang {
  const { x, y, z } = l.berkas, a = Math.min(...x), b = Math.max(...x), c = Math.min(...y), d = Math.max(...y), e = Math.min(...z), f = Math.max(...z);
  const pusat: [number, number] = [(a + b) / 2, (c + d) / 2], meter = Math.max(b - a, d - c), k = tetap ? tetap / meter : 1, besar = meter * k;
  const besarTegak = asli ? 1 : pembesaran(f - e, meter), tegak = besarTegak * k;
  return { l, pusat, dasar: e, setengah: [((b - a) / 2) * k, ((d - c) / 2) * k], besar, tegak, besarTegak,
    ke: (px, py, pz, v = new THREE.Vector3()) => v.set((px - pusat[0]) * k, (pz - e) * tegak, -(py - pusat[1]) * k) };
}

/** Separuh lebar jalan di maket, meter. Dibesarkan supaya terbaca pada skala sirkuit. */
export const lebarJalan = (r: Ruang) => r.besar * 0.0105;

/** Pita sepanjang garis: `kiri` dan `kanan` jarak dari garis tengah, meter. */
export function pita(r: Ruang, dari: number, sampai: number, kiri: number, kanan: number, naik: number, langkah = 5): THREE.BufferGeometry {
  const n = Math.max(2, Math.ceil((sampai - dari) / langkah)), pos: number[] = [], idx: number[] = [], jarak: number[] = [], v = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const s = dari + ((sampai - dari) * i) / n, p = r.l.titik(s), a = r.l.arah(s), nx = -Math.sin(a), ny = Math.cos(a); r.ke(p.x, p.y, p.z, v);
    for (const w of [kiri, kanan]) { pos.push(v.x + nx * w, v.y + naik, v.z - ny * w); jarak.push(s); }
    if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  return jadi(pos, idx, jarak);
}
export function pitaTitik(r: Ruang, x: number[], y: number[], z: number[], lebar: number, naik: number): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [], v = new THREE.Vector3();
  x.forEach((_, i) => {
    const a = Math.max(0, i - 1), b = Math.min(x.length - 1, i + 1), d = Math.hypot(x[b]! - x[a]!, y[b]! - y[a]!) || 1;
    const nx = -(y[b]! - y[a]!) / d, ny = (x[b]! - x[a]!) / d;
    r.ke(x[i]!, y[i]!, z[i]!, v); for (const w of [lebar / 2, -lebar / 2]) pos.push(v.x + nx * w, v.y + naik, v.z - ny * w);
    if (i < x.length - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  });
  return jadi(pos, idx);
}
function jadi(pos: number[], idx: number[], jarak?: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (jarak) g.setAttribute('jarak', new THREE.Float32BufferAttribute(jarak, 1));
  g.setIndex(idx); g.computeVertexNormals();
  // Lilitan bisa terbalik menurut arah jalan; permukaan selalu menghadap ke atas.
  const n = g.getAttribute('normal');
  if (n.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1]!, idx[i]!]; g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}

/** Bagian kerb: tempat garis cukup menikung. Sisi dalam tikungan. */
export function kerb(r: Ruang): { dari: number; sampai: number; sisi: 1 | -1 }[] {
  const h: { dari: number; sampai: number; sisi: 1 | -1 }[] = [], P = r.l.panjang;
  let kini: { dari: number; sampai: number; sisi: 1 | -1 } | null = null;
  for (let s = 0; s < P; s += 5) {
    const d = r.l.arah(s + 12) - r.l.arah(s - 12), k = Math.atan2(Math.sin(d), Math.cos(d)) / 24, sisi = k > 0 ? 1 : -1;
    if (Math.abs(k) > 1 / 160 && (!kini || kini.sisi === sisi)) { if (kini) kini.sampai = s + 5; else kini = { dari: s, sampai: s + 5, sisi }; }
    else if (kini) { if (kini.sampai - kini.dari > 20) h.push(kini); kini = null; }
  }
  if (kini) h.push(kini);
  return h;
}

/** Badan jalan: dua dinding tegak dari tepi jalan turun sejauh `dalam`, sehingga tanjakan terlihat dari samping. */
export function dinding(r: Ruang, setengah: number, naik: number, dalam: number, langkah = 8): THREE.BufferGeometry {
  const n = Math.ceil(r.l.panjang / langkah), pos: number[] = [], idx: number[] = [], v = new THREE.Vector3();
  for (const w of [setengah, -setengah]) {
    const awal = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const s = (i * r.l.panjang) / n, p = r.l.titik(s), a = r.l.arah(s);
      r.ke(p.x, p.y, p.z, v); v.x -= Math.sin(a) * w; v.z -= Math.cos(a) * w;
      pos.push(v.x, v.y + naik, v.z, v.x, Math.max(-1, v.y + naik - dalam), v.z);
      if (i < n) { const k = awal + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export interface Medan { n: number; ukuran: [number, number]; /** Meter di atas titik terendah, tanpa pembesaran. */ tinggi: Float32Array; di(x: number, z: number): number; dekat(x: number, z: number): number }
/** Medan taksiran: dekat lintasan mengikuti ketinggian GPS, menjauh melandai ke rata-rata. Bukan data topografi. */
export function medan(r: Ruang, n: number, tepi: number): Medan {
  const ukuran: [number, number] = [2 * r.setengah[0] + 2 * tepi, 2 * r.setengah[1] + 2 * tepi], tinggi = new Float32Array(n * n);
  const T: THREE.Vector3[] = [], { x, y, z } = r.l.berkas, k = Math.max(2, Math.round(x.length / 260));
  for (let i = 0; i < x.length; i += k) { const p = r.ke(x[i]!, y[i]!, z[i]!); p.y /= r.tegak; T.push(p); }
  const rata = T.reduce((s, p) => s + p.y, 0) / T.length;
  const dekat = (px: number, pz: number) => { let d = Infinity; for (const p of T) d = Math.min(d, (p.x - px) ** 2 + (p.z - pz) ** 2); return Math.sqrt(d); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const px = (i / (n - 1) - 0.5) * ukuran[0], pz = (j / (n - 1) - 0.5) * ukuran[1];
    let a = 0, w = 0, d0 = Infinity;
    for (const p of T) { const d = (p.x - px) ** 2 + (p.z - pz) ** 2, g = 1 / (d + 900) ** 1.6; a += g * p.y; w += g; if (d < d0) d0 = d; }
    const lepas = Math.min(1, Math.max(0, (Math.sqrt(d0) - 60) / (tepi * 2.2))), f = lepas * lepas * (3 - 2 * lepas);
    tinggi[j * n + i] = (a / w) * (1 - 0.45 * f) + rata * 0.45 * f;
  }
  const di = (px: number, pz: number) => {
    const u = Math.min(n - 1.001, Math.max(0, (px / ukuran[0] + 0.5) * (n - 1))), v = Math.min(n - 1.001, Math.max(0, (pz / ukuran[1] + 0.5) * (n - 1)));
    const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, t = (a: number, b: number) => tinggi[b * n + a]!;
    return (t(i, j) * (1 - f) + t(i + 1, j) * f) * (1 - g) + (t(i, j + 1) * (1 - f) + t(i + 1, j + 1) * f) * g;
  };
  return { n, ukuran, tinggi, di, dekat };
}

/** Medan yang dipotong menurut selang kontur. Dipakai lapis papan dan lensa, jadi dihitung sekali untuk tiap ruang. */
export interface MedanLapis { m: Medan; selang: number; /** Tebal satu lapis dalam satuan adegan. */ tebal: number; /** Per lapis: poligon, lalu cincin, lalu titik di kisi. */ cincin: number[][][][][]; ke(p: number[]): THREE.Vector2 }
const simpanLapis = new WeakMap<Ruang, MedanLapis>();
export function medanLapis(r: Ruang): MedanLapis {
  const ada = simpanLapis.get(r); if (ada) return ada;
  const selang = selangKontur(elevasi(r.l).beda), m = medan(r, 150, r.besar * 0.2), n = Math.max(1, Math.floor(Math.max(...m.tinggi) / selang) + 1), isi = Array.from(m.tinggi);
  const h: MedanLapis = { m, selang, tebal: selang * r.tegak, cincin: Array.from({ length: n }, (_, k) => contours().size([m.n, m.n]).thresholds([k ? k * selang : -1e6])(isi)[0]!.coordinates), ke: (p) => new THREE.Vector2(((p[0]! - 0.5) / (m.n - 1) - 0.5) * m.ukuran[0], -(((p[1]! - 0.5) / (m.n - 1) - 0.5) * m.ukuran[1])) };
  simpanLapis.set(r, h); return h;
}
