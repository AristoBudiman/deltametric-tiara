/** Tempat di dalam aplikasi, disimpan di alamat sesudah tanda pagar supaya tombol kembali bekerja dan jalannya sama di alamat HP yang berkode. */
import { useSyncExternalStore } from 'react';
const dengar = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); };
export const useRute = (): string[] => useSyncExternalStore(dengar, () => location.hash).replace(/^#\/?/, '').split('/').map(decodeURIComponent);
export const ke = (...x: (string | number)[]) => `#/${x.map((y) => encodeURIComponent(y)).join('/')}`;
