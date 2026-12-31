import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Lintasan, type BerkasSirkuit } from '../lintasan.ts';
import { Gerak, Penaksir, selaraskan } from '../penaksir.ts';
import { Pemutar } from '../pemutar.ts';
import { pesanDariOpenF1 } from '../sumber/openf1-ke-pesan.ts';
import { bahan, rekaman } from './bantu.ts';

const berkas = (k: number): BerkasSirkuit => JSON.parse(readFileSync(new URL(`../../aset/sirkuit/${k}.json`, import.meta.url), 'utf8'));
const L = new Lintasan(berkas(14));

describe('rekaman asli', () => {
  const p = new Penaksir(L), v = new Pemutar(rekaman(), p);
  it('masuk di tengah sesi: semua mobil langsung punya letak', () => {
    v.lompat(v.mulai + 1000);
    expect(v.sesi.mobil.filter((m) => p.taksir(m, v.posisi)).length).toBeGreaterThan(18);
  });
  it('yang digambar tidak pernah mundur dan tidak meloncat', () => {
    v.lompat(v.mulai + 300_000);
    v.berjalan = true;
    const g = new Map(v.sesi.mobil.map((m) => [m, new Gerak(L)])), lalu = new Map<string, number>();
    let terjauh = 0;
    for (let i = 0; i < 6000; i++) {
      v.detak(100);
      for (const [m, x] of g) {
        const t = p.taksir(m, v.posisi);
        if (!t || t.jalur !== 'lintasan') { lalu.delete(m); continue; }
        const S = x.maju(t.S, v.posisi), s = lalu.get(m);
        if (s !== undefined) { expect(S).toBeGreaterThanOrEqual(s); terjauh = Math.max(terjauh, S - s); }
        lalu.set(m, S);
      }
    }
    expect(terjauh).toBeLessThan(200); // 0,1 detik; hanya saat aliran sempat putus
  });
  it('letak mini-sektor terpelajari sendiri dan urut', () => {
    v.lompat(v.mulai + 1_800_000);
    const h = p.mini.terpelajari()!.flat();
    expect(h).toHaveLength(22);
    expect([...h].sort((a, b) => a - b)).toEqual(h);
  });
  it('tanpa kabar, mobil memudar dan tidak terus melaju', () => {
    const m = '1', t = v.posisi, S = p.taksir(m, t)!.S;
    const nanti = p.taksir(m, t + 60_000)!;
    expect(nanti.yakin).toBe(0);
    expect(nanti.S - S).toBeLessThan(400);
  });
  it('mundur di linimasa membangun ulang', () => {
    v.lompat(v.mulai + 600_000);
    const a = p.taksir('1', v.posisi)!;
    const q = new Penaksir(L), w = new Pemutar(rekaman(), q);
    w.lompat(v.posisi);
    expect(Math.abs(q.taksir('1', w.posisi)!.S - a.S)).toBeLessThan(15); // hanya berbeda oleh letak mini yang sudah dipelajari
  });
});

describe('dari grid', () => {
  const p = new Penaksir(L), v = new Pemutar(pesanDariOpenF1(bahan('race-sao-paulo')), p);
  it('mobil diam di petaknya, lalu melaju dan melewati garis', () => {
    v.lompat(v.mulai + 60_000);
    const grid = v.sesi.mobil.map((m) => p.taksir(m, v.posisi)!);
    expect(grid.every((x) => x.jalur === 'diam' && x.S < 0 && x.S > -200)).toBe(true);
    expect(new Set(grid.map((x) => x.S)).size).toBe(22);
    while (v.sesi.statusSesi !== 'Started') v.lompat(v.posisi + 1000);
    const t = v.posisi;
    v.lompat(t + 5000);
    const a = v.sesi.mobil.flatMap((m) => p.taksir(m, v.posisi) ?? []);
    expect(a.filter((x) => x.jalur === 'lintasan' && x.S > -100).length).toBeGreaterThan(18);
    v.lompat(t + 60_000);
    const b = v.sesi.mobil.flatMap((m) => p.taksir(m, v.posisi) ?? []).filter((x) => x.jalur === 'lintasan');
    expect(b.length).toBeGreaterThan(15);
    expect(b.every((x) => x.S > 500 && x.S < L.panjang)).toBe(true);
  });
  it('pit: masuk jalur pit, berhenti, lalu keluar di tempat yang benar', () => {
    v.lompat(v.akhir);
    const [m, c] = Object.entries(v.sesi.catatan).find(([, c]) => c.pit.length && c.pit[0]!.keluar)!, pit = c.pit[0]!;
    v.lompat(pit.masuk + 3000);
    expect(p.taksir(m, v.posisi)!.jalur).toBe('pit');
    v.lompat(pit.keluar! + 1000);
    const x = p.taksir(m, v.posisi)!;
    expect(x.jalur).toBe('lintasan');
    expect(Math.abs(x.s - L.berkas.pit!.keluar)).toBeLessThan(150);
  });
});

it('practice dan qualifying juga punya letak', () => {
  for (const n of ['practice-sao-paulo', 'quali-sao-paulo']) {
    const p = new Penaksir(L), v = new Pemutar(pesanDariOpenF1(bahan(n)), p);
    v.lompat((v.mulai + v.akhir) / 2);
    const x = v.sesi.mobil.flatMap((m) => p.taksir(m, v.posisi) ?? []);
    expect(x.length).toBeGreaterThan(15);
    expect(x.every((y) => Number.isFinite(y.S) && y.s >= 0 && y.s < L.panjang)).toBe(true);
  }
});

it('selaraskan hanya membetulkan pasangan yang tertukar tipis', () => {
  const S = new Map([['a', 1000], ['b', 1010], ['c', 900], ['d', 1500]]);
  selaraskan(['a', 'b', 'c', 'd'], S);
  expect(Object.fromEntries(S)).toEqual({ a: 1000, b: 994, c: 900, d: 1500 });
});
