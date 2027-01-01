import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { hitungTema, TEMA_BAWAAN, variabel } from '../../inti/tema.ts';
import { IsiPilihan, IsiSiaran } from './bersama/pakai.ts';
import { Tahan } from './bersama/Tahan.tsx';
import { ke, pergi, useRute } from './bersama/rute.ts';
import { sambungkanTema } from './bersama/pindah.ts';
import { IsiTema } from './bersama/tema.ts';
import { suasana } from './bersama/tulis.ts';
import { muatReplay } from './data/arsip.ts';
import { useFavorit } from './data/favorit.ts';
import { ikutiLive, type Kabar } from './data/live.ts';
import { dengarLiveWeb } from './data/live-web.ts';
import { WEB } from './data/web.ts';
import { jagaNyala } from './data/nyala.ts';
import { tulis, useSetelan } from './data/setelan.ts';
import { muatRekaman, type Siaran } from './data/siaran.ts';
import { Layar } from './layar/Layar.tsx';
import { Atur } from './luar/Atur.tsx';
import { Jadwal } from './luar/Jadwal.tsx';
import { Kenalan } from './luar/Kenalan.tsx';
import { Kerangka } from './luar/Kerangka.tsx';
import { KlasemenMusim } from './luar/KlasemenMusim.tsx';
import { Profil } from './luar/Profil.tsx';
import { Terakhir } from './luar/Terakhir.tsx';
import { HalamanWeb } from './web/HalamanWeb.tsx';

const kueri = new URLSearchParams(location.search), UJI = import.meta.env.DEV && !kueri.has('luar') && !location.hash;
/** Judul layar web yang tidak punya halaman jadi. */
const JUDUL: Record<string, string> = { terakhir: 'Race terakhir', balapan: 'Jalannya balapan', replay: 'Putar ulang', sirkuit: 'Sirkuit', musim: 'Grafik musim', pembalap: 'Profil pembalap', tim: 'Profil tim', atur: 'Lainnya' };
/** Sesudah selesai setengah jam, sesi live tidak lagi menjadi layar pembuka. */
const masihLive = (s: Siaran | null) => !!s && !(s.diam > 1800 && suasana(s.sesi).kunci === 'selesai') && s.diam < 6 * 3600;

export function Aplikasi() {
  const [tempat, nilai, tahun] = useRute(), [k, set] = useState<Kabar>({ siaran: null, server: true, f1: null }), [malam, setMalam] = useState(() => (kueri.has('malam') ? kueri.get('malam') !== '0' : (localStorage.getItem('malam') ?? String(matchMedia('(prefers-color-scheme: dark)').matches)) === 'true'));
  const [kunciTema] = useSetelan('tema', TEMA_BAWAAN), tema = useMemo(() => hitungTema(kueri.get('tema') ?? kunciTema, malam), [kunciTema, malam]);
  useLayoutEffect(() => { const e = document.documentElement; e.dataset.malam = String(malam); e.style.colorScheme = malam ? 'dark' : 'light'; for (const [k, v] of Object.entries(variabel(tema))) e.style.setProperty(k, v); document.querySelector('meta[name=theme-color]')?.setAttribute('content', tema.dasar); }, [tema]);
  // Sambungan ke laptop dibuka sekali untuk semua layar, jadi sesi yang baru dimulai langsung ketahuan di mana pun penonton berada.
  useEffect(() => (WEB ? dengarLiveWeb(set) : import.meta.env.DEV ? undefined : ikutiLive(set)), []);
  useEffect(() => { if (!WEB) void fetch(`${import.meta.env.BASE_URL}api/keadaan`).then((r) => r.json()).then((x: { hp: boolean }) => setLaptop(!x.hp)).catch(() => {}); }, []);
  const [nyala] = useSetelan('nyala', false); useEffect(() => { jagaNyala(nyala); }, [nyala]);
  useEffect(() => { if (WEB && JUDUL[tempat!]) document.title = `${JUDUL[tempat!]} | DeltaMetric`; }, [tempat]);
  const tukar = () => { localStorage.setItem('malam', String(!malam)); sambungkanTema(() => setMalam(!malam)); }, [kenal] = useSetelan('kenal', false), [laptop, setLaptop] = useState(!WEB), live = masihLive(k.siaran);
  let isi: ReactNode; const luar = (t: string, x: ReactNode) => <Kerangka tempat={t} live={live} aktif={k.aktif ?? null} malam={malam} tukar={tukar}>{x}</Kerangka>;
  if (UJI && !tempat) isi = <Putar key="uji" muat={() => muatRekaman(kueri.has('rekaman') ? { nama: kueri.get('rekaman')! } : { uji: kueri.get('uji') ?? '' })} menit={Number(kueri.get('menit') ?? 37)} malam={malam} tukar={tukar} />;
  else if (tempat === 'replay' && nilai) isi = <Putar key={`r${nilai}`} muat={() => muatReplay(Number(nilai))} malam={malam} tukar={tukar} />;
  else if (tempat === 'rekaman' && nilai) isi = <Putar key={`k${nilai}`} muat={() => muatRekaman({ nama: nilai })} malam={malam} tukar={tukar} />;
  else if (WEB && tempat === 'jadwal') isi = luar('jadwal', <HalamanWeb jalur="/jadwal" />);
  else if (WEB && tempat === 'klasemen') isi = luar('musim', <HalamanWeb jalur="/klasemen" hasil />);
  else if (WEB && tempat === 'hasil') isi = luar('terakhir', <HalamanWeb jalur={`/balapan/${nilai}/${tahun}`} hasil />);
  else if (tempat === 'jadwal' || tempat === 'sirkuit') isi = luar('jadwal', <Jadwal key={nilai ?? ''} {...(nilai ? { sirkuit: Number(nilai) } : {})} />);
  else if (tempat === 'musim') isi = luar('musim', <KlasemenMusim />);
  else if ((tempat === 'pembalap' || tempat === 'tim') && nilai) isi = luar('musim', <Profil key={`${tempat}${nilai}${tahun ?? ''}`} jenis={tempat} kunci={nilai} {...(tahun ? { tahun: Number(tahun) } : {})} />);
  else if (tempat === 'atur') isi = luar('atur', <Atur />);
  else if (tempat === 'balapan' && nilai) isi = luar('terakhir', <Terakhir kunci={Number(nilai)} />);
  else if (k.siaran && (tempat === 'live' || (!tempat && live))) isi = <Sesi key={WEB ? k.siaran.sesi.kunci : k.siaran.pemutar.mulai} siaran={k.siaran} kabar={k} malam={malam} tukar={tukar} />;
  else if (tempat === 'kenalan' || (!tempat && !kenal && !WEB)) isi = <Kenalan laptop={laptop} selesai={() => { tulis('kenal', true); if (tempat) pergi(ke('')); }} />;
  else if (WEB && tempat !== 'terakhir') isi = tempat === 'live' ? luar('live', <HalamanWeb jalur="/live" />) : luar('', <HalamanWeb jalur="/" />);
  else isi = luar('terakhir', <Terakhir />);
  return <IsiTema value={tema}><Tahan key={`${tempat}${nilai ?? ''}`} nama="Layar ini">{isi}</Tahan></IsiTema>;
}

/** Replay dan rekaman: dimuat dulu, lalu melewati layar yang sama dengan live. */
function Putar({ muat, menit = 0, malam, tukar }: { muat: () => Promise<Siaran>; menit?: number; malam: boolean; tukar: () => void }) {
  const [s, set] = useState<Siaran | null>(null), [galat, setGalat] = useState('');
  useEffect(() => { let hidup = true; muat().then((x) => { if (!hidup) return; x.lompat(x.pemutar.mulai + menit * 60_000); x.pemutar.kecepatan = Number(kueri.get('laju') ?? 1); set(x); }, (e) => { if (hidup) setGalat(String(e?.message ?? e)); }); return () => { hidup = false; }; }, []);
  if (galat) return <div className="tunggu"><p>Sesi tidak bisa dibuka. {galat}</p><p><a href={ke('jadwal')}>Pilih sesi lain</a></p></div>;
  return s ? <Sesi siaran={s} malam={malam} tukar={tukar} /> : <p className="tunggu" role="status">{WEB ? 'Membuka sesi.' : 'Membuka sesi. Yang belum pernah dibuka diunduh dulu dari OpenF1, sampai setengah menit.'}</p>;
}
function Sesi({ siaran, kabar, malam, tukar }: { siaran: Siaran; kabar?: Kabar; malam: boolean; tukar: () => void }) {
  const siap = useRef(false); if (!siap.current) { siap.current = true; siaran.maju(0); }
  const { ada: favorit } = useFavorit(), [pilih, ubah] = useState(() => kueri.get('pilih') ?? siaran.baris.find((b) => favorit.has(b.kode))?.nomor ?? localStorage.getItem('pilih') ?? '');
  useEffect(() => { const henti = siaran.mulai(); if (kueri.has('diam')) siaran.pemutar.berjalan = false; (window as unknown as { siaran: Siaran }).siaran = siaran; return henti; }, [siaran]);
  // Yang diikuti mungkin tidak turun, misalnya diganti pembalap cadangan di Practice.
  const di = siaran.baris.some((b) => b.nomor === pilih) ? pilih : siaran.baris[0]?.nomor ?? pilih, isi = useMemo(() => ({ pilih: di, ubah: (n: string) => { localStorage.setItem('pilih', n); ubah(n); } }), [di]);
  return <IsiSiaran value={siaran}><IsiPilihan value={isi}><Layar server={kabar?.server ?? true} f1={kabar?.f1 ?? null} malam={malam} tukar={tukar} /></IsiPilihan></IsiSiaran>;
}
