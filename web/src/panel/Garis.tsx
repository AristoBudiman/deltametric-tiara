/** Grafik garis yang bisa disapu dengan jari, tetikus, atau panah. Satu bentuk untuk gap, posisi, dan waktu lap. */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useTema } from '../bersama/tema.ts';
import { warnaTim } from '../bersama/warna.ts';

export interface Seri { kunci: string; warna: string | null; tebal?: boolean; titik: { x: number; y: number; tanda?: boolean }[] }
export function Garis({ seri, y, teksY, namaX, tegak, nama, acuan, sapu }: { seri: Seri[]; /** Rentang sumbu tegak: [atas, bawah]. */ y: [number, number]; teksY: (v: number) => string; namaX: string; /** Nilai yang diberi garis datar. */ tegak: number[]; nama: string; acuan?: { y: number; teks: string }; /** Diberi tahu nilai sumbu datar yang sedang disapu. */ sapu?: (x: number | null) => void }) {
  const t = useTema(), wadah = useRef<HTMLDivElement>(null), [[L, T], ukur] = useState([0, 0]), [di, setDi] = useState<number | null>(null), tunjuk = (x: number | null) => { setDi(x); sapu?.(x === null ? null : Math.min(x1, Math.max(x0, x))); };
  useEffect(() => { const o = new ResizeObserver(([e]) => ukur([Math.round(e!.contentRect.width), Math.round(e!.contentRect.height)])); o.observe(wadah.current!); return () => o.disconnect(); }, []);
  const semua = seri.flatMap((s) => s.titik.map((p) => p.x)), x0 = Math.min(...semua), x1 = Math.max(...semua), KI = 46, KA = 44, X = (v: number) => KI + ((v - x0) / Math.max(1, x1 - x0)) * (L - KI - KA), Y = (v: number) => 8 + ((v - y[0]) / (y[1] - y[0] || 1)) * (T - 30);
  if (!semua.length) return <div className="grafik-garis" ref={wadah}><p className="redup">Belum cukup lap untuk digambar.</p></div>;
  const S = di === null ? null : Math.min(x1, Math.max(x0, di)), dari = (e: { clientX: number }) => { const k = wadah.current!.getBoundingClientRect(); tunjuk(Math.round(x0 + ((e.clientX - k.left - KI) / (L - KI - KA)) * (x1 - x0))); };
  const pada = S === null ? [] : seri.flatMap((s) => { const p = s.titik.find((q) => q.x === S); return p ? [{ s, p }] : []; }).sort((a, b) => Y(a.p.y) - Y(b.p.y));
  // Nama di ujung garis didorong turun supaya tidak bertumpuk.
  let bawah = -99; const ujung = seri.flatMap((s) => { const p = s.titik.at(-1); return p ? [{ s, y: Y(p.y), x: X(p.x) }] : []; }).sort((a, b) => a.y - b.y).map((u) => { const v = Math.max(u.y, bawah + 15); bawah = v; return { ...u, v }; }), lebih = Math.max(0, bawah - (T - 16));
  return (
    <div className="grafik-garis" ref={wadah}>
      {L > 0 && T > 30 && <svg width={L} height={T} role="slider" tabIndex={0} aria-label={nama} aria-valuemin={x0} aria-valuemax={x1} aria-valuenow={S ?? x1} aria-valuetext={`${namaX} ${S ?? x1}`}
        onPointerMove={dari} onPointerDown={dari} onPointerLeave={() => tunjuk(null)} onBlur={() => tunjuk(null)} onKeyDown={(e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); tunjuk(Math.min(x1, Math.max(x0, (S ?? x1) + d))); } }}>
        {tegak.map((v) => <g key={v}><line x1={KI} x2={L - KA} y1={Y(v)} y2={Y(v)} stroke={t.garis} /><text x={KI - 7} y={Y(v) + 4.5} textAnchor="end" className="grafik-teks">{teksY(v)}</text></g>)}
        {acuan && <><line x1={KI} x2={L - KA} y1={Y(acuan.y)} y2={Y(acuan.y)} stroke={t.tinta} strokeWidth="2.5" /><text x={KI + 4} y={Y(acuan.y) - 6} className="grafik-teks tebal">{acuan.teks}</text></>}
        {seri.map((s, n) => { const kembar = seri.findIndex((x) => x.warna === s.warna) < n, w = warnaTim(s.warna, t.kertas, 2.2); return <g key={s.kunci} opacity={s.tebal === false ? 0.55 : 1}><path d={s.titik.map((p, i) => `${i && s.titik[i - 1]!.x === p.x - 1 ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('')} fill="none" stroke={w} strokeWidth={s.tebal ? 4 : 2.5} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={kembar ? '7 5' : undefined} />{s.titik.filter((p, i, a) => !p.tanda && a[i - 1]?.x !== p.x - 1 && a[i + 1]?.x !== p.x + 1).map((p) => <circle key={p.x} cx={X(p.x)} cy={Y(p.y)} r={s.tebal ? 5 : 3.5} fill={w} />)}{s.titik.filter((p) => p.tanda).map((p) => <circle key={p.x} cx={X(p.x)} cy={Y(p.y)} r="4.5" fill={t.kertas} stroke={w} strokeWidth="2" />)}</g>; })}
        {S === null ? ujung.map((u) => <text key={u.s.kunci} x={L - KA + 7} y={u.v - lebih + 4.5} className={`grafik-teks ${u.s.tebal ? 'tebal' : ''}`}>{u.s.kunci}</text>) : <line x1={X(S)} x2={X(S)} y1={4} y2={T - 20} stroke={t.tinta} strokeWidth="1.5" />}
        <text x={KI} y={T - 5} className="grafik-teks">{namaX} {x0}</text><text x={L - KA} y={T - 5} textAnchor="end" className="grafik-teks">{namaX} {x1}</text>
      </svg>}
      {S !== null && <div className="grafik-nilai" style={X(S) > L / 2 ? { right: L - X(S) + 10 } : { left: X(S) + 10 }}><b>{namaX} {S}</b>{pada.map(({ s, p }) => <span key={s.kunci}><i>{s.kunci}</i>{teksY(p.y)}{p.tanda ? ', box' : ''}</span>)}</div>}
    </div>
  );
}
