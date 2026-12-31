import { describe, expect, it } from 'vitest';
import { BAWAAN, bersinggungan, letakBiasa, letakUji, type Jendela, type Monitor } from '../letak.ts';

const m = (id: number, x: number, y: number, width: number, height: number): Monitor => ({ id, bounds: { x, y, width, height }, workArea: { x, y, width, height: height - 48 } });
const UTAMA = m(1, 0, 0, 1920, 1080);

describe('letak saat diuji', () => {
  it('satu monitor: tidak ada letak, jadi tidak ditampilkan', () => { expect(letakUji([UTAMA], 1)).toBeNull(); expect(letakUji([], 1)).toBeNull(); expect(letakUji([UTAMA], 9)).toBeNull(); });
  it('monitor yang menyalin layar utama tidak dihitung', () => expect(letakUji([UTAMA, m(2, 0, 0, 1920, 1080)], 1)).toBeNull());
  it.each([['kiri', m(2, -1536, 0, 1536, 864)], ['kanan', m(2, 1920, 0, 2560, 1440)], ['atas', m(2, 200, -900, 1600, 900)], ['bawah, kecil', m(2, 0, 1080, 800, 600)]])('monitor kedua di %s: tidak pernah menyentuh layar utama', (_, dua) => {
    const simpanan = [null, { x: 60, y: 50, width: 1100, height: 700 }, { x: -100, y: 10, width: 900, height: 700 }, { x: 1800, y: 0, width: 5000, height: 4000 }, { x: NaN, y: 0, width: 1, height: 1 }, { ...dua.workArea }];
    for (const s of simpanan) { const k = letakUji([UTAMA, dua], 1, s)!; expect(bersinggungan(k, UTAMA.bounds)).toBe(false); expect(k.x).toBeGreaterThanOrEqual(dua.workArea.x); expect(k.x + k.width).toBeLessThanOrEqual(dua.workArea.x + dua.workArea.width); expect(k.y + k.height).toBeLessThanOrEqual(dua.workArea.y + dua.workArea.height); }
  });
  it('letak yang sudah aman di monitor kedua dipertahankan', () => { const j = { x: -1500, y: 40, width: 1000, height: 700 }; expect(letakUji([UTAMA, m(2, -1536, 0, 1536, 864)], 1, j)).toEqual(j); });
});

describe('letak biasa', () => {
  const j: Jendela = { x: 60, y: 50, width: 1100, height: 700, besar: true, atas: false };
  it('memakai letak terakhir', () => expect(letakBiasa(j, UTAMA.workArea)).toEqual(j));
  it('monitornya sudah dicabut: hanya ukurannya', () => { const k = letakBiasa({ ...j, x: 4000 }, UTAMA.workArea); expect(k.x).toBeUndefined(); expect(k.width).toBe(1100); });
  it('berkas rusak: ukuran bawaan', () => { expect(letakBiasa(null, UTAMA.workArea)).toEqual(BAWAAN); expect(letakBiasa({} as Jendela, UTAMA.workArea)).toEqual(BAWAAN); });
});
