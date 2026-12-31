/** Klasemen musim dicocokkan dengan hasil resmi 2026, dan penalti serta track limits dengan pesan Race Control São Paulo. */
import { describe, expect, it } from 'vitest';
import { klasemen } from '../klasemen.ts';
import { klasemenAkhir, gelar, klasemenMusim, sebelumSesi, sisaPoin, tabelPoin, type Musim } from '../musim.ts';
import { insiden, penalti, trackLimits } from '../pelanggaran.ts';
import { pesanDariOpenF1 } from '../sumber/openf1-ke-pesan.ts';
import { tim } from '../tim.ts';
import type { Sesi } from '../sesi.ts';
import { bahan, bahanMusim, jalankan, rekaman } from './bantu.ts';

const m: Musim = bahanMusim(2026);
const urutan = (s: Sesi) => klasemen(s).map((b) => ({ kode: b.kode, nama: b.nama, tim: b.tim, layak: b.status !== 'tersingkir' }));
const ringkas = (k: { kunci: string; total: number }[]) => k.map((b) => [b.kunci, b.total]);

describe('aturan poin', () => {
  it('tabel menurut jarak (FIA 2026 A2.2)', () => {
    expect(tabelPoin('race', 1)[0]).toBe(25); expect(tabelPoin('race', 0.75).reduce((a, b) => a + b)).toBe(101);
    expect(tabelPoin('race', 0.74)).toEqual([19, 14, 12, 10, 8, 6, 4, 3, 2, 1]); expect(tabelPoin('race', 0.3)).toHaveLength(9);
    expect(tabelPoin('race', 0.1)).toEqual([6, 4, 3, 2, 1]); expect(tabelPoin('race', 0.01, 1)).toEqual([]);
    expect(tabelPoin('sprint', 0.49)).toEqual([]); expect(tabelPoin('sprint')).toEqual([8, 7, 6, 5, 4, 3, 2, 1]);
  });
  it('poin tiap putaran 2026 mengikuti tabel itu', () => {
    for (const p of m.putaran) { const t = tabelPoin(p.jenis); for (const h of p.hasil) expect([p.nama, h.kode, h.poin]).toEqual([p.nama, h.kode, t[h.posisi - 1] ?? 0]); }
  });
  it('poin sama diurutkan menurut jumlah menang, lalu posisi kedua', () => {
    const h = (kode: string, posisi: number, poin: number) => ({ kode, nama: kode, tim: kode, posisi, poin }), p = (n: number, hasil: ReturnType<typeof h>[]) => ({ putaran: n, jenis: 'race' as const, nama: '', tanggal: '', hasil });
    expect(klasemenMusim([p(1, [h('A', 3, 25), h('B', 1, 25)])]).pembalap.map((x) => x.kunci)).toEqual(['B', 'A']);
    expect(klasemenMusim([p(1, [h('A', 3, 18), h('B', 2, 18)])]).pembalap.map((x) => x.kunci)).toEqual(['B', 'A']);
  });
});

describe('proyeksi', () => {
  it('São Paulo: sama dengan klasemen resmi, kecuali LEC dan LAW yang bertukar karena penalti 5 detik sesudah finis', () => {
    const kini = { jenis: 'race' as const, urutan: urutan(jalankan(rekaman()).sesi), tabel: tabelPoin('race') };
    const proyeksi = klasemenMusim(sebelumSesi(m, 20, 'race'), kini), resmi = klasemenMusim(m.putaran.filter((p) => p.putaran <= 20));
    const beda = proyeksi.pembalap.filter((b) => b.total !== resmi.pembalap.find((r) => r.kunci === b.kunci)!.total);
    expect(beda.map((b) => [b.kunci, b.total - resmi.pembalap.find((r) => r.kunci === b.kunci)!.total]).sort()).toEqual([['LAW', -2], ['LEC', 2]]);
    const i = kini.urutan.findIndex((u) => u.kode === 'LEC'); [kini.urutan[i], kini.urutan[i + 1]] = [kini.urutan[i + 1]!, kini.urutan[i]!];
    const koreksi = klasemenMusim(sebelumSesi(m, 20, 'race'), kini);
    expect(ringkas(koreksi.pembalap)).toEqual(ringkas(resmi.pembalap)); expect(ringkas(koreksi.tim)).toEqual(ringkas(resmi.tim));
  });
  it('Sprint Shanghai: sama dengan klasemen resmi sesudahnya', () => {
    const kini = { jenis: 'sprint' as const, urutan: urutan(jalankan(pesanDariOpenF1(bahan('sprint-shanghai'))).sesi), tabel: tabelPoin('sprint') };
    const proyeksi = klasemenMusim(sebelumSesi(m, 2, 'sprint'), kini), resmi = klasemenMusim(sebelumSesi(m, 2, 'race'));
    const isi = (k: typeof proyeksi.pembalap) => Object.fromEntries(k.map((b) => [b.kunci, b.total]));
    expect(isi(proyeksi.pembalap)).toEqual(isi(resmi.pembalap)); expect(isi(proyeksi.tim)).toEqual(isi(resmi.tim));
  });
  it('syarat mengunci gelar tidak pernah terlalu dini', () => {
    const sesi = (n: number) => { const p = m.putaran.find((x) => x.putaran === n && x.jenis === 'race')!; return { jenis: 'race' as const, urutan: p.hasil.map((h) => ({ kode: h.kode, nama: h.nama, tim: h.tim })), tabel: tabelPoin('race') }; };
    const saat = [18, 19, 20, 21, 22, 23].map((n) => gelar(sebelumSesi(m, n, 'race'), sesi(n), sisaPoin(m, n, 'race')).terkunci);
    const pertama = saat.findIndex(Boolean) + 18, k = klasemenMusim(m.putaran.filter((p) => p.putaran <= pertama)).pembalap;
    expect(k[0]!.total - k[1]!.total).toBeGreaterThan(sisaPoin(m, pertama, 'race'));
    const lalu = klasemenMusim(m.putaran.filter((p) => p.putaran < pertama)).pembalap;
    expect(lalu[0]!.total - lalu[1]!.total).toBeLessThanOrEqual(sisaPoin(m, pertama - 1, 'race'));
  });
});

describe('pelanggaran São Paulo', () => {
  const { sesi } = jalankan(rekaman());
  it('penalti beserta alasan dan sudah dijalani', () => {
    expect(penalti(sesi)).toMatchObject([{ mobil: '23', hukuman: '5 SECOND TIME PENALTY', alasan: 'REJOINING UNSAFELY', lap: 42, dijalani: true }, { mobil: '27', hukuman: '10 SECOND TIME PENALTY', lap: 53, dijalani: true }]);
  });
  it('track limits per pembalap', () => {
    const t = trackLimits(sesi), cam = t[0]!;
    expect(cam).toMatchObject({ mobil: '51', hitamPutih: true, terancam: true, sesudahBendera: 2 }); expect(cam.dihapus).toHaveLength(7);
    expect(t.find((x) => x.mobil === '12')!.dihapus.map((d) => [d.lap, d.tikungan])).toEqual([[20, 1], [24, 1], [63, 8]]);
  });
  it('insiden menyatukan rangkaian pesannya', () => {
    const i = insiden(sesi), alb = i.filter((x) => x.mobil.includes('23'));
    expect(alb.map((x) => x.status).sort()).toEqual(['penalti', 'selesai']);
    expect(i.find((x) => x.mobil.includes('30'))).toMatchObject({ mobil: ['16', '30'], tikungan: 12, status: 'sesudah-race' });
    expect(i.filter((x) => x.status === 'diselidiki' || x.status === 'dicatat')).toEqual([]);
  });
});
it('nama tim dari ketiga sumber bertemu di kunci yang sama', () => {
  expect(['Red Bull Racing', 'red_bull', 'Red Bull'].map((x) => tim(x).kunci)).toEqual(['red-bull', 'red-bull', 'red-bull']);
  expect(['Racing Bulls', 'rb', 'RB F1 Team', 'AlphaTauri'].map((x) => tim(x).kunci)).toEqual(Array(4).fill('racing-bulls'));
});
it('musim dengan hasil yang dipangkas memakai klasemen resmi', () => {
  // 1988 dalam bentuk kecil: B mengumpulkan lebih banyak poin, tetapi A juara karena hanya hasil terbaik yang dihitung.
  const p = (putaran: number, a: [number, number], b: [number, number]) => ({ putaran, jenis: 'race' as const, nama: `R${putaran}`, tanggal: '1988-01-01', hasil: [{ kode: 'A', nama: 'Ayrton Senna', tim: 'mclaren', posisi: a[0], poin: a[1] }, { kode: 'B', nama: 'Alain Prost', tim: 'mclaren', posisi: b[0], poin: b[1] }] });
  const m = { tahun: 1988, sumber: '', kalender: [], putaran: [p(1, [1, 9], [2, 6]), p(2, [9, 0], [2, 6]), p(3, [1, 9], [2, 7])] }, k = klasemenAkhir({ ...m, resmi: { pembalap: [{ nama: 'Ayrton Senna', posisi: 1, poin: 18 }, { nama: 'Alain Prost', posisi: 2, poin: 13 }], tim: [] } });
  expect(klasemenAkhir(m).pembalap.map((x) => x.kunci)).toEqual(['B', 'A']); expect(k.pembalap.map((x) => [x.kunci, x.total, x.tambah])).toEqual([['A', 18, 9], ['B', 13, 0]]);
});
