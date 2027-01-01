/** Logo tim milik pemakai, bila dipasang. Tanpa berkas, tanda tim buatan sendiri yang tampil. */
import { useSyncExternalStore } from 'react';
import { WEB } from './web.ts';
let logo: Record<string, string> = {}; const dengar = new Set<() => void>(); let diminta = false;
export function muatLogo(): void {
  diminta = true; if (WEB) return;
  void fetch(`${import.meta.env.BASE_URL}api/logo-tim`).then((r) => (r.ok ? r.json() : {})).then((x: Record<string, string>) => { logo = x; for (const f of dengar) f(); }).catch(() => {});
}
export function useLogo(kunci: string): string | undefined {
  const l = useSyncExternalStore((f) => { dengar.add(f); if (!diminta) muatLogo(); return () => { dengar.delete(f); }; }, () => logo, () => logo);
  return l[kunci];
}
