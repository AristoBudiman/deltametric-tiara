import { beforeAll, expect, it } from 'vitest';
import { klasemen, type Baris } from '../klasemen.ts';
import { jarakKe, papan, type Papan } from '../papan.ts';
import type { Sesi } from '../sesi.ts';
import { bahan, jalankan, rekaman } from './bantu.ts';

let s: Sesi, B: Baris[], p: Papan;
beforeAll(() => { s = jalankan(rekaman()).sesi; B = klasemen(s); p = papan(s, B); });
it('sektor terbaik sesi cocok dengan OpenF1', () => {
  const o = bahan('race-sao-paulo');
  [1, 2, 3].forEach((i) => { const baik = o.lap.map((l) => ({ w: (l as any)[`duration_sector_${i}`] as number | null, m: String(l.driver_number) })).filter((x) => x.w).sort((a, b) => a.w! - b.w!)[0]!; expect(p.sektor[i - 1]!.waktu).toBeCloseTo(baik.w!, 3); expect(o.lap.some((l) => String(l.driver_number) === p.sektor[i - 1]!.mobil && (l as any)[`duration_sector_${i}`] === baik.w)).toBe(true); });
});
it('kecepatan, cuaca, dan perubahan dari grid terisi', () => {
  const lap = bahan('race-sao-paulo').lap; expect(p.lajuTercepat.ST!.nilai).toBe(Math.max(...lap.map((l) => l.st_speed ?? 0))); expect(p.lajuTercepat.I1!.nilai).toBe(Math.max(...lap.map((l) => l.i1_speed ?? 0))); expect([...p.baris.values()].filter((x) => x.laju.ST).length).toBeGreaterThan(18);
  expect(s.cuaca.length).toBeGreaterThan(60); expect(s.cuaca.every((c, i) => !i || c.waktu > s.cuaca[i - 1]!.waktu)).toBe(true); expect([...p.baris.values()].some((x) => x.dariGrid !== null)).toBe(true);
});
it('bacaan sensor aspal yang nol dibuang', () => { const x = jalankan([{ jenis: 'awal', terima: 1, topik: {} }, ...[30, 0, 31].map((t, i) => ({ jenis: 'ubah' as const, terima: i, waktu: 1e12 + i * 60_000, topik: 'WeatherData', data: { AirTemp: '22', TrackTemp: String(t) } }))]).sesi; expect(x.cuaca.map((c) => c.aspal)).toEqual([30, 31]); });
it('jarak terhadap pemimpin, mobil di depan, dan pembalap mana pun', () => {
  const [a, b, c] = B as [Baris, Baris, Baris], g = (x: Baris) => (x.gap.jenis === 'detik' ? x.gap.nilai : 0);
  expect(jarakKe(B, a, 'pemimpin', true)).toBe(0); expect(jarakKe(B, a, 'depan', true)).toBeNull(); expect(jarakKe(B, c, 'depan', true)).toBeCloseTo(g(c) - g(b)); expect(jarakKe(B, a, { mobil: c.nomor }, true)).toBeCloseTo(-g(c));
  const jauh = B.find((x) => x.gap.jenis === 'putaran')!; expect(jarakKe(B, jauh, 'pemimpin', true)).toBeNull(); expect(jarakKe(B, b, { mobil: '999' }, true)).toBeNull();
});
