/**
 * Klasemen musim, termasuk proyeksi "bila finis seperti sekarang".
 * Aturan poin 2026: FIA F1 Regulations Bagian A (Issue 02, 27 Feb 2026) pasal A2.2.1 dan A2.2.2; urutan bila poin sama: pasal A2.1 huruf c.
 */
import { tim } from './tim.ts';

export type JenisPutaran = 'race' | 'sprint';
export interface HasilMusim { kode: string; nama: string; tim: string; posisi: number; poin: number }
export interface Putaran { putaran: number; jenis: JenisPutaran; nama: string; tanggal: string; hasil: HasilMusim[] }
export interface Musim { tahun: number; sumber: string; kalender: { putaran: number; nama: string; tanggal: string; sprint: boolean }[]; putaran: Putaran[]; /** Klasemen akhir resmi, untuk musim yang sudah selesai. Dulu hanya sejumlah hasil terbaik yang dihitung, jadi menjumlahkan sendiri bisa salah. */ resmi?: { pembalap: BarisResmi[]; tim: BarisResmi[] } }
export interface BarisResmi { nama: string; posisi: number; poin: number }

const RACE = [
  { dari: 0.75, poin: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1] },
  { dari: 0.5, poin: [19, 14, 12, 10, 8, 6, 4, 3, 2, 1] },
  { dari: 0.25, poin: [13, 10, 8, 6, 5, 4, 3, 2, 1] },
  { dari: 0, poin: [6, 4, 3, 2, 1] },
];
const SPRINT = [8, 7, 6, 5, 4, 3, 2, 1];

/** Poin per posisi menurut bagian jarak yang ditempuh pemimpin (0 sampai 1). Balapan di bawah dua lap tidak memberi poin. */
export function tabelPoin(jenis: JenisPutaran, bagian = 1, lapPemimpin = 99): number[] {
  if (lapPemimpin < 2) return [];
  if (jenis === 'sprint') return bagian >= 0.5 ? SPRINT : [];
  return RACE.find((r) => bagian >= r.dari)!.poin;
}

export interface BarisMusim {
  kunci: string; nama: string; tim: string;
  sebelum: number; tambah: number; total: number;
  posisi: number; posisiSebelum: number;
}
interface Hitung { kunci: string; nama: string; tim: string; poin: number; /** Jumlah finis per posisi, hanya balapan utama. */ finis: number[] }

const kosong = (kunci: string, nama: string, t: string): Hitung => ({ kunci, nama, tim: t, poin: 0, finis: [] });
const banding = (a: Hitung, b: Hitung): number => {
  if (a.poin !== b.poin) return b.poin - a.poin;
  for (let i = 0; i < Math.max(a.finis.length, b.finis.length); i++) { const d = (b.finis[i] ?? 0) - (a.finis[i] ?? 0); if (d) return d; }
  return 0;
};
function catat(m: Map<string, Hitung>, kunci: string, nama: string, t: string, poin: number, posisi: number, jenis: JenisPutaran): void {
  let h = m.get(kunci);
  if (!h) m.set(kunci, (h = kosong(kunci, nama, t)));
  h.tim = t; h.poin += poin;
  if (jenis === 'race') h.finis[posisi - 1] = (h.finis[posisi - 1] ?? 0) + 1;
}

export interface Berjalan { jenis: JenisPutaran; /** Urutan sekarang, dari yang terdepan. `poin` salah berarti tidak akan masuk klasifikasi. */ urutan: { kode: string; nama: string; tim: string; layak?: boolean }[]; tabel: number[] }
export interface Klasemen { pembalap: BarisMusim[]; tim: BarisMusim[] }

/** Klasemen sesudah `putaran`, ditambah sesi yang sedang berjalan bila ada. */
export function klasemenMusim(putaran: readonly Putaran[], kini?: Berjalan): Klasemen {
  const P = new Map<string, Hitung>(), T = new Map<string, Hitung>();
  for (const p of putaran) for (const h of p.hasil) {
    catat(P, h.kode, h.nama, tim(h.tim).kunci, h.poin, h.posisi, p.jenis);
    catat(T, tim(h.tim).kunci, tim(h.tim).nama, tim(h.tim).kunci, h.poin, h.posisi, p.jenis);
  }
  kini?.urutan.forEach((u) => { if (!P.has(u.kode)) P.set(u.kode, kosong(u.kode, u.nama, tim(u.tim).kunci)); const t = tim(u.tim); if (!T.has(t.kunci)) T.set(t.kunci, kosong(t.kunci, t.nama, t.kunci)); });
  const lama = [P, T].map((m) => { const u = [...m.values()].sort(banding); return new Map(u.map((h, i) => [h.kunci, { posisi: i + 1, poin: h.poin }])); });
  kini?.urutan.forEach((u, i) => {
    const poin = u.layak === false ? 0 : kini.tabel[i] ?? 0, t = tim(u.tim);
    catat(P, u.kode, u.nama, t.kunci, poin, i + 1, kini.jenis); catat(T, t.kunci, t.nama, t.kunci, poin, i + 1, kini.jenis);
  });
  const susun = (m: Map<string, Hitung>, l: Map<string, { posisi: number; poin: number }>) => [...m.values()].sort(banding).map((h, i): BarisMusim => {
    const s = l.get(h.kunci)!;
    return { kunci: h.kunci, nama: h.nama, tim: h.tim, sebelum: s.poin, tambah: h.poin - s.poin, total: h.poin, posisi: i + 1, posisiSebelum: s.posisi };
  });
  return { pembalap: susun(P, lama[0]!), tim: susun(T, lama[1]!) };
}

/** Klasemen sejauh ini untuk dibaca, bukan untuk proyeksi: memakai urutan dan poin resmi bila ada. */
export function klasemenAkhir(m: Musim): Klasemen {
  const k = klasemenMusim(m.putaran), akhir = m.putaran.at(-1), lalu = klasemenMusim(m.putaran.slice(0, -1)); if (!akhir) return k;
  const susun = (a: BarisMusim[], dulu: BarisMusim[], r: BarisResmi[] | undefined, sama: (x: BarisMusim, y: BarisResmi) => boolean) => a.map((x): BarisMusim => { const y = r?.find((z) => sama(x, z)), l = dulu.find((z) => z.kunci === x.kunci); return y ? { ...x, total: y.poin, sebelum: y.poin === x.total ? l?.total ?? 0 : y.poin, tambah: y.poin === x.total ? y.poin - (l?.total ?? 0) : 0, posisi: y.posisi || x.posisi, posisiSebelum: l?.posisi ?? x.posisi } : { ...x, sebelum: l?.total ?? 0, tambah: x.total - (l?.total ?? 0), posisiSebelum: l?.posisi ?? x.posisi, posisi: r?.length ? r.length + x.posisi : x.posisi }; }).sort((x, y) => x.posisi - y.posisi);
  return { pembalap: susun(k.pembalap, lalu.pembalap, m.resmi?.pembalap, (x, y) => x.nama === y.nama), tim: susun(k.tim, lalu.tim, m.resmi?.tim, (x, y) => tim(y.nama).kunci === x.kunci) };
}

/** Putaran yang sudah selesai sebelum sesi ini. Pada akhir pekan Sprint, hasil Sprint-nya ikut dihitung untuk balapan utama. */
export function sebelumSesi(m: Musim, putaran: number, jenis: JenisPutaran): Putaran[] {
  return m.putaran.filter((p) => p.putaran < putaran || (p.putaran === putaran && jenis === 'race' && p.jenis === 'sprint'));
}
/** Poin terbanyak yang masih bisa didapat satu pembalap sesudah sesi ini. */
export function sisaPoin(m: Musim, putaran: number, jenis: JenisPutaran): number {
  return m.kalender.filter((k) => k.putaran > putaran).reduce((n, k) => n + 25 + (k.sprint ? 8 : 0), 0) + (jenis === 'sprint' ? 25 : 0);
}

export interface Gelar {
  /** Pemimpin sudah tidak terkejar bila sesi berakhir seperti sekarang. */
  terkunci: string | null;
  /** Posisi finis terburuk yang masih mengunci gelar, dengan urutan mobil lain tetap. Null bila tidak mungkin di sesi ini. */
  kunciDi: { kode: string; posisi: number } | null;
}
const terkunci = (k: Klasemen, sisa: number): string | null => { const [a, b] = k.pembalap; return a && (!b || a.total - b.total > sisa) ? a.kunci : null; };
/** Yang dibutuhkan pemimpin untuk mengunci gelar di sesi ini. Hanya memakai selisih poin, jadi tidak pernah menyebut terkunci terlalu dini. */
export function gelar(putaran: readonly Putaran[], kini: Berjalan, sisa: number): Gelar {
  const k = klasemenMusim(putaran, kini), kode = k.pembalap[0]?.kunci;
  if (!kode || klasemenMusim(putaran).pembalap.length && terkunci(klasemenMusim(putaran), sisa + kini.tabel[0]!)) return { terkunci: terkunci(klasemenMusim(putaran), sisa + (kini.tabel[0] ?? 0)), kunciDi: null };
  const diri = kini.urutan.find((u) => u.kode === kode);
  if (!diri) return { terkunci: terkunci(k, sisa), kunciDi: null };
  const lain = kini.urutan.filter((u) => u.kode !== kode);
  let di: number | null = null;
  for (let p = 1; p <= kini.urutan.length; p++) {
    const urutan = [...lain.slice(0, p - 1), { ...diri, layak: true }, ...lain.slice(p - 1)];
    if (terkunci(klasemenMusim(putaran, { ...kini, urutan }), sisa) !== kode) break;
    di = p;
  }
  return { terkunci: terkunci(k, sisa), kunciDi: di === null ? null : { kode, posisi: di } };
}
