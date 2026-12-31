/**
 * Semua mobil di satu putaran yang diluruskan. Sumbunya waktu tempuh, bukan meter, jadi celah yang terlihat adalah celah yang terasa.
 * Bayangan bergaris putus menunjukkan tempat pembalap terpilih di tengah lalu lintas bila ia masuk box sekarang.
 */
import { useEffect, useRef } from 'react';
import { pitLoss } from '../../../inti/hitungan.ts';
import { usePilihan, useSiaran } from '../bersama/pakai.ts';
import { useTema } from '../bersama/tema.ts';
import { suasana } from '../bersama/tulis.ts';
import { alasTim, tulisanDi, warnaTim } from '../bersama/warna.ts';
import { Jelas } from '../bersama/Jelas.tsx';

export function Putaran() {
  const s = useSiaran(), t = useTema(), { pilih, ubah } = usePilihan(), k = useRef<HTMLCanvasElement>(null), kena = useRef<{ x: number; y: number; m: string }[]>([]), rugi = suasana(s.sesi).kunci === 'selesai' ? null : pitLoss(s.sesi)?.detik ?? null, kini = useRef({ pilih, rugi }); kini.current = { pilih, rugi };
  useEffect(() => {
    const el = k.current!, c = el.getContext('2d')!, l = s.lintasan, P = l.panjang, lama = l.waktuDi(P) || 90; let id = 0;
    const gambar = () => {
      id = requestAnimationFrame(gambar); const L = el.clientWidth, T = el.clientHeight, r = Math.min(2, devicePixelRatio); if (!L || !T) return;
      if (el.width !== Math.round(L * r) || el.height !== Math.round(T * r)) { el.width = Math.round(L * r); el.height = Math.round(T * r); }
      const { pilih, rugi } = kini.current, KI = 12, W = L - 24, bagian = (S: number) => l.waktuDi((((S % P) + P) % P)) / lama, X = (f: number) => KI + (((f % 1) + 1) % 1) * W, y0 = Math.round(T * 0.5), h = 16;
      c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, L, T); c.fillStyle = t.aspal; c.fillRect(0, y0 - h / 2, L, h); c.fillStyle = t.cat; c.fillRect(X(0) - 2, y0 - h / 2, 3, h); c.fillRect(X(0.99999), y0 - h / 2, 3, h);
      c.font = "600 13px 'Titillium Web'"; c.textBaseline = 'middle'; c.textAlign = 'center';
      for (const S of l.berkas.sektor ?? []) { c.fillStyle = t.catRedup; c.fillRect(X(bagian(S)), y0 - h / 2, 1, h); }
      const m = s.baris.flatMap((b) => { const p = s.letak.get(b.nomor); return p && p.yakin > 0.05 && b.status !== 'tersingkir' ? [{ b, x: p.jalur === 'pit' ? null : X(bagian(p.S)) }] : []; }), di = m.filter((q) => q.x !== null).sort((a, b) => a.x! - b.x!);
      // Label bergantian atas dan bawah, lalu naik bertingkat bila masih bertumpuk.
      const LB = 34, LT = 17, tingkat = Math.max(1, Math.floor((T / 2 - h / 2 - 4) / LT)), akhir = new Array<number>(tingkat * 2).fill(-99); kena.current = [];
      const urut = [...di.filter((q) => q.b.nomor === pilih), ...di.filter((q) => q.b.nomor !== pilih)]; const kotak: { x: number; j: number }[] = [];
      for (const q of urut) {
        const x = q.x!, pas = Math.min(L - LB / 2 - 1, Math.max(LB / 2 + 1, x)), d = q.b.nomor === pilih; let j = 0; while (j < akhir.length && kotak.some((z) => z.j === j && Math.abs(z.x - pas) < LB + 2)) j++;
        const w = warnaTim(q.b.warna, t.aspal, 1.8); c.fillStyle = w; c.beginPath(); c.moveTo(x + 7, y0); c.lineTo(x - 5, y0 - 5); c.lineTo(x - 5, y0 + 5); c.fill(); kena.current.push({ x, y: y0, m: q.b.nomor });
        if (j >= akhir.length) continue; kotak.push({ x: pas, j }); const naik = j % 2 === 0, n = Math.floor(j / 2), y = naik ? y0 - h / 2 - 3 - LT / 2 - n * LT : y0 + h / 2 + 3 + LT / 2 + n * LT;
        const a = d ? t.pelat : alasTim(q.b.warna, t.kertas, 1.35); c.strokeStyle = t.redup; c.lineWidth = 1; if (n) { c.beginPath(); c.moveTo(x, naik ? y + LT / 2 : y - LT / 2); c.lineTo(x, naik ? y0 - h / 2 : y0 + h / 2); c.stroke(); }
        c.fillStyle = a; c.fillRect(pas - LB / 2, y - LT / 2 + 1, LB, LT - 2); c.fillStyle = d ? t.diPelat : tulisanDi(a); c.fillText(q.b.kode, pas, y + 0.5); kena.current.push({ x: pas, y, m: q.b.nomor });
      }
      const p = s.letak.get(pilih), b = s.baris.find((z) => z.nomor === pilih);
      if (rugi && p && b?.status === 'lintasan' && s.sesi.topik.LapCount) { const x = X(bagian(p.S) - rugi / lama); c.setLineDash([4, 3]); c.strokeStyle = t.cat; c.lineWidth = 2; c.strokeRect(x - 9, y0 - h / 2 + 1, 18, h - 2); c.setLineDash([]); }
      const pit = m.filter((q) => q.x === null).map((q) => q.b.kode); if (pit.length) { c.textAlign = 'left'; c.fillStyle = t.redup; c.fillText(`Di pit lane: ${pit.slice(0, 8).join(', ')}${pit.length > 8 ? ` dan ${pit.length - 8} lagi` : ''}`, KI, T - 9); }
    };
    gambar(); return () => cancelAnimationFrame(id);
  }, [s, t]);
  const kode = s.baris.find((b) => b.nomor === pilih)?.kode;
  return <section className="putaran" aria-label="Letak semua mobil di satu putaran"><p className="panel-ket"><Jelas i="putaran" />{rugi && kode ? <span className="redup">Kotak putus: tempat {kode} bila box sekarang</span> : null}</p><canvas ref={k} role="img" aria-label="Mobil di sepanjang putaran, dari garis finis ke garis finis" onClick={(e) => { const q = e.currentTarget.getBoundingClientRect(), x = e.clientX - q.left, y = e.clientY - q.top, d = (z: { x: number; y: number }) => Math.hypot(x - z.x, y - z.y), h = [...kena.current].sort((a, b) => d(a) - d(b))[0]; if (h && d(h) < 40) ubah(h.m); }} /></section>;
}
