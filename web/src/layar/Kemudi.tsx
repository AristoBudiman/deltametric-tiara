/** Kendali replay dan rekaman: putar, kecepatan, linimasa berisi lap, bendera, dan kejadian. */
import { useEffect, useMemo, useState } from 'react';
import { lapPada, linimasa, type Momen } from '../../../inti/linimasa.ts';
import { useSiaran } from '../bersama/pakai.ts';
import { useSetelan } from '../data/setelan.ts';

const LAJU = [1, 2, 5, 10, 30], jam = (ms: number) => { const d = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(d / 3600)}:${String(Math.floor(d / 60) % 60).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`; };
export function Kemudi() {
  const s = useSiaran(), p = s.pemutar, [rahasia] = useSetelan('tanpaSpoiler', false), l = useMemo(() => linimasa(p.pesan), [s]), [, gambar] = useState(0), di = s.jam, persen = (t: number) => `${((t - l.mulai) / (l.akhir - l.mulai)) * 100}%`;
  // Yang ditawarkan untuk dilompati: kejadian besar saja; pit stop terlalu banyak.
  const M = useMemo(() => l.momen.filter((m) => m.jenis !== 'pit').concat(l.babak.filter((b) => b.jenis !== 'kuning').map((b): Momen => ({ waktu: b.dari, jenis: 'bagian', teks: { sc: 'Safety Car', vsc: 'Virtual Safety Car', merah: 'Red flag', kuning: '' }[b.jenis] }))).sort((a, b) => a.waktu - b.waktu), [l]);
  const lompat = (t: number) => { s.lompat(Math.max(l.mulai, Math.min(l.akhir, t))); gambar((x) => x + 1); }, putar = () => { if (!p.berjalan && p.posisi >= p.akhir) s.lompat(p.mulai); p.berjalan = !p.berjalan; gambar((x) => x + 1); };
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest('input, select, button, a, [role=slider]')) return; if (e.key === ' ') { e.preventDefault(); putar(); } else if (e.key === 'ArrowLeft') lompat(s.jam - 15_000); else if (e.key === 'ArrowRight') lompat(s.jam + 15_000); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [s]);
  const lap = lapPada(l, di), boleh = rahasia ? M.filter((m) => m.waktu <= di || m.jenis === 'mulai' || m.jenis === 'bagian') : M, berikut = (rahasia ? M.filter((m) => m.jenis === 'mulai') : M).find((m) => m.waktu > di + 1000), sebelum = boleh.findLast((m) => m.waktu < di - 4000);
  return (
    <section className="kemudi" aria-label="Kendali putar ulang">
      <button className="kemudi-putar" onClick={putar} aria-label={p.berjalan ? 'Jeda' : 'Putar'}><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden><path d={p.berjalan ? 'M3 2h4v14H3zM11 2h4v14h-4z' : 'M4 1.5 16 9 4 16.5z'} fill="currentColor" /></svg></button>
      <label className="kemudi-laju"><span className="sr">Kecepatan</span><select value={p.kecepatan} onChange={(e) => { p.kecepatan = Number(e.target.value); gambar((x) => x + 1); }}>{LAJU.map((x) => <option key={x} value={x}>{x}x</option>)}</select></label>
      <button disabled={!sebelum} onClick={() => sebelum && lompat(sebelum.waktu - 3000)} title={sebelum?.teks}>Mundur<span> ke kejadian</span></button>
      <div className="kemudi-garis"><div className="kemudi-jalan" aria-hidden>{!rahasia && l.babak.map((b, i) => <i key={i} data-babak={b.jenis} style={{ left: persen(b.dari), width: `max(3px, ${((b.sampai - b.dari) / (l.akhir - l.mulai)) * 100}%)` }} />)}{l.lap.filter((x) => x.no % 10 === 0 && !(rahasia && x.waktu > di)).map((x) => <span key={x.no} style={{ left: persen(x.waktu) }}>{x.no}</span>)}{boleh.map((m, i) => <b key={i} data-jenis={m.jenis} style={{ left: persen(m.waktu) }} />)}</div>
        <input type="range" min={l.mulai} max={l.akhir} step={1000} value={di} onChange={(e) => lompat(Number(e.target.value))} aria-label="Posisi putar" aria-valuetext={`${lap ? `Lap ${lap}, ` : ''}${jam(di - l.mulai)}`} /></div>
      <button disabled={!berikut} onClick={() => berikut && lompat(berikut.waktu - 3000)} title={rahasia ? undefined : berikut?.teks}>Maju<span>{berikut && !rahasia ? `: ${berikut.teks}` : ' ke kejadian'}</span></button>
      <span className="kemudi-jam">{jam(di - l.mulai)}</span>
    </section>
  );
}
