/** Penggabung perubahan parsial aliran F1. Tidak mengubah `delta`; `dasar` boleh berubah di tempat. */

export type Objek = Record<string, any>;

export function objek(x: unknown): x is Objek {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

const INDEKS = /^\d+$/;
const TERLARANG = new Set(['__proto__', 'constructor', 'prototype']);
/** Daftar terpanjang di aliran ratusan isi. Indeks liar tidak boleh membuat larik raksasa. */
const INDEKS_MAKS = 20_000;

/** Salinan tanpa kunci `_kf`, yang menandai keadaan penuh dan bukan data. */
export function salin(x: any): any {
  if (Array.isArray(x)) return x.map(salin);
  if (!objek(x)) return x;
  const hasil: Objek = {};
  for (const k of Object.keys(x)) if (k !== '_kf' && !TERLARANG.has(k)) hasil[k] = salin(x[k]);
  return hasil;
}

/**
 * - objek ke objek: rekursif, `_deleted` menghapus kunci
 * - objek berindeks ke larik: per elemen, larik memanjang bila perlu
 * - selain itu: diganti
 */
export function gabung(dasar: any, delta: any): any {
  if (!objek(delta)) return salin(delta);
  if (delta._kf === true) return salin(delta);
  if (Array.isArray(dasar)) {
    for (const k of Object.keys(delta)) {
      if (!INDEKS.test(k)) continue;
      const i = Number(k);
      if (i > INDEKS_MAKS) continue;
      while (dasar.length <= i) dasar.push(null);
      dasar[i] = gabung(dasar[i], delta[k]);
    }
    return dasar;
  }
  const hasil: Objek = objek(dasar) ? dasar : {};
  for (const k of Object.keys(delta)) {
    if (k === '_deleted') {
      const hapus = delta[k];
      if (Array.isArray(hapus)) for (const h of hapus) delete hasil[String(h)];
    } else if (k !== '_kf' && !TERLARANG.has(k)) {
      hasil[k] = gabung(hasil[k], delta[k]);
    }
  }
  return hasil;
}

/** Baca daftar yang bisa berbentuk larik atau objek berindeks, urut menurut indeks. */
export function daftar(x: any): [number, any][] {
  if (Array.isArray(x)) return x.map((v, i) => [i, v] as [number, any]).filter(([, v]) => v != null);
  if (!objek(x)) return [];
  return Object.keys(x)
    .filter((k) => INDEKS.test(k) && x[k] != null)
    .map((k) => [Number(k), x[k]] as [number, any])
    .sort((a, b) => a[0] - b[0]);
}
