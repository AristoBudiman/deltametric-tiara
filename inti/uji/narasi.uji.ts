import { expect, it } from 'vitest';
import { klasemen } from '../klasemen.ts';
import { laporan } from '../laporan.ts';
import { linimasa } from '../linimasa.ts';
import { narasi } from '../narasi.ts';
import { pesanDariOpenF1 } from '../sumber/openf1-ke-pesan.ts';
import { bahan, jalankan, rekaman } from './bantu.ts';
it.each([['São Paulo, rekaman asli yang dimulai sesudah start', rekaman()], ['São Paulo, OpenF1', pesanDariOpenF1(bahan('race-sao-paulo'))], ['Sprint Shanghai', pesanDariOpenF1(bahan('sprint-shanghai'))]] as const)('narasi %s: berurutan, dari lampu padam sampai pemenang', (_, pesan) => {
  const { sesi } = jalankan(pesan), B = klasemen(sesi), h = narasi(linimasa(pesan), laporan(sesi, B, null)); expect(h.length).toBeGreaterThan(3); expect(h.length).toBeLessThan(40);
  h.forEach((x, i) => { if (i) expect(x.waktu).toBeGreaterThanOrEqual(h[i - 1]!.waktu); expect(x.judul.length).toBeGreaterThan(3); expect(`${x.judul} ${x.isi}`).not.toMatch(/undefined|null|NaN/); if (x.mobil) expect(B.some((b) => b.nomor === x.mobil)).toBe(true); }); /* Rekaman yang terlambat mulai tidak boleh mengarang babak start. */ const start = linimasa(pesan).momen.some((m) => m.jenis === 'mulai'); expect(start).toBe(!/rekaman/.test(_)); expect(h[0]!.judul === 'Lampu padam').toBe(start); expect(`${h.at(-1)!.judul} ${h.at(-1)!.isi}`).toContain(B[0]!.kode);
});
