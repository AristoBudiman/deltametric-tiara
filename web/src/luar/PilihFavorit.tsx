/** Daftar pembalap dari klasemen musim terakhir; satu ketukan untuk menandai. Dipakai di pengaturan dan perkenalan pertama. */
import { useEffect, useState } from 'react';
import { klasemenMusim, type BarisMusim } from '../../../inti/musim.ts';
import { TandaTim } from '../bersama/TandaTim.tsx';
import { WARNA_TIM } from '../bersama/warna.ts';
import { useFavorit } from '../data/favorit.ts';
import { muatMusim } from '../data/musim.ts';

/** Diurutkan menurut tim dan nama, bukan posisi, supaya tidak membocorkan klasemen. */
export function PilihFavorit() {
  const { ada, tukar } = useFavorit(), [p, set] = useState<BarisMusim[] | null | undefined>(undefined);
  useEffect(() => { let hidup = true; const t = new Date().getFullYear(); void (async () => { for (const x of [t, t - 1]) { const m = await muatMusim(x); if (m?.putaran.length) { const akhir = new Set(m.putaran.filter((r) => r.jenis === 'race').slice(-3).flatMap((r) => r.hasil.map((h) => h.kode))); if (hidup) set(klasemenMusim(m.putaran).pembalap.filter((y) => akhir.has(y.kunci)).sort((a, b) => a.tim.localeCompare(b.tim) || a.nama.localeCompare(b.nama))); return; } } if (hidup) set(null); })(); return () => { hidup = false; }; }, []);
  if (!p) return <p className="redup">{p === null ? 'Daftar pembalap belum bisa diambil. Favorit juga bisa ditandai dari kartu pembalap saat sesi terbuka.' : 'Mengambil daftar pembalap…'}</p>;
  return <ul className="favorit">{p.map((x) => <li key={x.kunci}><button aria-pressed={ada.has(x.kunci)} onClick={() => tukar(x.kunci)}><TandaTim nama={x.tim} warna={WARNA_TIM[x.tim] ?? null} /><b>{x.kunci}</b><span>{x.nama}</span></button></li>)}</ul>;
}
