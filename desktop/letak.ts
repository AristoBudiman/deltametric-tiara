/** Letak jendela. Murni, tanpa Electron, supaya janji "tidak pernah menyentuh layar utama saat diuji" bisa ditest. */
export interface Kotak { x: number; y: number; width: number; height: number }
export interface Monitor { id: number; workArea: Kotak; bounds: Kotak }
export interface Jendela extends Kotak { besar: boolean; atas: boolean }

export const BAWAAN = { width: 1366, height: 820 };
const angka = (k: Kotak | null): k is Kotak => !!k && [k.x, k.y, k.width, k.height].every(Number.isFinite);
export const bersinggungan = (a: Kotak, b: Kotak) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const didalam = (a: Kotak, b: Kotak) => a.x >= b.x && a.y >= b.y && a.x + a.width <= b.x + b.width && a.y + a.height <= b.y + b.height;

/** Letak terakhir hanya dipakai bila monitornya masih ada; `area` adalah monitor yang paling cocok dengannya. */
export function letakBiasa(j: Jendela | null, area: Kotak): Partial<Jendela> & { width: number; height: number } {
  if (!angka(j)) return { ...BAWAAN };
  const tampak = Math.min(j.x + j.width, area.x + area.width) - Math.max(j.x, area.x) > 120 && j.y >= area.y - 10 && j.y < area.y + area.height - 80;
  return tampak ? j : { width: j.width, height: j.height, besar: j.besar, atas: j.atas };
}

/**
 * Letak saat SEKTOR_UJI=1: seluruhnya di monitor yang bukan utama, atau null bila tidak ada tempat seperti itu
 * (satu monitor, atau monitor kedua hanya menyalin yang utama). Null berarti jendela tidak pernah ditampilkan.
 */
export function letakUji(monitor: Monitor[], utama: number, j: Kotak | null = null): Kotak | null {
  const u = monitor.find((m) => m.id === utama); if (!u) return null;
  const lain = monitor.filter((m) => m.id !== utama && m.workArea.width > 0 && m.workArea.height > 0 && !bersinggungan(m.bounds, u.bounds)); if (!lain.length) return null;
  if (angka(j) && lain.some((m) => didalam(j, m.workArea))) return { x: j.x, y: j.y, width: j.width, height: j.height };
  const a = lain[0]!.workArea, minta = angka(j) ? j : BAWAAN, width = Math.min(minta.width, a.width), height = Math.min(minta.height, a.height);
  return { x: a.x + Math.floor((a.width - width) / 2), y: a.y + Math.floor((a.height - height) / 2), width, height };
}
