/** Laporan sebuah balapan yang sudah selesai: hasil, perubahan posisi dari grid, pit, dan yang menonjol. */
import type { Baris } from './klasemen.ts';
import type { HasilMusim } from './musim.ts';
import type { Sesi } from './sesi.ts';
import type { Gap } from './waktu.ts';

export interface BarisLaporan { nomor: string; kode: string; nama: string; tim: string; warna: string | null; posisi: number; /** Null bila mulai dari pit lane atau tidak diketahui. */ grid: number | null; gap: Gap; stop: number; terbaik: number | null; poin: number | null; finis: boolean; /** Posisi saat menyentuh garis, bila hasil resminya berbeda karena penalti sesudahnya. */ digaris: number | null; memimpin: number }
export interface Stop { mobil: string; kode: string; lap: number; /** Detik di pit lane. */ lama: number }
export interface Laporan { resmi: boolean; baris: BarisLaporan[]; pole: BarisLaporan | null; tercepat: { kode: string; nomor: string; waktu: number; lap: number } | null; stop: Stop[]; naik: { kode: string; nomor: string; tempat: number } | null; /** Berapa kali pemimpin di garis finis berganti. */ gantiPemimpin: number }

export function laporan(s: Sesi, klasemen: readonly Baris[], resmi: readonly HasilMusim[] | null): Laporan {
  const R = new Map(resmi?.map((h) => [h.kode, h]) ?? []), cocok = klasemen.length > 0 && klasemen.filter((b) => R.has(b.kode)).length >= klasemen.length * 0.8;
  const baris = klasemen.map((b, i): BarisLaporan => {
    const r = cocok ? R.get(b.kode) : undefined, g = Number(s.topik.TimingAppData?.Lines?.[b.nomor]?.GridPos) || null, digaris = b.posisi ?? i + 1, posisi = r?.posisi ?? digaris;
    return { nomor: b.nomor, kode: b.kode, nama: b.nama, tim: b.tim, warna: b.warna, posisi, grid: g, gap: b.gap, stop: b.jumlahStop, terbaik: b.lapTerbaik, poin: r?.poin ?? null, finis: b.status !== 'tersingkir', digaris: digaris === posisi ? null : digaris, memimpin: (s.catatan[b.nomor]?.lap ?? []).filter((l) => l.posisi === 1).length };
  }).sort((a, b) => a.posisi - b.posisi);
  let tercepat: Laporan['tercepat'] = null; const stop: Stop[] = [], depan: string[] = [];
  for (const b of baris) {
    const c = s.catatan[b.nomor]; if (!c) continue;
    for (const l of c.lap) { if (l.waktu !== null && !l.dihapus && (!tercepat || l.waktu < tercepat.waktu)) tercepat = { kode: b.kode, nomor: b.nomor, waktu: l.waktu, lap: l.no }; if (l.posisi === 1) depan[l.no] = b.nomor; }
    // Di atas dua menit berarti menunggu di pit lane saat red flag, bukan pit stop.
    for (const p of c.pit) if (p.keluar !== null && p.keluar - p.masuk < 120_000) stop.push({ mobil: b.nomor, kode: b.kode, lap: p.lap, lama: (p.keluar - p.masuk) / 1000 });
  }
  const urut = depan.filter(Boolean), naik = baris.filter((b) => b.finis && b.grid !== null).map((b) => ({ kode: b.kode, nomor: b.nomor, tempat: b.grid! - b.posisi })).sort((a, b) => b.tempat - a.tempat)[0];
  return { resmi: cocok, baris, pole: baris.find((b) => b.grid === 1) ?? null, tercepat, stop: stop.sort((a, b) => a.lama - b.lama), naik: naik && naik.tempat > 0 ? naik : null, gantiPemimpin: urut.filter((x, i) => i && x !== urut[i - 1]).length };
}
