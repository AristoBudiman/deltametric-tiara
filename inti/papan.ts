/** Isi lembar waktu lengkap: yang tidak ada di klasemen ringkas, dihitung sekali untuk semua baris. */
import { lapBersih, lapIdeal } from './hitungan.ts';
import type { Baris } from './klasemen.ts';
import type { Sesi } from './sesi.ts';
import { median } from './waktu.ts';

export const TITIK_UKUR = { I1: 'Akhir sektor 1', I2: 'Akhir sektor 2', FL: 'Garis finis', ST: 'Speed trap' } as const;
export type TitikUkur = keyof typeof TITIK_UKUR;
export interface SektorTerbaik { waktu: number; mobil: string; lap: number }
export interface Papan {
  /** Waktu tercepat tiap sektor di sesi ini dan pemegangnya. */
  sektor: (SektorTerbaik | null)[];
  baris: Map<string, { sektor: (number | null)[]; laju: Partial<Record<TitikUkur, number>>; ideal: number | null; paceStint: number | null; dariGrid: number | null; dihapus: number }>;
  lajuTercepat: Partial<Record<TitikUkur, { nilai: number; mobil: string }>>;
}
export function papan(s: Sesi, B: readonly Baris[]): Papan {
  const h: Papan = { sektor: [null, null, null], baris: new Map(), lajuTercepat: {} };
  for (const b of B) {
    const c = s.catatan[b.nomor], lap = c?.lap ?? [], sektor = [0, 1, 2].map((i) => { let w: number | null = null; for (const l of lap) { const v = l.sektor[i as 0]; if (v === null || l.dihapus) continue; if (w === null || v < w) w = v; if (!h.sektor[i] || v < h.sektor[i]!.waktu) h.sektor[i] = { waktu: v, mobil: b.nomor, lap: l.no }; } return w; });
    const laju = c?.laju ?? {}; for (const k of Object.keys(laju) as TitikUkur[]) if (laju[k]! > (h.lajuTercepat[k]?.nilai ?? 0)) h.lajuTercepat[k] = { nilai: laju[k]!, mobil: b.nomor };
    const st = lap.at(-1)?.stint, bersih = lap.filter((l) => l.stint === st && lapBersih(l)).slice(-8), grid = Number(s.topik.TimingAppData?.Lines?.[b.nomor]?.GridPos) || null;
    h.baris.set(b.nomor, { sektor, laju, ideal: lapIdeal(s, b.nomor)?.waktu ?? null, paceStint: bersih.length >= 3 ? median(bersih.map((l) => l.waktu!)) : null, dariGrid: grid && b.posisi ? grid - b.posisi : null, dihapus: lap.filter((l) => l.dihapus).length });
  }
  return h;
}

export type Acuan = 'pemimpin' | 'depan' | { mobil: string };
/** Jarak terhadap acuan mana pun. Positif: di belakangnya. Null bila tidak bisa dinyatakan dalam detik. */
export function jarakKe(B: readonly Baris[], b: Baris, acuan: Acuan, balap: boolean): number | null {
  const nilai = (x: Baris | undefined): number | null => (!x ? null : !balap ? x.lapTerbaik : x.gap.jenis === 'pemimpin' ? 0 : x.gap.jenis === 'detik' ? x.gap.nilai : null);
  const i = B.indexOf(b), a = acuan === 'pemimpin' ? B[0] : acuan === 'depan' ? B[i - 1] : B.find((x) => x.nomor === acuan.mobil), p = nilai(b), q = nilai(a);
  return p === null || q === null ? null : p - q;
}
