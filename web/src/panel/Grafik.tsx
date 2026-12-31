/** Satu tempat untuk semua grafik: jejak gap, posisi, waktu lap, dan profil elevasi. */
import { useMemo, useState } from 'react';
import { gapPerLap } from '../../../inti/hitungan.ts';
import { jenisSesi } from '../../../inti/klasemen.ts';
import { PANEL } from '../../../inti/susunan.ts';
import { tulisWaktu } from '../../../inti/waktu.ts';
import { usePilihan, useSiaran } from '../bersama/pakai.ts';
import type { Siaran } from '../data/siaran.ts';
import { Elevasi } from './Elevasi.tsx';
import { Garis, type Seri } from './Garis.tsx';
import { Telemetri } from './Telemetri.tsx';

type Isi = 'jejak' | 'lap' | 'posisi' | 'elevasi' | 'telemetri';
const kelipatan = (a: number, b: number, banyak: number) => { const d = Math.abs(b - a) / banyak, l = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((x) => x >= d) ?? 100, r: number[] = []; for (let v = Math.ceil(Math.min(a, b) / l) * l; v <= Math.max(a, b) + 1e-9; v += l) r.push(Number(v.toFixed(3))); return r; };

export function Grafik({ hanya }: { /** Satu grafik saja, tanpa pilihan. */ hanya?: Isi }) {
  const s = useSiaran(), { pilih } = usePilihan(), balap = jenisSesi(s.sesi) === 'race', [minta, pilihIsi] = useState<Isi | null>(null), isi = hanya ?? (minta && (minta === 'telemetri' ? !!s.telemetri : balap || minta === 'lap' || minta === 'elevasi') ? minta : balap ? 'jejak' : 'lap');
  const TAB: [Isi, string][] = balap ? [['jejak', 'Jejak gap'], ['posisi', 'Posisi'], ['lap', 'Waktu lap'], ['elevasi', 'Elevasi']] : [['lap', 'Waktu lap'], ['elevasi', 'Elevasi']]; if (s.telemetri) TAB.push(['telemetri', 'Telemetri']);
  return <section className="grafik" aria-label="Grafik">{hanya ? <h2>{PANEL[hanya]}</h2> : <div className="pilah" role="group" aria-label="Isi grafik">{TAB.map(([k, n]) => <button key={k} aria-pressed={isi === k} onClick={() => pilihIsi(k)}>{n}</button>)}</div>}{isi === 'telemetri' ? (s.telemetri ? <Telemetri /> : <p className="redup">{s.live ? 'F1 tidak memberi telemetri live tanpa langganan. Tersedia di replay sesudah sesi selesai.' : s.jejakGagal ? 'Telemetri sesi ini tidak bisa diambil.' : 'Telemetri sedang diambil, atau tidak ada untuk rekaman ini.'}</p>) : isi === 'elevasi' ? <Elevasi /> : isi === 'posisi' ? <Posisi s={s} pilih={pilih} /> : isi === 'lap' ? <WaktuLap s={s} pilih={pilih} /> : <Jejak s={s} pilih={pilih} />}</section>;
}
/** Berubah hanya saat ada lap baru, bukan empat kali sedetik. */
const kunciLap = (s: Siaran) => Object.values(s.sesi.catatan).reduce((a, c) => a + c.lap.length, 0);
const tetangga = (s: Siaran, pilih: string, n: number) => { const i = s.baris.findIndex((b) => b.nomor === pilih); return i < 0 ? s.baris.slice(0, n * 2 + 1) : s.baris.slice(Math.max(0, i - n), i + n + 1); };

/** Jarak dua mobil di depan dan di belakang terhadap pembalap terpilih, lap demi lap. Garis tengah adalah ia sendiri. */
function Jejak({ s, pilih }: { s: Siaran; pilih: string }) {
  const k = kunciLap(s), urut = tetangga(s, pilih, 2).map((b) => b.nomor).join(), g = useMemo(() => {
    const semua = gapPerLap(s.sesi), saya = new Map(semua.get(pilih)?.map((x) => [x.lap, x])), akhir = Math.max(0, ...saya.keys()), dari = Math.max(1, akhir - 15), seri: Seri[] = [];
    for (const n of urut.split(',')) { if (n === pilih) continue; const b = s.baris.find((x) => x.nomor === n); if (!b) continue; seri.push({ kunci: b.kode, warna: b.warna, titik: (semua.get(n) ?? []).flatMap((x) => { const a = saya.get(x.lap); return a && x.lap >= dari ? [{ x: x.lap, y: x.gap - a.gap, tanda: x.masukPit }] : []; }) }); }
    // Skalanya mengikuti keadaan sekarang; pit stop beberapa lap lalu boleh keluar dari bingkai.
    const kini = Math.max(3, ...seri.map((x) => Math.abs(x.titik.at(-1)?.y ?? 0))) * 1.4;
    for (const x of seri) x.titik = x.titik.filter((p) => Math.abs(p.y) <= kini * 1.02);
    return { seri: seri.filter((x) => x.titik.length > 1), y: [-kini, kini] as [number, number], box: [...saya.values()].filter((x) => x.masukPit && x.lap >= dari).map((x) => x.lap) };
  }, [s, pilih, urut, k]), saya = s.baris.find((b) => b.nomor === pilih);
  return <Garis nama={`Jarak ke ${saya?.kode ?? 'pembalap terpilih'} per lap`} seri={g.seri} y={g.y} namaX="Lap" acuan={{ y: 0, teks: saya?.kode ?? '' }} tegak={kelipatan(g.y[0], g.y[1], 4).filter((v) => v)} teksY={(v) => (v === 0 ? '0' : `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(Number.isInteger(v) ? 0 : 1)}`)} />;
}
function Posisi({ s, pilih }: { s: Siaran; pilih: string }) {
  const k = kunciLap(s), seri = useMemo(() => [...s.baris].sort((a, b) => Number(a.nomor === pilih) - Number(b.nomor === pilih)).map((b): Seri => ({ kunci: b.kode, warna: b.warna, tebal: b.nomor === pilih, titik: (s.sesi.catatan[b.nomor]?.lap ?? []).flatMap((l) => (l.posisi ? [{ x: l.no, y: l.posisi, tanda: l.masukPit && b.nomor === pilih }] : [])) })), [s, pilih, k]);
  return <Garis nama="Posisi per lap" seri={seri} y={[1, Math.max(2, s.baris.length)]} namaX="Lap" tegak={[1, 5, 10, 15, 20].filter((v) => v <= s.baris.length)} teksY={(v) => `P${v}`} />;
}
function WaktuLap({ s, pilih }: { s: Siaran; pilih: string }) {
  const [wajar, setWajar] = useState(true), [tambahan, setTambahan] = useState<string[]>([]), k = kunciLap(s), dekat = tetangga(s, pilih, 1).map((b) => b.nomor), urut = (tambahan.length ? [pilih, ...tambahan.filter((m) => m !== pilih)] : dekat).join(), kode = (m: string) => s.baris.find((b) => b.nomor === m)?.kode ?? m, g = useMemo(() => {
    const seri = urut.split(',').flatMap((n): Seri[] => { const b = s.baris.find((x) => x.nomor === n); return b ? [{ kunci: b.kode, warna: b.warna, tebal: n === pilih, titik: (s.sesi.catatan[n]?.lap ?? []).flatMap((l) => (l.waktu !== null ? [{ x: l.no, y: l.waktu, tanda: l.masukPit }] : [])) }] : []; });
    const semua = seri.flatMap((x) => x.titik.map((p) => p.y)).sort((a, b) => a - b), cepat = semua[0] ?? 0, batas = wajar ? cepat * 1.07 : Infinity;
    for (const x of seri) x.titik = x.titik.filter((p) => p.y <= batas);
    const sisa = seri.flatMap((x) => x.titik.map((p) => p.y)); return { seri: seri.filter((x) => x.titik.length), y: [Math.min(...sisa) - 0.2, Math.max(...sisa) + 0.2] as [number, number] };
  }, [s, pilih, urut, k, wajar]);
  return <><div className="grafik-banding" data-isi={tambahan.length > 0 || undefined}>{tambahan.map((m) => <button key={m} onClick={() => setTambahan(tambahan.filter((x) => x !== m))} aria-label={`Lepas ${kode(m)}`}>{kode(m)} ×</button>)}{tambahan.length < 5 && <select aria-label="Tambah pembalap ke grafik" value="" onChange={(e) => setTambahan([...tambahan, e.target.value])}><option value="" disabled>{tambahan.length ? 'Tambah' : 'Bandingkan'}</option>{s.baris.filter((b) => b.nomor !== pilih && !tambahan.includes(b.nomor)).map((b) => <option key={b.nomor} value={b.nomor}>{b.kode}</option>)}</select>}</div><label className="grafik-saring"><input type="checkbox" checked={wajar} onChange={(e) => setWajar(e.target.checked)} /><span className="grafik-panjang">Sembunyikan lap tidak wajar</span></label><Garis nama="Waktu lap" seri={g.seri} y={g.y} namaX="Lap" tegak={g.seri.length ? kelipatan(g.y[0], g.y[1], 4) : []} teksY={(v) => tulisWaktu(v).slice(0, -2)} /></>;
}
