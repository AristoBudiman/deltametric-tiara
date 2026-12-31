/** Cuaca terukur sepanjang sesi, dan arah angin terhadap lintasan yang sebenarnya. */
import { useMemo } from 'react';
import { useSiaran } from '../bersama/pakai.ts';
import { usePrakiraan } from '../data/prakiraan.ts';
import { useTema } from '../bersama/tema.ts';
import type { JamPrakiraan } from '../../../inti/sumber/prakiraan.ts';
import { Garis, type Seri } from './Garis.tsx';

const MATA = ['utara', 'timur laut', 'timur', 'tenggara', 'selatan', 'barat daya', 'barat', 'barat laut'];
export function Cuaca() {
  const s = useSiaran(), t = useTema(), C = s.sesi.cuaca, c = C.at(-1), l = s.lintasan, u = l.berkas.utara, awal = C[0]?.waktu ?? 0;
  const bentuk = useMemo(() => { const { x, y } = l.berkas, x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y), k = 76 / Math.max(x1 - x0, y1 - y0); return x.map((a, i) => i % 4 ? '' : `${i ? 'L' : 'M'}${(50 + (a - (x0 + x1) / 2) * k).toFixed(1)} ${(50 - (y[i]! - (y0 + y1) / 2) * k).toFixed(1)}`).join('') + 'Z'; }, [l]);
  // Satu titik per menit cukup; suhu tidak berubah lebih cepat dari itu.
  const seri = useMemo((): Seri[] => { const m = new Map(C.map((x) => [Math.round((x.waktu - awal) / 60_000), x])), a = [...m]; const isi = (k: 'aspal' | 'udara') => a.flatMap(([x, v], i) => { const lalu = a[i - 1]?.[0]; return [...(lalu !== undefined && x - lalu > 1 && x - lalu < 5 ? Array.from({ length: x - lalu - 1 }, (_, j) => ({ x: lalu + 1 + j, y: v[k] })) : []), { x, y: v[k] }]; }); return [{ kunci: 'Aspal', warna: t.tinta, tebal: true, titik: isi('aspal') }, { kunci: 'Udara', warna: t.redup, titik: isi('udara') }]; }, [C.length, awal, t]);
  // Sesi lama sudah punya cuaca yang sebenarnya; prakiraan hanya berarti untuk yang sedang berjalan.
  const ramal = usePrakiraan(s.live ? Number(s.sesi.topik.SessionInfo?.Meeting?.Circuit?.Key) || null : null);
  if (!c) return <section className="cuaca"><p className="redup">Belum ada data cuaca.</p></section>;
  const semua = seri.flatMap((x) => x.titik.map((p) => p.y)), a = Math.floor(Math.min(...semua) / 5) * 5, b = Math.ceil(Math.max(...semua) / 5) * 5, ke = u === null ? null : u - ((c.arah + 180) * Math.PI) / 180;
  // Komponen di lurusan start: positif berarti angin mendorong dari belakang.
  const lurus = ke === null ? null : Math.cos(ke - l.arah(0)) * c.angin, geser = C.length > 30 ? c.aspal - C[Math.max(0, C.length - 31)]!.aspal : null, hujan = C.findLast((x) => x.hujan);
  return <section className="cuaca" aria-label="Cuaca" data-gulir>
    <div className="cuaca-angka"><p><b className="cuaca-besar">{c.hujan ? 'Hujan' : 'Kering'}</b><span className="redup">{!c.hujan && hujan ? `hujan terakhir ${Math.max(1, Math.round((c.waktu - hujan.waktu) / 60_000))} menit lalu` : `kelembapan ${Math.round(c.lembap)}%`}</span></p>
      <p><b>Aspal {c.aspal.toFixed(1)}°</b><span className="redup">{geser === null || Math.abs(geser) < 0.5 ? 'tetap' : `${geser > 0 ? 'naik' : 'turun'} ${Math.abs(geser).toFixed(1)}° dalam 30 menit`}</span></p><p><b>Udara {c.udara.toFixed(1)}°</b></p>
      <p><b>Angin {c.angin.toFixed(1)} m/dtk</b><span className="redup">dari {MATA[Math.round(c.arah / 45) % 8]}{lurus !== null && Math.abs(lurus) >= 0.5 ? `, ${lurus > 0 ? 'dari belakang' : 'dari depan'} di lurusan start` : ''}</span></p></div>
    {ramal && <Hujan p={ramal.jam} dari={s.jam} basi={ramal.basi} />}
    {ke !== null && <svg className="cuaca-angin" viewBox="0 0 100 100" role="img" aria-label="Arah angin terhadap lintasan"><path d={bentuk} fill="none" stroke={t.aspal} strokeWidth="3.5" strokeLinejoin="round" /><g transform={`translate(50 50) rotate(${(-ke * 180) / Math.PI})`}>{[-17, 0, 17].map((y) => <path key={y} d={`M-22 ${y}H18M10 ${y - 5}L18 ${y}L10 ${y + 5}`} fill="none" stroke={t.kertas} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />)}{[-17, 0, 17].map((y) => <path key={y} d={`M-22 ${y}H18M10 ${y - 5}L18 ${y}L10 ${y + 5}`} fill="none" stroke={t.tinta} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />)}</g></svg>}
    <div className="cuaca-grafik"><Garis nama="Suhu sepanjang sesi" seri={seri} y={[b, a]} namaX="Menit" tegak={[a, ...(b - a > 12 ? [Math.round((a + b) / 10) * 5] : []), b]} teksY={(v) => `${Number(v.toFixed(1))}°`} /></div>
  </section>;
}
const JAM = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });
/** Peluang hujan jam demi jam. Selalu disebut prakiraan, karena di atasnya ada cuaca yang diukur. */
export function Hujan({ p, dari, basi, banyak = 5 }: { p: JamPrakiraan[]; dari: number; basi?: boolean; banyak?: number }) {
  const h = p.filter((x) => x.waktu > dari - 3_600_000 && x.peluangHujan !== null).slice(0, banyak); if (!h.length) return null;
  return <div className="hujan"><p className="redup">Prakiraan hujan, bukan pengukuran{basi ? '. Terakhir diambil beberapa jam lalu' : ''}</p><ol>{h.map((x) => <li key={x.waktu}><b>{Math.round(x.peluangHujan!)}%</b><i aria-hidden><i style={{ height: `${x.peluangHujan}%` }} /></i><span>{JAM.format(x.waktu)}</span></li>)}</ol></div>;
}
