/**
 * Kerangka semua sesi. PC: ubin yang bisa diatur penonton. HP: maket di atas, tab di bawah.
 * Yang berganti menurut sesi adalah isi tiap panel dan susunannya; cara membacanya tetap sama.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { daftarPanel, PANEL, tambah, type Panel, type Simpul } from '../../../inti/susunan.ts';
import { HP, IsiSorot, Sorot, useLayar, usePilihan, useSiaran } from '../bersama/pakai.ts';
import { Tahan } from '../bersama/Tahan.tsx';
import { suasana } from '../bersama/tulis.ts';
import { NAMA_KELOMPOK, useSusunan } from '../data/susunan.ts';
import type { Pandangan } from '../maket/Kamera.tsx';
import { Grafik } from '../panel/Grafik.tsx';
import { Jalan } from '../panel/Jalan.tsx';
import { Kartu } from '../panel/Kartu.tsx';
import { Klasemen } from '../panel/Klasemen.tsx';
import { ISI } from '../susunan/isi.tsx';
import { IsiKamera } from '../susunan/kamera.ts';
import { PanelMaket } from '../susunan/PanelMaket.tsx';
import { AturHp, PilihSusunan } from '../susunan/Pilih.tsx';
import { Ubin } from '../susunan/Ubin.tsx';
import { Kemudi } from './Kemudi.tsx';
import { Kepala, type Sambungan } from './Kepala.tsx';
import { Pemberitahuan } from './Pemberitahuan.tsx';

const TAB: Partial<Record<Panel, string>> = { musim: 'Musim', lembar: 'Lembar', strategi: 'Ban', putaran: 'Putaran', posisi: 'Posisi', telemetri: 'Telemetri', sektor: 'Sektor', pit: 'Pit', stint: 'Stint', riwayat: 'Lap', terbang: 'Lap cepat', mobil: 'Mobil' };
export function Layar({ malam, tukar, server, f1 }: { malam: boolean; tukar: () => void } & Sambungan) {
  const s = useSiaran(), hp = useLayar(HP), besar = useLayar('(min-width: 1700px) and (min-height: 900px)'), { pilih } = usePilihan(), u = useSusunan(s.sesi, hp ? 'hp' : 'pc', besar);
  const [pandangan, setP] = useState<Pandangan>({ jenis: 'seluruh' }), [tab, setTab] = useState<Panel | null>(null), [penuh, setPenuh] = useState(false), [atur, setAtur] = useState(false), [riwayat, setRiwayat] = useState<Simpul[]>([]);
  const sorot = useMemo(() => new Sorot((S) => setP({ jenis: 'titik', S })), []), kode = s.baris.find((b) => b.nomor === pilih)?.kode, kamera = useMemo(() => ({ pandangan, setP, penuh, setPenuh }), [pandangan, penuh]);
  const ubahPc = (pc: Simpul) => { setRiwayat([...riwayat.slice(-30), u.pc]); u.ubah({ pc }); }, belum = u.tersedia.filter((p) => !daftarPanel(u.pc).includes(p));
  let isi: ReactNode;
  if (hp) {
    const kini = tab && u.hp.includes(tab) ? tab : u.hp[0]!, luas = kini === 'maket' || penuh;
    isi = atur ? <AturHp u={u} selesai={() => setAtur(false)} /> : <><Tahan nama="Lintasan"><PanelMaket /></Tahan>{!luas && <div className="gulir" data-gulir key={kini}><Tahan nama={PANEL[kini]}>{kini === 'klasemen' ? <HpKlasemen /> : kini === 'kartu' ? <><Kartu />{!u.hp.includes('grafik') && <Grafik />}</> : kini === 'musim' || kini === 'kabar' || kini === 'strategi' || kini === 'jalan' ? ISI[kini]() : <div className="hp-panel" data-panel={kini}>{ISI[kini]()}</div>}</Tahan></div>}
      <nav className="tab" aria-label="Isi layar">{u.hp.map((p) => <button key={p} aria-current={kini === p || undefined} onClick={() => { setTab(p); setPenuh(false); }}>{p === 'kartu' ? kode ?? 'Pembalap' : TAB[p] ?? PANEL[p]}</button>)}</nav></>;
    if (!atur) isi = <div className="isi" data-luas={luas || undefined}>{isi}</div>; else isi = <div className="isi isi-atur">{isi}</div>;
  } else isi = <div className="isi"><Ubin pohon={u.pc} atur={atur} ubah={ubahPc} tersedia={u.tersedia} penuh={penuh} /></div>;
  const susunan = <PilihSusunan u={u} hp={hp} atur={() => { setPenuh(false); setRiwayat([]); setAtur(true); }} />;
  return <IsiSorot value={sorot}><IsiKamera value={kamera}><main className={`layar ${hp ? 'hp' : 'pc'}`} data-suasana={suasana(s.sesi).kunci}><Kepala malam={malam} tukar={tukar} hp={hp} server={server} f1={f1} susunan={susunan} />
    {atur && !hp && <div className="atur-pita" role="toolbar" aria-label="Mengatur susunan"><b>Mengatur susunan {NAMA_KELOMPOK[u.kelompok]}</b><span>Seret kepala panel untuk memindahkan, seret pembatas untuk mengubah ukuran.</span>
      <select aria-label="Tambah panel" value="" disabled={!belum.length} onChange={(e) => ubahPc(tambah(u.pc, e.target.value as Panel, innerWidth, innerHeight))}><option value="" disabled>Tambah panel</option>{belum.map((p) => <option key={p} value={p}>{PANEL[p]}</option>)}</select>
      <button className="tombol" disabled={!riwayat.length} onClick={() => { u.ubah({ pc: riwayat.at(-1)! }); setRiwayat(riwayat.slice(0, -1)); }}>Urungkan</button><button className="tombol" disabled={!u.berubah} onClick={() => { u.kembalikan(); setRiwayat([]); }}>Kembalikan semula</button><button className="tombol" aria-pressed onClick={() => setAtur(false)}>Selesai</button></div>}
    {isi}{!s.live && !(hp && atur) && <Kemudi />}<Pemberitahuan /></main></IsiKamera></IsiSorot>;
}
function HpKlasemen() {
  const [bentuk, set] = useState<'daftar' | 'jalan' | 'ban'>('daftar'), balap = !!useSiaran().sesi.topik.LapCount;
  const alat = balap ? <div className="pilah" role="group" aria-label="Bentuk klasemen">{([['daftar', 'Daftar'], ['jalan', 'Jalan'], ['ban', 'Strategi ban']] as const).map(([k, n]) => <button key={k} aria-pressed={bentuk === k} onClick={() => set(k)}>{n}</button>)}</div> : undefined;
  return bentuk === 'jalan' && balap ? <div className="hp-jalan"><div className="kl-alat">{alat}</div><Jalan /></div> : <Klasemen ukuran="hp" tinggi={44} tumbuh={<Kartu ringkas />} alat={alat} stint={bentuk === 'ban'} />;
}
