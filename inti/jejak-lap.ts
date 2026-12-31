/**
 * Letak semua mobil sebagai fungsi waktu, dari saat tiap mobil melewati garis finis. Untuk balapan yang sudah selesai:
 * bisa maju dan mundur seketika tanpa memutar pesannya lagi. Di antara dua garis letaknya taksiran menurut laju acuan sirkuit.
 */
import type { Lintasan } from './lintasan.ts';
import type { Sesi } from './sesi.ts';

export interface LetakLap { /** Meter sejak garis finis pertama; bisa negatif di grid. */ S: number; yakin: number; box: boolean; lap: number }
interface Jalan { grid: number; lap: { mulai: number; selesai: number; no: number; box: boolean }[]; keluar: boolean }

export class JejakLap {
  readonly mulai: number;
  readonly akhir: number;
  readonly #m = new Map<string, Jalan>();
  readonly #l: Lintasan;
  /** `mulai`: saat lampu padam. */
  constructor(s: Sesi, l: Lintasan, mulai: number) {
    this.#l = l; this.mulai = mulai; let akhir = mulai;
    for (const m of s.mobil) {
      const c = s.catatan[m]; if (!c?.lap.length) continue;
      const lap = [...c.lap].sort((a, b) => a.no - b.no); let lalu = mulai; const jalan: Jalan = { grid: Number(s.topik.TimingAppData?.Lines?.[m]?.GridPos) || 22, lap: [], keluar: !!s.baris[m]?.Retired };
      for (const x of lap) { if (x.selesai <= lalu) continue; jalan.lap.push({ mulai: lalu, selesai: x.selesai, no: x.no, box: c.pit.some((p) => p.masuk < x.selesai && (p.keluar ?? Infinity) > lalu) }); lalu = x.selesai; }
      akhir = Math.max(akhir, lalu); this.#m.set(m, jalan);
    }
    this.akhir = akhir;
  }
  get mobil(): string[] { return [...this.#m.keys()]; }
  pada(m: string, t: number): LetakLap | null {
    const j = this.#m.get(m), P = this.#l.panjang; if (!j) return null;
    const awal = -8 * j.grid; if (t <= this.mulai) return { S: awal, yakin: 1, box: false, lap: 1 };
    const x = j.lap.find((y) => t < y.selesai), L = this.#l.waktuDi(P);
    if (x) {
      const f = (t - x.mulai) / (x.selesai - x.mulai), S = (x.no - 1) * P + this.#l.jarakPada(f * L);
      // Dari grid ke garis: selisih awalnya habis selama lap pertama.
      return { S: x.no === j.lap[0]!.no ? S + awal * (1 - f) : S, yakin: 1, box: x.box, lap: x.no };
    }
    const u = j.lap.at(-1)!, lewat = t - u.selesai;
    return { S: u.no * P + (j.keluar ? 0 : this.#l.jarakPada(lewat / 1600)), yakin: Math.max(0, 1 - lewat / 40_000), box: false, lap: u.no };
  }
  /** Urutan di lintasan pada saat itu, dari yang terdepan. */
  urutan(t: number): { mobil: string; letak: LetakLap }[] {
    return this.mobil.flatMap((mobil) => { const letak = this.pada(mobil, t); return letak ? [{ mobil, letak }] : []; }).sort((a, b) => b.letak.S - a.letak.S);
  }
}
