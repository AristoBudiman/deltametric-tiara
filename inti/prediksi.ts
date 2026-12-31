/**
 * Prediksi posisi akhir balapan dari jarak sekarang dan sebagian kecil selisih pace stint ini. Selalu berupa rentang.
 * Diuji mundur di dua belas balapan 2026 dengan `alat/data/uji-prediksi.ts`: enam untuk menyetel, enam lain untuk menguji.
 * Menebak pit stop yang tersisa sudah dicoba dan memperburuk hasilnya, jadi tidak dipakai.
 */
import { jarakPenuh } from './cerita.ts';
import { lapBersih } from './hitungan.ts';
import type { Baris } from './klasemen.ts';
import type { Sesi } from './sesi.ts';
import { median } from './waktu.ts';

/** Bagian selisih pace yang diperkirakan bertahan sampai akhir. */
export const SUSUT = 0.15;
/** Sprint dan balapan yang dipendekkan belum pernah diuji. */
const LAP_MINIMAL = 40, MULAI = 0.25, AKHIR = 0.82;
/** Selisih posisi yang memuat sedikitnya 80% mobil di kedua kelompok uji. */
const lebar = (bagian: number) => (bagian < 0.65 ? 3 : 2);
export interface Prediksi { mobil: string; posisi: number; /** Posisi terbaik dan terburuk yang masuk akal. */ antara: [number, number] }

/** Urutan akhir yang diperkirakan, tanpa memeriksa apakah saatnya sudah layak ditampilkan. */
export function urutanAkhir(s: Sesi, B: readonly Baris[], sisa: number, susut = SUSUT): string[] {
  const jarak = jarakPenuh(s, B), hidup = B.filter((b) => b.status !== 'tersingkir' && jarak.has(b.nomor)), pace = new Map<string, number>();
  for (const b of hidup) { const l = s.catatan[b.nomor]?.lap ?? [], st = l.at(-1)?.stint, w = l.filter((x) => x.stint === st && lapBersih(x)).slice(-8).map((x) => x.waktu!); if (w.length >= 3) pace.set(b.nomor, median(w)!); }
  const tengah = median([...pace.values()]);
  return hidup.map((b, i) => { const p = pace.get(b.nomor); return { m: b.nomor, i, t: jarak.get(b.nomor)! + (p !== undefined && tengah !== null ? Math.max(-1.5, Math.min(1.5, p - tengah)) : 0) * sisa * susut }; }).sort((a, b) => a.t - b.t || a.i - b.i).map((x) => x.m);
}
/** Null di luar bagian balapan yang terbukti lebih baik daripada urutan sekarang. */
export function prediksi(s: Sesi, B: readonly Baris[], lap: number, total: number): Prediksi[] | null {
  const f = lap / total; if (!(total >= LAP_MINIMAL) || !(f >= MULAI && f <= AKHIR)) return null;
  const u = urutanAkhir(s, B, total - lap), d = lebar(f); return u.length < 5 ? null : u.map((mobil, i) => ({ mobil, posisi: i + 1, antara: [Math.max(1, i + 1 - d), Math.min(u.length, i + 1 + d)] }));
}
