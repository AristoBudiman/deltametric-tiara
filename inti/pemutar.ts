/** Pemutar pesan menurut waktu. Dipakai untuk rekaman, replay, dan nanti tunda siaran. */
import type { Pesan } from './pesan.ts';
import { Sesi, type Kejadian } from './sesi.ts';

export const waktuPesan = (p: Pesan) => (p.jenis === 'awal' ? p.terima : p.waktu);

export class Pemutar {
  readonly pesan: Pesan[];
  /** Jam tiap pesan, dibuat tidak pernah mundur supaya urutan terima tetap dihormati. */
  readonly #jam: number[];
  sesi = new Sesi();
  posisi: number;
  kecepatan = 1;
  berjalan = false;
  #berikut = 0;
  /** Dipanggil untuk setiap pesan yang diterapkan, termasuk saat melompat. */
  readonly #dengar: ((k: Kejadian[], sesi: Sesi) => void) | undefined;
  readonly #ulang: (() => void) | undefined;

  constructor(pesan: readonly Pesan[], dengar?: { kejadian(k: Kejadian[], sesi: Sesi): void; ulang(): void }) {
    this.#dengar = dengar?.kejadian.bind(dengar); this.#ulang = dengar?.ulang.bind(dengar);
    if (!pesan.length) throw new Error('Tidak ada pesan untuk diputar');
    this.pesan = [...pesan];
    this.#jam = [];
    // Jam keadaan awal di rekaman adalah jam terima, yang bisa lebih lambat daripada jam pesan.
    let j = Math.min(...pesan.slice(0, 50).map(waktuPesan));
    pesan.forEach((p, i) => {
      if (p.jenis === 'ubah') j = Math.max(j, p.waktu);
      this.#jam[i] = j;
    });
    this.posisi = this.mulai;
    this.#majuKe(this.posisi);
  }

  /** Pesan live yang baru datang. Diterapkan saat jam layar sampai ke sana, jadi tunda siaran tidak butuh jalur lain. */
  tambah(pesan: readonly Pesan[]): void {
    let j = this.akhir;
    for (const p of pesan) {
      // Keadaan awal sesudah sambung ulang tidak punya waktu kejadian; ia berlaku mulai pesan terakhir.
      if (p.jenis === 'ubah') j = Math.max(j, p.waktu);
      this.pesan.push(p); this.#jam.push(j);
    }
  }

  /** Riwayat lengkap menggantikan keadaan ringkas. Jam layar tidak berubah; yang dibangun ulang hanya isinya. */
  ganti(pesan: readonly Pesan[]): void {
    this.pesan.length = 0; this.#jam.length = 0; let j = Math.min(...pesan.slice(0, 50).map(waktuPesan));
    for (const p of pesan) { if (p.jenis === 'ubah') j = Math.max(j, p.waktu); this.pesan.push(p); this.#jam.push(j); }
    this.sesi = new Sesi(); this.#berikut = 0; this.#ulang?.(); this.#majuKe(this.posisi);
  }

  get mulai(): number { return this.#jam[0]!; }
  get akhir(): number { return this.#jam[this.#jam.length - 1]!; }

  /** Majukan jam sebanyak `lewat` milidetik nyata. */
  detak(lewat: number): Kejadian[] {
    if (!this.berjalan) return [];
    this.posisi = Math.min(this.akhir, this.posisi + lewat * this.kecepatan);
    if (this.posisi >= this.akhir) this.berjalan = false;
    return this.#majuKe(this.posisi);
  }

  /** Lompat. Mundur berarti membangun ulang dari awal; kejadian lompatan tidak dilaporkan. */
  lompat(ke: number): void {
    const tuju = Math.min(this.akhir, Math.max(this.mulai, ke));
    if (tuju < this.posisi) { this.sesi = new Sesi(); this.#berikut = 0; this.#ulang?.(); }
    this.posisi = tuju;
    this.#majuKe(tuju);
  }

  /**
   * Live: jam aliran `t` boleh melewati pesan terakhir, supaya mobil tetap bergerak di antara dua pesan. Selisih kecil dikejar
   * pelan supaya tidak tersentak; yang besar (tunda siaran diubah, tab lama tersembunyi) langsung dilompati.
   */
  ikuti(t: number, lewat: number): Kejadian[] {
    const beda = t - this.posisi;
    if (beda < -1500) { this.sesi = new Sesi(); this.#berikut = 0; this.#ulang?.(); this.posisi = Math.max(this.mulai, t); this.#majuKe(this.posisi); return []; }
    if (beda > 2000) { this.posisi = t; this.#majuKe(t); return []; }
    this.posisi += Math.max(0, Math.min(beda, lewat * (beda > lewat ? 1.2 : 1))); return this.#majuKe(this.posisi);
  }

  #majuKe(t: number): Kejadian[] {
    const k: Kejadian[] = [];
    while (this.#berikut < this.pesan.length && this.#jam[this.#berikut]! <= t) {
      const baru = this.sesi.terapkan(this.pesan[this.#berikut++]!);
      this.#dengar?.(baru, this.sesi);
      k.push(...baru);
    }
    return k;
  }
}
