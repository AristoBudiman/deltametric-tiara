/** Lintasan beserta kendalinya: kamera, lensa, dan apa yang ditampilkan di atasnya. */
import { useContext, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { LAPISAN, type Lapisan, type NamaLapisan } from '../../../inti/lapisan.ts';
import { Sutradara } from '../../../inti/sutradara.ts';
import { pertarungan } from '../../../inti/cerita.ts';
import { jenisSesi } from '../../../inti/klasemen.ts';
import { SEKTOR } from '../../../inti/tema.ts';
import { HP, useLayar, usePilihan, useSiaran, useSorot, useTitik } from '../bersama/pakai.ts';
import { suasana } from '../bersama/tulis.ts';
import { useFavorit } from '../data/favorit.ts';
import { useLapisan } from '../data/lapisan.ts';
import { useSetelan } from '../data/setelan.ts';
import { ruang } from '../maket/bentuk3d.ts';
import type { Pandangan, Tepi } from '../maket/Kamera.tsx';
import { kendaliBaru } from '../maket/Lensa.tsx';
import { Maket, type Ruas } from '../maket/Maket.tsx';
import { bisaWebgl, Peta2D } from '../maket/Peta2D.tsx';
import { IsiKamera } from './kamera.ts';

const WEBGL = bisaWebgl(), WARNA_MINI: Record<number, string> = { 2048: SEKTOR.kuning, 2049: SEKTOR.hijau, 2051: SEKTOR.ungu };
function Nilai({ lapisan }: { lapisan: Lapisan }) { const S = useTitik(); return S === null ? 'Geser lensa ke lintasan' : lapisan.teks(S); }
export function PanelMaket() {
  const s = useSiaran(), hp = useLayar(HP), { pandangan, setP, penuh, setPenuh } = useContext(IsiKamera), { pilih } = usePilihan(), sorot = useSorot(), { ada: favorit } = useFavorit(), id = useId();
  const [asli, setAsli] = useState(false), [datar, setDatar] = useSetelan('peta2d', false), [nama, setNama] = useSetelan('peta-nama', true), [nomor, setNomor] = useSetelan('peta-tikungan', true), [mini, setMini] = useSetelan('peta-mini', true), [lensa, setLensa] = useState<NamaLapisan | null>(null), [lawan, setLawan] = useState(''), kendali = useRef(kendaliBaru());
  const r = useMemo(() => ruang(s.lintasan, asli), [s, asli]), b = s.baris.find((x) => x.nomor === pilih), kode = b?.kode, dua = datar || !WEBGL, L = useLapisan(dua ? null : lensa, lawan), balap = jenisSesi(s.sesi) === 'race', tikungan = !!s.lintasan.berkas.tikungan?.length;
  const tepi: Tepi = useMemo(() => (hp ? { atas: 30, kanan: 10, bawah: 58, kiri: 10 } : { atas: 40, kanan: 24, bawah: 62, kiri: 24 }), [hp]);
  // Pertarungan dan sutradara hanyalah cara memilih sasaran; kameranya tetap satu.
  const sutradara = useMemo(() => new Sutradara(), [s]), oto = pandangan.jenis === 'sutradara'; useEffect(() => (oto ? s.dengarKejadian((k) => sutradara.kejadian(k, s.sesi)) : undefined), [s, oto]);
  const tarung = pandangan.jenis === 'pertarungan' ? pertarungan(s.sesi, s.baris)?.belakang.nomor : undefined, lalu = useRef<string | undefined>(undefined); if (tarung) lalu.current = tarung;
  const bidik = oto ? sutradara.pilih(s.sesi, s.baris, s.jam, favorit) : null, nyata: Pandangan = bidik ?? (pandangan.jenis === 'pertarungan' ? (lalu.current ? { jenis: 'ikuti', mobil: lalu.current } : { jenis: 'seluruh' }) : pandangan), kunci = nyata.jenis === 'ikuti' ? nyata.mobil : nyata.jenis === 'titik' ? nyata.S : nyata.jenis, sasaran = useMemo(() => nyata, [nyata.jenis, kunci]);
  const ruas = useMemo((): Ruas[] | undefined => { if (!mini || !b || b.status !== 'lintasan') return undefined; const m = s.penaksir.mini, h: Ruas[] = []; let dari = 0; b.mini.forEach((x, i) => x.forEach((v, j) => { const sampai = m.letak(i, j); if (sampai === null) return; if (WARNA_MINI[v] && sampai - dari > 14) h.push({ dari, sampai, warna: WARNA_MINI[v]! }); dari = sampai; })); return h; }, [mini, b?.nomor, b?.status, b?.mini.flat().join()]);
  const pilihKamera = (p: Pandangan) => { setP(p); document.getElementById(id)?.hidePopover(); }, panah = (e: KeyboardEvent) => { if (!lensa || e.target !== e.currentTarget) return; const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 40 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -40 : 0; if (d) { e.preventDefault(); e.stopPropagation(); const k = kendali.current; k.kunci = ((k.kunci ?? k.S ?? 0) + d + r.l.panjang) % r.l.panjang; } else if (e.key === 'Enter' && sorot.titik !== null) sorot.terbang(sorot.titik); else if (e.key === 'Escape') setLensa(null); };
  const ket = dua ? (hp ? '' : 'Tampilan ringan. ') : '', keteranganTinggi = dua ? '' : asli || r.besarTegak === 1 ? 'Tinggi asli.' : `Tinggi dibesarkan ${r.besarTegak} kali.`;
  return <section className="maket" aria-label="Lintasan" tabIndex={lensa ? 0 : undefined} onKeyDown={panah} data-lensa={lensa ? true : undefined}>
    {dua ? <Peta2D tepi={tepi} nama={nama} tikungan={nomor} /> : <Maket r={r} tepi={tepi} pandangan={sasaran} ubahPandangan={setP} su={suasana(s.sesi).kunci} nama={nama && !lensa} tikungan={nomor} lensa={L} kendali={kendali} {...(ruas ? { mini: ruas } : {})} />}
    {!dua && lensa && <div className="lensa" data-larang>
      <div className="lensa-pilih" role="group" aria-label="Yang dibuka lensa">{(Object.keys(LAPISAN) as NamaLapisan[]).map((k) => <button key={k} aria-pressed={lensa === k} onClick={() => setLensa(k)}>{LAPISAN[k]}</button>)}</div>
      <p className="lensa-nilai" aria-live="off"><b>{L ? <Nilai lapisan={L.lapisan} /> : 'Belum ada datanya'}</b>{lensa === 'banding' && kode && L ? <label>{kode} dan <select value={L.lawan} onChange={(e) => setLawan(e.target.value)} aria-label="Pembanding">{s.baris.filter((x) => x.nomor !== pilih).map((x) => <option key={x.nomor} value={x.nomor}>{x.kode}</option>)}</select></label> : null}</p><p className="lensa-sumber">{L?.lapisan.sumber}</p></div>}
    <div className="maket-kendali" role="group" aria-label="Kamera" data-larang>
      <button aria-pressed={pandangan.jenis === 'seluruh'} onClick={() => setP({ jenis: 'seluruh' })} disabled={dua}>Seluruh</button>
      {kode && <button aria-pressed={pandangan.jenis === 'ikuti'} onClick={() => setP({ jenis: 'ikuti', mobil: pilih })} disabled={dua}>Ikuti {kode}</button>}
      <button aria-pressed={!!lensa && !dua} disabled={dua} onClick={() => setLensa(lensa ? null : 'kecepatan')}>Lensa</button>
      <button aria-pressed={penuh} onClick={() => setPenuh(!penuh)}>{penuh ? 'Kecilkan' : 'Perbesar'}</button>
      <button popoverTarget={id} aria-label="Kamera lain dan isi peta">{hp ? 'Lain' : oto ? 'Sutradara' : pandangan.jenis === 'pertarungan' ? 'Pertarungan' : 'Lainnya'}</button>
    </div>
    <div id={id} popover="auto" className="lembar peta-pilih"><h2>Kamera</h2>
      <ul><li><button aria-pressed={pandangan.jenis === 'pertarungan'} disabled={!balap || dua} onClick={() => pilihKamera({ jenis: 'pertarungan' })}><b>Pertarungan terdekat</b><span>{balap ? 'Mengikuti dua mobil yang paling ketat' : 'Hanya saat balapan dan Sprint'}</span></button></li>
        <li><button aria-pressed={oto} disabled={dua} onClick={() => pilihKamera({ jenis: 'sutradara' })}><b>Sutradara otomatis</b><span>Berpindah sendiri ke yang paling menarik. Geser peta untuk mengambil alih</span></button></li></ul>
      <h2>Di peta</h2>{([['Nama semua pembalap', nama, setNama, false], ['Nomor tikungan', nomor, setNomor, !tikungan], [`Mini-sektor ${kode ?? 'pembalap terpilih'}`, mini, setMini, dua], ['Tinggi menurut skala asli', asli, setAsli, dua], ['Peta dua dimensi, lebih hemat baterai', dua, setDatar, !WEBGL]] as const).map(([n, x, set, mati]) => <label key={n} className="pilihan"><input type="checkbox" checked={x} disabled={mati} onChange={(e) => set(e.target.checked)} /><span>{n}</span></label>)}
      {!tikungan && <p className="redup">Letak tikungan di sirkuit ini belum diketahui.</p>}{!WEBGL && <p className="redup">Perangkat ini tidak bisa menggambar maket 3D.</p>}</div>
    <p className="maket-catatan" data-larang>{oto ? <b>{sutradara.alasan}. </b> : null}{hp ? (s.gps ? 'Posisi GPS' : 'Posisi taksiran') : `${ket}${s.gps ? 'Posisi mobil dari GPS.' : s.live || s.jejakGagal || !location.hash.startsWith('#/replay') ? 'Posisi mobil taksiran.' : 'Posisi mobil taksiran, GPS sedang diambil.'} ${keteranganTinggi}`}</p>
  </section>;
}
