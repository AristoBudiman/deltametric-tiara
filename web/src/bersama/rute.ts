/**
 * Tempat di dalam aplikasi. Di laptop dan di alamat HP yang berkode, disimpan sesudah tanda pagar supaya tombol kembali bekerja dan jalannya sama.
 * Di web tiap tempat punya alamat sungguhan, karena halamannya juga dibaca tanpa aplikasinya. Nama di dalam kode tetap satu; perbedaannya hanya di sini.
 */
import { useSyncExternalStore } from 'react';
import { WEB } from '../data/web.ts';

const KEJADIAN = WEB ? 'popstate' : 'hashchange';
const dengar = (f: () => void) => { addEventListener(KEJADIAN, f); return () => removeEventListener(KEJADIAN, f); };
export const alamatKini = (): string => (WEB ? location.pathname : location.hash);
/** Tautan yang ditangani aplikasi sendiri. `data-luar` menandai halaman web yang berdiri sendiri. */
export const DALAM = WEB ? 'a[href^="/"]:not([target], [data-luar])' : 'a[href^="#/"]';
/** /cerita/<sesi> adalah balapan yang diceritakan, /balapan/<tahun>/<nama> halaman hasilnya. */
export function urai(a: string): string[] {
  const x = a.replace(/^#?\/?/, '').replace(/\/$/, '').split('/').map(decodeURIComponent); if (!WEB) return x;
  return x[0] === 'cerita' ? ['balapan', ...x.slice(1)] : x[0] === 'balapan' ? ['hasil', ...x.slice(1)] : x;
}
export const useRute = (): string[] => urai(useSyncExternalStore(dengar, alamatKini, () => '/'));
export const ke = (...x: (string | number)[]): string => {
  const y = WEB && x[0] === 'balapan' ? ['cerita', ...x.slice(1)] : WEB && x[0] === 'musim' ? ['klasemen'] : x;
  return `${WEB ? '/' : '#/'}${y.map((z) => encodeURIComponent(z)).join('/')}`;
};
export function pergi(a: string): void { if (!WEB && a === location.hash) return; history.pushState(null, '', a); dispatchEvent(WEB ? new PopStateEvent('popstate') : new HashChangeEvent('hashchange')); }
/** Alamat web yang lama, "/#/jadwal", menjadi "/jadwal" sebelum ada yang digambar. */
export function pindahkanAlamatLama(): void { if (WEB && location.hash.startsWith('#/')) history.replaceState(null, '', ke(...location.hash.slice(2).replace(/\/$/, '').split('/').map(decodeURIComponent))); }
