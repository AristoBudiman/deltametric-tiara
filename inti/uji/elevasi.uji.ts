import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { elevasi, pembesaran, selangKontur } from '../elevasi.ts';
import { Lintasan, type BerkasSirkuit } from '../lintasan.ts';

/** Lingkaran 4 km dengan ketinggian yang rumusnya diketahui. */
const n = 400, P = 4000, buat = (z: (s: number) => number) => new Lintasan({
  x: Array.from({ length: n }, (_, i) => 636.6 * Math.cos((2 * Math.PI * i) / n)), y: Array.from({ length: n }, (_, i) => 636.6 * Math.sin((2 * Math.PI * i) / n)),
  z: Array.from({ length: n }, (_, i) => z((i * P) / n)), panjang: P,
} as BerkasSirkuit);
const gelombang = (s: number) => 20 * Math.sin((2 * Math.PI * s) / P); // tercuram 2π·20/4000 = 3,14 % di s = 0

describe('elevasi', () => {
  it('beda tinggi, letak puncak, dan kemiringan sama dengan rumusnya', () => {
    const e = elevasi(buat(gelombang));
    expect(e.beda).toBeCloseTo(40, 1); expect(e.tertinggi.s).toBeCloseTo(1000, 0); expect(e.terendah.s).toBeCloseTo(3000, 0);
    expect(e.tanjakan.persen).toBeCloseTo(3.14, 1); expect(e.turunan.persen).toBeCloseTo(-3.14, 1);
    expect(e.tanjakan.s).toBeCloseTo(0, 0); expect(e.turunan.s).toBeCloseTo(2000, 0);
  });
  it('riak GPS 0,3 m tidak terbaca sebagai tanjakan', () => {
    const e = elevasi(buat((s) => gelombang(s) + (Math.round(s / 10) % 2 ? 0.3 : -0.3)));
    expect(e.tanjakan.persen).toBeLessThan(3.6); // selisih antartitik saja sudah 6 % bila tidak diratakan
  });
  it('lintasan tanpa ketinggian ditandai, tidak dikarang', () => {
    const e = elevasi(buat(() => 0));
    expect([e.ada, e.beda, e.tanjakan.persen]).toEqual([false, 0, 0]); expect(pembesaran(0, 1000)).toBe(1);
  });
  it('pembesaran di antara 1 dan 4 kali', () => {
    expect(pembesaran(3, 1500)).toBe(4); expect(pembesaran(100, 1500)).toBe(2.3); expect(pembesaran(900, 1500)).toBe(1);
    expect([selangKontur(102), selangKontur(43), selangKontur(3)]).toEqual([10, 5, 2]);
  });
  it('sirkuit yang dikenal bergunung dan datar terbaca begitu', () => {
    const f = new URL('../../aset/sirkuit/', import.meta.url), e = new Map(readdirSync(f).filter((x) => /^\d+\.json$/.test(x)).map((x) => { const b: BerkasSirkuit = JSON.parse(readFileSync(new URL(x, f), 'utf8')); return [b.nama, elevasi(new Lintasan(b))]; }));
    const cari = (k: RegExp) => [...e].find(([x]) => k.test(x))![1];
    // Angka yang dikenal umum: Spa sekitar 100 m, Spielberg sekitar 65 m, Interlagos sekitar 43 m, Melbourne hampir datar.
    expect(cari(/spa/i).beda).toBeGreaterThan(95); expect(cari(/spa/i).beda).toBeLessThan(110);
    // Tanpa GPS, dari Copernicus DEM.
    for (const k of [/algarve/i, /istanbul/i]) { expect(cari(k).beda).toBeGreaterThan(20); expect(cari(k).beda).toBeLessThan(50); expect(Math.abs(cari(k).turunan.persen)).toBeLessThan(16); }
    expect(cari(/spielberg|red bull/i).beda).toBeCloseTo(64, -1); expect(cari(/interlagos/i).beda).toBeCloseTo(43, -1); expect(cari(/melbourne/i).beda).toBeLessThan(6);
  });
});
