/**
 * Sambungan ke aliran live timing F1. Satu soket, sambung ulang bertahap 1 sampai 30 detik.
 * Soket, negosiasi, dan pewaktu disuntikkan supaya berkas ini jalan di Node maupun Android.
 */
import { JABAT_TANGAN, LANGGANAN, TOPIK, uraiBingkai, type Pesan } from '../pesan.ts';

export const NEGOSIASI = 'https://livetiming.formula1.com/signalrcore/negotiate';
export const alamatSoket = (token: string) => `wss://livetiming.formula1.com/signalrcore?id=${encodeURIComponent(token)}`;

export interface Soket { kirim(teks: string): void; tutup(): void }
export interface Pendengar { buka(): void; teks(isi: string): void; tutup(alasan: string): void }
export interface Lingkungan {
  /** Mengembalikan alamat soket siap pakai beserta cookie penyeimbang beban. */
  negosiasi(): Promise<{ alamat: string; cookie: string }>;
  soket(alamat: string, cookie: string, p: Pendengar): Soket;
  tunda(ms: number, f: () => void): () => void;
  sekarang(): number;
}

export type StatusSambungan =
  | { keadaan: 'putus'; alasan: string | null }
  | { keadaan: 'menyambung' }
  | { keadaan: 'tersambung'; sejak: number }
  | { keadaan: 'menunggu'; alasan: string; cobaLagi: number }
  /** Server meminta login (401/403). Dikatakan apa adanya; tidak dicoba ditembus. */
  | { keadaan: 'ditolak'; alasan: string; cobaLagi: number };

export class Ditolak extends Error {}

const JEDA_AWAL = 1000, JEDA_MAKS = 30_000;
/** Ping datang tiap 15 detik. Sunyi selama ini berarti soket sudah mati tanpa pemberitahuan. */
const SUNYI = 50_000;
/** Sambungan baru dianggap sehat, dan jeda kembali ke awal, setelah bertahan selama ini. */
const SEHAT = 60_000;

export class SambunganF1 {
  status: StatusSambungan = { keadaan: 'putus', alasan: null };
  readonly #l: Lingkungan;
  readonly #pesan: (p: Pesan[]) => void;
  readonly #ubahStatus: (s: StatusSambungan) => void;
  #soket: Soket | null = null;
  #jeda = JEDA_AWAL;
  /** Bertambah setiap percobaan; jawaban dari percobaan lama diabaikan. */
  #giliran = 0;
  #batalWaktu: (() => void) | null = null;

  constructor(l: Lingkungan, pesan: (p: Pesan[]) => void, status: (s: StatusSambungan) => void = () => {}) {
    this.#l = l; this.#pesan = pesan; this.#ubahStatus = status;
  }

  mulai(): void { if (this.status.keadaan === 'putus') { this.#jeda = JEDA_AWAL; void this.#sambung(); } }

  berhenti(): void {
    this.#bersihkan();
    this.#setel({ keadaan: 'putus', alasan: null });
  }

  /** Minta keadaan lengkap yang baru, misalnya saat sesi berganti atau laptop bangun dari tidur. */
  sambungUlang(): void {
    if (this.status.keadaan === 'putus') return;
    this.#bersihkan();
    void this.#sambung();
  }

  #setel(s: StatusSambungan) { this.status = s; this.#ubahStatus(s); }

  #bersihkan() {
    this.#giliran++;
    this.#batalWaktu?.(); this.#batalWaktu = null;
    this.#soket?.tutup(); this.#soket = null;
  }

  async #sambung() {
    const g = ++this.#giliran;
    const masih = () => g === this.#giliran;
    this.#setel({ keadaan: 'menyambung' });
    this.#jaga(g);
    try {
      const { alamat, cookie } = await this.#l.negosiasi();
      if (!masih()) return;
      let sisa = '', siap = false, sejak = 0;
      this.#soket = this.#l.soket(alamat, cookie, {
        buka: () => { if (masih()) this.#soket?.kirim(JABAT_TANGAN); },
        teks: (isi) => {
          if (!masih()) return;
          this.#jaga(g);
          const b = uraiBingkai(sisa + isi, this.#l.sekarang());
          sisa = b.sisa;
          if (b.siap && !siap) { siap = true; this.#soket?.kirim(LANGGANAN(TOPIK)); }
          if (b.pesan.length) {
            if (!sejak) { sejak = this.#l.sekarang(); this.#setel({ keadaan: 'tersambung', sejak }); }
            if (this.#l.sekarang() - sejak > SEHAT) this.#jeda = JEDA_AWAL;
            this.#pesan(b.pesan);
          }
          if (masih() && b.galat) this.#gagal(g, b.galat, false);
        },
        tutup: (alasan) => this.#gagal(g, alasan, false),
      });
    } catch (e) {
      this.#gagal(g, e instanceof Error ? e.message : String(e), e instanceof Ditolak);
    }
  }

  #jaga(g: number) {
    this.#batalWaktu?.();
    this.#batalWaktu = this.#l.tunda(SUNYI, () => this.#gagal(g, 'tidak ada kabar dari server', false));
  }

  #gagal(g: number, alasan: string, ditolak: boolean) {
    if (g !== this.#giliran) return;
    this.#bersihkan();
    const jeda = this.#jeda;
    this.#jeda = Math.min(JEDA_MAKS, jeda * 2);
    this.#setel({ keadaan: ditolak ? 'ditolak' : 'menunggu', alasan, cobaLagi: this.#l.sekarang() + jeda });
    this.#batalWaktu = this.#l.tunda(jeda, () => void this.#sambung());
  }
}
