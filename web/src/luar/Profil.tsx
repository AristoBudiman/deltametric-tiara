/** Musim seorang pembalap atau sebuah tim. Mobilnya berputar mengikuti gulir, dan bisa diseret. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Musim } from '../../../inti/musim.ts';
import { lawanSetim, profilPembalap, profilTim, type HasilProfil, type Profil as IsiProfil } from '../../../inti/profil.ts';
import { tim } from '../../../inti/tim.ts';
import { raceUtama } from '../../../inti/jadwal.ts';
import { ke } from '../bersama/rute.ts';
import { TandaTim } from '../bersama/TandaTim.tsx';
import { WARNA_TIM } from '../bersama/warna.ts';
import { useJadwal } from '../data/arsip.ts';
import { useFavorit } from '../data/favorit.ts';
import { muatMusim } from '../data/musim.ts';
import { useSetelan } from '../data/setelan.ts';
import { Garis, type Seri } from '../panel/Garis.tsx';
import { Mobil3DDiam } from '../maket/malas.tsx';

export function Profil({ jenis, kunci, tahun: mintaTahun }: { jenis: 'pembalap' | 'tim'; kunci: string; tahun?: number }) {
  const kini = new Date().getFullYear(), [m, setM] = useState<Musim | null | undefined>(undefined), [rahasia] = useSetelan('tanpaSpoiler', false), [buka, setBuka] = useState(false), [gulir, setGulir] = useState(0), wadah = useRef<HTMLDivElement>(null);
  useEffect(() => { let hidup = true; setM(undefined); void (async () => { for (const t of mintaTahun ? [mintaTahun] : [kini, kini - 1]) { const x = await muatMusim(t); if (x?.putaran.length) { if (hidup) setM(x); return; } } if (hidup) setM(null); })(); return () => { hidup = false; }; }, [mintaTahun]);
  const p = useMemo(() => (m ? (jenis === 'tim' ? profilTim(m, kunci) : profilPembalap(m, kunci)) : null), [m, jenis, kunci]), nama = p?.nama ?? (jenis === 'tim' ? tim(kunci.replace(/-/g, ' ')).nama : kunci);
  if (rahasia && !buka) return <div className="luar-pesan"><h1>{nama}</h1><p>Hasil musim disembunyikan karena mode tanpa spoiler menyala.</p><p className="luar-tombol"><button className="tombol" onClick={() => setBuka(true)}>Tampilkan</button></p></div>;
  if (!m || !p) return <div className="luar-pesan"><h1>{nama}</h1><p>{m === undefined ? 'Mengambil hasil musim…' : m ? `Tidak ikut balapan di musim ${m.tahun}.` : 'Hasil musim belum tersimpan dan Jolpica tidak bisa dihubungi.'}</p><p><a href={ke('musim')}>Lihat klasemen</a></p></div>;
  const T = jenis === 'tim' ? (p as NonNullable<ReturnType<typeof profilTim>>) : null, warna = WARNA_TIM[p.tim] ?? null;
  return <><div className="cerita-maket profil-mobil"><Mobil3DDiam warna={warna} nama={tim(p.tim.replace(/-/g, ' ')).nama} putar={gulir} /><p className="maket-catatan">Model umum mobil 2026 dalam warna tim. Seret untuk memutar.</p></div>
    <div className="cerita gulir" data-gulir ref={wadah} onScroll={(e) => setGulir(e.currentTarget.scrollTop * 0.0045)}><section className="cerita-buka"><h1>{p.nama}</h1><p className="cerita-kapan profil-tim">{T ? `Musim ${m.tahun}` : <><TandaTim nama={p.tim} warna={warna} /><a href={ke('tim', p.tim, m.tahun)}>{tim(p.tim.replace(/-/g, ' ')).nama}</a><span>musim {m.tahun}</span></>}</p>
      <p className="cerita-menang">{kalimat(p)}</p><dl className="fakta">{fakta(p, T ? null : lawanSetim(m, p.kunci)).map(([n, v]) => <div key={n}><dt>{n}</dt><dd>{v}</dd></div>)}</dl>{!T && <Tandai kode={p.kunci} />}</section>
      {T && <section><h2>Pembalapnya</h2><ol className="profil-daftar">{T.pembalap.map((x) => <li key={x.kunci}><a href={ke('pembalap', x.kunci, m.tahun)}><b data-judul>{x.nama}</b><span>P{x.posisi} di klasemen</span><b className="n">{x.poin}</b></a></li>)}</ol></section>}
      <section><h2>Poin sepanjang musim</h2><div className="cerita-grafik profil-grafik"><Poin p={p} T={T?.pembalap} /></div></section>
      <section><h2>Semua balapan</h2><Hasil h={p.hasil} tim={!!T} tahun={m.tahun} /></section></div></>;
}
const kalimat = (p: IsiProfil) => (p.menang ? `P${p.posisi} dengan ${p.poin} poin, ${p.menang} kali menang.` : p.podium ? `P${p.posisi} dengan ${p.poin} poin dan ${p.podium} podium.` : p.poin ? `P${p.posisi} dengan ${p.poin} poin, finis terbaik P${p.terbaik}.` : `P${p.posisi}, belum mendapat poin.`);
function fakta(p: IsiProfil, lawan: ReturnType<typeof lawanSetim> | null): [string, ReactNode][] {
  return [['Menang', <b key="m">{p.menang}</b>], ['Podium', <b key="p">{p.podium}</b>], ['Finis terbaik', <b key="t">{p.terbaik === null ? 'belum ada' : `P${p.terbaik}`}</b>], ...(lawan ? [['Rata-rata finis', <b key="r">{p.rata === null ? 'belum ada' : p.rata.toFixed(1)}</b>] as [string, ReactNode], ...lawan.slice(0, 2).map((l): [string, ReactNode] => [`Melawan ${l.kode}`, <span key={l.kode}><b>{l.menang}</b> kali di depan, <b>{l.kalah}</b> di belakang</span>])] : [])];
}
function Tandai({ kode }: { kode: string }) { const { ada, tukar } = useFavorit(); return <button className="tombol" aria-pressed={ada.has(kode)} onClick={() => tukar(kode)}>{ada.has(kode) ? 'Favorit' : 'Jadikan favorit'}</button>; }
function Poin({ p, T }: { p: IsiProfil; T: IsiProfil[] | undefined }) {
  const seri = useMemo((): Seri[] => { const naik = (h: HasilProfil[]) => { let n = 0; const m = new Map<number, number>(); for (const x of h) { n += x.poin; m.set(x.putaran, n); } return [...m].map(([x, y]) => ({ x, y })); }, w = WARNA_TIM[p.tim] ?? null; return (T ?? [p]).slice(0, 3).map((x, i) => ({ kunci: x.kunci, warna: w, tebal: i === 0, titik: naik(x.hasil) })); }, [p, T]), maks = Math.max(1, ...seri.flatMap((s) => s.titik.map((t) => t.y)));
  return <Garis nama="Poin per putaran" seri={seri} y={[maks, 0]} namaX="Putaran" tegak={[0, ...[10, 25, 50, 100, 200, 300, 400, 500].filter((v) => v < maks && v >= maks / 6)]} teksY={(v) => String(Math.round(v))} />;
}
function Hasil({ h, tim: perTim, tahun }: { h: HasilProfil[]; tim: boolean; tahun: number }) {
  // Tautan ke laporan balapan dicocokkan lewat tanggal; hanya sejak 2023 yang punya data.
  const { sesi } = useJadwal(), kunci = (x: HasilProfil) => sesi?.find((s) => raceUtama(s) && x.jenis === 'race' && Math.abs(s.mulai - Date.parse(x.tanggal)) < 36 * 3_600_000 && new Date(s.mulai).getFullYear() === tahun)?.kunci;
  return <div className="hasil-gulir" data-gulir><table className="hasil"><thead><tr><th>Balapan</th>{perTim && <th>Pembalap</th>}<th className="n">Finis</th><th className="n">Poin</th></tr></thead><tbody>{[...h].reverse().map((x, i) => { const k = kunci(x), n = x.nama.replace(' Grand Prix', ''); return <tr key={i}><td>{k ? <a href={ke('balapan', k)}><span data-judul>{n}</span></a> : n}{x.jenis === 'sprint' && <span className="redup"> Sprint</span>}</td>{perTim && <td>{x.kode}</td>}<td className="n">P{x.posisi}</td><td className="n">{x.poin || ''}</td></tr>; })}</tbody></table></div>;
}
