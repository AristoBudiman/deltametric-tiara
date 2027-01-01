/** Kerangka di luar sesi: jalan ke semua tempat, dan hitung mundur ke sesi berikutnya. */
import { PintuDukung, Tanda, TandaNama } from '../bersama/Merek.tsx';
import { useEffect, useState, type ReactNode } from 'react';
import { lamaTeks, sesiBerikut, sesiSekitar, type SesiKalender } from '../../../inti/jadwal.ts';
import { HP, useLayar } from '../bersama/pakai.ts';
import { ke } from '../bersama/rute.ts';
import { tanggalWib } from '../../../inti/halaman.ts';
import { useJadwal } from '../data/arsip.ts';
import { halamanAwal } from '../web/awal.ts';
import { RELAY, UNDUH, WEB } from '../data/web.ts';

export const TEMPAT = [['terakhir', 'Race terakhir'], ['jadwal', 'Jadwal'], ['musim', 'Klasemen'], ['atur', 'Lainnya']] as const;
export const jamLokal = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
export const tanggal = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
export const namaSesi = (s: SesiKalender) => (s.jenis === 'Race' || s.jenis === 'Qualifying' ? s.nama : s.nama.replace(/^Day (\d)$/, 'Tes hari $1'));

export function Mundur({ sesi }: { sesi: SesiKalender[] | null }) {
  const [kini, set] = useState(Date.now()), b = sesi ? sesiBerikut(sesi.filter((s) => !s.batal), kini) : null, jalan = sesi?.find((s) => !s.batal && s.mulai <= kini && s.akhir > kini);
  useEffect(() => { const i = setInterval(() => set(Date.now()), 1000); return () => clearInterval(i); }, []);
  const x = jalan ?? b; if (!x) return null;
  return <a className="mundur" href={ke('sirkuit', x.sirkuit)}><b><span data-judul>{x.tempat}</span>, {namaSesi(x)}</b><span>{jalan ? 'sedang berlangsung' : `${lamaTeks(x.mulai - kini)} lagi`}</span></a>;
}
/** Saat sesi berlangsung tetapi live tidak ada, katakan apa adanya dan tunjukkan jalan lain. */
function KabarLive({ sesi, aktif }: { sesi: SesiKalender[] | null; aktif: boolean | null }) {
  if (!sesi || !sesiSekitar(sesi.filter((s) => !s.batal), Date.now(), 0, 0)) return null;
  return <p className="kabar-live" role="status">{!RELAY || aktif === false ? 'Live di versi web sedang dimatikan.' : 'Live belum bisa disambungkan, dan dicoba lagi sendiri.'} Klasemen dan putar ulang tetap bisa dibuka. Live lengkap ada di <a href={UNDUH} target="_blank" rel="noreferrer">aplikasi Windows</a>.</p>;
}
/** Sesudah aplikasinya jalan, kepalanya menghitung mundur. Di halaman jadi, yang tertulis harinya. */
const MundurDiam = ({ x }: { x: SesiKalender | null }) => (x ? <a className="mundur" href={ke('sirkuit', x.sirkuit)}><b><span data-judul>{x.tempat}</span>, {namaSesi(x)}</b><span>{tanggalWib(x.mulai)}</span></a> : null);
/** Rangka layar luar tanpa data. `hp` null berarti halaman jadi: dua letak navigasi ikut ditulis, dan CSS memilih yang cocok. */
export function Bingkai({ hp, tempat, live, berikut = null, mundur, kabar, malam = false, tukar, children }: { hp: boolean | null; tempat: string; live: boolean; berikut?: SesiKalender | null; mundur?: ReactNode; kabar?: ReactNode; malam?: boolean; tukar?: () => void; children: ReactNode }) {
  const nav = (bawah: boolean) => <nav className={bawah ? 'tab' : 'luar-nav'} aria-label="Tempat">{live && <a href={ke('live')} className="nav-live">Live</a>}{TEMPAT.map(([k, n]) => <a key={k} href={ke(k)} aria-current={tempat === k ? 'page' : undefined}>{n}</a>)}</nav>;
  const tanda = hp ? <Tanda /> : <TandaNama />;
  return <main className={`layar luar ${hp ? 'hp' : 'pc'}`}><header className="kepala luar-kepala">{WEB ? <a className="ke-depan" href="/" aria-label="Halaman depan">{tanda}</a> : tanda}{!hp && nav(false)}{mundur ?? <MundurDiam x={berikut} />}<PintuDukung /><button className="tombol" onClick={tukar} aria-pressed={malam}>Malam</button></header>{kabar}<div className="luar-isi">{children}</div>{hp !== false && nav(true)}</main>;
}
export function Kerangka({ tempat, live, aktif = null, malam, tukar, children }: { tempat: string; aktif?: boolean | null; /** Ada sesi yang sedang diikuti. */ live: boolean; malam: boolean; tukar: () => void; children: ReactNode }) {
  const hp = useLayar(HP), { sesi } = useJadwal(), awal = WEB ? halamanAwal()?.berikut ?? null : null;
  return <Bingkai hp={hp} tempat={tempat} live={live} malam={malam} tukar={tukar} mundur={<Mundur sesi={sesi ?? (awal ? [awal] : null)} />} kabar={WEB && !live ? <KabarLive sesi={sesi} aktif={aktif} /> : null}>{children}</Bingkai>;
}
