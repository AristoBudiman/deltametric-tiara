import { describe, expect, it } from 'vitest';
import { lapBerjalan } from '../flying.ts';
import { posisiBila } from '../hitungan.ts';
import { Sesi } from '../sesi.ts';
import { pesanDariOpenF1 } from '../sumber/openf1-ke-pesan.ts';
import { bahan } from './bantu.ts';

/** Perkiraan sesudah sektor 2 disimpan, lalu dibanding waktu yang benar-benar jadi. */
function ujiMundur(nama: string) {
  const s = new Sesi(), kira = new Map<string, { p: number; pos: [number, number] | null }>(), hasil: { beda: number; tepat: boolean; lebar: number }[] = []; let lambat = 0;
  for (const p of pesanDariOpenF1(bahan(nama))) for (const k of s.terapkan(p)) {
    if (k.jenis === 'sektor' && k.sektor === 1) { const l = lapBerjalan(s, k.mobil); if (l?.selesai === 2 && l.perkiraan !== null) kira.set(k.mobil, { p: l.perkiraan, pos: l.posisi }); else kira.delete(k.mobil); }
    if (k.jenis === 'lap') {
      const x = kira.get(k.mobil), w = s.catat(k.mobil).lap.at(-1)!; kira.delete(k.mobil);
      if (!x || w.waktu === null) continue;
      if (w.masukPit || w.waktu > x.p + 3) { lambat++; continue; } // dibatalkan pembalapnya di sektor akhir
      const jadi = posisiBila(s, k.mobil, w.waktu); hasil.push({ beda: Math.abs(w.waktu - x.p), tepat: jadi !== null && x.pos !== null && jadi >= x.pos[0] && jadi <= x.pos[1], lebar: x.pos ? x.pos[1] - x.pos[0] : 0 });
    }
  }
  hasil.sort((a, b) => a.beda - b.beda);
  return { n: hasil.length, lambat, median: hasil[hasil.length >> 1]!.beda, p90: hasil[Math.floor(hasil.length * 0.9)]!.beda, tepat: hasil.filter((x) => x.tepat).length / hasil.length, lebar: hasil.reduce((a, x) => a + x.lebar, 0) / hasil.length };
}

describe('lap cepat yang sedang berjalan', () => {
  it.each(['sprint-quali-shanghai', 'quali-sao-paulo'])('%s: perkiraan sesudah sektor 2 dekat dengan waktu jadinya, dan rentang posisinya memuat posisi jadinya', (nama) => {
    const h = ujiMundur(nama); console.log(nama, h);
    expect(h.n).toBeGreaterThan(15); expect(h.median).toBeLessThan(0.35); expect(h.tepat).toBeGreaterThan(0.77); expect(h.lebar).toBeLessThan(6.5);
  });
});
