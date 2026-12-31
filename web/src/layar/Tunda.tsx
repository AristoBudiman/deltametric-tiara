/** Tunda siaran: seluruh layar mundur beberapa detik supaya data tidak mendahului TV. */
import { useEffect, useId, useRef, useState } from 'react';
import { momenTv } from '../../../inti/linimasa.ts';
import { useSiaran } from '../bersama/pakai.ts';
import { tulis, useSetelan } from '../data/setelan.ts';

export const TUNDA_MAKS = 120;
export function Tunda({ hp }: { hp: boolean }) {
  const s = useSiaran(), [d, setD] = useSetelan('tunda', 0), id = useId(), p = useRef<HTMLDivElement>(null), [pesan, setPesan] = useState(''); s.tunda = d;
  useEffect(() => { setPesan(''); }, [s]);
  if (!s.live) return null;
  const kini = s.live.jam(Date.now()), m = momenTv(s.sesi, s.pemutar.pesan), atur = (x: number) => setD(Math.max(0, Math.min(TUNDA_MAKS, Math.round(x * 2) / 2)));
  // Saat tombol ditekan, momen itu baru terlihat di TV; selisihnya dengan aliran adalah tundanya.
  const samakan = (waktu: number) => { const x = (s.live!.jam(Date.now()) - waktu) / 1000; if (x < 0 || x > TUNDA_MAKS) setPesan('Momen itu sudah lewat lebih dari dua menit, jadi tidak bisa dipakai.'); else { atur(x); setPesan(`Disamakan. Data sekarang ditunda ${x.toFixed(0)} detik.`); } };
  const calon = [m.lampu !== null && kini - m.lampu < TUNDA_MAKS * 1000 ? [m.lampu, 'Lampu start baru padam di TV'] as const : null, m.putaran && kini - m.putaran.waktu < TUNDA_MAKS * 1000 ? [m.putaran.waktu, `Lap ${m.putaran.lap} baru dimulai di TV`] as const : null].filter((x) => x !== null);
  return <><button className="tombol" popoverTarget={id}>{d ? `Tunda ${d} dtk` : hp ? 'Tunda' : 'Samakan TV'}</button>
    <div ref={p} id={id} popover="auto" className="lembar"><h2>Samakan dengan TV</h2><p>Siaran TV biasanya terlambat beberapa detik. Data di layar ini ikut ditunda supaya tidak membocorkan kejadian.</p>
      <div className="tunda-geser"><button onClick={() => atur(d - 1)} aria-label="Kurangi satu detik">−</button><input type="range" min={0} max={TUNDA_MAKS} step={1} value={d} onChange={(e) => atur(Number(e.target.value))} aria-label="Tunda dalam detik" /><button onClick={() => atur(d + 1)} aria-label="Tambah satu detik">+</button><output>{d} detik</output></div>
      <p><b>Atau tekan tepat saat kamu melihatnya di TV:</b></p>{calon.length ? calon.map(([w, t]) => <button key={t} className="tombol" onClick={() => samakan(w)}>{t}</button>) : <p className="redup">Tombolnya muncul saat start dan tiap pergantian lap.</p>}{pesan && <p role="status">{pesan}</p>}{d > 0 && <button className="jelas" onClick={() => tulis('tunda', 0)}>Tanpa tunda</button>}</div></>;
}
