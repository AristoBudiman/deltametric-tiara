import { expect, it } from 'vitest';
import { klasemen } from '../klasemen.ts';
import { Pemutar } from '../pemutar.ts';
import { prediksi } from '../prediksi.ts';
import { rekaman } from './bantu.ts';
it('São Paulo: rentangnya memuat hasil akhir sebagian besar mobil, dan hilang menjelang finis', () => {
  const pesan = rekaman(), p = new Pemutar(pesan); p.lompat(p.akhir); const akhir = klasemen(p.sesi).filter((b) => b.status !== 'tersingkir').map((b) => b.nomor); let n = 0, kena = 0;
  const di = (lap: number) => { const q = new Pemutar(pesan); let a = q.mulai, z = q.akhir; while (z - a > 2000) { const m = (a + z) / 2; q.lompat(m); if (Number(q.sesi.topik.LapCount?.CurrentLap) < lap) a = m; else z = m; } q.lompat(z); return q.sesi; };
  for (const lap of [22, 32, 43, 53]) { const s = di(lap), h = prediksi(s, klasemen(s), lap, 71)!; expect(h.map((x) => x.posisi)).toEqual(h.map((_, i) => i + 1)); const urut = h.filter((x) => akhir.includes(x.mobil)); for (const x of urut) { n++; const pos = akhir.indexOf(x.mobil) + 1; if (pos >= x.antara[0] - 1 && pos <= x.antara[1] + 1) kena++; } }
  expect(kena / n).toBeGreaterThan(0.7); const s = di(64); expect(prediksi(s, klasemen(s), 64, 71)).toBeNull(); expect(prediksi(s, klasemen(s), 10, 19)).toBeNull(); expect(prediksi(s, [], 30, 71)).toBeNull(); expect(prediksi(s, klasemen(s), NaN, 0)).toBeNull();
});
