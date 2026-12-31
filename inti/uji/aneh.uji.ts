/** Data aneh: pesan hilang, tertukar, dan berisi nilai yang tidak masuk akal tidak boleh menghentikan apa pun. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { jarakPenuh, pertarungan, sisaWaktu } from '../cerita.ts';
import { eliminasi, gapPerLap, keluarPit, longRun, pitLoss } from '../hitungan.ts';
import { klasemen } from '../klasemen.ts';
import { banding, miniTercepat } from '../lapisan.ts';
import { laporan } from '../laporan.ts';
import { linimasa } from '../linimasa.ts';
import { Lintasan } from '../lintasan.ts';
import { papan } from '../papan.ts';
import { insiden, penalti, trackLimits } from '../pelanggaran.ts';
import { Pemberi } from '../pemberitahuan.ts';
import { Penaksir } from '../penaksir.ts';
import { Pemutar, waktuPesan } from '../pemutar.ts';
import type { Pesan } from '../pesan.ts';
import { prediksi } from '../prediksi.ts';
import { sedangTerbang, semuaStop, stintMobil, tertahan } from '../rincian.ts';
import { pesanDariOpenF1 } from '../sumber/openf1-ke-pesan.ts';
import { Sutradara } from '../sutradara.ts';
import { bahan, rekaman } from './bantu.ts';

const l = new Lintasan(JSON.parse(readFileSync('aset/sirkuit/14.json', 'utf8')));
const acak = (b: number) => () => (b = (b * 48271) % 2147483647) / 2147483647;
const ANEH = [null, '', 'xx', -5, 1e12, [], {}, true, 'LAP', '99:99.999', NaN, undefined];
/** Ganti satu nilai acak di kedalaman acak. */
function rusak(x: any, r: () => number): any { if (x === null || typeof x !== 'object') return ANEH[Math.floor(r() * ANEH.length)]; const k = Object.keys(x); if (!k.length || r() < 0.12) return ANEH[Math.floor(r() * ANEH.length)]; const i = k[Math.floor(r() * k.length)]!, y: any = Array.isArray(x) ? [...x] : { ...x }; y[i] = rusak(x[i], r); return y; }
function kacau(P: Pesan[], b: number, rusakF: number, hilang: number): Pesan[] { const r = acak(b), h: Pesan[] = []; for (const p of P) { if (h.length && r() < hilang) continue; h.push(p.jenis === 'ubah' && r() < rusakF ? { ...p, data: rusak(p.data, r) } : p); if (r() < hilang && h.length > 2) { const t = h.pop()!; h.splice(h.length - 1, 0, t); } } return h; }
function semua(P: Pesan[]): number {
  const t = new Penaksir(l), p = new Pemutar(P, t), b = new Pemberi(), d = new Sutradara(), N = 14; let n = 0;
  for (let i = 0; i <= N; i++) {
    p.lompat(p.mulai + ((p.akhir - p.mulai) * i) / N); const s = p.sesi, B = klasemen(s), f = new Set(['HAM']); n += B.length;
    jarakPenuh(s, B); pertarungan(s, B); sisaWaktu(s, p.posisi); eliminasi(s); gapPerLap(s); pitLoss(s); papan(s, B); penalti(s); insiden(s); trackLimits(s); semuaStop(s); sedangTerbang(s, B); d.pilih(s, B, p.posisi, f); prediksi(s, B, 20, 71); b.olah([{ jenis: 'status-lintasan', waktu: p.posisi, nilai: '2' }], s, new Set(['bendera', 'favorit']), f);
    B.forEach((x, j) => { keluarPit(s, x.nomor, 22); longRun(s, x.nomor); stintMobil(s, x.nomor); tertahan(s, B[j - 1], x); const q = t.taksir(x.nomor, p.posisi); if (q) expect(Number.isFinite(q.S)).toBe(true); if (j) banding(l, B[j - 1]!, x, null, null, [null, 1, 2], [3, null, 1]).teks(500); }); const m = miniTercepat(l, s, t.mini, String); m.teks(10); m.tebal(4000);
  }
  laporan(p.sesi, klasemen(p.sesi), null); linimasa(P); return n;
}
describe('data aneh', () => {
  const race = rekaman().slice(0, 26_000), kuali = pesanDariOpenF1(bahan('quali-sao-paulo'));
  it.each([1, 2, 3])('balapan dengan 4%% pesan rusak dan 2%% hilang, benih %i', (b) => { expect(semua(kacau(race, b * 7919, 0.04, 0.02))).toBeGreaterThan(100); });
  it.each([4, 5])('qualifying dengan 10%% pesan rusak, benih %i', (b) => { expect(semua(kacau(kuali, b * 7919, 0.1, 0.03))).toBeGreaterThan(100); });
  it('sesi yang dibatalkan: hanya keadaan awal, tanpa pembalap', () => { const T = Date.parse('2027-04-10T10:00:00Z'); expect(semua([{ jenis: 'awal', terima: T, topik: { SessionInfo: { Key: 5, Name: 'Practice 1', Type: 'Practice' }, SessionStatus: { Status: 'Aborted' } } }, { jenis: 'ubah', terima: T + 9e5, waktu: T + 9e5, topik: 'Heartbeat', data: {} }])).toBe(0); });
  it('pembalap pengganti yang datang di tengah sesi ikut tampil', () => { const T = Date.parse('2027-04-10T10:00:00Z'), p = new Pemutar([{ jenis: 'awal', terima: T, topik: { SessionInfo: { Key: 5, Name: 'Practice 1', Type: 'Practice' }, DriverList: { 4: { Tla: 'NOR' } }, TimingData: { Lines: { 4: { Position: '1' } } } } }, { jenis: 'ubah', terima: T + 1000, waktu: T + 1000, topik: 'DriverList', data: { 38: { Tla: 'BEG', TeamName: 'Ferrari' } } }, { jenis: 'ubah', terima: T + 2000, waktu: T + 2000, topik: 'TimingData', data: { Lines: { 38: { Position: '2', LastLapTime: { Value: '1:20.000' } } } } }]); p.lompat(p.akhir); expect(klasemen(p.sesi).map((x) => x.kode)).toEqual(['NOR', 'BEG']); });
  it('laptop tidur dua jam: live melompat ke saat ini tanpa memutar ulang yang terlewat sebagai kejadian', () => { const p = new Pemutar(race.slice(0, 400)); p.posisi = waktuPesan(race[399]!); expect(p.ikuti(p.posisi + 7_200_000, 250)).toEqual([]); expect(p.posisi).toBeGreaterThan(p.akhir); });
});
