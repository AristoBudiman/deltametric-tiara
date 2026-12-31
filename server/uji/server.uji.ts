import { appendFileSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import type { Pesan } from '../../inti/pesan.ts';
import { Ditolak, SambunganF1, type Lingkungan, type Pendengar } from '../../inti/sumber/f1.ts';
import { bacaRekaman, Perekam } from '../rekaman.ts';
import { Antrean, pengunduh } from '../unduh.ts';

const folder = () => mkdtempSync(join(tmpdir(), 'sektor-uji-'));
const awal = (kunci: number, terima = 1): Pesan => ({ jenis: 'awal', terima, topik: { SessionInfo: { Key: kunci, Name: 'Race', StartDate: '2026-11-08T14:00:00', Meeting: { Location: 'São Paulo' } } } });
const ubah = (n: number, topik = 'LapCount'): Pesan => ({ jenis: 'ubah', terima: 1000 + n, waktu: 1000 + n, topik, data: { CurrentLap: n } });

describe('perekam', () => {
  it('merekam mentah, menutup padat, dan terbaca sama', async () => {
    const f = folder(), p = new Perekam(f);
    await p.tulis([awal(7), ubah(1, 'Heartbeat')]);
    expect(readdirSync(f)).toEqual([]); // keadaan lama di luar sesi tidak direkam
    await p.tulis([ubah(2), ubah(3)]);
    await p.tutup();
    expect(readdirSync(f)).toEqual(['2026-11-08-sao-paulo-race-7.jsonl.gz']);
    expect(await bacaRekaman(join(f, readdirSync(f)[0]!))).toEqual([awal(7), ubah(2), ubah(3)]);
  });
  it('sesi yang disambung setelah aplikasi dibuka ulang tetap satu berkas', async () => {
    const f = folder();
    for (const n of [1, 2]) { const p = new Perekam(f); await p.tulis([awal(7), ubah(n)]); await p.tutup(); }
    expect(readdirSync(f)).toHaveLength(1);
    expect(await bacaRekaman(join(f, readdirSync(f)[0]!))).toEqual([awal(7), ubah(1), awal(7), ubah(2)]);
  });
  it('berganti berkas saat sesi berganti', async () => {
    const f = folder(), p = new Perekam(f);
    await p.tulis([awal(7), ubah(1), awal(8), ubah(2)]);
    await p.tutup();
    expect(readdirSync(f)).toHaveLength(2);
  });
  it('menyelamatkan rekaman yang terputus mendadak', async () => {
    const f = folder(), p = new Perekam(f);
    await p.tulis([awal(7), ubah(1)]);
    await p.tutup();
    const n = readdirSync(f)[0]!;
    writeFileSync(join(f, 'sisa.jsonl'), gunzipSync(readFileSync(join(f, n))));
    appendFileSync(join(f, 'sisa.jsonl'), '{"recv": 12, "fee');
    await new Perekam(f).rapikan();
    expect(readdirSync(f).sort()).toEqual([n, 'sisa.jsonl.gz'].sort());
    expect(await bacaRekaman(join(f, 'sisa.jsonl.gz'))).toEqual([awal(7), ubah(1)]);
    // gzip yang terpotong tidak menjatuhkan proses
    const utuh = readFileSync(join(f, n));
    writeFileSync(join(f, 'potong.jsonl.gz'), utuh.subarray(0, 20));
    await expect(bacaRekaman(join(f, 'potong.jsonl.gz'))).rejects.toBeTruthy();
  });
  it('membuang yang terlama bila melebihi batas, tetapi menyisakan yang terbaru', async () => {
    const f = folder();
    for (const k of [1, 2, 3]) { const p = new Perekam(f); await p.tulis([awal(k), ubah(k)]); await p.tutup(); await new Promise((r) => setTimeout(r, 20)); }
    await new Perekam(f, 10).rapikan();
    expect(readdirSync(f)).toEqual(['2026-11-08-sao-paulo-race-3.jsonl.gz']);
  });
});

describe('pengunduh', () => {
  const jawab = (isi: unknown, status = 200) => new Response(JSON.stringify(isi), { status });
  it('menyimpan, tidak mengunduh ulang, dan memakai simpanan saat putus', async () => {
    const f = folder();
    const web = vi.fn(async () => jawab([1]));
    const a = pengunduh(f, { ambilWeb: web as any, percobaan: 1 });
    expect(await a('https://x.test/a', { segar: Infinity })).toMatchObject({ isi: [1], basi: false });
    await a('https://x.test/a', { segar: Infinity });
    expect(web).toHaveBeenCalledTimes(1);
    web.mockRejectedValue(new Error('putus'));
    expect(await a('https://x.test/a', { segar: 0 })).toMatchObject({ isi: [1], basi: true });
    await expect(a('https://x.test/b', { segar: 0 })).rejects.toThrow('putus');
  });
  it('permintaan kembar digabung, 404 OpenF1 dianggap jawaban', async () => {
    const web = vi.fn(async () => jawab({ detail: 'No results found.' }, 404));
    const a = pengunduh(folder(), { ambilWeb: web as any });
    const u = 'https://api.openf1.org/v1/x';
    const [p, q] = await Promise.all([a(u, { segar: 0 }), a(u, { segar: 0 })]);
    expect(p).toBe(q);
    expect(web).toHaveBeenCalledTimes(1);
  });
  it('antrean menghormati jeda dan jendela', async () => {
    const a = new Antrean({ jeda: 20, jendela: 200, maks: 3 });
    const t: number[] = [];
    await Promise.all(Array.from({ length: 5 }, () => a.giliran().then(() => t.push(Date.now()))));
    for (let i = 1; i < 5; i++) expect(t[i]! - t[i - 1]!).toBeGreaterThanOrEqual(18);
    expect(t[3]! - t[0]!).toBeGreaterThanOrEqual(198);
  });
});

describe('sambungan F1', () => {
  function tiruan() {
    let kini = 0;
    const waktu = new Set<{ t: number; f: () => void }>();
    const soket: { p: Pendengar; kirim: string[]; tertutup: boolean }[] = [];
    const l: Lingkungan & { gagal: Error | null } = {
      gagal: null,
      async negosiasi() { if (l.gagal) throw l.gagal; return { alamat: 'wss://x', cookie: 'c' }; },
      soket(_a, _c, p) { const s = { p, kirim: [] as string[], tertutup: false }; soket.push(s); return { kirim: (t) => s.kirim.push(t), tutup: () => { s.tertutup = true; } }; },
      tunda(ms, f) { const x = { t: kini + ms, f }; waktu.add(x); return () => waktu.delete(x); },
      sekarang: () => kini,
    };
    const maju = async (ms: number) => {
      const sampai = kini + ms;
      for (;;) {
        const x = [...waktu].filter((y) => y.t <= sampai).sort((a, b) => a.t - b.t)[0];
        if (!x) break;
        kini = x.t; waktu.delete(x); x.f();
        await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
      }
      kini = sampai;
    };
    return { l, soket, maju, reda: async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); } };
  }
  const AWAL = '{"type":3,"invocationId":"0","result":{"SessionInfo":{"Key":1}}}\x1e';

  it('jabat tangan, berlangganan, lalu menerima keadaan awal yang terpotong dua bacaan', async () => {
    const t = tiruan(), terima: Pesan[] = [];
    const s = new SambunganF1(t.l, (p) => terima.push(...p));
    s.mulai(); await t.reda();
    const k = t.soket[0]!;
    k.p.buka(); expect(k.kirim[0]).toContain('"protocol":"json"');
    k.p.teks('{}\x1e'); expect(k.kirim[1]).toContain('Subscribe');
    k.p.teks(AWAL.slice(0, 20)); expect(terima).toHaveLength(0);
    k.p.teks(AWAL.slice(20)); expect(terima[0]).toMatchObject({ jenis: 'awal' });
    expect(s.status.keadaan).toBe('tersambung');
  });
  it('sambung ulang bertahap 1 sampai 30 detik, satu soket pada satu waktu', async () => {
    const t = tiruan(), jeda: number[] = [];
    const s = new SambunganF1(t.l, () => {}, (x) => { if (x.keadaan === 'menunggu') jeda.push(x.cobaLagi - t.l.sekarang()); });
    s.mulai(); await t.reda();
    for (let i = 0; i < 7; i++) { t.soket.at(-1)!.p.tutup('putus'); await t.maju(jeda.at(-1)!); await t.reda(); }
    expect(jeda).toEqual([1000, 2000, 4000, 8000, 16000, 30000, 30000]);
    expect(t.soket.filter((x) => !x.tertutup)).toHaveLength(1);
  });
  it('soket yang sunyi dianggap mati; ping menjaganya hidup', async () => {
    const t = tiruan();
    const s = new SambunganF1(t.l, () => {});
    s.mulai(); await t.reda();
    const k = t.soket[0]!; k.p.buka(); k.p.teks('{}\x1e'); k.p.teks(AWAL);
    for (let i = 0; i < 10; i++) { await t.maju(15_000); k.p.teks('{"type":6}\x1e'); }
    expect(s.status.keadaan).toBe('tersambung');
    await t.maju(50_000);
    expect(k.tertutup).toBe(true);
    expect(s.status.keadaan).toBe('menunggu');
  });
  it('penolakan login dibedakan dari putus, dan berhenti benar-benar berhenti', async () => {
    const t = tiruan(); t.l.gagal = new Ditolak('401');
    const s = new SambunganF1(t.l, () => {});
    s.mulai(); await t.reda();
    expect(s.status.keadaan).toBe('ditolak');
    s.berhenti(); await t.maju(120_000);
    expect(t.soket).toHaveLength(0);
    expect(s.status.keadaan).toBe('putus');
  });
});
