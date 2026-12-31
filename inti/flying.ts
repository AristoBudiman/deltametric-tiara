/** Lap cepat yang sedang berjalan di Qualifying dan Practice, dibanding lap terbaik mobil itu sendiri dan garis batasnya. */
import { eliminasi, posisiBila } from './hitungan.ts';
import type { Lap, Sesi } from './sesi.ts';

export interface LapBerjalan {
  mobil: string;
  /** Banyak sektor yang sudah selesai, 1 atau 2. */
  selesai: number;
  sektor: (number | null)[];
  /** Terhadap lap terbaik sendiri sampai sektor yang sama, detik; negatif berarti lebih cepat. Null bila belum punya lap. */
  selisih: number | null;
  /** Perkiraan waktu lap: sektor yang sudah jadi ditambah sisanya dari lap acuan. */
  perkiraan: number | null;
  /** Posisi terbaik dan terburuk yang masuk akal. Satu angka saja hanya tepat dalam ±1 pada sekitar 63% lap. */
  posisi: [number, number] | null;
}

/** Sektor yang jauh lebih lambat daripada acuannya berarti lap pendinginan, bukan lap cepat. */
const PELAN = 1.07;
/** Diuji 0, 0,5, dan 1 pada dua sesi qualifying: 0,5 paling dekat di keduanya. */
const PANGKAT = 0.5;
/** Lebar rentang perkiraan, bagian dari waktu lap, dipilih supaya sekitar 80% lap jatuh di dalamnya. */
const GOYAH = 0.008;
const jumlah = (x: readonly (number | null)[], n: number) => x.slice(0, n).reduce<number>((a, b) => a + (b ?? NaN), 0);

function terbaik(lap: readonly Lap[]): Lap | null {
  let b: Lap | null = null;
  for (const l of lap) if (l.waktu !== null && !l.dihapus && l.sektor.every((x) => x !== null) && (!b || l.waktu < b.waktu!)) b = l;
  return b;
}

/** Null bila mobil itu tidak sedang lap cepat, atau belum melewati satu sektor pun. */
export function lapBerjalan(s: Sesi, mobil: string): LapBerjalan | null {
  const c = s.catatan[mobil], b = s.baris[mobil];
  if (!c || !b || b.InPit || b.Retired || b.Stopped || b.KnockedOut || c.berjalan.keluarPit || c.berjalan.masukPit || s.statusLintasan === '5') return null;
  const sektor = c.berjalan.sektor, n = sektor.findIndex((x) => x === null);
  if (n < 1) return null;
  let tercepat: Lap | null = null;
  for (const x of Object.values(s.catatan)) { const t = terbaik(x.lap); if (t && (!tercepat || t.waktu! < tercepat.waktu!)) tercepat = t; }
  if (!tercepat) return null;
  // Lap sendiri yang jauh dari yang tercepat (lap pemanasan yang kebetulan bertimer) tidak layak menjadi acuan.
  const layak = (l: Lap | null) => (l && l.waktu! <= tercepat!.waktu! * PELAN ? l : null);
  const milik = layak(terbaik(c.lap.filter((l) => s.bagian === null || l.bagian === s.bagian))) ?? layak(terbaik(c.lap)), acuan = milik ?? tercepat;
  for (let i = 0; i < n; i++) if (sektor[i]! > acuan.sektor[i]! * PELAN) return null;
  const kini = jumlah(sektor, n), dulu = milik ? jumlah(milik.sektor, n) : null;
  // Yang lebih cepat di awal lap lazimnya juga lebih cepat di akhir, tetapi tidak sebanyak itu.
  const perkiraan = milik ? kini + (milik.waktu! - dulu!) * (kini / dulu!) ** PANGKAT : null;
  return { mobil, selesai: n, sektor: [...sektor], selisih: milik ? kini - dulu! : null, perkiraan, posisi: perkiraan === null || !eliminasi(s) ? null : [posisiBila(s, mobil, perkiraan * (1 - GOYAH))!, posisiBila(s, mobil, perkiraan * (1 + GOYAH))!] };
}
