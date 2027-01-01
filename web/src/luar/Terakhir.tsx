/**
 * Balapan yang sudah selesai, diceritakan sambil digulir. Maketnya memperlihatkan balapan pada saat yang sedang dibaca:
 * tiap babak punya waktunya sendiri, dan menyapu grafik membawa semua mobil ke lap itu.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { balapanTerakhir, raceUtama, type SesiKalender } from '../../../inti/jadwal.ts';
import { hukuman, sebab } from '../../../inti/terjemah.ts';
import { penalti, saatRC } from '../../../inti/pelanggaran.ts';
import { tulisWaktu } from '../../../inti/waktu.ts';
import { HP, IsiPilihan, IsiSiaran, IsiSorot, Sorot, useLayar, usePilihan, useSiaran } from '../bersama/pakai.ts';
import { ke } from '../bersama/rute.ts';
import { TandaTim } from '../bersama/TandaTim.tsx';
import { tulisGap } from '../bersama/tulis.ts';
import { muatCerita, useJadwal, type SiaranCerita } from '../data/arsip.ts';
import { useSetelan } from '../data/setelan.ts';
import type { Pandangan, Tepi } from '../maket/Kamera.tsx';
import { MaketCerita } from '../maket/malas.tsx';
import { WEB } from '../data/web.ts';
import { Garis, type Seri } from '../panel/Garis.tsx';
import { Musim } from '../panel/Musim.tsx';
import { Strategi } from '../panel/Strategi.tsx';
import { JalanFinis } from './JalanFinis.tsx';
import { tanggal } from './Kerangka.tsx';

export function Terakhir({ kunci }: { kunci?: number }) {
  const { sesi, galat, ulang } = useJadwal(), [kini] = useState(Date.now()), [buka, setBuka] = useState(false), [rahasia] = useSetelan('tanpaSpoiler', false), [c, setC] = useState<SiaranCerita | null>(null), [salah, setSalah] = useState('');
  const race = useMemo(() => sesi?.filter((s) => raceUtama(s) && !s.batal && s.akhir < kini).sort((a, b) => a.mulai - b.mulai) ?? [], [sesi, kini]), x = kunci ? sesi?.find((s) => s.kunci === kunci) ?? null : sesi ? balapanTerakhir(sesi, kini) : null, i = race.findIndex((s) => s.kunci === x?.kunci), sebelum = race[i - 1], sesudah = i >= 0 ? race[i + 1] : undefined, tutup = rahasia && !buka;
  useEffect(() => { setC(null); setSalah(''); setBuka(false); }, [x?.kunci]);
  useEffect(() => { if (!x || tutup) return; let hidup = true; muatCerita(x.kunci).then((v) => { if (hidup) setC(v); }, (e) => { if (hidup) setSalah(String(e.message ?? e)); }); return () => { hidup = false; }; }, [x?.kunci, tutup]);
  if (galat) return <div className="luar-pesan"><h1>Kalender belum bisa diambil</h1><p>{WEB ? 'Periksa sambungan internetmu.' : 'Laptop perlu internet sekali untuk mengunduhnya dari OpenF1.'}</p><button className="tombol" onClick={ulang}>Coba lagi</button></div>;
  if (!x) return <p className="luar-pesan">{sesi ? 'Balapan ini tidak ada di kalender.' : 'Membuka kalender…'}</p>;
  if (tutup || salah || !c) return <div className="luar-pesan"><h1>{x.tempat}</h1><p>{tanggal.format(x.mulai)}</p>{salah ? <p>{salah}</p> : tutup ? <><p>Hasilnya disembunyikan karena mode tanpa spoiler menyala.</p><p className="luar-tombol"><button className="tombol" onClick={() => setBuka(true)}>Tampilkan hasil</button><a className="tombol" href={ke('replay', x.kunci)}>Putar ulang</a></p></> : <p role="status">{WEB ? 'Mengambil data balapan.' : 'Mengambil data balapan dari OpenF1. Pertama kali bisa sampai setengah menit.'}</p>}</div>;
  return <IsiSiaran value={c}><Laporan key={x.kunci} c={c} x={x} sebelum={sebelum} sesudah={sesudah} /></IsiSiaran>;
}

/** Jam cerita: meluncur ke saat yang diminta, lalu balapan berjalan terus dipercepat sampai babak berikutnya. */
function useJam(c: SiaranCerita, tuju: number, sampai: number, tahan: boolean) {
  const kini = useRef(tuju);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { kini.current = tuju; c.setel(tuju); return; }
    const dari = kini.current, t0 = performance.now(); let id = 0, lalu = t0;
    const f = (t: number) => { const u = Math.min(1, (t - t0) / 1100), dt = Math.min(100, t - lalu); lalu = t; kini.current = u < 1 ? dari + (tuju - dari) * (1 - 2 ** (-10 * u)) / (1 - 2 ** -10) : tahan ? kini.current : Math.min(sampai, kini.current + dt * 8); c.setel(kini.current); id = requestAnimationFrame(f); };
    id = requestAnimationFrame(f); return () => cancelAnimationFrame(id);
  }, [c, tuju, sampai, tahan]);
}

function Laporan({ c, x, sebelum, sesudah }: { c: SiaranCerita; x: SesiKalender; sebelum?: SesiKalender | undefined; sesudah?: SesiKalender | undefined }) {
  const h = c.laporan, menang = h.baris[0]!, hp = useLayar(HP), finis = c.babak.at(-1)?.waktu ?? c.jejak.akhir, [pilih, ubah] = useState(menang.nomor), [di, setDi] = useState(-1), [sapu, setSapu] = useState<number | null>(null), [pandangan, setP] = useState<Pandangan>({ jenis: 'seluruh' }), gulir = useRef<HTMLDivElement>(null);
  const awal = finis - 45_000, b = c.babak[di], tuju = sapu !== null ? c.linimasa.lap.find((l) => l.no === sapu)?.waktu ?? finis : b ? b.waktu : awal, sampai = b ? c.babak[di + 1]?.waktu ?? c.jejak.akhir : finis + 4000;
  useJam(c, tuju, sampai, sapu !== null);
  // Babak yang sedang berada di sepertiga atas bacaan yang menentukan waktunya.
  useEffect(() => { const g = gulir.current!, lihat = () => { const k = g.getBoundingClientRect(), y = k.top + k.height * 0.42; let n = -1; g.querySelectorAll<HTMLElement>('[data-babak]').forEach((e) => { const r = e.getBoundingClientRect(); if (r.top < y && r.bottom > k.top) n = Number(e.dataset.babak); }); setDi(n); }; g.addEventListener('scroll', lihat, { passive: true }); return () => g.removeEventListener('scroll', lihat); }, [c]);
  useEffect(() => { if (b?.mobil) ubah(b.mobil); else if (di < 0) ubah(menang.nomor); }, [di]);
  const tepi: Tepi = useMemo(() => (hp ? { atas: 24, kanan: 10, bawah: 24, kiri: 10 } : { atas: 40, kanan: 30, bawah: 50, kiri: 30 }), [hp]), isi = useMemo(() => ({ pilih, ubah }), [pilih]);
  const sorot = useMemo(() => new Sorot(), []), lap = b?.lap ?? null, P = penalti(c.sesi), kode = (m: string) => h.baris.find((y) => y.nomor === m)?.kode ?? m;
  const fakta: [string, ReactNode][] = []; const f = (n: string, v: ReactNode) => { fakta.push([n, v]); };
  if (h.pole) f('Pole', <><b>{h.pole.kode}</b>, finis P{h.pole.posisi}</>);
  if (h.tercepat) f('Lap tercepat', <><b>{h.tercepat.kode}</b> {tulisWaktu(h.tercepat.waktu)}, lap {h.tercepat.lap}</>);
  if (h.stop[0]) f('Pit stop tercepat', <><b>{h.stop[0].kode}</b> {h.stop[0].lama.toFixed(1)} detik di pit lane, lap {h.stop[0].lap}</>);
  if (h.naik) f('Naik paling jauh', <><b>{h.naik.kode}</b> {h.naik.tempat} posisi dari grid</>);
  f('Pemimpin berganti', h.gantiPemimpin ? <><b>{h.gantiPemimpin}</b> kali di garis finis</> : 'Tidak pernah');
  const dua = h.baris[1], g = dua && dua.gap.jenis === 'detik' ? dua.gap.nilai : null;
  return (
    <IsiPilihan value={isi}><IsiSorot value={sorot}>
      <div className="cerita-maket"><MaketCerita l={c.lintasan} tepi={tepi} pandangan={pandangan} ubah={setP} /><p className="maket-catatan" data-larang>{di < 0 && sapu === null ? 'Menuju finis' : `Lap ${sapu ?? lap ?? 1}`}. {hp ? 'Posisi taksiran' : 'Posisi di antara dua garis finis taksiran.'}</p>{pandangan.jenis !== 'seluruh' && <div className="maket-kendali" data-larang><button onClick={() => setP({ jenis: 'seluruh' })}>Lihat seluruhnya</button></div>}</div>
      <div className="cerita gulir" ref={gulir} data-gulir>
        <section className="cerita-buka"><h1>{x.tempat}</h1><p className="cerita-kapan">{tanggal.format(x.mulai)}</p><p className="cerita-menang">{menang.nama} menang{g !== null ? `, ${g.toFixed(g < 10 ? 3 : 1)} detik di depan ${dua!.nama}` : ''}.</p><JalanFinis h={h} />
          <ol className="podium">{h.baris.slice(0, 3).map((y) => <li key={y.nomor}><strong>{y.posisi}</strong><TandaTim nama={y.tim} warna={y.warna} tinggi={26} /><span><b>{y.nama}</b><small>{y.grid ? `Mulai P${y.grid}` : 'Mulai dari pit lane'}, {y.stop} stop</small></span></li>)}</ol>
          <dl className="fakta">{fakta.map(([n, v]) => <div key={n}><dt>{n}</dt><dd>{v}</dd></div>)}</dl></section>
        <section><h2>Jalannya balapan</h2><ol className="babak">{c.babak.map((y, i) => <li key={y.waktu + y.judul} data-babak={i} aria-current={i === di || undefined}><button onClick={() => { if (y.mobil) { ubah(y.mobil); setP({ jenis: 'ikuti', mobil: y.mobil }); } }} disabled={!y.mobil} title={y.mobil ? `Ikuti ${kode(y.mobil)}` : undefined}><span>{y.lap === null ? '' : `Lap ${y.lap}`}</span><b>{y.judul}</b><span>{y.isi}</span></button></li>)}</ol></section>
        <section><h2>Posisi tiap lap</h2><p className="redup">Sapu grafiknya, dan maket pindah ke lap itu.</p><PosisiLap c={c} sapu={setSapu} /></section>
        <section><h2>Strategi ban</h2><Strategi baris={c.akhir} /></section>
        <section className="cerita-dua"><div><h2>Waktu di pit lane</h2><ol className="stop">{h.stop.slice(0, 10).map((y) => <li key={`${y.mobil}${y.lap}`}><b>{y.kode}</b><span className="redup">Lap {y.lap}</span><span className="n">{y.lama.toFixed(1)}</span></li>)}</ol></div>
          <div><h2>Penalti</h2><ol className="cerita-penalti">{P.length ? P.map((y, i) => <li key={i}><b>{kode(y.mobil)}</b> {hukuman(y.hukuman).toLowerCase()}, {sebab(y.alasan)}, {saatRC(c.sesi, y).toLowerCase()}.</li>) : <li className="redup">Tidak ada penalti.</li>}</ol></div></section>
        <section><h2>Klasemen musim sesudahnya</h2><Musim banyak={10} /></section>
        <section><h2>Hasil lengkap</h2><Hasil c={c} />{h.baris.some((b) => b.digaris) && <p className="redup">Urutan resmi berbeda dari urutan di garis finis: {h.baris.filter((b) => b.digaris).map((b) => `${b.kode} menyentuh garis di P${b.digaris}`).join(', ')}.</p>}{!h.resmi && <p className="redup">Urutan saat menyentuh garis. Hasil resmi dari Jolpica belum tersedia.</p>}</section>
        <nav className="cerita-lanjut" aria-label="Balapan lain"><a className="tombol" href={ke('replay', x.kunci)}>Putar ulang balapan ini</a>{sebelum && <a href={ke('balapan', sebelum.kunci)}>Sebelumnya: <b data-judul>{sebelum.tempat}</b></a>}{sesudah && <a href={ke('balapan', sesudah.kunci)}>Berikutnya: <b data-judul>{sesudah.tempat}</b></a>}</nav>
      </div>
    </IsiSorot></IsiPilihan>
  );
}
function PosisiLap({ c, sapu }: { c: SiaranCerita; sapu: (x: number | null) => void }) {
  const { pilih } = usePilihan(), seri = useMemo(() => [...c.akhir].sort((a, b) => Number(a.nomor === pilih) - Number(b.nomor === pilih)).map((b): Seri => { const g = c.laporan.baris.find((y) => y.nomor === b.nomor)?.grid; return { kunci: b.kode, warna: b.warna, tebal: b.nomor === pilih, titik: [...(g ? [{ x: 0, y: g }] : []), ...(c.sesi.catatan[b.nomor]?.lap ?? []).flatMap((l) => (l.posisi ? [{ x: l.no, y: l.posisi, tanda: l.masukPit && b.nomor === pilih }] : []))] }; }), [c, pilih]);
  return <div className="cerita-grafik"><Garis nama="Posisi per lap, dimulai dari grid" seri={seri} y={[1, Math.max(2, c.akhir.length)]} namaX="Lap" tegak={[1, 5, 10, 15, 20].filter((v) => v <= c.akhir.length)} teksY={(v) => `P${v}`} sapu={sapu} /></div>;
}
function Hasil({ c }: { c: SiaranCerita }) {
  useSiaran(); const h = c.laporan, { pilih, ubah } = usePilihan(), poin = h.baris.some((b) => b.poin !== null);
  return <div className="hasil-gulir" data-gulir><table className="hasil"><thead><tr><th>Pos</th><th>Pembalap</th><th>Dari grid</th><th className="n">Jarak</th><th className="n">Stop</th><th className="n">Terbaik</th>{poin && <th className="n">Poin</th>}</tr></thead><tbody>{h.baris.map((b) => { const d = b.grid === null ? null : b.grid - b.posisi; return <tr key={b.nomor} data-pilih={b.nomor === pilih || undefined} onClick={() => ubah(b.nomor)}><td className="n">{b.posisi}</td><td><span className="hasil-nama"><TandaTim nama={b.tim} warna={b.warna} /><button onClick={() => ubah(b.nomor)}>{b.nama}</button></span></td><td>{d === null ? 'Pit lane' : d === 0 ? `P${b.grid}, tetap` : `P${b.grid}, ${d > 0 ? 'naik' : 'turun'} ${Math.abs(d)}`}</td><td className="n">{b.finis ? tulisGap(b.gap, 'Menang') : 'Tidak finis'}</td><td className="n">{b.stop}</td><td className="n">{b.terbaik === null ? '' : tulisWaktu(b.terbaik)}</td>{poin && <td className="n">{b.poin || ''}</td>}</tr>; })}</tbody></table></div>;
}
