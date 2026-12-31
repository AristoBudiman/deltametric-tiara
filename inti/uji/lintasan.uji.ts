import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { JejakGps } from '../jejak.ts';
import { bangunSirkuit, Lintasan, selisihLingkar, type BerkasSirkuit } from '../lintasan.ts';
import { cocokkan } from '../peta.ts';

const folder = new URL('../../aset/sirkuit/', import.meta.url);
const sirkuit = readdirSync(folder).filter((f) => f.endsWith('.json')).map((f): BerkasSirkuit => JSON.parse(readFileSync(new URL(f, folder), 'utf8')));

/** Sirkuit buatan yang jawabannya diketahui: elips miring dengan tanjakan. */
const T0 = Date.parse('2026-06-01T12:00:00Z'), LAMA = 80_000;
const bentuk = (f: number) => { const a = 2 * Math.PI * f; return { x: 700 * Math.cos(a), y: 350 * Math.sin(a), z: 20 * Math.sin(a) }; };
const gps = new JejakGps([[1, 2, 3].flatMap((m) => Array.from({ length: 1800 }, (_, i) => {
  const t = i * 230 + m * 70, p = bentuk((t % LAMA) / LAMA);
  return { driver_number: m, date: new Date(T0 + t).toISOString(), x: p.x * 10, y: p.y * 10, z: p.z * 10 };
}))]);
const lap = [1, 2, 3].flatMap((m) => [1, 2, 3, 4].map((n) => ({ mobil: String(m), mulai: T0 + n * LAMA, selesai: T0 + (n + 1) * LAMA, sektor: [20, 40] as [number, number] })));
const h = bangunSirkuit({ kunci: 0, nama: 'uji', tempat: 'uji', sumber: { jenis: 'gps', keterangan: '', tahun: 2026, sesi: 0 } }, gps, lap, [])!;

describe('membangun sirkuit dari GPS buatan', () => {
  const L = new Lintasan(h.berkas);
  it('panjang, titik nol, arah, dan ketinggian benar', () => {
    expect(h.berkas.panjang).toBeGreaterThan(3370); // keliling elips 3.389,8 m
    expect(h.berkas.panjang).toBeLessThan(3400);
    const a = L.titik(0);
    expect(Math.hypot(a.x - 700, a.y)).toBeLessThan(4);
    expect(L.titik(30).y).toBeGreaterThan(20);
    expect(Math.max(...h.berkas.z)).toBeGreaterThan(19);
  });
  it('profil waktu dan sektor mengikuti mobil', () => {
    for (const f of [0.1, 0.25, 0.5, 0.8]) {
      const p = bentuk(f), s = L.proyeksi(p.x, p.y).s;
      expect(L.waktuDi(s)).toBeCloseTo(f * 80, 0);
      expect(Math.abs(selisihLingkar(L.jarakPada(f * 80), s, L.panjang))).toBeLessThan(5);
    }
    expect(h.berkas.sektor![0] / L.panjang).toBeCloseTo(0.25, 2);
    expect(h.berkas.sektor![1] / L.panjang).toBeCloseTo(0.75, 2);
  });
  it('arah utara ditemukan dari peta yang diputar', () => {
    const putar = 0.7;
    const peta = Array.from({ length: 90 }, (_, i): [number, number] => { const p = bentuk((i + 13) / 90), x = p.x + (i > 70 ? 40 : 0); return [x * Math.cos(putar) - p.y * Math.sin(putar), x * Math.sin(putar) + p.y * Math.cos(putar)]; });
    const c = cocokkan(L, peta);
    expect(c.searah).toBe(true);
    // Elips simetris terhadap setengah putaran, jadi dibandingkan modulo pi.
    expect(Math.abs(Math.sin(c.utara - (Math.PI / 2 - putar)))).toBeLessThan(0.05);
  });
  it('menolak bahan yang terlalu sedikit', () => expect(bangunSirkuit(h.berkas, gps, lap.slice(0, 2), [])).toBeNull());
});

describe.each(sirkuit.map((b) => [b.nama, b] as const))('sirkuit %s', (_, b) => {
  const L = new Lintasan(b);
  it('utuh dan masuk akal', () => {
    expect(b.panjang).toBeGreaterThan(3000); expect(b.panjang).toBeLessThan(7200);
    for (const a of [b.y, b.z, b.waktu!]) expect(a).toHaveLength(b.x.length);
    expect([b.x, b.y, b.z, b.waktu!].flat().every(Number.isFinite)).toBe(true);
    for (let i = 0; i < b.x.length; i++) { // tertutup, tanpa titik yang meloncat
      const j = (i + 1) % b.x.length, d = Math.hypot(b.x[j]! - b.x[i]!, b.y[j]! - b.y[i]!);
      expect(d).toBeGreaterThan(5); expect(d).toBeLessThan(12);
    }
    expect(b.utara).not.toBeNull();
    if (b.sumber.jenis === 'gps') { expect(b.pit).not.toBeNull(); expect(b.sektor![0]).toBeLessThan(b.sektor![1]); }
  });
  it('waktu dan jarak saling berbalik, dan lajunya laju mobil F1', () => {
    for (let s = 5; s < b.panjang; s += 97) {
      expect(L.jarakPada(L.waktuDi(s))).toBeCloseTo(s, 1);
      expect(L.lajuDi(s)).toBeGreaterThan(8); expect(L.lajuDi(s)).toBeLessThan(105);
    }
    expect(L.jarakPada(b.lap! * 2.5)).toBeGreaterThan(2 * b.panjang);
  });
});
