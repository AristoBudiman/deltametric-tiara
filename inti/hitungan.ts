/** Hitungan turunan. Semuanya bukan data resmi, jadi layar harus menandainya sebagai hitungan. */
import { daftar } from './gabung.ts';
import type { Lap, Sesi } from './sesi.ts';
import { detik, median, uraiGap } from './waktu.ts';

/** Lap yang mewakili pace: bertimer, bukan in/out lap, tidak dihapus, dan lintasan hijau. */
export const lapBersih = (l: Lap) => l.waktu !== null && !l.masukPit && !l.keluarPit && !l.dihapus && !l.terganggu;

// ---------- practice ----------

/** Jumlah sektor terbaik. Null bila ada sektor yang belum pernah dicatat pada lap yang selesai. */
export function lapIdeal(s: Sesi, mobil: string): { waktu: number; sektor: [number, number, number] } | null {
  const lap = s.catatan[mobil]?.lap.filter((l) => l.waktu !== null && !l.dihapus) ?? [];
  const sektor = [0, 1, 2].map((i) => Math.min(...lap.map((l) => l.sektor[i as 0] ?? Infinity)));
  return sektor.every(Number.isFinite) ? { waktu: sektor.reduce((a, b) => a + b, 0), sektor: sektor as [number, number, number] } : null;
}

/** Lap terbaik tiap kompon. */
export function terbaikPerKompon(s: Sesi, mobil: string): Record<string, { waktu: number; lap: number }> {
  const hasil: Record<string, { waktu: number; lap: number }> = {};
  const stint = s.stint(mobil);
  for (const l of s.catatan[mobil]?.lap ?? []) {
    const k = l.stint !== null ? stint[l.stint]?.Compound : null;
    if (!k || /UNKNOWN/.test(k) || l.waktu === null || l.dihapus) continue;
    if (!hasil[k] || l.waktu < hasil[k].waktu) hasil[k] = { waktu: l.waktu, lap: l.no };
  }
  return hasil;
}

export interface LongRun {
  mobil: string; stint: number; kompon: string | null; dariLap: number; sampaiLap: number; jumlah: number;
  /** Median waktu lap, detik. */
  pace: number;
  /** Perubahan waktu per lap, detik; positif berarti melambat. Bahan bakar yang berkurang ikut terhitung. */
  penurunan: number;
}

const LONG_RUN_MIN = 5;
/** Lap pendinginan atau terhalang tidak ikut dihitung, dan dua berturut-turut mengakhiri long run. */
const BATAS_LAMBAT = 1.04;
/** Lap dorongan qualifying jauh lebih cepat daripada pace long run di stint yang sama. */
const BATAS_CEPAT = 0.975;

export function longRun(s: Sesi, mobil: string): LongRun[] {
  const lap = s.catatan[mobil]?.lap ?? [], stint = s.stint(mobil);
  const hasil: LongRun[] = [];
  const perStint = new Map<number, Lap[]>();
  for (const l of lap) if (l.stint !== null) perStint.set(l.stint, [...(perStint.get(l.stint) ?? []), l]);
  for (const [i, ls] of perStint) {
    const acuan = median(ls.filter(lapBersih).map((l) => l.waktu!));
    if (acuan === null) continue;
    const wajar = (l: Lap) => lapBersih(l) && l.waktu! <= acuan * BATAS_LAMBAT && l.waktu! >= acuan * BATAS_CEPAT;
    let run: Lap[] = [], buruk = 0;
    const tutup = () => {
      if (run.length >= LONG_RUN_MIN) hasil.push({
        mobil, stint: i, kompon: /UNKNOWN/.test(stint[i]?.Compound ?? 'UNKNOWN') ? null : stint[i].Compound,
        dariLap: run[0]!.no, sampaiLap: run.at(-1)!.no, jumlah: run.length,
        pace: median(run.map((l) => l.waktu!))!, penurunan: kemiringan(run.map((l) => [l.no, l.waktu!])) ?? 0,
      });
      run = []; buruk = 0;
    };
    for (const l of ls) {
      if (wajar(l)) { run.push(l); buruk = 0; }
      else if (++buruk >= 2 || l.masukPit) tutup();
    }
    tutup();
  }
  return hasil;
}

/** Kemiringan Theil-Sen: median kemiringan semua pasangan, tahan terhadap satu dua lap yang aneh. */
export function kemiringan(titik: readonly (readonly [number, number])[]): number | null {
  const m: number[] = [];
  for (let i = 0; i < titik.length; i++) for (let j = i + 1; j < titik.length; j++) {
    const dx = titik[j]![0] - titik[i]![0];
    if (dx) m.push((titik[j]![1] - titik[i]![1]) / dx);
  }
  return median(m);
}

// ---------- qualifying ----------

export interface Eliminasi {
  bagian: number;
  /** Posisi terakhir yang lolos. Null di bagian terakhir: tidak ada yang gugur. */
  batas: number | null;
  /** Waktu mobil di posisi batas pada bagian ini. */
  waktuBatas: number | null;
  mobil: { nomor: string; posisi: number; waktu: number | null; terancam: boolean; /** Detik terhadap batas; negatif berarti aman. */ selisih: number | null }[];
}

export function eliminasi(s: Sesi): Eliminasi | null {
  const bagian = s.bagian;
  const peserta = daftar(s.topik.TimingData?.NoEntries).map(([, n]) => Number(n));
  if (!bagian || !peserta.length) return null;
  const batas = peserta[bagian] && peserta[bagian]! < peserta[bagian - 1]! ? peserta[bagian]! : null;
  const waktu = (n: string) => detik(daftar(s.baris[n]?.BestLapTimes).find(([i]) => i === bagian - 1)?.[1]?.Value);
  const mobil = s.mobil.filter((n) => !s.baris[n]?.KnockedOut)
    .map((nomor) => ({ nomor, posisi: Number(s.baris[nomor]?.Position) || 99, waktu: waktu(nomor) })).sort((a, b) => a.posisi - b.posisi);
  const urut = mobil.flatMap((m) => m.waktu ?? []).sort((a, b) => a - b);
  const waktuBatas = batas ? urut[batas - 1] ?? null : null;
  // Mobil yang aman dibandingkan dengan yang pertama gugur, yang gugur dengan yang terakhir lolos.
  const pertamaGugur = batas ? urut[batas] ?? null : null;
  return {
    bagian, batas, waktuBatas,
    mobil: mobil.map((m) => {
      const terancam = batas !== null && m.posisi > batas;
      const lawan = terancam ? waktuBatas : pertamaGugur;
      return { ...m, terancam, selisih: batas !== null && m.waktu !== null && lawan !== null ? m.waktu - lawan : null };
    }),
  };
}

/** Posisi bila lap yang sedang berjalan selesai dengan `waktu`. */
export function posisiBila(s: Sesi, mobil: string, waktu: number): number | null {
  const e = eliminasi(s);
  return e && 1 + e.mobil.filter((m) => m.nomor !== mobil && m.waktu !== null && m.waktu <= waktu).length;
}

// ---------- race ----------

/** Selisih di garis finis antara dua mobil per lap, detik. Positif: `belakang` lewat sesudah `depan`. */
export function riwayatGap(s: Sesi, depan: string, belakang: string): { lap: number; gap: number }[] {
  const a = new Map(s.catatan[depan]?.lap.map((l) => [l.no, l.selesai]));
  return (s.catatan[belakang]?.lap ?? []).flatMap((l) => {
    const t = a.get(l.no);
    return t === undefined ? [] : [{ lap: l.no, gap: (l.selesai - t) / 1000 }];
  });
}

/** Perubahan gap per lap pada beberapa lap terakhir tanpa pit. Negatif berarti mendekat. */
export function trenGap(s: Sesi, depan: string, belakang: string, jendela = 5): number | null {
  const bersih = (m: string) => new Set(s.catatan[m]?.lap.filter((l) => !l.masukPit && !l.keluarPit && !l.terganggu).map((l) => l.no));
  const a = bersih(depan), b = bersih(belakang);
  const g = riwayatGap(s, depan, belakang);
  const akhir = g.at(-1)?.lap ?? 0;
  const titik = g.filter((x) => x.lap > akhir - jendela && a.has(x.lap) && b.has(x.lap)).map((x) => [x.lap, x.gap] as const);
  return titik.length >= 3 ? kemiringan(titik) : null;
}

export interface PitLoss { detik: number; contoh: number }

/**
 * Waktu yang hilang karena satu pit stop, median dari stop yang sudah terjadi di sesi ini:
 * (in lap + out lap) dikurangi dua kali lap acuan. Null selama belum ada contoh. Hanya stop saat lintasan hijau.
 *
 * Acuannya lap bersih semua mobil pada lap yang sama atau berdekatan, supaya lintasan yang mengering
 * atau ban yang baru diganti tidak terbaca sebagai waktu pit.
 */
export function pitLoss(s: Sesi): PitLoss | null {
  const perLap = new Map<number, number[]>();
  for (const c of Object.values(s.catatan)) for (const l of c.lap) if (lapBersih(l)) perLap.set(l.no, [...(perLap.get(l.no) ?? []), l.waktu!]);
  const acuanLap = (no: number, pribadi: number) => {
    const x = [no - 1, no, no + 1].flatMap((n) => perLap.get(n) ?? []);
    return (x.length >= 5 ? median(x) : null) ?? pribadi;
  };
  const hilang: number[] = [];
  for (const c of Object.values(s.catatan)) {
    for (const p of c.pit) {
      const masuk = c.lap.find((l) => l.no === p.lap), keluar = c.lap.find((l) => l.no === p.lap + 1);
      if (p.lap < 3 || !masuk?.waktu || !keluar?.waktu || masuk.terganggu || keluar.terganggu || keluar.masukPit) continue;
      const pribadi = median(c.lap.filter((l) => lapBersih(l) && Math.abs(l.no - p.lap) <= 5).map((l) => l.waktu!));
      if (pribadi === null) continue;
      const x = masuk.waktu + keluar.waktu - acuanLap(masuk.no, pribadi) - acuanLap(keluar.no, pribadi);
      if (x > 5 && x < 90) hilang.push(x);
    }
  }
  const m = median(hilang);
  return m === null ? null : { detik: m, contoh: hilang.length };
}

export interface KeluarPit {
  posisi: number;
  depan: { mobil: string; jarak: number } | null;
  belakang: { mobil: string; jarak: number } | null;
}

/** Perkiraan tempat mobil bila masuk pit sekarang. Null bila gap-nya tidak diketahui dalam detik. */
export function keluarPit(s: Sesi, mobil: string, hilang: number): KeluarPit | null {
  const gap = (m: string): number | null => {
    const t = s.baris[m];
    if (!t || t.Retired || t.Stopped) return null;
    if (Number(t.Position) === 1) return 0;
    const g = uraiGap(t.GapToLeader);
    return g.jenis === 'detik' ? g.nilai : g.jenis === 'putaran' ? Infinity : null;
  };
  const milik = gap(mobil);
  if (milik === null || !Number.isFinite(milik)) return null;
  const nanti = milik + hilang;
  const lain = s.mobil.filter((m) => m !== mobil).flatMap((m) => { const g = gap(m); return g === null ? [] : [{ m, g }]; }).sort((a, b) => a.g - b.g);
  const depan = lain.filter((x) => x.g <= nanti), belakang = lain.find((x) => x.g > nanti);
  const d = depan.at(-1);
  return {
    posisi: depan.length + 1,
    depan: d ? { mobil: d.m, jarak: nanti - d.g } : null,
    belakang: belakang && Number.isFinite(belakang.g) ? { mobil: belakang.m, jarak: belakang.g - nanti } : null,
  };
}

export interface GapLap { lap: number; gap: number; masukPit: boolean }
/** Jarak tiap mobil di garis finis terhadap mobil pertama yang menyelesaikan lap yang sama, detik. */
export function gapPerLap(s: Sesi): Map<string, GapLap[]> {
  const pertama = new Map<number, number>();
  for (const c of Object.values(s.catatan)) for (const l of c.lap) pertama.set(l.no, Math.min(pertama.get(l.no) ?? Infinity, l.selesai));
  return new Map(Object.entries(s.catatan).map(([m, c]) => [m, c.lap.map((l) => ({ lap: l.no, gap: (l.selesai - pertama.get(l.no)!) / 1000, masukPit: l.masukPit }))]));
}
