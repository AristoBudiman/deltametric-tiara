/** Musim seorang pembalap atau sebuah tim, dari hasil resmi. */
import { klasemenAkhir, type Musim, type Putaran } from './musim.ts';
import { tim } from './tim.ts';

export interface HasilProfil { putaran: number; jenis: Putaran['jenis']; nama: string; tanggal: string; posisi: number; poin: number; kode: string; tim: string }
export interface Profil { kunci: string; nama: string; tim: string; posisi: number; poin: number; menang: number; podium: number; /** Null bila belum pernah finis. */ terbaik: number | null; rata: number | null; hasil: HasilProfil[] }
const race = (h: HasilProfil[]) => h.filter((x) => x.jenis === 'race');
function hitung(kunci: string, nama: string, t: string, posisi: number, hasil: HasilProfil[], poin?: number): Profil { const r = race(hasil), p = r.map((x) => x.posisi); return { kunci, nama, tim: t, posisi, poin: poin ?? hasil.reduce((n, x) => n + x.poin, 0), menang: p.filter((x) => x === 1).length, podium: p.filter((x) => x <= 3).length, terbaik: p.length ? Math.min(...p) : null, rata: p.length ? p.reduce((a, b) => a + b, 0) / p.length : null, hasil }; }
const kumpul = (m: Musim, sah: (h: { kode: string; tim: string }) => boolean) => m.putaran.flatMap((p) => p.hasil.filter(sah).map((h): HasilProfil => ({ putaran: p.putaran, jenis: p.jenis, nama: p.nama, tanggal: p.tanggal, posisi: h.posisi, poin: h.poin, kode: h.kode, tim: tim(h.tim).kunci })));

export function profilPembalap(m: Musim, kode: string): Profil | null { const k = klasemenAkhir(m).pembalap.find((x) => x.kunci === kode); return k ? hitung(kode, k.nama, k.tim, k.posisi, kumpul(m, (h) => h.kode === kode), k.total) : null; }
export function profilTim(m: Musim, kunci: string): (Profil & { pembalap: Profil[] }) | null {
  const k = klasemenAkhir(m).tim.find((x) => x.kunci === kunci); if (!k) return null; const h = kumpul(m, (x) => tim(x.tim).kunci === kunci);
  return { ...hitung(kunci, k.nama, kunci, k.posisi, h, k.total), pembalap: [...new Set(h.map((x) => x.kode))].flatMap((x) => { const p = profilPembalap(m, x); return p ? [{ ...hitung(x, p.nama, kunci, p.posisi, h.filter((y) => y.kode === x)) }] : []; }).sort((a, b) => b.poin - a.poin) };
}
/** Berapa kali finis di depan rekan setimnya, hanya balapan utama yang diikuti keduanya untuk tim yang sama. */
export function lawanSetim(m: Musim, kode: string): { kode: string; nama: string; menang: number; kalah: number }[] {
  const h = new Map<string, { kode: string; nama: string; menang: number; kalah: number }>();
  for (const p of m.putaran) { if (p.jenis !== 'race') continue; const a = p.hasil.find((x) => x.kode === kode); if (!a) continue; for (const b of p.hasil) if (b !== a && tim(b.tim).kunci === tim(a.tim).kunci) { const x = h.get(b.kode) ?? { kode: b.kode, nama: b.nama, menang: 0, kalah: 0 }; if (a.posisi < b.posisi) x.menang++; else x.kalah++; h.set(b.kode, x); } }
  return [...h.values()].sort((a, b) => b.menang + b.kalah - a.menang - a.kalah);
}
