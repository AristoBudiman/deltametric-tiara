import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { balapanTerakhir, lamaTeks, pekan, sesiBerikut, type SesiKalender } from '../jadwal.ts';
import { JejakLap } from '../jejak-lap.ts';
import { linimasa } from '../linimasa.ts';
import { Lintasan } from '../lintasan.ts';
import { Pemutar } from '../pemutar.ts';
import { pesanDariOpenF1 } from '../sumber/openf1-ke-pesan.ts';

const J = 3_600_000, T = Date.UTC(2026, 11, 4), s = (kunci: number, jam: number, jenis: string, nama = jenis, batal = false): SesiKalender => ({ kunci, pertemuan: Math.floor(kunci / 10), mulai: T + jam * J, akhir: T + (jam + 2) * J, jenis, nama, tempat: 'x', negara: 'x', sirkuit: 1, namaSirkuit: 'x', batal });
describe('jadwal', () => {
  const j = [s(13, 50, 'Race'), s(11, 0, 'Practice', 'Practice 1'), s(12, 30, 'Race', 'Sprint'), s(21, 200, 'Race', 'Race', true), s(31, 400, 'Practice', 'Day 1')];
  it('balapan terakhir melewati Sprint dan yang batal', () => { expect(balapanTerakhir(j, T + 60 * J)!.kunci).toBe(13); expect(balapanTerakhir(j, T + 51 * J)).toBeNull(); expect(balapanTerakhir(j, T + 300 * J)!.kunci).toBe(13); expect(sesiBerikut(j, T + 60 * J)!.kunci).toBe(21); });
  it('pekan dikelompokkan', () => expect(pekan(j).map((p) => [p.pertemuan, p.sesi.length, p.sprint, p.tes, p.batal])).toEqual([[1, 3, true, false, false], [2, 1, false, false, true], [3, 1, false, true, false]]));
  it('lama ditulis dua satuan', () => expect([55 * 24 * J + 16 * J + 5, 3 * J + 5 * 60_000, 24 * J, 249_000, 9_000, 0].map(lamaTeks)).toEqual(['55 hari 16 jam', '3 jam 5 menit', '1 hari 0 jam', '4 menit 9 detik', '9 detik', '0 detik']));
});
describe('JejakLap', () => {
  const P = pesanDariOpenF1(JSON.parse(gunzipSync(readFileSync('uji/bahan/race-sao-paulo.json.gz')).toString()), null), p = new Pemutar(P); p.lompat(p.akhir);
  const l = new Lintasan(JSON.parse(readFileSync('aset/sirkuit/14.json', 'utf8'))), M = linimasa(P), g = new JejakLap(p.sesi, l, M.momen.find((x) => x.jenis === 'mulai')!.waktu);
  it('tidak pernah mundur dan tepat di garis saat lap selesai', () => {
    for (const m of ['1', '16', '18']) { let lalu = -Infinity; for (let t = g.mulai; t < g.akhir; t += 5000) { const x = g.pada(m, t)!; expect(x.S).toBeGreaterThanOrEqual(lalu - 0.01); lalu = x.S; } }
    const c = p.sesi.catatan['1']!.lap[29]!; expect(g.pada('1', c.selesai)!.S).toBeCloseTo(c.no * l.panjang, 0);
  });
  it('urutan di garis sama dengan posisi yang dicatat', () => {
    for (const no of [10, 40, 70]) { const t = M.lap[no - 1]!.waktu + 1, u = g.urutan(t)[0]!; expect(p.sesi.catatan[u.mobil]!.lap.find((x) => x.no === no)!.posisi).toBe(1); }
    expect(g.pada('77', g.mulai + 200_000)?.yakin ?? 0).toBe(0);
  });
});
