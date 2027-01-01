/**
 * Keadaan terkini sebuah sesi live, digabung dari semua pesannya, supaya penonton yang baru datang langsung melihat layar terisi.
 * Riwayat lengkapnya dipotong-potong menurut nomor urut. Tanpa jaringan dan tanpa simpanan; pemakainya relay di Cloudflare.
 */
import { gabung, salin, type Objek } from './gabung.ts';
import { keBaris, type Pesan } from './pesan.ts';

/** Bingkai pertama untuk penonton baru. `umur`: milidetik sejak pesan terakhir, karena jam penonton bisa salah. */
export interface Potret { jenis: 'potret'; rangkaian: number; jumlah: number; baris: string; umur: number }
export interface Potongan { dari: number; jumlah: number }
export interface IsiRiwayat { rangkaian: number; potongan: Potongan[]; jumlah: number }

export class Pengumpul {
  /** Berganti setiap sesi baru; nomor urut hanya berarti di dalam satu rangkaian. */
  rangkaian = 0;
  kunci = '';
  /** Banyaknya baris di rangkaian ini, termasuk yang sudah disimpan. */
  jumlah = 0;
  topik: Objek = {};
  /** Waktu pesan terakhir, dan kapan ia tiba di sini. */
  waktu = 0; tiba = 0;
  /** Baris yang belum masuk potongan tersimpan. */
  ekor: string[] = [];

  /** Mengembalikan kelompok baris yang baru; lebih dari satu hanya bila sesinya berganti di tengah. */
  tambah(pesan: readonly Pesan[], kini: number): { rangkaian: number; dari: number; baris: string[] }[] {
    const hasil: { rangkaian: number; dari: number; baris: string[] }[] = [];
    let k = { rangkaian: this.rangkaian, dari: this.jumlah, baris: [] as string[] };
    for (const p of pesan) {
      const info = p.jenis === 'awal' ? p.topik.SessionInfo : p.topik === 'SessionInfo' ? p.data : null, kunci = info?.Key == null ? '' : String(info.Key);
      if (kunci && kunci !== this.kunci) {
        if (k.baris.length) hasil.push(k);
        this.kunci = kunci; this.rangkaian++; this.jumlah = 0; this.ekor = []; this.topik = {}; this.waktu = 0;
        k = { rangkaian: this.rangkaian, dari: 0, baris: [] };
      }
      this.#gabung(p); const b = keBaris(p); k.baris.push(b); this.ekor.push(b); this.jumlah++; this.tiba = kini;
    }
    if (k.baris.length) hasil.push(k);
    return hasil;
  }
  /** Membangun ulang keadaan dari baris tersimpan, sesudah objeknya dimulai ulang. */
  pulihkan(pesan: Iterable<Pesan>): void { for (const p of pesan) this.#gabung(p); }
  #gabung(p: Pesan): void {
    if (p.jenis === 'awal') { this.topik = salin(p.topik); this.waktu = Math.max(this.waktu, p.terima); return; }
    this.topik[p.topik] = gabung(this.topik[p.topik], p.data); this.waktu = Math.max(this.waktu, p.waktu);
  }
  potret(kini: number): Potret | null {
    if (!this.jumlah) return null;
    return { jenis: 'potret', rangkaian: this.rangkaian, jumlah: this.jumlah, baris: keBaris({ jenis: 'awal', terima: this.waktu, topik: this.topik }), umur: Math.max(0, kini - this.tiba) };
  }
}
