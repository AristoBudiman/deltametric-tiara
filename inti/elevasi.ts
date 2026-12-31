/** Naik turunnya lintasan. Semua angka memakai ketinggian asli; pembesaran di layar tidak ikut masuk ke sini. */
import type { Lintasan } from './lintasan.ts';

export interface Elevasi {
  /** False bila sumber bentuknya tidak punya ketinggian. */
  ada: boolean;
  beda: number;
  tertinggi: { s: number; z: number }; terendah: { s: number; z: number };
  /** Kemiringan tercuram dalam persen, dirata-rata sepanjang `rentang` meter. */
  tanjakan: { s: number; persen: number }; turunan: { s: number; persen: number };
  rentang: number;
}

export function elevasi(l: Lintasan, rentang = 80): Elevasi {
  const n = l.n, z = Array.from({ length: n }, (_, i) => l.titik(i * l.langkah).z);
  let a = 0, b = 0;
  z.forEach((v, i) => { if (v > z[a]!) a = i; if (v < z[b]!) b = i; });
  // Kemiringan garis lurus terbaik di dalam jendela, supaya riak GPS beberapa desimeter tidak terbaca sebagai tanjakan.
  const r = Math.max(1, Math.round(rentang / 2 / l.langkah));
  let kuadrat = 0; for (let k = -r; k <= r; k++) kuadrat += (k * l.langkah) ** 2;
  let naik = { s: 0, persen: 0 }, turun = { s: 0, persen: 0 };
  for (let i = 0; i < n; i++) {
    let j = 0; for (let k = -r; k <= r; k++) j += k * l.langkah * z[(i + k + n) % n]!;
    const persen = (j / kuadrat) * 100, s = i * l.langkah;
    if (persen > naik.persen) naik = { s, persen }; if (persen < turun.persen) turun = { s, persen };
  }
  const beda = z[a]! - z[b]!;
  return { ada: beda > 0, beda, tertinggi: { s: a * l.langkah, z: z[a]! }, terendah: { s: b * l.langkah, z: z[b]! }, tanjakan: naik, turunan: turun, rentang };
}

/** Besar pembesaran tegak di maket. Yang bergunung cukup sedikit; yang datar tidak dibesarkan lebih dari 4 kali supaya tetap tampak datar. */
export function pembesaran(beda: number, lebar: number): number {
  return beda <= 0 ? 1 : Math.round(Math.min(4, Math.max(1, (0.15 * lebar) / beda)) * 10) / 10;
}
/** Jarak antar garis kontur, meter. */
export const selangKontur = (beda: number): number => (beda > 60 ? 10 : beda > 14 ? 5 : 2);
