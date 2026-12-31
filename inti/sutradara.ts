/** Memilih apa yang layak dilihat kamera, seperti sutradara siaran: tenang, tidak berpindah terlalu sering, dan kejadian besar didahulukan. */
import { pertarungan } from './cerita.ts';
import { lapBerjalan } from './flying.ts';
import { jenisSesi, type Baris } from './klasemen.ts';
import type { Kejadian, Sesi } from './sesi.ts';

export type Bidikan = { jenis: 'seluruh' } | { jenis: 'ikuti'; mobil: string };
/** Lama satu bidikan paling sedikit, dan paling lama di satu mobil sebelum kembali melihat semuanya. */
const PALING_SEDIKIT = 9000, PALING_LAMA = 34_000, SELURUH = 7000;

export class Sutradara {
  bidikan: Bidikan = { jenis: 'seluruh' }; alasan = 'Seluruh lintasan';
  #sejak = 0; #mendesak: { mobil: string; alasan: string; sampai: number } | null = null; #lalu = '';
  /** `jam` adalah jam layar. Dipanggil setiap klasemen diperbarui. */
  pilih(s: Sesi, B: readonly Baris[], jam: number, favorit: ReadonlySet<string>): Bidikan {
    const umur = jam - this.#sejak, kode = (m: string) => B.find((b) => b.nomor === m)?.kode ?? m; if (umur < 0) this.#sejak = jam;
    const ke = (b: Bidikan, alasan: string) => { if (b.jenis !== this.bidikan.jenis || (b.jenis === 'ikuti' && this.bidikan.jenis === 'ikuti' && b.mobil !== this.bidikan.mobil)) { if (this.bidikan.jenis === 'ikuti') this.#lalu = this.bidikan.mobil; this.#sejak = jam; } this.bidikan = b; this.alasan = alasan; return b; };
    // Safety Car dan red flag: yang penting letak semua mobil.
    if (/[45]/.test(s.statusLintasan)) return ke({ jenis: 'seluruh' }, s.statusLintasan === '4' ? 'Safety Car, semua merapat' : 'Red flag');
    if (this.#mendesak && jam < this.#mendesak.sampai && B.some((b) => b.nomor === this.#mendesak!.mobil && b.status !== 'tersingkir')) return ke({ jenis: 'ikuti', mobil: this.#mendesak.mobil }, this.#mendesak.alasan);
    this.#mendesak = null; if (umur >= 0 && umur < (this.bidikan.jenis === 'seluruh' ? SELURUH : PALING_SEDIKIT)) return this.bidikan;
    const j = jenisSesi(s);
    if (j === 'race') {
      const p = pertarungan(s, B); if (p && !(umur > PALING_LAMA && this.bidikan.jenis === 'ikuti')) return ke({ jenis: 'ikuti', mobil: p.belakang.nomor }, `${p.belakang.kode} mengejar ${p.depan.kode}, P${p.depan.posisi}`);
    } else {
      // Lap cepat yang paling dekat selesai; favorit didahulukan.
      const f = B.flatMap((b) => { const x = b.status === 'lintasan' ? lapBerjalan(s, b.nomor) : null; return x && (x.selisih === null || x.selisih < 0.4) ? [{ b, n: x.selesai + (favorit.has(b.kode) ? 3 : 0) - (x.selisih ?? 0) }] : []; }).sort((a, b) => b.n - a.n)[0];
      if (f) return ke({ jenis: 'ikuti', mobil: f.b.nomor }, `${f.b.kode} sedang lap cepat`);
    }
    const fav = B.find((b) => favorit.has(b.kode) && b.status === 'lintasan'); if (fav && this.bidikan.jenis === 'seluruh' && fav.nomor !== this.#lalu) return ke({ jenis: 'ikuti', mobil: fav.nomor }, `${kode(fav.nomor)}, favoritmu`);
    return ke({ jenis: 'seluruh' }, 'Seluruh lintasan');
  }
  kejadian(K: readonly Kejadian[], s: Sesi): void {
    if (jenisSesi(s) !== 'race') return; const kode = (m: string) => String(s.topik.DriverList?.[m]?.Tla ?? m);
    for (const k of K) if (k.jenis === 'berhenti') this.#mendesak = { mobil: k.mobil, alasan: `${kode(k.mobil)} berhenti`, sampai: k.waktu + 14_000 }; else if (k.jenis === 'posisi' && k.ke === 1 && k.dari === 2) this.#mendesak = { mobil: k.mobil, alasan: `${kode(k.mobil)} memimpin`, sampai: k.waktu + 9000 };
  }
}
