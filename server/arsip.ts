/** Jadwal dan sesi lama untuk layar: diunduh sekali dari OpenF1, disimpan, lalu disajikan sebagai pesan yang sama dengan live. */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { balapanTerakhir, keKalender, type SesiKalender } from '../inti/jadwal.ts';
import { JejakGps, JejakTelemetri } from '../inti/jejak.ts';
import type { BerkasSirkuit } from '../inti/lintasan.ts';
import { waktuPesan } from '../inti/pemutar.ts';
import { keBaris, type Pesan } from '../inti/pesan.ts';
import { pesanDariOpenF1 } from '../inti/sumber/openf1-ke-pesan.ts';
import type { Ambil } from '../inti/sumber/ambil.ts';
import { prakiraan, type Prakiraan } from '../inti/sumber/prakiraan.ts';
import type { OpenF1, SesiOF1 } from '../inti/sumber/openf1.ts';

/** Prakiraan cuaca di sebuah sirkuit; null bila letaknya tidak diketahui. */
export const prakiraanSirkuit = (ambil: Ambil, sirkuit: string) => async (kunci: number): Promise<Prakiraan | null> => {
  let b: BerkasSirkuit; try { b = JSON.parse(await readFile(join(sirkuit, `${kunci}.json`), 'utf8')) as BerkasSirkuit; } catch { return null; }
  return b.letak ? prakiraan(ambil, ...b.letak) : null;
};

export class Arsip {
  readonly #api: OpenF1; readonly #sirkuit: string; readonly #simpan: string | undefined;
  /** `sirkuit`: folder berkas bentuk sirkuit. `simpan`: folder GPS dan telemetri yang sudah diringkas. */
  constructor(api: OpenF1, sirkuit: string, simpan?: string) { this.#api = api; this.#sirkuit = sirkuit; this.#simpan = simpan; }
  async jadwal(tahun: number): Promise<SesiKalender[]> { return (await this.#api.daftarSesi(tahun)).map(keKalender); }
  async #berkas(kunci: number): Promise<BerkasSirkuit | null> { try { return JSON.parse(await readFile(join(this.#sirkuit, `${kunci}.json`), 'utf8')) as BerkasSirkuit; } catch { return null; } }
  /** Baris pesan sebuah sesi, atau null bila OpenF1 belum punya datanya. */
  async pesan(kunci: number): Promise<string[] | null> { return (await this.#sesi(kunci))?.pesan.map(keBaris) ?? null; }
  async #sesi(kunci: number): Promise<{ s: SesiOF1; pesan: Pesan[] } | null> {
    const s = await this.#api.sesi(kunci); if (!s) return null;
    const b = await this.#api.bahan(s); if (!b.pembalap.length || !b.lap.length) return null;
    return { s, pesan: pesanDariOpenF1(b, await this.#berkas(s.circuit_key)) };
  }
  /** GPS atau telemetri asli semua mobil, diringkas. Unduhan pertamanya belasan permintaan, sesudah itu dari simpanan. */
  async jejak(kunci: number, jenis: 'gps' | 'telemetri'): Promise<Uint8Array | null> {
    const berkas = this.#simpan && join(this.#simpan, `${kunci}-${jenis}.bin`); if (berkas) try { return await readFile(berkas); } catch { /* belum ada */ }
    const x = await this.#sesi(kunci); if (!x) return null; const jam = x.pesan.map(waktuPesan).filter((t) => t > 0); let dari = Infinity, sampai = 0; for (const t of jam) { dari = Math.min(dari, t); sampai = Math.max(sampai, t); }
    const kumpul = async <T>(g: AsyncGenerator<T[]>) => { const h: T[][] = []; for await (const y of g) h.push(y); return h; };
    const j = jenis === 'gps' ? new JejakGps(await kumpul(this.#api.lokasi(x.s, dari, sampai))) : new JejakTelemetri(await kumpul(this.#api.telemetri(x.s, dari, sampai))); if (!j.mobil.length) return null;
    // Sesudah tiga hari datanya tidak berubah lagi.
    const isi = j.kemas(); if (berkas && Date.now() - Date.parse(x.s.date_end) > 3 * 86_400_000) { await mkdir(this.#simpan!, { recursive: true }); await writeFile(`${berkas}.tmp`, isi); await rename(`${berkas}.tmp`, berkas); }
    return isi;
  }
  /** Mengunduh balapan terakhir lebih dulu, supaya layarnya langsung terisi dan tetap ada saat internet mati atau OpenF1 tertutup. */
  async siapkan(kini = Date.now()): Promise<void> {
    const t = new Date(kini).getUTCFullYear(), j = [...await this.jadwal(t - 1), ...await this.jadwal(t)], r = balapanTerakhir(j, kini); if (r) await this.pesan(r.kunci);
  }
}
