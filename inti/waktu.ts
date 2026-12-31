/** Pengurai waktu dan jarak antar mobil sebagaimana ditulis aliran F1. */

/** "1:12.345", "23.456", "1:32:01.5" menjadi detik. Selain itu null. */
export function detik(x: unknown): number | null {
  if (typeof x === 'number') return Number.isFinite(x) ? x : null;
  if (typeof x !== 'string') return null;
  const s = x.trim();
  if (!/^(\d+:){0,2}\d+(\.\d+)?$/.test(s)) return null;
  return s.split(':').reduce((n, b) => n * 60 + Number(b), 0);
}

/** Detik menjadi "1:12.345" atau "23.456". */
export function tulisWaktu(d: number): string {
  const ms = Math.round(d * 1000);
  const m = Math.floor(ms / 60_000);
  const sisa = ((ms % 60_000) / 1000).toFixed(3);
  return m > 0 ? `${m}:${sisa.padStart(6, '0')}` : sisa;
}

export type Gap =
  | { jenis: 'detik'; nilai: number }
  | { jenis: 'putaran'; nilai: number }
  | { jenis: 'pemimpin' }
  | { jenis: 'tidak-ada' };

/** "+1.234", "+1:02.3", "1L", "2 L", "+1 LAP" (tertinggal putaran), "LAP 12" (pemimpin). */
export function uraiGap(x: unknown): Gap {
  if (typeof x === 'number') return { jenis: 'detik', nilai: x };
  if (typeof x !== 'string' || !x.trim()) return { jenis: 'tidak-ada' };
  const s = x.trim().toUpperCase();
  if (/^LAP\s*\d+$/.test(s)) return { jenis: 'pemimpin' };
  const p = /^\+?(\d+)\s*L(APS?)?$/.exec(s);
  if (p) return { jenis: 'putaran', nilai: Number(p[1]) };
  const d = detik(s.replace(/^\+/, ''));
  return d === null ? { jenis: 'tidak-ada' } : { jenis: 'detik', nilai: d };
}

/** Waktu ISO menjadi milidetik UTC. Tanpa zona dianggap UTC, seperti yang dipakai Race Control. */
export function utc(x: unknown): number | null {
  if (typeof x !== 'string' || !x) return null;
  const berzona = /(Z|[+-]\d\d:?\d\d)$/.test(x);
  // Aliran memberi sampai 7 angka pecahan; sebagian mesin JS hanya menerima 3.
  const n = Date.parse((berzona ? x : `${x}Z`).replace(/(\.\d{3})\d+/, '$1'));
  return Number.isNaN(n) ? null : n;
}

/** Waktu lokal sirkuit (`StartDate`) dan selisihnya (`GmtOffset`, "-03:00:00") menjadi UTC. */
export function utcDariLokal(lokal: unknown, selisih: unknown): number | null {
  const n = utc(lokal);
  const m = typeof selisih === 'string' ? /^([+-])?(\d+):(\d+)/.exec(selisih) : null;
  if (n === null || !m) return null;
  const menit = (Number(m[2]) * 60 + Number(m[3])) * (m[1] === '-' ? -1 : 1);
  return n - menit * 60_000;
}

export function median(xs: readonly number[]): number | null {
  if (!xs.length) return null;
  const u = [...xs].sort((a, b) => a - b);
  const t = u.length >> 1;
  return u.length % 2 ? u[t]! : (u[t - 1]! + u[t]!) / 2;
}
