/** Penalti, track limits, dan insiden yang diselidiki, dibaca dari pesan Race Control. Aliran F1 tidak punya topik tersendiri untuk ini. */
import { daftar, type Objek } from './gabung.ts';
import type { Sesi } from './sesi.ts';
import { utc } from './waktu.ts';

export type KelompokRC = 'bendera' | 'track-limits' | 'stewards' | 'insiden' | 'lain';
export interface PesanRC { waktu: number | null; lap: number | null; teks: string; kelompok: KelompokRC; mobil: string[]; tikungan: number | null; bendera: string; sektorRC: number | null }

export function uraiRC(m: Objek): PesanRC {
  const teks = String(m.Message ?? ''), mobil = [...teks.matchAll(/(\d{1,2}) \([A-Z]{3}\)/g)].map((x) => x[1]!);
  if (!mobil.length && m.RacingNumber) mobil.push(String(m.RacingNumber));
  const kelompok: KelompokRC = /TRACK LIMITS/.test(teks) ? 'track-limits' : /STEWARDS|PENALTY|REPRIMAND/.test(teks) ? 'stewards' : /INCIDENT/.test(teks) ? 'insiden'
    : m.Flag || /SAFETY CAR|\bVSC\b|RED FLAG|YELLOW|GREEN LIGHT|PIT (EXIT|LANE)/.test(teks) ? 'bendera' : 'lain';
  const t = /\bTURN (\d+)/.exec(teks);
  return { waktu: utc(m.Utc), lap: Number(m.Lap) || null, teks, kelompok, mobil, tikungan: t ? Number(t[1]) : null, bendera: String(m.Flag ?? ''), sektorRC: Number(m.Sector) || null };
}
/** Kapan sebuah pesan keluar: "Lap 12" di race, atau jam di sirkuit bila sesinya tidak bernomor lap. */
export function saatRC(s: Sesi, x: { lap: number | null; waktu: number | null }): string {
  if (x.lap) return `Lap ${x.lap}`; if (x.waktu === null) return '';
  const g = /^(-?)(\d+):(\d+)/.exec(String(s.topik.SessionInfo?.GmtOffset ?? '')), geser = g ? (g[1] ? -1 : 1) * (Number(g[2]) * 60 + Number(g[3])) * 60_000 : 0;
  return new Date(x.waktu + geser).toISOString().slice(11, 16);
}
export const pesanRC = (s: Sesi): PesanRC[] => daftar(s.topik.RaceControlMessages?.Messages).map(([, m]) => uraiRC(m));

export interface Penalti { mobil: string; hukuman: string; alasan: string; lap: number | null; waktu: number | null; dijalani: boolean }
export interface Insiden { mobil: string[]; alasan: string; tikungan: number | null; lap: number | null; waktu: number | null; status: 'dicatat' | 'diselidiki' | 'sesudah-race' | 'selesai' | 'penalti' }
export interface TrackLimits {
  mobil: string; dihapus: { lap: number | null; tikungan: number | null }[];
  hitamPutih: boolean;
  /** Pelanggaran sesudah bendera hitam-putih. */
  sesudahBendera: number; dihukum: boolean;
  /** Bendera hitam-putih sudah keluar: pelanggaran berikutnya berujung penalti. */
  terancam: boolean;
}

const HUKUMAN = /(\d+ SECOND (?:TIME|STOP(?:.AND.|\/)GO) PENALTY|DRIVE.THROUGH PENALTY|STOP.AND.GO PENALTY|\d+ PLACE GRID PENALTY|DISQUALIFI\w+|REPRIMAND)/;
const bersih = (t: string) => t.replace(/\s*\(\d\d:\d\d:\d\d\)\s*$/, '').trim();
const alasanDari = (t: string) => bersih(t.split(/ [-–] /).slice(1).join(' – '));

export function penalti(s: Sesi): Penalti[] {
  const hasil: Penalti[] = [];
  for (const p of pesanRC(s)) {
    const h = HUKUMAN.exec(p.teks);
    if (!h || !/STEWARDS/.test(p.teks) || !p.mobil.length) continue;
    if (/PENALTY SERVED/.test(p.teks)) { const x = hasil.find((y) => !y.dijalani && y.mobil === p.mobil[0] && y.hukuman === h[1]); if (x) x.dijalani = true; continue; }
    for (const mobil of p.mobil) hasil.push({ mobil, hukuman: h[1]!, alasan: alasanDari(p.teks), lap: p.lap, waktu: p.waktu, dijalani: false });
  }
  return hasil;
}

export function insiden(s: Sesi): Insiden[] {
  const hasil: (Insiden & { jam: string })[] = [];
  for (const p of pesanRC(s)) {
    if (!p.mobil.length || !/INCIDENT|PENALTY FOR/.test(p.teks) || /PENALTY SERVED/.test(p.teks)) continue;
    // Jam kejadian di akhir pesan menyatukan rangkaian pesan tentang insiden yang sama; penalti bisa menyebut sebagian mobilnya saja.
    const alasan = alasanDari(p.teks), jam = /\((\d\d:\d\d:\d\d)\)\s*$/.exec(p.teks)?.[1] ?? alasan;
    const status = /NO FURTHER/.test(p.teks) ? 'selesai' : /PENALTY FOR/.test(p.teks) ? 'penalti' : /AFTER THE (RACE|SPRINT|SESSION)/.test(p.teks) ? 'sesudah-race' : /UNDER INVESTIGATION/.test(p.teks) ? 'diselidiki' : 'dicatat';
    const lama = hasil.find((x) => x.jam === jam && p.mobil.every((m) => x.mobil.includes(m)));
    if (lama) { lama.status = status; lama.alasan ||= alasan; }
    else hasil.push({ jam, mobil: p.mobil, alasan, tikungan: p.tikungan, lap: p.lap, waktu: p.waktu, status });
  }
  return hasil;
}

/** Batasnya tidak dihitung sendiri dari jumlah pelanggaran: penghapusan saat lintasan basah kadang tidak ikut dihitung, jadi bendera hitam-putih yang dipercaya. */
export function trackLimits(s: Sesi): TrackLimits[] {
  const m = new Map<string, TrackLimits>(), di = (n: string) => { let x = m.get(n); if (!x) m.set(n, (x = { mobil: n, dihapus: [], hitamPutih: false, sesudahBendera: 0, dihukum: false, terancam: false })); return x; };
  for (const p of pesanRC(s)) {
    if (p.kelompok !== 'track-limits' || !p.mobil[0]) continue;
    const x = di(p.mobil[0]);
    if (/BLACK AND WHITE/.test(p.teks)) x.hitamPutih = true;
    else if (/DELETED/.test(p.teks)) { x.dihapus.push({ lap: Number(/LAP (\d+)/.exec(p.teks)?.[1]) || p.lap, tikungan: p.tikungan }); if (x.hitamPutih) x.sesudahBendera++; }
    else if (/PENALTY FOR/.test(p.teks)) x.dihukum = true;
  }
  for (const x of m.values()) x.terancam = x.hitamPutih && !x.dihukum;
  return [...m.values()].sort((a, b) => Number(b.terancam) - Number(a.terancam) || b.dihapus.length - a.dihapus.length);
}
