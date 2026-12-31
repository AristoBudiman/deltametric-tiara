/** Dua belas tema dari aset/merek/tema.json, masing-masing terang dan malam. Semua warna antarmuka, kanvas, dan maket dihitung di sini. */
import daftar from '../aset/merek/tema.json' with { type: 'json' };

const urai = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const terang = (h: string) => { const [r, g, b] = urai(h).map(lin) as [number, number, number]; return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const kontras = (a: string, b: string) => { const x = terang(a), y = terang(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const campur = (a: string, b: string, f: number) => { const p = urai(a), q = urai(b); return `#${p.map((v, i) => Math.round((v + (q[i]! - v) * f) * 255).toString(16).padStart(2, '0')).join('')}`; };
/** Selisih warna menurut mata (OKLab). Di bawah kira-kira 0,05 dua warna mudah tertukar. */
export function beda(a: string, b: string): number {
  const lab = (h: string) => { const [r, g, b] = urai(h).map(lin) as [number, number, number], x = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), y = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), z = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b); return [0.2105 * x + 0.7936 * y - 0.0041 * z, 1.978 * x - 2.4286 * y + 0.4506 * z, 0.0259 * x + 0.7828 * y - 0.8087 * z]; }, p = lab(a), q = lab(b);
  return Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!);
}

export const HITAM = '#15171c', PUTIH = '#ffffff';
/** Arti sektor, sama di semua tema: dipilih supaya jauh dari aksen limau, Aston Martin, dan Red Bull. `alas` dipakai di bawah tulisan putih. */
export const SEKTOR = { ungu: '#9b3fe0', hijau: '#0e8a2e', kuning: '#cf9900', alasUngu: '#7b34a6', alasHijau: '#0b7a28' };
export const BENDERA = { kuning: '#f3c829', merah: '#b3201d' };

export interface DasarTema { kunci: string; nama: string; aksen: string; dasar: string; pendamping: string }
export const TEMA: readonly DasarTema[] = daftar.tema;
export const TEMA_BAWAAN = daftar.bawaan;

export interface Tema {
  kunci: string; malam: boolean; aksen: string; dasar: string;
  /** Alas yang terpilih beserta tulisannya. Sama dengan aksen, kecuali bila putih dan hitam sama-sama belum terbaca di atasnya. */
  pelat: string; diPelat: string;
  /** Tulisan pendukung, garis, dan keadaan disentuh di kepala layar. */
  kepalaRedup: string; kepalaGaris: string; kepala2: string;
  /** Bahan maket. */
  meja: string; alas: string; muka: string; muka2: string; tepi: string; jalan: string; bahu: string; dinding: string; pit: string; tinta3d: string; label: string; diLabel: string;
  /** Cahaya. */
  langit: [string, string, number]; matahari: [string, number]; pajanan: number;
  /** Panel dan kanvas datar. */
  kertas: string; kertas2: string; tinta: string; redup: string; garis: string; aspal: string; cat: string; catRedup: string;
  /** Tanjakan dan turunan di lensa. */
  naik: string; turun: string;
}
function pelat(aksen: string): [string, string] {
  if (kontras(PUTIH, aksen) >= 4.5) return [aksen, PUTIH];
  if (kontras(HITAM, aksen) >= 4.5) return [aksen, HITAM];
  let w = aksen; while (kontras(PUTIH, w) < 4.5) w = campur(w, '#000000', 0.02); return [w, PUTIH];
}
export function hitungTema(kunci: string, malam: boolean): Tema {
  const { aksen, dasar, ...d } = TEMA.find((t) => t.kunci === kunci) ?? TEMA.find((t) => t.kunci === TEMA_BAWAAN)!, [p, diPelat] = pelat(aksen);
  const umum = { kunci: d.kunci, malam, aksen, dasar, pelat: p, diPelat, kepalaRedup: campur(dasar, PUTIH, 0.72), kepalaGaris: campur(dasar, PUTIH, 0.2), kepala2: campur(dasar, PUTIH, 0.14), alas: campur(aksen, '#000000', 0.45), dinding: aksen, diLabel: HITAM };
  return malam ? {
    ...umum, meja: campur('#0f1114', dasar, 0.35), muka: campur('#23272e', dasar, 0.35), muka2: campur('#2c313a', dasar, 0.3), tepi: campur('#8a93a1', dasar, 0.15), jalan: '#e9ecef', bahu: '#23262c', pit: '#8b939f', tinta3d: '#f2f4f6', label: '#f2f4f6',
    langit: ['#dfe4ec', '#4b515b', 1.7], matahari: ['#ffffff', 3.3], pajanan: 1,
    kertas: campur('#191c21', dasar, 0.3), kertas2: campur('#282d35', dasar, 0.3), tinta: '#f2f4f6', redup: '#a9b0ba', garis: campur('#2e333b', dasar, 0.2), aspal: campur('#2f343d', dasar, 0.3), cat: '#f2f4f6', catRedup: '#b7bdc6', naik: '#ff8ab3', turun: '#7cc7e8',
  } : {
    ...umum, meja: campur('#eceef0', aksen, 0.05), muka: campur('#dfe3e7', aksen, 0.08), muka2: campur('#f1f3f5', aksen, 0.05), tepi: campur('#9299a3', aksen, 0.08), jalan: '#23262c', bahu: '#ffffff', pit: '#7a818c', tinta3d: HITAM, label: PUTIH,
    langit: ['#ffffff', '#c3c8cf', 1.5], matahari: ['#ffffff', 2.9], pajanan: 1,
    kertas: PUTIH, kertas2: '#eceff2', tinta: HITAM, redup: '#59606b', garis: '#dfe2e6', aspal: '#23262c', cat: '#f2f4f6', catRedup: '#b7bdc6', naik: '#b3164f', turun: '#0b6690',
  };
}
/** Variabel CSS untuk seluruh halaman, atau untuk satu contoh kecil di dalamnya. */
export const variabel = (t: Tema): Record<string, string> => ({
  '--aksen': t.aksen, '--p-dasar': t.dasar, '--p-pilih': t.pelat, '--p-pilih-tinta': t.diPelat, '--p-kepala-redup': t.kepalaRedup, '--p-kepala-garis': t.kepalaGaris, '--p-kepala-2': t.kepala2,
  '--p-kertas': t.kertas, '--p-kertas-2': t.kertas2, '--p-tinta': t.tinta, '--p-redup': t.redup, '--p-garis': t.garis, '--meja': t.meja, '--aspal': t.aspal, '--cat': t.cat,
  '--bayang': t.malam ? '0 1px 2px rgb(0 0 0 / 0.5), 0 12px 28px rgb(0 0 0 / 0.4)' : '0 1px 2px rgb(21 23 28 / 0.2), 0 12px 28px rgb(21 23 28 / 0.18)',
  '--s-ungu': SEKTOR.ungu, '--s-hijau': SEKTOR.hijau, '--s-kuning': SEKTOR.kuning, '--s-alas-ungu': SEKTOR.alasUngu, '--s-alas-hijau': SEKTOR.alasHijau, '--b-kuning': BENDERA.kuning, '--b-merah': BENDERA.merah,
});
