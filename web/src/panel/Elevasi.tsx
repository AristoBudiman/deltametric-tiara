/** Profil elevasi satu putaran dengan mobil berjalan di atasnya. Menyapu profil menunjuk tempatnya di maket; mengetuk membawa kamera ke sana. */
import { useEffect, useMemo, useRef } from 'react';
import { elevasi, selangKontur } from '../../../inti/elevasi.ts';
import { usePilihan, useSiaran, useSorot, useTitik } from '../bersama/pakai.ts';
import { useTema } from '../bersama/tema.ts';
import { warnaTim } from '../bersama/warna.ts';

export function Elevasi() {
  const s = useSiaran(), t = useTema(), { pilih } = usePilihan(), { tunjuk, terbang } = useSorot(), titik = useTitik(), k = useRef<HTMLCanvasElement>(null), l = s.lintasan, e = useMemo(() => elevasi(l), [l]), kini = useRef({ pilih, titik }); kini.current = { pilih, titik };
  useEffect(() => {
    const el = k.current!, c = el.getContext('2d')!, selang = selangKontur(e.beda); let id = 0;
    // Sirkuit datar tidak dipaksa terlihat bergunung: sumbu tegak paling sedikit memuat 25 meter.
    const muat = Math.max(25, e.beda);
    const gambar = () => {
      id = requestAnimationFrame(gambar);
      const L = el.clientWidth, T = el.clientHeight, r = Math.min(2, devicePixelRatio), P = l.panjang; if (!L) return;
      if (el.width !== Math.round(L * r) || el.height !== Math.round(T * r)) { el.width = Math.round(L * r); el.height = Math.round(T * r); }
      const atas = 16, X = (S: number) => ((((S % P) + P) % P) / P) * L, Y = (z: number) => T - 5 - ((z - e.terendah.z) / muat) * (T - atas - 5);
      c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, L, T);
      // Lapis papan yang sama dengan maketnya.
      for (let i = 0; i * selang <= e.beda; i++) {
        const z0 = e.terendah.z + i * selang; c.fillStyle = i % 2 ? t.muka2 : t.muka; c.strokeStyle = t.tepi; c.lineWidth = 1; c.beginPath(); c.moveTo(0, T);
        const z1 = z0 + selang, bawah = i ? Y(z0) : T;
        c.beginPath(); let hidup = false;
        for (let x = 0; x <= L; x += 2) { const z = l.titik((x / L) * P).z; if (z >= z0 || !i) { const y = Y(Math.min(z, z1)); if (!hidup) { c.moveTo(x, bawah); hidup = true; } c.lineTo(x, y); if (x + 2 > L) c.lineTo(x, bawah); } else if (hidup) { c.lineTo(x, bawah); hidup = false; } }
        c.fill();
        if (i) { c.beginPath(); for (let x = 0; x <= L; x += 2) { if (l.titik((x / L) * P).z >= z0) { c.moveTo(x, bawah); c.lineTo(x + 2, bawah); } } c.stroke(); }
      }
      c.strokeStyle = t.jalan; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= L; x += 2) c.lineTo(x, Y(l.titik((x / L) * P).z)); c.stroke();
      c.font = "600 12px 'Titillium Web'"; c.textBaseline = 'middle';
      for (const S of l.berkas.sektor ?? []) { c.fillStyle = t.redup; c.fillRect(X(S), 0, 1, T); }
      const { pilih, titik } = kini.current;
      for (const b of [...s.baris].sort((a, b) => Number(a.nomor === pilih) - Number(b.nomor === pilih))) {
        const p = s.letak.get(b.nomor); if (!p || p.jalur !== 'lintasan') continue;
        const x = X(p.S), y = Y(p.z), d = b.nomor === pilih; c.fillStyle = warnaTim(b.warna, t.kertas, 1.8);
        if (d) { c.fillStyle = t.pelat; c.fillRect(x - 16, Math.max(0, y - 23), 32, 16); c.fillStyle = t.diPelat; c.textAlign = 'center'; c.fillText(b.kode, x, Math.max(0, y - 23) + 8.5); c.fillStyle = t.tinta; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); }
        else { c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill(); c.strokeStyle = t.kertas; c.lineWidth = 1; c.stroke(); }
      }
      if (titik !== null) { c.fillStyle = t.tinta; c.fillRect(X(titik) - 0.75, 0, 1.5, T); }
    };
    gambar(); return () => cancelAnimationFrame(id);
  }, [s, l, e, t]);
  const S = (x: { clientX: number; currentTarget: HTMLElement }) => { const q = x.currentTarget.getBoundingClientRect(); return Math.min(1, Math.max(0, (x.clientX - q.left) / q.width)) * l.panjang; };
  const p = titik !== null ? { z: l.titik(titik).z - e.terendah.z, m: ((l.titik(titik + 20).z - l.titik(titik - 20).z) / 40) * 100 } : null;
  if (!e.ada) return <section className="elevasi"><p className="redup">Sirkuit ini belum punya data ketinggian.</p></section>;
  return (
    <section className="elevasi" aria-label="Profil elevasi">
      <p className="elevasi-angka">{p ? <><b>{Math.round(titik!)} m dari garis</b><span>{p.z.toFixed(0)} m di atas titik terendah</span><span>{p.m >= 0 ? 'menanjak' : 'menurun'} {Math.abs(p.m).toFixed(1)}%</span></> : <><b>Beda tinggi {Math.round(e.beda)} m</b><span>Tanjakan tercuram {e.tanjakan.persen.toFixed(0)}%</span><span>Turunan tercuram {Math.abs(e.turunan.persen).toFixed(0)}%</span></>}</p>
      <canvas ref={k} tabIndex={0} role="slider" aria-label="Titik di lintasan" aria-valuemin={0} aria-valuemax={Math.round(l.panjang)} aria-valuenow={Math.round(titik ?? 0)}
        onPointerMove={(x) => tunjuk(S(x))} onPointerDown={(x) => { x.currentTarget.setPointerCapture(x.pointerId); tunjuk(S(x)); }} onPointerLeave={() => tunjuk(null)} onClick={(x) => terbang(S(x))} onBlur={() => tunjuk(null)}
        onKeyDown={(x) => { const d = x.key === 'ArrowRight' ? 50 : x.key === 'ArrowLeft' ? -50 : 0; if (d) { x.preventDefault(); tunjuk(((titik ?? 0) + d + l.panjang) % l.panjang); } else if (x.key === 'Enter' && titik !== null) terbang(titik); }} />
    </section>
  );
}
