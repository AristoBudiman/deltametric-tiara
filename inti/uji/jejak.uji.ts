import { describe, expect, it } from 'vitest';
import { JejakGps, JejakTelemetri } from '../jejak.ts';

const T = Date.parse('2026-11-08T17:50:00Z');
const l = (d: number, x: number, y = 100, z = 50) => ({ driver_number: 1, date: new Date(T + d).toISOString(), x, y, z });

describe('jejak GPS', () => {
  const g = new JejakGps([[l(1000, 200), l(0, 100), l(0, 100)], [l(500, 0, 0, 0), l(9000, 500)]]);
  it('urut, tanpa kembar dan tanpa titik kosong, dalam meter', () => {
    expect(g.mobil).toEqual(['1']);
    expect(g.jumlah('1')).toBe(3);
    expect(g.titik('1', T + 500)).toEqual({ x: 15, y: 10, z: 5 });
  });
  it('tidak menjembatani lubang panjang dan tidak menebak di luar data', () => {
    for (const t of [T - 1, T + 5000, T + 9001]) expect(g.titik('1', t)).toBeNull();
    expect(g.titik('1', T + 9000)).toMatchObject({ x: 50 });
    expect(g.titik('99', T)).toBeNull();
  });
  it('potongan rentang inklusif', () => expect(g.potongan('1', T, T + 1000).map((p) => p.x)).toEqual([10, 20]));
});

it('telemetri hanya berlaku selama masih baru', () => {
  const v = new JejakTelemetri([[{ driver_number: 1, date: new Date(T).toISOString(), speed: 300, n_gear: 8, throttle: 100, brake: 0, rpm: 11000 }]]);
  expect(v.pada('1', T + 1000)).toEqual({ kecepatan: 300, gigi: 8, gas: 100, rem: 0, rpm: 11000 });
  expect(v.pada('1', T + 4000)).toBeNull();
});
