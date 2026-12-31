import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { banding, kecepatan, kemiringan, miniTercepat } from '../lapisan.ts';
import { elevasi } from '../elevasi.ts';
import { klasemen } from '../klasemen.ts';
import { Lintasan } from '../lintasan.ts';
import { papan } from '../papan.ts';
import { LetakMini } from '../penaksir.ts';
import type { TitikLap } from '../telemetri.ts';
import { jalankan, rekaman } from './bantu.ts';

const l = new Lintasan(JSON.parse(readFileSync('aset/sirkuit/14.json', 'utf8'))), { sesi, kejadian } = jalankan(rekaman()), B = klasemen(sesi), kode = (m: string) => B.find((b) => b.nomor === m)!.kode;
describe('lapisan lensa', () => {
  it('kecepatan acuan: tebal dalam rentang, dan lurusan lebih cepat daripada tikungan', () => { const k = kecepatan(l, null, 'NOR'); for (let s = -50; s < l.panjang + 50; s += 37) { expect(k.tebal(s)).toBeGreaterThanOrEqual(0); expect(k.tebal(s)).toBeLessThanOrEqual(1); } expect(k.tebal(100)).toBeGreaterThan(k.tebal(3186)); expect(k.sumber).toMatch(/bukan mobil tertentu/); });
  it('kemiringan: tempat tercuram sama dengan hitungan elevasi', () => { const k = kemiringan(l), e = elevasi(l); expect(k.teks(e.tanjakan.s)).toMatch(/^Menanjak/); expect(k.rona(e.turunan.s)).toEqual({ jenis: 'turun' }); expect(Number(/([\d.]+)%/.exec(k.teks(e.tanjakan.s))![1])).toBeCloseTo(e.tanjakan.persen, 0); });
  it('mini-sektor: pemegangnya mobil yang terakhir mendapat ungu, dan semua ruas terisi', () => {
    const m = new LetakMini(l); m.bentuk([7, 8, 7]); const k = miniTercepat(l, sesi, m, kode); for (let s = 5; s < l.panjang; s += 50) expect(k.rona(s).jenis).toBe('mobil');
    const akhir = kejadian.filter((x) => x.jenis === 'mini' && x.sektor === 1 && x.segmen === 3 && x.status === 2051).at(-1)!; expect(k.teks((m.letak(1, 2)! + m.letak(1, 3)!) / 2)).toContain(kode((akhir as { mobil: string }).mobil));
  });
  it('banding tanpa telemetri memakai sektor terbaik', () => { const P = papan(sesi, B), a = B[0]!, b = B[5]!, sa = P.baris.get(a.nomor)!.sektor, sb = P.baris.get(b.nomor)!.sektor, k = banding(l, a, b, null, null, sa, sb), d = sb[0]! - sa[0]!; expect(k.rona(100)).toEqual({ jenis: 'mobil', nomor: d > 0 ? a.nomor : b.nomor }); expect(k.teks(100)).toContain(Math.abs(d).toFixed(3)); });
  it('banding dengan telemetri: yang lebih cepat di sebuah ruas mendapat warnanya', () => {
    const buat = (v: (s: number) => number): TitikLap[] => { const h: TitikLap[] = []; let t = 0; for (let s = 0; s <= l.panjang; s += 5) { h.push({ s, t, kecepatan: v(s) * 3.6, gigi: 5, gas: 100, rem: 0 }); t += 5 / v(s); } return h; };
    const k = banding(l, B[0]!, B[1]!, buat((s) => (s < 2000 ? 62 : 58)), buat(() => 60), [], []); expect(k.rona(1000)).toEqual({ jenis: 'mobil', nomor: B[0]!.nomor }); expect(k.rona(3000)).toEqual({ jenis: 'mobil', nomor: B[1]!.nomor }); expect(k.teks(1000)).toMatch(new RegExp(`^${B[0]!.kode} 7 km/jam`));
  });
});
