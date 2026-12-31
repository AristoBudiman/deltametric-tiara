import { describe, expect, it } from 'vitest';
import { klasemen } from '../klasemen.ts';
import { waktuPesan } from '../pemutar.ts';
import type { Pesan } from '../pesan.ts';
import { Sesi } from '../sesi.ts';
import { pesanDariOpenF1 } from '../sumber/openf1-ke-pesan.ts';
import { Sutradara } from '../sutradara.ts';
import { bahan, rekaman } from './bantu.ts';

const putar = (pesan: Pesan[], favorit: string[]) => { const s = new Sesi(), d = new Sutradara(), ganti: { t: number; ke: string; alasan: string }[] = []; let lalu = '', detak = 0;
  for (const p of pesan) { d.kejadian(s.terapkan(p), s); const t = waktuPesan(p); if (t < detak) continue; detak = t + 1000; const b = d.pilih(s, klasemen(s), t, new Set(favorit)), k = b.jenis === 'ikuti' ? b.mobil : 'seluruh'; if (k !== lalu) { ganti.push({ t, ke: k, alasan: d.alasan }); lalu = k; } } return { ganti, s }; };
describe('sutradara otomatis', () => {
  it('balapan: berpindah dengan tenang dan banyak yang dilihat', () => { const { ganti } = putar(rekaman(), []), lama = ganti.slice(1).map((g, i) => (g.t - ganti[i]!.t) / 1000), menit = (ganti.at(-1)!.t - ganti[0]!.t) / 60_000; expect(ganti.length / menit).toBeLessThan(5); expect(ganti.length).toBeGreaterThan(30); expect(new Set(ganti.map((g) => g.ke)).size).toBeGreaterThan(8); expect(lama.filter((x) => x < 6).length / lama.length).toBeLessThan(0.12); });
  it('red flag memperlihatkan seluruh lintasan', () => { const { ganti } = putar(pesanDariOpenF1(bahan('quali-sao-paulo')), []); expect(ganti.some((g) => g.alasan === 'Red flag' && g.ke === 'seluruh')).toBe(true); expect(ganti.some((g) => /lap cepat/.test(g.alasan))).toBe(true); });
});
