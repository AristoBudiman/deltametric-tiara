/** Pembalap favorit, disimpan sebagai kode tiga huruf supaya berlaku di semua sesi dan musim. */
import { useMemo } from 'react';
import { useSetelan } from './setelan.ts';
export function useFavorit(): { ada: ReadonlySet<string>; tukar: (kode: string) => void } {
  const [x, set] = useSetelan<string[]>('favorit', []);
  return useMemo(() => ({ ada: new Set(x), tukar: (k: string) => set(x.includes(k) ? x.filter((y) => y !== k) : [...x, k]) }), [x]);
}
