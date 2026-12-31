import { expect, it } from 'vitest';
import { bahanMusim, jalankan, rekaman } from '../../inti/uji/bantu.ts';
import { klasemen } from '../../inti/klasemen.ts';
import { laporan } from '../../inti/laporan.ts';
import { hasilResmi } from '../src/data/musim.ts';
it('sesudah finis, hasil resmi menggantikan urutan di garis, termasuk penalti susulan', () => {
  const { sesi } = jalankan(rekaman()), m = bahanMusim(2026), r = hasilResmi(m, sesi)!, B = klasemen(sesi), di = (k: string) => B.findIndex((b) => b.kode === k), resmi = (k: string) => r.hasil.find((h) => h.kode === k)!.posisi;
  expect(r.nama).toMatch(/Paulo|Brazil/); expect(di('LEC')).toBeLessThan(di('LAW')); expect(resmi('LEC')).toBeGreaterThan(resmi('LAW')); const l = laporan(sesi, B, r.hasil); expect(l.resmi).toBe(true); expect(l.baris.filter((b) => b.digaris).map((b) => b.kode).sort()).toEqual(['LAW', 'LEC']);
  expect(hasilResmi({ ...m, putaran: m.putaran.filter((p) => p !== r) }, sesi)).toBeNull();
});
