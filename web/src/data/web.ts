/** Yang berbeda di versi web (Vercel dan relay) dibanding aplikasi Windows. Semua keputusannya dibuat saat membangun, kecuali ukuran layar. */
import { HP } from '../bersama/layar.ts';

export const WEB = import.meta.env.VITE_WEB === '1';
/** Alamat relay live, misalnya https://deltametric-relay.nama.workers.dev. Kosong berarti tidak ada live. */
export const RELAY = WEB ? String(import.meta.env.VITE_RELAY ?? '').replace(/\/$/, '') : '';
/** HP di versi web memakai model ringan saja. */
export const RINGAN = WEB && typeof matchMedia !== 'undefined' && matchMedia(HP).matches;
export const UNDUH = 'https://github.com/AristoBudiman/deltametric-tiara/releases';

/** Alamat data menurut nama di server laptop, misalnya `jadwal/2027`. Versi web memakai berkas yang dibuat saat membangun. */
export const alamat = (j: string) => (WEB ? `${import.meta.env.BASE_URL}data/${j.replaceAll('/', '-')}${/^(replay|jejak)\//.test(j) ? '.gz' : '.json'}` : `${import.meta.env.BASE_URL}api/${j}`);
/** Isi berkas .gz. Sebagian server sudah membukanya sendiri, jadi dikenali dari dua bait pertamanya. */
export async function buka(r: Response): Promise<ArrayBuffer> {
  const b = await r.arrayBuffer(), a = new Uint8Array(b, 0, Math.min(2, b.byteLength));
  return a[0] === 0x1f && a[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b;
}
let daftar: Promise<{ replay: number[]; dibuat: number } | null> | null = null;
/** Sesi yang ikut disimpan di web. Null di aplikasi Windows, yang bisa mengambil semuanya. */
export const daftarReplay = () => (daftar ??= WEB ? fetch(alamat('daftar')).then((r) => (r.ok ? r.json() : { replay: [], dibuat: 0 })).catch(() => ({ replay: [], dibuat: 0 })) : Promise.resolve(null));

let siap: Promise<void> | null = null;
/** Di web, yang berat (3D dan modelnya) menunggu sampai angka pertama tampil dan jaringan lega. Di laptop langsung. */
export const sesudahTampil = () => (siap ??= !WEB ? Promise.resolve() : new Promise((ya) => { const f = () => setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(() => ya(), { timeout: 2500 }) : ya()), 600); if (document.readyState === 'complete') f(); else addEventListener('load', f, { once: true }); }));
