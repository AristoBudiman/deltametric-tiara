/** Pengunduh JSON dengan simpanan di disk dan pembatas permintaan per situs. */
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';
import aplikasi from '../aplikasi.json' with { type: 'json' };
import paket from '../package.json' with { type: 'json' };
import type { Ambil, Hasil } from '../inti/sumber/ambil.ts';

const padat = promisify(gzip), buka = promisify(gunzip);
/** Nama dan versi pendek, tanpa keterangan apa pun tentang pemakainya. */
export const AGEN = `${aplikasi.nama}/${paket.version.split('.').slice(0, 2).join('.')}`;
const tidur = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export interface Batas { jeda: number; jendela: number; maks: number }
/** Sedikit di bawah batas resmi. OpenF1: 3 per detik dan 30 per menit. Jolpica: 4 per detik dan 500 per jam. */
const BATAS: Record<string, Batas> = {
  'api.openf1.org': { jeda: 400, jendela: 61_000, maks: 28 },
  'api.jolpi.ca': { jeda: 400, jendela: 3_600_000, maks: 400 },
};
const BATAS_LAIN: Batas = { jeda: 500, jendela: 60_000, maks: 30 };

export class Antrean {
  readonly #b: Batas;
  #waktu: number[] = [];
  #ekor: Promise<void> = Promise.resolve();
  constructor(b: Batas) { this.#b = b; }
  giliran(): Promise<void> {
    return (this.#ekor = this.#ekor.then(async () => {
      for (;;) {
        const kini = Date.now();
        this.#waktu = this.#waktu.filter((t) => kini - t < this.#b.jendela);
        const jeda = (this.#waktu.at(-1) ?? 0) + this.#b.jeda - kini;
        const penuh = this.#waktu.length >= this.#b.maks ? this.#waktu[0]! + this.#b.jendela - kini : 0;
        const tunggu = Math.max(jeda, penuh);
        if (tunggu <= 0) break;
        await tidur(tunggu);
      }
      this.#waktu.push(Date.now());
    }));
  }
}

export interface OpsiPengunduh { batas?: Record<string, Batas>; ambilWeb?: typeof fetch; percobaan?: number }

export function pengunduh(folder: string, o: OpsiPengunduh = {}): Ambil {
  const antrean = new Map<string, Antrean>();
  const berjalan = new Map<string, Promise<Hasil<any>>>();
  const web = o.ambilWeb ?? fetch;
  const batas = o.batas ?? BATAS;

  async function dariWeb(url: string): Promise<unknown> {
    const situs = new URL(url).host;
    let a = antrean.get(situs);
    if (!a) antrean.set(situs, (a = new Antrean(batas[situs] ?? BATAS_LAIN)));
    let galat: unknown;
    for (let i = 0; i < (o.percobaan ?? 4); i++) {
      if (i) await tidur(Math.min(20_000, 1000 * 2 ** i));
      await a.giliran();
      try {
        const r = await web(url, { headers: { 'User-Agent': AGEN, Accept: 'application/json' }, signal: AbortSignal.timeout(60_000) });
        // OpenF1 menjawab 404 beserta keterangan bila tidak ada baris yang cocok.
        if (r.ok || (r.status === 404 && situs === 'api.openf1.org')) return await r.json();
        galat = new Error(`HTTP ${r.status} dari ${situs}`);
        if (r.status !== 429 && r.status < 500) break;
        const ulang = Number(r.headers.get('retry-after'));
        if (ulang > 0) await tidur(Math.min(60, ulang) * 1000);
      } catch (e) { galat = e; }
    }
    throw galat;
  }

  async function kerjakan(url: string, segar: number): Promise<Hasil<any>> {
    const berkas = join(folder, `${createHash('sha256').update(url).digest('hex').slice(0, 32)}.json.gz`);
    let lama: { diambil: number; isi: unknown } | null = null;
    try { lama = JSON.parse((await buka(await readFile(berkas))).toString('utf8')); } catch { /* belum ada atau rusak */ }
    if (lama && Date.now() - lama.diambil < segar) return { isi: lama.isi, diambil: lama.diambil, basi: false };
    try {
      const isi = await dariWeb(url), diambil = Date.now();
      await mkdir(folder, { recursive: true });
      const sementara = `${berkas}.${process.pid}.tmp`;
      await writeFile(sementara, await padat(JSON.stringify({ url, diambil, isi })));
      await rename(sementara, berkas); // tidak pernah meninggalkan berkas setengah jadi
      return { isi, diambil, basi: false };
    } catch (e) {
      if (lama) return { isi: lama.isi, diambil: lama.diambil, basi: true };
      throw e;
    }
  }

  return (url, { segar }) => {
    let p = berjalan.get(url);
    if (!p) berjalan.set(url, (p = kerjakan(url, segar).finally(() => berjalan.delete(url))));
    return p;
  };
}
