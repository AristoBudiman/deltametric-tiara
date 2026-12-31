/** Isi panel rincian: sektor, pit stop, stint dan degradasi, lap yang sedang berjalan, dan siapa yang tertahan. Semuanya hitungan dari riwayat sesi. */
import { lapBersih, kemiringan, riwayatGap } from './hitungan.ts';
import { lapBerjalan, type LapBerjalan } from './flying.ts';
import type { Baris } from './klasemen.ts';
import type { TitikUkur } from './papan.ts';
import type { Sesi } from './sesi.ts';
import { median } from './waktu.ts';

export interface Peringkat { mobil: string; nilai: number; lap: number | null }
/** Urutan waktu terbaik tiap sektor, satu baris per mobil. */
export function peringkatSektor(s: Sesi, i: 0 | 1 | 2): Peringkat[] {
  return s.mobil.flatMap((m): Peringkat[] => { let b: Peringkat | null = null; for (const l of s.catatan[m]?.lap ?? []) { const v = l.sektor[i]; if (v !== null && !l.dihapus && (!b || v < b.nilai)) b = { mobil: m, nilai: v, lap: l.no }; } return b ? [b] : []; }).sort((a, b) => a.nilai - b.nilai);
}
export const peringkatLaju = (s: Sesi, k: TitikUkur): Peringkat[] => s.mobil.flatMap((m) => { const v = s.catatan[m]?.laju[k]; return v ? [{ mobil: m, nilai: v, lap: null }] : []; }).sort((a, b) => b.nilai - a.nilai);

export interface StopRinci { mobil: string; lap: number; masuk: number; /** Detik di pit lane; null bila masih di dalam. */ lama: number | null; dari: string | null; ke: string | null; baru: boolean | null; umur: number | null; /** Lama yang bukan pit stop biasa, misalnya menunggu saat red flag. */ tunggu: boolean }
/** Semua kunjungan pit, yang terbaru lebih dulu. */
export function semuaStop(s: Sesi): StopRinci[] {
  const h: StopRinci[] = [], K = (x: any) => (x?.Compound && !/UNKNOWN/.test(x.Compound) ? String(x.Compound) : null);
  for (const m of s.mobil) { const c = s.catatan[m], st = s.stint(m); if (!c) continue;
    for (const p of c.pit) { const l0 = c.lap.find((l) => l.no === p.lap)?.stint ?? null, l1 = c.lap.find((l) => l.no === p.lap + 1)?.stint ?? (p.keluar !== null ? st.length - 1 : null), a = l0 === null ? null : st[l0], b = l1 === null ? null : st[l1], lama = p.keluar === null ? null : (p.keluar - p.masuk) / 1000; h.push({ mobil: m, lap: p.lap, masuk: p.masuk, lama, dari: K(a), ke: l1 !== l0 ? K(b) : null, baru: b && l1 !== l0 && b.New != null ? String(b.New) === 'true' : null, umur: a?.TotalLaps != null ? Number(a.TotalLaps) : null, tunggu: lama !== null && lama > 120 }); } }
  return h.sort((a, b) => b.masuk - a.masuk);
}

export interface StintRinci { no: number; kompon: string | null; baru: boolean | null; umur: number; dariLap: number; sampaiLap: number; pace: number | null; /** Detik per lap; positif berarti melambat. Bahan bakar yang berkurang ikut terhitung. Null di bawah enam lap bersih. */ degradasi: number | null; bersih: number }
export function stintMobil(s: Sesi, m: string): StintRinci[] {
  const lap = s.catatan[m]?.lap ?? [];
  return s.stint(m).flatMap((x, i): StintRinci[] => {
    const l = lap.filter((y) => y.stint === i); if (!l.length) return []; const p = median(l.filter(lapBersih).map((y) => y.waktu!)), b = l.filter((y) => lapBersih(y) && p !== null && y.waktu! < p * 1.04);
    return [{ no: i + 1, kompon: x.Compound && !/UNKNOWN/.test(x.Compound) ? String(x.Compound) : null, baru: x.New != null ? String(x.New) === 'true' : null, umur: Number(x.TotalLaps) || l.length, dariLap: l[0]!.no, sampaiLap: l.at(-1)!.no, pace: b.length >= 3 ? median(b.map((y) => y.waktu!)) : null, degradasi: b.length >= 6 ? kemiringan(b.map((y) => [y.no, y.waktu!])) : null, bersih: b.length }];
  });
}

const RAPAT = 1.5;
/** Berapa lap berturut-turut mobil ini berada kurang dari satu setengah detik di belakang mobil yang sama. */
export function tertahan(s: Sesi, depan: Baris | undefined, b: Baris): { di: Baris; lap: number } | null {
  if (!depan || b.status !== 'lintasan' || depan.status !== 'lintasan' || b.interval.jenis !== 'detik' || b.interval.nilai > RAPAT) return null;
  const g = riwayatGap(s, depan.nomor, b.nomor); let n = 0; for (let i = g.length - 1; i >= 0 && g[i]!.gap > 0 && g[i]!.gap < RAPAT && (n === 0 || g[i]!.lap === g[i + 1]!.lap - 1); i--) n++;
  return n >= 3 ? { di: depan, lap: n } : null;
}

export interface Terbang { b: Baris; f: LapBerjalan }
/** Semua lap cepat yang sedang berjalan, yang paling dekat selesai lebih dulu. */
export const sedangTerbang = (s: Sesi, B: readonly Baris[]): Terbang[] => B.flatMap((b) => { const f = lapBerjalan(s, b.nomor); return f ? [{ b, f }] : []; }).sort((a, z) => z.f.selesai - a.f.selesai || (a.f.selisih ?? 9) - (z.f.selisih ?? 9));
