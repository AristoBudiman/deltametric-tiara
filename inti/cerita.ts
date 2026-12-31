/** Apa yang sedang terjadi, dipilih dari klasemen: pertarungan terdekat, dan jarak yang tetap punya arti sesudah mobil tertinggal putaran. */
import { gapPerLap, trenGap } from './hitungan.ts';
import type { Baris } from './klasemen.ts';
import type { Sesi } from './sesi.ts';
import { detik, utc } from './waktu.ts';

/**
 * Detik di belakang pemimpin untuk semua mobil yang masih berjalan, tidak pernah lebih kecil dari mobil di depannya.
 * F1 menulis "1 LAP" untuk yang tertinggal putaran; jaraknya disambung dari interval, atau dari selisih di garis pada lap yang sama.
 */
export function jarakPenuh(s: Sesi, baris: readonly Baris[]): Map<string, number> {
  const hasil = new Map<string, number>(), perLap = baris.some((b) => b.gap.jenis === 'putaran') ? gapPerLap(s) : null; let lalu = 0;
  for (const b of baris) {
    if (b.status === 'tersingkir' || b.status === 'gugur') continue;
    const g = b.gap.jenis === 'pemimpin' ? 0 : b.gap.jenis === 'detik' ? b.gap.nilai : b.gap.jenis === 'putaran' ? (b.interval.jenis === 'detik' ? lalu + b.interval.nilai : perLap?.get(b.nomor)?.at(-1)?.gap ?? lalu) : null;
    if (g === null) continue;
    lalu = Math.max(lalu, g); hasil.set(b.nomor, lalu);
  }
  return hasil;
}

export interface Pertarungan { depan: Baris; belakang: Baris; jarak: number; /** Detik per lap; negatif berarti mendekat. */ tren: number | null }
/** Pertarungan yang paling layak dilihat: dekat, sedang merapat, dan makin ke depan makin penting. Null bila tidak ada. */
export function pertarungan(s: Sesi, baris: readonly Baris[]): Pertarungan | null {
  let baik: Pertarungan | null = null, nilai = -Infinity;
  for (let i = 1; i < baris.length; i++) {
    const a = baris[i - 1]!, b = baris[i]!;
    if (a.status !== 'lintasan' || b.status !== 'lintasan' || b.interval.jenis !== 'detik') continue;
    const jarak = b.interval.nilai, tren = trenGap(s, a.nomor, b.nomor);
    // Di atas dua detik hanya menarik bila terkejar dalam sekitar lima lap.
    if (jarak > 2 && !(tren !== null && tren < -0.1 && jarak / -tren < 5)) continue;
    const v = 3 - jarak - Math.max(-0.6, Math.min(0.6, tren ?? 0)) * 1.5 - (i - 1) * 0.12;
    if (v > nilai) { nilai = v; baik = { depan: a, belakang: b, jarak, tren }; }
  }
  return baik;
}

/** Sisa waktu sesi dalam detik pada jam layar. Null untuk sesi tanpa hitung mundur. */
export function sisaWaktu(s: Sesi, jam: number): number | null {
  const c = s.topik.ExtrapolatedClock, r = detik(c?.Remaining); if (r === null) return null;
  const t = c.Extrapolating ? utc(c.Utc) : null;
  return Math.max(0, t === null ? r : r - (jam - t) / 1000);
}
