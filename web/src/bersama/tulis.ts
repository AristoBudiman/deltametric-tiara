/** Cara angka dan keadaan ditulis, sama di semua layar. */
import { jenisSesi, type Baris } from '../../../inti/klasemen.ts';
import type { Sesi } from '../../../inti/sesi.ts';
import { tulisWaktu, type Gap } from '../../../inti/waktu.ts';

export const tulisGap = (g: Gap, pemimpin = ''): string =>
  g.jenis === 'detik' ? (g.nilai >= 60 ? tulisWaktu(g.nilai) : g.nilai.toFixed(g.nilai >= 10 ? 1 : 3)) : g.jenis === 'putaran' ? `${g.nilai} lap` : g.jenis === 'pemimpin' ? pemimpin : '';
export const lapTeks = (d: number | null): string => (d === null ? '' : tulisWaktu(d));
export const STATUS: Record<Baris['status'], string> = { lintasan: '', pit: 'Box', 'out-lap': 'Out lap', berhenti: 'Berhenti', tersingkir: 'Keluar', gugur: 'Gugur' };
/** Gap ke pemimpin dalam detik, null bila tertinggal putaran atau keluar. */
export const gapDetik = (b: Baris): number | null => (b.gap.jenis === 'pemimpin' ? 0 : b.gap.jenis === 'detik' ? b.gap.nilai : null);

export const namaBagian = (s: Sesi): string => `${/shootout|sprint/i.test(String(s.topik.SessionInfo?.Name)) ? 'SQ' : 'Q'}${s.bagian ?? ''}`;

/** Mobil sudah berbaris, tetapi lampu belum padam: urutannya urutan grid, bukan kedudukan. */
export const belumMulai = (s: Sesi): boolean => s.statusSesi === 'Inactive' && !Object.values(s.catatan).some((c) => c.lap.length);

export interface Suasana { kunci: 'hijau' | 'kuning' | 'merah' | 'sc' | 'vsc' | 'jeda' | 'selesai'; teks: string }
export function suasana(s: Sesi): Suasana {
  // Tiap bagian qualifying juga berakhir dengan status selesai; yang benar-benar selesai hanya yang ketiga.
  if (/Finished|Finalised|Ends/.test(s.statusSesi)) return jenisSesi(s) === 'qualifying' && (s.bagian ?? 3) < 3 ? { kunci: 'jeda', teks: `${namaBagian(s)} selesai` } : { kunci: 'selesai', teks: 'Selesai' };
  switch (s.statusLintasan) {
    case '2': return { kunci: 'kuning', teks: 'Bendera kuning' };
    case '4': return { kunci: 'sc', teks: 'Safety Car' };
    case '5': return { kunci: 'merah', teks: 'Red flag' };
    case '6': return { kunci: 'vsc', teks: 'Virtual Safety Car' };
    case '7': return { kunci: 'vsc', teks: 'VSC berakhir' };
    default: return { kunci: 'hijau', teks: 'Lintasan hijau' };
  }
}
export function lapKini(s: Sesi): [number, number] { return [Number(s.topik.LapCount?.CurrentLap) || 0, Number(s.topik.LapCount?.TotalLaps) || 0]; }
export function cuaca(s: Sesi): { udara: string; aspal: string; hujan: boolean; angin: number } | null {
  const w = s.topik.WeatherData;
  return w ? { udara: `${Math.round(Number(w.AirTemp))}°`, aspal: `${Math.round(Number(w.TrackTemp))}°`, hujan: Number(w.Rainfall) > 0, angin: Number(w.WindSpeed) || 0 } : null;
}
