/** Cerita sebuah balapan dalam beberapa babak, seluruhnya dari data: start, pergantian pemimpin, gelombang pit, bendera, mobil keluar, lap tercepat, finis. */
import type { Laporan } from './laporan.ts';
import { lapPada, type Linimasa } from './linimasa.ts';
import { tulisWaktu } from './waktu.ts';

export interface Babak { waktu: number; lap: number | null; judul: string; isi: string; mobil: string | null }
const NAMA = { kuning: 'Bendera kuning', sc: 'Safety Car', vsc: 'Virtual Safety Car', merah: 'Red flag' } as const;
const gabungNama = (x: string[]) => (x.length > 1 ? `${x.slice(0, -1).join(', ')} dan ${x.at(-1)}` : x[0] ?? '');

export function narasi(l: Linimasa, h: Laporan, maks = 14): Babak[] {
  const b: (Babak & { bobot: number })[] = [], nama = (m: string) => h.baris.find((x) => x.nomor === m)?.kode ?? m, tambah = (waktu: number, bobot: number, judul: string, isi: string, mobil: string | null = null) => b.push({ waktu, lap: lapPada(l, waktu), judul, isi, mobil, bobot });
  const start = l.momen.find((m) => m.jenis === 'mulai'), depan = [...h.baris].filter((x) => x.grid !== null).sort((a, c) => a.grid! - c.grid!).slice(0, 3);
  if (start) tambah(start.waktu, 9, 'Lampu padam', depan.length === 3 ? `${depan[0]!.kode} dari pole, di sebelahnya ${depan[1]!.kode}. ${depan[2]!.kode} di baris kedua.` : '', depan[0]?.nomor ?? null);
  const P = l.momen.filter((m) => m.jenis === 'pemimpin');
  P.forEach((m, i) => { const lap = lapPada(l, m.waktu) ?? 0, sampai = P[i + 1] ? lapPada(l, P[i + 1]!.waktu) ?? lap : null, lama = sampai === null ? null : sampai - lap; tambah(m.waktu, sampai === null ? 8 : 3 + Math.min(4, (lama ?? 0) / 5), `${nama(m.mobil!)} memimpin`, sampai === null ? 'Dan tidak pernah dilewati lagi.' : `Bertahan ${lama} lap di depan.`, m.mobil!); });
  // Pit stop yang berdekatan adalah satu cerita, bukan belasan.
  const pit = l.momen.filter((m) => m.jenis === 'pit').map((m) => ({ ...m, lap: lapPada(l, m.waktu) ?? 0 })); let i = 0;
  while (i < pit.length) { let j = i; while (j + 1 < pit.length && pit[j + 1]!.lap - pit[j]!.lap <= 1) j++; const g = pit.slice(i, j + 1), siapa = [...new Set(g.map((x) => x.mobil!))]; if (siapa.length >= 5) tambah(g[0]!.waktu, 5 + siapa.length / 10, 'Gelombang pit stop', `${siapa.length} mobil masuk box ${g[0]!.lap === g.at(-1)!.lap ? `di lap ${g[0]!.lap}` : `antara lap ${g[0]!.lap} dan ${g.at(-1)!.lap}`}, dimulai ${nama(siapa[0]!)}.`, siapa[0]!); i = j + 1; }
  for (const x of l.babak) tambah(x.dari, x.jenis === 'kuning' ? 1 : 7, NAMA[x.jenis], `Selama ${tulisLama(x.sampai - x.dari)}.`);
  for (const m of l.momen) if (m.jenis === 'tersingkir') tambah(m.waktu, 6, `${nama(m.mobil!)} keluar`, 'Balapannya berakhir di sini.', m.mobil!);
  if (h.tercepat) { const w = l.lap.find((x) => x.no === h.tercepat!.lap)?.waktu; if (w) tambah(w - 5000, 4, 'Lap tercepat', `${h.tercepat.kode} mencatat ${tulisWaktu(h.tercepat.waktu)}.`, h.tercepat.nomor); }
  const f = l.momen.find((m) => m.jenis === 'finis'), menang = h.baris[0]; if (f && menang) tambah(f.waktu - 4000, 9, `${menang.kode} menang`, h.baris.length > 2 ? `${gabungNama(h.baris.slice(1, 3).map((x) => x.kode))} menemaninya di podium.` : '', menang.nomor);
  return b.sort((x, y) => y.bobot - x.bobot).slice(0, maks).sort((x, y) => x.waktu - y.waktu).map(({ bobot: _, ...x }) => x);
}
const tulisLama = (ms: number) => { const d = Math.round(ms / 1000); return d < 90 ? `${d} detik` : `${Math.round(d / 60)} menit`; };
