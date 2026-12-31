import { describe, expect, it } from 'vitest';
import { Pemberi, type Pemberitahuan, type Pilihan } from '../pemberitahuan.ts';
import type { Pesan } from '../pesan.ts';
import { Sesi } from '../sesi.ts';
import { pesanDariOpenF1 } from '../sumber/openf1-ke-pesan.ts';
import { bahan, rekaman } from './bantu.ts';

const jalan = (pesan: Pesan[], aktif: Pilihan[], favorit: string[]) => { const s = new Sesi(), b = new Pemberi(), h: Pemberitahuan[] = []; for (const p of pesan) h.push(...b.olah(s.terapkan(p), s, new Set(aktif), new Set(favorit))); return h; };
describe('pemberitahuan', () => {
  const race = rekaman();
  it('mati secara bawaan: tanpa pilihan tidak ada apa pun', () => expect(jalan(race, [], ['NOR'])).toEqual([]));
  it('favorit: hanya pembalap itu, jumlahnya wajar, dan tiap pit stop terdengar', () => {
    const h = jalan(race, ['favorit'], ['HAM']); expect(h.length).toBeGreaterThan(3); expect(h.length).toBeLessThan(60); expect(h.every((x) => /HAM/.test(x.teks))).toBe(true);
    const s = new Sesi(); for (const p of race) s.terapkan(p); expect(h.filter((x) => /keluar pit/.test(x.teks)).length).toBe(s.catat('44').pit.filter((p) => p.keluar !== null).length);
  });
  it('qualifying: tiap bagian dan red flag', () => {
    const h = jalan(pesanDariOpenF1(bahan('quali-sao-paulo')), ['bendera', 'mulai'], []).map((x) => x.teks);
    expect(h.filter((x) => /^Red flag/.test(x))).toHaveLength(2); for (const q of ['Q1', 'Q2', 'Q3']) expect(h).toContain(`${q} dimulai`);
  });
  it('kuning yang berkedip tidak menjadi rentetan', () => {
    const T = Date.parse('2027-03-14T15:00:00Z'), p: Pesan[] = [{ jenis: 'awal', terima: T, topik: { SessionInfo: { Key: 1, Name: 'Race', Type: 'Race' }, TrackStatus: { Status: '1' } } }];
    for (let i = 0; i < 12; i++) p.push({ jenis: 'ubah', terima: T + i * 1000, waktu: T + i * 1000, topik: 'TrackStatus', data: { Status: i % 2 ? '1' : '2' } });
    expect(jalan(p, ['bendera'], []).map((x) => x.teks)).toEqual(['Bendera kuning', 'Lintasan bersih']);
    p.push({ jenis: 'ubah', terima: T + 13_000, waktu: T + 13_000, topik: 'TrackStatus', data: { Status: '4' } }, { jenis: 'ubah', terima: T + 90_000, waktu: T + 90_000, topik: 'TrackStatus', data: { Status: '1' } });
    expect(jalan(p, ['sc'], []).map((x) => [x.teks, x.nada])).toEqual([['Safety Car keluar', 'bahaya'], ['Lintasan hijau, balapan lanjut', 'hijau']]);
  });
});
