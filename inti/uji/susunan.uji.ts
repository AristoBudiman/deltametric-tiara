import { describe, expect, it } from 'vitest';
import { ambil, bacaBerkas, bacaPohon, belah, daftarPanel, daunkah, ganti, geser, KHUSUS_RACE, pindah, susunanJadi, tambah, tata, tumpuk, tutup, type Kelompok, type Simpul } from '../susunan.ts';

const A: Simpul = { arah: 'mendatar', isi: [{ b: 40, n: { p: ['klasemen'] } }, { b: 60, n: { arah: 'tegak', isi: [{ b: 50, n: { p: ['maket'] } }, { b: 50, n: { p: ['kabar', 'musim'] } }] } }] };
/** Pohon yang sah: tidak ada daun kosong, cabang beranak satu, atau cabang searah yang bersarang. */
const sah = (n: Simpul): boolean => (daunkah(n) ? n.p.length > 0 && new Set(n.p).size === n.p.length : n.isi.length > 1 && n.isi.every((x) => x.b > 0 && sah(x.n) && (daunkah(x.n) || x.n.arah !== n.arah)));

describe('susunan', () => {
  it('semua susunan jadi sah dan tidak menawarkan panel race di luar race', () => {
    for (const k of ['practice', 'qualifying', 'race', 'sprint', 'sprint-qualifying'] as Kelompok[]) for (const besar of [true, false]) for (const j of susunanJadi(k, besar)) {
      expect(sah(j.pc)).toBe(true); expect(j.hp.length).toBeGreaterThan(0); if (!/race|^sprint$/.test(k)) for (const p of [...daftarPanel(j.pc), ...j.hp]) expect(KHUSUS_RACE).not.toContain(p);
    }
  });
  it('menutup panel merapikan cabangnya, dan yang terakhir tidak bisa ditutup', () => {
    const b = tutup(A, [1, 0]); expect(b).toEqual({ arah: 'mendatar', isi: [{ b: 40, n: { p: ['klasemen'] } }, { b: 60, n: { p: ['kabar', 'musim'] } }] });
    expect(daftarPanel(tutup(A, [1, 1], 'musim'))).toEqual(['klasemen', 'maket', 'kabar']); expect(tutup({ p: ['maket'] }, [])).toEqual({ p: ['maket'] });
  });
  it('membelah, menumpuk, dan mengganti', () => {
    const b = belah(A, [0], 'bawah', 'cuaca'); expect(ambil(b, [0, 1])).toEqual({ p: ['cuaca'] }); expect(sah(b)).toBe(true);
    const c = belah(A, [0], 'kiri', 'cuaca') as Extract<Simpul, { isi: unknown }>; expect(c.isi.map((x) => Math.round(x.b))).toEqual([20, 20, 60]);
    expect(ambil(tumpuk(A, [0], 'radio'), [0])).toEqual({ p: ['klasemen', 'radio'] }); expect(tumpuk(A, [0], 'klasemen')).toEqual(A); expect(ambil(ganti(A, [1, 1], 'kabar', 'musim'), [1, 1])).toEqual({ p: ['musim'] });
  });
  it('memindahkan tidak pernah menghilangkan atau menggandakan panel', () => {
    const semua = daftarPanel(A).sort();
    for (const [dari, p] of [[[0], 'klasemen'], [[1, 0], 'maket'], [[1, 1], 'kabar'], [[1, 1], 'musim']] as const) for (const ke of [[0], [1, 0], [1, 1]]) for (const s of ['kiri', 'kanan', 'atas', 'bawah', 'tengah'] as const) { const b = pindah(A, dari, p, ke, s); expect(daftarPanel(b).sort()).toEqual(semua); expect(sah(b)).toBe(true); }
  });
  it('pembatas berhenti sebelum panel menjadi terlalu sempit', () => {
    const bobot = (n: Simpul) => (n as any).isi.map((x: any) => Math.round(x.b)); expect(bobot(geser(A, [], 0, 0.1))).toEqual([50, 50]); expect(bobot(geser(A, [], 0, 5))).toEqual([88, 12]); expect(bobot(geser(A, [], 0, -5))).toEqual([12, 88]); expect(geser(A, [], 7, 1)).toEqual(A);
  });
  it('ubin menutup layar tepat, tanpa lubang dan tumpukan', () => {
    for (const j of susunanJadi('race', true)) { const k = tata(j.pc); expect(k.daun.reduce((a, x) => a + x.l * x.t, 0)).toBeCloseTo(1); expect(k.batas.length).toBeGreaterThan(0);
      for (const a of k.daun) for (const b of k.daun) if (a !== b) expect(Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x) > 1e-9 && Math.min(a.y + a.t, b.y + b.t) - Math.max(a.y, b.y) > 1e-9).toBe(false); }
  });
  it('panel baru masuk ke ruang terluas', () => { const b = tambah(A, 'radio'); expect(daftarPanel(b)).toContain('radio'); expect(sah(b)).toBe(true); });
  it('berkas dari luar dibersihkan', () => {
    const f = { sektor: 'susunan', versi: 1, nama: ' Punyaku ', kelompok: 'race', pc: { ...A, isi: [...(A as any).isi, { b: -4, n: { p: ['virus', 'radio'] } }, { b: 1, n: { p: [] } }] }, hp: ['maket', 'maket', 'x'] }, h = bacaBerkas(JSON.stringify(f))!;
    expect(h.nama).toBe('Punyaku'); expect(sah(h.pc!)).toBe(true); expect(daftarPanel(h.pc!)).toContain('radio'); expect(h.hp).toEqual(['maket']);
    for (const x of ['', '{}', '[]', 'null', JSON.stringify({ sektor: 'susunan', kelompok: 'race' }), JSON.stringify({ ...f, kelompok: 'x' })]) expect(bacaBerkas(x)).toBeNull();
    let dalam: any = { p: ['maket'] }; for (let i = 0; i < 50; i++) dalam = { arah: i % 2 ? 'tegak' : 'mendatar', isi: [{ b: 1, n: dalam }, { b: 1, n: { p: ['kabar'] } }] }; expect(sah(bacaPohon(dalam)!)).toBe(true);
  });
});
