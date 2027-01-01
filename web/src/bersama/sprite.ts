/** Mobil dilihat dari atas untuk klasemen. Gambar sederhana dipakai lebih dulu; potret dari model 3D menyusul, dan di HP versi web tidak diambil sama sekali. */
import { RINGAN, sesudahTampil } from '../data/web.ts';
export const SPRITE = { l: 280, t: 104 };
export type Sprite = (cat: string, pita: string) => HTMLCanvasElement;

const simpan = new Map<string, HTMLCanvasElement>();
/** Siluet dengan warna tim dan kompon ban. Hidung ke kanan, ukurannya sama dengan potret 3D. */
const sederhana: Sprite = (cat, pita) => {
  const kunci = cat + pita, ada = simpan.get(kunci); if (ada) return ada;
  const h = document.createElement('canvas'); h.width = SPRITE.l; h.height = SPRITE.t; const c = h.getContext('2d')!, kotak = (x: number, y: number, l: number, t: number, w: string, r = 4) => { c.fillStyle = w; c.beginPath(); c.roundRect(x, y, l, t, r); c.fill(); };
  kotak(10, 22, 20, 60, '#2b2f33'); kotak(244, 12, 20, 80, '#2b2f33');
  for (const [x, l] of [[34, 46], [196, 40]] as const) for (const y of [6, 76]) { kotak(x, y, l, 22, '#17191b', 6); kotak(x + l / 2 - 5, y, 10, 22, pita, 2); }
  c.fillStyle = cat; c.beginPath(); c.moveTo(22, 42); c.lineTo(84, 34); c.lineTo(104, 20); c.lineTo(160, 24); c.lineTo(188, 42); c.lineTo(256, 46); c.lineTo(256, 58); c.lineTo(188, 62); c.lineTo(160, 80); c.lineTo(104, 84); c.lineTo(84, 70); c.lineTo(22, 62); c.closePath(); c.fill();
  kotak(132, 42, 34, 20, '#17191b', 9); simpan.set(kunci, h); return h;
};
/** `pakai` dipanggil seketika dengan gambar sederhana, lalu sekali lagi bila potret 3D-nya sudah ada. Mengembalikan pembatal. */
export function ambilSprite(pakai: (f: Sprite) => void): () => void {
  let hidup = true; pakai(sederhana);
  if (!RINGAN) void sesudahTampil().then(() => import('./sprite3d.ts')).then((m) => m.pembuatSprite()).then((f) => { if (hidup) pakai(f); }, () => {});
  return () => { hidup = false; };
}
