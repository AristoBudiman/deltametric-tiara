import { describe, expect, it } from 'vitest';
import { klasemen } from '../klasemen.ts';
import { Pemutar } from '../pemutar.ts';
import { peringkatLaju, peringkatSektor, sedangTerbang, semuaStop, stintMobil, tertahan } from '../rincian.ts';
import { pesanDariOpenF1 } from '../sumber/openf1-ke-pesan.ts';
import { bahan, jalankan, rekaman } from './bantu.ts';

const of1 = bahan('race-sao-paulo'), pesan = rekaman(), { sesi } = jalankan(pesan);
describe('rincian balapan São Paulo', () => {
  it('sektor terbaik sama dengan OpenF1', () => { for (const i of [0, 1, 2] as const) { const k = (['duration_sector_1', 'duration_sector_2', 'duration_sector_3'] as const)[i], r = peringkatSektor(sesi, i)[0]!, sah = of1.lap.filter((l) => l[k]).sort((a, b) => a[k]! - b[k]!); expect([i, Math.abs(r.nilai - sah[0]![k]!) < 0.02]).toEqual([i, true]); } });
  it('kecepatan tertinggi terurut', () => { const v = peringkatLaju(sesi, 'ST').map((x) => x.nilai); expect(v.length).toBeGreaterThan(15); expect(v).toEqual([...v].sort((a, b) => b - a)); });
  it('pit stop: jumlah, lama, dan ban sebelum dan sesudahnya', () => {
    const h = semuaStop(sesi).filter((x) => x.lama !== null); expect(h.length).toBe(of1.pit.length); for (const p of of1.pit) { const x = h.find((y) => y.mobil === String(p.driver_number) && y.lap === p.lap_number)!; if (p.lane_duration && !x.tunggu) expect([p.driver_number, Math.abs(x.lama! - p.lane_duration) < 2]).toEqual([p.driver_number, true]); const st = of1.stint.filter((q) => q.driver_number === p.driver_number), ke = st.find((q) => q.lap_start === p.lap_number + 1); if (ke && x.ke) expect(x.ke).toBe(ke.compound); }
  });
  it('stint: menutup semua lap tanpa bertumpuk', () => { for (const m of sesi.mobil) { const st = stintMobil(sesi, m), l = sesi.catatan[m]!.lap; if (!l.length) continue; expect(st.reduce((n, x) => n + x.sampaiLap - x.dariLap + 1, 0)).toBe(l.at(-1)!.no - l[0]!.no + 1); for (const x of st) if (x.degradasi !== null) expect(Math.abs(x.degradasi)).toBeLessThan(1.5); } });
  it('tertahan hanya bila memang rapat', () => { const p = new Pemutar(pesan); let ada = 0; for (let i = 1; i < 14; i++) { p.lompat(p.mulai + ((p.akhir - p.mulai) * i) / 14); const B = klasemen(p.sesi); B.forEach((b, j) => { const t = tertahan(p.sesi, B[j - 1], b); if (t) { ada++; expect(t.lap).toBeGreaterThanOrEqual(3); expect(t.di.nomor).toBe(B[j - 1]!.nomor); } }); } expect(ada).toBeGreaterThan(0); });
});
it('lap yang sedang berjalan di qualifying', () => { const p = new Pemutar(pesanDariOpenF1(bahan('quali-sao-paulo'))); let n = 0; for (let i = 1; i < 90; i++) { p.lompat(p.mulai + ((p.akhir - p.mulai) * i) / 90); const h = sedangTerbang(p.sesi, klasemen(p.sesi)); n += h.length; for (let j = 1; j < h.length; j++) expect(h[j]!.f.selesai).toBeLessThanOrEqual(h[j - 1]!.f.selesai); } expect(n).toBeGreaterThan(10); });
