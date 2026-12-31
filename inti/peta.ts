/** Bentuk sirkuit dari peta 2D terbuka: untuk mencari arah utara, dan sebagai cadangan bila belum ada GPS. */
import { Lintasan, type BerkasSirkuit } from './lintasan.ts';

export type LonLat = [number, number];

/** Meter ke timur dan utara dari titik pertama. */
export function keMeter(k: readonly (readonly number[])[]): [number, number][] {
  const [lon0, lat0] = k[0]! as LonLat, r = 6_371_008.8, d = Math.PI / 180, c = Math.cos(lat0 * d);
  const p = k.map(([lon, lat]): [number, number] => [(lon! - lon0) * d * r * c, (lat! - lat0) * d * r]);
  const a = p[0]!, z = p.at(-1)!;
  if (Math.hypot(a[0] - z[0], a[1] - z[1]) < 1) p.pop();
  return p;
}

function bagiRata(p: [number, number][], n: number): { titik: [number, number][]; panjang: number } {
  const q = [...p, p[0]!], k = [0];
  for (let i = 1; i < q.length; i++) k.push(k[i - 1]! + Math.hypot(q[i]![0] - q[i - 1]![0], q[i]![1] - q[i - 1]![1]));
  const panjang = k.at(-1)!;
  let j = 0;
  return { panjang, titik: Array.from({ length: n }, (_, i) => {
    const s = (i * panjang) / n;
    while (k[j + 1]! < s) j++;
    const f = (s - k[j]!) / (k[j + 1]! - k[j]! || 1);
    return [q[j]![0] + (q[j + 1]![0] - q[j]![0]) * f, q[j]![1] + (q[j + 1]![1] - q[j]![1]) * f];
  }) };
}

export interface Cocok { /** Arah utara di bingkai GPS, radian. */ utara: number; /** Simpangan akar rata-rata, meter. */ simpangan: number; searah: boolean; /** Titik awal peta diukur dari garis finis, meter. */ geser: number }

/** Putar peta sampai paling pas dengan garis GPS, mencoba semua titik awal dan kedua arah. */
export function cocokkan(l: Lintasan, peta: [number, number][], n = 360): Cocok {
  const a = Array.from({ length: n }, (_, i) => { const t = l.titik((i * l.panjang) / n); return [t.x, t.y] as [number, number]; });
  const maju = bagiRata(peta, n).titik;
  const pusat = (p: [number, number][]) => { const x = p.reduce((s, q) => s + q[0], 0) / n, y = p.reduce((s, q) => s + q[1], 0) / n; return p.map(([u, v]): [number, number] => [u - x, v - y]); };
  const A = pusat(a), nA = A.reduce((s, [x, y]) => s + x * x + y * y, 0);
  let baik: Cocok = { utara: 0, simpangan: Infinity, searah: true, geser: 0 };
  for (const searah of [true, false]) {
    const B = pusat(searah ? maju : [maju[0]!, ...maju.slice(1).reverse()]), nB = B.reduce((s, [x, y]) => s + x * x + y * y, 0);
    for (let k = 0; k < n; k++) {
      let re = 0, im = 0;
      for (let i = 0; i < n; i++) { const [x, y] = A[(i + k) % n]!, [u, v] = B[i]!; re += x * u + y * v; im += x * v - y * u; }
      const simpangan = Math.sqrt(Math.max(0, nA + nB - 2 * Math.hypot(re, im)) / n);
      if (simpangan < baik.simpangan) baik = { utara: Math.PI / 2 - Math.atan2(im, re), simpangan, searah, geser: (k * l.panjang) / n };
    }
  }
  return baik;
}

/**
 * Sirkuit dari peta saja. Tanpa ketinggian, dan garis finisnya titik awal peta.
 * Profil waktunya dihitung dari kelengkungan dengan batas cengkeraman umum mobil F1.
 */
export function dariPeta(identitas: Pick<BerkasSirkuit, 'kunci' | 'nama' | 'tempat' | 'sumber'>, peta: [number, number][], langkah = 10): BerkasSirkuit {
  const kasar = bagiRata(peta, 720), n = Math.round(kasar.panjang / langkah);
  // Peta hanya puluhan titik lurus: dihaluskan sekitar 15 m supaya tikungannya tidak bersegi.
  const halus = (k: 0 | 1) => kasar.titik.map((_, i) => {
    let j = 0, w = 0;
    for (let d = -6; d <= 6; d++) { const g = Math.exp(-(d * d) / 8); j += g * kasar.titik[(i + d + 720) % 720]![k]; w += g; }
    return j / w;
  });
  const X = halus(0), Y = halus(1);
  const { titik, panjang } = bagiRata(X.map((x, i): [number, number] => [x, Y[i]!]), n);
  const x = titik.map((p) => p[0]), y = titik.map((p) => p[1]), ds = panjang / n;
  const v = titik.map((_, i) => {
    const r = 3, a = titik[(i - r + n) % n]!, b = titik[i]!, c = titik[(i + r) % n]!;
    const putar = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
    const kappa = Math.abs(Math.atan2(Math.sin(putar), Math.cos(putar))) / (r * ds);
    return Math.min(88, Math.sqrt(32 / Math.max(kappa, 1e-4)));
  });
  for (let k = 0; k < 2 * n; k++) { const i = k % n, j = (i + 1) % n; v[j] = Math.min(v[j]!, Math.sqrt(v[i]! ** 2 + 2 * ds * Math.max(1, 13 * (1 - v[i]! / 92)))); }
  for (let k = 2 * n; k > 0; k--) { const j = k % n, i = (j + n - 1) % n; v[i] = Math.min(v[i]!, Math.sqrt(v[j]! ** 2 + 2 * ds * 38)); }
  const waktu = [0];
  for (let i = 1; i <= n; i++) waktu.push(waktu[i - 1]! + ds / ((v[i - 1]! + v[i % n]!) / 2));
  return { ...identitas, panjang, x, y, z: x.map(() => 0), lap: waktu.pop()!, waktu, sektor: null, mini: null, pit: null, utara: Math.PI / 2 };
}
