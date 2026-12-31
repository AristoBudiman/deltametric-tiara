import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import type { Siaran } from '../data/siaran.ts';

export const IsiSiaran = createContext<Siaran>(null as unknown as Siaran);
/** Gambar ulang setiap klasemen diperbarui. */
export function useSiaran(): Siaran {
  const s = useContext(IsiSiaran);
  useSyncExternalStore(s.langganan, () => s.versi);
  return s;
}
export function useLayar(kueri: string): boolean {
  const [v, set] = useState(() => matchMedia(kueri).matches);
  useEffect(() => { const m = matchMedia(kueri), f = () => set(m.matches); m.addEventListener('change', f); f(); return () => m.removeEventListener('change', f); }, [kueri]);
  return v;
}
/** Susunan satu tangan: HP tegak, HP mendatar, dan tablet tegak. */
export const HP = '(max-width: 760px), (max-height: 500px), (max-width: 1100px) and (orientation: portrait)';
/** Pembalap yang sedang dipilih, dibagi antara daftar dan lintasan. */
export const IsiPilihan = createContext<{ pilih: string; ubah: (m: string) => void }>({ pilih: '', ubah: () => {} });
export const usePilihan = () => useContext(IsiPilihan);
/**
 * Titik di lintasan yang sedang ditunjuk dari panel mana pun, meter dari garis finis. Berganti puluhan kali sedetik saat lensa digeser,
 * jadi hanya yang memakai `useTitik` yang digambar ulang, bukan seluruh layar.
 */
export class Sorot {
  titik: number | null = null; #dengar = new Set<() => void>(); readonly terbang: (S: number) => void;
  constructor(terbang: (S: number) => void = () => {}) { this.terbang = terbang; }
  tunjuk = (S: number | null): void => { if (S === this.titik) return; this.titik = S; for (const f of this.#dengar) f(); };
  langganan = (f: () => void) => { this.#dengar.add(f); return () => { this.#dengar.delete(f); }; };
}
export const IsiSorot = createContext<Sorot>(new Sorot());
export const useSorot = () => useContext(IsiSorot);
export function useTitik(): number | null { const s = useSorot(); return useSyncExternalStore(s.langganan, () => s.titik); }
