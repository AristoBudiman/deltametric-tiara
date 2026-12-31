import { describe, expect, it } from 'vitest';
import { JamAliran, PenjahitLive } from '../arus-live.ts';
import { keBaris, type Pesan } from '../pesan.ts';
import { Pemutar } from '../pemutar.ts';

const T = Date.parse('2027-02-24T07:00:00Z');
const awal: Pesan = { jenis: 'awal', terima: T, topik: { SessionInfo: { Key: 1 }, TrackStatus: { Status: '1' } } };
const ubah = (d: number): Pesan => ({ jenis: 'ubah', terima: T + d, waktu: T + d, topik: 'TrackStatus', data: { Status: String(d) } });
const b = (...p: Pesan[]) => p.map(keBaris), isi = (p: Pesan[] | null) => p?.map((x) => (x.jenis === 'ubah' ? x.waktu - T : 'awal'));

describe('PenjahitLive', () => {
  it('soket yang mendahului riwayat dijahit tanpa ganda', () => {
    const j = new PenjahitLive();
    expect(j.soket(1, 2, b(ubah(2), ubah(3)))).toBeNull();
    // Riwayat diambil sesudah ubah(2), jadi keduanya tumpang tindih satu baris.
    expect(isi(j.riwayat(1, b(awal, ubah(1), ubah(2))))).toEqual(['awal', 1, 2, 3]);
    expect(isi(j.soket(1, 4, b(ubah(4))))).toEqual([4]);
    expect(isi(j.soket(1, 3, b(ubah(3), ubah(4))))).toEqual([]);
  });
  it('celah dan sesi baru meminta riwayat lagi', () => {
    const j = new PenjahitLive(); j.riwayat(1, b(awal));
    expect(j.soket(1, 5, b(ubah(5)))).toBeNull(); expect(j.rangkaian).toBeNull();
    expect(isi(j.riwayat(1, b(awal, ubah(1), ubah(2), ubah(3), ubah(4))))).toEqual(['awal', 1, 2, 3, 4, 5]);
    expect(j.soket(2, 0, b(awal))).toBeNull(); expect(j.cocok(1, 6)).toBe(true); expect(j.cocok(2, 1)).toBe(false);
  });
});
describe('JamAliran', () => {
  it('tahan terhadap jam HP yang salah dan pesan yang datang terlambat', () => {
    const j = new JamAliran(), salah = 3_600_000; j.mulai(T, T + salah);
    expect(j.jam(T + salah + 500)).toBe(T + 500);
    for (let i = 1; i <= 50; i++) j.catat(T + i * 1000, T + salah + i * 1000 + (i % 10 ? 300 : 9000));
    expect(j.jam(T + salah + 60_300)).toBe(T + 60_000); expect(j.diam(T + salah + 64_000)).toBe(5000);
  });
});
describe('Pemutar.ikuti', () => {
  it('melewati pesan terakhir, menerima yang baru, dan bisa ditunda mundur', () => {
    const p = new Pemutar([awal, ubah(1000)]); p.ikuti(T + 5000, 16);
    expect([p.posisi, p.sesi.statusLintasan]).toEqual([T + 5000, '1000']);
    p.tambah([ubah(4900), ubah(6000)]); p.ikuti(T + 5100, 100); expect(p.sesi.statusLintasan).toBe('4900');
    p.ikuti(T + 6200, 1100); expect(p.sesi.statusLintasan).toBe('6000');
    p.ikuti(T + 1500, 16); expect([p.posisi, p.sesi.statusLintasan]).toEqual([T + 1500, '1000']);
    // Selisih kecil tidak memundurkan jam; ia menunggu.
    p.ikuti(T + 1200, 16); expect(p.posisi).toBe(T + 1500);
  });
});
