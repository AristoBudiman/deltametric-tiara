/** Lapisan yang dibuka lensa: satu nilai di tiap tempat lintasan, beserta kalimat untuk titik yang sedang dilihat. */
import { selisihDi, diTempat, type TitikLap } from './telemetri.ts';
import type { Baris } from './klasemen.ts';
import type { Lintasan } from './lintasan.ts';
import type { LetakMini } from './penaksir.ts';
import type { Sesi } from './sesi.ts';

export const LAPISAN = { kecepatan: 'Kecepatan', mini: 'Mini-sektor', miring: 'Kemiringan', banding: 'Bandingkan' } as const;
export type NamaLapisan = keyof typeof LAPISAN;
/** Siapa yang mewarnai ruas ini: mobil tertentu, naik, turun, atau tanpa arti selain besarnya. */
export type Rona = { jenis: 'mobil'; nomor: string } | { jenis: 'naik' | 'turun' | 'besar' | 'kosong' };
export interface Lapisan { /** Dari mana angkanya, ditulis di layar. */ sumber: string; /** Tebal 0 sampai 1 di jarak S. */ tebal(S: number): number; rona(S: number): Rona; teks(S: number): string }

const batasi = (x: number) => Math.max(0, Math.min(1, x)), KOSONG: Rona = { jenis: 'kosong' };

export function kecepatan(l: Lintasan, tel: TitikLap[] | null, kode: string): Lapisan {
  const v = (S: number) => (tel ? diTempat(tel, S).kecepatan : l.lajuDi(S) * 3.6); let maks = 0, min = Infinity; for (let s = 0; s < l.panjang; s += 20) { const x = v(s); maks = Math.max(maks, x); min = Math.min(min, x); }
  return { sumber: tel ? `Lap terbaik ${kode}, telemetri asli` : 'Kecepatan lazim di sirkuit ini, bukan mobil tertentu', tebal: (S) => batasi((v(S) - min) / (maks - min || 1)), rona: () => ({ jenis: 'besar' }),
    teks: (S) => { if (!tel) return `Sekitar ${Math.round(v(S) / 5) * 5} km/jam`; const p = diTempat(tel, S); return `${Math.round(p.kecepatan)} km/jam, gigi ${p.gigi}, ${p.rem > 0 ? 'mengerem' : `gas ${Math.round(p.gas)}%`}`; } };
}

/** Kemiringan rata-rata sepanjang 60 meter, dalam persen. */
export const miringDi = (l: Lintasan, S: number) => ((l.titik(S + 30).z - l.titik(S - 30).z) / 60) * 100;
export function kemiringan(l: Lintasan): Lapisan {
  let maks = 1; for (let s = 0; s < l.panjang; s += 20) maks = Math.max(maks, Math.abs(miringDi(l, s)));
  return { sumber: 'Ketinggian dari GPS, tanpa pembesaran', tebal: (S) => batasi(Math.abs(miringDi(l, S)) / maks), rona: (S) => { const m = miringDi(l, S); return Math.abs(m) < 0.4 ? KOSONG : { jenis: m > 0 ? 'naik' : 'turun' }; },
    teks: (S) => { const m = miringDi(l, S); return Math.abs(m) < 0.4 ? 'Rata' : `${m > 0 ? 'Menanjak' : 'Menurun'} ${Math.abs(m).toFixed(1)}%`; } };
}

/** Mini-sektor ungu terakhir: siapa yang memegangnya. */
export function miniTercepat(l: Lintasan, s: Sesi, letak: LetakMini, kode: (m: string) => string): Lapisan {
  const ruas: { dari: number; sampai: number; no: number; mobil: string | null }[] = []; let lalu = 0, no = 0;
  letak.jumlah.forEach((n, i) => { for (let j = 0; j < n; j++) { const akhir = letak.letak(i, j) ?? lalu; ruas.push({ dari: lalu, sampai: akhir, no: ++no, mobil: s.miniTercepat[`${i}.${j}`] ?? null }); lalu = akhir; } });
  const di = (S: number) => { const x = ((S % l.panjang) + l.panjang) % l.panjang; return ruas.find((r) => x >= r.dari && x < r.sampai) ?? ruas.at(-1); };
  return { sumber: ruas.length ? 'Pemegang mini-sektor tercepat sejauh ini' : 'Sesi ini tidak memberi mini-sektor', tebal: (S) => { const r = di(S); return !r?.mobil ? 0.15 : Math.min(S - r.dari, r.sampai - S) < l.panjang * 0.0016 ? 0.1 : 0.7; }, rona: (S) => { const m = di(S)?.mobil; return m ? { jenis: 'mobil', nomor: m } : KOSONG; },
    teks: (S) => { const r = di(S); return !r ? 'Belum ada mini-sektor' : r.mobil ? `Mini-sektor ${r.no}: ${kode(r.mobil)} tercepat` : `Mini-sektor ${r.no}: belum ada yang tercatat`; } };
}

/** Dua pembalap: dengan telemetri menurut kecepatan di tiap tempat, tanpa itu menurut sektor terbaiknya. */
export function banding(l: Lintasan, a: Baris, b: Baris, telA: TitikLap[] | null, telB: TitikLap[] | null, sektorA: readonly (number | null)[], sektorB: readonly (number | null)[]): Lapisan {
  if (telA && telB) {
    // Selisih waktu yang tumbuh atau menyusut dalam 100 meter; lebih jujur daripada beda kecepatan sesaat yang tersela.
    const d = (S: number) => { const x = Math.max(60, Math.min(l.panjang - 60, S)); return selisihDi(telA, telB, x + 50) - selisihDi(telA, telB, x - 50); }, unggul = (S: number) => (d(S) > 0 ? a : b);
    return { sumber: `Lap terbaik ${a.kode} dan ${b.kode}, telemetri asli`, tebal: (S) => batasi(Math.abs(d(S)) / 0.05), rona: (S) => (Math.abs(d(S)) < 0.004 ? KOSONG : { jenis: 'mobil', nomor: unggul(S).nomor }),
      teks: (S) => { const v = diTempat(telA, S).kecepatan - diTempat(telB, S).kecepatan, t = selisihDi(telA, telB, Math.max(60, S)); return `${Math.abs(v) < 1.5 ? 'Sama cepat di sini' : `${v > 0 ? a.kode : b.kode} ${Math.abs(v).toFixed(0)} km/jam lebih cepat`}, ${Math.abs(t) < 0.005 ? 'waktunya sama' : `${t > 0 ? a.kode : b.kode} unggul ${Math.abs(t).toFixed(2)} detik sampai sini`}`; } };
  }
  const batas = l.berkas.sektor, i = (S: number) => { const x = ((S % l.panjang) + l.panjang) % l.panjang; return batas ? (x < batas[0] ? 0 : x < batas[1] ? 1 : 2) : -1; }, d = (S: number) => { const k = i(S), p = sektorA[k], q = sektorB[k]; return p != null && q != null ? q - p : null; };
  return { sumber: `Sektor terbaik ${a.kode} dan ${b.kode}. Telemetri baru ada di replay`, tebal: (S) => { const x = d(S); return x === null ? 0.12 : 0.25 + batasi(Math.abs(x) / 0.4) * 0.6; }, rona: (S) => { const x = d(S); return !x ? KOSONG : { jenis: 'mobil', nomor: x > 0 ? a.nomor : b.nomor }; },
    teks: (S) => { const x = d(S), k = i(S) + 1; return x === null ? 'Belum ada sektor yang bisa dibandingkan' : x === 0 ? `Sektor ${k}: sama` : `Sektor ${k}: ${x > 0 ? a.kode : b.kode} ${Math.abs(x).toFixed(3)} lebih cepat`; } };
}
