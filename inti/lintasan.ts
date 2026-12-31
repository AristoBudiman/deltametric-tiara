/**
 * Bentuk sirkuit dan profil kecepatan acuan, diturunkan dari GPS mobil.
 * Yang dihasilkan adalah garis yang lazim dilalui mobil, bukan garis tengah aspal: lebar jalan tidak ada di data.
 */
import type { JejakGps, Titik } from './jejak.ts';
import { median } from './waktu.ts';

/** Berkas sirkuit sebagaimana disimpan. Semua larik per titik, berjarak sama sepanjang lintasan. */
export interface BerkasSirkuit {
  kunci: number; nama: string; tempat: string;
  /** Sumber bentuknya, untuk ditampilkan apa adanya. */
  sumber: { jenis: 'gps' | 'peta'; keterangan: string; tahun: number | null; sesi: number | null };
  /** Meter. Titik 0 di garis finis, arah mengikuti jalannya mobil. */
  panjang: number;
  x: number[]; y: number[]; z: number[];
  /** Detik sejak garis pada lap acuan, satu nilai per titik; null bila tidak ada GPS. */
  waktu: number[] | null;
  /** Lama lap acuan, detik. */
  lap: number | null;
  /** Jarak akhir sektor 1 dan 2 dari garis, meter. */
  sektor: [number, number] | null;
  /** Jarak akhir tiap mini-sektor per sektor bila sudah dipelajari dari aliran asli. */
  mini: number[][] | null;
  /** Tikungan bernomor yang letaknya diketahui (`tikungan.ts`). */
  tikungan?: { no: number; s: number }[];
  pit: { x: number[]; y: number[]; z: number[]; /** Jarak di lintasan saat masuk dan keluar. */ masuk: number; keluar: number; /** Detik di jalur pit tanpa berhenti. */ lama: number } | null;
  /** Lintang dan bujur, untuk prakiraan cuaca. */
  letak?: [number, number];
  /** Arah utara dalam radian terhadap sumbu +x, berlawanan jarum jam; null bila tidak diketahui. */
  utara: number | null;
}

const bungkus = (s: number, p: number) => ((s % p) + p) % p;
/** Selisih terpendek a - b pada lingkaran sepanjang p. */
export const selisihLingkar = (a: number, b: number, p: number) => { const d = bungkus(a - b, p); return d > p / 2 ? d - p : d; };

export class Lintasan {
  readonly berkas: BerkasSirkuit;
  readonly panjang: number;
  readonly langkah: number;
  readonly n: number;
  constructor(b: BerkasSirkuit) {
    this.berkas = b; this.panjang = b.panjang; this.n = b.x.length; this.langkah = b.panjang / b.x.length;
  }

  #sela(a: number[], s: number): number {
    const k = bungkus(s, this.panjang) / this.langkah, i = Math.floor(k) % this.n, f = k - Math.floor(k);
    // Catmull-Rom, supaya tikungan tidak bersegi walau titiknya jarang.
    const p = a[(i + this.n - 1) % this.n]!, q = a[i]!, r = a[(i + 1) % this.n]!, u = a[(i + 2) % this.n]!;
    return q + 0.5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - u + f * (3 * (q - r) + u - p)));
  }
  titik(s: number): Titik { const b = this.berkas; return { x: this.#sela(b.x, s), y: this.#sela(b.y, s), z: this.#sela(b.z, s) }; }
  /** Arah jalan dalam radian. */
  arah(s: number): number { const a = this.titik(s - 2), b = this.titik(s + 2); return Math.atan2(b.y - a.y, b.x - a.x); }

  /** Jarak terdekat di lintasan. `dekat` membatasi pencarian supaya bagian yang bersisian tidak tertukar. */
  proyeksi(x: number, y: number, dekat?: number, jangkau = 400): { s: number; jarak: number } {
    const { x: X, y: Y } = this.berkas, n = this.n;
    let dari = 0, banyak = n;
    if (dekat !== undefined) {
      const r = Math.min(n >> 1, Math.ceil(jangkau / this.langkah));
      dari = Math.round(bungkus(dekat, this.panjang) / this.langkah) - r; banyak = 2 * r;
    }
    let baik = Infinity, s = 0;
    for (let k = 0; k < banyak; k++) {
      const i = bungkus(dari + k, n), j = (i + 1) % n;
      const dx = X[j]! - X[i]!, dy = Y[j]! - Y[i]!;
      const f = Math.min(1, Math.max(0, ((x - X[i]!) * dx + (y - Y[i]!) * dy) / (dx * dx + dy * dy || 1)));
      const d = (x - X[i]! - f * dx) ** 2 + (y - Y[i]! - f * dy) ** 2;
      if (d < baik) { baik = d; s = (i + f) * this.langkah; }
    }
    return { s: bungkus(s, this.panjang), jarak: Math.sqrt(baik) };
  }

  /** Detik acuan pada jarak s (0 sampai panjang). Boleh melewati satu putaran. */
  waktuDi(s: number): number {
    const w = this.berkas.waktu, L = this.berkas.lap ?? 90;
    // Pembulatan bisa membuat sisa sedikit di bawah nol tepat di garis finis.
    const putaran = Math.floor(s / this.panjang), k = Math.max(0, (s - putaran * this.panjang) / this.langkah);
    if (!w) return putaran * L + (k / this.n) * L;
    const i = Math.min(this.n - 1, Math.floor(k)), a = w[i]!, b = i + 1 < this.n ? w[i + 1]! : L;
    return putaran * L + a + (b - a) * (k - i);
  }
  /** Kebalikan `waktuDi`. */
  jarakPada(t: number): number {
    const w = this.berkas.waktu, L = this.berkas.lap ?? 90;
    const putaran = Math.floor(t / L), u = Math.max(0, t - putaran * L);
    if (!w) return putaran * this.panjang + (u / L) * this.panjang;
    let a = 0, b = this.n;
    while (a < b) { const m = (a + b) >> 1; if (w[m]! <= u) a = m + 1; else b = m; }
    const i = Math.max(0, a - 1), p = w[i]!, q = i + 1 < this.n ? w[i + 1]! : L;
    return putaran * this.panjang + (i + (q > p ? (u - p) / (q - p) : 0)) * this.langkah;
  }
  /** Kecepatan acuan, meter per detik. */
  lajuDi(s: number): number { const d = 15; return (2 * d) / Math.max(0.05, this.waktuDi(s + d) - this.waktuDi(s - d)); }
}

export interface LapBersih { mobil: string; mulai: number; selesai: number; /** Lama sektor 1 dan 2, detik. */ sektor?: [number, number] }
export interface LewatPit { mobil: string; masuk: number; keluar: number }

type Titik3 = [number, number, number];

/** Bagi ulang garis menjadi titik-titik berjarak sama. */
function ratakan(p: Titik3[], tutup: boolean, langkah: number): { titik: Titik3[]; panjang: number } {
  const q = tutup ? [...p, p[0]!] : p, k = [0];
  for (let i = 1; i < q.length; i++) k.push(k[i - 1]! + Math.hypot(q[i]![0] - q[i - 1]![0], q[i]![1] - q[i - 1]![1]));
  const panjang = k.at(-1)!, n = Math.max(8, Math.round(panjang / langkah)), hasil: Titik3[] = [];
  let j = 0;
  for (let i = 0; i < (tutup ? n : n + 1); i++) {
    const s = (i * panjang) / n;
    while (j < k.length - 2 && k[j + 1]! < s) j++;
    const f = Math.min(1, (s - k[j]!) / (k[j + 1]! - k[j]! || 1)), a = q[j]!, b = q[j + 1]!;
    hasil.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]);
  }
  return { titik: hasil, panjang };
}

function haluskan(a: number[], sigma: number, tutup: boolean): number[] {
  const r = Math.ceil(sigma * 3), n = a.length;
  const g = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)));
  return a.map((_, i) => {
    let j = 0, w = 0;
    for (let k = -r; k <= r; k++) {
      const m = i + k;
      if (!tutup && (m < 0 || m >= n)) continue;
      j += g[k + r]! * a[bungkus(m, n)]!; w += g[k + r]!;
    }
    return j / w;
  });
}

/** Isi nilai yang kosong secara lurus dari tetangganya. */
function isi(a: (number | null)[], tutup: boolean): number[] {
  const n = a.length, ada = a.flatMap((v, i) => (v === null ? [] : [i]));
  if (!ada.length) return a.map(() => 0);
  return a.map((v, i) => {
    if (v !== null) return v;
    let kn = ada.find((k) => k > i), kr = ada.findLast((k) => k < i);
    if (tutup) { kn ??= ada[0]! + n; kr ??= ada.at(-1)! - n; }
    if (kn === undefined) return a[kr!]!;
    if (kr === undefined) return a[kn]!;
    const p = a[bungkus(kr, n)]!, q = a[bungkus(kn, n)]!;
    return p + ((q - p) * (i - kr)) / (kn - kr);
  });
}

/** Tarik garis acuan ke median titik-titik GPS di sekitarnya, tegak lurus arah jalan. */
function sesuaikan(acuan: Titik3[], awan: Titik3[], tutup: boolean, langkah: number, jauh: number, sigma: number): Titik3[] {
  const n = acuan.length;
  const L = new Lintasan({ x: acuan.map((p) => p[0]), y: acuan.map((p) => p[1]), z: acuan.map((p) => p[2]), panjang: n * langkah } as BerkasSirkuit);
  const lebar: number[][] = acuan.map(() => []), tinggi: number[][] = acuan.map(() => []);
  const normal = acuan.map((_, i) => {
    const a = acuan[tutup ? bungkus(i - 1, n) : Math.max(0, i - 1)]!, b = acuan[tutup ? (i + 1) % n : Math.min(n - 1, i + 1)]!;
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d] as const;
  });
  for (const p of awan) {
    const { s, jarak } = L.proyeksi(p[0], p[1]);
    if (jarak > jauh) continue;
    const i = Math.round(s / langkah) % n, a = acuan[i]!, m = normal[i]!;
    lebar[i]!.push((p[0] - a[0]) * m[0] + (p[1] - a[1]) * m[1]);
    tinggi[i]!.push(p[2]);
  }
  const geser = haluskan(isi(lebar.map((v) => median(v)), tutup), sigma, tutup);
  const z = haluskan(isi(tinggi.map((v) => median(v)), tutup), sigma * 3, tutup);
  return acuan.map((p, i) => [p[0] + geser[i]! * normal[i]![0], p[1] + geser[i]! * normal[i]![1], z[i]!]);
}

const HALUS = 5;

export interface HasilBentuk { berkas: BerkasSirkuit; lapDipakai: number; simpangan: { median: number; p95: number } }

/** Bangun bentuk sirkuit. Null bila lap bersih atau GPS-nya tidak cukup. */
export function bangunSirkuit(
  identitas: Pick<BerkasSirkuit, 'kunci' | 'nama' | 'tempat' | 'sumber'>, gps: JejakGps, lap: LapBersih[], pit: LewatPit[], langkah = 10,
): HasilBentuk | null {
  const layak = lap.map((l) => ({ l, p: gps.potongan(l.mobil, l.mulai, l.selesai) }))
    .filter(({ l, p }) => {
      if (p.length < (l.selesai - l.mulai) / 500) return false;
      for (let i = 1; i < p.length; i++) if (p[i]!.t - p[i - 1]!.t > 1200) return false;
      const a = gps.titik(l.mobil, l.mulai), b = gps.titik(l.mobil, l.selesai);
      return !!a && !!b && Math.hypot(a.x - b.x, a.y - b.y) < 150; // lap yang tidak kembali ke garis bukan lap
    });
  // GPS kadang macet lalu meloncat. Lap yang jarak tempuhnya menyimpang dari yang lain dibuang.
  const tempuh = layak.map(({ p }) => p.reduce((n, q, i) => (i ? n + Math.hypot(q.x - p[i - 1]!.x, q.y - p[i - 1]!.y) : 0), 0));
  const lazim = median(tempuh) ?? 0;
  const kandidat = layak.filter(({ p }, i) => Math.abs(tempuh[i]! / lazim - 1) < 0.015
    && p.every((q, j) => !j || Math.hypot(q.x - p[j - 1]!.x, q.y - p[j - 1]!.y) < 110 * ((q.t - p[j - 1]!.t) / 1000) + 25));
  if (kandidat.length < 5) return null;
  const awan = kandidat.flatMap(({ p }) => p.map((q): Titik3 => [q.x, q.y, q.z]));
  const contoh = kandidat.reduce((a, b) => (b.p.length > a.p.length ? b : a));
  let garis = ratakan(contoh.p.map((q): Titik3 => [q.x, q.y, q.z]), true, HALUS);
  for (let k = 0; k < 4; k++) garis = ratakan(sesuaikan(garis.titik, awan, true, garis.panjang / garis.titik.length, 40, 1.2), true, HALUS);

  const sementara = (t: Titik3[], panjang: number): BerkasSirkuit => ({
    ...identitas, panjang, x: t.map((p) => p[0]), y: t.map((p) => p[1]), z: t.map((p) => p[2]),
    waktu: null, lap: null, sektor: null, mini: null, pit: null, utara: null,
  });
  // Titik nol: median tempat mobil berada saat lapnya tercatat selesai.
  const L0 = new Lintasan(sementara(garis.titik, garis.panjang));
  const garisnya = kandidat.flatMap(({ l }) => [l.mulai, l.selesai].map((t) => { const q = gps.titik(l.mobil, t)!; return L0.proyeksi(q.x, q.y).s; }));
  const nol = garisnya[0]! + median(garisnya.map((s) => selisihLingkar(s, garisnya[0]!, garis.panjang)))!;
  const n = Math.round(garis.panjang / langkah);
  const titik = Array.from({ length: n }, (_, i): Titik3 => { const q = L0.titik(nol + (i * garis.panjang) / n); return [q.x, q.y, q.z]; });
  const berkas = sementara(titik, garis.panjang);
  const L = new Lintasan(berkas);

  // Profil acuan: bagian lap yang sudah lewat saat tiap titik dicapai, median dari semua lap.
  const bagian: number[][] = titik.map(() => []), sektor: [number[], number[]] = [[], []], lama: number[] = [], jarak: number[] = [];
  for (const { l, p } of kandidat) {
    const T = l.selesai - l.mulai;
    let sLalu = 0, tLalu = l.mulai, i = 1;
    for (const q of [...p, null]) {
      let s = berkas.panjang, t = l.selesai;
      if (q) {
        const r = L.proyeksi(q.x, q.y, sLalu, 300);
        jarak.push(r.jarak);
        t = q.t; s = sLalu + selisihLingkar(r.s, sLalu, berkas.panjang);
        if (s <= sLalu || s >= berkas.panjang) continue;
      }
      for (; i < n && i * L.langkah <= s; i++) bagian[i]!.push((tLalu + ((t - tLalu) * (i * L.langkah - sLalu)) / (s - sLalu) - l.mulai) / T);
      sLalu = s; tLalu = t;
    }
    lama.push(T / 1000);
    if (l.sektor) [l.sektor[0], l.sektor[0] + l.sektor[1]].forEach((d, k) => {
      const q = gps.titik(l.mobil, l.mulai + d * 1000);
      if (q) sektor[k]!.push(L.proyeksi(q.x, q.y).s);
    });
  }
  const T = median(lama)!;
  const w = isi(bagian.map((b, i) => (i ? median(b) : 0)), false);
  for (let i = 1; i < n; i++) w[i] = Math.max(w[i]!, w[i - 1]! + 1e-5);
  // Riak GPS beberapa meter terlihat sebagai laju yang mustahil; lamanya tiap ruas dihaluskan melingkar, jumlahnya tetap.
  const ruas = haluskan(w.map((v, i) => (i + 1 < n ? w[i + 1]! : 1) - v), 2, true), jumlah = ruas.reduce((a, b) => a + b, 0);
  let lewat = 0;
  berkas.waktu = ruas.map((v) => { const t = lewat; lewat += v / jumlah; return t * T; });
  berkas.lap = T;
  if (sektor[0].length && sektor[1].length) berkas.sektor = [median(sektor[0])!, median(sektor[1])!];
  berkas.pit = bangunPit(gps, L, pit);
  jarak.sort((a, b) => a - b);
  return { berkas, lapDipakai: kandidat.length, simpangan: { median: jarak[jarak.length >> 1]!, p95: jarak[Math.floor(jarak.length * 0.95)]! } };
}

/** Jalur pit: dari masuk sampai keluar, garis terbuka. */
function bangunPit(gps: JejakGps, L: Lintasan, pit: LewatPit[]): BerkasSirkuit['pit'] {
  const semua = pit.map((p) => ({ p, q: gps.potongan(p.mobil, p.masuk, p.keluar) }))
    .filter(({ p, q }) => q.length > 8 && p.keluar - p.masuk < 60_000 && Math.hypot(q[0]!.x - q.at(-1)!.x, q[0]!.y - q.at(-1)!.y) > 100);
  const tempuh = semua.map(({ q }) => q.reduce((n, r, i) => (i ? n + Math.hypot(r.x - q[i - 1]!.x, r.y - q[i - 1]!.y) : 0), 0));
  const lazim = median(tempuh) ?? 0, k = semua.filter((_, i) => Math.abs(tempuh[i]! / lazim - 1) < 0.1);
  if (k.length < 3) return null;
  const awan = k.flatMap(({ q }) => q.map((r): Titik3 => [r.x, r.y, r.z]));
  // Contoh dengan lama paling lazim; titik-titik saat berhenti di box menumpuk dan dibuang lebih dulu.
  const tengah = median(k.map(({ p }) => p.keluar - p.masuk))!;
  const contoh = k.reduce((a, b) => (Math.abs(b.p.keluar - b.p.masuk - tengah) < Math.abs(a.p.keluar - a.p.masuk - tengah) ? b : a));
  const bersih = contoh.q.filter((r, i, a) => i === 0 || Math.hypot(r.x - a[i - 1]!.x, r.y - a[i - 1]!.y) > 2).map((r): Titik3 => [r.x, r.y, r.z]);
  if (bersih.length < 5) return null;
  let g = ratakan(bersih, false, HALUS);
  for (let i = 0; i < 2; i++) {
    const [a, b] = [g.titik[0]!, g.titik.at(-1)!];
    const baru = sesuaikan(g.titik, awan, false, g.panjang / (g.titik.length - 1), 25, 2);
    baru[0] = a; baru[baru.length - 1] = b;
    g = ratakan(baru, false, HALUS);
  }
  const t = ratakan(g.titik, false, 10).titik;
  const di = (sisi: 'masuk' | 'keluar') => {
    const s = k.flatMap(({ p }) => { const q = gps.titik(p.mobil, p[sisi]); return q ? [L.proyeksi(q.x, q.y).s] : []; });
    return bungkus(s[0]! + median(s.map((v) => selisihLingkar(v, s[0]!, L.panjang)))!, L.panjang);
  };
  // Bergerak lebih pelan dari 2 m/s dianggap berhenti.
  const lama = median(k.map(({ q }) => {
    let n = 0;
    for (let i = 1; i < q.length; i++) { const d = (q[i]!.t - q[i - 1]!.t) / 1000; if (Math.hypot(q[i]!.x - q[i - 1]!.x, q[i]!.y - q[i - 1]!.y) / d > 2) n += d; }
    return n;
  }))!;
  return { x: t.map((p) => p[0]), y: t.map((p) => p[1]), z: t.map((p) => p[2]), masuk: di('masuk'), keluar: di('keluar'), lama };
}

/** Bulatkan sebelum disimpan: desimeter dan milidetik lebih teliti daripada GPS-nya. */
export function ringkas(b: BerkasSirkuit): BerkasSirkuit {
  const d = (k: number) => (v: number) => Math.round(v * k) / k, m = d(10), e = d(1000);
  return {
    ...b, panjang: m(b.panjang), x: b.x.map(m), y: b.y.map(m), z: b.z.map(m), waktu: b.waktu?.map(e) ?? null, lap: b.lap === null ? null : e(b.lap),
    sektor: b.sektor ? [m(b.sektor[0]), m(b.sektor[1])] : null, mini: b.mini?.map((s) => s.map(m)) ?? null,
    pit: b.pit ? { x: b.pit.x.map(m), y: b.pit.y.map(m), z: b.pit.z.map(m), masuk: m(b.pit.masuk), keluar: m(b.pit.keluar), lama: e(b.pit.lama) } : null,
    utara: b.utara === null ? null : d(10_000)(b.utara),
  };
}
