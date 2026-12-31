/** Perekam sesi live dalam format mentah, dan pembaca rekaman. Satu berkas per sesi. */
import { createReadStream, createWriteStream, existsSync, type WriteStream } from 'node:fs';
import { appendFile, copyFile, mkdir, readdir, readFile, rename, rm, stat } from 'node:fs/promises';
import { once } from 'node:events';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { promisify } from 'node:util';
import { createGunzip, gzip } from 'node:zlib';
import { keBaris, uraiBaris, type Pesan, type PesanAwal } from '../inti/pesan.ts';

const padat = promisify(gzip);

/** Baca `.jsonl` atau `.jsonl.gz`. Bagian akhir yang terpotong diabaikan, isinya yang utuh tetap dipakai. */
export async function bacaRekaman(berkas: string): Promise<Pesan[]> {
  const hasil: Pesan[] = [];
  const mentah = createReadStream(berkas);
  const aliran = berkas.endsWith('.gz') ? mentah.pipe(createGunzip()) : mentah;
  // Galat dari dekompresi harus ditangani, kalau tidak proses berhenti karena berkas terpotong.
  let galat: unknown = null;
  const baris = createInterface({ input: aliran, crlfDelay: Infinity });
  const tangani = (e: unknown) => { galat = e; baris.close(); };
  aliran.on('error', tangani);
  if (aliran !== mentah) mentah.on('error', tangani);
  for await (const b of baris) { const p = uraiBaris(b); if (p) hasil.push(p); }
  if (!hasil.length) throw galat ?? new Error(`Rekaman kosong: ${berkas}`);
  return hasil;
}

export interface InfoRekaman { nama: string; ukuran: number; diubah: number; aktif: boolean }

export class Perekam {
  readonly folder: string;
  batas: number;
  #awal: PesanAwal | null = null;
  #aliran: WriteStream | null = null;
  #nama: string | null = null;
  #kunci = '';
  #antre: Promise<void> = Promise.resolve();

  constructor(folder: string, batasBita = 2 * 1024 ** 3) { this.folder = folder; this.batas = batasBita; }

  get aktif(): string | null { return this.#nama; }

  /** Pesan ditulis berurutan. Rekaman baru dibuat saat ada perubahan sungguhan, bukan hanya keadaan lama. */
  tulis(pesan: readonly Pesan[]): Promise<void> {
    return this.#lanjut(async () => {
      for (const p of pesan) {
        if (p.jenis === 'awal') {
          const kunci = String(p.topik.SessionInfo?.Key ?? '');
          if (this.#aliran && kunci !== this.#kunci) await this.#tutup();
          this.#awal = p;
          this.#kunci = kunci;
          if (this.#aliran) await this.#baris(p);
          continue;
        }
        if (!this.#awal) continue;
        if (!this.#aliran) {
          if (p.topik === 'Heartbeat') continue;
          await this.#buka();
          await this.#baris(this.#awal);
        }
        await this.#baris(p);
      }
    });
  }

  tutup(): Promise<void> { return this.#lanjut(() => this.#tutup()); }

  /** Padatkan sisa rekaman dari penutupan mendadak, lalu terapkan batas ukuran. Panggil saat mulai. */
  rapikan(): Promise<void> {
    return this.#lanjut(async () => {
      await mkdir(this.folder, { recursive: true });
      for (const n of await readdir(this.folder)) {
        if (n.endsWith('.tmp')) await rm(join(this.folder, n));
        else if (n.endsWith('.jsonl') && n !== this.#nama) await this.#padatkan(n);
      }
      await this.#pangkas();
    });
  }

  async daftar(): Promise<InfoRekaman[]> {
    const nama = (await readdir(this.folder).catch(() => [] as string[])).filter((n) => /\.jsonl(\.gz)?$/.test(n));
    const info = await Promise.all(nama.map(async (n) => {
      const s = await stat(join(this.folder, n));
      return { nama: n, ukuran: s.size, diubah: s.mtimeMs, aktif: n === this.#nama };
    }));
    return info.sort((a, b) => b.diubah - a.diubah);
  }

  #lanjut(f: () => Promise<void>): Promise<void> {
    const p = this.#antre.then(f);
    this.#antre = p.catch(() => {}); // satu kegagalan tidak menghentikan antrean
    return p;
  }

  async #buka() {
    await mkdir(this.folder, { recursive: true });
    const i = this.#awal!.topik.SessionInfo ?? {};
    const teks = `${String(i.StartDate ?? '').slice(0, 10)} ${i.Meeting?.Location ?? ''} ${i.Name ?? ''} ${this.#kunci}`;
    const aman = teks.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    this.#nama = `${aman || 'sesi'}.jsonl`;
    this.#aliran = createWriteStream(join(this.folder, this.#nama), { flags: 'a' });
    await once(this.#aliran, 'open');
    this.#aliran.on('error', () => { this.#aliran = null; this.#nama = null; }); // misalnya disk penuh; sesi tetap tampil
  }

  async #baris(p: Pesan) {
    const a = this.#aliran;
    if (a && !a.write(`${keBaris(p)}\n`)) await Promise.race([once(a, 'drain'), once(a, 'close')]);
  }

  async #tutup() {
    const a = this.#aliran, n = this.#nama;
    this.#aliran = null; this.#nama = null;
    if (!a || !n) return;
    a.end();
    await once(a, 'close');
    await this.#padatkan(n);
    await this.#pangkas();
  }

  /** Bagian baru ditambahkan sebagai anggota gzip berikutnya, jadi sesi yang disambung lagi tetap satu berkas. */
  async #padatkan(n: string) {
    const sumber = join(this.folder, n), tujuan = `${sumber}.gz`, sementara = `${tujuan}.tmp`;
    if (existsSync(tujuan)) await copyFile(tujuan, sementara); else await rm(sementara, { force: true });
    await appendFile(sementara, await padat(await readFile(sumber)));
    await rename(sementara, tujuan);
    await rm(sumber);
  }

  /** Buang rekaman terlama sampai muat. Rekaman terbaru dan yang sedang ditulis tidak pernah dibuang. */
  async #pangkas() {
    const semua = await this.daftar();
    let total = semua.reduce((n, r) => n + r.ukuran, 0);
    for (const r of semua.slice(1).reverse()) {
      if (total <= this.batas) break;
      if (r.aktif) continue;
      await rm(join(this.folder, r.nama));
      total -= r.ukuran;
    }
  }
}
