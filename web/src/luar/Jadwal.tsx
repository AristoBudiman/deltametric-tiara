/** Kalender semusim dalam jam lokal, dan sirkuitnya sebagai maket. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { pekan, raceUtama, sesiBerikut, type Pekan } from '../../../inti/jadwal.ts';
import { elevasi } from '../../../inti/elevasi.ts';
import { Lintasan, type BerkasSirkuit } from '../../../inti/lintasan.ts';
import { sambungkan } from '../bersama/pindah.ts';
import { ke } from '../bersama/rute.ts';
import { useJadwal } from '../data/arsip.ts';
import { usePrakiraan } from '../data/prakiraan.ts';
import { muatSirkuit } from '../data/siaran.ts';
import { Hujan } from '../panel/Cuaca.tsx';
import { jamLokal, namaSesi } from './Kerangka.tsx';
import { MaketDiam } from '../maket/malas.tsx';
import { daftarReplay, UNDUH, WEB } from '../data/web.ts';

const hari = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' });
export function Jadwal({ sirkuit }: { sirkuit?: number }) {
  const { sesi, galat, ulang } = useJadwal(), kini = Date.now(), berikut = useMemo(() => (sesi ? sesiBerikut(sesi.filter((s) => !s.batal), kini) : null), [sesi]), [tahun, setTahun] = useState<number | null>(null);
  const T = tahun ?? (berikut ? new Date(berikut.mulai).getFullYear() : new Date().getFullYear()), semua = useMemo(() => pekan(sesi?.filter((s) => new Date(s.mulai).getFullYear() === T) ?? []), [sesi, T]), ada = [...new Set(sesi?.map((s) => new Date(s.mulai).getFullYear()) ?? [])];
  const [pilih, setPilih] = useState<number | null>(null), p = semua.find((x) => x.pertemuan === pilih) ?? semua.find((x) => x.sirkuit === sirkuit && x.sesi.at(-1)!.akhir > kini) ?? semua.find((x) => x.sirkuit === sirkuit) ?? semua.find((x) => x.sesi.some((s) => s.kunci === berikut?.kunci)) ?? semua.at(-1);
  // Prakiraan hanya sampai tujuh hari ke depan.
  const dekat = p?.sesi.filter((s) => !s.batal && s.akhir > kini && s.mulai < kini + 7 * 86_400_000) ?? [], ramal = usePrakiraan(dekat.length ? p!.sirkuit : null);
  const [adaReplay, setAda] = useState<Set<number> | null>(null); useEffect(() => { void daftarReplay().then((d) => { if (d) setAda(new Set(d.replay)); }); }, []);
  if (galat) return <div className="luar-pesan"><h1>Kalender belum bisa diambil</h1><p>{WEB ? 'Periksa sambungan internetmu.' : 'Laptop perlu internet sekali untuk mengunduhnya dari OpenF1.'}</p><button className="tombol" onClick={ulang}>Coba lagi</button></div>;
  if (!sesi || !p) return <p className="luar-pesan">Membuka kalender…</p>;
  return <><MaketSirkuit kunci={p.sirkuit} /><div className="cerita gulir" data-gulir><section className="cerita-buka"><h1>{p.tempat}</h1><p className="cerita-kapan">{p.batal ? 'Dibatalkan' : `${hari.format(p.sesi[0]!.mulai)} sampai ${hari.format(p.sesi.at(-1)!.akhir)}`}</p><AngkaSirkuit kunci={p.sirkuit} nama={p.namaSirkuit} />
    <ol className="sesi">{p.sesi.map((s) => <li key={s.kunci} data-lewat={s.akhir < kini || undefined}><b>{namaSesi(s)}</b><span>{s.batal ? 'Dibatalkan' : jamLokal.format(s.mulai)}</span>{!s.batal && s.akhir < kini ? <span className="sesi-aksi">{adaReplay && !adaReplay.has(s.kunci) ? <a href={UNDUH} target="_blank" rel="noreferrer">Di aplikasi Windows</a> : <>{raceUtama(s) && <a href={ke('balapan', s.kunci)}>Hasil</a>}<a href={ke('replay', s.kunci)}>Putar ulang</a></>}</span> : ramal && dekat.includes(s) ? <Hujan p={ramal.jam} dari={s.mulai} basi={ramal.basi} banyak={Math.max(2, Math.ceil((s.akhir - s.mulai) / 3_600_000))} /> : <span />}</li>)}</ol></section>
    <section><div className="kalender-kepala"><h2>Kalender</h2><div className="pilah" role="group" aria-label="Musim">{ada.map((x) => <button key={x} aria-pressed={x === T} onClick={() => { setTahun(x); setPilih(null); }}>{x}</button>)}</div></div>
      <ol className="kalender">{semua.map((x) => <Baris key={x.pertemuan} x={x} kini={kini} pilih={x === p} buka={(e) => { sambungkan(e, () => { setPilih(x.pertemuan); document.querySelector('.cerita')?.scrollTo({ top: 0 }); }); }} />)}</ol></section></div></>;
}
function Baris({ x, kini, pilih, buka }: { x: Pekan; kini: number; pilih: boolean; buka: (e: Element) => void }) {
  return <li><button aria-pressed={pilih} data-lewat={x.sesi.at(-1)!.akhir < kini || undefined} onClick={(e) => buka(e.currentTarget)}><span>{hari.format(x.sesi.at(-1)!.mulai)}</span><b data-judul>{x.tempat}</b><span className="redup">{x.batal ? 'Dibatalkan' : x.tes ? 'Tes' : x.sprint ? 'Dengan Sprint' : ''}</span></button></li>;
}
function useSirkuit(kunci: number) { const [b, set] = useState<BerkasSirkuit | null | undefined>(undefined); useEffect(() => { let hidup = true; muatSirkuit(kunci, '').then((x) => { if (hidup) set(x); }, () => { if (hidup) set(null); }); return () => { hidup = false; }; }, [kunci]); return b; }
export function MaketSirkuit({ kunci }: { kunci: number }) { const b = useSirkuit(kunci), baru = useMemo(() => (b ? new Lintasan(b) : null), [b]), lalu = useRef<Lintasan | null>(null); if (baru) lalu.current = baru; /* Selagi yang baru dimuat, yang lama tetap berdiri; darinya yang baru tumbuh. */ const l = b === null ? null : baru ?? lalu.current; return <div className="cerita-maket">{l ? <MaketDiam l={l} /> : b === null && <p className="luar-pesan">Bentuk sirkuit ini belum ada. Ia dibuat dari GPS sesudah sesi pertama di sana.</p>}</div>; }
function AngkaSirkuit({ kunci, nama }: { kunci: number; nama: string }) {
  const b = useSirkuit(kunci), a = useMemo(() => { if (!b) return null; const l = new Lintasan(b); return { l, e: elevasi(l) }; }, [b]); if (!a) return <p>{nama}</p>;
  const { e, l } = a, d: [string, string][] = [['Panjang garis mobil', `${(l.panjang / 1000).toFixed(2)} km`]]; if (e.ada) d.push(['Beda tinggi', `${Math.round(e.beda)} m`], ['Tanjakan tercuram', `${e.tanjakan.persen.toFixed(1)}%`], ['Turunan tercuram', `${Math.abs(e.turunan.persen).toFixed(1)}%`]);
  return <>{nama !== b!.tempat && nama !== b!.nama ? <p>{nama}</p> : null}<dl className="fakta">{d.map(([n, v]) => <div key={n}><dt>{n}</dt><dd><b>{v}</b></dd></div>)}</dl><p className="redup">{b!.sumber.keterangan}</p></>;
}
