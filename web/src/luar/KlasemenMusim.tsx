/** Klasemen semusim di luar sesi: poin putaran demi putaran, lalu daftar lengkap. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { klasemenAkhir, klasemenMusim, type Musim } from '../../../inti/musim.ts';
import { tim } from '../../../inti/tim.ts';
import { ke } from '../bersama/rute.ts';
import { TandaTim } from '../bersama/TandaTim.tsx';
import { muatMusim } from '../data/musim.ts';
import { WEB } from '../data/web.ts';
import { useSetelan } from '../data/setelan.ts';
import { Garis, type Seri } from '../panel/Garis.tsx';
import { WARNA_TIM } from '../bersama/warna.ts';

/** Klasemen membocorkan pemenang balapan terakhir, jadi ikut tertutup saat mode tanpa spoiler menyala. */
export function KlasemenMusim() {
  const [rahasia] = useSetelan('tanpaSpoiler', false), [buka, setBuka] = useState(false);
  return rahasia && !buka ? <div className="luar-pesan"><h1>Klasemen musim</h1><p>Klasemen disembunyikan karena mode tanpa spoiler menyala.</p><p className="luar-tombol"><button className="tombol" onClick={() => setBuka(true)}>Tampilkan klasemen</button></p></div> : <Isi />;
}
function Isi() {
  const kini = new Date().getFullYear(), /** Sebelum balapan pertama, yang dibuka musim lalu, kecuali penonton memilih sendiri. */ dipilih = useRef(false), [tahun, setTahun] = useState(kini), [m, setM] = useState<Musim | null | undefined>(undefined), [isi, setIsi] = useState<'pembalap' | 'tim'>('pembalap');
  useEffect(() => { let hidup = true; setM(undefined); void muatMusim(tahun).then((x) => { if (!hidup) return; if (tahun === kini && !dipilih.current && x && !x.putaran.length) setTahun(kini - 1); else setM(x); }); return () => { hidup = false; }; }, [tahun]);
  const h = useMemo(() => {
    if (!m?.putaran.length) return null; const akhir = m.putaran.at(-1)!, k = klasemenAkhir(m), jumlah = klasemenMusim(m.putaran), pangkas = k.pembalap.some((x) => Math.abs((jumlah.pembalap.find((y) => y.kunci === x.kunci)?.total ?? 0) - x.total) > 0.01);
    const putaran = [...new Set(m.putaran.map((p) => p.putaran))], per = putaran.map((n) => klasemenMusim(m.putaran.filter((p) => p.putaran <= n)));
    return { k, akhir, pangkas, seri: (j: 'pembalap' | 'tim'): Seri[] => k[j].slice(0, j === 'tim' ? 6 : 8).map((x, i) => ({ kunci: j === 'tim' ? tim(x.nama).singkat : x.kunci, warna: WARNA_TIM[x.tim] ?? null, tebal: i === 0, titik: per.map((q, i) => ({ x: putaran[i]!, y: q[j].find((y) => y.kunci === x.kunci)?.total ?? 0 })) })) };
  }, [m]);
  const daftar = h?.k[isi] ?? [], maks = Math.max(1, ...daftar.map((x) => x.total), ...(h?.seri(isi) ?? []).flatMap((x) => x.titik.map((y) => y.y))), S = useMemo(() => h?.seri(isi) ?? [], [h, isi]), L = [100, 200, 300, 400, 500, 600, 700, 800].filter((v) => v < maks);
  return <div className="cerita gulir musim-penuh" data-gulir><section className="cerita-buka"><h1>Musim {tahun}</h1><p className="cerita-kapan">{m === undefined ? 'Mengambil hasil musim dari Jolpica.' : !h ? 'Belum ada balapan yang selesai.' : `Sesudah ${h.akhir.jenis === 'sprint' ? 'Sprint ' : ''}${h.akhir.nama}.`}</p>
    <div className="kalender-kepala"><div className="pilah" role="group" aria-label="Klasemen">{(['pembalap', 'tim'] as const).map((k) => <button key={k} aria-pressed={isi === k} onClick={() => setIsi(k)}>{k === 'tim' ? 'Konstruktor' : 'Pembalap'}</button>)}</div><label className="tahun">Musim <select value={tahun} onChange={(e) => { dipilih.current = true; setTahun(Number(e.target.value)); }}>{Array.from({ length: WEB ? 2 : kini + 1 - 1950 }, (_, i) => kini - i).map((t) => <option key={t}>{t}</option>)}</select></label></div></section>
    {h && <><section><h2>Poin sepanjang musim</h2><div className="cerita-grafik"><Garis nama="Poin per putaran" seri={S} y={[maks, 0]} namaX="Putaran" tegak={[0, ...L]} teksY={(v) => String(Math.round(v))} /></div>{h.pangkas && <p className="redup">Di musim ini tidak semua hasil dihitung dalam klasemen. Garisnya menunjukkan semua poin yang didapat; daftar di bawah memakai klasemen resmi.</p>}</section>
      <section className="musim"><ol className="musim-daftar musim-lebar" data-isi={isi}>{daftar.map((x) => <li key={x.kunci}><span className="n">{x.posisi}</span><TandaTim nama={x.tim} warna={WARNA_TIM[x.tim] ?? null} /><a href={ke(isi === 'tim' ? 'tim' : 'pembalap', x.kunci, tahun)}><b data-judul>{x.nama}</b></a><span className="musim-batang"><i style={{ width: `${(x.sebelum / maks) * 100}%` }} /><i data-tambah style={{ width: `${(x.tambah / maks) * 100}%` }} /></span><span className="n redup">{x.tambah ? `+${x.tambah}` : ''}</span><b className="n">{x.total}</b></li>)}</ol><p className="redup musim-catatan">{h.pangkas ? '' : 'Bagian gelap adalah poin dari putaran terakhir. '}Sumber: Jolpica-F1.</p></section></>}
    {m === null && <section><p>Hasil musim ini belum tersimpan dan Jolpica tidak bisa dihubungi.</p></section>}</div>;
}
