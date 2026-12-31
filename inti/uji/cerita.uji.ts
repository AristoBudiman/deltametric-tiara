import { describe, expect, it } from 'vitest';
import { jarakPenuh, pertarungan, sisaWaktu } from '../cerita.ts';
import { klasemen } from '../klasemen.ts';
import { pesanRC } from '../pelanggaran.ts';
import { Pemutar } from '../pemutar.ts';
import { pesanDariOpenF1 } from '../sumber/openf1-ke-pesan.ts';
import { terjemahRC } from '../terjemah.ts';
import { bahan, jalankan, rekaman } from './bantu.ts';

const p = new Pemutar(rekaman());
const di = (menit: number) => { p.lompat(p.mulai + menit * 60_000); return { s: p.sesi, k: klasemen(p.sesi) }; };

describe('jarak dan pertarungan', () => {
  it.each([37, 63, 80, 95])('menit %i: semua mobil yang berjalan punya jarak, urutannya sama dengan klasemen', (m) => {
    const { s, k } = di(m), j = jarakPenuh(s, k), jalan = k.filter((b) => b.status !== 'tersingkir' && b.gap.jenis !== 'tidak-ada');
    expect(j.size).toBe(jalan.length);
    const v = jalan.map((b) => j.get(b.nomor)!); expect(v).toEqual([...v].sort((a, b) => a - b));
    for (const b of jalan) if (b.gap.jenis === 'putaran') expect(j.get(b.nomor)!).toBeGreaterThan(45);
  });
  it('pertarungan yang dipilih memang berdekatan di klasemen', () => {
    const { s, k } = di(37), x = pertarungan(s, k)!, i = k.indexOf(x.belakang);
    expect(k[i - 1]).toBe(x.depan); expect(x.jarak).toBeLessThan(2);
    expect(pertarungan(s, k.slice(0, 1))).toBeNull();
  });
});

describe('pesan Race Control berbahasa Indonesia', () => {
  it('semua pesan di enam bahan uji dikenal, tanpa sisa kapital panjang', () => {
    const semua = [rekaman(), ...['race-sao-paulo', 'quali-sao-paulo', 'practice-sao-paulo', 'sprint-shanghai', 'sprint-quali-shanghai'].map((x) => pesanDariOpenF1(bahan(x)))].flatMap((x) => pesanRC(jalankan(x).sesi).map((y) => y.teks));
    expect(semua.length).toBeGreaterThan(400);
    expect([...new Set(semua.filter((t) => !terjemahRC(t).dikenal))]).toEqual([]);
    for (const t of semua) expect(terjemahRC(t).teks).not.toMatch(/[A-Z]{4}/);
  });
  it('siapa, tempat, dan sebabnya tidak hilang', () => {
    expect(terjemahRC('FIA STEWARDS: TURN 1 INCIDENT INVOLVING CAR 11 (PER) UNDER INVESTIGATION - YELLOW FLAG INFRINGEMENT (14:28:03)').teks).toBe('Insiden PER di tikungan 1 diselidiki, melanggar bendera kuning');
    expect(terjemahRC('CAR 5 (BOR) TIME 1:28.993 DELETED - TRACK LIMITS AT TURN 1 LAP 15 14:24:36').teks).toBe('Waktu BOR 1:28.993 dihapus, track limits di tikungan 1');
    expect(terjemahRC('FIA STEWARDS: 10 SECOND TIME PENALTY FOR CAR 27 (HUL) - LEAVING THE TRACK AND GAINING AN ADVANTAGE (15:09:09)').teks).toBe('Penalti 10 detik untuk HUL, keluar lintasan dan mendapat keuntungan');
    expect(terjemahRC('FIA STEWARDS: TURN 6 INCIDENT INVOLVING CARS 87 (BEA) AND 55 (SAI) REVIEWED NO FURTHER INVESTIGATION (14:44:23)').teks).toBe('Insiden BEA dan SAI di tikungan 6 tidak ditindak');
  });
  it('yang tidak dikenal ditulis apa adanya', () => expect(terjemahRC('MARMOT ON TRACK')).toEqual({ teks: 'Marmot on track', dikenal: false }));
});

describe('sisa waktu', () => {
  it('berjalan mengikuti jam layar, dan berhenti saat red flag', () => {
    const q = new Pemutar(pesanDariOpenF1(bahan('quali-sao-paulo'))), pada = (t: string) => { q.lompat(Date.parse(t)); return sisaWaktu(q.sesi, q.posisi)!; };
    const a = pada('2026-11-07T18:01:00Z'); expect(a - sisaWaktu(q.sesi, q.posisi + 5000)!).toBeCloseTo(5, 3);
    expect(pada('2026-11-07T18:03:00Z')).toBe(937); expect(sisaWaktu(q.sesi, q.posisi + 5000)).toBe(937);
  });
  it('null bila tidak ada hitung mundur', () => expect(sisaWaktu(jalankan([]).sesi, 0)).toBeNull());
});
