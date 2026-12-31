/** Rekaman asli aliran F1 dicocokkan dengan OpenF1, lalu replay buatan dari OpenF1 dicocokkan dengan keduanya. */
import { describe, expect, it } from 'vitest';
import { gapPerLap } from '../hitungan.ts';
import { klasemen } from '../klasemen.ts';
import { Pemutar } from '../pemutar.ts';
import { pesanDariOpenF1 } from '../sumber/openf1-ke-pesan.ts';
import { bahan, jalankan, rekaman } from './bantu.ts';

const of1 = bahan('race-sao-paulo');
const pesan = rekaman();
const asli = jalankan(pesan);
const buatan = jalankan(pesanDariOpenF1(of1));
/**
 * Aliran berhenti sebelum LEC (16) dijatuhi 5 detik, yang menukarnya dengan LAW (30) di hasil resmi.
 * Yang benar di layar adalah urutan sebelum penalti itu.
 */
const PENALTI_SUSULAN: Record<number, number> = { 16: 5 };
const urutanAliran = of1.hasil.filter((h) => h.position)
  .sort((a, b) => b.number_of_laps! - a.number_of_laps! || waktuAliran(a) - waktuAliran(b) || a.position! - b.position!).map((h) => String(h.driver_number));
function waktuAliran(h: (typeof of1.hasil)[number]) {
  return typeof h.duration === 'number' ? h.duration - (PENALTI_SUSULAN[h.driver_number] ?? 0) : 0;
}

describe.each([['rekaman asli', asli], ['replay OpenF1', buatan]] as const)('%s', (nama, { sesi, kejadian }) => {
  const k = klasemen(sesi);
  it('urutan akhir sama dengan hasil resmi', () => {
    expect(k).toHaveLength(22);
    expect(k.map((b) => b.nomor).slice(0, urutanAliran.length)).toEqual(urutanAliran);
    const lec = k.find((b) => b.nomor === '16')!;
    expect(lec.gap).toEqual({ jenis: 'detik', nilai: expect.closeTo(78.586 - 5, 3) });
  });
  it('gap per lap: pemimpin nol, dan lap terakhir sama dengan gap resmi', () => {
    const g = gapPerLap(sesi), akhir = Math.max(...[...g.values()].flatMap((x) => x.map((l) => l.lap)));
    for (let n = 1; n <= akhir; n++) expect(Math.min(...[...g.values()].flatMap((x) => x.filter((l) => l.lap === n).map((l) => l.gap)))).toBe(0);
    for (const b of k) if (b.gap?.jenis === 'detik' && b.lap === akhir) expect([b.nomor, Math.abs(g.get(b.nomor)!.at(-1)!.gap - b.gap.nilai) < 0.6]).toEqual([b.nomor, true]);
  });
  it('jumlah lap sama', () => {
    for (const h of of1.hasil) expect([h.driver_number, k.find((b) => b.nomor === String(h.driver_number))!.lap]).toEqual([h.driver_number, h.number_of_laps]);
  });
  it('pit stop (yang keluar lagi) sama jumlah dan lapnya', () => {
    for (const d of of1.pembalap) {
      const resmi = of1.pit.filter((p) => p.driver_number === d.driver_number).map((p) => p.lap_number).sort((a, b) => a - b);
      expect([d.name_acronym, sesi.catat(String(d.driver_number)).pit.filter((p) => p.keluar !== null).map((p) => p.lap)]).toEqual([d.name_acronym, resmi]);
    }
  });
  it('urutan ban sama', () => {
    for (const d of of1.pembalap) {
      const resmi = of1.stint.filter((s) => s.driver_number === d.driver_number).sort((a, b) => a.stint_number - b.stint_number).map((s) => s.compound);
      expect([d.name_acronym, sesi.stint(String(d.driver_number)).map((s) => s.Compound)]).toEqual([d.name_acronym, resmi]);
    }
  });
  it('waktu setiap lap sama', () => {
    let cocok = 0, beda = 0;
    for (const l of of1.lap) {
      if (l.lap_duration == null || l.lap_number < 2) continue;
      const c = sesi.catat(String(l.driver_number)).lap.find((x) => x.no === l.lap_number);
      if (c?.waktu != null && Math.abs(c.waktu - l.lap_duration) < 0.0015) cocok++; else beda++;
    }
    console.log(nama, { cocok, beda });
    expect(beda / (cocok + beda)).toBeLessThan(0.005);
  });
  it('mobil yang tersingkir sama', () => {
    const dnf = of1.hasil.filter((h) => h.dnf || h.dns).map((h) => String(h.driver_number)).sort();
    expect(k.filter((b) => b.status === 'tersingkir').map((b) => b.nomor).sort()).toEqual(dnf);
  });
  it('warna, kode, dan sesi terbaca', () => {
    expect(k.every((b) => /^#[0-9A-F]{6}$/i.test(b.warna ?? '') && b.kode.length === 3)).toBe(true);
    expect(sesi.topik.SessionInfo.Meeting.Name).toBe('São Paulo Grand Prix');
    expect(kejadian.length).toBeGreaterThan(1000);
  });
});

it('mini-sektor: 7 + 8 + 7, sekitar 21,6 kejadian per putaran', () => {
  const nor = klasemen(asli.sesi).find((b) => b.kode === 'NOR')!;
  expect(nor.mini.map((s) => s.length)).toEqual([7, 8, 7]);
  const n = asli.kejadian.filter((k) => k.jenis === 'mini' && k.mobil === '1').length;
  expect(n / 71).toBeGreaterThan(20.5);
  expect(n / 71).toBeLessThan(22.5);
});

describe('pemutar', () => {
  it('lompat maju, mundur, dan jalan biasa memberi keadaan yang sama', () => {
    const tengah = (p: Pemutar) => p.mulai + (p.akhir - p.mulai) / 2;
    const a = new Pemutar(pesan), b = new Pemutar(pesan);
    a.berjalan = true; a.kecepatan = 30;
    while (a.posisi < tengah(a)) a.detak(Math.min(1000, (tengah(a) - a.posisi) / 30));
    b.lompat(b.akhir); b.lompat(tengah(b));
    expect(Math.abs(a.posisi - b.posisi)).toBeLessThan(1);
    expect(b.sesi.topik).toEqual(a.sesi.topik);
    expect(b.sesi.catatan).toEqual(a.sesi.catatan);
  });
  it('mundur ke tengah balapan tidak terasa menunggu', () => {
    const p = new Pemutar(pesan);
    p.lompat(p.akhir);
    const t = performance.now();
    p.lompat((p.mulai + p.akhir) / 2);
    const lama = performance.now() - t;
    console.log('lompat mundur', lama.toFixed(0), 'ms');
    expect(lama).toBeLessThan(1500);
  });
  it('berhenti sendiri di akhir', () => {
    const p = new Pemutar(pesan);
    p.lompat(p.akhir - 1000); p.berjalan = true; p.detak(5000);
    expect(p.berjalan).toBe(false);
    expect(p.posisi).toBe(p.akhir);
  });
});
