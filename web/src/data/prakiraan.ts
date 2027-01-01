import { useEffect, useState } from 'react';
import { prakiraan, type Prakiraan } from '../../../inti/sumber/prakiraan.ts';
import { muatSirkuit } from './siaran.ts';
import { WEB } from './web.ts';

/** Di web, prakiraannya diminta langsung oleh penonton: Open-Meteo mengizinkannya, dan data statis akan cepat basi. */
const langsung = async (sirkuit: number): Promise<Prakiraan | null> => { const b = await muatSirkuit(sirkuit, ''); return b.letak ? prakiraan(async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(String(r.status)); return { isi: await r.json(), basi: false, diambil: Date.now() }; }, ...b.letak) : null; };
/** Prakiraan per jam di sebuah sirkuit. Null selama belum ada atau tidak bisa diambil. */
export function usePrakiraan(sirkuit: number | null): Prakiraan | null {
  const [x, set] = useState<Prakiraan | null>(null);
  useEffect(() => { set(null); if (!sirkuit) return; let hidup = true; const ambil = () => void (WEB ? langsung(sirkuit) : fetch(`${import.meta.env.BASE_URL}api/prakiraan/${sirkuit}`).then((r) => (r.ok ? r.json() as Promise<Prakiraan> : null))).then((y) => { if (hidup && y) set(y); }).catch(() => {}); ambil(); const i = setInterval(ambil, 15 * 60_000); return () => { hidup = false; clearInterval(i); }; }, [sirkuit]);
  return x;
}
