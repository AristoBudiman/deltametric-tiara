/** Kerangka di luar sesi: jalan ke semua tempat, dan hitung mundur ke sesi berikutnya. */
import { PintuDukung, Tanda, TandaNama } from '../bersama/Merek.tsx';
import { useEffect, useState, type ReactNode } from 'react';
import { lamaTeks, sesiBerikut, sesiSekitar, type SesiKalender } from '../../../inti/jadwal.ts';
import { HP, useLayar } from '../bersama/pakai.ts';
import { ke } from '../bersama/rute.ts';
import { useJadwal } from '../data/arsip.ts';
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
export function Kerangka({ tempat, live, aktif = null, malam, tukar, children }: { tempat: string; aktif?: boolean | null; /** Ada sesi yang sedang diikuti. */ live: boolean; malam: boolean; tukar: () => void; children: ReactNode }) {
  const hp = useLayar(HP), { sesi } = useJadwal();
  const nav = <nav className={hp ? 'tab' : 'luar-nav'} aria-label="Tempat">{live && <a href={ke('live')} className="nav-live">Live</a>}{TEMPAT.map(([k, n]) => <a key={k} href={ke(k)} aria-current={tempat === k ? 'page' : undefined}>{n}</a>)}</nav>;
  return <main className={`layar luar ${hp ? 'hp' : 'pc'}`}><header className="kepala luar-kepala">{hp ? <Tanda /> : <><TandaNama />{nav}</>}<Mundur sesi={sesi} /><PintuDukung /><button className="tombol" onClick={tukar} aria-pressed={malam}>Malam</button></header>{WEB && !live && <KabarLive sesi={sesi} aktif={aktif} />}<div className="luar-isi">{children}</div>{hp && nav}</main>;
}
