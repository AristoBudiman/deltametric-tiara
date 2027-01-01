/** Hasil musim ini sebelum sesi berjalan, untuk proyeksi klasemen. Null selama belum ada: layar mengatakannya, bukan mengarang. */
import { useEffect, useMemo, useState } from 'react';
import { gelar, klasemenMusim, sebelumSesi, sisaPoin, tabelPoin, type Berjalan, type Gelar, type Klasemen, type Musim, type Putaran } from '../../../inti/musim.ts';
import { jenisSesi } from '../../../inti/klasemen.ts';
import { belumMulai, lapKini, suasana } from '../bersama/tulis.ts';
import type { Sesi } from '../../../inti/sesi.ts';
import type { Siaran } from './siaran.ts';
import { alamat } from './web.ts';

const simpan = new Map<number, Promise<Musim | null>>();
export const muatMusim = (tahun: number) => { let p = simpan.get(tahun); if (!p) simpan.set(tahun, (p = fetch(alamat(`musim/${tahun}`)).then((r) => (r.ok ? r.json() as Promise<Musim> : null)).catch(() => null))); return p; };

/** Putaran di musim yang memuat sesi ini. Race ada di hari kalendernya, sesi lain sampai tiga hari sebelumnya. */
function putaranSesi(m: Musim, s: Sesi) { const hari = Date.parse(String(s.topik.SessionInfo?.StartDate ?? '').slice(0, 10)); return m.kalender.find((x) => { const d = (Date.parse(x.tanggal) - hari) / 86_400_000; return d >= 0 && d <= 3; }) ?? null; }
/** Hasil resmi sesi ini bila sudah keluar. */
export function hasilResmi(m: Musim, s: Sesi): Putaran | null { const k = putaranSesi(m, s); if (!k || jenisSesi(s) !== 'race') return null; const j = /sprint/i.test(String(s.topik.SessionInfo?.Name)) ? 'sprint' : 'race'; return m.putaran.find((p) => p.putaran === k.putaran && p.jenis === j && p.hasil.length > 0) ?? null; }

export interface Proyeksi { klasemen: Klasemen; gelar: Gelar | null; sisa: number; terakhir: Putaran | null; berjalan: boolean; /** Memakai hasil resmi, bukan urutan di garis. */ resmi: boolean }
export function useProyeksi(s: Siaran): Proyeksi | null {
  const i = s.sesi.topik.SessionInfo, tanggal = String(i?.StartDate ?? '').slice(0, 10), tahun = Number(tanggal.slice(0, 4)), [m, setM] = useState<Musim | null>(null);
  useEffect(() => { let hidup = true; if (tahun) void muatMusim(tahun).then((x) => { if (hidup) setM(x); }); return () => { hidup = false; }; }, [tahun]);
  const B = (s as { akhir?: Siaran['baris'] }).akhir ?? s.baris, urut = B.map((b) => b.kode + (b.status === 'tersingkir' ? '-' : '')).join();
  const jenis = jenisSesi(s.sesi) === 'race' && !belumMulai(s.sesi) ? (/sprint/i.test(String(i?.Name)) ? 'sprint' as const : 'race' as const) : null, su = suasana(s.sesi).kunci, [lap, total] = lapKini(s.sesi);
  // Dihitung ulang hanya saat urutan berubah, bukan tiap pembaruan jam.
  return useMemo(() => {
    if (!m) return null;
    const k = putaranSesi(m, s.sesi);
    if (!k) return null;
    const lalu = sebelumSesi(m, k.putaran, jenis ?? (/sprint/i.test(String(i?.Name)) ? 'sprint' : 'race')), terakhir = lalu.filter((p) => p.jenis === 'race').at(-1) ?? null;
    if (!jenis) return { klasemen: klasemenMusim(lalu), gelar: null, sisa: 0, terakhir, berjalan: false, resmi: false };
    const h = su === 'selesai' ? hasilResmi(m, s.sesi) : null;
    if (h) { const u = [...h.hasil].sort((a, b) => a.posisi - b.posisi), kini: Berjalan = { jenis, urutan: u, tabel: u.map((x) => x.poin) }, sisa = sisaPoin(m, k.putaran, jenis); return { klasemen: klasemenMusim(lalu, kini), gelar: gelar(lalu, kini, sisa), sisa, terakhir, berjalan: true, resmi: true }; }
    const kini: Berjalan = { jenis, urutan: B.map((b) => ({ kode: b.kode, nama: b.nama, tim: b.tim, layak: b.status !== 'tersingkir' })), tabel: tabelPoin(jenis, su === 'selesai' && total ? lap / total : 1) };
    const sisa = sisaPoin(m, k.putaran, jenis);
    return { klasemen: klasemenMusim(lalu, kini), gelar: gelar(lalu, kini, sisa), sisa, terakhir, berjalan: true, resmi: false };
  }, [m, urut, jenis, tanggal, su === 'selesai']);
}
