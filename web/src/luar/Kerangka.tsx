/** Kerangka di luar sesi: jalan ke semua tempat, dan hitung mundur ke sesi berikutnya. */
import { Tanda, TandaNama } from '../bersama/Merek.tsx';
import { useEffect, useState, type ReactNode } from 'react';
import { lamaTeks, sesiBerikut, type SesiKalender } from '../../../inti/jadwal.ts';
import { HP, useLayar } from '../bersama/pakai.ts';
import { ke } from '../bersama/rute.ts';
import { useJadwal } from '../data/arsip.ts';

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
export function Kerangka({ tempat, live, malam, tukar, children }: { tempat: string; /** Ada sesi yang sedang diikuti. */ live: boolean; malam: boolean; tukar: () => void; children: ReactNode }) {
  const hp = useLayar(HP), { sesi } = useJadwal();
  const nav = <nav className={hp ? 'tab' : 'luar-nav'} aria-label="Tempat">{live && <a href={ke('live')} className="nav-live">Live</a>}{TEMPAT.map(([k, n]) => <a key={k} href={ke(k)} aria-current={tempat === k ? 'page' : undefined}>{n}</a>)}</nav>;
  return <main className={`layar luar ${hp ? 'hp' : 'pc'}`}><header className="kepala luar-kepala">{hp ? <Tanda /> : <><TandaNama />{nav}</>}<Mundur sesi={sesi} /><button className="tombol" onClick={tukar} aria-pressed={malam}>Malam</button></header><div className="luar-isi">{children}</div>{hp && nav}</main>;
}
