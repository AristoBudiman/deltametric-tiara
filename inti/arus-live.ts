/** Mengikuti sesi live di sisi layar: menyatukan riwayat dengan soket, dan menaksir jam aliran. Tanpa jaringan; pemakainya yang mengirim isinya. */
import { uraiBaris, type Pesan } from './pesan.ts';

/**
 * Jam aliran dari sudut pandang layar ini. Jam HP dan jam F1 tidak sama, dan pesan datang bergelombang,
 * jadi yang dipakai nilai tengah selisih keduanya dari pesan-pesan terakhir.
 */
export class JamAliran {
  readonly #selisih: number[] = [];
  #akhir: { waktu: number; di: number } | null = null;
  #tengah: number | null = null;
  /** `kini`: jam layar saat pesan tiba. */
  catat(waktu: number, kini: number): void {
    this.#selisih.push(kini - waktu); if (this.#selisih.length > 120) this.#selisih.shift();
    const u = [...this.#selisih].sort((a, b) => a - b); this.#tengah = u[Math.floor(u.length / 2)]!; this.#akhir = { waktu, di: kini };
  }
  /** Riwayat tidak memberi tahu kapan ia dikirim; cukup dipakai sampai pesan pertama tiba. */
  mulai(waktu: number, kini: number): void { this.#selisih.length = 0; this.#tengah = null; this.#akhir = { waktu, di: kini }; }
  jam(kini: number): number { return this.#tengah !== null ? kini - this.#tengah : this.#akhir ? this.#akhir.waktu + kini - this.#akhir.di : kini; }
  /** Milidetik sejak pesan terakhir tiba. */
  diam(kini: number): number { return this.#akhir ? kini - this.#akhir.di : 0; }
}

/** Riwayat dan soket berjalan sendiri-sendiri; di sini keduanya dijahit menurut nomor urut, tanpa celah dan tanpa ganda. */
export class PenjahitLive {
  rangkaian: number | null = null;
  #jumlah = 0;
  #antre: { rangkaian: number; dari: number; baris: string[] }[] = [];

  /** Riwayat lengkap sudah tiba. Mengembalikan seluruh pesannya, termasuk yang sempat datang lewat soket. */
  riwayat(rangkaian: number, baris: string[]): Pesan[] {
    this.rangkaian = rangkaian; this.#jumlah = baris.length;
    const semua = [...baris], antre = this.#antre; this.#antre = [];
    for (const a of antre) if (a.rangkaian === rangkaian) semua.push(...this.#ambil(a.dari, a.baris) ?? []);
    return semua.flatMap((b) => uraiBaris(b) ?? []);
  }
  /** Potongan dari soket. `null` berarti ada celah atau sesi baru: riwayat harus diminta lagi. */
  soket(rangkaian: number, dari: number, baris: string[]): Pesan[] | null {
    if (this.rangkaian === null || rangkaian !== this.rangkaian) { this.#antre.push({ rangkaian, dari, baris }); return null; }
    const b = this.#ambil(dari, baris);
    if (!b) { this.#antre = [{ rangkaian, dari, baris }]; this.rangkaian = null; return null; }
    return b.flatMap((x) => uraiBaris(x) ?? []);
  }
  /** Keadaan terkini sudah digabung sampai baris ke-`jumlah`; yang dari soket dilanjutkan dari situ. */
  potret(rangkaian: number, jumlah: number): void { this.rangkaian = rangkaian; this.#jumlah = jumlah; this.#antre = []; }
  /** Soket baru saja tersambung lagi: cocokkah hitungan kita? */
  cocok(rangkaian: number, jumlah: number): boolean { return rangkaian === this.rangkaian && jumlah === this.#jumlah; }
  putus(): void { this.#antre = []; }
  #ambil(dari: number, baris: string[]): string[] | null {
    if (dari > this.#jumlah) return null;
    const b = baris.slice(this.#jumlah - dari); this.#jumlah += b.length; return b;
  }
}
