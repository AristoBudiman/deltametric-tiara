import { describe, expect, it } from 'vitest';
import { daftar, gabung } from '../gabung.ts';
import { keBaris, uraiBaris, uraiBingkai } from '../pesan.ts';
import { uraiLapDihapus } from '../sesi.ts';
import { detik, median, tulisWaktu, uraiGap, utc, utcDariLokal } from '../waktu.ts';

describe('gabung', () => {
  it('memperbarui larik lewat objek berindeks dan memanjangkannya', () => {
    const d = { S: [{ v: 1, w: 2 }, { v: 3 }] };
    expect(gabung(d, { S: { 1: { v: 9 }, 3: { v: 4 } } })).toEqual({ S: [{ v: 1, w: 2 }, { v: 9 }, null, { v: 4 }] });
  });
  it('mengganti seluruh topik bila _kf, dan tidak menyimpan _kf', () => {
    expect(gabung({ a: 1, b: 2 }, { a: 3, _kf: true })).toEqual({ a: 3 });
    expect(gabung({ a: 1 }, { b: 2, _kf: false })).toEqual({ a: 1, b: 2 });
  });
  it('menghapus kunci lewat _deleted', () => expect(gabung({ a: 1, b: 2 }, { _deleted: ['a'] })).toEqual({ b: 2 }));
  it('tidak berbagi acuan dengan delta', () => {
    const delta = { a: { b: [1] } };
    const h = gabung({}, delta);
    h.a.b.push(2);
    expect(delta.a.b).toEqual([1]);
  });
  it('menolak kunci prototipe dan indeks liar', () => {
    gabung({}, JSON.parse('{"__proto__":{"jahat":1}}'));
    expect(({} as any).jahat).toBeUndefined();
    expect(gabung([], { 999999999: 1 })).toEqual([]);
  });
  it('daftar membaca larik dan objek berindeks dengan urutan angka', () => {
    expect(daftar({ 10: 'c', 2: 'b', x: 'y', 1: 'a' }).map(([, v]) => v)).toEqual(['a', 'b', 'c']);
    expect(daftar(['a', null, 'b'])).toEqual([[0, 'a'], [2, 'b']]);
    expect(daftar(undefined)).toEqual([]);
  });
});

describe('waktu', () => {
  it('mengurai waktu lap', () => {
    expect(detik('1:27.470')).toBeCloseTo(87.47);
    expect(detik('23.456')).toBeCloseTo(23.456);
    for (const x of ['', ' ', 'NaN', '1:', 'LAP 3', null, undefined]) expect(detik(x)).toBeNull();
  });
  it('menulis waktu tanpa pembulatan aneh', () => {
    expect(tulisWaktu(59.9996)).toBe('1:00.000');
    expect(tulisWaktu(87.47)).toBe('1:27.470');
    expect(tulisWaktu(5.2)).toBe('5.200');
  });
  it('mengenali semua bentuk gap di rekaman', () => {
    expect(uraiGap('+1.234')).toEqual({ jenis: 'detik', nilai: 1.234 });
    expect(uraiGap('+1:02.300')).toEqual({ jenis: 'detik', nilai: 62.3 });
    expect(uraiGap('LAP 12')).toEqual({ jenis: 'pemimpin' });
    for (const x of ['1 L', '1L', '+1 LAP']) expect(uraiGap(x)).toEqual({ jenis: 'putaran', nilai: 1 });
    expect(uraiGap('41L')).toEqual({ jenis: 'putaran', nilai: 41 });
    expect(uraiGap('')).toEqual({ jenis: 'tidak-ada' });
  });
  it('mengurai waktu UTC, tujuh angka pecahan, dan waktu lokal sirkuit', () => {
    expect(utc('2026-11-08T17:03:26.3718858Z')).toBe(Date.UTC(2026, 10, 8, 17, 3, 26, 371));
    expect(utc('2026-11-08T17:06:22')).toBe(Date.UTC(2026, 10, 8, 17, 6, 22));
    expect(utc('bukan')).toBeNull();
    expect(utcDariLokal('2026-11-08T14:00:00', '-03:00:00')).toBe(Date.UTC(2026, 10, 8, 17));
    expect(utcDariLokal('2026-12-06T17:00:00', '04:00:00')).toBe(Date.UTC(2026, 11, 6, 13));
  });
  it('median', () => { expect(median([3, 1, 2])).toBe(2); expect(median([4, 1, 2, 3])).toBe(2.5); expect(median([])).toBeNull(); });
});

describe('pesan', () => {
  it('mengurai bingkai campuran, melewati yang rusak, menyimpan sisa', () => {
    const b = uraiBingkai('{}\x1e{"type":6}\x1erusak{\x1e{"type":1,"target":"feed","arguments":["LapCount",{"CurrentLap":2},"2026-11-08T17:04:54.085Z"]}\x1e{"type":3,"result":{"A":1}}\x1e{"ty', 5);
    expect(b.siap).toBe(true);
    expect(b.pesan).toEqual([
      { jenis: 'ubah', terima: 5, waktu: Date.UTC(2026, 10, 8, 17, 4, 54, 85), topik: 'LapCount', data: { CurrentLap: 2 } },
      { jenis: 'awal', terima: 5, topik: { A: 1 } },
    ]);
    expect(b.sisa).toBe('{"ty');
    expect(b.galat).toBeNull();
  });
  it('melaporkan penolakan dan penutupan', () => {
    expect(uraiBingkai('{"type":7}\x1e', 0).galat).toBeTruthy();
    expect(uraiBingkai('{"type":3,"error":"ditolak"}\x1e', 0).galat).toBe('ditolak');
  });
  it('baris rekaman bolak-balik sama', () => {
    const p = { jenis: 'ubah', terima: 1_794_157_413_305, waktu: 1_794_157_411_000, topik: 'X', data: { a: 1 } } as const;
    expect(uraiBaris(keBaris(p))).toEqual(p);
    expect(uraiBaris('{"recv": 1, "fe')).toBeNull();
  });
  it('mengurai lap dihapus dalam semua bentuk yang ditemukan', () => {
    expect(uraiLapDihapus('CAR 18 (STR) TIME 1:42.680 DELETED - DOUBLE YELLOW AT TURN 3 LAP 4 16:29:11')).toEqual({ mobil: '18', waktu: 102.68, lap: 4, dihapus: true });
    expect(uraiLapDihapus('CAR 5 (BOR) LAP DELETED - TRACK LIMITS AT TURN 12 LAP 6 16:33:28')).toEqual({ mobil: '5', waktu: null, lap: 6, dihapus: true });
    expect(uraiLapDihapus('CAR 18 (STR) TIME 1:42.680 REINSTATED')).toMatchObject({ dihapus: false });
    expect(uraiLapDihapus('INCIDENT INVOLVING CAR 23 (ALB) NOTED')).toBeNull();
  });
});
