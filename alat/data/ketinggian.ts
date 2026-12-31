/**
 * Ketinggian sirkuit yang belum punya GPS, dari Copernicus DEM GLO-30 (30 m, terbuka tanpa login).
 * Diukur di 9 sirkuit yang punya GPS: selisih median 0,2 sampai 1,1 m, beda tinggi total meleset paling banyak 5 m.
 */
import { fromUrl } from 'geotiff';

export const HAK_DEM = 'Ketinggian: Copernicus WorldDEM-30 © DLR e.V. 2010-2014 dan © Airbus Defence and Space GmbH 2014-2018, disediakan dalam COPERNICUS oleh Uni Eropa dan ESA; hak cipta dilindungi';
const R = 6_371_008.8, D = Math.PI / 180;

/** Ketinggian permukaan di (x timur, y utara) meter dari titik asal. Gagal bila daerahnya melewati tepi ubin. */
async function daerah(lon0: number, lat0: number, jarak: number): Promise<(x: number, y: number) => number> {
  const tulis = (v: number, a: string, b: string, n: number) => (v >= 0 ? a : b) + String(Math.abs(v)).padStart(n, '0');
  const nama = `Copernicus_DSM_COG_10_${tulis(Math.floor(lat0), 'N', 'S', 2)}_00_${tulis(Math.floor(lon0), 'E', 'W', 3)}_00_DEM`;
  const g = await (await fromUrl(`https://copernicus-dem-30m.s3.amazonaws.com/${nama}/${nama}.tif`)).getImage();
  const [ox, oy] = g.getOrigin() as [number, number], [rx, ry] = g.getResolution() as [number, number], dl = jarak / (R * D), dn = dl / Math.cos(lat0 * D);
  const w = [Math.floor((lon0 - dn - ox) / rx), Math.floor((lat0 + dl - oy) / ry), Math.ceil((lon0 + dn - ox) / rx), Math.ceil((lat0 - dl - oy) / ry)] as [number, number, number, number];
  if (w[0] < 0 || w[1] < 0 || w[2] > g.getWidth() || w[3] > g.getHeight()) throw new Error(`daerah di sekitar ${lon0}, ${lat0} melewati tepi ubin ${nama}`);
  const isi = (await g.readRasters({ window: w }) as unknown as ArrayLike<number>[])[0]!, L = w[2] - w[0], di = (i: number, j: number) => isi[j * L + i]!;
  return (x, y) => {
    const fx = (lon0 + x / (R * D * Math.cos(lat0 * D)) - ox) / rx - 0.5 - w[0], fy = (lat0 + y / (R * D) - oy) / ry - 0.5 - w[1], i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j;
    return (di(i, j) * (1 - a) + di(i + 1, j) * a) * (1 - b) + (di(i, j + 1) * (1 - a) + di(i + 1, j + 1) * a) * b;
  };
}

/** Ketinggian tiap titik lintasan, dihitung dari titik terendahnya. */
export async function ketinggian(asal: readonly number[], x: number[], y: number[], langkah: number): Promise<number[]> {
  const t = await daerah(asal[0]!, asal[1]!, Math.max(...x.map(Math.abs), ...y.map(Math.abs)) + 200), n = x.length;
  // Datanya memuat pohon dan tribun. Yang terendah dari lima titik melintang, 25 m ke tiap sisi, paling dekat dengan aspal.
  const kasar = x.map((v, i) => {
    const a = (i - 1 + n) % n, b = (i + 1) % n, h = Math.hypot(x[b]! - x[a]!, y[b]! - y[a]!) || 1, nx = -(y[b]! - y[a]!) / h, ny = (x[b]! - x[a]!) / h;
    return Math.min(...[-25, -12.5, 0, 12.5, 25].map((o) => t(v + nx * o, y[i]! + ny * o)));
  });
  const s = 30 / langkah, r = Math.ceil(3 * s);
  const z = kasar.map((_, i) => { let j = 0, w = 0; for (let k = -r; k <= r; k++) { const e = Math.exp(-((k / s) ** 2) / 2); j += e * kasar[(i + k + n) % n]!; w += e; } return j / w; });
  const bawah = Math.min(...z);
  return z.map((v) => v - bawah);
}
