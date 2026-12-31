import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { klasemen } from '../klasemen.ts';
import { laporan, type Laporan } from '../laporan.ts';
import { lapPada, linimasa, momenTv, type Linimasa } from '../linimasa.ts';
import type { Musim } from '../musim.ts';
import { Pemutar } from '../pemutar.ts';
import { uraiBaris, type Pesan } from '../pesan.ts';
import { pesanDariOpenF1 } from '../sumber/openf1-ke-pesan.ts';
import type { BahanSesi } from '../sumber/openf1.ts';

const baca = (f: string) => gunzipSync(readFileSync(f)).toString('utf8'), json = <T>(f: string) => JSON.parse(baca(f)) as T;
let P: Pesan[], b: BahanSesi, p: Pemutar, L: Laporan, M: Linimasa, m: Musim;
beforeAll(() => {
  P = baca('uji/rekaman/sao-paulo-2026-race.jsonl.gz').split('\n').flatMap((l) => uraiBaris(l) ?? []); b = json('uji/bahan/race-sao-paulo.json.gz'); m = json('uji/bahan/musim-2026.json.gz');
  p = new Pemutar(P); p.lompat(p.akhir); L = laporan(p.sesi, klasemen(p.sesi), m.putaran.find((x) => x.jenis === 'race' && x.tanggal === '2026-11-08')!.hasil); M = linimasa(P);
});
describe('laporan balapan São Paulo 2026', () => {
  it('urutan dan poin sama dengan hasil resmi', () => {
    expect(L.resmi).toBe(true); const nomor = new Map(L.baris.map((x) => [Number(x.nomor), x]));
    for (const h of b.hasil) if (h.position) expect([h.driver_number, nomor.get(h.driver_number)!.posisi, nomor.get(h.driver_number)!.poin]).toEqual([h.driver_number, h.position, h.points]);
  });
  it('grid, pole, dan lap tercepat sama dengan OpenF1', () => {
    const grid = new Map(b.grid.map((g) => [String(g.driver_number), g.position])), beda = L.baris.filter((x) => grid.get(x.nomor) !== x.grid).map((x) => [x.kode, x.grid, grid.get(x.nomor)]);
    expect(beda.length).toBeLessThanOrEqual(6); expect(L.pole!.kode).toBe('NOR'); // sisanya penalti grid sesudah qualifying
    const cepat = b.lap.filter((l) => l.lap_duration).sort((x, y) => x.lap_duration! - y.lap_duration!)[0]!; expect([Number(L.tercepat!.nomor), L.tercepat!.lap]).toEqual([cepat.driver_number, cepat.lap_number]); expect(L.tercepat!.waktu).toBeCloseTo(cepat.lap_duration!, 3);
  });
  it('jumlah lap memimpin genap satu balapan', () => { const n = L.baris.reduce((a, x) => a + x.memimpin, 0); expect(n).toBeGreaterThanOrEqual(69); expect(n).toBeLessThanOrEqual(73); });
  it('tanpa hasil resmi memakai urutan di garis', () => { const x = laporan(p.sesi, klasemen(p.sesi), null); expect([x.resmi, x.baris[0]!.kode, x.baris[0]!.poin]).toEqual([false, 'NOR', null]); });
});
describe('linimasa', () => {
  it('status sesi di keadaan awal tidak menghilangkan momen, dan lanjutan red flag bukan start', () => {
    const T = Date.UTC(2027, 1, 24), u = (d: number, topik: string, data: any): Pesan => ({ jenis: 'ubah', terima: T + d, waktu: T + d, topik, data });
    const awal = (Status: string): Pesan => ({ jenis: 'awal', terima: T, topik: { SessionInfo: { Key: 1, Type: 'Race', Name: 'Race' }, SessionStatus: { Status }, DriverList: { 1: { Tla: 'NOR' } }, TimingData: { Lines: { 1: { Position: '1' } } } } });
    const isi = (s: string) => linimasa([awal(s), u(1000, 'SessionStatus', { Status: 'Started' }), u(2000, 'TimingData', { Lines: { 1: { Retired: true } } })]).momen.map((x) => x.jenis);
    expect(isi('Inactive')).toEqual(['mulai', 'tersingkir']); expect(isi('Aborted')).toEqual(['tersingkir']); expect(isi('Started')).toEqual(['tersingkir']);
  });
  it('lap urut sampai akhir dan bendera berpasangan', () => {
    expect(M.lap.map((x) => x.no)).toEqual(Array.from({ length: 71 }, (_, i) => i + 1)); for (let i = 1; i < M.lap.length; i++) expect(M.lap[i]!.waktu).toBeGreaterThan(M.lap[i - 1]!.waktu);
    expect(M.babak.map((x) => x.jenis)).toEqual(['kuning', 'kuning', 'kuning', 'kuning']); for (const x of M.babak) expect(x.sampai).toBeGreaterThan(x.dari);
    expect(M.momen.filter((x) => x.jenis === 'finis')).toHaveLength(1); expect(M.momen.filter((x) => x.jenis === 'tersingkir').length).toBeGreaterThanOrEqual(2);
    expect(lapPada(M, M.lap[25]!.waktu + 1000)).toBe(M.lap[26]!.no);
  });
  it('lampu padam untuk menyamakan dengan TV', () => {
    const d = new Pemutar(P); d.lompat(d.mulai + 40 * 60_000); const t = momenTv(d.sesi, P); expect(t.putaran!.lap).toBe(71);
    const q = pesanDariOpenF1(b, null); expect(momenTv(p.sesi, q).lampu).not.toBeNull();
  });
});
