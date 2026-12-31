/**
 * Letak tikungan bernomor. Nomornya dari pesan Race Control yang menyebut tikungan dan jamnya, tempatnya dari GPS mobil pada jam itu.
 * Tikungan yang belum pernah disebut dibiarkan kosong. Mengisinya dari kelengkungan sudah dicoba dan ditolak: 21 dari 104 nomornya salah.
 */
import { selisihLingkar, type Lintasan } from './lintasan.ts';
import { median } from './waktu.ts';

export interface Tikungan { no: number; /** Meter dari garis finis. */ s: number }
export interface Puncak { s: number; /** Besar belokan, radian. */ belok: number }

/** Tempat lintasan membelok, satu per arah belokan, dari yang pertama sesudah garis finis. */
export function puncak(l: Lintasan, ambang = 1 / 420): Puncak[] {
  const P = l.panjang, d = 5, n = Math.floor(P / d), k = Array.from({ length: n }, (_, i) => { const a = l.arah(i * d + 12) - l.arah(i * d - 12); return Math.atan2(Math.sin(a), Math.cos(a)) / 24; });
  const h: Puncak[] = []; let i = 0;
  while (i < n) {
    if (Math.abs(k[i]!) < ambang) { i++; continue; }
    const tanda = Math.sign(k[i]!); let j = i, belok = 0; while (j < n && Math.abs(k[j]!) >= ambang && Math.sign(k[j]!) === tanda) { belok += Math.abs(k[j]!) * d; j++; }
    // Dua tikungan searah yang bersambung punya dua puncak kelengkungan dengan lembah yang jelas di antaranya.
    const bagian = belah(k.slice(i, j).map(Math.abs)); for (const [a, b] of bagian) { let w = 0, s = 0, t = 0; for (let q = a; q < b; q++) { const v = Math.abs(k[i + q]!); w += v * v; s += v * v * (i + q) * d; t += v * d; } if (t > 0.07) h.push({ s: s / w, belok: t }); }
    i = j;
  }
  return h;
}
function belah(a: number[]): [number, number][] {
  const r = 3, h = a.map((_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - r); j <= Math.min(a.length - 1, i + r); j++) { s += a[j]!; n++; } return s / n; });
  let lembah = -1, dalam = 0;
  for (let i = 4; i < h.length - 4; i++) { const kiri = Math.max(...h.slice(0, i)), kanan = Math.max(...h.slice(i + 1)), x = 1 - h[i]! / Math.min(kiri, kanan); if (x > dalam) { dalam = x; lembah = i; } }
  if (dalam < 0.45) return [[0, a.length]];
  return [...belah(a.slice(0, lembah)), ...belah(a.slice(lembah)).map(([x, y]): [number, number] => [x + lembah, y + lembah])];
}

/** Pelanggaran tercatat di jalan keluar tikungan, jadi tempatnya beberapa puluh meter sesudah puncaknya. */
export function jangkar(l: Lintasan, amatan: readonly { no: number; s: number; jarak: number }[]): { no: number; s: number }[] {
  const per = new Map<number, number[]>(); for (const a of amatan) if (a.jarak < 45) per.set(a.no, [...(per.get(a.no) ?? []), a.s]);
  const h = [...per].flatMap(([no, s]) => { const x0 = s[0]!, m = l.panjang, geser = s.map((v) => selisihLingkar(v, x0, m)), t = median(geser)!; const rapat = geser.filter((v) => Math.abs(v - t) < 130); return rapat.length * 2 > geser.length || geser.length === 1 ? [{ no, s: (((x0 + t) % m) + m) % m, n: rapat.length }] : []; }).sort((a, b) => a.no - b.no);
  // Nomor harus naik bersama jarak. Yang melanggar urutan dibuang, mulai dari yang contohnya paling sedikit.
  for (;;) { const i = h.findIndex((x, j) => j > 0 && x.s <= h[j - 1]!.s); if (i < 0) return h.map(({ no, s }) => ({ no, s })); h.splice(h[i]!.n <= h[i - 1]!.n ? i : i - 1, 1); }
}

export function tikungan(l: Lintasan, amatan: readonly { no: number; s: number; jarak: number }[]): Tikungan[] {
  const J = jangkar(l, amatan), P = puncak(l);
  // Tiap jangkar ditarik ke puncak tikungannya: yang terdekat di belakangnya, atau sedikit di depannya.
  const h = J.map((j) => ({ no: j.no, s: P.filter((p) => p.s > j.s - 190 && p.s < j.s + 45).sort((a, b) => Math.abs(a.s + 45 - j.s) - Math.abs(b.s + 45 - j.s))[0]?.s ?? j.s }));
  for (let i = 1; i < h.length; i++) if (h[i]!.s <= h[i - 1]!.s) h[i]!.s = J[i]!.s;
  return h.map((x) => ({ no: x.no, s: Math.round(x.s) }));
}
