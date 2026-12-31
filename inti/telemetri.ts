/** Telemetri asli sepanjang satu putaran, dan perbandingan dua putaran menurut tempat, bukan menurut waktu. Hanya untuk sesi yang sudah selesai. */
import type { JejakGps, JejakTelemetri } from './jejak.ts';
import { selisihLingkar, type Lintasan } from './lintasan.ts';
import type { Lap } from './sesi.ts';

export interface TitikLap { /** Meter dari garis finis. */ s: number; /** Detik sejak awal lap. */ t: number; kecepatan: number; gigi: number; gas: number; rem: number }
const LANGKAH = 100;

/** Null bila lebih dari sepersepuluh lap tidak punya data; lebih baik kosong daripada disambung-sambung. */
export function telemetriLap(gps: JejakGps, tel: JejakTelemetri, l: Lintasan, mobil: string, lap: Pick<Lap, 'selesai' | 'waktu'>): TitikLap[] | null {
  if (!lap.waktu) return null;
  const mulai = lap.selesai - lap.waktu * 1000, h: TitikLap[] = [], P = l.panjang; let S = 0, hilang = 0, n = 0;
  for (let t = mulai; t <= lap.selesai; t += LANGKAH) {
    n++; const p = gps.titik(mobil, t), v = tel.pada(mobil, t); if (!p || !v) { hilang++; continue; }
    const q = l.proyeksi(p.x, p.y, S, 350); if (q.jarak > 60) { hilang++; continue; }
    // Dekat garis finis proyeksinya bisa jatuh di ujung lap sebelumnya; mundur sedikit dianggap diam.
    const baru = S + selisihLingkar(q.s, S, P); if (baru < S) continue; S = baru; if (S > P) break;
    h.push({ s: S, t: (t - mulai) / 1000, ...{ kecepatan: v.kecepatan, gigi: v.gigi, gas: Math.min(100, v.gas), rem: v.rem } });
  }
  return hilang > n / 10 || h.length < 50 || h.at(-1)!.s < P * 0.95 ? null : h;
}
/** Keadaan di jarak s, disela lurus di antara dua titik. */
export function diTempat(a: readonly TitikLap[], s: number): TitikLap {
  let x = 0, y = a.length; while (x < y) { const m = (x + y) >> 1; if (a[m]!.s <= s) x = m + 1; else y = m; }
  const p = a[Math.max(0, x - 1)]!, q = a[x] ?? p, f = q.s > p.s ? Math.min(1, Math.max(0, (s - p.s) / (q.s - p.s))) : 0, c = (k: 't' | 'kecepatan' | 'gas') => p[k] + (q[k] - p[k]) * f;
  return { s, t: c('t'), kecepatan: c('kecepatan'), gas: c('gas'), gigi: p.gigi, rem: p.rem };
}
/** Detik `b` di belakang `a` pada tempat yang sama; negatif berarti `b` lebih dulu sampai. Dirata-rata 160 m karena jam GPS berderau beberapa perseratus detik. */
export function selisihDi(a: readonly TitikLap[], b: readonly TitikLap[], s: number): number { let j = 0; for (let k = -4; k <= 4; k++) { const x = Math.max(a[0]!.s, s + k * 20); j += diTempat(b, x).t - diTempat(a, x).t; } return j / 9; }
