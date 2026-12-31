/** Layar pertama: tiga langkah, semuanya bisa dilewati, dan semuanya bisa diubah lagi nanti. */
import { TandaNama } from '../bersama/Merek.tsx';
import { useMemo, useState } from 'react';
import { susunanJadi } from '../../../inti/susunan.ts';
import { sesiBerikut } from '../../../inti/jadwal.ts';
import { HP, useLayar } from '../bersama/pakai.ts';
import { useJadwal } from '../data/arsip.ts';
import { tulis } from '../data/setelan.ts';
import { Hp } from './Atur.tsx';
import { MaketSirkuit } from './Jadwal.tsx';
import { PilihFavorit } from './PilihFavorit.tsx';

export function Kenalan({ laptop, selesai }: { laptop: boolean; selesai: () => void }) {
  const [i, setI] = useState(0), hp = useLayar(HP), jadi = useMemo(() => susunanJadi('race', false), []), [susunan, setSusunan] = useState('bawaan'), { sesi } = useJadwal(), kini = Date.now(), depan = sesi ? sesiBerikut(sesi.filter((s) => !s.batal), kini) : null;
  // Tiap langkah memperlihatkan sirkuit berikutnya di kalender; ia berubah bentuk saat langkahnya berganti.
  const sirkuit = useMemo(() => { const u = [...new Set((sesi ?? []).filter((s) => s.mulai >= (depan?.mulai ?? kini) && !s.batal).map((s) => s.sirkuit))]; return u.length ? u : [14, 7, 19]; }, [sesi, depan?.kunci]);
  const pasang = (k: string) => { setSusunan(k); for (const l of ['pc', 'hp']) for (const j of ['race', 'qualifying', 'practice']) tulis(`susunan:${l}:${j}`, { dari: k }); };
  const langkah = [
    { judul: 'Siapa yang kamu dukung?', isi: <><p>Boleh lebih dari satu, boleh juga tidak ada. Ia akan mudah ditemukan di semua layar.</p><PilihFavorit /></> },
    { judul: 'Seberapa banyak yang ingin kamu lihat?', isi: <><p>Tiap jenis sesi punya susunannya sendiri, dan semuanya bisa kamu ubah lewat tombol Susunan.</p><ul className="kenalan-susunan">{jadi.map((j) => <li key={j.kunci}><button aria-pressed={susunan === j.kunci} onClick={() => pasang(j.kunci)}><b>{j.nama}</b><span>{j.untuk}</span></button></li>)}</ul></> },
    ...(laptop ? [{ judul: 'Mau menonton di HP juga?', isi: <Hp /> }] : []),
  ], L = langkah[Math.min(i, langkah.length - 1)]!, akhir = i >= langkah.length - 1;
  return <main className={`layar luar kenalan ${hp ? 'hp' : 'pc'}`}><header className="kepala luar-kepala"><TandaNama /><span className="redup">Langkah {i + 1} dari {langkah.length}</span><button className="tombol kenalan-lewati" onClick={selesai}>Lewati</button></header>
    <div className="luar-isi"><MaketSirkuit kunci={sirkuit[i % sirkuit.length]!} /><div className="cerita gulir" data-gulir key={i}><section className="cerita-buka"><h1>{L.judul}</h1></section><section className="kenalan-isi">{L.isi}</section></div></div>
    <footer className="kenalan-kaki">{i > 0 ? <button className="tombol" onClick={() => setI(i - 1)}>Kembali</button> : <span />}<button className="tombol" aria-pressed onClick={() => (akhir ? selesai() : setI(i + 1))}>{akhir ? 'Mulai menonton' : 'Lanjut'}</button></footer></main>;
}
