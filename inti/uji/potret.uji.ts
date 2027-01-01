import { describe, expect, it } from 'vitest';
import { PenjahitLive } from '../arus-live.ts';
import { uraiBaris, type Pesan } from '../pesan.ts';
import { Pemutar } from '../pemutar.ts';
import { Pengumpul } from '../potret.ts';

const T = Date.parse('2027-03-07T04:00:00Z');
const awal = (k = 1): Pesan => ({ jenis: 'awal', terima: T, topik: { SessionInfo: { Key: k }, TimingData: { Lines: { 1: { Position: '1', InPit: false } } } } });
const ubah = (d: number, data: any, topik = 'TimingData'): Pesan => ({ jenis: 'ubah', terima: T + d, waktu: T + d, topik, data });
const isi = (b: string) => { const p = uraiBaris(b)!; return p.jenis === 'awal' ? p : null; };

describe('Pengumpul', () => {
  it('potret berisi keadaan gabungan, dan umurnya dari jam penerima', () => {
    const k = new Pengumpul(); k.tambah([awal(), ubah(1000, { Lines: { 1: { InPit: true } } }), ubah(2000, { Lines: { 4: { Position: '2' } } })], 500);
    const p = k.potret(3500)!; expect([p.rangkaian, p.jumlah, p.umur]).toEqual([1, 3, 3000]);
    expect(isi(p.baris)).toMatchObject({ terima: T + 2000, topik: { TimingData: { Lines: { 1: { Position: '1', InPit: true }, 4: { Position: '2' } } } } });
  });
  it('sesi baru memulai rangkaian baru, sambung ulang tidak', () => {
    const k = new Pengumpul(); expect(k.tambah([awal(), ubah(1, {})], 0)).toMatchObject([{ rangkaian: 1, dari: 0 }]);
    expect(k.tambah([awal(), ubah(2, {})], 0)).toMatchObject([{ rangkaian: 1, dari: 2 }]); expect(k.jumlah).toBe(4);
    const g = k.tambah([ubah(3, {}), awal(2), ubah(4, {})], 0); expect(g.map((x) => [x.rangkaian, x.dari, x.baris.length])).toEqual([[1, 4, 1], [2, 0, 2]]); expect([k.jumlah, k.ekor.length]).toEqual([2, 2]);
  });
  it('dipulihkan dari baris tersimpan menghasilkan keadaan yang sama', () => {
    const a = new Pengumpul(), b = new Pengumpul(); a.tambah([awal(), ubah(1000, { Lines: { 1: { InPit: true } } })], 0); b.pulihkan(a.ekor.flatMap((x) => uraiBaris(x) ?? [])); expect(b.topik).toEqual(a.topik); expect(b.waktu).toBe(a.waktu);
  });
  it('tanpa pesan tidak ada potret', () => { expect(new Pengumpul().potret(0)).toBeNull(); });
});
describe('layar yang mulai dari potret', () => {
  it('penjahit melanjutkan dari nomor potret dan mengenali celah', () => {
    const k = new Pengumpul(), j = new PenjahitLive(); k.tambah([awal(), ubah(1, {}), ubah(2, {})], 0); j.potret(1, 3);
    const g = k.tambah([ubah(3, {})], 0)[0]!; expect(j.soket(1, g.dari, g.baris)).toHaveLength(1); expect(j.soket(1, 9, g.baris)).toBeNull();
  });
  it('riwayat menggantikan potret tanpa menggeser jam layar', () => {
    const semua = [awal(), ubah(1000, { Lines: { 1: { InPit: true } } }), ubah(5000, { Lines: { 1: { InPit: false } } })], k = new Pengumpul(); k.tambah(semua, 0);
    const p = new Pemutar([uraiBaris(k.potret(0)!.baris)!]); p.ikuti(T + 9000, 16); expect(p.sesi.catatan[1]!.pit).toEqual([]);
    p.ganti(semua); expect(p.posisi).toBe(T + 9000); expect(p.sesi.catatan[1]!.pit).toMatchObject([{ masuk: T + 1000, keluar: T + 5000 }]);
    p.tambah([ubah(9500, {}, 'LapCount')]); p.ikuti(T + 9600, 600); expect(p.sesi.topik.LapCount).toEqual({});
  });
});
