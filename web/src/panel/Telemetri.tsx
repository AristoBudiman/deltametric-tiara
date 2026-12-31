/** Telemetri asli dua putaran, ditumpuk menurut tempat di lintasan: kecepatan, siapa lebih dulu sampai, gas, rem, dan gigi. */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Lap } from '../../../inti/sesi.ts';
import { diTempat, selisihDi, telemetriLap, type TitikLap } from '../../../inti/telemetri.ts';
import { usePilihan, useSiaran, useSorot, useTitik } from '../bersama/pakai.ts';
import { useTema } from '../bersama/tema.ts';
import { lapTeks } from '../bersama/tulis.ts';
import { warnaTim } from '../bersama/warna.ts';
import type { Siaran } from '../data/siaran.ts';

const sah = (s: Siaran, m: string) => (s.sesi.catatan[m]?.lap ?? []).filter((l) => l.waktu !== null);
const terbaik = (l: Lap[]) => l.reduce<Lap | null>((a, x) => (!a || x.waktu! < a.waktu! ? x : a), null);
export function Telemetri() {
  const s = useSiaran(), t = useTema(), { pilih } = usePilihan(), { tunjuk, terbang } = useSorot(), titik = useTitik(), [lawan, setLawan] = useState(''), [no, setNo] = useState(0), wadah = useRef<HTMLDivElement>(null), [[L, T], ukur] = useState([0, 0]), P = s.lintasan.panjang;
  useEffect(() => { const o = new ResizeObserver(([e]) => ukur([Math.round(e!.contentRect.width), Math.round(e!.contentRect.height)])); o.observe(wadah.current!); return () => o.disconnect(); }, []);
  useEffect(() => setNo(0), [pilih]);
  const L1 = sah(s, pilih), lain = s.baris.filter((b) => b.nomor !== pilih && sah(s, b.nomor).length), b2 = lain.find((b) => b.nomor === lawan) ?? lain[0], a = L1.find((l) => l.no === no) ?? terbaik(L1), b = b2 ? (no ? sah(s, b2.nomor).find((l) => l.no === no) : null) ?? terbaik(sah(s, b2.nomor)) : null;
  const A = useMemo(() => a && telemetriLap(s.gps!, s.telemetri!, s.lintasan, pilih, a), [s, pilih, a?.no, a?.waktu]), B = useMemo(() => b && b2 ? telemetriLap(s.gps!, s.telemetri!, s.lintasan, b2.nomor, b) : null, [s, b2?.nomor, b?.no, b?.waktu]), kode = s.baris.find((x) => x.nomor === pilih);
  const d = useMemo(() => {
    if (!A || !L || !T) return null; const N = Math.max(60, Math.floor(L / 3)), X = (v: number) => (v / P) * L, tv = T * 0.56, y1 = tv + 6, td = T * 0.16, yg = y1 + td + 6, tg = T - yg - 2;
    const jalur = (q: TitikLap[], y: (p: TitikLap) => number) => Array.from({ length: N + 1 }, (_, i) => { const S = (i / N) * P, p = diTempat(q, S); return `${i ? 'L' : 'M'}${X(S).toFixed(1)} ${y(p).toFixed(1)}`; }).join('');
    const maks = Math.max(...A.map((p) => p.kecepatan), ...(B ?? []).map((p) => p.kecepatan)), V = (p: TitikLap) => 3 + (1 - (p.kecepatan - 50) / (maks - 50)) * (tv - 6), D = B ? Array.from({ length: N + 1 }, (_, i) => selisihDi(A, B, (i / N) * P)) : [], dm = Math.max(0.15, ...D.map(Math.abs)), YD = (v: number) => y1 + td / 2 - (v / dm) * (td / 2);
    const blok = (q: TitikLap[], y: number, h: number) => { const w = L / N + 0.4; let gas = '', rem = ''; for (let i = 0; i < N; i++) { const p = diTempat(q, ((i + 0.5) / N) * P), x = (i * L) / N, g = (p.gas / 100) * h; if (p.rem > 0) rem += `M${x.toFixed(1)} ${y}h${w.toFixed(1)}v${h}h-${w.toFixed(1)}z`; else if (g > 0.5) gas += `M${x.toFixed(1)} ${(y + h - g).toFixed(1)}h${w.toFixed(1)}v${g.toFixed(1)}h-${w.toFixed(1)}z`; } return { gas, rem }; };
    const h = B ? tg / 2 - 2 : tg;
    return { va: jalur(A, V), vb: B && jalur(B, V), delta: D.map((v, i) => `${i ? 'L' : 'M'}${((i / N) * L).toFixed(1)} ${YD(v).toFixed(1)}`).join(''), nol: YD(0), pa: blok(A, yg, h), pb: B && blok(B, yg + h + 4, h), yg, h, tv, y1, td };
  }, [A, B, L, T, P]);
  const S = (e: { clientX: number }) => { const k = wadah.current!.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - k.left) / k.width)) * P; };
  const pa = A && titik !== null ? diTempat(A, titik) : null, pb = B && titik !== null ? diTempat(B, titik) : null, beda = pa && pb ? pb.t - pa.t : null, w1 = warnaTim(kode?.warna ?? null, t.kertas), sama = kode?.warna === b2?.warna, w2 = warnaTim(b2?.warna ?? null, t.kertas);
  const isi = (p: TitikLap) => `${Math.round(p.kecepatan)} km/jam, gigi ${p.gigi}, ${p.rem > 0 ? 'rem' : `gas ${Math.round(p.gas)}%`}`;
  return <div className="telemetri">
    <div className="telemetri-pilih"><b>{kode?.kode} {a ? lapTeks(a.waktu) : ''}</b><label><span className="sr">Lap</span><select value={no} onChange={(e) => setNo(Number(e.target.value))}><option value={0}>Lap terbaik</option>{L1.map((l) => <option key={l.no} value={l.no}>Lap {l.no}</option>)}</select></label>
      <label>dibanding <select value={b2?.nomor ?? ''} onChange={(e) => setLawan(e.target.value)}>{lain.map((x) => <option key={x.nomor} value={x.nomor}>{x.kode}</option>)}</select></label><span className="redup">{b ? `${lapTeks(b.waktu)}, lap ${b.no}` : ''}</span></div>
    <p className="telemetri-nilai" aria-live="off">{pa ? <><span><b>{kode?.kode}</b> {isi(pa)}</span>{pb && <span><b>{b2!.kode}</b> {isi(pb)}</span>}{beda !== null && <span>{Math.abs(beda) < 0.005 ? 'Sampai bersamaan' : <>{beda > 0 ? kode?.kode : b2!.kode} lebih dulu <b>{Math.abs(beda).toFixed(2)}</b></>}</span>}</> : <span className="redup">{A ? 'Garis atas kecepatan, garis tengah selisih waktu, batang bawah gas dan rem. Sapu untuk membaca angkanya.' : 'Telemetri lap ini tidak lengkap. Pilih lap lain.'}</span>}</p>
    <div className="telemetri-kanvas" ref={wadah}>{d && <svg width={L} height={T} role="slider" tabIndex={0} aria-label="Telemetri sepanjang lintasan" aria-valuemin={0} aria-valuemax={Math.round(P)} aria-valuenow={Math.round(titik ?? 0)} aria-valuetext={pa ? `${Math.round(pa.s)} meter, ${isi(pa)}` : undefined}
      onPointerMove={(e) => tunjuk(S(e))} onPointerDown={(e) => tunjuk(S(e))} onPointerLeave={() => tunjuk(null)} onBlur={() => tunjuk(null)} onClick={(e) => terbang(S(e))} onKeyDown={(e) => { const g = e.key === 'ArrowRight' ? 50 : e.key === 'ArrowLeft' ? -50 : 0; if (g) { e.preventDefault(); tunjuk(((titik ?? 0) + g + P) % P); } else if (e.key === 'Enter' && titik !== null) terbang(titik); }}>
      {(s.lintasan.berkas.sektor ?? []).map((x) => <line key={x} x1={(x / P) * L} x2={(x / P) * L} y1={0} y2={T} stroke={t.garis} />)}<line x1={0} x2={L} y1={d.nol} y2={d.nol} stroke={t.garis} />
      {d.vb && <path d={d.vb} fill="none" stroke={w2} strokeWidth="2" strokeDasharray={sama ? '6 4' : undefined} opacity="0.85" />}<path d={d.va} fill="none" stroke={w1} strokeWidth="3" strokeLinejoin="round" />
      {B && <path d={d.delta} fill="none" stroke={t.tinta} strokeWidth="1.75" />}
      <path d={d.pa.gas} fill={w1} opacity="0.55" /><path d={d.pa.rem} fill={t.tinta} />{d.pb && <><path d={d.pb.gas} fill={w2} opacity="0.55" /><path d={d.pb.rem} fill={t.tinta} /></>}
      {titik !== null && <line x1={(titik / P) * L} x2={(titik / P) * L} y1={0} y2={T} stroke={t.tinta} strokeWidth="1.5" />}</svg>}</div>
  </div>;
}
