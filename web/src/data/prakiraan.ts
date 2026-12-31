import { useEffect, useState } from 'react';
import type { Prakiraan } from '../../../inti/sumber/prakiraan.ts';
/** Prakiraan per jam di sebuah sirkuit. Null selama belum ada atau tidak bisa diambil. */
export function usePrakiraan(sirkuit: number | null): Prakiraan | null {
  const [x, set] = useState<Prakiraan | null>(null);
  useEffect(() => { set(null); if (!sirkuit) return; let hidup = true; const ambil = () => void fetch(`${import.meta.env.BASE_URL}api/prakiraan/${sirkuit}`).then((r) => (r.ok ? r.json() as Promise<Prakiraan> : null)).then((y) => { if (hidup && y) set(y); }).catch(() => {}); ambil(); const i = setInterval(ambil, 15 * 60_000); return () => { hidup = false; clearInterval(i); }; }, [sirkuit]);
  return x;
}
