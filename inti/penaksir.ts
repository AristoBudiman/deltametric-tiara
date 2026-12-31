/**
 * Menaksir letak mobil dari saat-saat ia melewati batas mini-sektor, sektor, dan garis finis.
 * Di antara dua batas mobil maju mengikuti profil acuan sirkuit. Hasilnya taksiran, bukan GPS.
 */
import { daftar } from './gabung.ts';
import { selisihLingkar, type Lintasan } from './lintasan.ts';
import type { Kejadian, Sesi } from './sesi.ts';
import { median } from './waktu.ts';

const LEWAT_PIT = 2064;

/** Letak akhir tiap mini-sektor. Berawal dari berkas sirkuit atau dugaan, lalu dipelajari dari lap bersih. */
export class LetakMini {
  readonly #l: Lintasan;
  readonly #contoh = new Map<string, number[]>();
  readonly #hasil = new Map<string, number>();
  #awal: number[][] = [];
  constructor(l: Lintasan) { this.#l = l; }

  /** Jumlah mini-sektor per sektor, dibaca dari data. */
  bentuk(jumlah: number[]): void {
    if (this.#awal.length === jumlah.length && jumlah.every((n, i) => this.#awal[i]!.length === n)) return;
    const { mini, sektor } = this.#l.berkas, P = this.#l.panjang;
    if (mini && jumlah.every((n, i) => mini[i]?.length === n)) { this.#awal = mini.map((s) => [...s]); return; }
    // Belum pernah dipelajari: dibagi sama panjang di dalam sektornya.
    const b = [0, ...(sektor ?? [P / 3, (2 * P) / 3]), P];
    this.#awal = jumlah.map((n, i) => Array.from({ length: n }, (_, j) => b[i]! + ((b[i + 1]! - b[i]!) * (j + 1)) / n));
  }
  get siap(): boolean { return this.#awal.length === 3; }
  get jumlah(): number[] { return this.#awal.map((s) => s.length); }

  belajar(i: number, j: number, s: number): void {
    const k = `${i}.${j}`, c = this.#contoh.get(k) ?? [];
    this.#contoh.set(k, c);
    c.push(s);
    if (c.length > 60) c.shift();
    if (c.length >= 5) this.#hasil.set(k, median(c)!);
  }
  letak(i: number, j: number): number | null { return this.#hasil.get(`${i}.${j}`) ?? this.#awal[i]?.[j] ?? null; }
  /** Untuk disimpan di berkas sirkuit; null bila masih ada yang belum terpelajari. */
  terpelajari(): number[][] | null {
    const h = this.#awal.map((s, i) => s.map((_, j) => this.#hasil.get(`${i}.${j}`) ?? null));
    return h.length && h.flat().every((v) => v !== null) ? (h as number[][]) : null;
  }
  /** Batas pertama sesudah s, dalam jarak yang boleh melewati satu putaran. */
  berikut(S: number): number {
    const P = this.#l.panjang, s = ((S % P) + P) % P;
    let baik = P - s;
    this.#awal.forEach((a, i) => a.forEach((_, j) => { const d = this.letak(i, j)! - s; if (d > 1 && d < baik) baik = d; }));
    return S + baik;
  }
}

/** Mobil diketahui berada di jarak S (kumulatif) pada waktu t. */
interface Jangkar { t: number; S: number; /** Perbandingan lama sesungguhnya dengan lama acuan sesudah titik ini. */ k: number }
type Ruas =
  | { jenis: 'jalan'; dari: number }
  | { jenis: 'start'; dari: number; S: number }
  | { jenis: 'pit'; dari: number; sampai: number | null; /** Jarak saat masuk. */ S: number }
  | { jenis: 'diam'; dari: number; S: number; sebab: 'grid' | 'berhenti' | 'tersingkir' };

interface Mobil {
  jangkar: Jangkar[]; ruas: Ruas[];
  /** Kejadian lap yang sedang berjalan, untuk mempelajari letak mini-sektor. */
  lap: { mulai: number; mini: [number, number, number][]; bersih: boolean } | null;
}

export type Jalur = 'lintasan' | 'pit' | 'diam';
export interface Taksiran {
  /** Jarak kumulatif, meter; `s` adalah sisanya dalam satu putaran. */
  S: number; s: number;
  jalur: Jalur;
  /** Bagian jalur pit yang sudah ditempuh, 0 sampai 1. */
  pit: number;
  /** 1 = baru saja dipastikan, 0 = sudah terlalu lama tanpa kabar dan sebaiknya tidak digambar. */
  yakin: number;
}

const PERCEPATAN = 9.5;
/** Panjang petak grid, meter. */
const PETAK = 8;
const SIMPAN = 200_000;
/** Sesudah batas berikutnya seharusnya lewat, taksiran memudar selama ini. */
const PUDAR = 8_000, TENGGANG = 6_000;

export interface OpsiPenaksir { /** Hanya sektor dan garis finis, untuk pembanding. */ tigaTitik?: boolean }

export class Penaksir {
  readonly lintasan: Lintasan;
  mini: LetakMini;
  readonly #o: OpsiPenaksir;
  #m = new Map<string, Mobil>();
  #lapTercepat = Infinity;
  #balapan = false;

  constructor(l: Lintasan, o: OpsiPenaksir = {}) { this.lintasan = l; this.mini = new LetakMini(l); this.#o = o; }

  ulang(): void { this.#m.clear(); this.#lapTercepat = Infinity; }

  #ambil(m: string): Mobil {
    let x = this.#m.get(m);
    if (!x) this.#m.set(m, (x = { jangkar: [], ruas: [], lap: null }));
    return x;
  }

  /** Beri setiap kejadian, berurutan, sesudah diterapkan ke `sesi`. */
  kejadian(ks: readonly Kejadian[], sesi: Sesi): void {
    if (!this.mini.siap || !this.#m.size) this.#mulai(sesi);
    for (const k of ks) {
      if (k.jenis === 'sesi-baru') { this.ulang(); this.#mulai(sesi); continue; }
      if (k.jenis === 'status-lintasan') { if (k.nilai !== '1') for (const x of this.#m.values()) if (x.lap) x.lap.bersih = false; continue; }
      if (k.jenis === 'status-sesi') { if (k.nilai === 'Started' && this.#balapan) this.#start(sesi, k.waktu); continue; }
      if (!('mobil' in k)) continue;
      const x = this.#ambil(k.mobil);
      if (k.jenis === 'mini') {
        if (k.status === LEWAT_PIT) { if (x.lap) x.lap.bersih = false; continue; }
        x.lap?.mini.push([k.sektor, k.segmen, k.waktu]);
        const s = this.mini.letak(k.sektor, k.segmen);
        if (s !== null && !this.#o.tigaTitik) this.#jangkar(x, k.waktu, s);
      } else if (k.jenis === 'sektor') {
        const s = k.sektor < 2 ? this.lintasan.berkas.sektor?.[k.sektor] : undefined;
        if (s !== undefined) this.#jangkar(x, k.waktu, s);
      } else if (k.jenis === 'lap') {
        this.#belajar(x, k.waktu, sesi.statusLintasan === '1');
        this.#garis(x, k.waktu, k.no);
      } else if (k.jenis === 'pit-masuk') {
        if (x.lap) x.lap.bersih = false;
        const p = this.lintasan.berkas.pit;
        if (p) this.#jangkar(x, k.waktu, p.masuk);
        x.ruas.push({ jenis: 'pit', dari: k.waktu, sampai: null, S: x.jangkar.at(-1)?.S ?? 0 });
      } else if (k.jenis === 'pit-keluar') {
        const r = x.ruas.at(-1), p = this.lintasan.berkas.pit;
        if (r?.jenis === 'pit') r.sampai = k.waktu;
        x.ruas.push({ jenis: 'jalan', dari: k.waktu });
        if (p) this.#jangkar(x, k.waktu, p.keluar, true);
        x.lap = null;
      } else if (k.jenis === 'berhenti' || k.jenis === 'tersingkir') {
        const lama = x.ruas.at(-1);
        const diGarasi = lama?.jenis === 'pit' && lama.sampai === null;
        if (diGarasi && k.jenis === 'berhenti') continue; // berhenti di box, bukan di lintasan
        const S = lama && (lama.jenis === 'diam' || lama.jenis === 'pit' && diGarasi) ? lama.S : this.taksir(k.mobil, k.waktu)?.S;
        if (S !== undefined) x.ruas.push({ jenis: 'diam', dari: k.waktu, S, sebab: k.jenis });
      }
      this.#rapikan(x, k.waktu);
    }
  }

  #mulai(sesi: Sesi): void {
    const jumlah = [0, 1, 2].map((i) => Math.max(0, ...sesi.mobil.map((m) => daftar(daftar(sesi.baris[m]?.Sectors).find(([a]) => a === i)?.[1]?.Segments).length)));
    if (jumlah.every((n) => n > 0)) this.mini.bentuk(jumlah);
    const i = sesi.topik.SessionInfo;
    this.#balapan = /race|sprint$/i.test(`${i?.Type ?? ''} ${i?.Name ?? ''}`) && !/quali/i.test(String(i?.Type ?? ''));
    if (this.#m.size) return;
    // Masuk di tengah sesi: mobil diletakkan di batas mini-sektor terakhir yang sudah menyala.
    const belumMulai = this.#balapan && !/Started|Aborted|Finished|Finalised|Ends/.test(sesi.statusSesi);
    for (const m of sesi.mobil) {
      const b = sesi.baris[m], x = this.#ambil(m);
      if (belumMulai) { x.ruas.push({ jenis: 'diam', dari: 0, S: this.#petak(sesi, m), sebab: 'grid' }); continue; }
      if (!b) continue;
      if (b.InPit) x.ruas.push({ jenis: 'pit', dari: sesi.jam - 3_600_000, sampai: null, S: (Number(b.NumberOfLaps) || 0) * this.lintasan.panjang + (this.lintasan.berkas.pit?.masuk ?? 0) });
      let s: number | null = null;
      for (const [a, sk] of daftar(b.Sectors)) for (const [c, g] of daftar(sk?.Segments)) if (Number(g?.Status) > 0) s = this.mini.letak(a, c) ?? s;
      if (s !== null) x.jangkar.push({ t: sesi.jam, S: (Number(b.NumberOfLaps) || 0) * this.lintasan.panjang + (s % this.lintasan.panjang), k: 1.05 });
      if (b.Retired || b.Stopped) x.ruas.push({ jenis: 'diam', dari: 0, S: x.jangkar[0]?.S ?? 0, sebab: 'tersingkir' });
    }
  }

  #petak(sesi: Sesi, m: string): number {
    const b = sesi.baris[m], pos = Number(sesi.topik.TimingAppData?.Lines?.[m]?.GridPos) || Number(b?.Position) || Number(b?.Line) || 22;
    return -PETAK * pos - 4;
  }

  #start(sesi: Sesi, t: number): void {
    // Sesudah red flag statusnya juga "Started", tetapi mobil keluar dari pit lane, bukan dari grid.
    if (sesi.mobil.some((m) => Number(sesi.baris[m]?.NumberOfLaps) > 0)) return;
    for (const m of sesi.mobil) {
      const x = this.#ambil(m), r = x.ruas.at(-1);
      if (sesi.baris[m]?.InPit || (r?.jenis === 'diam' && r.sebab !== 'grid')) continue;
      x.jangkar = []; x.lap = null;
      x.ruas = [{ jenis: 'start', dari: t, S: this.#petak(sesi, m) }];
    }
  }

  /** Garis finis memberi jumlah putaran yang pasti, jadi hitungan yang sempat meleset dibetulkan di sini. */
  #garis(x: Mobil, t: number, no: number): void {
    const S = no * this.lintasan.panjang, geser = S - Math.round((x.jangkar.at(-1)?.S ?? S) / this.lintasan.panjang) * this.lintasan.panjang;
    if (geser) { for (const a of x.jangkar) a.S += geser; for (const r of x.ruas) if ('S' in r) r.S += geser; }
    this.#jangkar(x, t, 0);
  }

  #jangkar(x: Mobil, t: number, s: number, paksa = false): void {
    const P = this.lintasan.panjang, L = this.lintasan, lalu = x.jangkar.at(-1), r = x.ruas.at(-1);
    if (r?.jenis === 'diam' && r.sebab !== 'tersingkir') x.ruas.push({ jenis: 'jalan', dari: t }); // ternyata berjalan lagi
    if (!lalu) {
      x.jangkar.push({ t, S: s, k: 1.05 });
      if (r?.jenis === 'start') x.ruas.push({ jenis: 'jalan', dari: t });
      return;
    }
    const dt = Math.max(0, t - lalu.t) / 1000;
    const duga = paksa ? lalu.S + ((((s - lalu.S) % P) + P) % P) : L.jarakPada(L.waktuDi(lalu.S) + dt / lalu.k);
    const S = duga + selisihLingkar(s, duga, P);
    if (S < lalu.S + 1) return; // kabar basi atau batas yang sama
    const acuan = L.waktuDi(S) - L.waktuDi(lalu.S);
    if (!paksa && dt < acuan * 0.6 && acuan - dt > 2) { x.jangkar.push({ t, S, k: lalu.k }); return; } // aliran sempat tersendat
    let k = lalu.k;
    if (acuan > 0.8 && !paksa) {
      const kini = Math.min(8, Math.max(0.85, dt / acuan));
      // Perubahan besar (Safety Car, kuning) diikuti seketika, yang kecil dirata-rata.
      k = Math.abs(kini / k - 1) > 0.12 ? kini * 0.7 + k * 0.3 : k * 0.75 + kini * 0.25;
    } else if (paksa) k = 1.08;
    x.jangkar.push({ t, S, k });
  }

  #belajar(x: Mobil, t: number, hijau: boolean): void {
    const l = x.lap, L = this.lintasan;
    if (l?.bersih && hijau) {
      const lama = t - l.mulai;
      if (lama > 30_000) this.#lapTercepat = Math.min(this.#lapTercepat, lama);
      if (lama > 30_000 && lama < this.#lapTercepat * 1.05) for (const [i, j, w] of l.mini) {
        const s = L.jarakPada(((w - l.mulai) / lama) * (L.berkas.lap ?? 90));
        const lazim = this.mini.letak(i, j);
        if (lazim !== null && Math.abs(selisihLingkar(s, lazim, L.panjang)) < 400) this.mini.belajar(i, j, Math.min(s, L.panjang));
      }
    }
    x.lap = { mulai: t, mini: [], bersih: hijau };
  }

  #rapikan(x: Mobil, t: number): void {
    while (x.jangkar.length > 2 && x.jangkar[1]!.t < t - SIMPAN) x.jangkar.shift();
    while (x.ruas.length > 1 && x.ruas[1]!.dari < t - SIMPAN) x.ruas.shift();
  }

  /** Letak mobil pada waktu t. Bila kabar sesudah t sudah ada (siaran ditunda), taksiran memakainya. */
  taksir(m: string, t: number): Taksiran | null {
    const x = this.#m.get(m), L = this.lintasan, P = L.panjang;
    if (!x) return null;
    const jadi = (S: number, jalur: Jalur, yakin: number, pit = 0): Taksiran => ({ S, s: ((S % P) + P) % P, jalur, pit, yakin });
    const r = x.ruas.findLast((a) => a.dari <= t);
    const i = x.jangkar.findLastIndex((a) => a.t <= t), a = x.jangkar[i], b = x.jangkar[i + 1];

    if (r?.jenis === 'diam') return jadi(r.S, 'diam', r.sebab === 'tersingkir' ? Math.max(0, 1 - (t - r.dari) / 20_000) : 1);
    if (r?.jenis === 'pit') {
      const p = L.berkas.pit, lama = (p?.lama ?? 20) * 1000, lewat = t - r.dari;
      const henti = r.sampai === null ? Infinity : Math.max(0, r.sampai - r.dari - lama);
      const jalan = lewat < lama / 2 ? lewat : lewat < lama / 2 + henti ? lama / 2 : lewat - henti;
      const f = Math.min(1, Math.max(0, jalan / lama));
      const jarak = p ? ((((p.keluar - p.masuk) % P) + P) % P) : 0;
      return jadi(r.S + f * jarak, 'pit', 1, f);
    }
    if (r?.jenis === 'start' && !a) {
      const d = (t - r.dari) / 1000, S = r.S + 0.5 * PERCEPATAN * d * d;
      if (b && b.t > t) return jadi(Math.min(S, b.S), 'lintasan', 1);
      return jadi(Math.min(S, this.mini.berikut(0)), 'lintasan', d > 15 ? 0 : 1);
    }
    // Keadaan awal bisa datang sedikit lebih lambat daripada jam layar.
    if (!a) return b && b.t - t < 10_000 ? jadi(L.jarakPada(L.waktuDi(b.S) - (b.t - t) / 1000), 'lintasan', 1) : null;
    const u = L.waktuDi(a.S);
    if (b) {
      const v = L.waktuDi(b.S);
      if (b.t - a.t < 60_000 || v - u > 20) return jadi(L.jarakPada(u + ((v - u) * (t - a.t)) / (b.t - a.t || 1)), 'lintasan', 1);
    }
    const dt = (t - a.t) / 1000, S = L.jarakPada(u + dt / a.k);
    const batas = this.#o.tigaTitik ? this.#batasTiga(a.S) : this.mini.berikut(a.S);
    if (S <= batas) return jadi(S, 'lintasan', 1);
    const telat = (dt - (L.waktuDi(batas) - u) * a.k) * 1000;
    return jadi(batas, 'lintasan', Math.min(1, Math.max(0, 1 - (telat - TENGGANG) / PUDAR)));
  }

  #batasTiga(S: number): number {
    const P = this.lintasan.panjang, s = ((S % P) + P) % P, b = [...(this.lintasan.berkas.sektor ?? []), P];
    return S - s + b.find((v) => v > s + 1)!;
  }
}

/** Menghaluskan taksiran untuk digambar: tidak pernah mundur dan mengejar tanpa meloncat. */
export class Gerak {
  readonly #l: Lintasan;
  #S: number | null = null;
  #t = 0;
  constructor(l: Lintasan) { this.#l = l; }
  /** `t` waktu sesi dalam milidetik. Mengembalikan jarak kumulatif yang digambar. */
  maju(tuju: number, t: number): number {
    const dt = (t - this.#t) / 1000;
    const beda = this.#S === null ? Infinity : tuju - this.#S;
    // Loncat hanya saat pertama muncul, melompat di linimasa, atau tertinggal terlalu jauh.
    if (this.#S === null || dt < 0 || dt > 3 || beda > 600 || beda < -600) this.#S = tuju;
    else {
      const wajar = this.#l.lajuDi(this.#S) * dt;
      this.#S += Math.min(Math.max(0, beda), Math.max(0, beda * (1 - Math.exp(-dt / 0.35))) + wajar * 0.9);
    }
    this.#t = t;
    return this.#S;
  }
}

/**
 * Selaraskan dengan urutan resmi pada race: bila dua mobil yang berurutan tertukar tipis karena galat taksiran,
 * yang belakang ditahan sedikit di belakang yang depan. Selisih besar dibiarkan karena menandakan kabar baru.
 */
export function selaraskan(urutan: readonly string[], S: Map<string, number>, batas = 60, jarak = 6): void {
  let depan: number | null = null;
  for (const m of urutan) {
    const s = S.get(m);
    if (s === undefined) continue;
    if (depan !== null && s > depan - jarak && s - depan < batas) S.set(m, (depan = depan - jarak));
    else depan = s;
  }
}
