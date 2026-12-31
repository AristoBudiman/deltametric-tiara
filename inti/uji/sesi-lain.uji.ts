import { describe, expect, it } from 'vitest';
import { eliminasi, keluarPit, kemiringan, lapIdeal, longRun, pitLoss, posisiBila, riwayatGap, terbaikPerKompon, trenGap } from '../hitungan.ts';
import { jenisSesi, klasemen } from '../klasemen.ts';
import { Pemutar } from '../pemutar.ts';
import { pesanDariOpenF1, pesertaQualifying } from '../sumber/openf1-ke-pesan.ts';
import { detik, uraiGap } from '../waktu.ts';
import { bahan, jalankan, rekaman } from './bantu.ts';

describe('qualifying São Paulo 2026 (basah, dua red flag, lap dihapus)', () => {
  const b = bahan('quali-sao-paulo');
  const pesan = pesanDariOpenF1(b);
  const { sesi, kejadian } = jalankan(pesan);
  const durasi = (n: string) => b.hasil.find((h) => String(h.driver_number) === n)!.duration as (number | null)[];

  it('dikenali dan memakai jumlah peserta yang benar', () => {
    expect(jenisSesi(sesi)).toBe('qualifying');
    expect(pesertaQualifying(22)).toEqual([22, 16, 10]);
    expect(pesertaQualifying(20)).toEqual([20, 15, 10]);
  });
  it('waktu terbaik tiap bagian sama dengan hasil resmi', () => {
    const beda: string[] = [];
    for (const k of klasemen(sesi)) for (let i = 0; i < 3; i++) {
      const resmi = durasi(k.nomor)?.[i] ?? null;
      const t = sesi.baris[k.nomor].BestLapTimes[i].Value;
      const [m, d] = t ? t.split(':') : [];
      const kita = t ? Number(m) * 60 + Number(d) : null;
      if (resmi === null ? kita !== null : kita === null || Math.abs(kita - resmi) > 0.0015) beda.push(`${k.kode} Q${i + 1} resmi ${resmi} kita ${kita}`);
    }
    expect(beda).toEqual([]);
  });
  it('urutan akhir sama dengan hasil resmi', () => {
    const resmi = b.hasil.filter((h) => h.position).sort((x, y) => x.position! - y.position!).map((h) => String(h.driver_number));
    expect(klasemen(sesi).map((k) => k.nomor).slice(0, resmi.length)).toEqual(resmi);
  });
  it('yang gugur berjumlah 6 lalu 12', () => {
    const p = new Pemutar(pesan);
    const gugur = () => klasemen(p.sesi).filter((k) => k.status === 'gugur').length;
    p.lompat(Date.parse('2026-11-07T19:50:00Z')); expect([p.sesi.bagian, gugur()]).toEqual([2, 6]);
    p.lompat(Date.parse('2026-11-07T20:15:00Z')); expect([p.sesi.bagian, gugur()]).toEqual([3, 12]);
  });
  it('red flag dan sisa waktu berhenti', () => {
    const p = new Pemutar(pesan);
    p.lompat(Date.parse('2026-11-07T18:03:00Z'));
    expect(p.sesi.statusLintasan).toBe('5');
    expect(p.sesi.statusSesi).toBe('Aborted');
    expect(p.sesi.topik.ExtrapolatedClock).toMatchObject({ Extrapolating: false, Remaining: '00:15:37' });
    expect(kejadian.filter((k) => k.jenis === 'status-lintasan' && k.nilai === '5')).toHaveLength(2);
  });
  it('garis eliminasi: batas, yang terancam, dan selisihnya', () => {
    const p = new Pemutar(pesan);
    p.lompat(Date.parse('2026-11-07T20:05:00Z'));
    const e = eliminasi(p.sesi)!;
    expect([e.bagian, e.batas, e.mobil.length]).toEqual([2, 10, 16]);
    for (const m of e.mobil) if (m.selisih !== null) expect(m.terancam ? m.selisih >= 0 : m.selisih <= 0).toBe(true);
    expect(posisiBila(p.sesi, e.mobil[15]!.nomor, 1)).toBe(1);
    p.lompat(p.akhir);
    expect(eliminasi(p.sesi)).toMatchObject({ bagian: 3, batas: null });
  });
  it('lap yang dihapus ditandai', () => {
    expect(sesi.catat('18').lap.find((l) => l.waktu === 102.68)?.dihapus).toBe(true);
  });
});

describe('sprint qualifying Shanghai 2026', () => {
  const b = bahan('sprint-quali-shanghai');
  const { sesi } = jalankan(pesanDariOpenF1(b));
  it('dikenali sebagai qualifying, waktu tiap bagian dan urutan sama dengan hasil resmi', () => {
    expect(jenisSesi(sesi)).toBe('qualifying');
    for (const h of b.hasil) [0, 1, 2].forEach((i) => {
      const resmi = (h.duration as (number | null)[] | null)?.[i];
      const t = detik(sesi.baris[String(h.driver_number)].BestLapTimes[i].Value);
      expect([h.driver_number, i, t]).toEqual([h.driver_number, i, resmi == null ? null : expect.closeTo(resmi, 3)]);
    });
    const resmi = b.hasil.filter((h) => h.position).sort((x, y) => x.position! - y.position!).map((h) => String(h.driver_number));
    expect(klasemen(sesi).map((k) => k.nomor).slice(0, resmi.length)).toEqual(resmi);
  });
});

describe('practice São Paulo 2026', () => {
  const b = bahan('practice-sao-paulo');
  const { sesi } = jalankan(pesanDariOpenF1(b));
  const k = klasemen(sesi);
  it('lap terbaik, urutan, dan selisih sama dengan hasil resmi', () => {
    expect(jenisSesi(sesi)).toBe('practice');
    for (const h of b.hasil) {
      const x = k.find((y) => y.nomor === String(h.driver_number))!;
      if (typeof h.duration === 'number') expect([x.kode, x.lapTerbaik]).toEqual([x.kode, expect.closeTo(h.duration, 3)]);
      if (typeof h.gap_to_leader === 'number' && h.gap_to_leader > 0) expect(x.gap).toEqual({ jenis: 'detik', nilai: expect.closeTo(h.gap_to_leader, 2) });
    }
    const resmi = b.hasil.filter((h) => h.position).sort((x, y) => x.position! - y.position!).map((h) => String(h.driver_number));
    expect(k.map((x) => x.nomor).slice(0, resmi.length)).toEqual(resmi);
  });
  it('setiap lap bertimer tercatat sekali, termasuk setelah lama di garasi', () => {
    for (const l of b.lap) if (l.date_start && l.lap_duration) {
      const c = sesi.catat(String(l.driver_number)).lap.filter((x) => x.no === l.lap_number);
      expect([l.driver_number, l.lap_number, c.length, c[0]?.waktu]).toEqual([l.driver_number, l.lap_number, 1, expect.closeTo(l.lap_duration, 3)]);
    }
  });
  it('lap ideal tidak pernah lebih lambat daripada lap terbaik', () => {
    let n = 0;
    for (const x of k) {
      const i = lapIdeal(sesi, x.nomor);
      if (!i || x.lapTerbaik === null) continue;
      expect(i.waktu).toBeLessThanOrEqual(x.lapTerbaik + 0.002);
      n++;
    }
    expect(n).toBeGreaterThan(15);
  });
  it('long run ditemukan otomatis dan masuk akal', () => {
    const semua = sesi.mobil.flatMap((m) => longRun(sesi, m));
    console.log(semua.map((r) => `${k.find((x) => x.nomor === r.mobil)!.kode} ${r.kompon} ${r.dariLap}-${r.sampaiLap} n${r.jumlah} ${r.pace.toFixed(3)} ${r.penurunan.toFixed(3)}`).join('\n'));
    expect(semua.length).toBeGreaterThan(5);
    for (const r of semua) expect(Math.abs(r.penurunan)).toBeLessThan(1);
    expect(Object.keys(terbaikPerKompon(sesi, k[0]!.nomor)).length).toBeGreaterThan(0);
  });
});

describe('sprint Shanghai 2026', () => {
  const b = bahan('sprint-shanghai');
  const { sesi } = jalankan(pesanDariOpenF1(b));
  it('dianggap race, urutan dan jumlah lap sama dengan hasil resmi', () => {
    expect(jenisSesi(sesi)).toBe('race');
    const k = klasemen(sesi);
    for (const h of b.hasil) expect([h.driver_number, k.find((x) => x.nomor === String(h.driver_number))!.lap]).toEqual([h.driver_number, h.number_of_laps]);
    const resmi = b.hasil.filter((h) => h.position).sort((x, y) => x.position! - y.position!).map((h) => String(h.driver_number));
    expect(k.map((x) => x.nomor).slice(0, resmi.length)).toEqual(resmi);
  });
});

describe('hitungan race pada rekaman asli', () => {
  const p = new Pemutar(rekaman());
  p.lompat(Date.parse('2026-11-08T18:20:00Z'));
  it('gap di garis finis cocok dengan gap yang dikirim F1', () => {
    // Bandingkan pada akhir balapan, saat keduanya menyebut garis yang sama.
    const s = new Pemutar(rekaman()); s.lompat(s.akhir);
    const beda = klasemen(s.sesi).filter((x) => x.gap.jenis === 'detik' && x.lap === 71).map((x) => {
      const g = uraiGap(s.sesi.baris[x.nomor].GapToLeader);
      return Math.abs(riwayatGap(s.sesi, '1', x.nomor).at(-1)!.gap - (g as any).nilai);
    });
    console.log('beda gap maks', Math.max(...beda).toFixed(3), 'dari', beda.length);
    expect(Math.max(...beda)).toBeLessThan(0.5);
  });
  it('pit loss dekat dengan lamanya di pit lane', () => {
    const x = pitLoss(p.sesi)!;
    console.log('pit loss', x);
    expect(x.contoh).toBeGreaterThan(5);
    expect(x.detik).toBeGreaterThan(15);
    expect(x.detik).toBeLessThan(30);
  });
  it('posisi keluar pit: mundur, dan tetangganya benar', () => {
    const k = klasemen(p.sesi);
    const satu = k[0]!;
    const h = keluarPit(p.sesi, satu.nomor, 22)!;
    const lebihDekat = k.filter((x) => x.nomor !== satu.nomor && x.gap.jenis === 'detik' && x.gap.nilai <= 22 && x.status !== 'tersingkir').length;
    expect(h.posisi).toBe(lebihDekat + 1);
    expect(keluarPit(p.sesi, satu.nomor, 0)!.posisi).toBe(1);
  });
  it('tren gap dan kemiringan', () => {
    expect(kemiringan([[1, 5], [2, 4.5], [3, 4], [4, 99], [5, 3]])).toBeCloseTo(-0.5);
    expect(kemiringan([[1, 5]])).toBeNull();
    const k = klasemen(p.sesi);
    const t = trenGap(p.sesi, k[0]!.nomor, k[1]!.nomor);
    expect(t === null || Math.abs(t) < 5).toBe(true);
  });
});
