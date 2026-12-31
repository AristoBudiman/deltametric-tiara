import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { JejakGps, JejakTelemetri } from '../jejak.ts';
import { Lintasan } from '../lintasan.ts';
import { diTempat, selisihDi, telemetriLap } from '../telemetri.ts';

const l = new Lintasan(JSON.parse(readFileSync('aset/sirkuit/14.json', 'utf8'))), T0 = Date.parse('2026-11-08T17:00:00Z'), iso = (t: number) => new Date(t).toISOString();
/** Mobil yang melaju tetap `v` meter per detik sejak garis, dengan contoh serapat data asli. */
const jejak = (mobil: number, v: number, lubang = false) => {
  const lama = (l.panjang / v) * 1000, n = Math.ceil(lama / 270) + 4, at = Array.from({ length: n }, (_, i) => T0 - 500 + i * 270).filter((t) => !lubang || t < T0 + 20_000 || t > T0 + 50_000);
  return { selesai: T0 + lama, waktu: lama / 1000, lokasi: at.map((t) => { const p = l.titik(((t - T0) / 1000) * v); return { driver_number: mobil, date: iso(t), x: p.x * 10, y: p.y * 10, z: p.z * 10 }; }), mobil: at.map((t) => ({ driver_number: mobil, date: iso(t), speed: v * 3.6, n_gear: 6, throttle: 104, brake: 0, rpm: 10_000 })) };
};
const a = jejak(1, 60), b = jejak(2, 57), c = jejak(3, 60, true), gps = new JejakGps([a.lokasi, b.lokasi, c.lokasi]), tel = new JejakTelemetri([a.mobil, b.mobil, c.mobil]);

it('GPS dan telemetri yang diringkas kembali sama dalam ketelitian sumbernya', () => {
  const g = JejakGps.buka(gps.kemas().buffer as ArrayBuffer), v = JejakTelemetri.buka(tel.kemas().buffer as ArrayBuffer); expect(g.mobil).toEqual(gps.mobil);
  for (const m of ['1', '2']) for (let t = T0; t < T0 + 60_000; t += 777) { const p = gps.titik(m, t)!, q = g.titik(m, t)!; expect(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)).toBeLessThan(0.15); expect(v.pada(m, t)!.kecepatan).toBeCloseTo(tel.pada(m, t)!.kecepatan, -0.31); expect(v.pada(m, t)!.rpm).toBe(10_000); }
  expect(JejakGps.buka(new JejakGps([]).kemas().buffer as ArrayBuffer).mobil).toEqual([]);
});
describe('telemetri satu putaran', () => {
  const A = telemetriLap(gps, tel, l, '1', a)!, B = telemetriLap(gps, tel, l, '2', b)!;
  it('jarak naik terus dan sesuai waktunya', () => { expect(A.every((p, i) => !i || p.s >= A[i - 1]!.s)).toBe(true); for (const s of [200, 1500, 3000, 4200]) expect(Math.abs(diTempat(A, s).t - s / 60)).toBeLessThan(0.12); expect(diTempat(A, 1000).gas).toBe(100); });
  it('selisih dihitung di tempat yang sama', () => { for (const s of [1000, 2500, 4000]) expect(Math.abs(selisihDi(A, B, s) - (s / 57 - s / 60))).toBeLessThan(0.15); });
  it('lap berlubang dan lap tanpa waktu ditolak', () => { expect(telemetriLap(gps, tel, l, '3', c)).toBeNull(); expect(telemetriLap(gps, tel, l, '1', { selesai: a.selesai, waktu: null })).toBeNull(); });
});
