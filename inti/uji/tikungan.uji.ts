import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Lintasan, type BerkasSirkuit } from '../lintasan.ts';
import { jangkar, puncak, tikungan } from '../tikungan.ts';
const baca = (k: string | number) => JSON.parse(readFileSync(`aset/sirkuit/${k}.json`, 'utf8')) as BerkasSirkuit, l = new Lintasan(baca(14));
describe('tikungan bernomor', () => {
  it('contoh yang menyimpang dan nomor yang melanggar urutan dibuang', () => { const h = jangkar(l, [{ no: 1, s: 360, jarak: 2 }, { no: 1, s: 380, jarak: 3 }, { no: 1, s: 2500, jarak: 3 }, { no: 4, s: 1460, jarak: 1 }, { no: 4, s: 1470, jarak: 1 }, { no: 5, s: 900, jarak: 4 }, { no: 7, s: 2080, jarak: 200 }]); expect(h.map((x) => x.no)).toEqual([1, 4]); expect(h[0]!.s).toBeCloseTo(370, -2); });
  it('melewati garis finis dihitung sebagai berdekatan', () => { const P = l.panjang, h = jangkar(l, [{ no: 1, s: P - 10, jarak: 1 }, { no: 1, s: 20, jarak: 1 }, { no: 1, s: 10, jarak: 1 }]); expect(h).toHaveLength(1); });
  it('ditarik ke puncak tikungan di dekatnya', () => { const t = tikungan(l, [{ no: 1, s: 385, jarak: 2 }])[0]!; expect(puncak(l).some((p) => Math.abs(p.s - t.s) < 1)).toBe(true); });
  it('semua berkas: nomor dan jarak naik bersama, di dalam lintasan', () => { let ada = 0; for (const f of readdirSync('aset/sirkuit')) { const b = baca(f.replace('.json', '')), t = b.tikungan ?? []; ada += t.length; t.forEach((x, i) => { expect([f, x.s >= 0 && x.s < b.panjang]).toEqual([f, true]); if (i) expect([f, x.no > t[i - 1]!.no && x.s > t[i - 1]!.s]).toEqual([f, true]); }); if (b.sumber.jenis === 'peta') expect(t).toEqual([]); } expect(ada).toBeGreaterThan(100); });
});
