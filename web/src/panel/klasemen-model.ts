/** Apa arti sumbu jalan di tiap sesi. Pelukisnya satu; yang berganti hanya isi model ini. */
import { jarakPenuh } from '../../../inti/cerita.ts';
import { lapBerjalan, type LapBerjalan } from '../../../inti/flying.ts';
import { eliminasi, gapPerLap, keluarPit, longRun, pitLoss, terbaikPerKompon, trenGap, type Eliminasi, type LongRun } from '../../../inti/hitungan.ts';
import { jenisSesi, type Baris } from '../../../inti/klasemen.ts';
import { detik } from '../../../inti/waktu.ts';
import { namaBagian } from '../bersama/tulis.ts';
import type { Siaran } from '../data/siaran.ts';

export type JenisModel = 'race' | 'kuali' | 'practice' | 'longrun';
export interface Hantu { mobil: string; x: number; /** Letak tegak dalam satuan baris; pecahan berarti di antara dua baris. */ baris: number; teks: string; arah?: boolean }
export interface Model {
  jenis: JenisModel; baris: Baris[];
  /** Detik di belakang yang terdepan. */
  x: Map<string, number>; maks: number;
  /** Mobil yang tertinggal putaran, digambar di bagian sendiri. */
  jauh: Set<string>;
  /** Perubahan detik sejak lima lap lalu; positif berarti mendekat. */
  ekor: Map<string, number>;
  /** Mobil yang kurang dari satu detik di belakang baris sebelumnya. */
  ikat: Set<string>;
  tren: Map<string, number | null>;
  garis: { x: number; teks: string } | null;
  /** Banyak baris yang lolos; garis batas digambar sesudahnya. */
  lolos: number | null;
  hantu: Hantu[];
  tanda: Map<string, { x: number; ban: string }[]>;
  flying: Map<string, LapBerjalan>; eliminasi: Eliminasi | null; longrun: Map<string, LongRun>;
}
const EKOR = 5;
const kosong = (jenis: JenisModel, baris: Baris[]): Model => ({ jenis, baris, x: new Map(), maks: 1, jauh: new Set(), ekor: new Map(), ikat: new Set(), tren: new Map(), garis: null, lolos: null, hantu: [], tanda: new Map(), flying: new Map(), eliminasi: null, longrun: new Map() });

export function buatModel(s: Siaran, pilih: string, mintaLongRun: boolean, selesai: boolean): Model {
  const j = jenisSesi(s.sesi); return j === 'qualifying' ? kuali(s, pilih) : j === 'practice' ? (mintaLongRun ? longrun(s) : practice(s)) : race(s, pilih, selesai);
}

function race(s: Siaran, pilih: string, selesai: boolean): Model {
  const m = kosong('race', s.baris), S = s.sesi; m.x = jarakPenuh(S, s.baris);
  s.baris.forEach((b, i) => {
    if (b.gap.jenis === 'putaran' && m.x.has(b.nomor)) m.jauh.add(b.nomor);
    const a = s.baris[i - 1]; if (!a || selesai || b.status !== 'lintasan') return;
    m.tren.set(b.nomor, trenGap(S, a.nomor, b.nomor));
    if (a.status === 'lintasan' && b.interval.jenis === 'detik' && b.interval.nilai < 1) m.ikat.add(b.nomor);
  });
  if (!selesai) for (const [n, g] of gapPerLap(S)) { const a = g.slice(-EKOR - 1); if (a.length > EKOR && !a.some((x) => x.masukPit)) m.ekor.set(n, a[0]!.gap - a.at(-1)!.gap); }
  m.maks = Math.max(20, ...[...m.x].filter(([n]) => !m.jauh.has(n)).map(([, g]) => g));
  const b = s.baris.find((x) => x.nomor === pilih), rugi = pitLoss(S)?.detik ?? null, g = m.x.get(pilih);
  if (b?.status === 'lintasan' && !m.jauh.has(pilih) && rugi !== null && g !== undefined && !selesai) {
    const k = keluarPit(S, pilih, rugi);
    if (k) { m.hantu.push({ mobil: pilih, x: g + rugi, baris: Math.min(s.baris.length - 1, k.posisi - 0.5), teks: `Box kini: P${k.posisi}`, arah: true }); m.maks = Math.max(m.maks, g + rugi); }
  }
  return m;
}

function kuali(s: Siaran, pilih: string): Model {
  const m = kosong('kuali', s.baris), e = eliminasi(s.sesi); m.eliminasi = e; if (!e) return m;
  const waktu = e.mobil.flatMap((x) => x.waktu ?? []), cepat = Math.min(...waktu); m.lolos = e.batas;
  for (const x of e.mobil) {
    if (x.waktu !== null) m.x.set(x.nomor, x.waktu - cepat);
    const f = lapBerjalan(s.sesi, x.nomor); if (!f) continue; m.flying.set(x.nomor, f);
    const i = s.baris.findIndex((b) => b.nomor === x.nomor);
    if (f.perkiraan !== null && Number.isFinite(cepat)) m.hantu.push({ mobil: x.nomor, x: Math.max(0, f.perkiraan - cepat), baris: i, teks: x.nomor === pilih && f.posisi ? `P${f.posisi[0]}${f.posisi[1] > f.posisi[0] ? `-${f.posisi[1]}` : ''}` : '' });
  }
  if (e.waktuBatas !== null) m.garis = { x: e.waktuBatas - cepat, teks: `Batas ${namaBagian(s.sesi)}` };
  m.maks = skala([...m.x.values()], m.garis?.x ?? 0); return m;
}
/** Satu dua lap yang sangat pelan tidak boleh memampatkan semua yang lain; yang di luar skala menempel di tepi. */
function skala(x: number[], minimal: number): number { const u = x.sort((a, b) => a - b); return Math.max(1, minimal * 1.25, (u[Math.floor(u.length * 0.86)] ?? 0) * 1.1); }

function practice(s: Siaran): Model {
  const m = kosong('practice', s.baris), waktu = s.baris.flatMap((b) => b.lapTerbaik ?? []), cepat = Math.min(...waktu);
  for (const b of s.baris) {
    if (b.lapTerbaik !== null) m.x.set(b.nomor, b.lapTerbaik - cepat);
    const k = Object.entries(terbaikPerKompon(s.sesi, b.nomor)).map(([ban, x]) => ({ ban, x: x.waktu - cepat })); if (k.length) m.tanda.set(b.nomor, k);
  }
  m.maks = skala([...m.x.values()], 0); return m;
}

function longrun(s: Siaran): Model {
  const m = kosong('longrun', []);
  // Yang terpanjang mewakili mobilnya; bila sama panjang, yang terbaru.
  for (const b of s.baris) { const r = longRun(s.sesi, b.nomor).reduce<LongRun | null>((a, x) => (!a || x.jumlah >= a.jumlah ? x : a), null); if (r) m.longrun.set(b.nomor, r); }
  const cepat = Math.min(...[...m.longrun.values()].map((r) => r.pace)); for (const [n, r] of m.longrun) m.x.set(n, r.pace - cepat);
  m.baris = [...s.baris].sort((a, b) => (m.x.get(a.nomor) ?? 999) - (m.x.get(b.nomor) ?? 999) || (a.posisi ?? 99) - (b.posisi ?? 99));
  m.maks = skala([...m.x.values()], 0); return m;
}
/** Waktu terbaik di bagian qualifying yang sedang berjalan, atau lap terbaik di sesi lain. */
export const waktuTerbaik = (s: Siaran, b: Baris, m: Model): number | null => m.eliminasi?.mobil.find((x) => x.nomor === b.nomor)?.waktu ?? (m.jenis === 'kuali' ? null : b.lapTerbaik) ?? detik(null);
